'use strict';
/* Разбор партий: профиль chess.com, анализ Stockfish, оценка ходов. Использует engine, win, $ из app.js */
(()=>{
const ST={user:null,joined:null,tok:0,speed:700,games:[]};
let V=null;
const store=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(e){}return null};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const clampv=s=>Math.max(-1500,Math.min(1500,s>90000?1500:s<-90000?-1500:s));
const CL={
 brilliant:['Блестящий','!!','#1baca6'],great:['Сильный','!','#5b8bb2'],best:['Лучший','★','#81b64c'],
 excellent:['Отличный','✓','#96bc4b'],good:['Хороший','•','#9aa58a'],inacc:['Неточность','?!','#f7c631'],
 mistake:['Ошибка','?','#e58f2a'],miss:['Пропуск','✕','#ee6055'],blunder:['Зевок','??','#ca3431']};
const BAD=['inacc','mistake','miss','blunder'], ORDER=Object.keys(CL);
const VAL={p:1,n:3,b:3,r:5,q:9};
const TC={bullet:'Пуля',blitz:'Блиц',rapid:'Рапид',daily:'По переписке'};

/* ---------- chess.com ---------- */
const jget=async u=>{const r=await fetch(u);if(!r.ok){const e=new Error('HTTP '+r.status);e.status=r.status;throw e}return r.json()};
const API='https://api.chess.com/pub/player/';
async function loadGames(u){
  const a=(await jget(API+encodeURIComponent(u.toLowerCase())+'/games/archives')).archives||[];
  const out=[];
  for(let i=a.length-1;i>=0&&out.length<15&&i>=a.length-4;i--){
    const m=await jget(a[i]);
    out.push(...(m.games||[]).filter(g=>g.rules==='chess'&&g.pgn).reverse());
  }
  return out.slice(0,15);
}
function meta(g){
  const me=ST.user.toLowerCase(), w=g.white, b=g.black;
  const color=String(w.username||'').toLowerCase()==me?'w':'b', my=color=='w'?w:b, op=color=='w'?b:w;
  const draws=['agreed','repetition','stalemate','insufficient','50move','timevsinsufficient'];
  return {id:g.uuid||g.url,color,my,op,w,b,res:my.result=='win'?'win':draws.includes(my.result)?'draw':'loss',tc:g.time_class,end:g.end_time,pgn:g.pgn};
}
function metaFromPgn(pgn){
  const c=new Chess();if(!c.load_pgn(pgn,{sloppy:true}))return null;
  const h=c.header(), me=(ST.user||'').toLowerCase();
  const color=String(h.Black||'').toLowerCase()==me?'b':'w';
  const w={username:h.White||'Белые',rating:h.WhiteElo},b={username:h.Black||'Чёрные',rating:h.BlackElo};
  const r=h.Result;
  return {id:'pgn'+pgn.length+'_'+(h.Date||''),color,my:color=='w'?w:b,op:color=='w'?b:w,w,b,res:r=='1/2-1/2'?'draw':(r=='1-0')==(color=='w')&&r!='*'?'win':'loss',tc:null,end:null,pgn};
}
function parse(pgn){
  const g=new Chess();if(!g.load_pgn(pgn,{sloppy:true}))return null;
  const hist=g.history({verbose:true}), h=new Chess(), fens=[h.fen()], mv=[];
  for(const m of hist){
    const r=h.move({from:m.from,to:m.to,promotion:m.promotion});
    mv.push({from:m.from,to:m.to,promotion:m.promotion,san:r.san,color:m.color});
    fens.push(h.fen());
  }
  return mv.length?{fens,mv}:null;
}

/* ---------- анализ ---------- */
const mat=f=>{let w=0,b=0;for(const ch of f.split(' ')[0]){const l=ch.toLowerCase();if(VAL[l]){if(ch===l)b+=VAL[l];else w+=VAL[l]}}return[w,b]};
const ahead=(f,c)=>{const[w,b]=mat(f);return c=='w'?w-b:b-w};
function sac(P,pos,i){
  const nb=pos[i+1].best;if(!nb)return false;
  const mc=P.mv[i].color, d=f=>{const[w,b]=mat(f);return mc=='w'?w-b:b-w};
  const c=new Chess(P.fens[i+1]);
  if(!c.move({from:nb.slice(0,2),to:nb.slice(2,4),promotion:nb[4]}))return false;
  const to=nb.slice(2,4);
  const back=Math.max(0,...c.moves({verbose:true}).filter(x=>x.to===to&&x.captured).map(x=>VAL[x.captured]||0));
  return d(P.fens[i])-d(c.fen())-back>=2;
}
function classify(P,pos){
  const n=P.mv.length, cls=[], loss=[];
  for(let i=0;i<n;i++){
    const m=P.mv[i], u=m.from+m.to+(m.promotion||''), p=pos[i], q=pos[i+1];
    const vb=clampv(p.s), va=-clampv(q.s);
    let L=Math.max(0,win(vb)-win(va));if(u===p.best)L=0;
    loss.push(L);
    const prev=i>0?loss[i-1]:0;
    let c;
    if(L<=0.5){
      c='best';
      const alt=p.alt===null?null:clampv(p.alt);
      if(u===p.best){
        if(!m.promotion&&win(va)>=40&&ahead(P.fens[i],m.color)<5&&sac(P,pos,i))c='brilliant';
        else if(alt!==null&&win(vb)-win(alt)>=12&&win(vb)<=92&&win(va)>=35)c='great';
      }
    }else if(L<2)c='excellent';else if(L<5)c='good';else if(L<10)c='inacc';else if(L<20)c='mistake';else c='blunder';
    if(c=='mistake'&&prev>=10&&win(vb)>=60)c='miss';
    cls.push(c);
  }
  const acc={w:[],b:[]};
  loss.forEach((L,i)=>acc[P.mv[i].color].push(Math.max(0,Math.min(100,103.1668*Math.exp(-0.04354*L)-3.1669))));
  const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
  return {pos,cls,loss,acc:{w:avg(acc.w),b:avg(acc.b)}};
}
async function analyseGame(P,tok,onP){
  const n=P.mv.length, pos=[];
  while(!engine){await sleep(200);if(tok!=ST.tok)return null}
  for(let i=0;i<=n;i++){
    if(tok!=ST.tok)return null;
    const c=new Chess(P.fens[i]);
    if(c.game_over())pos.push({s:c.in_checkmate()?-100000:0,best:null,alt:null});
    else{
      const r=await engine.search(P.fens[i],{multi:2,go:'go movetime '+ST.speed,alive:()=>tok==ST.tok});
      if(!r||tok!=ST.tok)return null;
      let alt=null;for(const k in r.sc)if(k!==r.best)alt=alt===null?r.sc[k]:Math.max(alt,r.sc[k]);
      pos.push({s:r.sc[r.best]===undefined?0:r.sc[r.best],best:r.best,alt});
    }
    onP(i+1,n+1);
  }
  return classify(P,pos);
}
const wscore=(P,res,i)=>{const s=res.pos[i].s;return new Chess(P.fens[i]).turn()=='w'?s:-s};
const showScore=s=>{if(Math.abs(s)>90000)return (s>0?'M':'-M')+(100000-Math.abs(s));const v=s/100;return (v>0?'+':'')+v.toFixed(1)};

/* ---------- интерфейс ---------- */
const R=()=>$('rv');
function build(){
  R().innerHTML='<div id="rvp" class="card"></div><div id="rvs" class="card" hidden></div><div id="rvg"></div>'+
  '<div id="rvv" hidden><button class="b ghost" id="rvback">← К списку партий</button>'+
  '<div class="pl" id="plt"></div><div class="bw"><div class="evb"><div id="evw"></div><i id="evt"></i></div><div id="rb" class="board"></div></div><div class="pl" id="plb"></div>'+
  '<div id="cmt" class="card"></div><div class="ctl"><button class="b" data-a="0">⏮</button><button class="b" data-a="-1">◀</button><button class="b" data-a="1">▶</button><button class="b" data-a="9">⏭</button></div>'+
  '<div class="ctl2"><button class="b ghost" id="bestbtn">Показать лучший ход</button><button class="b ghost" id="flipbtn">⇅ Перевернуть</button></div>'+
  '<svg id="gr" viewBox="0 0 300 64" preserveAspectRatio="none"></svg><div id="sum" class="card"></div><div id="mvs"></div></div>';
  R().querySelectorAll('.ctl button').forEach(b=>b.onclick=()=>step(+b.dataset.a));
  $('bestbtn').onclick=()=>{V.arrow=!V.arrow;draw()};
  $('flipbtn').onclick=()=>{V.o=V.o=='w'?'b':'w';draw()};
  $('rvback').onclick=()=>{ST.tok++;V=null;$('rvv').hidden=true;refresh(false)};
  $('gr').onclick=e=>{const r=$('gr').getBoundingClientRect();goto_(Math.round((e.clientX-r.left)/r.width*V.P.mv.length))};
}
function profile(){
  const p=$('rvp');
  if(!ST.user){
    p.innerHTML='<b>Профиль chess.com</b><div class="row"><input id="nick" placeholder="Ник на chess.com" autocapitalize="none" autocomplete="off"><button class="b" id="nickok">Сохранить</button></div><div id="nickerr" class="err"></div>';
    $('nickok').onclick=async()=>{
      const u=$('nick').value.trim();
      if(!/^[A-Za-z0-9_-]{3,25}$/.test(u)){$('nickerr').textContent='Ник: латиница, цифры, _ и -';return}
      $('nickerr').textContent='Проверяю…';
      try{const d=await jget(API+u.toLowerCase());ST.user=d.username||u;ST.joined=d.joined||null;store('cs.user',ST.user);store('cs.joined',ST.joined||'');profile();refresh(true)}
      catch(e){$('nickerr').textContent=e.status==404?'Такого ника нет на chess.com':'Не удалось связаться с chess.com ('+e.message+'). Проверь интернет.'}
    };
  }else{
    const j=ST.joined?' · на chess.com с '+new Date(ST.joined*1000).toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}):'';
    p.innerHTML='<div class="row"><div style="flex:1;min-width:0"><b>'+esc(ST.user)+'</b><span class="mut">'+esc(j)+'</span></div><button class="b ghost" id="chg">Сменить</button></div>'+
    '<label>Глубина разбора<select id="spd"><option value="300">Быстро</option><option value="700">Обычно</option><option value="2000">Глубоко (долго)</option></select></label>'+
    '<details><summary>Вставить партию вручную (PGN)</summary><textarea id="pgn" rows="4" placeholder="Вставь PGN"></textarea><button class="b" id="pgnok">Разобрать</button></details>';
    $('spd').value=String(ST.speed);
    $('spd').onchange=()=>{ST.speed=+$('spd').value;store('cs.speed',ST.speed)};
    $('chg').onclick=()=>{ST.tok++;store('cs.user',null);ST.user=null;V=null;$('rvv').hidden=true;$('rvg').textContent='';status(null);profile()};
    $('pgnok').onclick=()=>{const m=metaFromPgn($('pgn').value.trim());if(!m)return status('err','Не получилось прочитать PGN.');openGame(m)};
  }
}
function status(kind,text,pct){
  const s=$('rvs');
  if(!kind){s.hidden=true;return}
  s.hidden=false;
  s.innerHTML='<div>'+esc(text||'')+'</div>'+(pct!==undefined?'<div class="prog"><div style="width:'+pct+'%"></div></div><button class="b ghost" id="cancel">Отмена</button>':'')+
    (kind=='err'?'<button class="b ghost" id="retry">Повторить</button>':'');
  s.className='card'+(kind=='err'?' errc':'');
  if($('cancel'))$('cancel').onclick=()=>{ST.tok++;if(engine)engine.stop();status(null);refresh(false)};
  if($('retry'))$('retry').onclick=()=>refresh(true);
}
function list(){
  const g=$('rvg');g.textContent='';
  if(!ST.games.length)return;
  const h=document.createElement('div');h.className='mut hd';h.textContent='Последние партии';g.append(h);
  ST.games.forEach(raw=>{
    const m=meta(raw), c=cached(m.id), b=document.createElement('button');
    b.className='gm '+m.res;
    const d=m.end?new Date(m.end*1000).toLocaleDateString('ru-RU',{day:'numeric',month:'short'}):'';
    b.innerHTML='<i class="dot '+m.color+'"></i><span class="gn"><b>'+esc(m.op.username)+'</b> ('+esc(m.op.rating||'?')+')<small>'+esc((TC[m.tc]||'')+' · '+d)+'</small></span>'+
      '<span class="gr">'+(m.res=='win'?'Победа':m.res=='loss'?'Поражение':'Ничья')+(c?'<small>точность '+c.acc[m.color].toFixed(0)+'%</small>':'')+'</span>';
    b.onclick=()=>openGame(m);g.append(b);
  });
}
const cached=id=>{try{return JSON.parse(store('cs.rv.'+id))}catch(e){return null}};
function save(id,res){
  try{store('cs.rv.'+id,JSON.stringify(res));
    const idx=JSON.parse(store('cs.rvidx')||'[]').filter(x=>x!=id);idx.push(id);
    while(idx.length>40)store('cs.rv.'+idx.shift(),null);store('cs.rvidx',JSON.stringify(idx))}catch(e){}
}
async function refresh(auto){
  if(!ST.user)return;
  const tok=++ST.tok;
  status('load','Ищу твои последние партии на chess.com…');
  try{
    const g=await loadGames(ST.user);
    if(tok!=ST.tok)return;
    ST.games=g;status(null);list();
    if(!g.length)return status('err','Партий пока нет. Сыграй на chess.com и нажми «Повторить».');
    if(auto)openGame(meta(g[0]));
  }catch(e){if(tok==ST.tok)status('err','Не получилось загрузить партии: '+e.message+'. Проверь интернет или вставь PGN вручную.')}
}
async function openGame(m){
  const P=parse(m.pgn);
  if(!P)return status('err','Не удалось прочитать партию.');
  const tok=++ST.tok;
  let res=cached(m.id);
  if(!res||res.v!==2||res.pos.length!=P.fens.length||res.speed<ST.speed){
    window.scrollTo(0,0);
    status('load','Stockfish разбирает партию…',0);
    res=await analyseGame(P,tok,(i,n)=>{if(tok==ST.tok)status('load','Разбираю позицию '+i+' из '+n+'…',Math.round(i/n*100))});
    if(!res||tok!=ST.tok)return;
    res.v=2;res.speed=ST.speed;save(m.id,res);status(null);list();
  }
  status(null);
  V={m,P,res,cur:0,o:m.color,arrow:false};
  $('rvv').hidden=false;$('rvg').textContent='';
  goto_(0);summary();moves();
}

/* ---------- экран разбора ---------- */
const sanBest=(P,i)=>{const b=V.res.pos[i].best;if(!b)return null;const r=new Chess(P.fens[i]).move({from:b.slice(0,2),to:b.slice(2,4),promotion:b[4]});return r&&r.san};
function goto_(i){V.cur=Math.max(0,Math.min(V.P.mv.length,i));draw();const a=document.querySelector('#mvs .on');if(a)a.classList.remove('on');const e=document.querySelector('#mvs [data-p="'+V.cur+'"]');if(e){e.classList.add('on');const bx=$('mvs');bx.scrollTop=e.offsetTop-bx.offsetTop-bx.clientHeight/2}}
function step(a){goto_(a==0?0:a==9?V.P.mv.length:V.cur+a)}
function plbar(el,side){
  const w=side=='w'?V.m.w:V.m.b, a=V.res.acc[side];
  el.innerHTML='<span class="dot '+side+'"></span><b>'+esc(w.username)+'</b> <span class="mut">'+esc(w.rating||'')+'</span><span class="acc">'+(a===null?'':'Точность '+a.toFixed(1)+'%')+'</span>';
}
function draw(){
  const {P,res,cur}=V;
  const top=V.o=='w'?'b':'w', bot=V.o;
  plbar($('plt'),top);plbar($('plb'),bot);
  const b=$('rb');b.textContent='';
  const c=new Chess(P.fens[cur]), mv=cur?P.mv[cur-1]:null, cl=cur?res.cls[cur-1]:null;
  for(let i=0;i<64;i++){
    const k=V.o=='w'?i:63-i,f=k%8,r=8-(k>>3),sq='abcdefgh'[f]+r;
    const e=document.createElement('div');e.className='sq'+((f+r)%2?' d':'');
    if(mv&&(sq==mv.from||sq==mv.to))e.classList.add('last');
    const p=c.get(sq);
    if(p){const s=document.createElement('span');s.className='p '+p.color+p.type;e.append(s)}
    if(mv&&sq==mv.to){const d=document.createElement('span');d.className='bdg';d.style.background=CL[cl][2];d.textContent=CL[cl][1];e.append(d)}
    b.append(e);
  }
  // стрелка лучшего хода
  const bestU=cur?res.pos[cur-1].best:null;
  const u=mv&&mv.from+mv.to+(mv.promotion||'');
  if(bestU&&u!==bestU&&(V.arrow||BAD.includes(cl))){
    const xy=s=>{const f='abcdefgh'.indexOf(s[0]),r=+s[1];return[(V.o=='w'?f:7-f)+.5,(V.o=='w'?8-r:r-1)+.5]};
    const[x1,y1]=xy(bestU.slice(0,2)),[x2,y2]=xy(bestU.slice(2,4)),dx=x2-x1,dy=y2-y1,l=Math.hypot(dx,dy),k=(l-.55)/l;
    b.insertAdjacentHTML('beforeend','<svg class="arrow" viewBox="0 0 8 8"><defs><marker id="ah" markerWidth="4" markerHeight="4" refX="2" refY="2" orient="auto"><path d="M0,0L4,2L0,4z" fill="#81b64c"/></marker></defs><line x1="'+x1+'" y1="'+y1+'" x2="'+(x1+dx*k)+'" y2="'+(y1+dy*k)+'" stroke="#81b64c" stroke-width=".2" stroke-linecap="round" opacity=".9" marker-end="url(#ah)"/></svg>');
  }
  $('bestbtn').textContent=V.arrow?'Скрыть лучший ход':'Показать лучший ход';
  // полоска оценки
  const ew=wscore(P,res,cur), wp=win(clampv(ew));
  const evw=$('evw');evw.style.height=wp+'%';evw.style.top=V.o=='w'?'auto':'0';evw.style.bottom=V.o=='w'?'0':'auto';
  const t=$('evt');t.textContent=showScore(ew).replace('-','');t.style.top='auto';t.style.bottom='auto';
  const whiteOnBottom=V.o=='w';t.style[(ew>=0)==whiteOnBottom?'bottom':'top']='2px';t.className=ew>=0?'dk':'lt';
  // комментарий
  const cm=$('cmt');
  if(!cur)cm.innerHTML='Начальная позиция. Листай кнопками ▶ ◀ или нажимай на ходы ниже.';
  else{
    const n=Math.ceil(cur/2),sanB=sanBest(P,cur-1),L=res.loss[cur-1];
    let h='<div class="ch"><span class="bdg2" style="background:'+CL[cl][2]+'">'+CL[cl][1]+'</span><b>'+n+(mv.color=='w'?'. ':'… ')+esc(mv.san)+'</b> — '+CL[cl][0]+'<span class="mut"> '+showScore(wscore(P,res,cur))+'</span></div>';
    if(BAD.includes(cl))h+='<div>Лучше было <b>'+esc(sanB||'?')+'</b>. Потеря: −'+L.toFixed(0)+'% шансов на победу.</div>';
    else if(cl=='brilliant')h+='<div>Жертва, которая оправдана: лучший ход в позиции.</div>';
    else if(cl=='great')h+='<div>Единственный сильный ход: остальные заметно хуже.</div>';
    else if(cl=='best')h+='<div>Лучший ход по Stockfish.</div>';
    else h+='<div>Почти как лучший'+(sanB?' ('+esc(sanB)+')':'')+'.</div>';
    cm.innerHTML=h;
  }
  graph();
}
function graph(){
  const {P,res,cur}=V, n=P.mv.length, g=$('gr');
  const X=i=>i/n*300, Y=i=>64-64*win(clampv(wscore(P,res,i)))/100;
  let d='M0,64';for(let i=0;i<=n;i++)d+=' L'+X(i).toFixed(1)+','+Y(i).toFixed(1);d+=' L300,64Z';
  let s='<rect width="300" height="64" fill="#403d39"/><path d="'+d+'" fill="#e8e6e1"/><line x1="0" x2="300" y1="32" y2="32" stroke="#888" stroke-width=".4"/>';
  res.cls.forEach((c,i)=>{if(c=='blunder'||c=='mistake'||c=='miss'||c=='brilliant')s+='<circle cx="'+X(i+1).toFixed(1)+'" cy="'+Y(i+1).toFixed(1)+'" r="2.6" fill="'+CL[c][2]+'" stroke="#222" stroke-width=".5"/>'});
  s+='<line x1="'+X(cur)+'" x2="'+X(cur)+'" y1="0" y2="64" stroke="#e9c46a" stroke-width="1.2"/>';
  g.innerHTML=s;
}
function summary(){
  const {m,res,P}=V, cnt={w:{},b:{}};
  res.cls.forEach((c,i)=>{const s=P.mv[i].color;cnt[s][c]=(cnt[s][c]||0)+1});
  let h='<div class="sg"><div class="sh"></div><div class="sh">'+esc(m.w.username)+'</div><div class="sh">'+esc(m.b.username)+'</div>'+
   '<div>Точность</div><div class="big">'+(res.acc.w===null?'–':res.acc.w.toFixed(1))+'</div><div class="big">'+(res.acc.b===null?'–':res.acc.b.toFixed(1))+'</div>';
  ORDER.forEach(c=>{h+='<div class="lg"><span class="bdg2" style="background:'+CL[c][2]+'">'+CL[c][1]+'</span>'+CL[c][0]+'</div><div>'+(cnt.w[c]||0)+'</div><div>'+(cnt.b[c]||0)+'</div>'});
  $('sum').innerHTML=h+'</div>';
}
function moves(){
  const {P,res}=V;let h='';
  for(let i=0;i<P.mv.length;i+=2){
    h+='<div class="mr"><span class="mn">'+(i/2+1)+'.</span>';
    for(let j=i;j<i+2;j++)h+=j<P.mv.length?'<button data-p="'+(j+1)+'">'+esc(P.mv[j].san)+'<i style="background:'+CL[res.cls[j]][2]+'">'+CL[res.cls[j]][1]+'</i></button>':'<span></span>';
    h+='</div>';
  }
  $('mvs').innerHTML=h;
  $('mvs').querySelectorAll('button').forEach(b=>b.onclick=()=>goto_(+b.dataset.p));
}

/* ---------- вкладки ---------- */
function tab(t){
  document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t==t));
  $('pl').hidden=t!='play';R().hidden=t!='rev';
  if(t=='rev'){
    gen++;if(engine)engine.stop();
    if(!R().firstChild)build();
    profile();
    if(ST.user&&!V&&!ST.busy)refresh(true);
  }else{
    ST.tok++;
    if(engine&&!over){if(game.turn()==me)analyse();else reply()}
  }
}
ST.user=store('cs.user')||null;ST.joined=+store('cs.joined')||null;ST.speed=+store('cs.speed')||700;
document.querySelectorAll('#tabs button').forEach(b=>b.onclick=()=>tab(b.dataset.t));
window.__rv={ST,get V(){return V},tab};
})();
