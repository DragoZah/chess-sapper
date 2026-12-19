# Шахматный сапёр

Шахматы + сапёр для Android. Засчитывается только лучший ход по Stockfish, остальные ходы помечены цифрами опасности от 1 до 8, а ходы, оставляющие короля под шахом, — минами.

**[Скачать APK](https://github.com/DragoZah/chess-sapper/raw/main/dist/ChessSapper.apk)**

## Структура
- `web/` — сама игра (HTML + JS)
- `android/` — Android-обёртка (WebView)
- `build.sh` — сборка APK, инструкция в начале файла

## Лицензия
GPL-3.0. Используются [Stockfish.js 19](https://github.com/nmrugg/stockfish.js) (GPL-3.0), [chess.js 0.10.3](https://github.com/jhlywa/chess.js) (BSD-2-Clause), фигуры cburnett из [chessground](https://github.com/lichess-org/chessground).

Список дебютов: [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) (CC0).
