// A tile of Water ice smashed by a blow, pixel for pixel the tile it replaces on its first frame. The recipe is Ice shatter's: cracks
// race out from the middle, a white frame, then it bursts into chunks that crumble as they go, with shards and a little ice dust. Seen
// from above there is no floor for them to land on: the chunks spread over the water and sink, and only the shards are thrown up.
import { clamp, ease, mix, smooth, rand, rng, TAU, WHITE } from "../vendor/src/core/index.js";
import { PALETTE, SIZE, tileOf } from "./water-ice.js";

export const SECONDS = 0.6;
const H = SIZE / 2, FLASH = 0.08, BURST = 0.14;
export const meta = {
  name: "Water ice break",
  desc: "A square of ice cracks, flashes white and bursts into chunks that sink.",
  size: [128, 124],
  origin: [64, 58],
  duration: SECONDS,
  loop: false,
  fps: 30,
  options: { palette: PALETTE, seed: 0 },
};

export function create(o) {
  const T = tileOf(o.seed, o.palette), C = T.C, R = rng(o.seed, 7);
  // chunks: each pixel goes with the nearest of a few points
  const points = Array.from({ length: 11 }, () => {
    const x = R.range(-H, H), y = R.range(-H, H), a = Math.atan2(y, x) + R.range(-0.5, 0.5), d = R.range(9, 24);
    return { x, y, vx: Math.cos(a) * d, vy: Math.sin(a) * d * 0.8, sink: R.range(0.55, 1), crumble: R.range(0.2, 0.8) };
  });
  const owner = (x, y) => {
    let best = 0, a = 1e9;
    points.forEach((q, i) => {
      const d = Math.hypot(x - q.x, y - q.y);
      if (d < a) (a = d), (best = i);
    });
    return points[best];
  };
  const pixels = [];
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      pixels.push({ x: x - H, y: y - H, c: T.color[i], a: T.alpha[i], q: owner(x - H, y - H), r: rand(x, y, o.seed, 5), crack: T.crackAt[i] });
    }
  const shards = Array.from({ length: 16 }, () => {
    const a = R.range(0, TAU), sp = R.range(30, 110);
    return { x: R.range(-H, H), y: R.range(-H, H), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7, up: R.range(40, 130), s: R.chance(0.3) ? 2 : 1, life: R.range(0.26, 0.42), c: C[R.int(5, 7)] };
  });
  const dust = Array.from({ length: 7 }, () => {
    const a = R.range(0, TAU), sp = R.range(10, 34);
    return { x: Math.cos(a) * 14, y: Math.sin(a) * 12, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7, r: R.range(4, 8) };
  });
  return {
    update() {},
    draw(p, t) {
      if (t < FLASH) {
        const reach = 70 * (t / FLASH);
        for (const q of pixels) {
          if (q.crack < reach) p.px(q.x, q.y, WHITE);
          else if (q.a >= 1) p.px(q.x, q.y, q.c);
          else p.blend(q.x, q.y, q.c, q.a);
        }
        return;
      }
      if (t < BURST) {
        for (const q of pixels) p.px(q.x, q.y, WHITE);
        return;
      }
      const u = clamp((t - BURST) / (SECONDS - BURST - 1 / 30)), e = ease.outCubic(u);
      for (const q of pixels) {
        const k = q.q;
        if (q.r * 0.7 + k.crumble * 0.3 < smooth(0.1, 1, u) * 1.02) continue;
        // a chunk is seen by its broken edges more than its clear middle, so it is solider than the tile was
        p.blend(q.x + k.vx * e, q.y + k.vy * e, mix(q.c, C[3], smooth(0.3, 1, u) * k.sink), (q.a * 0.5 + 0.5) * (1 - 0.55 * smooth(0.4, 1, u) * k.sink));
      }
      for (const q of dust) p.disc(q.x + q.vx * t, q.y + q.vy * t, q.r * (0.6 + u), C[6], 0.3 * (1 - u));
      for (const q of shards) {
        const age = t - BURST;
        if (age > q.life) continue;
        const h = q.up * age - 260 * age * age, x = q.x + q.vx * age, y = q.y + q.vy * age - Math.max(0, h);
        p.rect(x, y, q.s, q.s, q.c);
      }
    },
  };
}
