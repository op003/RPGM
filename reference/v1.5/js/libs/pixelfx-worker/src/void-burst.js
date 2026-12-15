// Void burst: Dark explosion's `build` as a bolt's hit, about 40% of its size: the flash with the black star cut across it,
// a small black sphere that burns for a moment and goes, a single ring, a few shards and little smoke. See src/dark-explosion.js.
import { VOID } from "../vendor/src/fx/shadow/_lib.js";
import { build } from "./dark-explosion.js";

export const meta = {
  name: "Void burst",
  desc: "A small black star cut across a violet-white flash, a ring, a sphere that burns for a moment and goes, a few shards.",
  size: [200, 200],
  origin: [100, 100],
  duration: 0.9,
  loop: false,
  fps: 30,
  options: { palette: VOID, seed: 6 },
};

// a bolt goes off with every shot, so the star and flash carry it: one ring, and smoke that's gone before it ends
export const create = build({ size: 0.42, count: 0.4, smoke: 0.3, soot: 0.4, shove: 0, rings: 1, burn: 0.2, pop: 0.32, star: 36, flash: 15 });
