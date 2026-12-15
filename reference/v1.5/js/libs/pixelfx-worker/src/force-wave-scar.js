// Force wave scar: the cut a Force wave leaves in the ground as it passes, one length of it. The game drops these along the
// wave's path nose to tail, where they stay while the wave runs on. Each opens white-hot with a kick of grit, cools down the
// red of the blade to a black crack, and fades away. Its ends sit on y = 0 so that lengths join up, whichever way each is flipped.
import { clamp, lerp, smooth, seg, rand, rng, hex, bolt } from "../vendor/src/core/index.js";

export const HOT = 0.4, COOL = 1.2;
export const meta = {
  name: "Force wave scar",
  desc: "One length of the cut a Force wave leaves in the ground: it opens white-hot with a kick of grit, cools to a black crack and fades.",
  size: [112, 76],
  origin: [56, 50],
  duration: HOT + COOL,
  loop: false,
  fps: 30,
  options: { seed: 3 },
};
export const PARTS = { in: { start: 0, seconds: HOT }, out: { start: HOT, seconds: COOL } };

const INK = hex("#050103"), ROCK = ["#2e2024", "#54403f", "#7c6058"].map(hex);
const C = ["#2a0306", "#5a070c", "#a40b12", "#d81f2a", "#ff4043", "#ff7d6a", "#ffc4ae", "#fff1e6"].map(hex);
const HALF = 22;

function crack(seed) {
  const r = rng(seed * 5 + 1), main = [[-HALF, 0]], side = [];
  // a short jagged tear, no long curve in it, so that lengths laid end to end run straight
  for (let x = -HALF + 3 + r.next() * 3; x < HALF - 3; x += 3 + r.next() * 4) main.push([x, (r.next() - 0.5) * 6.5]);
  main.push([HALF, 0]);
  for (let i = 0; i < 4; i++) {
    const at = main[2 + Math.floor(r.next() * (main.length - 4))], a = (r.next() < 0.5 ? 1 : -1) * (0.5 + r.next() * 0.7) + (r.next() < 0.5 ? 0 : Math.PI), l = 5 + r.next() * 10;
    side.push(bolt(r, at[0], at[1], at[0] + Math.cos(a) * l, at[1] + Math.sin(a) * l * 0.5, { jag: 0.2, depth: 2 }));
  }
  return { main, side };
}

function draw(p, t, o, K) {
  const heat = 1 - seg(t, 0, 0.3), red = 1 - seg(t, 0.25, 0.8), gone = smooth(1.05, HOT + COOL - 0.04, t);
  const open = smooth(0, 0.07, t), a = 1 - gone;
  // floor light first, so that the crack stays black over it
  for (let i = 3; i < K.main.length; i += 3) {
    const A = K.main[i - 3], B = K.main[i];
    p.glowLine(A[0], A[1], B[0], B[1], 16, C[3], 0.4 * red * a);
  }
  const edge = (u) => lerp(0.6, 1, Math.sin(Math.PI * clamp(u)));
  for (let i = 1; i < K.main.length; i++) {
    const A = K.main[i - 1], B = K.main[i], w = open * 3.2 * edge((i - 0.5) / (K.main.length - 1));
    for (let y = -w; y <= w; y += 1) p.line(A[0], A[1] + y, B[0], B[1] + y, INK, a);
    if (red > 0) {
      const c = C[Math.round(lerp(lerp(1, 4, red), 7, heat))];
      p.line(A[0], A[1], B[0], B[1], c, a);
      p.line(A[0], A[1] + 1, B[0], B[1] + 1, c, a);
    }
  }
  for (const b of K.side) p.polyline(b, red > 0.4 ? C[3] : INK, a * open);
  // the grit it kicks up
  for (let i = 0; i < 9; i++) {
    const u = t / (0.3 + 0.4 * rand(i, o.seed, 1));
    if (u >= 1) continue;
    const x = (rand(i, o.seed, 2) - 0.5) * 40 + (rand(i, o.seed, 3) - 0.5) * 22 * u, h = (6 + 26 * rand(i, o.seed, 4)) * 4 * u * (1 - u);
    p.rect(x, -h, 1 + (i % 3 === 0 ? 1 : 0), 1 + (i % 4 === 0 ? 1 : 0), i % 2 ? ROCK[0] : INK);
  }
  for (let i = 0; i < 7; i++) {
    const u = (t - 0.05 * rand(i, o.seed, 5)) / (0.45 + 0.5 * rand(i, o.seed, 6));
    if (u < 0 || u >= 1) continue;
    const x = (rand(i, o.seed, 7) - 0.5) * 42 + 4 * Math.sin(u * 6 + i), y = -2 - (8 + 26 * rand(i, o.seed, 8)) * u;
    p.px(x, y, u < 0.5 ? C[5] : C[3]);
    p.light(x, y, C[4], 0.4 * (1 - u));
  }
}

export function create(o) {
  const K = crack(o.seed), from = PARTS[o.part]?.start ?? 0;
  return { update() {}, draw: (p, t) => draw(p, from + t, o, K) };
}
