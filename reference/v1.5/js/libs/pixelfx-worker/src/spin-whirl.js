// Spin whirl: the blade light that Mistilteinn's Spinning slash keeps leaving in the air, part of the redraw of Effekseer's MGC_W2_Slash,
// stamped where the sword was every few frames so that it piles up along its path. It is a knot of swooshes, each turning about a point of
// its own: white hot at the head, cooling back through the reds, and split by noise stretched along its length into streaks that part and
// feather out, the same flames as Force wave's and no solid stroke anywhere. Dark ones run under them for the ink in the original.
// It keeps wheeling and spreading all the way out, slowing but never stopping, so that it fades out on the move.
import { clamp, ease, lerp, rand, smooth, TAU } from "../vendor/src/core/index.js";
import { C, KX, MX, MY, NB, noiseOf } from "./force-wave.js";

export const FRAMES = 18;
export const meta = {
  name: "Spin whirl",
  desc: "A knot of swooshes wheeling round, white hot at the head, cooling through red and splitting along their length into feathered streaks of flame.",
  size: [196, 196],
  origin: [98, 98],
  duration: FRAMES / 30,
  loop: false,
  fps: 30,
  options: { seed: 1 },
};

const FW = meta.size[0], FH = meta.size[1], OX = meta.origin[0], OY = meta.origin[1];

function draw(p, F, M) {
  const u = clamp(F / FRAMES), T = noiseOf(), spin = 0.38 * (F - (0.4 * F * F) / (2 * FRAMES)), grow = 1 + 0.22 * Math.pow(u, 1.2), run = ease.outCubic(clamp((F + 1) / 6)), gone = 0.34 * smooth(0.3, 1, u);
  p.shade(-OX, -OY, FW - OX, FH - OY, (px, py, o) => {
    const x = (Math.floor(px) + 0.5) / grow, y = (Math.floor(py) + 0.5) / grow;
    if (Math.hypot(x, y) > 80) return;
    let best = -9, ink = false, lit = 0;
    for (const q of M.strokes) {
      const dx = x - q.ox, dy = y - q.oy, r = Math.hypot(dx, dy), a = (((q.a - Math.atan2(dx, -dy) + spin * q.pace) % TAU) + TAU) % TAU, s = a / q.len;
      if (s >= run) continue;
      const w = q.w * Math.pow(smooth(0, 0.3, s), 0.8) * Math.pow(1 - s, 0.6), off = (r - q.r - q.drift * s) / Math.max(0.3, w);
      if (Math.abs(off) >= 1.3) continue;
      // noise pulled out along the swoosh, running back through it
      const nA = T[((((off * 7 + q.lane) | 0) & MY) << NB) | (((a * r * KX * 0.28 + F * 12 + 4096) | 0) & MX)], nB = T[((((off * 13 + q.lane + 90) | 0) & MY) << NB) | (((a * r * KX * 0.6 + F * 20 + 4096) | 0) & MX)];
      const n = nA * 0.62 + nB * 0.38, h = (q.ink ? 0.5 : 0.8) * Math.pow(1 - s, 0.9) + 0.62 * n * (0.5 + s) - 0.42 * off * off - gone * 1.25 + (off > 0.5 && s < 0.5 ? 0.3 : 0);
      if (h > best) { best = h; ink = q.ink; }
      if (!q.ink) lit = Math.max(lit, 0.3 * (1 - gone) * (1 - s) * Math.exp(-Math.max(0, Math.abs(off) - 0.5) * 2.4));
    }
    if (lit > 0.012) { o.l = C[3]; o.k = lit; }
    if (ink) return best > 0.26 ? C[1] : best > 0.1 ? C[0] : undefined;
    return best > 0.98 ? C[6] : best > 0.84 ? C[5] : best > 0.7 ? C[4] : best > 0.52 ? C[3] : best > 0.34 ? C[2] : best > 0.2 ? C[1] : undefined;
  });
}

function marksOf(seed) {
  const strokes = [], at = (i, k) => (rand(i, seed, k) - 0.5) * 24;
  for (let i = 0; i < 6; i++) strokes.push({ a: rand(i, seed, 1) * TAU, ox: at(i, 13), oy: at(i, 14), r: lerp(24, 58, (i + rand(i, seed, 2)) / 6), drift: lerp(-16, -6, rand(i, seed, 3)), len: lerp(1.8, 3.2, rand(i, seed, 4)), w: lerp(4, 9, rand(i, seed, 5)), pace: lerp(0.85, 1.15, rand(i, seed, 6)), lane: Math.floor(rand(i, seed, 7) * 120), ink: false });
  for (let i = 0; i < 5; i++) strokes.push({ a: rand(i, seed, 8) * TAU, ox: at(i, 15), oy: at(i, 16), r: lerp(20, 62, rand(i, seed, 9)), drift: lerp(-14, -4, rand(i, seed, 10)), len: lerp(1.6, 3.4, rand(i, seed, 11)), w: lerp(3, 6, rand(i, seed, 12)), pace: lerp(0.85, 1.15, rand(i, seed, 17)), lane: Math.floor(rand(i, seed, 18) * 120), ink: true });
  return { strokes };
}

export function create(o) {
  const M = marksOf(o.seed);
  return { update() {}, draw(p, t) { draw(p, Math.round(t * 30), M); } };
}
