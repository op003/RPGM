# MOSSFIRE — The First Lantern

A small, original browser-based fantasy RPG prototype. Explore Mosslight Hollow, help Mira relight the old shrine, gather ember seeds, and survive a short turn-based encounter.

## Run locally

The game uses native ES modules, so serve the project over HTTP instead of opening `index.html` directly:

```sh
python3 -m http.server 8000
```

Open <http://localhost:8000>.

## Controls

- Arrow keys or WASD: move
- Enter or Space: interact / advance dialogue
- Battle: click an action or press 1, 2, or 3
- Mobile: use the on-screen directional pad and interact button

## Tests

```sh
npm test
```

## Deploy

This is a static site and can be deployed on Vercel without a build step. The project is designed to work from the repository root.

## Structure

- `src/core/`: keyboard and touch input
- `src/data/`: world map, NPCs, and objects
- `src/entities/`: player movement
- `src/rendering/`: canvas world renderer
- `src/scenes/`: game flow and interactions
- `src/systems/`: quest, battle, and persistence rules
- `test/`: Node.js unit tests
- `GAME_DESIGN.md`: concept and first-slice design
