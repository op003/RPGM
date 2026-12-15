// Isekai wipe is local, adapted from src/fx/transitions/glitch-wipe.js in pixelfx 0.3.0 (MIT, Copyright (c) 2026 Patch
// and Hugo Duprez): slowed to two seconds, it closes from every edge to the middle and ends on black, which stays.
// The specks of white, cyan and magenta a body breaks into follow Sprite Fusion's open-source blink
// (https://www.spritefusion.com/pixel-art-vfx/movement), MIT License, Copyright (c) 2026 Hugo Duprez.
import { PAL, fit, hex, clamp, ease, noise, rand, WHITE } from "../vendor/src/core/index.js";
import { screenMeta, rect } from "../vendor/src/fx/transitions/_lib.js";

export const meta = {
  ...screenMeta({
    name: "Isekai wipe",
    desc: "Torn bands of black eat in from all four edges, stuttering and jerking back in magenta and cyan ghosts, until the middle tears shut and the screen stays black.",
    tags: ["glitch", "digital", "rgb", "bands", "wipe", "close"],
    duration: 2,
    options: { palette: PAL.cyber, split: "#ff2d6f", color: "#000000", seed: 1 },
  }),
  fps: 20,
};
// the screen's size from the meta: the bundler exports only the first name of `export const W = .., H = ..`
const [W, H] = meta.size;

// the glitch moves on ticks of the recording's own frame. The close: from START it eats in from the edges, slowly
// at first and faster and faster, reaching the middle by SHUT; the black still spits until QUIET, then is plain
const TICK = 1 / 20, START = 0.06, SHUT = 1.9, QUIET = 1.94, TEAR = 0.18, LAG = 0.06, TR = SHUT - TEAR - LAG - START, POW = 1.7;
// how far the close has come, 0 at the edges to 1 in the middle
const reach = (t) => clamp((t - START) / TR) ** POW;

// the bands: torn strips of different thickness, each with a front coming in from the left and one from the right.
// Each front keeps pace with the close, a little ahead or behind (lag), its neighbours with it (a smooth noise down
// the screen); the corners go a little faster. Once the close reaches a band's own depth (0 on the top or bottom
// edge, 1 in the middle) the band tears on through to the middle within TEAR.
const cache = new Map();
function bands(seed) {
  if (cache.has(seed)) return cache.get(seed);
  const out = [];
  for (let y = 0, i = 0; y < H; i++) {
    const r = rand(i, seed), h = Math.min(H - y, r < 0.45 ? 4 + Math.floor(rand(i, seed + 1) * 6) : r < 0.85 ? 9 + Math.floor(rand(i, seed + 1) * 9) : 18 + Math.floor(rand(i, seed + 1) * 9));
    // depth of the band's middle, and of its side towards the nearer edge, where its tear starts
    const v = clamp(Math.min(y + h / 2, H - y - h / 2) / (H / 2)), vo = clamp(Math.min(y, H - y - h) / (H / 2));
    const sides = [0, 1].map((s) => ({
      lag: clamp(0.75 * noise(y / 36, seed + 9 + 10 * s) + (rand(i, seed + 2 + s) - 0.5) * 0.5, -1, 1) * LAG,
      off: rand(i, seed + 8 + s), salt: 3 + 40 * s,
    }));
    out.push({ i, y, h, v, corner: 1 + 0.22 * (1 - v) ** 2, tv: Math.max(START, START + TR * vo ** (1 / POW) - TEAR / 2), meet: W / 2 + (rand(i, seed + 12) - 0.5) * 0.16 * W, sides });
    y += h;
  }
  cache.set(seed, out);
  return out;
}

// how much of a band's half a front covers at time tb, before the stutter
function cover(b, tb) {
  if (tb < b.tv) return reach(tb) * b.corner;
  const kv = reach(b.tv) * b.corner;
  return kv + (1 - kv) * ease.inOutQuad(clamp((tb - b.tv) / TEAR));
}

// how far a front has torn at t: it moves only on ticks, by uneven jumps, sometimes freezing, sometimes jerking back a
// little, but it starts at 0 and is shut by SHUT
function tear(b, s, t) {
  if (t >= SHUT) return 1;
  let n = Math.floor((t + s.off * TICK) / TICK);
  while (n > 0 && rand(n, b.i, s.salt) < 0.22) n--; // frozen ticks hold the last position
  const k = cover(b, n * TICK - s.off * TICK + s.lag);
  if (k <= 0) return 0;
  return k >= 1 ? 1 : clamp(k + (rand(n, b.i, s.salt + 1) - 0.6) * 0.1 * Math.sin(Math.PI * k));
}

// The canvas is the whole screen, unrotated: draw through the runtime's own painter, which records what it writes and
// drops what falls off the canvas, as upstream's clipped painter would.
export function draw(p0, t, o) {
  const C = fit(o.palette, 8), ink = hex(o.color), RED = hex(o.split), p = p0, B = bands(o.seed), fr = Math.floor(t / TICK);
  const SPIT = [WHITE, C[6], C[5], RED];
  for (const b of B) {
    // left front: the black on its low-x side, the picture ahead (+x); right front: the other way round
    const fronts = b.sides.map((s, side) => {
      const k = tear(b, s, t), slip = k > 0 && k < 1 && rand(fr, b.i, 11 + side) < 0.12 ? Math.round((rand(fr, b.i, 13 + side) - 0.5) * 16) : 0;
      return { k, side, moving: k > 0 && k < 1, e: side === 0 ? k * b.meet + slip : W - k * (W - b.meet) + slip, open: side === 0 ? 1 : -1 };
    });
    for (let y = b.y; y < b.y + b.h; y++) {
      const ex = [0, 0];
      for (const f of fronts) {
        if (f.k <= 0) { ex[f.side] = f.side === 0 ? 0 : W; continue; }
        // a ragged edge: each row torn a little ahead or behind, re-torn every tick
        const jag = f.moving ? Math.round((rand(fr, y, 14 + f.side) - 0.5) * 6 + (rand(fr >> 1, b.i, 16 + f.side) - 0.5) * 6) : 0;
        const x = (ex[f.side] = clamp(Math.round(f.e + jag), 0, W));
        if (f.side === 0) x > 0 && rect(p0, 0, y, x, 1, ink);
        else x < W && rect(p0, x, y, W - x, 1, ink);
        if (!f.moving) continue;
        // the torn edge: a white line, a magenta ghost on the open side and a cyan ghost in the black
        const e1 = f.side === 0 ? x - 1 : x, sd = f.open, sp = 2 + ((b.i + fr + f.side) % 3);
        p.px(e1, y, WHITE);
        p.px(e1 + sd * sp, y, RED), p.px(e1 + sd * (sp + 1), y, RED);
        p.px(e1 - sd * (sp + 1), y, C[5]), p.px(e1 - sd * (sp + 2), y, C[4]);
        p.light(e1, y, WHITE, 0.45);
        p.light(e1 + sd * (sp + 1), y, RED, 0.5), p.light(e1 + sd * (sp + 3), y, RED, 0.22);
        p.light(e1 - sd * (sp + 1), y, C[5], 0.45), p.light(e1 - sd * (sp + 3), y, C[5], 0.22);
      }
      // the picture left between the fronts drops out now and then, more and more as it closes
      const gap = ex[1] - ex[0];
      if (gap > 4 && rand(fr, y, 17) < (0.01 + 0.09 * reach(t)) * clamp((t - 0.2) / 0.3)) {
        const len = 3 + Math.floor(rand(fr, y, 18) ** 2 * Math.min(60, gap - 2)), x = ex[0] + Math.floor(rand(fr, y, 19) * (gap - len));
        rect(p0, x, y, len, 1, rand(fr, y, 20) < 0.8 ? ink : rand(fr, y, 21) < 0.5 ? C[5] : RED);
      }
    }
    for (const f of fronts) {
      if (!f.moving) continue;
      const ex = clamp(Math.round(f.e), 0, W), open = f.open, salt = 50 * f.side;
      // the edge glows, and a cloud of specks crackles round it, thickest close in
      p.glow(ex, b.y + b.h / 2, b.h * 0.7 + 7, (b.i + f.side) & 1 ? RED : C[5], 0.24);
      for (let s = 0; s < b.h; s++) {
        if (rand(fr, b.i, 100 + salt + s) > 0.45) continue;
        const x = ex + open * Math.round(rand(fr, b.i, 200 + salt + s) ** 2 * 22 - 4), y = b.y + Math.floor(rand(fr, b.i, 300 + salt + s) * b.h);
        p.px(x, y, SPIT[Math.floor(rand(fr, b.i, 400 + salt + s) * 4)]);
      }
      // data slivers spit off the edge: dashes of light out over the picture and glitches back in the black
      for (let s = 0; s < 3; s++) {
        if (rand(fr, b.i, 20 + salt + s) > 0.45) continue;
        const len = 2 + Math.floor(rand(fr, b.i, 30 + salt + s) ** 2 * 50), ahead = rand(fr, b.i, 40 + salt + s) < 0.6;
        const d = Math.floor(rand(fr, b.i, 45 + salt + s) ** 1.5 * 60) + 4, y = b.y + Math.floor(rand(fr, b.i, 48 + salt + s) * b.h);
        const x = ahead ? (open > 0 ? ex + d : ex - d - len) : open > 0 ? ex - d - len : ex + d, c = SPIT[Math.floor(rand(fr, b.i, 35 + salt + s) * 4)];
        p.rect(x, y, len, 1, c);
        for (let q = 0; q < len; q += 3) p.light(x + q, y, c, 0.35);
      }
      // a corrupted block now and then: the outline of a broken tile near the edge
      if (b.h >= 8 && rand(fr, b.i, 80 + salt) < 0.3) {
        const bw = 6 + Math.floor(rand(fr, b.i, 81 + salt) * 10), bh = 3 + Math.floor(rand(fr, b.i, 82 + salt) * Math.min(6, b.h - 3)), x = ex + open * Math.floor(rand(fr, b.i, 83 + salt) * 24 - 4) - (open < 0 ? bw : 0);
        const y = b.y + Math.floor(rand(fr, b.i, 84 + salt) * (b.h - bh)), c = rand(fr, b.i, 85 + salt) < 0.5 ? C[5] : RED;
        p.rect(x, y, bw, 1, c), p.rect(x, y + bh - 1, bw, 1, c), p.rect(x, y, 1, bh, c), p.rect(x + bw - 1, y, 1, bh, c);
        for (let q = 0; q < bw; q += 2) p.light(x + q, y, c, 0.25);
      }
    }
  }
  // once it is all black, the signal spits a few last times, then nothing
  if (t > SHUT - 0.1 && t < QUIET)
    for (let s = 0; s < 3; s++) {
      if (rand(fr, s, 90) > 0.45) continue;
      const y = Math.floor(rand(fr, s, 91) * H), x = Math.floor(rand(fr, s, 92) * W), len = 3 + Math.floor(rand(fr, s, 93) ** 2 * 40);
      p.rect(x, y, len, 1, s === 0 ? C[4] : s === 1 ? C[3] : RED);
    }
}

// a pure function of time: nothing to step
export function create() { return { update() {}, draw }; }
