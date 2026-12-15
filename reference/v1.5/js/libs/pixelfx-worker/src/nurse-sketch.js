// Nurse sketch is local: the head nurse lecturing with her finger raised and her eyes closed, drawn as soft white line
// art for the black screen of her letter (Map067 event 10). It is a CG drawn at the screen's own resolution (played at
// scale 1) straight from the master's pixels (nurse-sketch-data.js), so every line keeps its weight, its turns and its
// tapering. The master is smoothed once (a Gaussian blur, its edge pulled back by a smooth step), which rounds the
// stair steps it was drawn in; and the lines boil: on every tick the drawing is pushed about by a slow, smooth warp,
// the way hand-drawn memories wobble. Inside the bows and the tie the ink is drawn as soft hatching.
import { hex, rand, clamp } from "../vendor/src/core/index.js";
import { SKETCH } from "./nurse-sketch-data.js";

const [MW, MH] = SKETCH.size;
// The sketch, ART pixels wide, on a canvas with a margin for the boil; the origin is its middle.
const ART = 900, K = ART / MW, ART_H = Math.round(MH * K), PAD = 10;
export const meta = {
  name: "Nurse sketch",
  desc: "Soft white line art of the head nurse, finger raised and eyes closed, its lines boiling on 10 ticks a second; it fades out at the bottom and the sides.",
  tags: ["sketch", "lineart", "boil", "memory", "portrait", "cg"],
  // a loop of 10 boils: 10 drawings at 10 a second
  duration: 1, loop: true, fps: 10,
  size: [ART + 2 * PAD, ART_H + 2 * PAD], origin: [Math.round(ART / 2) + PAD, Math.round(ART_H / 2) + PAD],
  options: { ink: "#9a958d", seed: 7 },
};
const [W, H] = meta.size, [OX, OY] = meta.origin;
const TICK = 0.1, BOILS = Math.round(meta.duration / TICK);
// the smoothing: blur of SIGMA master pixels, edge where the blurred ink crosses LO..HI; its tail is a faint glow
const SIGMA = 4.0, LO = 0.3, HI = 0.52, GLOW_K = 0.14;
// the bun ornament is drawn clean (no stair steps to iron out) and small: there the blur is light, SHARP, so its thin
// blush strokes and its little mouth keep apart; the light blur takes over inside BUN (master pixels), eased over FEATHER
const SHARP = 1.6, BUN = [812, 250, 1048, 524], FEATHER = 14;
// the dream: the finished lines are blurred once more (SOFT canvas pixels) and a wide haze (HAZE, at HAZE_K) laid
// round them, so the nurse reads as someone pictured from her letter, not seen
const SOFT = 2.6, HAZE = 8, HAZE_K = 0.55;
// the ink's full strength (1). The picture is kept dim by the ink's colour, a grey, not by being see-through
const INK_K = 1;
const acc = new Float32Array(W * H), soft = new Float32Array(W * H);
// the haze is wide and soft, so it is worked at half size (four times fewer pixels, half the taps)
const HW = Math.ceil(W / 2), HH = Math.ceil(H / 2), half = new Float32Array(HW * HH), haze = new Float32Array(HW * HH), tmpB = new Float32Array(W * H);
function gauss(src, dst, w, h, sigma) {
  const r = Math.ceil(3 * sigma), ker = Array.from({ length: 2 * r + 1 }, (_, k) => Math.exp(-((k - r) ** 2) / (2 * sigma * sigma)));
  const sum = ker.reduce((a, b) => a + b, 0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0; for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < w) v += src[y * w + xx] * ker[k + r]; }
    tmpB[y * w + x] = v / sum;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0; for (let k = -r; k <= r; k++) { const yy = y + k; if (yy >= 0 && yy < h) v += tmpB[yy * w + x] * ker[k + r]; }
    dst[y * w + x] = v / sum;
  }
}
function hazeAt(x, y) {
  const fx = Math.min(HW - 1.001, Math.max(0, x / 2 - 0.25)), fy = Math.min(HH - 1.001, Math.max(0, y / 2 - 0.25)), x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0, i = y0 * HW + x0;
  return (haze[i] * (1 - tx) + haze[i + 1] * tx) * (1 - ty) + (haze[i + HW] * (1 - tx) + haze[i + HW + 1] * tx) * ty;
}
// the boil: a warp of up to AMP master pixels, its offsets picked on a grid of CELL master pixels and eased between
const AMP = 2.2, CELL = 64;
// the hatching inside the bows and the tie: stripes S canvas pixels apart, at this strength
const S = 8, HATCH = 0.5;

// The master, decoded once per worker: ink and hatch areas, each blurred and stored as 0..255.
let fields = null;
function decode() {
  const bin = typeof atob === "function" ? atob(SKETCH.runs) : Buffer.from(SKETCH.runs, "base64").toString("binary");
  const cls = new Uint8Array(MW * MH);
  let at = 0, i = 0;
  const next = () => { let v = 0, s = 0, b; do { b = bin.charCodeAt(at++); v |= (b & 127) << s; s += 7; } while (b & 128); return v; };
  while (i < cls.length) { const v = next(), len = next(); if (v) cls.fill(v, i, i + len); i += len; }
  return cls;
}
function blurred(cls, which, sigma) {
  const r = Math.ceil(3 * sigma), ker = Array.from({ length: 2 * r + 1 }, (_, k) => Math.exp(-((k - r) ** 2) / (2 * sigma * sigma)));
  const sum = ker.reduce((a, b) => a + b, 0);
  const a = new Float32Array(MW * MH), b = new Float32Array(MW * MH), out = new Uint8Array(MW * MH);
  for (let j = 0; j < a.length; j++) a[j] = cls[j] === which ? 1 : 0;
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    let v = 0; for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < MW) v += a[y * MW + xx] * ker[k + r]; }
    b[y * MW + x] = v / sum;
  }
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    let v = 0; for (let k = -r; k <= r; k++) { const yy = y + k; if (yy >= 0 && yy < MH) v += b[yy * MW + x] * ker[k + r]; }
    out[y * MW + x] = Math.round((255 * v) / sum);
  }
  return out;
}
function prepare() {
  if (fields) return fields;
  const cls = decode();
  // the hatched areas count as ink for their solid outline, so the ink field takes both classes round them
  const solid = cls.map((v) => (v ? 1 : 0));
  const ink = blurred(solid, 1, SIGMA), inside = blurred(cls, 2, SIGMA), inkSharp = blurred(solid, 1, SHARP), insideSharp = blurred(cls, 2, SHARP);
  return (fields = { ink, inside, inkSharp, insideSharp });
}
// a field at a point in master pixels, bilinear, 0..1
function sample(f, x, y) {
  if (x < 0 || y < 0 || x >= MW - 1 || y >= MH - 1) return 0;
  const x0 = x | 0, y0 = y | 0, tx = x - x0, ty = y - y0, i = y0 * MW + x0;
  return ((f[i] * (1 - tx) + f[i + 1] * tx) * (1 - ty) + (f[i + MW] * (1 - tx) + f[i + MW + 1] * tx) * ty) / 255;
}
const ease = (t) => (1 - Math.cos(t * Math.PI)) / 2;
const smooth = (v) => { const k = clamp((v - LO) / (HI - LO)); return k * k * (3 - 2 * k); };
// how strongly a pixel shows: the sketch fades out over its bottom fifth and its outer sides
const fadeAt = (x, y) => clamp((H - PAD - y) / (0.22 * H)) * clamp((x - PAD) / (0.07 * W)) * clamp((W - PAD - x) / (0.07 * W));

export function draw(p, t, o) {
  const { ink, inside, inkSharp, insideSharp } = prepare();
  const c = hex(o.ink), seed = o.seed | 0, tick = Math.floor(t / TICK + 1e-6) % BOILS;
  // this tick's warp: offsets on the grid's nodes, eased in between
  const GW = Math.ceil(MW / CELL) + 2, GH = Math.ceil(MH / CELL) + 2, gx = new Float32Array(GW * GH), gy = new Float32Array(GW * GH);
  for (let j = 0; j < gx.length; j++) { gx[j] = (rand(seed, tick, j, 1) - 0.5) * 2 * AMP; gy[j] = (rand(seed, tick, j, 2) - 0.5) * 2 * AMP; }
  const off = rand(seed, tick, 9) * S;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const fade = fadeAt(x + 0.5, y + 0.5);
    if (fade <= 0.01) continue;
    const mx = (x - PAD + 0.5) / K - 0.5, my = (y - PAD + 0.5) / K - 0.5;
    const ux = mx / CELL + 0.5, uy = my / CELL + 0.5, cx = Math.max(0, Math.min(GW - 2, ux | 0)), cy = Math.max(0, Math.min(GH - 2, uy | 0));
    const fx = ease(clamp(ux - cx)), fy = ease(clamp(uy - cy)), n = cy * GW + cx;
    const dx = (gx[n] * (1 - fx) + gx[n + 1] * fx) * (1 - fy) + (gx[n + GW] * (1 - fx) + gx[n + GW + 1] * fx) * fy;
    const dy = (gy[n] * (1 - fx) + gy[n + 1] * fx) * (1 - fy) + (gy[n + GW] * (1 - fx) + gy[n + GW + 1] * fx) * fy;
    const sx = mx + dx, sy = my + dy;
    const wb = clamp(Math.min(sx - BUN[0], BUN[2] - sx, sy - BUN[1], BUN[3] - sy) / FEATHER);
    const b = wb > 0 ? sample(ink, sx, sy) * (1 - wb) + sample(inkSharp, sx, sy) * wb : sample(ink, sx, sy);
    if (b < 0.004) continue;
    const h = wb > 0 ? sample(inside, sx, sy) * (1 - wb) + sample(insideSharp, sx, sy) * wb : sample(inside, sx, sy);
    // inside the bows and the tie the solid ink gives way to soft stripes
    let v = Math.max(smooth(b) * (1 - smooth(h)), GLOW_K * clamp(b * 3));
    if (h > 0.01) { const u = (x + y + off) / Math.SQRT2, d = Math.abs(u - Math.round(u / S) * S); v = Math.max(v, HATCH * smooth(h) * clamp(1.4 - d)); }
    acc[y * W + x] = v * fade;
  }
  gauss(acc, soft, W, H, SOFT);
  if (HAZE_K > 0) { half.fill(0); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) half[(y >> 1) * HW + (x >> 1)] += acc[y * W + x] / 4; }
  if (HAZE_K > 0) gauss(half, haze, HW, HH, HAZE / 2);
  acc.fill(0);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = INK_K * Math.min(1, soft[y * W + x] + (HAZE_K > 0 ? HAZE_K * hazeAt(x, y) : 0));
    if (a > 0.01) p.blend(x - OX, y - OY, c, a);
  }
}
// the runtime steps effects through create(): the sketch keeps its own clock and draws the tick it is on
export function create(o) {
  prepare();
  let t = 0;
  return { update(dt) { t += dt; }, draw(p) { draw(p, t, o); } };
}
