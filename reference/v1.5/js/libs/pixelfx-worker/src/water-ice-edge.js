// The near edge of a sheet of Water ice, the one side of a thick slab the camera can see: a band hanging below the tile, as Ice shatter
// draws its block's front. A white lip where it meets the top, deep clear ice bending the light into slanted shafts, a bright line
// where the light gathers at the foot, then the slab's shadow on the water. The top above it is see-through, so this would show through
// any ice lying on it: the game keeps one only under a tile with no ice below. seed = column of the pattern, so it runs on across joins.
import { fit, mix, rand } from "../vendor/src/core/index.js";
import { PALETTE, PERIOD, SIZE } from "./water-ice.js";

export const DEPTH = 9;
const H = SIZE / 2, SHADOW = 3;
export const meta = {
  name: "Water ice edge",
  desc: "The front of a slab of clear ice, a band below a tile.",
  size: [52, 18],
  origin: [26, 2],
  duration: 0.1,
  loop: true,
  fps: 10,
  options: { palette: PALETTE, seed: 0 },
};

const cache = new Map();
function bandOf(seed, palette) {
  const key = seed + ":" + palette.join();
  if (cache.has(key)) return cache.get(key);
  const C = fit(palette, 8), n = SIZE * DEPTH, color = new Int32Array(n), alpha = new Float32Array(n), span = SIZE * PERIOD, ix = (seed % PERIOD) * SIZE;
  for (let x = 0; x < SIZE; x++) {
    const w = x + ix;
    color[x] = rand(w % span, 4) < 0.2 ? C[6] : C[7];
    alpha[x] = 1;
    for (let y = 1; y < DEPTH; y++) {
      const i = y * SIZE + x, shaft = rand(((w + y) % span) >> 3, 2);
      // deep and clear, a few shafts of light in it, its lower rows darker
      color[i] = shaft < 0.12 ? C[5] : y < 3 ? C[4] : y < 6 ? mix(C[3], C[4], 0.5) : C[3];
      alpha[i] = shaft < 0.12 ? 0.8 : 0.62;
    }
    const gather = (DEPTH - 2) * SIZE + x, foot = (DEPTH - 1) * SIZE + x;
    color[gather] = rand(w % span, 6) < 0.72 ? C[6] : C[5];
    alpha[gather] = 0.9;
    color[foot] = C[2];
    alpha[foot] = 0.66;
  }
  const band = { C, color, alpha };
  cache.set(key, band);
  return band;
}

export function create(o) {
  const B = bandOf(o.seed, o.palette);
  return {
    update() {},
    draw(p) {
      for (let y = 0; y < DEPTH; y++)
        for (let x = 0; x < SIZE; x++) {
          const i = y * SIZE + x;
          if (B.alpha[i] >= 1) p.px(x - H, y, B.color[i]);
          else p.blend(x - H, y, B.color[i], B.alpha[i]);
        }
      for (let y = 0; y < SHADOW; y++) for (let x = 0; x < SIZE; x++) p.blend(x - H, DEPTH + y, B.C[0], 0.34 - y * 0.1);
    },
  };
}
