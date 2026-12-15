// Scatter wave: the crescents Mistilteinn's spinning sword flings off in Scatter sword beam cluster, thirty or forty of them a cast. It is
// the liquid of the old beam sprite (ForceWaveBeam2) in Force wave's colours: a flat, lopsided crescent flying point first, its leading edge
// alight, running like something molten. Strands hang back off its inner edge and sharpen to fangs, stretch, pinch off a drop and draw
// back up; round holes open and drift out along the blade; its back horn curls over in a flick. It lies flat on the map and the game turns
// it with its flight (`rotate`), so it is drawn from above, going up.
// The whole outline is one distance field, the blade smoothly joined to its strands, so the gaps between them are the round arches
// surface tension makes, and a strand thins to nothing and lets go by itself.
// In three parts: `in` runs out to both tips from the crown, `hold` loops, `out` boils away, the thin parts first.
import { clamp, ease, lerp, rand, smooth, TAU } from "../vendor/src/core/index.js";
import { C, KX, MX, MY, NB, NW, noiseOf } from "./force-wave.js";

export const LOOP = 20;
export const IN = 8;
export const OUT = 12;
export const meta = {
  name: "Scatter wave",
  desc: "A flat molten crescent flying point first, its leading edge alight, torn through with holes, strands hanging from it sharpening to fangs and letting go of drops.",
  size: [116, 92],
  origin: [58, 46],
  duration: LOOP / 30,
  loop: true,
  fps: 30,
  options: { seed: 1 },
};
export const PARTS = { in: { seconds: IN / 30 }, hold: { loop: LOOP / 30 }, out: { seconds: OUT / 30 } };

// the circle the crescent lies on, its widest, where that sits off the crown, how far round each horn runs (radians), and how much the
// strands melt into it. At the game's scale of 1.98 the blade covers the hit box ['M', 90, 65, -165, 150, 0.5, 0.35]: a circle of 90
// centred 27 below the bullet, 65 to 90 thick, 75 degrees each way
const CY = 13.6, RO = 45.5, WB = 14, BELLY = -0.16, LONG = 1.68, SHORT = 1.42, MELT = 5.5;
const FW = meta.size[0], FH = meta.size[1], OX = meta.origin[0], OY = meta.origin[1];

// joins that round off into each other, as liquid does
const smin = (a, b, k) => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k);
  return lerp(b, a, h) - k * h * (1 - h);
};
const smax = (a, b, k) => -smin(-a, -b, k);

// the blade at an angle th from the crown, lopsided like the Sword wave's: one horn runs out to a thin point flung a little wide, the
// other stays thick, stops short and curls (a game flips it for variety). s how far along its horn (0 at the belly, 1 at the tip)
function profile(th, ph, lane) {
  const long = th >= BELLY, s = long ? (th - BELLY) / (LONG - BELLY) : (BELLY - th) / (SHORT + BELLY);
  if (s >= 1) return null;
  const w = WB * (long ? Math.pow(1 - Math.pow(s, 1.3), 1.25) : Math.pow(1 - Math.pow(s, 2.6), 0.8));
  // waves running out along the edge
  const flow = long ? -1 : 1, edge = 1.1 * Math.sin(5.3 * th + flow * ph * TAU + lane) + 0.7 * Math.sin(11.7 * th + flow * 2 * ph * TAU + 2 * lane);
  return { s, w: w * (1 + 0.16 * Math.sin(7.1 * th + flow * ph * TAU + 3 * lane)), outer: RO + edge * (0.35 + 0.65 * s) + (long ? 3 * smooth(0.5, 1, s) : -2.5 * s * s) };
}

// a strand from root to tip, tapering to a point: the distance from it
function strand(x, y, q, len, reach) {
  const L = len * reach, u = clamp((y - q.y) / Math.max(1, L)), cx = q.x + q.bend * u * u, w = q.w * Math.pow(1 - u, 0.85) + 0.15;
  const side = Math.abs(x - cx) - w;
  return y < q.y ? Math.hypot(side > 0 ? side : 0, y - q.y) : y > q.y + L ? Math.hypot(x - cx, y - q.y - L) : side;
}

// the back horn's tip flung over in a curl: a taper running on past the tip and bending up
function flick(x, y, q, ph, lane, reach) {
  const L = q.len * reach * (0.85 + 0.15 * Math.sin(ph * TAU + lane)), u = (q.x - x) / L;
  if (u < 0) return Math.hypot(x - q.x, y - q.y);
  if (u > 1) return Math.hypot(x - (q.x - L), y - (q.y - q.lift));
  return Math.abs(y - (q.y - q.lift * u * u * u)) - q.w * Math.pow(1 - u, 0.8) - 0.15;
}

// how a strand lives over its loop, a share u of the way round: it stretches out, pinches at its tip, and draws back up
const lengthOf = (q, u) => lerp(q.stub, q.len, u < 0.66 ? smooth(0, 0.66, u) : 1 - smooth(0.66, 0.96, u));

// how the frame is drawn: size the whole blade, tip how far the arc has run out (1 all the way), reach the strands, heat a white flash
// along the rim, gone how far it has boiled away (0..1), glow the light round it
const REST = { size: 1, tip: 1, reach: 1, heat: 0, gone: 0, glow: 1 };

function blade(p, f, v, M) {
  const T = noiseOf(), { size, tip, gone, heat, reach } = v, ph = f / LOOP, glow = v.glow, sA = Math.round(ph * NW), sB = Math.round(ph * NW * 2), lane = M.lane;
  // this frame's strands and drops, once, not once a pixel
  const lives = M.strands.map((q) => {
    const u = (ph + q.off) % 1, g = smooth(0.62, 0.7, u) * (1 - smooth(0.84, 1, u));
    const fall = Math.max(0, u - 0.62) / 0.38;
    return { q, len: lengthOf(q, u), drop: g > 0 ? { x: q.x + q.bend + q.drift * fall, y: q.y + q.len + 1 + 20 * fall * fall + 7 * fall, a: q.w * 0.5 * g + 0.25, b: (q.w * 0.5 + 1.4 * (1 - fall)) * g + 0.25 } : null };
  });
  const holes = M.holes.map((h) => {
    const u = (ph + h.off) % 1, g = Math.sin(Math.PI * u), th = lerp(h.a, h.b, u), r = RO - WB * h.deep;
    return { x: Math.sin(th) * r, y: CY - Math.cos(th) * r, r: h.r * g };
  });
  const wave = (x, y) => {
    let d = 1e3;
    for (const l of lives) d = smin(d, strand(x, y, l.q, l.len, reach), MELT);
    return d;
  };
  p.shade(-OX, -OY, FW - OX, FH - OY, (px, py, o) => {
    const ix = Math.floor(px), iy = Math.floor(py);
    const x = (size === 1 ? ix : ix / size) + 0.5, y = (size === 1 ? iy : (iy - CY + RO) / size + CY - RO) + 0.5, dy = y - CY, r = Math.hypot(x, dy), th = Math.atan2(x, -dy);
    if (x < -OX || y < -OY || x >= FW - OX || y >= FH - OY) return;
    const b = profile(th, ph, lane);
    if (tip < 1 && (!b || b.s > tip)) return;
    let d;
    if (b) d = Math.max(r - b.outer, b.outer - b.w - r);
    else d = (th > 0 ? th - LONG : -th - SHORT) * r + 0.6;
    const curl = flick(x, y, M.flick, ph, lane, reach);
    d = smin(d, curl, 2);
    d = smin(d, wave(x, y), MELT);
    // the long horn comes apart into beads towards its tip
    if (b && th > BELLY && b.s > 0.7) d = Math.max(d, (Math.sin(b.s * 46 + 2 * ph * TAU + lane) - 0.45) * 2 * smooth(0.7, 0.84, b.s));
    for (const l of lives) if (l.drop) {
      const dx = (x - l.drop.x) / l.drop.a, dy2 = (y - l.drop.y) / l.drop.b;
      d = Math.min(d, (Math.sqrt(dx * dx + dy2 * dy2) - 1) * Math.min(l.drop.a, l.drop.b));
    }
    for (const h of holes) if (h.r > 0.4) d = smax(d, h.r - Math.hypot(x - h.x, y - h.y), 1.4);
    // bites out of the leading edge, running out towards the horns
    let bitten = 99;
    if (b) for (const c of M.bites) {
      const u = (ph + c.off) % 1, g = Math.sin(Math.PI * u) * c.r, at = c.side * lerp(0.12, 1.2, u) + BELLY;
      if (g <= 0.5) continue;
      const out = Math.hypot(x - Math.sin(at) * (RO + 1.2), y - CY + Math.cos(at) * (RO + 1.2)) - g;
      d = smax(d, -out, 1);
      bitten = Math.min(bitten, out);
    }
    const fy = iy + OY, fx = ix + OX;
    const n = 0.5 + 0.68 * T[(((fy + 512) & MY) << NB) | (((fx * KX * 3 + sA * 2 + 4096) | 0) & MX)] + 0.32 * T[(((fy * 2 + 1101) & MY) << NB) | (((fx * KX * 6 + sB * 2 + 4096) | 0) & MX)];
    // it boils away, the thin parts first
    if (d + gone * (5 + 7 * clamp(n)) + 12 * gone * gone * gone * gone > 0) {
      if (b && r > b.outer && r < b.outer + 12) {
        const k = 0.3 * Math.exp((b.outer - r) / 3.4) * Math.sqrt(clamp(1 - b.s)) * glow;
        if (k > 0.012) { o.l = C[3]; o.k = k; }
      }
      return;
    }
    const front = b ? b.outer - r : 99, edge = -d;
    // the bands of colour bend with waves running out along the blade, so that it runs
    const bent = front + 1.1 * Math.sin(6.3 * th - 2 * ph * TAU + lane) + 0.7 * Math.sin(13 * th + ph * TAU + 3.1 * lane);
    o.l = C[4];
    o.k = (front < 4 ? 0.14 : 0.04) * glow;
    // only the leading edge is alight, and it follows the bites
    const rim = Math.min(front, bitten);
    if (curl < 0 && front < 1) return C[curl > -1 ? 5 : 4];
    if (b && b.s > 0.8 && th > BELLY) return C[front < 1 ? 5 : 4];
    if (rim < 1.2) return C[heat > 0.4 ? 7 : 6];
    if (rim < 2.2) return C[5];
    if (bent < 3.4) return C[4];
    if (bent < 5) return C[3];
    // a glint of something wet running along the dark of the blade
    if (front < WB && Math.sin(9.7 * th - 3 * ph * TAU + 2 * lane) > 0.97 && Math.abs(bent - 9) < 0.9) return C[5];
    if (front < WB) return edge < 1 ? C[3] : bent < 7.6 ? C[2] : C[1];
    // the strands: dark, lit down one side
    return edge < 0.9 ? C[x + 0.4 * dy < 0 ? 3 : 2] : edge < 1.8 ? C[2] : C[1];
  });
}

function marksOf(seed) {
  const strands = [], N = 7;
  for (let i = 0; i < N; i++) {
    const th = lerp(-1.18, 1.34, (i + 0.15 + 0.7 * rand(i, seed, 1)) / N), r = RO - WB * 0.72;
    const middling = 1 - Math.abs(th) / 1.6;
    strands.push({
      x: Math.sin(th) * r, y: CY - Math.cos(th) * r,
      w: lerp(2.6, 5.4, rand(i, seed, 2)) * (0.6 + 0.6 * middling), len: lerp(13, 32, rand(i, seed, 3)) * (0.55 + 0.6 * middling), stub: 7 + 3 * rand(i, seed, 7),
      bend: (rand(i, seed, 4) - 0.5) * 5, drift: (rand(i, seed, 5) - 0.5) * 6, off: (i * 0.382 + rand(i, seed, 6) * 0.2) % 1,
    });
  }
  const holes = [];
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 1 : -1, a = BELLY + side * lerp(0.05, 0.3, rand(i, seed, 11));
    holes.push({ a, b: a + side * lerp(0.5, 0.8, rand(i, seed, 12)), deep: lerp(0.56, 0.74, rand(i, seed, 13)), r: lerp(1.6, 3.2, rand(i, seed, 14)), off: i * 0.25 + 0.1 * rand(i, seed, 15) });
  }
  const bites = [];
  for (let i = 0; i < 4; i++) bites.push({ side: i % 2 ? 1 : -1, off: i * 0.25 + 0.15 * rand(i, seed, 16), r: lerp(1.8, 3.4, rand(i, seed, 17)) });
  const at = -SHORT * 0.78;
  return { strands, holes, bites, flick: { x: Math.sin(at) * (RO - 3), y: CY - Math.cos(at) * (RO - 3), w: 3.2, len: 19, lift: 12 }, lane: rand(seed, 7, 9) * TAU };
}

function frame(p, F, v, M) {
  blade(p, ((F % LOOP) + LOOP) % LOOP, v, M);
}

export function create(o) {
  const M = marksOf(o.seed);
  return {
    update() {},
    draw(p, t) {
      const F = Math.round(t * 30);
      if (o.part === "in") {
        const u = F / IN;
        frame(p, F - IN + LOOP * 4, { ...REST, size: lerp(0.72, 1, ease.outCubic(clamp(u * 1.4))), tip: u >= 1 ? 1 : lerp(0.08, 1.1, ease.outCubic(u)), reach: u >= 1 ? 1 : u * u, heat: u < 0.7 ? 1 : 0 }, M);
      } else if (o.part === "out") {
        const u = F / OUT;
        frame(p, F, { ...REST, gone: u, reach: 1 + 0.3 * u, glow: 1 - u }, M);
      } else frame(p, F, REST, M);
    },
  };
}
