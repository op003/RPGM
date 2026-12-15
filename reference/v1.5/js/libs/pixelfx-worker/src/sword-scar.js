// Sword scar: a searing cut left on a body by Mistilteinn's slash. One stroke is one stack of the debuff, and two laid across each other
// make the X the game is after, so it is drawn alone, level, and the game turns it to the angle it wants. A long needle of a stroke,
// white-hot along the middle and red round that, with thin dark needles running along it as if it had been slashed on with a dry brush.
// In `in` it is cut across in a few frames. In `hold` it burns: the heat runs along it, thin red slivers flicker off it the same way,
// sparks spit, and it flares once a loop, as the game's damage lands. `out` cools it from the tips in to nothing.
import { clamp, lerp, rand, rng, smooth } from "../vendor/src/core/index.js";
import { C, MX, MY, NB, NW, noiseOf } from "./force-wave.js";

export const IN = 10;
export const OUT = 16;
// the debuff bites every 30 game frames and the loop is as long, so that the flare lands with the damage
export const LOOP = 0.5;
// where in the loop it flares: the game's first bite comes this far into the hold
export const FLARE = 2 / 3;
export const meta = {
  name: "Sword scar",
  desc: "A long needle of a searing cut, white-hot along the middle, red round that, thin dark needles along it, burning with flickering slivers.",
  size: [116, 44],
  origin: [58, 22],
  duration: LOOP,
  loop: true,
  fps: 30,
  options: { seed: 1 },
};
export const PARTS = { in: { seconds: IN / 30 }, hold: { loop: LOOP }, out: { seconds: OUT / 30 } };

const L = 54, W = 2.5;

// the slivers either side of the stroke: dark ones that stay and red ones that flicker
function marksOf(seed) {
  const r = rng(seed * 19 + 3), bend = (r.next() - 0.5) * 3, kick = r.next() * 6, needle = (dark, i, n) => {
    const side = i % 2 ? 1 : -1, len = (dark ? 22 : 12) + r.next() * (dark ? 34 : 18), x = (r.next() - 0.5) * (2 * L - len) * 0.92;
    return { x, len, side, y: side * (2.4 + r.next() * (dark ? 4 : 6)), lean: side * (r.next() * 0.09), th: dark ? 0.9 + r.next() * 0.9 : 0.5 + r.next() * 0.6, off: (i + r.next() * 0.5) / n };
  };
  const ink = Array.from({ length: 8 }, (_, i) => needle(true, i, 8)), red = Array.from({ length: 7 }, (_, i) => needle(false, i, 7)), sparks = [];
  for (let i = 0; i < 9; i++) sparks.push({ x: (rand(i, seed, 1) - 0.5) * 76, side: i % 2 ? 1 : -1, off: i / 9, far: 5 + 10 * rand(i, seed, 2), hot: rand(i, seed, 3) < 0.4 });
  return { bend, kick, ink, red, sparks };
}

const REST = { reveal: 1, heat: 0, gone: 0 };
const midOf = (M, x) => { const u = x / L; return M.bend * u * u * Math.sign(u) + 0.7 * Math.sin(u * 5 + M.kick); };

// a thin wedge along the stroke, thickest in its middle
function sliver(p, q, c, M, grow, reach, front) {
  const len = q.len * grow, x0 = q.x + (q.len - len) / 2;
  for (let x = Math.floor(x0); x < x0 + len; x++) {
    if (x > front || Math.abs(x) >= reach) continue;
    const t = (x - x0) / len, th = q.th * Math.sin(Math.PI * t), y = midOf(M, x) + q.y + q.lean * (x - q.x);
    p.rect(x, y - th, 1, Math.max(1, th * 2), c);
  }
}

function stroke(p, ph, v, M) {
  const T = noiseOf(), s = Math.round(ph * NW), away = Math.abs(ph - FLARE), flare = Math.exp(-((Math.min(away, 1 - away) / 0.13) ** 2)), heat = v.heat, gone = v.gone;
  const glow = (1 - gone) * (0.24 + 0.34 * flare + 0.5 * heat), front = -L + 2 * L * v.reveal, reach = L * (1 - gone);
  if (glow > 0.02) {
    p.glowLine(-36, 0, 36, 0, 10, C[3], 0.42 * glow);
    p.glow(0, 0, 11 + 6 * flare, C[5], 0.5 * glow);
  }
  // the dark needles, then the red ones that flicker off it, each on its own turn of the loop
  for (const q of M.ink) sliver(p, q, C[0], M, 1 - 0.5 * gone, reach, front);
  if (!heat && !gone) for (const q of M.red) {
    const on = Math.sin(((ph + q.off) % 1) * Math.PI);
    if (on * (0.75 + 0.6 * flare) > 0.34) sliver(p, q, on > 0.75 ? C[4] : C[3], M, 0.5 + 0.5 * on, reach, front);
  }
  // it cools from the tips in
  p.shade(-L - 2, -9, L + 2, 9, (x, y, o) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    if (ix > front || Math.abs(ix) >= reach) return;
    const u = Math.abs(ix) / reach, d = Math.abs(iy + 0.5 - midOf(M, ix));
    const w = W * (1 + 0.3 * flare + 0.5 * heat) * Math.pow(1 - u, 0.8);
    if (d >= w + 0.9) return;
    if (d >= w) return C[0];
    // the heat runs along it
    const n = T[(((iy + 512) & MY) << NB) | (((ix * 3 + s * 2 + 4096) | 0) & MX)];
    const core = (0.42 + 0.5 * flare + heat) * (1 - gone), q = d / w, hot = (1 - u / (0.56 + 0.3 * flare + 0.4 * heat)) * core;
    let tone = q < 0.5 && hot > 0.12 ? (hot > 0.3 ? 7 : 6) : q < 0.8 && hot > 0.04 ? 5 : n > 0.2 ? 4 : 3;
    if (heat > 0.6) tone = Math.max(tone, 6);
    if (gone > 0) tone = Math.max(1, Math.round(tone - 5 * gone));
    o.l = C[4];
    o.k = (0.22 + 0.2 * flare) * (1 - gone);
    return C[tone];
  });
  // sparks spit off it
  for (const q of M.sparks) {
    const g = (ph + q.off) % 1, a = (1 - g) * (1 - gone) * (1 - heat);
    if (a < 0.25 || Math.abs(q.x) > reach) continue;
    p.px(q.x + g * 3, q.side * (3 + q.far * g), q.hot && g < 0.5 ? C[6] : C[4]);
  }
}

export function create(o) {
  const M = marksOf(o.seed);
  return {
    update() {},
    draw(p, t) {
      if (o.part === "in") {
        const F = t * 30, u = clamp(F / IN);
        // on the loop's own clock, so that it joins the hold frame for frame
        stroke(p, 0, { reveal: clamp(F / 3), heat: 1 - smooth(1, IN, F), gone: 0 }, M);
        if (u < 0.3) p.glow(lerp(-L, L, clamp(F / 3)), 0, 11, C[7], 0.7);
      } else if (o.part === "out") {
        stroke(p, 0, { ...REST, gone: t / (OUT / 30) }, M);
      } else stroke(p, t / LOOP, REST, M);
    },
  };
}
