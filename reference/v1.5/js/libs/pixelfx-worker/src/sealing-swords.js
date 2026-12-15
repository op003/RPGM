// Sealing swords: three swords of light hanging under a white star, pinning down whatever stands beneath them. Each sword is a
// sword-shaped soul fire of gold plasma, burning out of the crossing of its guard, drawn as Necro skulls draws its flame; the star,
// its rays and its rings are drawn as Sunburst draws its own (src/fx/holy/sunburst.js, pixelfx 0.3.0, MIT), in Sunburst's holy gold.
// A seamless loop, centred on the star.
import { sparkle, cycle, clamp, fract, hex, smooth, tileNoise, TAU, WHITE } from "../vendor/src/core/index.js";

export const LOOP = 4;
// Sunburst's holy gold (src/fx/holy/_lib.js, pixelfx 0.3.0): plum shadow, rust, amber, gold, pale gold, cream, white
export const GOLD = ["#3b1d2a", "#7a3a2c", "#c4652e", "#f0a040", "#ffd25e", "#fff0a0", "#fffbe0", "#ffffff"];
export const meta = {
  name: "Sealing swords",
  desc: "Three swords of gold plasma fire hang point-down under a white star, burning out of the crossing of each guard with sharp crackling tongues; rings spread and stars twinkle.",
  size: [152, 192],
  origin: [76, 64],
  duration: LOOP,
  loop: true,
  fps: 30,
  options: { palette: GOLD, seed: 7 },
};

const D = Math.PI / 180;
// the crossing (x, y) and the heading of the blade (towards its point); the length of the blade L, of each guard arm G and of the
// pommel P, and their half-widths at the crossing (WB, WG, WP); sweep of the guard towards the pommel; phase of the beat
export const SWORDS = [
  { x: -31, y: 12, a: 114.6 * D, L: 64, G: 23, P: 20, WB: 5, WG: 2.5, WP: 3.6, sweep: 6 * D, ph: 0 },
  { x: 31, y: 12, a: 65.4 * D, L: 64, G: 23, P: 20, WB: 5, WG: 2.5, WP: 3.6, sweep: 6 * D, ph: 0.06 },
  { x: 0, y: 42, a: 90 * D, L: 62, G: 26, P: 25, WB: 5.2, WG: 2.6, WP: 4, sweep: 4 * D, ph: 0.5 },
];

export const ramp = (o) => o.palette.map(hex);

/**
 * A cone of light from (x0, y0) along heading a, L long and w0 wide at its root. prof(u) is its half-width (1 at the root),
 * tone(u, r, across, w) the ramp step at u along it (0 root, 1 point) and r across it (0 spine, 1 rim), lift(u) steps added on top.
 */
function cone(p, C, x0, y0, a, L, w0, prof, tone, lift, fade = 0.72, k = 1) {
  const ca = Math.cos(a), sa = Math.sin(a), x1 = x0 + ca * L, y1 = y0 + sa * L, pad = w0 / 2 + 1;
  p.shade(Math.min(x0, x1) - pad, Math.min(y0, y1) - pad, Math.max(x0, x1) + pad, Math.max(y0, y1) + pad, (x, y, out) => {
    const dx = x - x0, dy = y - y0, u = (dx * ca + dy * sa) / L;
    if (u < 0 || u > 1) return;
    const across = Math.abs(dy * ca - dx * sa), w = (w0 / 2) * prof(u) + 0.25;
    if (across > w) return;
    let s = tone(u, across / w, across, w);
    if (lift) s += lift(u);
    out.c = C[clamp(Math.round(s), 0, 7)];
    out.a = u < fade ? k : k * (1 - (u - fade) / (1 - fade)) * 1.2;
  });
}

// Sunburst's ray: white spine near the root, cream then pale gold out along it, a gold rim
const rayTone = (u, r, across, w) => {
  if (across < 0.5) return u < 0.4 ? 7 : u < 0.75 ? 6 : 5;
  if (across > w - 0.6 && w > 0.9 && u > 0.15) return 3;
  return u < 0.3 ? 6 : u < 0.62 ? 5 : 4;
};
const linear = (u) => 1 - u * 0.85;

// ---- the star

const CORE = 4.5, RING = 7.5, R0 = 6.5;

function star(p, C, t) {
  const ph = t / LOOP;
  p.glow(0, 0, 56, C[4], 0.24 + 0.05 * Math.sin(ph * TAU * 2));
  // a long thin flare across it
  for (const s of [-1, 1]) {
    // solid near the star, then light alone, so it fades out without breaking into dots
    p.line(s * R0, 0, s * 38, 0, (u) => (u < 0.3 ? C[6] : u < 0.65 ? C[5] : C[4]));
    for (let x = 39; x <= 60; x++) p.light(s * x, 0, C[4], 0.9 * (1 - (x - 38) / 23));
    p.glowLine(s * R0, 0, s * 44, 0, 4, C[5], 0.12);
  }
  // eight rays, long on the axes, a wave of breath running round them, a glint running out along the long ones
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8, long = i % 2 === 0, breathe = 0.86 + 0.14 * Math.sin(a * 2 - ph * TAU * 2);
    const L = (long ? 27 : 17) * breathe, ca = Math.cos(a), sa = Math.sin(a);
    cone(p, C, ca * R0, sa * R0, a, L, long ? 3 : 2.2, linear, rayTone);
    p.glowLine(ca * R0, sa * R0, ca * (R0 + L * 0.8), sa * (R0 + L * 0.8), 5, C[5], 0.16);
    if (long) {
      const g = fract(ph * 2 + i / 8), r = R0 + g * L;
      if (g < 0.9) {
        p.px(ca * r, sa * r, WHITE);
        p.glow(ca * r, sa * r, 5, C[6], 0.45 * (1 - g));
      } else sparkle(p, ca * (R0 + L), sa * (R0 + L), 1 + 2.5 * Math.sin(((g - 0.9) / 0.1) * Math.PI), WHITE, C[6], 0.45);
    }
  }
  // the corona and the core
  p.shade(-RING - 2, -RING - 2, RING + 2, RING + 2, (x, y, out) => {
    const d = Math.hypot(x, y);
    if (d > RING) return;
    const flick = 0.5 + 0.5 * Math.sin(Math.atan2(y, x) * 5 + ph * TAU * 3);
    out.c = d < CORE ? WHITE : d < CORE + 1.5 ? (flick > 0.6 ? WHITE : C[6]) : flick > 0.5 ? C[5] : C[4];
  });
  p.glow(0, 0, 16, WHITE, 0.3);
}

// rings of light spreading from the star, behind everything
function rings(p, C, t) {
  for (let i = 0; i < 3; i++) {
    const g = fract(t / LOOP + i / 3), R = 10 + g * 48, k = Math.sin(Math.PI * g) ** 1.4;
    p.glowRing(0, 0, R, 3.5, C[2], 0.42 * k);
    p.glowRing(0, 0, R, 1.2, C[3], 0.3 * k);
  }
}

// ---- the swords. Each burns like Necro skulls' soul fire (src/fx/shadow/necro-skulls.js, pixelfx 0.3.0, MIT): one field of heat,
// white-hot in its heart and cooling outward through hard steps of the ramp, its outline torn into tongues by noise that scrolls
// the way the fire runs, a checker of light over it and motes thrown off it. Here the fire has a sword's shape and runs out of the
// crossing of the guard: down the blade, out along both arms and up the pommel, so the crossing is the hottest place on it. Its
// outer flame is plasma rather than fire: the tongues are the sharp crests of ridged noise, leaning out along the way the fire runs
// and crackling as they go. Twice a loop the heart gathers itself and a surge of heat runs out along the sword.

// every part is thickest at the crossing and narrows all the way to a point: the blade steadily, the guard and pommel faster
// near the crossing, so the sides between them curve in like a four-pointed star's
const bladeProf = (u) => (1 - u) ** 0.6;
const armProf = (u) => (1 - u) ** 1.1;
const pommelProf = (u) => (1 - u) ** 0.8;

// one scratch grid, reused
let GRID = new Float32Array(0);
const grid = (n) => (GRID.length < n ? (GRID = new Float32Array(n)) : GRID.fill(0, 0, n));

// the beat, twice a loop: the heart gathers heat, then lets go, and the surge runs out along every part of the sword
const REL = 0.72, PERIOD = LOOP / 2;
function beat(S, t) {
  const f = fract(t / PERIOD + S.ph), gather = f < REL ? (f / REL) ** 1.6 : 0;
  const since = f >= REL ? (f - REL) * PERIOD : -1, burst = since >= 0 ? Math.exp(-since / 0.16) * smooth(0, 0.03, since) : 0;
  return { gather, since, burst };
}

// the scrolls, in noise cells a loop: whole repeats of each field's period, so the loop has no seam
const N1 = { P: 10, K: 20, S: 9 }, N2 = { P: 20, K: 40, S: 5.5 }, FLICK = 16;

// one part's heat at a point: al along it from the crossing, c across it (signed)
function heatOf(part, al, c, ph, sg) {
  const { L, hw0, prof, amp, seed } = part;
  if (al < -1.5 || al > L + 3) return 0;
  const u = clamp(al / L), ac = Math.abs(c), s = al - 1.2 * ac, base = al <= L ? hw0 * prof(u) + 0.3 : 0;
  // nothing reaches further out than the body and a full crest
  if (ac > base * 1.25 + amp * 1.4 + 0.6) return 0;
  // a slow swell of the outline and the plasma's crests, both running outwards; the crests crackle as they go
  const n1 = tileNoise(s / N1.S - ph * N1.K, c / 3 + seed, N1.P, 0, seed);
  const n2 = tileNoise(s / N2.S - ph * N2.K, c / 3.2 + ph * FLICK, N2.P, FLICK, seed + 1);
  const crest = smooth(0.45, 1, 1 - Math.abs(n2)) ** 2;
  const hw = base * (1 + 0.08 * n1) + crest * amp * (1 - 0.45 * u) * (1 + 0.4 * sg.burst);
  const d = ac / Math.max(0.6, hw);
  if (d >= 1) return 0;
  // plasma, not fire: out past the body the crests are bright filaments rather than cooling tips
  const out = smooth(0.7, 1.4, ac / Math.max(0.6, base));
  // the surge: a band of heat running out from the crossing
  const wp = sg.since / 0.24, wave = sg.since < 0 || wp > 1.4 ? 0 : 0.2 * Math.max(0, 1 - Math.abs(u - wp) / 0.18);
  return Math.pow(1 - d, 0.55) * (1 - 0.5 * u ** 1.3) + 0.3 * crest * out * (1 - d) ** 0.3 + n2 * 0.04 + wave;
}

/** One sword S (see SWORDS) at time t; idx keeps each sword's noise its own. Light sword draws its one sword with this too. */
export function sword(p, C, S, t, idx, o) {
  const ph = t / LOOP, sg = beat(S, t), ca = Math.cos(S.a), sa = Math.sin(S.a), g = Math.PI / 2 + S.sweep;
  const PARTS = [
    { a: S.a, L: S.L, hw0: S.WB, prof: bladeProf, amp: 2.8, seed: idx * 10 + 1 },
    { a: S.a + Math.PI, L: S.P, hw0: S.WP, prof: pommelProf, amp: 2, seed: idx * 10 + 2 },
    { a: S.a - g, L: S.G, hw0: S.WG, prof: armProf, amp: 1.8, seed: idx * 10 + 3 },
    { a: S.a + g, L: S.G, hw0: S.WG, prof: armProf, amp: 1.8, seed: idx * 10 + 4 },
  ].map((q) => ({ ...q, ca: Math.cos(q.a), sa: Math.sin(q.a) }));
  // the glow round it
  const glow = 1 + 0.5 * sg.gather + sg.burst;
  p.glowLine(S.x, S.y, S.x + ca * S.L * 0.8, S.y + sa * S.L * 0.8, 10, C[4], 0.22 * glow);
  for (const q of PARTS.slice(1)) p.glowLine(S.x, S.y, S.x + q.ca * q.L * 0.7, S.y + q.sa * q.L * 0.7, 6, C[5], 0.12 * glow);
  p.glow(S.x, S.y, 14, C[6], 0.26 * glow);
  // the fire: hottest at the crossing, where every part's heat meets and the heart burns
  let x0 = S.x, y0 = S.y, x1 = S.x, y1 = S.y;
  for (const q of PARTS) {
    const ex = S.x + q.ca * (q.L + 3), ey = S.y + q.sa * (q.L + 3);
    x0 = Math.min(x0, ex); y0 = Math.min(y0, ey); x1 = Math.max(x1, ex); y1 = Math.max(y1, ey);
  }
  const heart = 0.32 + 0.14 * sg.gather + 0.3 * sg.burst;
  // heat on a grid first, so a lone pixel of the outer flame with no neighbours can be dropped: on the slanted swords thin crests
  // would otherwise break up into specks
  const X0 = Math.floor(x0 - 7), Y0 = Math.floor(y0 - 7), GW = Math.ceil(x1 + 7) - X0 + 1, GH = Math.ceil(y1 + 7) - Y0 + 1;
  const G = grid(GW * GH);
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      const dx = X0 + i + 0.5 - S.x, dy = Y0 + j + 0.5 - S.y;
      let h = 0;
      for (const q of PARTS) {
        const v = heatOf(q, dx * q.ca + dy * q.sa, dy * q.ca - dx * q.sa, ph, sg);
        if (v > h) h = v;
      }
      G[j * GW + i] = h > 0 ? h + heart * Math.exp(-Math.hypot(dx, dy) / 5) : 0;
    }
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      const h = G[j * GW + i];
      if (h <= 0) continue;
      if (h < 0.32) {
        let n = 0;
        for (let b = -1; b <= 1; b++)
          for (let a = -1; a <= 1; a++) {
            const ii = i + a, jj = j + b;
            if ((a || b) && ii >= 0 && jj >= 0 && ii < GW && jj < GH && G[jj * GW + ii] > 0) n++;
          }
        if (n < 2) continue;
      }
      const x = X0 + i, y = Y0 + j, c = h > 0.8 ? WHITE : h > 0.64 ? C[6] : h > 0.48 ? C[5] : h > 0.32 ? C[4] : C[3];
      p.px(x + 0.5, y + 0.5, c);
      if (((x + y) & 1) === 0) p.light(x + 0.5, y + 0.5, c, 0.16 * Math.min(1, h));
    }
  // specks of light thrown off the edges, out the way the light runs
  cycle(t, LOOP, 16, o.seed * 13 + idx, (R) => R.range(0.2, 0.4), (age, life, R) => {
    const q = PARTS[R.next() < 0.62 ? 0 : 1 + Math.floor(R.next() * 3)], side = R.next() < 0.5 ? -1 : 1;
    const u = R.range(0.05, 0.85), al = u * q.L, ac = side * (q.hw0 * q.prof(u) + 0.8), k = age / life;
    const th = R.range(20, 45) * D, a = q.a + side * th, dist = k * R.range(6, 12);
    const x = S.x + q.ca * al - q.sa * ac + Math.cos(a) * dist, y = S.y + q.sa * al + q.ca * ac + Math.sin(a) * dist;
    p.dot(x, y, k < 0.5 ? WHITE : C[6], k < 0.6 ? 1 : (1 - k) * 2.5);
    p.glow(x, y, 3, C[6], 0.35 * (1 - k));
  });
}

// on top: a star at each crossing as the surge lets go
export function flash(p, C, S, t) {
  const sg = beat(S, t);
  if (sg.burst > 0.1) sparkle(p, S.x, S.y, 2 + 3.5 * sg.burst, WHITE, C[6], 0.45 * sg.burst);
}
function flashes(p, C, t) {
  SWORDS.forEach((S) => flash(p, C, S, t));
}

// two stars below, pulsing, and a few more coming and going
function twinkles(p, C, t, o) {
  const ph = t / LOOP;
  for (const [x, y, q] of [[-30, 55, 0], [29, 65, 0.4]]) {
    const k = 0.5 + 0.5 * Math.sin((ph * 2 + q) * TAU);
    sparkle(p, x, y, 1.5 + 3 * k, WHITE, C[5], 0.25 + 0.25 * k);
  }
  cycle(t, LOOP, 9, o.seed, (g) => g.range(0.35, 0.7), (age, life, R) => {
    const x = R.range(-60, 60), y = R.range(-34, 86), k = Math.sin((age / life) * Math.PI);
    sparkle(p, x, y, 1 + 2.2 * k * R.range(0.5, 1), WHITE, C[5], 0.35 * k);
  });
}

export function draw(p, t, o) {
  const C = ramp(o);
  rings(p, C, t);
  star(p, C, t);
  SWORDS.forEach((S, i) => sword(p, C, S, t, i, o));
  flashes(p, C, t);
  twinkles(p, C, t, o);
}

// the game's runtime builds every effect through create()
export const create = () => ({ update() {}, draw });
