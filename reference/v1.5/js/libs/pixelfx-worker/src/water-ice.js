// A tile of frozen water seen from above, clear enough to show the water moving under it. It takes Ice shatter's palette and its way
// of making ice read as ice: faces shaded in hard ramp steps, lit lines where they meet, reflections streaked across from the upper
// left, trapped bubbles and white cracks, all over a true translucent body (upstream's glassPoly idea). The white is kept for small
// sharp things, the body stays deep and clear, and that contrast is what makes it glitter.
// The camera looks down at the map, so the top is a true square filling the tile, a block with its own lit rim. Its insides are one
// pattern over PERIOD x PERIOD tiles, cut up by seed = column + PERIOD * row, so cracks and streaks run on across joins. Being see-through
// it cannot lie over anything, so the thickness at a sheet's near edge is a separate effect (Water ice edge) that the game keeps only
// where no ice lies below.
// in: the ice crystallises from a point and a glint sweeps over it. hold: stars wink on it. out: cracks race over it and it melts in holes.
import { clamp, ease, fit, lerp, mix, rand, rng, smooth, sparkle, TAU } from "../vendor/src/core/index.js";
import { fractures } from "../vendor/src/fx/ice/_lib.js";

export const SIZE = 48;
export const PERIOD = 4;
export const PALETTE = ["#151a3d", "#212f6b", "#2c58aa", "#3a8bd8", "#62c8f4", "#a6ecff", "#dcfbff", "#ffffff"];
const H = SIZE / 2, SPAN = SIZE * PERIOD;

export const IN = 10;
export const OUT = 15;
export const LOOP = 2.4;
export const meta = {
  name: "Water ice",
  desc: "A clear square of frozen water from above, glittering, with the water showing through it.",
  size: [64, 64],
  origin: [32, 32],
  duration: LOOP,
  loop: true,
  fps: 10,
  options: { palette: PALETTE, seed: 0, part: "in" },
};
export const PARTS = { in: { seconds: IN / 30 }, hold: { loop: LOOP }, out: { seconds: OUT / 15 } };

const mod = (a, n) => ((a % n) + n) % n;
const wrap = (x, y) => mod(Math.floor(y), SPAN) * SPAN + mod(Math.floor(x), SPAN);
const near = (d) => d - SPAN * Math.round(d / SPAN);

// faces of the ice: a jittered grid of points that repeats with the surface, each face tilted its own way to the light
const N = 4, CELL = SPAN / N;
const FACES = Array.from({ length: N * N }, (_, n) => {
  const i = n % N, j = Math.floor(n / N), a = rand(i, j, 73) * TAU;
  return { x: (i + 0.12 + 0.76 * rand(i, j, 71)) * CELL, y: (j + 0.12 + 0.76 * rand(i, j, 72)) * CELL, tone: 1.4 + 1.8 * rand(i, j, 74), nx: Math.cos(a), ny: Math.sin(a) };
});
function faceAt(x, y) {
  const gx = Math.floor(x / CELL), gy = Math.floor(y / CELL);
  let a = 1e9, b = 1e9, face = null;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const f = FACES[mod(gy + j, N) * N + mod(gx + i, N)], d = Math.hypot(near(x - f.x), near(y - f.y));
      if (d < a) (b = a), (a = d), (face = f);
      else if (d < b) b = d;
    }
  return { face, edge: b - a };
}

// the whole repeating surface: a color and an opacity for every pixel, laid up back to front
function surface(C) {
  const color = new Int32Array(SPAN * SPAN), alpha = new Float32Array(SPAN * SPAN);
  const over = (i, c, a) => {
    const oa = a + alpha[i] * (1 - a);
    if (oa > 0) color[i] = mix(color[i], c, a / oa);
    alpha[i] = oa;
  };
  const put = (x, y, c, a = 1) => over(wrap(x, y), c, a);
  // the body: each face in hard steps, light and clear, the brightest steps the most solid
  const steps = [[mix(C[3], C[4], 0.5), 0.56], [mix(C[3], C[4], 0.8), 0.54], [C[4], 0.52], [mix(C[4], C[5], 0.4), 0.5], [mix(C[4], C[5], 0.75), 0.5], [C[5], 0.54]];
  for (let y = 0; y < SPAN; y++)
    for (let x = 0; x < SPAN; x++) {
      const { face, edge } = faceAt(x, y), i = wrap(x, y);
      const lit = (near(x - face.x) * face.nx + near(y - face.y) * face.ny) / CELL;
      const [c, a] = steps[clamp(Math.floor(face.tone + lit * 1.8), 0, steps.length - 1)];
      color[i] = c;
      alpha[i] = a;
      // lit lines where faces meet, broken up along their length
      if (edge < 1 && rand(Math.floor((x + y) / 9), Math.floor((x - y) / 9), 75) < 0.62) over(i, C[6], 0.6);
    }
  // reflections streaked across from the upper left: a broad veil, a hard white blade in it and a thin one beside it
  const streak = (x0, y0, len, w, c, a) => {
    for (let k = 0; k <= len; k += 0.4) {
      const half = w * Math.sin((Math.PI * k) / len) ** 0.6, x = x0 + k * 0.7, y = y0 - k * 0.7;
      for (let s = -half; s <= half; s += 0.4) put(x + s * 0.7, y + s * 0.7, c, a);
    }
  };
  const once = new Set();
  const veil = (x0, y0, len, w) => {
    once.clear();
    for (let k = 0; k <= len; k += 0.4) {
      const half = w * Math.sin((Math.PI * k) / len) ** 0.7, x = x0 + k * 0.7, y = y0 - k * 0.7;
      for (let s = -half; s <= half; s += 0.4) {
        const i = wrap(x + s * 0.7, y + s * 0.7);
        if (once.has(i)) continue;
        once.add(i);
        over(i, C[6], 0.2);
      }
    }
  };
  for (const [x, y, len] of [[8, 66, 52], [70, 130, 66], [112, 44, 34], [24, 176, 30], [150, 182, 58], [164, 84, 26]]) {
    veil(x - 4, y - 4, len * 1.3, 7);
    streak(x + 3, y + 4, len * 0.9, 0.5, C[2], 0.1); // what is in the ice shadows the water below it, a little way off: that is its thickness
    streak(x, y, len, 1, C[7], 1);
    streak(x + 5, y + 5, len * 0.55, 0.4, C[7], 0.9);
  }
  const R = rng(61);
  // cracks hanging in the ice, white with a little light round them
  const cracks = [[34, 52, 0.4], [112, 26, 2.2], [78, 118, 4.1], [160, 150, 1.2]].flatMap(([x, y, a0]) => fractures(R, () => true, x, y, 2, { len: 14, fork: 0, step: [2.2, 3.4], a0, spread: 2.2 }));
  const trace = (fn) => {
    for (const pts of cracks)
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
        for (let k = 0; k < n; k++) fn(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n);
      }
  };
  trace((x, y) => put(x + 2, y + 3, C[2], 0.14));
  trace((x, y) => { put(x + 1, y, C[6], 0.14); put(x - 1, y, C[6], 0.14); put(x, y + 1, C[6], 0.14); put(x, y - 1, C[6], 0.14); });
  trace((x, y) => put(x, y, C[7], 0.95));
  // grains of light in the ice
  for (let k = 0; k < 90; k++) put(R.int(0, SPAN), R.int(0, SPAN), C[7], R.range(0.5, 1));
  // bubbles trapped in it, rings with a bright point on the upper left
  for (let k = 0; k < 44; k++) {
    const x = R.int(0, SPAN), y = R.int(0, SPAN), big = R.chance(0.4);
    if (!big) { put(x, y, C[7], 0.9); continue; }
    for (const [dx, dy] of [[1, 0], [2, 1], [2, 2], [1, 3], [0, 2], [0, 1]]) put(x + dx, y + dy, C[6], 0.55);
    put(x + 1, y + 1, C[7], 1);
  }
  return { color, alpha };
}

const tiles = new Map();
/** Everything about a tile that does not change, seed = column + PERIOD * row of the pattern. */
export function tileOf(seed, palette) {
  const key = seed + ":" + palette.join();
  if (tiles.has(key)) return tiles.get(key);
  const C = fit(palette, 8), all = tiles.get(palette.join()) || surface(C);
  tiles.set(palette.join(), all);
  const ix = mod(seed, PERIOD) * SIZE, iy = mod(Math.floor(seed / PERIOD), PERIOD) * SIZE, R = rng(seed, 3);
  const n = SIZE * SIZE, color = new Int32Array(n), alpha = new Float32Array(n), freezeAt = new Float32Array(n), meltAt = new Float32Array(n), crackAt = new Float32Array(n).fill(Infinity);
  const layer = (i, c, a) => {
    const oa = a + alpha[i] * (1 - a);
    color[i] = mix(color[i], c, a / oa);
    alpha[i] = oa;
  };
  // when each pixel freezes: outward from a point somewhere in the tile, on a ragged front; when it melts: in holes
  const sx = R.range(12, SIZE - 12), sy = R.range(12, SIZE - 12);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x, wx = x + ix, wy = y + iy, at = wrap(wx, wy);
      color[i] = all.color[at];
      alpha[i] = all.alpha[at];
      // Each tile is a block: a lit edge on the upper left and a shaded one on the lower right, its rim frosted where the light collects
      // and its middle clearest. The frost's inner limit wanders, so that the blocks are not all alike.
      const toEdge = Math.min(x, y, SIZE - 1 - x, SIZE - 1 - y), far = Math.max(x, y);
      if (far === SIZE - 1) layer(i, C[2], 0.34);
      else if (toEdge === 0) layer(i, C[7], 0.72);
      else if (toEdge === 1) layer(i, C[6], 0.22);
      else if (toEdge < 4 + 3 * rand(wx >> 2, wy >> 2, 26)) layer(i, C[6], 0.12);
      freezeAt[i] = 0.72 * (Math.hypot(x - sx, y - sy) / 56) + 0.28 * rand(wx >> 3, wy >> 3, 21);
      meltAt[i] = rand(wx >> 4, wy >> 4, 23) + 0.5 * rand(wx >> 2, wy >> 2, 24) + 0.2 * rand(wx, wy, 25);
    }
  // ranked, so that the same share of it goes in each frame
  const order = Array.from(meltAt.keys()).sort((a, b) => meltAt[a] - meltAt[b]);
  order.forEach((i, rank) => { meltAt[i] = rank / n; });
  // the cracks of its thaw, as distance along them from where they start
  const cracks = fractures(R, (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE, R.range(16, 32), R.range(16, 32), 5, { len: 16, fork: 0.2, step: [2, 3] });
  for (const pts of cracks)
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0, d0] = pts[i - 1], [x1, y1, d1] = pts[i], m = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
      for (let k = 0; k <= m; k++) {
        const u = k / m, at = Math.floor(y0 + (y1 - y0) * u) * SIZE + Math.floor(x0 + (x1 - x0) * u);
        crackAt[at] = Math.min(crackAt[at], d0 + (d1 - d0) * u);
      }
    }
  // stars that wink on it over the loop: at bright spots, each with its own moment
  const stars = [];
  for (let k = 0; k < 40 && stars.length < 3; k++) {
    const x = R.int(4, SIZE - 5), y = R.int(4, SIZE - 5);
    if (alpha[y * SIZE + x] > 0.9) stars.push({ x: x - H, y: y - H, at: (stars.length + R.next() * 0.7) / 3, arm: R.range(3, 6) });
  }
  const tile = { C, color, alpha, freezeAt, meltAt, crackAt, stars };
  tiles.set(key, tile);
  return tile;
}

const paint = (p, x, y, c, a) => {
  if (a >= 1) p.px(x - H, y - H, c);
  else p.blend(x - H, y - H, c, a);
};

export function create(o) {
  const part = PARTS[o.part] ? o.part : "hold", T = tileOf(o.seed, o.palette), C = T.C;
  const body = (p) => {
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) paint(p, x, y, T.color[y * SIZE + x], T.alpha[y * SIZE + x]);
  };
  const still = (p, t) => {
    body(p);
    const u = (t % LOOP) / LOOP;
    for (const s of T.stars) {
      const age = mod(u - s.at, 1) * LOOP;
      if (age < 0.5) sparkle(p, s.x, s.y, s.arm * Math.sin((Math.PI * age) / 0.5), C[6], C[5], 0.3);
    }
  };
  const forming = (p, t) => {
    const u = clamp((t * 30) / (IN - 1)), v = u * 1.2, sweep = lerp(-74, 74, smooth(0.55, 1, u));
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        const i = y * SIZE + x, age = v - T.freezeAt[i];
        if (age < 0) continue;
        const d = x - H + (y - H);
        if (Math.abs(d - sweep) < 1.5 || age < 0.1) paint(p, x, y, C[7], 1);
        else if (age < 0.2 || Math.abs(d - sweep + 5) < 1) paint(p, x, y, C[6], 0.8);
        else paint(p, x, y, T.color[i], T.alpha[i]);
      }
  };
  const melting = (p, t) => {
    const u = clamp((t * 15) / (OUT - 1)), reach = 62 * ease.outCubic(smooth(0, 0.42, u)), v = 1.01 * clamp((u - 0.2) / 0.8), a = 1 - 0.5 * smooth(0.4, 1, u);
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        const i = y * SIZE + x;
        if (T.meltAt[i] < v) continue;
        const wet = T.meltAt[i] - v < 0.06 && v > 0, crack = T.crackAt[i] <= reach;
        if (crack) paint(p, x, y, reach - T.crackAt[i] < 4 ? C[7] : C[6], a);
        else if (wet) paint(p, x, y, C[5], 0.5 * a);
        else paint(p, x, y, T.color[i], T.alpha[i] * a);
      }
  };
  return { update() {}, draw: part === "in" ? forming : part === "out" ? melting : still };
}
