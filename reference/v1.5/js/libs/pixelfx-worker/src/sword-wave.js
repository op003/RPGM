// Sword wave: the crescent of Scythe reap (pixelfx 0.3.0, src/fx/melee/scythe-reap.js, MIT; its crescent and trace recipe after
// Sprite Fusion's open-source slash, its vapour after his ice and poison, MIT, Copyright (c) 2026 Hugo Duprez) cut loose as a
// flying wave, in the jade of the sword that fires it instead of upstream's dark violet. Upstream's blade sweeps round a fighter
// on a tilted floor and tears away where it stops; here it is a whole crescent seen from above, pointing up (the way the
// game's bullet points, so its moon-shaped hit box needs no turning), redrawn as a torn, running blade of liquid. A game carries it, so it stays at the origin, and all its motion repeats over a short loop.
// The tail is local: echoes of the crescent falling back along its flight, over a smear of dark jade and cold light, threads
// curling off its tips (upstream's wisps) and motes shed behind.
// One template, many looks: `o.look` picks a row of LOOKS below, a palette plus whatever that look adds behind and over the blade
// (bubbles of poison) or does to the blade itself (fire burns it, with the sway and layers of Spirit flame) or puts in its
// place (ice freezes it into a solid crescent trailing Frost breath's cold, thunder breaks it into a plasma that never holds its shape). The default, jade, is the sword that first fired it.
// It plays in two parts like Fireball: `in` is local, a flash where the crown will be, the arc running out to both tips, the
// tail drawing out behind it, on the loop's own clock so it joins the loop frame for frame.
import { cycle, fit, fly, tileFbm, mix, clamp, smooth, ease, rand, rng, sparkle, TAU } from "../vendor/src/core/index.js";
import { shard } from "../vendor/src/fx/shadow/_lib.js";
import { ember } from "../vendor/src/fx/fire/_lib.js";
import { zigzag, crackle, spark } from "../vendor/src/fx/lightning/_lib.js";

export const meta = {
  name: "Sword wave",
  desc: "A torn crescent of dark jade running like liquid, one horn flung long, the other in tatters, shards and drops falling away behind it.",
  size: [176, 196],
  origin: [88, 76],
  duration: 0.6,
  loop: true,
  fps: 30,
  options: {
    seed: 13,
  },
};

// the circle the crescent lies on, its widest, how far round it runs each way from the crown (radians), the tail's reach
const D = meta.duration, SPAWN = 0.5, A = TAU / D, CY = -7, R = 52, HALF = 1.78, TAIL = 104, ECHOES = 4, RUNS = 2;
// the blade is one thick stroke, lopsided: its belly sits a little off the crown, one horn runs out to a thin whip flung back,
// the other breaks up like the end of a dry brush (a game flips it for variety)
const BELLY = -0.14, LONG = 2.32, SHORT = 2.1, WB = 27, CHIPS = 8, HOLES = 5, BRUSH = 7;
export const PARTS = { in: { seconds: SPAWN }, hold: { loop: D } };

// how the frame is drawn: span how far the arc has run out from the crown (0..1), w its width, heat its white flash, tail how
// far back the smear reaches (0..1), gone how far it has broken up (0..1), fade how much of the tail is left
const REST = { span: 1, w: 1, heat: 0, tail: 1, gone: 0, fade: 1 };

// the blade at an angle th from the crown: s how far along its horn (0 at the belly, 1 at the tip), its outer radius and width
export function blade(th) {
  const long = th >= BELLY, s = long ? (th - BELLY) / (LONG - BELLY) : (BELLY - th) / (BELLY + SHORT);
  if (s >= 1) return null;
  const w = WB * (long ? Math.pow(1 - Math.pow(s, 1.25), 1.2) : Math.pow(1 - Math.pow(s, 3.4), 0.72));
  const ro = R + 1.2 * Math.sin(3 * th + 0.7) + (long ? 13 * Math.pow(smooth(0.45, 1, s), 2) : -3 * smooth(0.5, 1, s));
  return { s, w, ro, long };
}

// how far along its horn an angle is, as the arc runs out to it
const reachOf = (th, b) => (b.long ? Math.max(0, th) / LONG : Math.max(0, -th) / (SHORT * 0.84));
// a point on the blade at an angle, a share q of the way in from its rim
const onBlade = (th, b, q) => {
  const r = b.ro - b.w * q;
  return [Math.sin(th) * r, CY - Math.cos(th) * r];
};

// bites out of the outer edge and tears through the body, running out along the blade towards the tips
function chipsOf(seed) {
  return Array.from({ length: CHIPS }, (_, i) => {
    const g = rng(seed, 21, i);
    return { long: i % 2 === 0, u0: i / CHIPS + g.range(0, 0.08), wid: g.range(0.025, 0.055), depth: g.range(2.5, 6) };
  });
}
function tearsOf(seed) {
  return Array.from({ length: HOLES }, (_, i) => {
    const g = rng(seed, 23, i);
    return { long: i % 2 === 1, u0: i / HOLES + g.range(0, 0.08), ds: g.range(0.05, 0.1), dq: g.range(0.08, 0.15), q: g.range(0.38, 0.72), tilt: g.range(-1.6, 1.6) };
  });
}
// how far inside a tear this spot of the blade is: above 1 is through it, just under 1 is its lit edge
function torn(tears, s, q, long, t) {
  let d = 0;
  for (const h of tears) {
    if (h.long !== long) continue;
    const u = (h.u0 + t / D) % 1, grow = Math.sin(Math.PI * u), at = 0.16 + 0.5 * u, ds = (s - at) / (h.ds * grow + 0.001), dq = (q - h.q - h.tilt * (s - at)) / (h.dq * grow + 0.001);
    d = Math.max(d, 1.2 - Math.sqrt(ds * ds + dq * dq));
  }
  return d;
}
function bite(chips, s, long, t) {
  let d = 0;
  for (const c of chips) {
    if (c.long !== long) continue;
    const u = (c.u0 + t / D) % 1, at = 0.3 + 0.62 * u, e = Math.abs(s - at) / c.wid;
    if (e < 1) d = Math.max(d, c.depth * (1 - e) * Math.sin(Math.PI * u));
  }
  return d;
}

// the blade: a solid stroke with a pale rim, torn through here and there, its colour bands bent by waves running out along it
// so it flows like liquid, its short horn splitting into streaks of its own lengths, as a dry brush does, its long horn into a few
export function crescent(p, C, t, v, { chips, tears }, look = {}) {
  const X = R + 20, ph = A * t, push = (v.gone ?? 0) * 12, warp = look.warp;
  p.each(-X, CY - R - 20, X, CY + 66, (x0, y0, sx, sy) => {
    let x = x0, y = y0;
    if (warp) [x, y] = warp(x0, y0, ph);
    const dy = y - CY, rs = Math.sqrt(x * x + dy * dy), r = rs - push, th = Math.atan2(x, -dy), b = blade(th);
    if (!b) return;
    const aa = reachOf(th, b);
    if (aa > v.span) return;
    // the tips of what has run out so far come to points
    const end = v.span < 1 ? clamp((v.span - aa) / 0.22) : 1, along = Math.abs(th - BELLY);
    const ro = b.ro - (look.clear ? 0 : bite(chips, b.s, b.long, t));
    // cold light hugging the outside of the rim
    if (r > ro) {
      if (r < ro + 6) p.add(sx, sy, C[5], 0.3 * (1 - (r - ro) / 6) * (1 - b.s * b.s) * end * (1 + v.heat) * Math.max(0, 1 - (v.gone ?? 0) * 2));
      return;
    }
    const w = b.w * v.w * end * (0.96 + 0.05 * Math.sin(5 * th - 2 * ph + 1)) * (look.swell ? look.swell(th, ph) : 1);
    if (w < 0.6) return;
    const q = (ro - r) / w;
    if (q > 1) return;
    // streaks: bands along the stroke, waving, each ending at its own length, gaps opening between them
    const f = b.long ? smooth(0.68, 0.94, b.s) : smooth(0.42, 0.74, b.s);
    if (f > 0 && !look.shade) {
      const n = b.long ? 3 : BRUSH, band = (q + 0.07 * Math.sin(8 * th - 2 * ph)) * n, id = Math.floor(band);
      if (b.s > (b.long ? 0.8 + 0.2 * rand(id, 5, 3) : 0.56 + 0.4 * rand(id, 5, 7))) return;
      if (band - id < f * 0.5) return;
    }
    const tear = torn(tears, b.s, q, b.long, t);
    if (tear > 0.2 && !look.shade) return;
    // breaking up: chunks go from the crown out to the horns, each lit at the edge as it goes
    let edge = false;
    if (v.gone > 0) {
      const T = 0.06 + 0.7 * b.s + 0.26 * rand(Math.floor(th * 13), Math.floor(rs / 4), 9);
      if (v.gone > T) return;
      edge = T - v.gone < 0.1;
    }
    const k = q + 0.1 * Math.sin(9 * along - 2 * ph + 5 * q) + 0.05 * Math.sin(19 * along - 3 * ph - 9 * q);
    let i = look.shade ? look.shade(q, w, along, ph, tear, th) : q < 0.05 ? 7 : q < 0.11 ? 6 : k < 0.17 ? 5 : k < 0.33 ? 4 : k < 0.58 ? 3 : k < 0.84 ? 2 : 1;
    if (tear > 0 && !look.shade) i = 5;
    if (edge) i = Math.max(i, 5);
    if (v.heat > 0 && q < 0.2 + 0.7 * v.heat) i = q < 0.5 * v.heat + 0.1 ? 7 : 6;
    // a look that is see-through says how much of each step shows
    const clear = look.clear?.[i] ?? 1;
    if (clear < 1) p.blendPx(sx, sy, C[i], clear);
    else p.put(sx, sy, C[i], 1);
    if (i >= 6) p.add(sx, sy, C[5], 0.22);
  });
}

// what it throws off: drops of its liquid flung along the arc and left behind, and shards of the broken horns tumbling after
function droplets(p, C, t, v, S) {
  if (v.tail <= 0) return;
  cycle(t, D, 18, S + 4, (g) => g.range(0.14, 0.28), (age, L, q) => {
    const long = q.chance(0.35), th0 = long ? q.range(0.9, 1.9) : -q.range(0.7, 1.9), b = blade(th0);
    if (!b) return;
    const rr = b.ro - b.w * q.range(0.2, 1), k = 1 - age / L, th = th0 + (long ? 1 : -1) * q.range(0.3, 1.3) * age, size = q.range(0.7, 2);
    const x = Math.sin(th) * rr, y = CY - Math.cos(th) * rr + (90 + q.range(0, 110)) * age * v.tail;
    p.circle(x, y, size * (0.5 + 0.5 * k) + 0.6, C[2], Math.min(1, k * 3));
    p.circle(x, y, size * (0.5 + 0.5 * k), C[4], Math.min(1, k * 3));
    if (k > 0.5) p.dot(x - 0.5, y - 0.5, C[5], 1);
  });
}
function liquid(p, C, t, v, S) {
  droplets(p, C, t, v, S);
  if (v.tail <= 0) return;
  cycle(t, D, 7, S + 6, (g) => g.range(0.24, 0.4), (age, L, q) => {
    const long = q.chance(0.4), th = long ? q.range(1.4, LONG) : -q.range(1.1, 1.9), b = blade(th);
    if (!b) return;
    const k = 1 - age / L, rr = b.ro - b.w * 0.3 + q.range(0, 12) * age * 8;
    shard(p, { life: k * 0.5, a: q.range(0, TAU) + q.range(-14, 14) * age, s: q.range(3.5, 6.5) * (0.6 + 0.4 * k), x: Math.sin(th) * rr + Math.sign(th) * q.range(10, 50) * age, y: CY - Math.cos(th) * rr + (70 + q.range(0, 110)) * age * v.tail }, C, 0, CY, 0.5);
  });
}

// the tail, pixel by pixel. Echoes of the crescent fall back through it, thinning and cooling as they go. Under them the crescent
// is smeared straight back along the flight: a little dark jade by the blade, then cold light, since a dark veil turns to mud
// on a bright floor and a dithered one reads as a net.
export function tail(p, C, t, v) {
  const fade = v.fade ?? 1, L = TAIL * v.tail, span = Math.min(1, v.span) * HALF, X = (R - 3) * (span > Math.PI / 2 ? 1 : Math.sin(span));
  if (L < 2 || X < 2) return;
  const E = [];
  for (let i = 0; i < ECHOES; i++) {
    // they fall back about as fast as the game flies the bullet, so they seem to hang in the air where it has been
    const u = ((RUNS * t) / D + i / ECHOES) % 1;
    E.push({ u, cy: CY + 4 + u * L * 0.9, half: span * (0.9 - 0.3 * u), th: 2.2 + 8 * Math.pow(1 - u, 1.3), k: Math.pow(1 - u, 0.9) });
  }
  p.each(-X, CY - R, X, CY + 110, (x, y, sx, sy) => {
    const c = Math.sqrt(Math.max(0, R * R - x * x)), y0 = CY - c, u = (y - y0) / L;
    if (u <= 0 || u >= 1) return;
    for (const e of E) {
      const dy = y - e.cy, d = Math.sqrt(x * x + dy * dy);
      if (d > R || d < R - e.th) continue;
      const ang = Math.abs(Math.atan2(x, -dy)) / e.half;
      if (ang >= 1) continue;
      // echoes of a torn blade come in torn pieces
      const th = Math.atan2(x, -dy), tatter = 0.5 + 0.5 * Math.sin(5 * th + e.u * 9) * Math.sin(13 * th - e.u * 21);
      if (tatter < 0.12 + 0.3 * e.u) continue;
      const q = (R - d) / e.th, a = fade * e.k * (1 - Math.pow(ang, 3)) * (1 - q * q);
      if (a < 0.05) continue;
      p.blendPx(sx, sy, q < 0.28 ? C[6] : q < 0.72 ? C[5] : C[4], a);
      p.add(sx, sy, C[5], (q < 0.28 ? 0.3 : 0.14) * a);
      return;
    }
    // the crescent itself keeps its dark: no light under it
    const dyc = y - CY, rc = Math.sqrt(x * x + dyc * dyc), bc = blade(Math.atan2(x, -dyc));
    if (bc && rc > bc.ro - bc.w * 0.92) return;
    const narrow = 1 - Math.pow(Math.abs(x) / X, 4), ribbon = 0.8 + 0.12 * Math.cos(0.3 * x + 1.3) + 0.08 * Math.cos(0.14 * y - 3 * A * t + 0.3 * x), a = fade * Math.pow(1 - u, 1.4) * narrow * ribbon;
    if (a < 0.03) return;
    const dark = (1 - smooth(0.1, 0.42, u)) * a;
    if (dark > 0.05) p.blendPx(sx, sy, dark > 0.4 ? C[4] : C[3], Math.min(0.82, dark));
    p.add(sx, sy, C[5], 0.34 * a);
  });
}

// threads curling off the tips, motes left behind
function shed(p, C, t, v, S) {
  if (v.tail <= 0) return;
  cycle(t, D, 6, S + 2, 0.34, (age, L, q) => {
    const s = q.chance(0.5) ? 1 : -1, x0 = s * q.range(38, 50), y0 = CY - Math.sqrt(R * R - x0 * x0) + 8, sway = q.range(4, 8), ph = q.range(0, TAU), u = age / L, life = 1 - u;
    let px = x0, py = y0;
    for (let i = 1; i <= 9; i++) {
      const w = Math.min(u, (i / 9) * 0.6 + u * 0.4), x = x0 + s * sway * Math.sin(w * 7 + ph) - s * 10 * w, y = y0 + 84 * w * v.tail;
      p.line(px, py, x, y, i < 4 ? C[6] : i < 7 ? C[5] : C[4], life);
      px = x;
      py = y;
    }
  });
  cycle(t, D, 16, S + 3, (g) => g.range(0.2, 0.36), (age, L, q) => {
    const k = 1 - age / L, x = q.range(-46, 46), y = CY - Math.sqrt(R * R - x * x) + 14 + 240 * (age * v.tail) + q.range(-4, 4), c = k > 0.6 ? C[7] : k > 0.3 ? C[6] : C[5];
    p.dot(x + q.range(-5, 5) * age * 6, y, c, Math.min(1, k * 2));
    p.glow(x, y, 3, C[5], 0.24 * k);
  });
}

// how much of what a look adds shows: it grows in with the tail and goes with the blade
const auraOf = (v) => v.tail * (v.fade ?? 1);
// cycle, for soft puffs: ages come out a hair apart a loop later, enough to round a puff's alpha differently, so the join would show
// in the bytes
const drift = (t, n, seed, life, fn) => cycle(t, D, n, seed, life, (age, L, r) => fn(Math.round(age * 1e6) / 1e6, L, r));

// what trails it dies away towards the horns
const fadeOut = (x) => 1 - Math.pow(Math.abs(x) / (R - 2), 4);

// fire: no flames of its own stuck on behind it. The blade itself burns, as one long Spirit flame (pixelfx 0.3.0,
// src/fx/fire/spirit-flame.js, MIT, after Sprite Fusion's fire) bent into a crescent. A wave runs back through it from the leading
// edge, which barely shakes, to what trails behind, which sways the most; rise is how far back from the leading edge a spot is.
const riseOf = (x, y) => Math.max(0, y - (CY - Math.sqrt(Math.max(0, R * R - x * x))));
function shimmer(x, y, ph) {
  const r = riseOf(x, y), v = clamp(r / 60), amp = 0.16 + 1.5 * v * v;
  const sx = Math.sin(r * 0.24 - 2 * ph) * 1.1 + Math.sin(r * 0.1 - ph + 1.3) * 3.4, sy = Math.sin(Math.abs(x) * 0.15 - ph) * 2.2 + Math.sin(x * 0.07 + ph) * 1.5;
  return [x - amp * sx, y - amp * sy];
}
// its trailing edge heaves in soft lobes running out along the blade, drawn out thin by the wave as they go back, and its short horn
// burns down to a point, not a dry brush
const swelling = (th, ph) => (1 + 0.42 * Math.pow(0.5 + 0.5 * Math.sin(3.6 * th - ph + 0.5), 1.6) + 0.26 * Math.pow(0.5 + 0.5 * Math.sin(8.5 * th + ph + 1), 2)) * smooth(-1.74, -1, th);
// Spirit flame's layers, laid round the edge: the rim burns brightest all the way round, a hot band inside it, the heart hollow and
// dark with bright strands running through it. A torn place shows the fire inside instead of the floor.
function burning(q, w, along, ph, tear) {
  if (tear > 0) return tear > 0.2 ? 5 : 4;
  const front = q * w, back = (1 - q) * w, n = 1.5 * Math.sin(5 * along - ph) + 1.1 * Math.sin(11 * along + ph);
  if (front < 1.2) return 7;
  if (back < 1.3) return 5;
  if (front < 3 + 0.6 * n) return 6;
  if (back < 3.2) return 4;
  if (front < 8 + 1.2 * n) return 5;
  if (back < 6 + 0.7 * n) return 3;
  if (Math.abs(q - 0.6 - 0.09 * Math.sin(6 * along - ph)) < 0.035 && Math.sin(9 * along - 2 * ph) > 0.2) return 5;
  return front < 16 + n ? 4 : front < 23 + n ? 3 : 2;
}
// the heat it sheds: light shaking on the air just behind it, in streaks that waver with the blade's own wave
function heatHaze(p, C, t, v) {
  const k = auraOf(v), ph = A * t, span = Math.min(1, v.span) * HALF, X = (R - 2) * (span > Math.PI / 2 ? 1 : Math.sin(span));
  if (k <= 0.03 || X < 2) return;
  p.each(-X, CY - R, X, CY + 76, (x, y, sx, sy) => {
    const r = riseOf(x, y) - 14;
    if (r <= 0) return;
    const u = r / (70 * v.tail + 1);
    if (u >= 1) return;
    const xs = x + 2.6 * Math.sin(y * 0.2 - 2 * ph) + 1.8 * Math.sin(y * 0.09 - ph + 1), streak = 0.5 + 0.5 * Math.sin(xs * 0.42 + 1.4 * Math.sin(y * 0.06 - ph));
    const a = k * fadeOut(x) * Math.pow(1 - u, 1.5) * (0.35 + 0.65 * streak * streak);
    if (a > 0.04) p.add(sx, sy, C[5], 0.3 * a);
  });
}
// curls breaking off the trailing edge and drifting back, weaving and burning out as they go
function curls(p, C, t, v, S) {
  if (auraOf(v) <= 0.03) return;
  cycle(t, D, 9, S + 8, (g) => g.range(0.2, 0.36), (age, L, q) => {
    const th = q.range(-1.2, 1.8), b = blade(th);
    if (!b || reachOf(th, b) > v.span) return;
    const [x0, y0] = onBlade(th, b, 1.2), k = 1 - age / L, w = q.range(20, 34), a = q.range(0, TAU), size = q.range(1.2, 2.4) * (0.4 + 0.6 * k);
    const x = x0 + Math.sin(age * w + a) * 40 * (age + 0.03), y = y0 + (70 + q.range(0, 90)) * age * v.tail;
    p.circle(x, y, size, k > 0.5 ? C[5] : C[4], 1);
    if (k > 0.5) p.circle(x, y - 0.3, size * 0.5, C[6], 1);
  });
}
function embers(p, C, t, v, S) {
  cycle(t, D, 16, S + 7, (g) => g.range(0.18, 0.34), (age, L, q) => {
    const th = q.range(-1.7, 2), b = blade(th);
    if (!b || reachOf(th, b) > v.span) return;
    const [x, y] = onBlade(th, b, q.range(0, 1)), kk = 1 - age / L;
    ember(p, x + q.range(-26, 26) * age, y + (150 + q.range(0, 120)) * age * v.tail, kk, q.range(1, 2.4), [C[7], C[6], C[5], C[3]], age * 50);
  });
}

// ice: the wave frozen solid, one crescent of cut ice like a blade of Ice spikes (src/ice-spikes.js) bent round the arc, its tips
// sharp, nothing flowing or torn. A ridge runs the length of it and stations across it cut it into facets, each lit by its own
// slope; pale seams where they meet, frost along the inner edge, white tips, a dark rim round it all. Only a glint moves on it.
const ICE_SHORT = -1.92, ICE_LONG = 2.16, ICE_W = 28, STATIONS = 11;
const ICE_LIGHT = [-0.45, -0.55, 0.7], ICE_BOX = 92;
const iceAt = (th, r) => [Math.sin(th) * r, CY - Math.cos(th) * r];
const CRYSTALS = new Map();
function crystal(seed) {
  if (CRYSTALS.has(seed)) return CRYSTALS.get(seed);
  const rows = [];
  for (let i = 0; i <= STATIONS; i++) {
    const g = rng(seed, 61, i), end = i === 0 || i === STATIONS, th = ICE_SHORT + ((ICE_LONG - ICE_SHORT) * i) / STATIONS + (end ? 0 : g.range(-0.05, 0.05));
    const side = th >= BELLY ? (th - BELLY) / (ICE_LONG - BELLY) : (BELLY - th) / (BELLY - ICE_SHORT), w = ICE_W * Math.pow(1 - Math.pow(Math.min(1, side), 1.7), 0.85);
    const ro = R + (th >= BELLY ? 5 * side * side : 0) + (end ? 0 : g.range(-2, 2) * (1 - side)), rm = ro - w * (end ? 0 : 0.42 + g.range(-0.08, 0.08)), ri = ro - w + (end ? 0 : g.range(-2.6, 2.6) * (1 - side));
    rows.push({ th, w, side, O: iceAt(th, ro), M: iceAt(th, rm), N: iceAt(th, ri) });
  }
  // a facet is a triangle of the surface, O and N on the floor and the ridge standing up off it, so its slope gives its tone
  const facets = [], tri = (a, b, c, g, cut) => {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 0.5) return;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0];
    if (nz < 0) (nx = -nx), (ny = -ny), (nz = -nz);
    const l = Math.hypot(nx, ny, nz) || 1, lit = (nx * ICE_LIGHT[0] + ny * ICE_LIGHT[1] + nz * ICE_LIGHT[2]) / l, tone = clamp(Math.round(2.5 + 3.3 * lit + g.range(-0.9, 0.9)), 1, 6);
    const x = (a[0] + b[0] + c[0]) / 3, y = (a[1] + b[1] + c[1]) / 3, d = Math.hypot(x, y - CY - 22) || 1, th = Math.atan2(x, CY - y);
    facets.push({ pts: [a, b, c], tone, cut, x, y, ox: x / d, oy: (y - CY - 22) / d, s: Math.abs(th) / ICE_LONG, g: g.range(0, 1), spin: g.sign() * g.range(5, 13), speed: g.range(70, 170), life: g.range(0.17, 0.3), px: [] });
  };
  for (let i = 0; i < STATIONS; i++) {
    const A = rows[i], B = rows[i + 1], g = rng(seed, 63, i), h = (r) => r.w * 0.62;
    const o0 = [...A.O, 0], o1 = [...B.O, 0], m0 = [...A.M, h(A)], m1 = [...B.M, h(B)], n0 = [...A.N, 0], n1 = [...B.N, 0];
    if (g.chance(0.5)) (tri(o0, o1, m1, g, i), tri(o0, m1, m0, g, i));
    else (tri(o0, o1, m0, g, i), tri(o1, m1, m0, g, i));
    if (g.chance(0.5)) (tri(m0, m1, n1, g, i), tri(m0, n1, n0, g, i));
    else (tri(m0, m1, n0, g, i), tri(m1, n1, n0, g, i));
  }
  // which facet owns each pixel, then each pixel's colour from what is round it
  const W = ICE_BOX * 2, H = ICE_BOX * 2, own = new Int16Array(W * H).fill(-1), at = (x, y) => (x < -ICE_BOX || y < -ICE_BOX || x >= ICE_BOX || y >= ICE_BOX ? -1 : own[(y + ICE_BOX) * W + x + ICE_BOX]);
  facets.forEach((f, id) => {
    const [a, b, c] = f.pts, x0 = Math.floor(Math.min(a[0], b[0], c[0])), x1 = Math.ceil(Math.max(a[0], b[0], c[0])), y0 = Math.floor(Math.min(a[1], b[1], c[1])), y1 = Math.ceil(Math.max(a[1], b[1], c[1]));
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const w0 = ((b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x)) / area, w1 = ((c[0] - x) * (a[1] - y) - (c[1] - y) * (a[0] - x)) / area;
        if (w0 >= -0.02 && w1 >= -0.02 && w0 + w1 <= 1.02 && at(x, y) === -1 && x >= -ICE_BOX && y >= -ICE_BOX && x < ICE_BOX && y < ICE_BOX) own[(y + ICE_BOX) * W + x + ICE_BOX] = id;
      }
  });
  const rim = [], ridgeAt = (th) => {
    for (let i = 0; i < STATIONS; i++) if (th <= rows[i + 1].th) {
      const A = rows[i], B = rows[i + 1], k = (th - A.th) / (B.th - A.th), ra = Math.hypot(A.M[0], A.M[1] - CY), rb = Math.hypot(B.M[0], B.M[1] - CY), wa = Math.hypot(A.N[0], A.N[1] - CY), wb = Math.hypot(B.N[0], B.N[1] - CY);
      return [ra + (rb - ra) * k, wa + (wb - wa) * k];
    }
    return [0, 0];
  };
  for (let y = -ICE_BOX; y < ICE_BOX; y++)
    for (let x = -ICE_BOX; x < ICE_BOX; x++) {
      const id = at(x, y), th = Math.atan2(x, CY - y), reach = Math.max(0, th >= 0 ? th / ICE_LONG : th / ICE_SHORT);
      if (id < 0) {
        if (at(x - 1, y) >= 0 || at(x + 1, y) >= 0 || at(x, y - 1) >= 0 || at(x, y + 1) >= 0) rim.push([x, y, reach]);
        continue;
      }
      const f = facets[id], other = (o) => o >= 0 && facets[o].cut !== f.cut, seam = other(at(x + 1, y)) || other(at(x, y + 1)), r = Math.hypot(x, y - CY), [rm, ri] = ridgeAt(th), grain = ((x * 73856093) ^ (y * 19349663)) & 1023;
      const tip = reach > 0.93, inner = r - ri, ridge = Math.abs(r - rm) < 0.6;
      let c = f.tone;
      if (tip) c = 7;
      else if (ridge) c = f.tone > 3 ? 7 : 6;
      else if (seam) c = Math.min(6, f.tone + 1);
      else if (inner < 3.2 ? grain < 340 : f.tone > 3 && grain < 26) c = inner < 3.2 ? 6 : 7;
      f.px.push([x, y, c, reach, (th - ICE_SHORT) / (ICE_LONG - ICE_SHORT), clamp((r - ri) / Math.max(1, rm - ri))]);
    }
  const ice = { facets, rim };
  CRYSTALS.set(seed, ice);
  return ice;
}
function iceBlade(p, C, t, v, marks) {
  const { facets, rim } = crystal(marks.seed), glint = ((t / D) % 1) * 1.7 - 0.35, grow = v.span < 1, age = v.age ?? -1, spent = v.age !== undefined;
  // when it breaks each facet is a shard: it goes from the crown out, whitening just before, and tumbles on past where it was
  const breakAt = (f) => 0.015 + 0.24 * f.s + 0.05 * f.g;
  for (const [x, y, reach] of rim) if (reach <= v.span && !spent) p.dot(x, y, C[1]);
  for (const f of facets) {
    const a = spent ? age - breakAt(f) : -1;
    if (a >= 0) {
      if (a > f.life) continue;
      const k = a / f.life, e = 1 - (1 - k) * (1 - k), rot = f.spin * a, cs = Math.cos(rot), sn = Math.sin(rot), sc = 1 - 0.35 * k, gx = f.x + f.ox * f.speed * 0.24 * e, gy = f.y + f.oy * f.speed * 0.2 * e - 46 * e;
      if (k > 0.8 && Math.floor(age * 60) % 2) continue;
      const pts = f.pts.map(([x, y]) => [gx + ((x - f.x) * cs - (y - f.y) * sn) * sc, gy + ((x - f.x) * sn + (y - f.y) * cs) * sc]);
      p.poly(pts, C[Math.min(7, f.tone + 1)]);
      p.line(pts[0][0], pts[0][1], pts[1][0], pts[1][1], C[7]);
      continue;
    }
    const white = spent && a > -0.035;
    for (const [x, y, c0, reach, u, q] of f.px) {
      if (reach > v.span) continue;
      let c = c0;
      const fresh = v.span - reach;
      if (white || (grow && fresh < 0.1) || (v.heat > 0 && q > 1 - 1.3 * v.heat)) c = 7;
      else if (grow && fresh < 0.2) c = 6;
      else if (f.tone > 2) {
        const g = Math.abs(u - glint + 0.1 * q);
        if (g < 0.014) c = 7;
        else if (g < 0.03) c = 6;
      }
      p.dot(x, y, C[c]);
    }
  }
}

// ice: the cold it trails, as Frost breath blows it (pixelfx 0.3.0, src/fx/ice/frost-breath.js, MIT, after Sprite Fusion's puffs
// and streaks), turned back along the flight: a body of turbulent air under billows, then wind streaks, snow and tumbling crystals
const SINK = 9, FROST = 164;
function billow(p, C, x, y, r, a, k, front) {
  const body = front ? C[5] : C[4], cap = front ? C[7] : C[6], soft = (q) => (d) => q * (1 - d * d);
  p.disc(x, y, r, body, soft(a * 0.6));
  p.disc(x + r * 0.06, y + r * 0.12, r * 0.68, mix(body, C[3], 0.3), soft(a * 0.5));
  if (k < 0.55) p.disc(x - r * 0.25, y - r * 0.3, r * 0.5, cap, soft(a * 0.7 * (1 - k / 0.55)));
  p.glow(x, y, r * 1.7, C[4], 0.1 * a);
}
function frostBreath(p, C, t, v, S) {
  const K = auraOf(v), ph = t / D, L = FROST * v.tail, y0 = CY - R + 8, X = (R - 4) * Math.sin(Math.min(1, v.span) * Math.PI / 2);
  if (K <= 0.03 || L < 4 || X < 3) return;
  // the noise scrolls a whole number of tiles a loop, so it never seams
  p.each(-X, y0, X, y0 + L, (x, y, sx, sy) => {
    const u = (y - y0) / L, hw = X * (1 - 0.62 * u * u), n = x / hw;
    if (n * n >= 1 || u >= 1) return;
    const noise = tileFbm(y * 0.05 - ph * 8, x * 0.11 + 7, 8, 0, S, 2), edge = (1 - n * n) * (u < 0.08 ? u / 0.08 : 1) * Math.pow(1 - u, 0.8);
    const d = clamp(0.64 + noise * 0.85 + (1 - Math.abs(n)) * 0.42 * Math.pow(1 - u, 1.5)) * edge * K;
    if (d < 0.06) return;
    p.blendPx(sx, sy, d > 0.62 ? C[7] : d > 0.44 ? C[6] : d > 0.26 ? C[5] : C[4], Math.min(0.84, d * 1.1) * clamp((d - 0.06) / 0.24));
    if (d > 0.4) p.add(sx, sy, C[5], 0.14 * d);
  });
  // billows swelling and sinking away behind it, the slow big ones first, then the brighter quick ones
  for (const [n, seed, vmin, vmax, big, a, front] of [[9, S + 20, 130, 190, 13, 0.8, false], [9, S + 21, 170, 240, 9, 0.9, true]])
    drift(t, n, seed, (g) => g.range(0.4, 0.58), (age, life, r) => {
      const [x0, y] = coldSpot(r, X), [x, yy] = fly(x0, y, x0 * r.range(-0.6, 0.1), r.range(vmin, vmax) * v.tail, age, SINK, 1), k = age / life;
      billow(p, C, x, yy, 2 + big * Math.pow(k, 0.75), K * a * Math.pow(1 - k, 1.2) * Math.min(1, age / 0.06), k, front);
    });
  coldBits(p, C, t, v, S);
}
// where cold leaves the blade
const coldSpot = (r, X) => {
  const x = r.range(-1, 1) * X * 0.9;
  return [x, CY - Math.sqrt(Math.max(0, R * R - x * x)) + 16];
};
// the hard things in the cold: snow, wind streaks and tumbling crystals
function coldBits(p, C, t, v, S) {
  const K = auraOf(v), X = (R - 4) * Math.sin(Math.min(1, v.span) * Math.PI / 2);
  if (K <= 0.03 || X < 3) return;
  // snow carried along, swaying
  drift(t, 14, S + 22, (g) => g.range(0.3, 0.5), (age, life, r) => {
    const [x0, y] = coldSpot(r, X), [x, yy] = fly(x0, y, x0 * r.range(-0.3, 0.3), r.range(150, 240) * v.tail, age, SINK * 1.4, 1.2), k = age / life, sw = Math.sin(age * 18 + r.range(0, TAU)) * 2;
    if (k < 0.85 || Math.floor(age * 60) % 2 === 0) p.dot(x + sw, yy, r.chance(0.5) ? C[7] : C[6], K);
  });
  // wind streaks racing back through it: a white head, a pale body, a cool tail
  drift(t, 8, S + 23, (g) => g.range(0.12, 0.2), (age, life, r) => {
    const x0 = r.range(-1, 1) * X * 0.8, v0 = r.range(340, 460) * v.tail, lean = -x0 * 0.0016, y = CY - Math.sqrt(Math.max(0, R * R - x0 * x0)) + 26 + v0 * age, L0 = 4 + v0 * 0.012, k = age / life;
    const x = x0 + v0 * age * lean * 0.6;
    p.line(x - L0 * lean * 0.6, y - L0, x, y, (u) => (u > 0.8 ? C[7] : u > 0.4 ? C[6] : C[4]), (u) => K * (u > 0.35 ? 1 : u / 0.35) * (k < 0.75 ? 1 : (1 - k) / 0.25));
  });
  // ice crystals tumbling through: a short shard with a white edge, glinting as it turns
  drift(t, 7, S + 24, (g) => g.range(0.3, 0.46), (age, life, r) => {
    const [x0, y] = coldSpot(r, X), [x, yy] = fly(x0, y, x0 * r.range(-0.5, 0.3), r.range(150, 230) * v.tail, age, SINK, 1.1), k = age / life, a = r.range(0, TAU) + age * r.range(14, 24) * r.sign(), l = r.range(1.6, 2.8), ca = Math.cos(a), sa = Math.sin(a);
    if (k > 0.85 && Math.floor(age * 60) % 2) return;
    p.line(x - ca * l, yy - sa * l, x + ca * l, yy + sa * l, C[5], K);
    p.dot(x + ca * l, yy + sa * l, C[7], K);
    if (Math.cos(a * 2) > 0.92) p.glow(x, yy, 5, C[5], 0.45 * K);
  });
}
const nothing = () => {};

// poison: as the game's own poison is bubbles, not fog (its pillar and mist are bubbles swelling out of soft gas), the blade seeps
// them. It stays liquid, thick and whole, a torn place shows paler venom instead of the floor, and all it leaves behind it is
// bubbles swelling and popping in the air. See-through violet on a bright floor goes grey, so there is no gas, and a bubble's belly
// is nearly solid. bubble after pixelfx 0.3.0's src/fx/nature/_lib.js (MIT).
const venom = (q, w, along, ph, tear) => {
  if (tear > 0) return tear > 0.2 ? 5 : 4;
  const k = q + 0.1 * Math.sin(9 * along - 2 * ph + 5 * q) + 0.05 * Math.sin(19 * along - 3 * ph - 9 * q);
  return q < 0.05 ? 7 : q < 0.11 ? 6 : k < 0.17 ? 5 : k < 0.33 ? 4 : k < 0.58 ? 3 : k < 0.84 ? 2 : 1;
};
// a thick blade comes to points by itself, without the dry brush
const pointed = (th) => smooth(-1.74, -1, th);
function bubble(p, C, x, y, r, a) {
  const E = Math.ceil(r) + 1, X = Math.round(x), Y = Math.round(y);
  for (let j = -E; j <= E; j++)
    for (let i = -E; i <= E; i++) {
      const d = Math.hypot(i, j);
      if (d > r + 0.45) continue;
      if (d > r - 0.6) p.dot(X + i, Y + j, i < 0 && j < -r * 0.2 ? C[7] : C[6], a);
      else p.blend(X + i, Y + j, C[4], 0.8 * a);
    }
  if (r >= 1.5) p.dot(X - Math.round(r * 0.45), Y - Math.round(r * 0.5), C[7], a);
}
function toxicWake(p, C, t, v, S) {
  const K = auraOf(v);
  if (K <= 0.03) return;
  const from = (r) => {
    const th = r.range(-1.45, 1.9), b = blade(th);
    return b && reachOf(th, b) <= v.span ? onBlade(th, b, r.range(0.75, 1.05)) : null;
  };
  drift(t, 15, S + 31, (g) => g.range(0.22, 0.4), (age, L, r) => {
    const at = from(r);
    if (!at) return;
    const u = age / L, x = at[0] + r.range(-30, 30) * age + Math.sin(age * 16 + r.range(0, TAU)) * 2, y = at[1] + r.range(140, 260) * age * v.tail, top = r.range(2.4, 6.2), a = Math.min(1, K * 1.6);
    // it swells, then bursts in a thin ring and a spit of drops
    if (u < 0.86) return bubble(p, C, x, y, (0.3 + 0.7 * Math.pow(u / 0.86, 0.7)) * top, a);
    const k = (u - 0.86) / 0.14;
    p.ring(x, y, top + k * 3, 1, C[6], (1 - k) * a);
    for (let i = 0; i < 4; i++) p.dot(x + Math.cos(i * 1.57 + 0.8) * (top + k * 6), y + Math.sin(i * 1.57 + 0.8) * (top + k * 6), C[5], (1 - k) * a);
  });
}
// ice and poison at once: the frozen blade in the poison's own colours. It leaves bubbles, not gas, as violet fog goes grey on a
// bright floor, with the cold's hard bits among them
function venomWake(p, C, t, v, S) {
  toxicWake(p, C, t, v, S);
  coldBits(p, C, t, v, S);
}
// blisters swelling on the blade itself and popping there
function blisters(p, C, t, v, S) {
  drift(t, 8, S + 10, (g) => g.range(0.16, 0.3), (age, L, r) => {
    const th = r.range(-1.3, 1.7), b = blade(th);
    if (!b || reachOf(th, b) > v.span) return;
    const [x, y] = onBlade(th, b, r.range(0.25, 0.8)), u = age / L;
    bubble(p, C, x, y, r.range(1.6, 3.2) * (0.4 + 0.6 * u), Math.min(1, (1 - u) * 4) * (v.fade ?? 1));
  });
}

// water: a crescent you can see through, as Water orb (pixelfx 0.3.0, src/fx/water/water-orb.js, MIT, after Sprite Fusion's energy
// orb) is a sphere: a skin that wobbles, a lit rim, a lens inside that is dark by the rim and gathers the light toward the far side,
// a current running through it in streaks, air and a shine on top. It keeps the jade's threads, being the same liquid, and sheds spray in place of its echoes.
function wobble(x, y, ph) {
  const dy = y - CY, rs = Math.sqrt(x * x + dy * dy) || 1, a = Math.atan2(x, -dy), k = 1 - (Math.sin(3 * a + 2 * ph) * 1.5 + Math.sin(5 * a - 3 * ph) * 1) / rs;
  return [x * k, CY + dy * k];
}
function flowing(q, w, along, ph, tear, th) {
  const front = q * w, back = (1 - q) * w, lit = Math.sin(-th - 0.5 + 1.57);
  if (front < 1.4) return lit > 0.55 ? 7 : lit > 0 ? 6 : 5;
  if (back < 1.2) return 5;
  // air caught in it
  if (tear > 0) return tear > 0.2 ? 3 : 5;
  for (let k = 0; k < 3; k++) {
    if (Math.abs(q - (0.3 + 0.2 * k) - 0.05 * Math.sin(5 * along - ph + k * 2)) < 0.03 && Math.sin(6 * along - 2 * ph + k * 2.3) > 0.25) return k === 1 ? 6 : 5;
  }
  const gather = q + 0.12 * Math.sin(4 * along - ph);
  return gather > 0.8 ? 5 : gather > 0.55 ? 4 : gather > 0.28 ? 3 : 2;
}
// how much of each palette step shows: the dark of the lens is thin, what lights it is solid
const GLASS = [0.6, 0.66, 0.72, 0.8, 0.86, 0.92, 1, 1];
// what it sheds: drops of it flung back and out, beading and falling behind, as Water orb lets its drips go
function spray(p, C, t, v, S) {
  droplets(p, C, t, v, S);
  if (v.tail <= 0) return;
  drift(t, 22, S + 52, (g) => g.range(0.2, 0.42), (age, L, r) => {
    const th = r.range(-1.5, 1.9), b = blade(th);
    if (!b || reachOf(th, b) > v.span) return;
    const [x0, y0] = onBlade(th, b, r.range(0.6, 1)), k = 1 - age / L, size = r.range(0.6, 1.6) * (0.5 + 0.5 * k);
    const x = x0 + Math.sign(x0 || 1) * r.range(0, 46) * age, y = y0 + (120 + r.range(0, 170)) * age * v.tail;
    p.circle(x, y, size + 0.5, C[3], Math.min(1, k * 3));
    p.circle(x, y, size, C[5], Math.min(1, k * 3));
    if (k > 0.45) p.dot(x - 0.5, y - 0.5, C[7], 1);
  });
}
// the shine: a bright sliver up on the lit side and a refracted fleck low on the far one, air drifting along inside
function waterLight(p, C, t, v, S) {
  if ((v.fade ?? 1) < 1) return;
  for (let th = -1.05; th < -0.3; th += 0.012) {
    const b = blade(th);
    if (!b || reachOf(th, b) > v.span) continue;
    const u = (th + 1.05) / 0.75, [x, y] = onBlade(th, b, 0.2 + 0.02 * Math.sin(u * 7));
    if (u > 0.08 && u < 0.92) p.dot(x, y, u > 0.25 && u < 0.75 ? C[7] : C[6]);
  }
  const f = blade(0.7);
  if (f && reachOf(0.7, f) <= v.span) {
    const [x, y] = onBlade(0.7, f, 0.72);
    p.circle(x, y, 1.6, C[6]);
    p.dot(x, y, C[7]);
    p.glow(x, y, 8, C[5], 0.4 * (0.8 + 0.2 * Math.sin(4 * A * t)));
  }
  drift(t, 9, S + 50, (g) => g.range(0.18, 0.34), (age, L, r) => {
    const th = r.range(-1.3, 1.6) + (r.chance(0.5) ? 1 : -1) * age * 1.4, b = blade(th);
    if (!b || reachOf(th, b) > v.span) return;
    const [x, y] = onBlade(th, b, r.range(0.3, 0.85));
    p.dot(x, y, age / L < 0.8 ? C[6] : C[7]);
  });
}

// thunder: current keeps no shape, so this is a crescent of plasma that never holds one, after Plasma shot (pixelfx 0.3.0,
// src/fx/projectiles/plasma-shot.js, MIT, after Sprite Fusion's energy bolt and orb). Upstream's blob is a field of balls, and here
// lumps of that field are strung round the arc, swelling and shoving each other about, so its skin necks and parts where they drift
// apart and the crescent goes on in broken pieces. Hot knots run through it, drops of it tear off behind, and a corona crackles
// over its skin, arcs jumping the gaps to hold the pieces together, all struck anew every few frames. It is the game's gold.
const FRAMES = Math.round(D * 30), LUMPS = 18, ARC_LO = -1.86, ARC_HI = 2.12, KNOTS = 5, BROKEN = 2;
const frameOf = (t) => Math.round(t * 30) % FRAMES;
const arcAt = (u) => ARC_LO + (ARC_HI - ARC_LO) * u;
// the field, kept on a grid the size of the canvas: each ball only touches the pixels it reaches
const GW = meta.size[0], GH = meta.size[1], GX = meta.origin[0], GY = meta.origin[1], SKIN = new Float32Array(GW * GH), WARM = new Float32Array(GW * GH), HOT = new Float32Array(GW * GH);
function pour(balls) {
  SKIN.fill(0);
  WARM.fill(0);
  HOT.fill(0);
  for (const b of balls) {
    const E = 2 * b.r, x0 = Math.max(-GX, Math.floor(b.x - E)), x1 = Math.min(GW - GX - 1, Math.ceil(b.x + E)), y0 = Math.max(-GY, Math.floor(b.y - E)), y1 = Math.min(GH - GY - 1, Math.ceil(b.y + E)), rr = 4 * b.r * b.r, core = b.core ? b.core * b.core * b.r * b.r : 0;
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - b.x, dy = y + 0.5 - b.y, d2 = dx * dx + dy * dy, q = d2 / rr;
        if (q >= 1) continue;
        const i = (y + GY) * GW + x + GX, c = ((1 - q) * (1 - q)) / 0.5625;
        SKIN[i] += c;
        WARM[i] += c * b.h;
        if (core) HOT[i] += core / (d2 + 0.3);
      }
  }
}
// the state of the crescent this instant. Lumps ride the arc, heaving on the loop's clock and shoved anew every third frame, and
// the places it has come apart jump about on that beat too. A break shoves them out and shrinks them away.
function plasmaOf(t, v, S) {
  const f = frameOf(t), ph = (f * TAU) / FRAMES, tick = Math.floor(f / 3), gone = v.gone ?? 0, kicks = rng(S, 71, tick), gaps = [], lumps = [];
  for (let j = 0; j < BROKEN; j++) gaps.push({ th: arcAt((j + kicks.range(0.2, 0.8)) / BROKEN), wid: kicks.range(0.2, 0.4) });
  for (let i = 0; i < LUMPS; i++) {
    const g = rng(S, 73, i), kick = rng(S, 74, i, tick), a = g.range(0, TAU), th = arcAt((i + 0.5) / LUMPS) + 0.05 * Math.sin(2 * ph + a) + kick.range(-0.07, 0.07), b = blade(th);
    if (!b) continue;
    const reach = reachOf(th, b);
    if (reach > v.span) continue;
    let open = 1;
    for (const h of gaps) open = Math.min(open, smooth(0.5, 1, Math.abs(th - h.th) / h.wid));
    const end = v.span < 1 ? clamp((v.span - reach) / 0.22) : 1, swell = 0.82 + 0.24 * Math.sin(3 * ph + a * 2) + kick.range(-0.2, 0.3);
    const r = Math.max(b.w, 11) * 0.5 * swell * open * v.w * end * (1 - clamp(gone * 1.1));
    if (r < 1.6) continue;
    const rr = b.ro - b.w * (0.44 + 0.13 * Math.sin(2 * ph + a * 3) + kick.range(-0.26, 0.2)) + gone * 34;
    lumps.push({ x: Math.sin(th) * rr, y: CY - Math.cos(th) * rr, r, h: 1, core: 0.34, th });
  }
  return { f, ph, gaps, lumps };
}
// hot knots racing round inside it at their own speeds
function knotsOf(v, ph) {
  const out = [];
  for (let i = 0; i < KNOTS; i++) {
    const u = (((i / KNOTS + (ph / TAU) * [1, -1, 2, -2, 1][i] + Math.sin(2 * ph + i * 2) * 0.05) % 1) + 1) % 1, th = arcAt(u), b = blade(th);
    if (!b || reachOf(th, b) > v.span || (v.gone ?? 0) > 0.7) continue;
    const rr = b.ro - b.w * (0.42 + 0.1 * Math.sin(3 * ph + i * 1.7));
    out.push({ x: Math.sin(th) * rr, y: CY - Math.cos(th) * rr, r: 5.5 * Math.min(1, b.w / 10 + 0.3), h: 1, core: 1 });
  }
  return out;
}
// drops clinging to its trailing edge until the air tears them off, part of the same skin so it necks as they go
function tornOff(t, v, S) {
  const out = [];
  if (v.tail <= 0) return out;
  drift(t, 13, S + 40, (g) => g.range(0.16, 0.3), (age, L, r) => {
    const th = r.range(-1.7, 2), b = blade(th);
    if (!b || reachOf(th, b) > v.span) return;
    const [x0, y0] = onBlade(th, b, 0.86), k = age / L, pull = r.range(900, 1900), rad = Math.max(2, b.w * r.range(0.1, 0.2)) * (1 - k * 0.6);
    out.push({ x: x0 + Math.sign(x0 || 1) * r.range(0, 34) * age, y: y0 + 0.5 * pull * age * age * v.tail, r: rad, h: 0.97 * (1 - k * 0.7), core: k < 0.6 ? 0.5 : 0 });
  });
  return out;
}
function plasmaBlade(p, C, t, v, { seed }) {
  const s = plasmaOf(t, v, seed), heat = v.heat ?? 0;
  pour(s.lumps.concat(knotsOf(v, s.ph), tornOff(t, v, seed)));
  const tick = Math.floor(s.f / 3);
  p.shade(-GX, -GY, GW - GX - 1, GH - GY - 1, (x, y) => {
    const i = (Math.floor(y) + GY) * GW + Math.floor(x) + GX, f0 = SKIN[i];
    if (f0 < 0.5) return;
    // its skin boils: the field is knocked about by a ripple that jumps with the shoves
    const f = f0 + 0.3 * Math.sin(0.62 * x + tick * 1.9) * Math.sin(0.55 * y - tick * 2.7);
    if (f < 0.86) return;
    if (f < 1) return C[2];
    // bands of the field round every lump: a deep edge, the body, a bright inner, a pale core, white where the knots run hottest
    const hh = HOT[i] + heat * 6, band = f < 1.5 ? 3 : f < 2.3 ? 4 : f < 3.1 ? 5 : f < 3.8 ? 6 : 7, lvl = Math.max(band, hh > 14 ? 7 : hh > 7 ? 6 : hh > 3.5 ? 5 : 0), cap = Math.round(2 + (WARM[i] / f0) * 5.4);
    return C[Math.max(2, Math.min(lvl, cap))];
  });
  // what's left of it goes out in a last discharge
  if ((v.gone ?? 0) > 0) discharge(p, C, s, v, seed);
}
function discharge(p, C, s, v, S) {
  const r = rng(S, 77, s.f >> 1), k = 1 - clamp(v.gone);
  for (let j = 0; j < 7 && k > 0; j++) {
    const th = arcAt(r.range(0.05, 0.95)), b = blade(th);
    if (!b) continue;
    const [x0, y0] = onBlade(th, b, 0.4), a = th + r.range(-0.5, 0.5), l = r.range(16, 44) * (0.5 + v.gone);
    crackle(p, zigzag(r, x0, y0, x0 + Math.sin(a) * l, y0 - Math.cos(a) * l, 0.34, 0.4), k, C, 0.3);
  }
}
// the corona: arcs leaping off the skin and back, arcs jumping the gaps, rays bristling off it, struck anew every other frame
function corona(p, C, t, v, S) {
  const K = v.fade ?? 1;
  if (K <= 0.03) return;
  const s = plasmaOf(t, v, S), list = s.lumps, r = rng(S, 79, s.f >> 1), n = list.length;
  if (!n) return;
  const pick = () => list[Math.floor(r.range(0, n))];
  // jumping each gap, a jagged spark from piece to piece
  for (const h of s.gaps) {
    const a = blade(h.th - h.wid), b = blade(h.th + h.wid);
    if (!a || !b || reachOf(h.th - h.wid, a) > v.span || reachOf(h.th + h.wid, b) > v.span) continue;
    const [x0, y0] = onBlade(h.th - h.wid, a, r.range(0.25, 0.65)), [x1, y1] = onBlade(h.th + h.wid, b, r.range(0.25, 0.65));
    crackle(p, zigzag(r, x0, y0, x1, y1, 0.3, 0.5), K * r.range(0.6, 1), C, 0.3);
  }
  // short ones leaping off the skin, straight out and jagged
  for (let j = 0; j < 6; j++) {
    const a = pick(), out = r.sign(), o = a.th + r.range(-0.7, 0.7), l = r.range(10, 24), rc = out * a.r * 0.8, x0 = a.x + Math.sin(a.th) * rc, y0 = a.y - Math.cos(a.th) * rc;
    crackle(p, zigzag(r, x0, y0, x0 + out * Math.sin(o) * l, y0 - out * Math.cos(o) * l, 0.36, 0.6), K * r.range(0.3, 0.7), C, 0.2);
  }
  // now and then one lashes clean off a horn
  if (r.chance(0.6)) {
    const a = list[r.chance(0.5) ? 0 : n - 1], d = Math.sign(a.th) * r.range(0.8, 1.6), l = r.range(20, 34);
    crackle(p, zigzag(r, a.x, a.y, a.x + Math.sin(a.th + d) * l, a.y - Math.cos(a.th + d) * l, 0.34, 0.8), K * 0.8, C, 0.3);
  }
  for (let j = 0; j < 9; j++) {
    const a = pick(), o = r.range(0, TAU), l = r.range(3, 8), x0 = a.x + Math.cos(o) * (a.r + 1), y0 = a.y + Math.sin(o) * (a.r + 1);
    p.line(x0, y0, x0 + Math.cos(o) * l, y0 + Math.sin(o) * l, j % 2 ? C[4] : C[5], K);
  }
  // a big soft pool of light, pulsing with the churn
  const pulse = 0.82 + 0.18 * Math.sin(4 * s.ph);
  for (const a of list) p.glow(a.x, a.y, a.r + 22, C[3], 0.2 * pulse * K);
}
// motes flung off the corona, streaking back
function motes(p, C, t, v, S) {
  if (v.tail <= 0) return;
  drift(t, 16, S + 46, (g) => g.range(0.12, 0.26), (age, L, r) => {
    const th = r.range(-1.7, 2), b = blade(th);
    if (!b || reachOf(th, b) > v.span) return;
    const [x0, y0] = onBlade(th, b, r.range(-0.1, 1.1)), vx = Math.sin(th) * r.range(40, 120), vy = r.range(160, 340) * v.tail;
    spark(p, x0 + vx * age, y0 + vy * age, vx, vy, 1 - age / L, [C[7], C[6], C[5], C[3]]);
  });
}

// The looks. palette runs dark to bright, its top steps the rim and its fifth the glow. behind and over draw an aura either side of
// the blade, noTail drops the echoes of the rim, drops replaces what it throws off, and piece (Sword wave end) what it breaks up
// into. warp bends the pixels the blade is sampled at, swell scales its width along the arc, and shade colours it, which also
// hands it its torn places and its horn tips, so a look that has shade has no holes in it or brush strokes. body replaces the blade
// outright, noShed drops the threads and motes, clear is how much of each palette step shows on a see-through blade.
const WATER = ["#0a1630", "#123063", "#1b5596", "#2a7fc4", "#45a9e3", "#86d3f5", "#cdf1ff", "#ffffff"];
const VOLT_GOLD = ["#241a05", "#6a4a08", "#b4840c", "#ecb012", "#ffd21e", "#ffe650", "#fff39a", "#fffde8"];
const VENOM = ["#0e0518", "#1e0a30", "#34124f", "#551c7c", "#6f33c4", "#a868e8", "#e4c8f8", "#f6eeff"];
const LOOKS = {
  // sampled off the game's jade sword (weapon 36) and carried on down into the dark
  jade: { palette: ["#051714", "#0a2c2a", "#124540", "#1f6258", "#388878", "#58d8a8", "#b8fce0", "#ffffff"] },
  // any other blade
  steel: { palette: ["#0b0e12", "#1a2028", "#2c3642", "#46566a", "#6a8098", "#a8c4d8", "#e0f0f8", "#ffffff"] },
  fire: { palette: ["#1a0503", "#3a0a05", "#6e1408", "#a82410", "#d9481a", "#ff8c2a", "#ffd46a", "#fff6d8"], noTail: true, warp: shimmer, swell: swelling, shade: burning, behind: heatHaze, drops: embers, over: curls, piece: "ember" },
  ice: { palette: ["#06141f", "#0c2a3f", "#134a66", "#1e7396", "#3aa6c8", "#7fdcf0", "#c8f6ff", "#ffffff"], noTail: true, noShed: true, body: iceBlade, behind: frostBreath, drops: nothing, piece: "chip" },
  // the game's poison mist is #6f33c4 fading to #f6eeff
  water: { palette: WATER, noTail: true, warp: wobble, swell: pointed, shade: flowing, clear: GLASS, drops: spray, over: waterLight },
  thunder: { palette: VOLT_GOLD, noTail: true, noShed: true, body: plasmaBlade, drops: motes, over: corona, piece: "chip" },
  venomIce: { palette: VENOM, noTail: true, noShed: true, body: iceBlade, behind: venomWake, over: blisters, drops: nothing, piece: "chip" },
  poison: { palette: VENOM, noTail: true, noShed: true, swell: pointed, shade: venom, behind: toxicWake, over: blisters, piece: "puff" },
};
export const lookOf = (o) => LOOKS[o.look] ?? LOOKS.jade;

function frame(p, t, o, v, marks) {
  const look = lookOf(o), C = fit(look.palette, 8);
  if (!look.noTail) tail(p, C, t, v);
  if (!look.noShed) shed(p, C, t, v, o.seed);
  look.behind?.(p, C, t, v, o.seed);
  (look.drops ?? liquid)(p, C, t, v, o.seed);
  (look.body ?? crescent)(p, C, t, v, marks, look);
  look.over?.(p, C, t, v, o.seed);
}

export const marksOf = (seed) => ({ seed, chips: chipsOf(seed), tears: tearsOf(seed) });

export function create(o) {
  const marks = marksOf(o.seed);
  if (o.part !== "in") return { update() {}, draw: (p, t) => frame(p, t, o, REST, marks) };
  const C = fit(lookOf(o).palette, 8);
  return {
    update() {},
    draw(p, t) {
      const u = t / SPAWN, run = ease.outCubic(clamp(u / 0.6));
      frame(p, D - SPAWN + t, o, { span: run, w: 0.35 + 0.65 * smooth(0.1, 0.8, u), heat: Math.max(0, 1 - u / 0.7), tail: ease.inQuad(clamp((u - 0.25) / 0.75)) }, marks);
      // the flash the arc runs out of, and a glint at each tip as it arrives
      const crownY = CY - R + 3, f = clamp(u / 0.3);
      if (f < 1) {
        sparkle(p, 0, crownY, 12 * ease.outBack(Math.min(1, f * 2)) * (1 - f), C[6], C[5], 0.7);
        p.glow(0, crownY, 26 * (1 - f) + 6, C[6], 0.5 * (1 - f));
      }
      const g = (u - 0.42) / 0.4;
      if (g > 0 && g < 1) {
        for (const a of [LONG * 0.82, -1.6]) sparkle(p, Math.sin(a) * (R - 2), CY - Math.cos(a) * (R - 2), 7 * Math.sin(Math.PI * g), C[6], C[5], 0.5);
      }
    },
  };
}
