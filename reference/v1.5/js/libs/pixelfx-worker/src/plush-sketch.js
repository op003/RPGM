// Plush sketch is local: a girl hugging her plush rabbit, one eye lit by a blue flame, drawn as soft line art for the
// dark screen of her brother's dream (Map036 event 6, after the screen fades out): a close-up on her face and her
// burning eye, everything round them fading away. Like Nurse sketch it is a CG drawn at the screen's own resolution
// (played at scale 1) straight from a master's pixels (plush-sketch-data.js): line art drawn out of the finished
// picture, so every line keeps its weight and its turns. The master is smoothed once (a Gaussian blur, its edge pulled
// back by a smooth step), and the lines boil: on every tick the drawing is pushed about by a slow, smooth warp, the
// way hand-drawn memories wobble.
// The eye flame is the heart of the picture: the outline of its blue light in the picture (its tongues curling up from
// the eye, the crescent over the ear) is drawn in a pale blue, the one colour in the sketch; its light (taken from the
// picture) fills them as a glow that flickers from tick to tick, and there the boil is stronger, so the flame licks
// while the girl only wobbles.
import { hex, rand, clamp } from "../vendor/src/core/index.js";
import { SKETCH, GLOW } from "./plush-sketch-data.js";

const [MW, MH] = SKETCH.size;
// The close-up: K screen pixels to a master pixel; the canvas's middle (its origin) shows FOCUS, a point in the source
// picture between her face and the burning eye. Round the face the sketch dims, only to draw the eye in, never away:
// from VIG_IN (a share of the way from the middle to the canvas's edge, along an ellipse the canvas's shape) down to
// VIG_FLOOR at the edge. Only a narrow band at the canvas's own edge (EDGE of its size, EDGE_B at the bottom) fades to
// nothing, as the nurse's does, so no line is cut off by the canvas.
const K = 0.8, FOCUS = [980, 540], VIG_IN = 0.4, VIG_FLOOR = 0.45, EDGE = 0.07, EDGE_B = 0.12, EDGE_T = 0.02;
// (for previews that set the source picture beside the sketch)
export const VIEW = { scale: K, focus: FOCUS };
export const meta = {
  name: "Plush sketch",
  desc: "Soft grey line art close on a girl's face, one eye lit by a flickering pale blue flame, its lines boiling on 10 ticks a second; it dims towards its edges.",
  tags: ["sketch", "lineart", "boil", "memory", "portrait", "cg", "flame"],
  // a loop of 10 boils: 10 drawings at 10 a second
  duration: 1, loop: true, fps: 10,
  // the canvas reaches up past the tip of her ahoge (the source's y 22), which a 720 high canvas cut off ("呆毛……线稿残缺"):
  // it is played 36 pixels lower than it was (y 436), so the whole heart is on the screen
  size: [1000, 772], origin: [500, 442],
  options: { ink: "#9a958d", flame: "#bfe9f2", seed: 7 },
};
const [W, H] = meta.size, [OX, OY] = meta.origin;
const TICK = 0.1, BOILS = Math.round(meta.duration / TICK);
// the smoothing: blur of SIGMA master pixels, edge where the blurred ink crosses LO..HI; its tail is a faint glow.
// (The nurse's master was drawn in 6-pixel stair steps and took a blur of 4; this one was drawn out of a smooth
// picture and has none to iron out. At 3, with its lines grown a pixel, the close-up came out thick in the game and
// the eyes ran together; at 2, ungrown, the lines are about 2 screen pixels thinner and the face keeps apart.)
const SIGMA = 2.0, LO = 0.3, HI = 0.52, GLOW_K = 0.14;
// the dream: the finished lines are blurred once more (SOFT canvas pixels) and a wide haze (HAZE, at HAZE_K) laid
// round them, so the girl reads as someone remembered, not seen
const SOFT = 2.6, HAZE = 8, HAZE_K = 0.55;
// the burning eye (class 3, now only the eye as the user drew it in red; the fire itself is plush-flame): at FLAME_K,
// blurred like the lines (FSOFT) and only a little haze (FHAZE at FHAZE_K), or its outline and iris run into one blot, its light (the picture's own, spread by GLOW_G and GLOW_A at full)
// flickering between FLICK_LO and 1 from tick to tick; where the light is, the boil is up to FLAME_AMP times as strong
const FLAME_K = 1, FSOFT = 2.0, FHAZE = 12, FHAZE_K = 0.6, GLOW_A = 0.7, GLOW_G = 0.6, GLOW_FLOOR = 0.03, FLICK_LO = 0.72, FLAME_AMP = 2.4;
// the ink's full strength (1). The picture is kept dim by the ink's colour, a grey, not by being see-through
const INK_K = 1;
const acc = new Float32Array(W * H), soft = new Float32Array(W * H), accF = new Float32Array(W * H), softF = new Float32Array(W * H), light = new Float32Array(W * H);
// the hazes are wide and soft, so they are worked at half size (four times fewer pixels, half the taps)
const HW = Math.ceil(W / 2), HH = Math.ceil(H / 2), half = new Float32Array(HW * HH), haze = new Float32Array(HW * HH), hazeF = new Float32Array(HW * HH), tmpB = new Float32Array(W * H);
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
function halfAt(f, x, y) {
  const fx = Math.min(HW - 1.001, Math.max(0, x / 2 - 0.25)), fy = Math.min(HH - 1.001, Math.max(0, y / 2 - 0.25)), x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0, i = y0 * HW + x0;
  return (f[i] * (1 - tx) + f[i + 1] * tx) * (1 - ty) + (f[i + HW] * (1 - tx) + f[i + HW + 1] * tx) * ty;
}
function toHalf(src) { half.fill(0); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) half[(y >> 1) * HW + (x >> 1)] += src[y * W + x] / 4; }
// the boil: a warp of up to AMP master pixels, its offsets picked on a grid of CELL master pixels and eased between
const AMP = 2.2, CELL = 64;
// the hatching (class 2; this master has none yet): stripes S canvas pixels apart, at this strength
const S = 8, HATCH = 0.5;

// The master, decoded once per worker: ink, hatch areas and flame tongues, each blurred and stored as 0..255;
// and the flame's light, one byte a cell.
let fields = null;
const unb64 = (s) => (typeof atob === "function" ? atob(s) : Buffer.from(s, "base64").toString("binary"));
function decode() {
  const bin = unb64(SKETCH.runs);
  const cls = new Uint8Array(MW * MH);
  let at = 0, i = 0;
  const next = () => { let v = 0, s = 0, b; do { b = bin.charCodeAt(at++); v |= (b & 127) << s; s += 7; } while (b & 128); return v; };
  while (i < cls.length) { const v = next(), len = next(); if (v) cls.fill(v, i, i + len); i += len; }
  return cls;
}
function blurred(cls, test, sigma) {
  const r = Math.ceil(3 * sigma), ker = Array.from({ length: 2 * r + 1 }, (_, k) => Math.exp(-((k - r) ** 2) / (2 * sigma * sigma)));
  const sum = ker.reduce((a, b) => a + b, 0);
  const a = new Float32Array(MW * MH), b = new Float32Array(MW * MH), out = new Uint8Array(MW * MH);
  for (let j = 0; j < a.length; j++) a[j] = test(cls[j]) ? 1 : 0;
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
  const ink = blurred(cls, (v) => v === 1 || v === 2, SIGMA), inside = blurred(cls, (v) => v === 2, SIGMA), tongue = blurred(cls, (v) => v === 3, SIGMA);
  const g = unb64(GLOW.cells), glow = new Uint8Array(g.length);
  for (let j = 0; j < g.length; j++) glow[j] = g.charCodeAt(j);
  return (fields = { ink, inside, tongue, glow });
}
// a field at a point in master pixels, bilinear, 0..1
function sample(f, x, y) {
  if (x < 0 || y < 0 || x >= MW - 1 || y >= MH - 1) return 0;
  const x0 = x | 0, y0 = y | 0, tx = x - x0, ty = y - y0, i = y0 * MW + x0;
  return ((f[i] * (1 - tx) + f[i + 1] * tx) * (1 - ty) + (f[i + MW] * (1 - tx) + f[i + MW + 1] * tx) * ty) / 255;
}
// the flame's light at a point in master pixels, bilinear over its cells, 0..1
const [GX, GY] = GLOW.at, [GW, GH] = GLOW.size, GS = GLOW.step;
function glowAt(g, x, y) {
  const fx = x / GS - 0.5 - GX, fy = y / GS - 0.5 - GY;
  if (fx < 0 || fy < 0 || fx >= GW - 1 || fy >= GH - 1) return 0;
  const x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0, i = y0 * GW + x0;
  return ((g[i] * (1 - tx) + g[i + 1] * tx) * (1 - ty) + (g[i + GW] * (1 - tx) + g[i + GW + 1] * tx) * ty) / 255;
}
const ease = (t) => (1 - Math.cos(t * Math.PI)) / 2;
const smooth = (v) => { const k = clamp((v - LO) / (HI - LO)); return k * k * (3 - 2 * k); };
// how strongly a pixel shows: full round the face, dimmed towards the edges, faded out in the canvas's last band
const fadeAt = (x, y) => {
  const d = Math.hypot((x - OX) / OX, (y - OY) / (y < OY ? OY : H - OY)), k = clamp((d - VIG_IN) / (1 - VIG_IN));
  // (the top band is narrow: the ahoge ends just under it, and a wide one faded its tip away)
  const band = clamp(x / (EDGE * W)) * clamp((W - x) / (EDGE * W)) * clamp(y / (EDGE_T * H)) * clamp((H - y) / (EDGE_B * H));
  return (1 - (1 - VIG_FLOOR) * k * k * (3 - 2 * k)) * band;
};
// a canvas pixel's place in the master (whose pixels start at SKETCH.from in the source picture)
const MX0 = FOCUS[0] - SKETCH.from[0], MY0 = FOCUS[1] - SKETCH.from[1];

export function draw(p, t, o) {
  const { ink, inside, tongue, glow } = prepare();
  const c = hex(o.ink), cf = hex(o.flame || o.ink), seed = o.seed | 0, tick = Math.floor(t / TICK + 1e-6) % BOILS;
  // this tick's warp: offsets on the grid's nodes, eased in between
  const GWn = Math.ceil(MW / CELL) + 2, GHn = Math.ceil(MH / CELL) + 2, gx = new Float32Array(GWn * GHn), gy = new Float32Array(GWn * GHn);
  for (let j = 0; j < gx.length; j++) { gx[j] = (rand(seed, tick, j, 1) - 0.5) * 2 * AMP; gy[j] = (rand(seed, tick, j, 2) - 0.5) * 2 * AMP; }
  const off = rand(seed, tick, 9) * S, flick = FLICK_LO + (1 - FLICK_LO) * rand(seed, tick, 11);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    acc[i] = accF[i] = light[i] = 0;
    const fade = fadeAt(x + 0.5, y + 0.5);
    if (fade <= 0.01) continue;
    const mx = MX0 + (x + 0.5 - OX) / K - 0.5, my = MY0 + (y + 0.5 - OY) / K - 0.5;
    const ux = mx / CELL + 0.5, uy = my / CELL + 0.5, cx = Math.max(0, Math.min(GWn - 2, ux | 0)), cy = Math.max(0, Math.min(GHn - 2, uy | 0));
    const fx = ease(clamp(ux - cx)), fy = ease(clamp(uy - cy)), n = cy * GWn + cx;
    // where the flame's light is, the warp is stronger: the flame licks
    const lit = glowAt(glow, mx, my), amp = 1 + (FLAME_AMP - 1) * lit;
    const dx = amp * ((gx[n] * (1 - fx) + gx[n + 1] * fx) * (1 - fy) + (gx[n + GWn] * (1 - fx) + gx[n + GWn + 1] * fx) * fy);
    const dy = amp * ((gy[n] * (1 - fx) + gy[n + 1] * fx) * (1 - fy) + (gy[n + GWn] * (1 - fx) + gy[n + GWn + 1] * fx) * fy);
    const sx = mx + dx, sy = my + dy;
    // (the faintest light, below GLOW_FLOOR, is dropped first: the stored cells stop where the light falls under 2/255,
    // and spreading it would show that edge)
    const gl = glowAt(glow, sx, sy) - GLOW_FLOOR;
    light[i] = gl > 0 ? GLOW_A * flick * Math.pow(gl / (1 - GLOW_FLOOR), GLOW_G) * fade : 0;
    const b = sample(ink, sx, sy), f = sample(tongue, sx, sy);
    if (f > 0.004) accF[i] = FLAME_K * Math.max(smooth(f), GLOW_K * clamp(f * 3)) * fade;
    if (b < 0.004) continue;
    const h = sample(inside, sx, sy);
    // inside hatched areas the solid ink gives way to soft stripes
    let v = Math.max(smooth(b) * (1 - smooth(h)), GLOW_K * clamp(b * 3));
    if (h > 0.01) { const u = (x + y + off) / Math.SQRT2, d = Math.abs(u - Math.round(u / S) * S); v = Math.max(v, HATCH * smooth(h) * clamp(1.4 - d)); }
    acc[i] = v * fade;
  }
  gauss(acc, soft, W, H, SOFT);
  gauss(accF, softF, W, H, FSOFT);
  toHalf(acc); gauss(half, haze, HW, HH, HAZE / 2);
  toHalf(accF); gauss(half, hazeF, HW, HH, FHAZE / 2);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    const a = INK_K * Math.min(1, soft[i] + HAZE_K * halfAt(haze, x, y));
    if (a > 0.01) p.blend(x - OX, y - OY, c, a);
    const af = Math.min(1, softF[i] + FHAZE_K * flick * halfAt(hazeF, x, y) + light[i]);
    if (af > 0.01) p.blend(x - OX, y - OY, cf, af);
  }
}
// the runtime steps effects through create(): the sketch keeps its own clock and draws the tick it is on
export function create(o) {
  prepare();
  let t = 0;
  return { update(dt) { t += dt; }, draw(p) { draw(p, t, o); } };
}
