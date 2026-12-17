'use strict';
const $=id=>document.getElementById(id);
const VERSION='1.3.0';
let game=new Chess(), me='w', gen=0, info=null, sel=null, marks={}, last=null, over=false, moves=0, engine=null;

/* ---------- Stockfish ---------- */
async function startEngine(){
  const [js,wasm]=await Promise.all(['sf.js','sf.wasm'].map(async f=>{const r=await fetch(f);if(!r.ok)throw Error(f+' '+r.status);return r.arrayBuffer()}));
  const wurl=URL.createObjectURL(new Blob([wasm],{type:'application/wasm'}));
  const w=new Worker(URL.createObjectURL(new Blob([js],{type:'text/javascript'}))+'#'+encodeURIComponent(wurl));
  let handler=null, chain=Promise.resolve();
  w.onmessage=e=>String(e.data).split('\n').forEach(l=>handler&&handler(l));
  const run=(cmds,end,on)=>new Promise(res=>{handler=l=>{on&&on(l);if(l.startsWith(end))res(l)};cmds.forEach(c=>w.postMessage(c))});
  await run(['uci'],'uciok');
  await run(['setoption name Hash value 32','isready'],'readyok');
  // searches are serialized: one UCI conversation at a time
  return {search(fen,{multi=1,skill=20,go,alive=()=>true}){
    const job=chain.then(async()=>{
      if(!alive())return null;
      const depths={};
      await run(['setoption name MultiPV value '+multi,'setoption name Skill Level value '+skill,'isready'],'readyok');
      if(!alive())return null;
      const l=await run(['position fen '+fen,go],'bestmove',l=>{
        const m=l.match(/ depth (\d+) .*score (cp|mate) (-?\d+).* pv (\S+)/);
        if(m&&!/bound/.test(l))(depths[m[1]]||(depths[m[1]]={}))[m[4]]=m[2]=='cp'?+m[3]:(+m[3]>0?100000-m[3]:-100000-m[3]);
      });
      // compare moves only within the deepest iteration that scored all of them
      let sc={};
      for(const d of Object.keys(depths).sort((a,b)=>a-b))if(Object.keys(depths[d]).length>=Object.keys(sc).length)sc=depths[d];
      return {best:l.split(' ')[1],sc};
    });
    chain=job.catch(()=>{});return job;
  },stop(){w.postMessage('stop')}};
}
const uci=m=>m.from+m.to+(m.promotion||'');
const win=cp=>100/(1+Math.exp(-0.00368208*Math.max(-3000,Math.min(3000,cp))));
function danger(best,cp){
  if(cp<-90000&&best>-90000)return 8;
  const d=win(best)-win(cp), t=[2.5,5,9,14,21,30,41,54];
  const i=t.findIndex(x=>d<x);return i<0?8:i;
}
async function analyse(){
  const g=++gen, fen=game.fen(), legal=game.moves({verbose:true}), alive=()=>g==gen;
  info=null;msg('Stockfish 19 ищет лучший ход…');face('🤔');render();
  // 1) full-strength search on a single line: this alone decides the best move
  const top=await engine.search(fen,{go:'go movetime '+$('think').value,alive});
  if(!top||g!=gen)return;
  const best=top.best, m=legal.find(x=>uci(x)==best), s=top.sc[best];
  let t='Лучший ход: '+best.slice(0,2)+' → '+best.slice(2,4)+(m&&m.promotion?' ('+{q:'ферзь',r:'ладья',b:'слон',n:'конь'}[m.promotion]+')':'');
  if(s>90000)t+='. Мат в '+(100000-s);
  if(game.in_check())t='Тебе шах. '+t;
  info={best,d:{[best]:0},full:false};msg(t);
  if(sel)select(sel);else render();
  // 2) quicker pass over every legal move, only for the danger digits
  const r=await engine.search(fen,{multi:legal.length,go:'go movetime 1500',alive});
  if(!r||g!=gen)return;
  const ref=Math.max(...Object.values(r.sc),-100000), d={};
  legal.forEach(x=>{const u=uci(x);d[u]=u==best?0:Math.max(1,danger(ref,u in r.sc?r.sc[u]:-100000))});
  info={best,d,full:true};face('🙂');
  if(sel)select(sel);else render();
}

/* ---------- game ---------- */
function msg(t){$('msg').textContent=t}
function face(t){$('face').textContent=t}
function select(sq){
  sel=sq;marks={};
  const legal=game.moves({square:sq,verbose:true});
  for(const m of game.moves({square:sq,verbose:true,legal:false}))marks[m.to]='mine';
  // castling through or out of check is not generated at all: show it as a mine
  const pc=game.get(sq), r=me=='w'?'1':'8';
  if(pc.type=='k'&&sq=='e'+r){
    const c=game.fen().split(' ')[2], K=me=='w'?'K':'k', Q=me=='w'?'Q':'q', free=s=>s.split('').every(f=>!game.get(f+r));
    if(c.includes(K)&&free('fg'))marks['g'+r]='mine';
    if(c.includes(Q)&&free('bcd'))marks['c'+r]='mine';
  }
  for(const m of legal){
    if(!info){marks[m.to]='wait';continue}
    const v=info.d[uci(m)];
    if(v===undefined){if(marks[m.to]===undefined||marks[m.to]=='mine')marks[m.to]='wait';continue}
    if(marks[m.to]=='mine'||marks[m.to]=='wait'||marks[m.to]===undefined||v<marks[m.to])marks[m.to]=v;
  }
  render();
}
function tap(sq){
  if(over||!engine||game.turn()!=me)return;
  const pc=game.get(sq);
  if(pc&&pc.color==me){if(sel==sq){sel=null;marks={};render()}else select(sq);return}
  if(!sel||!(sq in marks)){sel=null;marks={};render();return}
  if(marks[sq]=='mine'){msg('💣 Так нельзя: король под шахом или окажется под шахом.');return}
  const cand=game.moves({square:sel,verbose:true}).filter(m=>m.to==sq);
  if(cand.length>1)return promote(cand);
  attempt(cand[0]);
}
function promote(cand){
  const box=$('promo');box.textContent='';box.hidden=false;
  for(const m of cand){
    const b=document.createElement('button'), v=info&&info.d[uci(m)];
    const i=document.createElement('span');i.className='p '+me+m.promotion;b.append(i);
    const s=document.createElement('small');s.textContent=v||'';s.className='n'+v;b.append(s);
    b.onclick=()=>{box.hidden=true;attempt(m)};box.append(b);
  }
}
function attempt(m){
  gen++;engine.stop();
  play(m);
  if(!ended())reply();
}
function play(m){game.move({from:m.from,to:m.to,promotion:m.promotion});last=[m.from,m.to];sel=null;marks={};info=null;hud();render()}
function ended(){
  if(!game.game_over())return false;
  over=true;
  if(game.in_checkmate()){const won=game.turn()!=me;face(won?'😎':'😵');msg(won?'Мат. Ты выиграл!':'Тебе мат.')}
  else{face('😐');msg(game.in_stalemate()?'Пат. Ничья.':game.in_threefold_repetition()?'Троекратное повторение. Ничья.':game.insufficient_material()?'Недостаточно фигур для мата. Ничья.':'Правило 50 ходов. Ничья.')}
  return true;
}
function undo(){
  if(!engine)return;
  const h=game.history().length;
  if(!h||(h==1&&me=='b'&&game.turn()==me))return;
  gen++;engine.stop();
  game.undo();
  if(game.turn()!=me)game.undo();
  const t=game.history({verbose:true}).pop();
  last=t?[t.from,t.to]:null;sel=null;marks={};over=false;info=null;
  $('promo').hidden=true;hud();
  if(game.turn()==me)analyse();else reply();
}
async function reply(){
  const g=++gen;msg('Ход соперника…');face('🤔');render();
  const s=+$('skill').value;
  const r=await engine.search(game.fen(),{skill:s,go:'go movetime '+(s==20?3000:500),alive:()=>g==gen});
  if(!r||g!=gen)return;
  const u=r.best;play({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});
  if(!ended())analyse();
}
function hud(){
  const h=game.history().length;
  $('count').textContent=String(me=='w'?Math.ceil(h/2):Math.floor(h/2)).padStart(3,'0');
  $('undo').disabled=!h||(h==1&&me=='b'&&game.turn()==me);
}
function reset(){
  if(!engine)return;
  gen++;engine.stop();
  game=new Chess();me=$('side').value;over=false;sel=null;marks={};last=null;info=null;
  $('promo').hidden=true;hud();render();
  if(me=='w')analyse();else reply();
}
function render(){
  const b=$('board');b.textContent='';
  for(let i=0;i<64;i++){
    const k=me=='w'?i:63-i, f=k%8, r=8-(k>>3), sq='abcdefgh'[f]+r;
    const e=document.createElement('div');e.className='sq'+((f+r)%2?' d':'');e.dataset.sq=sq;
    if(sq==sel)e.classList.add('sel');
    if(info&&(sq==info.best.slice(0,2)||sq==info.best.slice(2,4)))e.classList.add('best');
    if(last&&last.includes(sq))e.classList.add('last');
    const p=game.get(sq);
    if(p){
      if(p.type=='k'&&p.color==game.turn()&&game.in_check())e.classList.add('check');
      const s=document.createElement('span');s.className='p '+p.color+p.type;e.append(s);
    }
    if(sq in marks){
      const v=marks[sq],m=document.createElement('span');
      m.className='m'+(p?' occ':'')+(v=='mine'||v=='wait'?' '+v:' n'+v);
      m.textContent=v=='mine'?'💣':v=='wait'?'':v||'';e.append(m);
    }
    e.onclick=()=>tap(sq);b.append(e);
  }
}
$('new').onclick=$('face').onclick=reset;
$('undo').onclick=undo;
const newer=(a,b)=>a.localeCompare(b,undefined,{numeric:true})>0;
fetch('https://raw.githubusercontent.com/DragoZah/chess-sapper/main/dist/version.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(r=>{
  const v=r&&String(r.version);
  if(!r||!newer(v,VERSION))return;
  const b=$('update');b.textContent='⬇ Обновить до '+v;b.hidden=false;
  const say=t=>{$('upmsg').hidden=false;$('upmsg').textContent=t};
  const api=p=>fetch('/__update/'+p,{cache:'no-store'}).then(r=>r.text());
  let ready=false;
  const set=(t,off)=>{b.textContent=t;b.disabled=off};
  const install=async()=>{
    let r;try{r=await api('install')}catch(e){r='err:'+e.message}
    set('📲 Установить '+v,false);
    say(r=='perm'?'Включи «Разрешить установку из этого источника», вернись сюда и нажми «Установить».'
      :r=='started'?'Открываю установщик. Если окно не появилось, жми «Скачать через браузер».'
      :'Не получилось открыть установщик: '+r);
  };
  b.onclick=async()=>{
    $('upweb').hidden=false;
    if(ready)return install();
    set('⬇ Скачиваю '+v+'…',true);say('');
    location.href='https://raw.githubusercontent.com/DragoZah/chess-sapper/main/dist/ChessSapper.apk';
    for(let t=0;t<900;t++){
      await new Promise(r=>setTimeout(r,1000));
      let s;try{s=await api('status')}catch(e){s='err:'+e.message}
      if(s=='ok'){ready=true;return install()}
      if(s.startsWith('err:')){set('⬇ Обновить до '+v,false);return say('Скачать не получилось: '+s)}
      say('Качаю… '+(t+1)+' с ('+s+')');
    }
    set('⬇ Обновить до '+v,false);say('Скачивание зависло. Жми «Скачать через браузер».');
  };
  $('upweb').onclick=()=>{location.href='https://github.com/DragoZah/chess-sapper/raw/main/dist/ChessSapper.apk'};
}).catch(()=>{});
hud();render();
startEngine().then(e=>{engine=e;reset()}).catch(e=>{msg('Не удалось запустить Stockfish: '+e.message)});
