// Force wave burst: the ground giving way under the sword's blow. It stays where it happens while the wave runs on, so it is its own
// effect, played with the wave at the point where the sword's tip meets the ground. The swing is its warning, so it goes at once: a
// flash low on the ground, the crack tearing forward from the tip the way the wave will go, a wall of flame out of it in the blade's
// own fire, rocks and soil flung forward, dust rolling out along the floor, lightning. Then the rocks come down, the dust hangs and
// thins and the crack cools to black. Its origin is the sword's tip; it faces right as the wave does.
import { clamp, lerp, seg, smooth, ease, rand, rng, hex, bolt, forks } from "../vendor/src/core/index.js";
import { KX, MX, MY, NB, NW, noiseOf, rock, strike } from "./force-wave.js";
import { WATER } from "./force-wave-spray.js";

export const SWITCH = 22;
export const END = 48;
export const meta = {
  name: "Force wave burst",
  desc: "The ground giving way under a sword's blow: a flash, a crack tearing forward, a wall of flame, rocks and soil flung forward, dust along the floor, lightning; the rocks fall, the dust thins, the crack cools.",
  size: [340, 232],
  origin: [130, 172],
  duration: END / 30,
  loop: false,
  fps: 30,
  options: { seed: 9 },
};
export const PARTS = { in: { start: 0, seconds: SWITCH / 30 }, out: { start: SWITCH / 30, seconds: (END - SWITCH) / 30 } };

const INK = hex("#050103"), DUST = ["#6a5a54", "#4a2c2a", "#2e2024"].map(hex);
const C = ["#2a0306", "#5a070c", "#a40b12", "#d81f2a", "#ff4043", "#ff7d6a", "#ffc4ae", "#fff1e6"].map(hex);
// the flames and the dust centre ahead of the tip, on the way to where the blade goes in; the crack runs from behind the tip to well ahead.
// `look` is for ground that cannot take it: "nocrack" where the crack would run out over water or lava, "bare" where the blow lands on
// lava, "water" where it lands on water, which goes up in a wall of water and spray and steam instead of flame and rock and dust
const X0 = 22, BACK = -18, AHEAD = 112, WET = { 5: hex("#ffffff"), 4: WATER[6], 3: WATER[5], 2: WATER[4] };

function marksOf(seed) {
  const r = rng(seed * 3 + 1), crack = [];
  for (let x = BACK; x <= AHEAD; x += 3 + r.next() * 4) {
    const u = (x - BACK) / (AHEAD - BACK);
    crack.push([x, (r.next() - 0.5) * 6.4 * Math.sin(Math.PI * u), u]);
  }
  const rocks = [];
  for (let i = 0; i < 13; i++) {
    const q = rng(seed * 37 + i * 11 + 5), big = i < 4, size = big ? 6 + q.next() * 3 : 2.5 + q.next() * 2.5, n = big ? 6 : 5, pts = [];
    for (let k = 0; k < n; k++) pts.push([(k + (q.next() - 0.5) * 0.5) * 6.283 / n, size * (0.68 + q.next() * 0.42)]);
    const a = -1.15 + (q.next() - 0.5) * 1.9;
    rocks.push({ big, size, pts, x: (q.next() - 0.5) * 70, vx: Math.cos(a) * (40 + q.next() * 74), h: 30 + q.next() * (big ? 84 : 112), T: 24 + q.next() * 20, spin: (q.next() < 0.5 ? -1 : 1) * (0.14 + q.next() * 0.26), a: q.next() * 6.28 });
  }
  return { crack, rocks };
}

function floor(p, G, M) {
  const after = seg(G, 0, 42), a = 1 - smooth(32, END - 2, G);
  // the crack tears out both ways from the blow, and stays open, cooling
  const n = M.crack.length;
  for (let i = 3; i < n; i += 3) {
    const A = M.crack[i - 3], B = M.crack[i], open = smooth(0, 3, G - A[2] * 6);
    if (open > 0) p.glowLine(A[0], A[1], B[0], B[1], 18, C[3], 0.62 * open * (1 - after) * (1 - after));
  }
  for (let i = 1; i < n; i++) {
    const A = M.crack[i - 1], B = M.crack[i], open = smooth(0, 2, G - A[2] * 6);
    if (open <= 0) continue;
    const w = open * (1 + 2.6 * Math.sin(Math.PI * Math.min(1, A[2] + 0.2)) * smooth(0, 6, G));
    for (let y = -w; y <= w; y += 1) p.line(A[0], A[1] + y, B[0], B[1] + y, INK, a);
    const tone = Math.round(lerp(7, 1, Math.pow(after, 0.7)));
    p.line(A[0], A[1], B[0], B[1], C[tone], a);
    if (w > 1.6 && after < 0.8) p.line(A[0], A[1] + 1, B[0], B[1] + 1, C[Math.max(1, tone - 1)], a);
  }
}

function blast(p, G, M, S, bare, wet) {
  const g = G;
  // the flash, low on the ground
  if (g < 6) {
    const k = 1 - g / 6;
    p.glow(0, -8, 96, C[3], 0.7 * k);
    p.glow(0, -4, 40, C[6], 0.85 * k * k);
  }
  // the wall of flame out of the crack: the blade's own fire, pouring straight up
  if (g < 20) {
    const T = noiseOf(), rise = Math.sin(Math.PI * Math.pow(g / 20, 0.6)), sc = Math.round((g / 20) * NW * 3);
    p.shade(X0 - 90, -118, X0 + 90, 1, (x, y, o) => {
      const ix = Math.floor(x), iy = Math.floor(y), d = (ix - X0) / 90, up = -iy;
      const n = T[(((ix + 512) & MY) << NB) | (((up * KX * 1.6 + sc + 4096) | 0) & MX)];
      const n2 = T[(((ix * 2 + 1024 + 31) & MY) << NB) | (((up * KX * 3.2 + sc * 2 + 4096) | 0) & MX)];
      const top = 104 * (1 - d * d) * rise * (0.55 + 0.45 * T[(((ix + 700) & MY) << NB) | ((sc >> 1) & MX)]), u = up / Math.max(1, top);
      if (u > 1.5) return;
      const h = 0.52 * (1 - u) + 0.44 * (n * 0.68 + n2 * 0.32) * (0.8 + 0.4 * u);
      const tone = h > 0.56 ? 5 : h > 0.4 ? 4 : h > 0.24 ? 3 : h > 0.16 ? 2 : -1;
      if (tone < 0) {
        const k = 0.7 * clamp((h + 0.02) / 0.18);
        if (k > 0.012) { o.l = wet ? WATER[6] : C[3]; o.k = k; }
        return;
      }
      o.l = wet ? WATER[5] : C[3];
      o.k = 0.2;
      return wet ? WET[tone] : C[tone];
    });
  }
  // soil flung up
  for (let i = 0; i < (bare && !wet ? 0 : 46); i++) {
    const T = 14 + 24 * rand(i, S, 15), u = g / T;
    if (u >= 1) continue;
    const a = -Math.PI / 2 + (rand(i, S, 16) - 0.5) * 2.5, sp = 26 + 96 * rand(i, S, 17), x = X0 + (rand(i, S, 18) - 0.5) * 80 + Math.cos(a) * sp * u, y = Math.sin(a) * sp * 4 * u * (1 - u) * 0.7;
    p.rect(x, y, 1 + (i % 3 === 0 ? 1 : 0), 1 + (i % 4 === 0 ? 1 : 0), wet ? (i % 2 ? WET[5] : WATER[6]) : i % 5 === 0 ? C[5] : i % 2 ? INK : DUST[2]);
  }
  // rocks up, tumbling, and back down
  for (const q of bare ? [] : M.rocks) {
    const u = g / q.T;
    if (u >= 1) continue;
    const k = u > 0.86 ? (1 - u) / 0.14 : 1, x = X0 + q.x + q.vx * u, y = -q.h * 4 * u * (1 - u);
    rock(p, k < 1 ? { ...q, pts: q.pts.map(([a, r]) => [a, r * k]) } : q, x, y, q.a + g * q.spin);
  }
  // lightning breaking out of the crack
  if (g < 8) {
    [[-2.1, 92], [-1.15, 84], [-2.75, 66]].forEach(([a, len], i) => {
      const r = rng(S * 7 + i * 13 + ((g | 0) >> 1) * 5 + 3), x = X0 + (i - 1) * 22, reach = g < 1 ? 0.6 : 1;
      const path = bolt(r, x, -1, x + Math.cos(a) * len * reach, Math.sin(a) * len * reach, { jag: 0.18, depth: 4 });
      const fade = g < 5 ? 1 : (8 - g) / 3;
      strike(p, path, 7, fade);
      for (const b of forks(r, path.slice(5), { count: 3, len: len * 0.36, jag: 0.26, spread: 0.8 })) strike(p, b, 5, fade * 0.8);
    });
  }
}

// the dust that hangs after it, in front of everything but thinning away
function dust(p, G, S, wet) {
  const g = G;
  for (let i = 0; i < 22; i++) {
    const u = g / (24 + 21 * rand(i, S, 21));
    if (u >= 1) continue;
    // low and wide: it rolls out along the floor rather than up
    const d = (i / 21 - 0.5) * 2 + (rand(i, S, 22) - 0.5) * 0.24, grow = ease.outCubic(u), a = 0.7 * Math.pow(1 - u, 1.2);
    p.disc(X0 + d * 30 + d * 122 * grow, 2 + 5 * rand(i, S, 25) - (2 + 13 * rand(i, S, 23)) * grow, 5 + (7 + 11 * rand(i, S, 24)) * grow, wet ? WATER[5 + i % 2] : DUST[i % 2], (e) => (wet ? 0.6 : 1) * a * (1 - e * e));
  }
}

export function create(o) {
  const M = marksOf(o.seed), from = PARTS[o.part]?.start ?? 0;
  return {
    update() {},
    draw(p, t) {
      const G = (from + t) * 30;
      const wet = o.look === "water";
      if (!o.look) floor(p, G, M);
      blast(p, G, M, o.seed, o.look === "bare" || wet, wet);
      if (o.look !== "bare") dust(p, G, o.seed, wet);
    },
  };
}
