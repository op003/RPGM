# RPGM

A small, dependency-free foundation for a browser-based, RPG Maker-style game.
The project is organized into separate input, world-data, player, game-loop, and
rendering modules so new RPG systems can be added without coupling them to the
canvas or the main loop.

The linked [RPGMakerMV project](https://github.com/triacontane/RPGMakerMV) is a
plugin collection rather than an engine. This starter uses original,
browser-native code and applies the same modular approach to its game systems.

## Run

Serve this directory over HTTP (ES modules are not available from `file://`):

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

Run the unit tests with Node.js:

```sh
npm test
```

## Controls

- Arrow keys or WASD: move
- Enter or Space: talk to the character you are facing
- Enter, Space, or Escape: close dialogue

## Structure

- `src/core/`: keyboard input and the game loop
- `src/data/`: starting-map and character data
- `src/entities/`: player behavior and movement
- `src/rendering/`: canvas drawing
- `src/scenes/`: the active world scene
- `test/`: Node.js unit tests
