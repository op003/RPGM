// Force wave wake: what a Force wave leaves on water, as a scar is what it leaves on land, one length of it. The game drops these
// along its path, where they stay while it runs on. The cut closes, two lines of foam open out from it, so that lengths laid one after
// another draw the V of a wake, streaks of foam thin out between them, the last of the beads plink down, and a little steam lifts off.
import { clamp, ease, noise, rand, smooth, WHITE } from "../vendor/src/core/index.js";
import { ring } from "../vendor/src/fx/water/_lib.js";
import { WATER as C } from "./force-wave-spray.js";

export const HOT = 0.4;
export const COOL = 1.2;
export const meta = {
  name: "Force wave wake",
  desc: "One length of what a Force wave leaves on water: two lines of foam opening out, streaks thinning between them, the last beads plinking down, a little steam.",
  size: [124, 92],
  origin: [62, 52],
  duration: HOT + COOL,
  loop: false,
  fps: 30,
  options: { seed: 3 },
};
export const PARTS = { in: { start: 0, seconds: HOT }, out: { start: HOT, seconds: COOL } };

const SY = 0.42;

function draw(p, t, o) {
  const S = o.seed, end = meta.duration, HALF = 25;
  // the blade's cut through the water, darker, closing up behind it
  const cut = 1 - smooth(0.1, 0.9, t);
  if (cut > 0) for (let x = -HALF; x < HALF; x++) for (let y = -3; y <= 3; y++) p.blend(x, y + noise(x * 0.2, S) * 1.5, C[1], 0.34 * cut * (1 - Math.abs(y) / 4));
  // the two lines of the wake, opening out as they age, so that lengths laid behind one another open into a V
  const open = ease.outCubic(clamp(t / 1.2)), gone = smooth(0.5, end - 0.05, t);
  for (const side of [-1, 1]) for (let x = -HALF; x < HALF; x++) {
    if (rand(x >> 2, side, S, 11) < gone) continue;
    const n = noise(x * 0.17 + side * 3, S), y = side * (2 + 17 * open) + 2.2 * n;
    p.px(x, y, t < 0.5 ? WHITE : n > 0 ? C[6] : C[5]);
    if (t < 0.8) p.px(x, y + side, C[6]);
  }
  // streaks of foam between them, drawn out along the way it went, drifting apart and shrinking away
  for (let i = 0; i < 14; i++) {
    const r = (k) => rand(i, S, k + 20), k = 1 - smooth(0.25 + 0.4 * r(1), end - 0.15, t);
    if (k <= 0) continue;
    const L = (7 + 22 * r(2)) * k, x = -HALF + (2 * HALF - 8) * r(3) + 3 * (1 - k), y = (r(4) - 0.5) * (5 + 32 * open) + 2 * noise(i, S);
    p.rect(x, y, Math.max(1, L), 1, t < 0.4 ? WHITE : r(5) < 0.5 ? C[6] : C[5]);
    if (r(6) < 0.35 && L > 8) p.rect(x + 2, y + 1, Math.max(1, L * 0.6), 1, C[5]);
  }
  // the last beads coming down, each with a little ring
  for (let i = 0; i < 9; i++) {
    const at = 0.05 + 0.75 * rand(i, S, 4), u = (t - at) / 0.26, x = (rand(i, S, 5) - 0.5) * 66, y = (rand(i, S, 6) - 0.5) * 34;
    if (u <= 0 || u >= 1) continue;
    if (u < 0.3) p.px(x, y, WHITE);
    ring(p, x, y, 1 + 6 * u, SY, 0.9 * (1 - u), C, { n: 1, seed: S + i });
  }
  // steam coming off where the hot blade went through
  for (let i = 0; i < 4; i++) {
    const u = (t - 0.02 * i) / (0.7 + 0.5 * rand(i, S, 7));
    if (u <= 0 || u >= 1) continue;
    const r = 4 + 9 * u, a = 0.42 * Math.min(1, u * 6) * Math.pow(1 - u, 1.4), x = (rand(i, S, 8) - 0.5) * 34 + 6 * u, y = -2 - 26 * u * (0.6 + 0.6 * rand(i, S, 9));
    p.disc(x, y, r, C[6], (d) => a * (1 - d * d));
  }
}

export function create(o) {
  const from = PARTS[o.part]?.start ?? 0;
  return { update() {}, draw: (p, t) => draw(p, from + t, o) };
}
