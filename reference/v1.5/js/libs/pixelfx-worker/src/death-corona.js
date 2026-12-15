// Death corona: a black sun that pronounces death, made to play on its own, centred on its origin, from nothing back to nothing.
// It keeps the clock of the old DEATH_attack3 sprite it grew out of (432 game frames, the blow at 330), so all times here are game
// frames (G); nothing else ties it to that sprite. A needle of dark opens into a black disc with eight thin spikes. Light comes in
// from the left behind the moon: a diamond bead on the limb (after `src/fx/shadow/eclipse.js` from pixelfx 0.3.0, MIT), a crescent
// running round the rim until the ring closes. A lens of gold opens round it, a slit tears down the disc, and on the blow a tilted
// cross of hair-fine light goes out over a dark sky of blood and magenta cloud, black ink curling through it and red motes on
// orbit. Then the disc cracks along Voronoi seams, they die from the rim in, and what is left closes to a point.
// Gold is the only bright thing in it: the sky stays dark, so the blow is the cross and not a white-out.
import { clamp, lerp, seg, smooth, ease, rand, hex, tileFbm, TAU, WHITE } from "../vendor/src/core/index.js";
import { ringFast, unlight } from "../vendor/src/fx/shadow/_lib.js";

const BLACK = hex("#000000"), EMBER = hex("#720503");
const PINK = ["#39053c", "#970d5f", "#de138c", "#fd169f"].map(hex);
const GOLD = ["#6e1c0a", "#b8420e", "#ee7c12", "#ffb62a", "#ffe27a", "#fff7dc"].map(hex);
const BLOOD = ["#180209", "#3a0614", "#700a20", "#a80f2c", "#e0183c", "#ff3a58"].map(hex);
const VIOLET = ["#2c0628", "#5c0c4a", "#a0146e", "#d8248e"].map(hex);
const SOOT = ["#000000", "#0a0107", "#1c030e"].map(hex);

// the gathering breaks at SURGE and the blow lands at HIT. The parts change at SWITCH, ahead of both: a game takes up to 3 frames to
// change part, and the frames it drops must not be the surge's
export const SWITCH = 318, SURGE = 324, HIT = 330, FADE = 372, END = 432;
export const meta = {
  name: "Death corona",
  desc: "A black sun opens; light creeps round its rim until the ring closes, a tilted cross of gold goes out over a dark sky of blood cloud and curling ink, then the disc cracks and closes to a point.",
  size: [420, 420],
  origin: [210, 210],
  duration: END / 60,
  loop: false,
  fps: 30,
  options: { seed: 5 },
};
export const PARTS = { in: { start: 0, seconds: SWITCH / 60 }, out: { start: SWITCH / 60, seconds: (FADE - SWITCH) / 60 }, rest: { start: FADE / 60, seconds: (END - FADE) / 60 } };

const R = 30, TILT = 0.165;
const segs = (G, keys) => {
  if (G <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (G < keys[i][0]) return lerp(keys[i - 1][1], keys[i][1], smooth(keys[i - 1][0], keys[i][0], G));
  return keys[keys.length - 1][1];
};

// everything that is a function of the clock
function stateAt(G) {
  const slide = seg(G, 150, 290), surge = ease.outQuart(seg(G, SURGE, HIT));
  return {
    G,
    r: G < 200 ? R * ease.outCubic(seg(G, 16, 62)) : R * (1 - ease.inCubic(seg(G, 402, 428))),
    breathe: Math.sin((TAU * G) / 150),
    turn: TILT * segs(G, [[150, 0], [300, 1]]),
    // how far round the rim the light has run from the left: pi closes the ring
    arc: Math.PI * (1 - (1 - slide) ** 1.9),
    lit: segs(G, [[148, 0], [156, 1], [388, 1], [402, 0]]),
    // the eight spikes: they shoot out as the disc opens, then the diagonals give way and the cross takes over from the cardinals
    diag: G < 150 ? ease.outCubic(seg(G, 30, 78)) : segs(G, [[196, 1], [262, 0]]),
    card: G < 150 ? ease.outCubic(seg(G, 24, 70)) : segs(G, [[250, 1], [300, 0]]),
    heat: segs(G, [[170, 0], [262, 1]]),
    corona: segs(G, [[70, 0], [150, 0.4], [276, 0.8], [HIT, 1], [FADE, 0.8], [400, 0]]),
    // the lens of gold, and the cross's reach
    open: G < SURGE ? segs(G, [[168, 0], [276, 0.74], [320, 0.66]]) : G < HIT ? lerp(0.66, 1, surge) : segs(G, [[HIT, 1], [346, 0.9], [FADE, 0.82], [398, 0]]),
    len: G < SURGE ? segs(G, [[176, 0], [276, 0.3], [320, 0.26]]) : G < HIT ? lerp(0.26, 1, surge) : segs(G, [[HIT, 1], [346, 0.92], [FADE, 0.84], [398, 0]]),
    slit: segs(G, [[294, 0], [322, 0.34], [HIT, 1], [FADE, 0.8], [392, 0]]),
    ink: segs(G, [[50, 0], [276, 1], [FADE, 1], [418, 0]]),
    push: G < HIT ? 0 : segs(G, [[HIT, 0], [342, 1], [FADE, 0.5], [398, 0]]),
    neb: segs(G, [[110, 0], [276, 0.72], [320, 0.84], [HIT, 1.06], [352, 0.98], [FADE, 0.84], [414, 0]]),
    veil: segs(G, [[8, 0], [120, 0.8], [FADE, 1], [426, 0]]),
    glow: G < HIT ? segs(G, [[150, 0], [276, 0.42], [320, 0.5], [HIT, 0.86]]) : segs(G, [[HIT, 0.86], [350, 0.5], [FADE, 0.42], [402, 0]]),
    motes: segs(G, [[196, 0], [290, 1], [376, 1], [398, 0]]),
    flash: G < HIT ? 0 : 1 - seg(G, HIT, 342),
    // seams spread from the slit to the rim, widen until they fill the cells, and die from the rim in
    reach: segs(G, [[368, 0], [392, R + 2]]),
    seam: segs(G, [[368, 0.7], [382, 1.1], [394, 2.4], [404, 6]]),
    cool: segs(G, [[376, 0], [406, 1]]),
    dead: segs(G, [[388, R], [408, 11], [424, 0]]),
  };
}

// noise looked up, not computed: one fractal strip for torn edges and three tiles for the sky, built once
const TILE = 256, MASK = TILE - 1, NR = 150, CELLS = 26;
let TAB = null;
function tables() {
  if (TAB) return TAB;
  const rag = new Float32Array(TILE), swirl = new Float32Array(TILE * TILE), wash = new Float32Array(TILE * TILE), grain = new Float32Array(TILE * TILE);
  for (let i = 0; i < TILE; i++) rag[i] = tileFbm((i / TILE) * 32, 0.5, 32, 0, 201, 3) * 0.75 + 0.5;
  for (let j = 0; j < TILE; j++)
    for (let i = 0; i < TILE; i++) {
      swirl[j * TILE + i] = tileFbm((i / TILE) * 10, (j / TILE) * 6, 10, 6, 301, 4) * 0.7 + 0.5;
      wash[j * TILE + i] = tileFbm((i / TILE) * 7, (j / TILE) * 7, 7, 7, 302, 3) * 0.7 + 0.5;
      grain[j * TILE + i] = rand(i, j, 303);
    }
  // polar coordinates of the sky's square, so its swirl only needs two lookups a pixel
  const n = NR * 2, dist = new Float32Array(n * n), around = new Float32Array(n * n), out = new Float32Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = i - NR + 0.5, y = j - NR + 0.5, r = Math.hypot(x, y);
      dist[j * n + i] = r;
      around[j * n + i] = ((Math.atan2(y, x) + Math.PI) / TAU) * TILE;
      out[j * n + i] = Math.log(Math.max(4, r)) * 70;
    }
  // Voronoi over the disc: how far each pixel is from its cell's edge
  const G = R + 2, m = G * 2, sites = [];
  for (let i = 0; sites.length < CELLS && i < 900; i++) {
    const a = rand(i, 31) * TAU, d = Math.sqrt(rand(i, 32)) * (R + 1), x = Math.cos(a) * d, y = Math.sin(a) * d;
    if (sites.every((s) => Math.hypot(s[0] - x, s[1] - y) > 9)) sites.push([x, y]);
  }
  const edge = new Float32Array(m * m);
  for (let j = 0; j < m; j++)
    for (let i = 0; i < m; i++) {
      const x = i - G + 0.5, y = j - G + 0.5, d = sites.map((s) => Math.hypot(s[0] - x, s[1] - y)).sort((a, b) => a - b);
      edge[j * m + i] = d[1] - d[0];
    }
  return (TAB = { rag, swirl, wash, grain, dist, around, out, n, edge, G, m });
}
const rag = (T, x) => T.rag[Math.floor(x) & MASK];

// the sky: true dark round the sun, thinning raggedly to the map, and well clear of it a broken ring of blood cloud, grainy at the edges
function sky(p, v) {
  if (v.veil <= 0.01 && v.neb <= 0.01) return;
  const T = tables(), n = T.n, twist = v.G * 0.26;
  p.shade(-NR, -NR, NR, NR, (x0, y0, out) => {
    const i = Math.floor(x0 + NR), j = Math.floor(y0 + NR);
    if (i < 0 || j < 0 || i >= n || j >= n) return;
    const k = j * n + i, r = T.dist[k];
    if (r >= NR || r < v.r - 2) return;
    const lr = T.out[k], a = T.around[k];
    const s = T.swirl[(Math.floor(lr - v.G * 0.36) & MASK) * TILE + (Math.floor(a * 2 + lr * 0.4 + twist) & MASK)];
    const w = T.wash[(Math.floor(j * 1.6 + v.G * 0.14) & MASK) * TILE + (Math.floor(i * 1.6 - v.G * 0.09) & MASK)];
    const grit = (T.grain[(j & MASK) * TILE + (i & MASK)] - 0.5) * 0.14 * clamp(v.neb * 3);
    const body = s * 0.74 + w * 0.26, ring = smooth(66, 112, r) * smooth(NR - 1, 122, r);
    const c = (body - 0.53 + 0.1 * ring) * 3.1 * ring * v.neb + grit * ring;
    if (c > 0.05) {
      const hue = w > 0.67;
      const col = c > 1.02 ? BLOOD[5] : c > 0.78 ? (hue ? VIOLET[3] : BLOOD[4]) : c > 0.54 ? (hue ? VIOLET[2] : BLOOD[3]) : c > 0.32 ? (hue ? VIOLET[1] : BLOOD[2]) : c > 0.16 ? BLOOD[1] : BLOOD[0];
      p.blend(x0, y0, col, clamp(c * 5) * 0.94);
      out.l = col;
      out.k = clamp(c - 0.8) * 0.3;
      if (c >= 0.2) return;
    }
    // the dark is deep maroon, mottled, with true black in the clumps, so the ink has something to lie on. Its edge is torn by the
    // same noise and ends well inside the square
    const veil = smooth(NR - 26, 74, r + (s - 0.5) * 44) * v.veil;
    if (veil <= 0.02) return;
    const warm = (smooth(92, R + 6, r) * (0.5 + w) + grit * 2) * clamp(v.neb * 1.5);
    p.blend(x0, y0, body < 0.46 ? SOOT[0] : warm > 0.62 ? BLOOD[2] : warm > 0.3 ? BLOOD[1] : BLOOD[0], Math.min(0.97, veil * 1.04));
  });
}

// strokes of black ink: thrown off the sun in clumps, each curling its own way, heavy at the root, dry and split towards the end,
// red on the flank that faces the light
const CLUMPS = 7, STROKES = Array.from({ length: 40 }, (_, i) => {
  const outer = i >= 24, side = rand(i, 102) < 0.5 ? -1 : 1, clump = (i % CLUMPS) + (rand(i, 109) - 0.5) * 0.62;
  return {
    a: (clump / CLUMPS) * TAU + rand(i % CLUMPS, 110) * 0.9, side, r0: outer ? 74 + rand(i, 103) * 34 : R + 12 + rand(i, 103) * 20,
    len: (outer ? 26 : 40) + rand(i, 104) ** 0.8 * (outer ? 34 : 52), curl: side * (0.12 + rand(i, 105) ** 1.5 * 0.85),
    w: (outer ? 3.2 : 4.4) + rand(i, 106) * (outer ? 4.4 : 6), ph: rand(i, 107) * TAU, late: rand(i, 108),
  };
});
function ink(p, v) {
  if (v.ink <= 0.01) return;
  const T = tables();
  for (const s of STROKES) {
    const grow = clamp(v.ink * 1.3 - s.late * 0.3);
    if (grow <= 0.02) continue;
    const L = s.len * grow * (1 + v.push * 0.1), steps = Math.ceil(L * 1.2);
    for (let n = 0; n <= steps; n++) {
      const u = n / steps, a = s.a + s.curl * u * u * u + Math.sin(u * 4 + s.ph + v.G * 0.012) * 0.1 * u, r = s.r0 + L * u;
      if (r > NR - 26) break;
      const x = Math.sin(a) * r, y = -Math.cos(a) * r, tx = Math.cos(a), ty = Math.sin(a);
      const W = s.w * Math.sin(Math.PI * Math.min(1, u * 0.96 + 0.04)) ** 0.7 * (0.4 + 0.6 * grow);
      if (W < 1.2) continue;
      for (let q = -W; q <= W; q += 0.66) {
        const e = Math.abs(q) / W, hair = rag(T, q * 5 + s.ph * 19 + u * 8);
        // the brush runs dry: bristles part towards the end of the stroke, and the edges fray all along it
        if (u > 0.55 && hair > 0.86 - 0.34 * u) continue;
        if (e > 0.45 && rag(T, u * 110 + q * 3 + s.ph * 13) < (e - 0.45) * 1.6) continue;
        p.dot(x + tx * q, y + ty * q, e > 0.8 ? SOOT[2] : e > 0.45 ? SOOT[1] : SOOT[0]);
      }
      if (v.neb > 0.2 && u < 0.6 && rag(T, u * 34 + s.ph * 31) > 0.62) p.dot(x + tx * (W + 0.6) * s.side, y + ty * (W + 0.6) * s.side, BLOOD[3], Math.min(1, v.neb));
    }
  }
}

// the corona proper: fine rays low round the rim, Eclipse's, kept dim so the cross stays the only thing that shines
const STREAMS = Array.from({ length: 48 }, (_, i) => ({ a: rand(i, 1) * TAU, len: 7 + rand(i, 3) ** 1.7 * 22, k: 1 + (i % 3), ph: rand(i, 5) * TAU, w: rand(i, 6) }));
function streamers(p, v) {
  if (v.corona <= 0.02) return;
  for (const s of STREAMS) {
    const L = s.len * v.corona * (1 + 0.2 * Math.sin((TAU * s.k * v.G) / 300 + s.ph));
    if (L < 2) continue;
    for (let d = 2; d <= L; d += 0.6) {
      const u = d / L, r = v.r + d, c = v.heat > 0.5 ? (u < 0.4 ? GOLD[2] : BLOOD[3]) : u < 0.4 ? PINK[2] : PINK[1];
      p.dot(Math.sin(s.a) * r, -Math.cos(s.a) * r, c, (1 - u) * (0.5 + 0.5 * s.w));
    }
  }
}

// red motes on orbit in the dark round the sun, in arcs through the diagonals
const MOTES = [];
for (let ring = 0; ring < 2; ring++)
  for (let q = 0; q < 4; q++)
    for (let k = 0; k < 6; k++) {
      const i = MOTES.length;
      MOTES.push({ a: ((q + 0.5) * TAU) / 4 + (k - 2.5) * (ring ? 0.13 : 0.17) + (rand(i, 111) - 0.5) * 0.07, r: (ring ? 72 : 54) + rand(i, 112) * 5, late: rand(i, 113), ph: rand(i, 114) * TAU, big: rand(i, 115) > 0.66 });
    }
function motes(p, v) {
  if (v.motes <= 0.01) return;
  for (const m of MOTES) {
    const k = clamp(v.motes * 1.4 - m.late * 0.4);
    if (k <= 0.05) continue;
    const a = m.a + v.G * 0.0016, r = m.r * (lerp(0.72, 1, v.motes) + 0.04 * v.push), x = Math.sin(a) * r, y = -Math.cos(a) * r;
    const tw = 0.7 + 0.3 * Math.sin(v.G * 0.09 + m.ph), tx = Math.cos(a), ty = Math.sin(a), o = Math.min(1, k * 1.6), L = m.big ? 2 : 1;
    for (let d = -L; d <= L; d++) {
      p.dot(x + tx * d, y + ty * d, Math.abs(d) === L && m.big ? BLOOD[4] : BLOOD[5], o);
      if (m.big && Math.abs(d) < L) p.dot(x + tx * d - ty, y + ty * d + tx, BLOOD[4], o);
    }
    p.glow(x, y, m.big ? 8 : 5, BLOOD[5], 0.34 * k * tw);
  }
}

// the lens: a long one round the sun along the tilted axis and a shorter one across it, torn at the edge, in strands of gold
function flare(p, v) {
  if (v.open <= 0.01) return;
  const T = tables(), ca = Math.cos(v.turn), sa = Math.sin(v.turn), LN = 100 * v.open, W0 = (R + 7) * Math.min(1, v.open * 1.5), LE = 78 * v.open, HE = 14 * v.open, E = Math.max(LN, LE) + 2;
  p.shade(-E, -E, E, E, (x, y, out) => {
    const u = x * sa - y * ca, w = x * ca + y * sa, au = Math.abs(u), aw = Math.abs(w);
    let m = -1;
    if (au < LN) {
      const W = W0 * (1 - au / LN) ** 1.55 * (0.84 + 0.32 * rag(T, au * 1.4 + (w > 0 ? 90 : 0) + (u > 0 ? 40 : 0) - v.G * 0.3));
      if (aw < W) m = 1 - aw / W;
    }
    if (aw < LE) {
      const H = HE * (1 - aw / LE) ** 2.1 * (0.8 + 0.4 * rag(T, aw * 1.8 + (u > 0 ? 130 : 0) + (w > 0 ? 70 : 0) - v.G * 0.3));
      if (au < H) m = Math.max(m, 1 - au / H);
    }
    if (m < 0) return;
    const strand = Math.sin(m * 15 + rag(T, au * 0.5 + aw * 0.5 - v.G * 0.35) * 5) > 0.45 ? 1 : 0;
    const i = Math.min(5, (m < 0.09 ? 0 : m < 0.22 ? 1 : m < 0.42 ? 2 : m < 0.64 ? 3 : m < 0.84 ? 4 : 5) + strand + (v.flash > 0.3 ? 1 : 0));
    out.l = GOLD[3];
    out.k = 0.07 + 0.26 * m + v.flash * 0.16;
    return m > 0.8 && v.flash > 0.3 ? WHITE : GOLD[i];
  });
}

// past the lenses the cross is one torn hair of light, breaking into dashes towards its ends, feathered with short strokes
function hairs(p, v) {
  if (v.len <= 0.02) return;
  const T = tables(), ca = Math.cos(v.turn), sa = Math.sin(v.turn);
  for (const [dx, dy, L, from, id] of [[sa, -ca, 196, 56 * v.open, 0], [-sa, ca, 196, 56 * v.open, 1], [ca, sa, 182, 40 * v.open, 2], [-ca, -sa, 182, 40 * v.open, 3]]) {
    const H = L * v.len, nx = -dy, ny = dx;
    for (let d = from; d < H; d += 1) {
      const t = (d - from) / Math.max(1, H - from);
      if (rag(T, d * 1.1 + id * 57 - v.G * 0.7) < 0.14 + 0.66 * t * t) continue;
      const x = dx * d, y = dy * d, c = t < 0.34 ? WHITE : t < 0.6 ? GOLD[5] : t < 0.84 ? GOLD[4] : GOLD[3];
      p.dot(x, y, c);
      if (t < 0.22) p.dot(x + nx, y + ny, GOLD[4]);
      p.light(x, y, GOLD[3], 0.3 * (1 - t) + 0.14 * v.flash);
    }
    p.glowLine(dx * from, dy * from, dx * H * 0.7, dy * H * 0.7, 5, GOLD[3], 0.18 + 0.1 * v.flash);
    const tick = Math.floor(v.G / 3);
    for (let k = 0; k < 16; k++) {
      if (rand(k, id, tick) < 0.42) continue;
      const d = lerp(from, H * 0.72, rand(k, id, 121)), s = rand(k, id, 122) < 0.5 ? -1 : 1, l = 2 + rand(k, id, 123) * 6;
      const x = dx * d, y = dy * d;
      p.line(x, y, x + (dx * 0.8 + nx * s * 0.6) * l, y + (dy * 0.8 + ny * s * 0.6) * l, GOLD[4], (u) => 1 - u * 0.8);
    }
  }
}

// eight spikes, a pink rim and broken arcs: the sun before the light reaches it
const SPIKES = [[49, 7], [27, 4], [41, 6], [27, 4], [36, 6], [27, 4], [41, 6], [27, 4]].map(([L, W], i) => ({ L, W, a: (i * TAU) / 8, side: i % 2 ? 1 : -1, ph: rand(i, 51) * TAU, diag: i % 2 === 1 }));
function crown(p, v) {
  if (v.r < 1) return;
  const E = v.r + 54;
  p.shade(-E, -E, E, E, (x, y, out) => {
    const r2 = x * x + y * y;
    if (r2 >= E * E || r2 < (v.r - 1) ** 2) return;
    const r = Math.sqrt(r2), th = Math.atan2(x, -y) - v.turn, i = ((Math.round(th / (TAU / 8)) % 8) + 8) % 8, s = SPIKES[i];
    let del = th - s.a;
    while (del > Math.PI) del -= TAU;
    while (del < -Math.PI) del += TAU;
    const k = s.diag ? v.diag : v.card, L = s.L * k * (1 + 0.035 * Math.sin((TAU * v.G) / 42 + s.ph)), u = r * Math.cos(del) - v.r, f = 1 - u / Math.max(1, L);
    if (u > -1 && f > 0 && k > 0.03) {
      // a throwing star's point: it narrows fast from a flared root to a hair, one pixel wide right to the tip
      const off = r * Math.sin(del), w = s.W * Math.exp(-Math.max(0, u) / (L * 0.13)) + 0.62 + 0.75 * f;
      if (Math.abs(off) < w) {
        const h = clamp(v.heat * 1.5 - 0.5 * clamp(u / L));
        if (Math.abs(off) >= w - (off * s.side > 0 ? 1.7 : 0.9) || w < 1.5) {
          out.k = 0.06 + 0.22 * h * (1 - u / L);
          out.l = h > 0.5 ? GOLD[3] : PINK[3];
          return h > 0.75 ? GOLD[3] : h > 0.3 ? GOLD[2] : PINK[2];
        }
        return h > 0.6 ? GOLD[0] : BLACK;
      }
    }
    if (r < v.r + 1.3) return v.G > 372 ? BLOOD[3] : PINK[2];
    if (Math.max(v.diag, v.card) > 0.5 && Math.abs(r - v.r - 8.5) < 0.62) {
      const a = th + (TAU * v.G) / 1400;
      if (Math.cos(4 * a) < -0.2 && Math.sin(11 * a + 2) > -0.72) return PINK[1];
    }
  });
}

function disc(p, v) {
  p.shade(-v.r, -v.r, v.r, v.r, (x, y) => (x * x + y * y < v.r * v.r ? BLACK : 0));
}

// what shows on the moon once the light is round it: the crescent on the limb, a scorched fringe inside it, the slit, the seams
function burn(p, v) {
  const T = tables(), ca = Math.cos(v.turn), sa = Math.sin(v.turn), E = R + 8, m = T.m, G0 = T.G;
  p.shade(-E, -E, E, E, (x, y, out) => {
    const r = Math.sqrt(x * x + y * y);
    if (r >= E) return;
    if (v.lit > 0.01) {
      const phi = Math.PI - Math.abs(Math.atan2(y, x)), left = 1 - phi / Math.max(0.02, v.arc);
      if (left > 0) {
        // thick at the left while it is a crescent. Once the ring has closed it is thin, burnt, and bright only where the lens meets it
        const closed = smooth(2.4, Math.PI, v.arc), n = rag(T, (phi + 0.4) * 90 + v.G * 0.4), a = Math.atan2(y, x) - v.turn, axis = Math.abs(Math.sin(a)) ** 6;
        const T1 = lerp(1 + 6.4 * left ** 0.7, 1 + 1.3 * axis, closed) * (0.72 + 0.56 * n) * v.lit, hot = lerp(1, 0.25 + 0.75 * axis, closed);
        if (r >= v.r - 0.5 && r < v.r + T1) {
          const e = (r - v.r) / T1;
          out.l = GOLD[3];
          out.k = 0.36 * (1 - e) * hot;
          return hot < 0.5 ? (e < 0.5 ? GOLD[3] : GOLD[1]) : e < 0.34 ? WHITE : e < 0.6 ? GOLD[5] : e < 0.82 ? GOLD[4] : GOLD[2];
        }
        // a scorched fringe inside the rim, torn and uneven, as if the disc were burning in from its edge
        if (r < v.r - 0.5 && v.r - r < (1.5 + 6.4 * n * n) * left ** 0.4 * v.lit) return v.r - r < 1.6 ? GOLD[2] : n > 0.62 ? GOLD[1] : GOLD[0];
      }
    }
    if (r >= v.r - 0.5) return;
    if (v.slit > 0.01) {
      const u = x * sa - y * ca, w = x * ca + y * sa + 0.9 * Math.sin(u * 0.11), f = 1 - (u / R) ** 2, S = 7.5 * v.slit * f ** 0.55, b = Math.abs(w) / Math.max(0.1, S);
      if (b < 1 && f > 0) {
        const c = Math.cos(b * 9 + rag(T, u * 1.6 + v.G * 0.6) * 3);
        out.l = GOLD[3];
        out.k = 0.26 * (1 - b);
        if (b < 0.24) return WHITE;
        if (b < 0.5) return c > -0.3 ? GOLD[5] : GOLD[3];
        if (b < 0.78) return c > 0 ? GOLD[3] : BLACK;
        return c > 0.3 ? GOLD[2] : BLACK;
      }
    }
    if (v.G < 368) return;
    // the seams: they spread out from the slit, and where the rim has died they are gone
    const e = T.edge[Math.floor(y + G0) * m + Math.floor(x + G0)], torn = v.reach + 5 * rag(T, Math.atan2(y, x) * 40);
    if (r > v.dead || r > torn || e >= v.seam * (r < 12 ? 1.6 : 1)) return;
    const c = v.cool;
    out.l = BLOOD[4];
    out.k = 0.22 * (1 - c);
    return c < 0.3 ? GOLD[4] : c < 0.5 ? GOLD[2] : c < 0.72 ? BLOOD[4] : c < 0.88 ? BLOOD[3] : EMBER;
  });
}

// the first of the light, blazing on the left limb
function bead(p, v) {
  const k = v.G < 158 ? ease.outQuad(seg(v.G, 148, 158)) : 1 - ease.inOutQuad(seg(v.G, 158, 204));
  if (k <= 0.01) return;
  const bx = -R - 0.5;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + 0.12, len = (i % 2 ? 8 : 22) * k * (i === 1 || i === 5 ? 1.5 : 1);
    for (let d = 1; d <= len; d += 0.5) {
      const u = d / len, x = bx + Math.cos(a) * d, y = Math.sin(a) * d;
      if (x * x + y * y < (R - 0.5) ** 2) break;
      p.dot(x, y, u < 0.35 ? WHITE : u < 0.7 ? GOLD[5] : GOLD[3], u < 0.5 ? 1 : (1 - u) * 2.2);
    }
  }
  p.circle(bx, 0, 3 * k, GOLD[4]);
  p.circle(bx, 0, 2.2 * k, GOLD[5]);
  p.circle(bx, 0, 1.4 * k, WHITE);
  p.glow(bx, 0, 34 * k, GOLD[3], 0.5 * k);
}

// a needle of light at either end of its life: what opens into the disc and what the disc closes to
function needle(p, v) {
  const k = v.G < 40 ? Math.sin(Math.PI * seg(v.G, 0, 40)) : Math.sin(Math.PI * seg(v.G, 410, END));
  if (k <= 0.01) return;
  const L = 16 * k * (v.G < 40 ? 1 : 1.5);
  for (let d = 0; d <= L; d += 1) {
    const a = 1 - d / L;
    for (const [x, y] of [[d, 0], [-d, 0], [0, d * 1.5], [0, -d * 1.5]]) p.dot(x, y, a > 0.5 ? GOLD[5] : PINK[3], a * 1.4);
  }
  p.glow(0, 0, 18 * k, PINK[3], 0.4 * k);
}

// streaks drawn in on a slow spiral before the blow
function gather(p, v) {
  for (let i = 0; i < 22; i++) {
    const born = 272 + rand(i, 61) * 38, life = 14 + rand(i, 62) * 10, u = (v.G - born) / life;
    if (u < 0 || u >= 1) continue;
    const a = rand(i, 63) * TAU + (1 - u) * 0.8, r = lerp(96 + rand(i, 64) * 30, R + 1, u * u * u), len = 3 + 12 * u;
    const x0 = Math.sin(a) * r, y0 = -Math.cos(a) * r, x1 = Math.sin(a) * (r + len), y1 = -Math.cos(a) * (r + len);
    p.line(x0, y0, x1, y1, (t) => (t < 0.4 ? GOLD[4] : GOLD[2]), (t) => (1 - t) * Math.min(1, u * 5));
    p.light(x0, y0, GOLD[3], 0.28);
  }
}

// what the blow lets go: one faint broken ring, a few sparks flung out on drag, embers lifting off after
function release(p, v) {
  const u = seg(v.G, HIT, 356);
  if (u > 0 && u < 1) {
    const r = lerp(R + 2, 170, ease.outQuart(u)), a = 0.5 * (1 - u) ** 2;
    ringFast(p, 0, 0, r, 1, BLOOD[5], (w, ang) => a * (0.5 + 0.5 * Math.sin(ang * 7 + 1)));
  }
  for (let i = 0; i < 22; i++) {
    const born = HIT + rand(i, 71) * 8, life = 16 + rand(i, 72) * 26, t = (v.G - born) / life;
    if (t < 0 || t >= 1) continue;
    const a = rand(i, 73) * TAU, far = 40 + rand(i, 74) * 96, r = R + far * ease.outQuart(t), len = 1 + 8 * (1 - t) ** 2;
    p.line(Math.sin(a) * r, -Math.cos(a) * r, Math.sin(a) * (r - len), -Math.cos(a) * (r - len), t < 0.4 ? GOLD[5] : t < 0.7 ? GOLD[3] : BLOOD[4], Math.min(1, (1 - t) * 2.4));
    if (t < 0.5) p.light(Math.sin(a) * r, -Math.cos(a) * r, GOLD[3], 0.4);
  }
  for (let i = 0; i < 18; i++) {
    const born = 338 + rand(i, 81) * 50, life = 24 + rand(i, 82) * 30, t = (v.G - born) / life;
    if (t < 0 || t >= 1) continue;
    const a = rand(i, 83) * TAU, h = (v.G - born) * (0.3 + rand(i, 84) * 0.3), sway = Math.sin(t * 7 + i) * 2.4;
    p.dot(Math.sin(a) * (R + 3) + sway, -Math.cos(a) * (R + 3) - h, t < 0.5 ? GOLD[3] : BLOOD[4], (1 - t) * 1.8);
  }
}

// what the dying surface throws off: red flecks crossing the black
function flecks(p, v) {
  for (let i = 0; i < 30; i++) {
    const born = 386 + rand(i, 91) * 14, life = 8 + rand(i, 92) * 12, u = (v.G - born) / life;
    if (u < 0 || u >= 1) continue;
    const a = rand(i, 93) * TAU, r = lerp(8 + rand(i, 94) * 18, 16 + rand(i, 95) * 13, ease.outQuad(u)) * (v.r / R);
    p.dot(Math.cos(a) * r, Math.sin(a) * r, BLOOD[5], 1 - u * u);
    if (i % 3 === 0) p.dot(Math.cos(a) * (r + 1), Math.sin(a) * (r + 1), BLOOD[3], 1 - u);
  }
}

function frame(p, G) {
  if (G < 0 || G >= END) return;
  const v = stateAt(G);
  sky(p, v);
  ink(p, v);
  // the light of the thing itself, warm at the heart and blood further out, over the ink so it glows through it
  p.glow(0, 0, 122, BLOOD[4], 0.24 * v.glow);
  p.glow(0, 0, 70, GOLD[2], 0.42 * v.glow);
  streamers(p, v);
  motes(p, v);
  if (G >= 272 && G < SURGE) gather(p, v);
  flare(p, v);
  hairs(p, v);
  crown(p, v);
  if (v.r > 0.5) {
    disc(p, v);
    // black stays black under all that light; only what burns on it after this carries any
    unlight(p, -v.r, -v.r, v.r, v.r, (x, y) => x * x + y * y < v.r * v.r);
    burn(p, v);
  }
  needle(p, v);
  bead(p, v);
  if (G >= HIT) release(p, v);
  if (G >= 386) flecks(p, v);
}

export function draw(p, t) { frame(p, t * 60); }
export function create(o) {
  const part = PARTS[o.part] || PARTS.in;
  return { update() {}, draw: (p, t) => frame(p, (part.start + t) * 60) };
}
