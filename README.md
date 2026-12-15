# MOSSFIRE — The First Lantern

An original, browser-based fantasy adventure RPG. Explore Mosslight Hollow and Elderfern Glade, gather renewable resources, craft a potion at the village campfire, and follow the quest to relight the old shrine.

## Run locally

The game uses native ES modules, so serve the project over HTTP instead of opening `index.html` directly:

```sh
python3 -m http.server 8000
```

Open <http://localhost:8000>.

## Controls

- Arrow keys or WASD: move and pass through marked area gates
- Enter or Space: interact / advance dialogue
- Battle: click an action or press 1, 2, or 3
- Mobile: use the on-screen directional pad and interact button
- Collecting: face a glowing plant, berry bush, or ore node and interact; nodes respawn after a short cooldown
- Crafting: interact with the village campfire; recipe is 2 herbs + 1 berry for 1 potion

## Tests

```sh
npm test
```

## Deploy

This is a static site and can be deployed on Vercel without a build step. The project is designed to work from the repository root. `.vercelignore` keeps the reference-only bundle out of the public deployment.

## Structure

- `src/core/`: keyboard and touch input
- `src/data/`: two area maps, NPCs, exits, and resource nodes
- `src/entities/`: player movement
- `src/rendering/`: canvas world renderer and readable resource sprites
- `src/scenes/`: game flow, area transitions, and interactions
- `src/systems/`: quest, battle, resource gathering/crafting, and local save rules
- `reference/v1.5/`: read-only adventure-design reference; not loaded by the game
- `test/`: Node.js unit tests
- `GAME_DESIGN.md`: concept and current web vertical-slice scope
- `MZ_PORT_PLAN.md`: separate RPG Maker MZ port plan, prerequisites, and reference-use boundaries
