// Spin slash: the blade light of Mistilteinn's Spinning slash, redrawn from Effekseer's MGC_W2_Slash so that the game can hold it as long
// as it likes and steer it anywhere. It has no clock of its own to turn by. It is drawn as seen by the sword, blade pointing up, sweeping
// clockwise, and the game turns the sprite with the sword (`rotate`), so that the light always leaves the blade, at any speed of spin.
// What it draws is what is left behind the blade in the air: the Scatter wave's molten crescent bent round into a sweep that spirals in,
// its leading edge alight, torn and running, fangs hanging off it towards the hilt, and thin dark arcs of ink keeping it company. A game
// that spins the other way mirrors it.
// In three parts: `in` draws the sweep out behind the blade, `hold` loops, `out` boils away, the thin parts first.
import { clamp, ease, lerp, rand, smooth, TAU } from "../vendor/src/core/index.js";
import { C, KX, MX, MY, NB, NW, noiseOf } from "./force-wave.js";

export const LOOP = 8;
export const IN = 8;
export const OUT = 12;
export const meta = {
  name: "Spin slash",
  desc: "A molten sweep of blade light spiralling in behind a turning sword, its leading edge alight, torn and hung with fangs, thin arcs of dark ink beside it.",
  size: [156, 156],
  origin: [78, 78],
  duration: LOOP / 30,
  loop: true,
  fps: 30,
  options: { seed: 1 },
};
export const PARTS = { in: { seconds: IN / 30 }, hold: { loop: LOOP / 30 }, out: { seconds: OUT / 30 } };

// the sword's blade ends 53 from the hilt at the game's scale of 1.98, so the sweep starts with its rim there
const SWEEP = { r: 46, end: 30, w: 7.5, len: 3.9, off: 0 };
const MELT = 4;
const FW = meta.size[0], FH = meta.size[1], OX = meta.origin[0], OY = meta.origin[1];
const smin = (a, b, k) => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k);
  return lerp(b, a, h) - k * h * (1 - h);
};
const smax = (a, b, k) => -smin(-a, -b, k);

// where a stroke is at an angle a behind the blade: s how far along it, c its middle, w its half width (thin at the blade, thick soon
// after, drawing out to nothing). Past its ends, null
function along(q, a, reach) {
  const s = (a - q.off) / (q.len * reach);
  if (s < 0 || s >= 1) return null;
  return { s, c: lerp(q.r, q.end, s), w: q.w * smooth(0, q.front ?? 0.05, s) * Math.pow(1 - s, 0.9) };
}

// how the frame is drawn: reach how far the sweep has drawn out behind the blade, heat a white flash on its rim, gone how far it has
// boiled away (0..1), glow the light round it
const REST = { reach: 1, heat: 0, gone: 0, glow: 1 };

function draw(p, f, v, M) {
  const T = noiseOf(), { reach, gone, heat } = v, ph = f / LOOP, sA = Math.round(ph * NW), lane = M.lane, wave = ph * TAU;
  const holes = M.holes.map((h) => {
    const u = (ph + h.off) % 1;
    return { a: lerp(h.a, h.a + 0.5, u), s: h.s, r: h.r * Math.sin(Math.PI * u) };
  });
  p.shade(-OX, -OY, FW - OX, FH - OY, (px, py, o) => {
    const x = Math.floor(px) + 0.5, y = Math.floor(py) + 0.5, r = Math.hypot(x, y);
    if (r > 74 || r < 9) return;
    // the angle behind the blade, which sweeps clockwise from the top
    const a = ((-Math.atan2(x, -y) % TAU) + TAU) % TAU, fy = Math.floor(py) + OY, fx = Math.floor(px) + OX;
    const n = 0.5 + 0.7 * T[(((fy + 512) & MY) << NB) | (((fx * KX * 3 + sA * 2 + 4096) | 0) & MX)];
    const b = along(SWEEP, a, reach);
    let d = 1e3, front = 99, s = 1;
    if (b) {
      s = b.s;
      const wob = (1.2 * Math.sin(5.3 * a - wave + lane) + 0.7 * Math.sin(11.7 * a + 2 * wave + 2 * lane)) * (0.3 + 0.7 * s);
      const outer = b.c + b.w + wob, inner = b.c - b.w * (1 + 0.2 * Math.sin(7 * a - wave + 3 * lane));
      d = Math.max(r - outer, inner - r);
      front = outer - r;
      // fangs hanging off the inner edge towards the hilt, lagging behind the turn
      for (const q of M.fangs) {
        if (Math.abs(a - q.a * reach) > 0.9) continue;
        const b2 = along(SWEEP, q.a * reach, reach), root = b2 ? b2.c - b2.w + 2.5 : 0, L = q.len * (0.8 + 0.2 * Math.sin(wave + q.off)), u = clamp((root - r) / L);
        if (r > root + 4 || r < root - L - 3) continue;
        d = smin(d, Math.abs(a - q.a * reach - q.lean * u) * r - q.w * Math.pow(1 - u, 0.85) - 0.15, MELT);
      }
      // bites out of the edge, holes through the body, and the far end comes apart into beads
      for (const c of M.bites) {
        const u = (ph + c.off) % 1, at = lerp(c.a, c.a + 0.5, u), g = Math.sin(Math.PI * u) * c.r;
        if (g > 0.5) { const e = Math.hypot((a - at) * r, r - outer) - g; d = smax(d, -e, 1); front = Math.min(front, e); }
      }
      for (const h of holes) if (h.r > 0.4) d = smax(d, h.r - Math.hypot((a - h.a) * r, r - lerp(SWEEP.r, SWEEP.end, h.a / SWEEP.len)), 1.2);
      if (s > 0.66) d = Math.max(d, (Math.sin(s * 34 + wave + lane) - 0.3) * 1.6 * smooth(0.66, 0.84, s));
    }
    // thin arcs of ink
    let ink = 1e3, inkS = 1;
    for (const q of M.arcs) {
      const k = along(q, a, reach);
      if (!k) continue;
      const e = Math.abs(r - k.c - 0.8 * Math.sin(6 * a + wave + q.lane)) - k.w;
      if (e < ink && Math.sin(k.s * q.gaps + wave + q.lane) > -0.75 - 0.5 * (1 - k.s)) { ink = e; inkS = k.s; }
    }
    if (d + gone * (5 + 7 * clamp(n)) + 12 * gone * gone * gone * gone <= 0) {
      const bent = front + 1.1 * Math.sin(6.3 * a - 2 * wave + lane) + 0.7 * Math.sin(13 * a + wave + 3.1 * lane), edge = -d;
      o.l = C[4];
      o.k = (front < 4 ? 0.14 : 0.04) * (1 - s) * v.glow;
      if (front < 1.2 && s < 0.5) return C[heat > 0.4 ? 7 : 6];
      if (front < 2.2 && s < 0.68) return C[5];
      if (bent < 3.4 && s < 0.8) return C[4];
      if (bent < 5) return C[3];
      if (front < 40 && Math.sin(9.7 * a - 3 * wave + 2 * lane) > 0.97 && Math.abs(bent - 9) < 0.9) return C[5];
      return edge < 1 ? C[3] : bent < 7.6 ? C[2] : C[1];
    }
    if (ink + gone * 3 <= 0) return C[inkS < 0.25 ? 3 : inkS < 0.6 ? 2 : 1];
    if (b && r > b.c + b.w && r < b.c + b.w + 10) {
      const k = 0.28 * Math.exp((b.c + b.w - r) / 3.4) * Math.sqrt(clamp(1 - s)) * v.glow;
      if (k > 0.012) { o.l = C[3]; o.k = k; }
    }
  });
  // drops flung off the rim
  for (const q of M.drops) {
    const u = (ph + q.off) % 1, a = q.a * reach + 0.25 * u, r = lerp(SWEEP.r + 8, 72, u * u);
    if (u > q.life || gone > 0.6 + 0.4 * rand(q.id, 3, 9)) continue;
    const x = -Math.sin(a) * r, y = -Math.cos(a) * r, c = C[u < 0.4 ? 5 : 3];
    p.px(x, y, c);
    if (q.big) { p.px(x + 1, y, c); p.px(x, y + 1, C[2]); }
  }
}

function marksOf(seed) {
  const fangs = [], holes = [], bites = [], drops = [], arcs = [];
  for (let i = 0; i < 6; i++) fangs.push({ a: lerp(0.3, 2.5, (i + 0.2 + 0.6 * rand(i, seed, 1)) / 6), len: lerp(7, 18, rand(i, seed, 2)), w: lerp(1.8, 3.6, rand(i, seed, 3)), lean: 0.12 + 0.2 * rand(i, seed, 4), off: rand(i, seed, 5) * TAU });
  for (let i = 0; i < 4; i++) holes.push({ a: lerp(0.3, 2.4, rand(i, seed, 6)), r: lerp(1.6, 3.2, rand(i, seed, 7)), off: i * 0.25 });
  for (let i = 0; i < 4; i++) bites.push({ a: lerp(0.25, 2.2, rand(i, seed, 8)), r: lerp(1.8, 3.4, rand(i, seed, 10)), off: i * 0.25 + 0.1 });
  for (let i = 0; i < 12; i++) drops.push({ id: i, a: lerp(0.1, 2.6, rand(i, seed, 11)), off: rand(i, seed, 12), life: 0.5 + 0.5 * rand(i, seed, 13), big: i % 3 === 0 });
  [[58, 54, 1.2, 2.2, 0.5], [39, 26, 2.2, 3, 0.25], [31, 20, 1.6, 2.5, 0.7], [24, 15, 1.2, 2, 0.4], [51, 47, 0.9, 1.5, 2.3]].forEach(([r, end, w, len, off], i) =>
    arcs.push({ r: r + 2 * rand(i, seed, 14), end, w, len, off, front: 0.2, gaps: lerp(9, 16, rand(i, seed, 15)), lane: rand(i, seed, 16) * TAU }));
  return { fangs, holes, bites, drops, arcs, lane: rand(seed, 7, 9) * TAU };
}

export function create(o) {
  const M = marksOf(o.seed), at = (F) => ((F % LOOP) + LOOP) % LOOP;
  return {
    update() {},
    draw(p, t) {
      const F = Math.round(t * 30);
      if (o.part === "in") {
        const u = F / IN;
        draw(p, at(F - IN + LOOP * 4), { ...REST, reach: u >= 1 ? 1 : Math.max(0.04, ease.outCubic(u)), heat: u < 0.6 ? 1 : 0 }, M);
      } else if (o.part === "out") {
        const u = F / OUT;
        draw(p, at(F), { ...REST, gone: u, glow: 1 - u }, M);
      } else draw(p, at(F), REST, M);
    },
  };
}
