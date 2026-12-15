// Cross cut: the two cuts of Mistilteinn's Moonlight slash landing on one body, in place of two spin cuts laid over each other.
// Two long lenses drawn out to hair points: white along their bodies inside a red rim, with red brush strands trailing along it.
// They are cut one after the other, each drawn along its length in a frame, and as the second crosses the first the crossing
// bursts into a white star with rays shooting out of it. Then the rays burn out, and the cuts cool to red and draw in from their tips.
// Drawn fine and played at scale 1, and the plugin samples it smoothly, like the spin cut: thin lines get turned to any angle.
import { TAU, clamp, hex, lerp, noise, rand, smooth } from "../vendor/src/core/index.js";
import { C } from "./force-wave.js";

export const FRAMES = 16;
// the frame the second cut crosses the first
export const BURST = 2;
export const meta = {
  name: "Cross cut",
  desc: "Two long white cuts in red rims, cut one after the other in an X; their crossing bursts into a white star shooting rays, then they cool inwards from their tips.",
  size: [400, 360],
  origin: [200, 180],
  duration: FRAMES / 30,
  loop: false,
  fps: 30,
  options: { seed: 1 },
};

const FW = meta.size[0], FH = meta.size[1], OX = meta.origin[0], OY = meta.origin[1];
// dark strand, ink edge, rim, inner rim, the pink between rim and body, body, white hot
const R = [0, C[1], C[2], C[3], C[4], C[6], C[7], hex("#ffffff")];

function marksOf(seed) {
  const half = lerp(36, 47, rand(seed, 2, 1)) * Math.PI / 180, tilt = (rand(seed, 2, 2) - 0.5) * 0.16;
  const line = (k, angle, start, bold) => ({
    start, cs: Math.cos(angle), sn: Math.sin(angle), n: seed * 31 + k * 7,
    fore: lerp(165, 200, rand(seed, k, 3)), back: lerp(115, 170, rand(seed, k, 4)),
    w: lerp(8.5, 10, rand(seed, k, 5)) * bold, sag: (rand(seed, k, 6) - 0.5) * 10,
  });
  // spikes stand out of the crossing in a burst and break away from it; sparks are thrown out further, thin and fast
  const spikes = [], sparks = [];
  for (let i = 0; i < 20; i++) {
    const r = (j) => rand(seed, 40 + i, j);
    spikes.push({ a: (i + 0.5 + 0.7 * (r(1) - 0.5)) * TAU / 20, len: lerp(40, 118, Math.pow(r(2), 1.3)), hw: lerp(2.4, 5.5, r(3)), white: r(4) < 0.6 });
  }
  for (let i = 0; i < 44; i++) {
    const r = (j) => rand(seed, 60 + i, j);
    sparks.push({ a: r(1) * TAU, r0: 6 + 18 * r(2), v: 9 + 11 * r(3), len: 14 + 26 * r(4), hw: 0.7 + 1.6 * r(5) * r(5), delay: 0.4 + 1.6 * r(6), life: 3.5 + 3.5 * r(7), white: r(8) < 0.5 });
  }
  for (const ray of [...spikes, ...sparks]) { ray.cs = Math.cos(ray.a); ray.sn = Math.sin(ray.a); }
  // the star's outline: four points on the bisectors of the cross, roughened by a few waves round it
  const waves = [5, 9, 13].map((m, j) => [m, rand(seed, 3, j) * TAU, [0.13, 0.1, 0.07][j]]);
  return { lines: [line(1, -half + tilt, 0, 1), line(2, half + tilt, BURST, 1.08)], spikes, sparks, waves, tilt };
}

// how hot the crossing is, frames after the burst: up in a frame, then it burns out
const burstHeat = (t) => (t < 0 ? 0 : t < 1 ? 0.75 + 0.25 * t : 1 - smooth(1, 7, t));

// one cut at (x, y): returns its level in R, and leaves its light in out.k
function lineAt(x, y, ln, F, cool, swell, out) {
  const age = F - ln.start;
  if (age < 0) return 0;
  const a = x * ln.cs + y * ln.sn;
  // drawn along its length from the back tip in two frames
  const head = -ln.back + (ln.fore + ln.back) * clamp((age + 1) / 2);
  if (a > head) return 0;
  const L = a > 0 ? ln.fore : ln.back, s = Math.abs(a) / (L * (1 - 0.9 * Math.pow(cool, 1.5)));
  if (s >= 1) return 0;
  const u = a / L, b = -x * ln.sn + y * ln.cs - ln.sag * (1 - u * u), side = b > 0 ? 1 : 0, ab = Math.abs(b), fade = 1 - s;
  const wide = (1 - 0.8 * cool) * (1 + 0.22 * (1 - clamp(age / 2))) + swell * Math.exp(-(a * a) / 1400);
  // the head of a cut still being drawn comes to a point
  const W = Math.max(0.55, ln.w * Math.pow(1 - s * s, 1.25) * wide * (age < 1 ? Math.sqrt(clamp((head - a) / 16)) : 1));
  // past its rim, its strands and its light: most of the frame
  if (ab > W * 1.3 + 15) return 0;
  const rim = W * (1 + 0.28 * noise(a / 10, ln.n + side)), heat = 1 - cool;
  const core = W * (0.6 + 0.12 * noise(a / 7, ln.n + 2 + side)) * (1 - 0.6 * smooth(0.3, 1, cool));
  if (ab < core) return heat > 0.5 ? (ab < core * 0.42 && fade > 0.25 ? 7 : 6) : heat > 0.25 ? 5 : 4;
  if (ab < core + 0.9) return heat > 0.4 ? 5 : 4;
  if (ab < rim - 1) return 4;
  if (ab < rim) return 3;
  // red strands trailing along the rim, broken as a dry brush leaves them
  const d = ab - rim, ext = 8 * fade * (1 - 0.6 * cool);
  if (d < ext) {
    const j = Math.floor(d / 1.8);
    if (d - j * 1.8 < 1 && noise(a / (12 + 6 * j) + j * 5.3, ln.n + 9 + side * 3) > 0.22 + 0.17 * j) return j < 1 ? 3 : j < 3 ? 2 : 1;
  }
  out.k = Math.max(out.k, 0.6 * Math.exp(-d / 3.6) * Math.pow(fade, 1.1) * (1 - 0.85 * cool));
  return 0;
}

// the burst at the crossing: a white star, and the spikes and sparks round it. Returns its level in R
function burstAt(x, y, M, t, heat, rays) {
  const r = Math.hypot(x, y);
  let lv = 0;
  const size = 28 * (t < 1 ? 0.8 : 1 - 0.9 * smooth(1, 6, t));
  if (size > 0.5 && r < size * 1.8) {
    const ang = Math.atan2(y, x) - M.tilt;
    let star = 0.62 + 0.55 * Math.pow(Math.abs(Math.cos(2 * ang)), 6);
    for (const [m, p, k] of M.waves) star += k * Math.sin(m * ang + p);
    const re = size * star;
    if (r < re * 0.5) return 7;
    if (r < re * 0.85) return 6;
    if (r < re) lv = 5;
    else if (r < re + 1.4) lv = 4;
  }
  // pointed streaks along their own lines: rooted ones are widest at the crossing, loose ones pointed at both ends
  for (const ray of rays) {
    const along = x * ray.cs + y * ray.sn;
    if (along < ray.tail || along > ray.front) continue;
    const u = (along - ray.tail) / (ray.front - ray.tail), perp = Math.abs(-x * ray.sn + y * ray.cs);
    const w = ray.width * (ray.rooted ? Math.pow(1 - u, 0.9) : Math.sqrt(Math.sin(Math.PI * u)));
    if (perp >= w) continue;
    if (!ray.white) lv = Math.max(lv, heat > 0.4 ? 4 : 3);
    else if (ray.width < 1.1 || perp < w * 0.55) return 7;
    else lv = Math.max(lv, w > 2 && perp > w - 1 ? 3 : 4);
  }
  return lv;
}

function draw(p, F, M) {
  const cool = smooth(6, FRAMES - 0.5, F), t = F - BURST, heat = burstHeat(t), swell = 0.9 * heat;
  // where every spike and spark is in this frame
  const rays = [];
  if (t >= 0) {
    const grow = 0.55 + 0.45 * clamp(t / 1.5), away = smooth(1.2, 5, t);
    if (away < 1) for (const ray of M.spikes) {
      const tail = ray.len * 0.95 * away;
      rays.push({ cs: ray.cs, sn: ray.sn, white: ray.white, rooted: tail < 2, tail, front: ray.len * grow * (1 + 0.3 * away), width: ray.hw * (1 - 0.75 * away) });
    }
    for (const ray of M.sparks) {
      const age = t - ray.delay;
      if (age < 0 || age >= ray.life) continue;
      const q = age / ray.life, front = ray.r0 + ray.v * age * (1 - 0.3 * q);
      rays.push({ cs: ray.cs, sn: ray.sn, white: ray.white, rooted: false, front, tail: front - ray.len * (1 - smooth(0.3, 1, q)) - 1, width: ray.hw * (1 - 0.6 * q) });
    }
  }
  // how far out the burst reaches in this frame
  let far = 28 * 1.8 + 3;
  for (const ray of rays) far = Math.max(far, ray.front + 6);
  // and its wide light, till that is too faint to show
  if (heat > 0.04) far = Math.max(far, 40 * Math.log(0.3 * heat / 0.012) + 3);
  const far2 = far * far, out = { k: 0 };
  // only the box round what is drawn: the cuts draw in a long way as they cool
  let x0 = t >= 0 ? -far : Infinity, y0 = x0, x1 = -x0, y1 = -x0;
  for (const ln of M.lines) {
    const age = F - ln.start, reach = 1 - 0.9 * Math.pow(cool, 1.5);
    if (age < 0) continue;
    const pad = ln.w * 1.3 * (1.22 + swell) + 18 + Math.abs(ln.sag);
    const from = -ln.back * reach, to = Math.min(ln.fore * reach, -ln.back + (ln.fore + ln.back) * clamp((age + 1) / 2));
    for (const a of [from, to]) {
      x0 = Math.min(x0, a * ln.cs - pad); x1 = Math.max(x1, a * ln.cs + pad);
      y0 = Math.min(y0, a * ln.sn - pad); y1 = Math.max(y1, a * ln.sn + pad);
    }
  }
  if (!(x1 > x0)) return;
  p.shade(Math.max(-OX, Math.floor(x0)), Math.max(-OY, Math.floor(y0)), Math.min(FW - OX, Math.ceil(x1)), Math.min(FH - OY, Math.ceil(y1)), (px, py, o) => {
    const x = Math.floor(px) + 0.5, y = Math.floor(py) + 0.5;
    out.k = 0;
    let lv = 0;
    for (const ln of M.lines) lv = Math.max(lv, lineAt(x, y, ln, F, cool, swell, out));
    if (t >= 0 && lv < 7 && x * x + y * y < far2) lv = Math.max(lv, burstAt(x, y, M, t, heat, rays));
    // light: the cuts' red glow, and a pink one round the crossing while it burns
    let k = out.k, l = C[3];
    if (heat > 0) {
      const r = Math.hypot(x, y), core = 1.1 * heat * Math.exp(-r / 22), wide = 0.3 * heat * Math.exp(-r / 40);
      if (core > k) { k = core + wide; l = C[5]; } else k += wide;
    }
    if (k > 0.012) { o.l = l; o.k = lv ? Math.min(k, 0.25) : k; }
    return R[lv];
  });
}

export function create(o) {
  const M = marksOf(o.seed);
  return { update() {}, draw(p, t) { draw(p, Math.round(t * 30), M); } };
}
