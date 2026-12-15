// Shadow greatsword floor: the ground the sword was driven into, played under characters on the same clock as Shadow greatsword. A slab of
// steel driven this deep splits the ground along its width, so the middle of it all is one long gash, cut to the same line as the foot of the
// blade, and every other crack runs off that gash. They are still straining: a dull red light comes and goes in them with the heartbeat,
// spreading out from under the sword, and the dark seeps out of all of them, standing a little off the floor before it comes apart.
// Slabs have been forced up along it. It lies on the same 0.6 tilt as everything else on the floor.
import { clamp, lerp, rand, hex, TAU } from "../vendor/src/core/index.js";
import { LOOP, pulse, footY, STONE, auraNoise } from "./shadow-greatsword.js";

export const meta = {
  name: "Shadow greatsword floor",
  desc: "The ground under Shadow greatsword: a long split along the blade's foot, cracks running off it with a dull red light beating in them, slabs forced up, and dark seeping out of every crack.",
  size: [264, 142],
  origin: [132, 72],
  duration: LOOP,
  loop: true,
  fps: 15,
  options: {},
};

const FW = meta.size[0], FH = meta.size[1], FX = meta.origin[0], FY = meta.origin[1];
const INK = hex("#040306"), TILT = 0.56, REACH = 60;
const VEIL = ["#1a1520", "#15111b", "#100d15", "#0b090f", "#070609"].map(hex), STEPS = [0.2, 0.34, 0.5, 0.66, 0.82];
const LIGHT = ["#0e0406", "#1c0709", "#34090c", "#5e1412", "#8e2a1a", "#c04a24"].map(hex);

// the gash: how far it opens above and below the line at each column, broken into straight runs like a crack and closing at both ends
const lip = (x, seed) => {
  const c = (x + 200) / 6, i = Math.floor(c);
  return lerp(rand(i, seed), rand(i + 1, seed), c - i);
};
function gashAt(x) {
  const k = clamp(1 - Math.abs(x) / REACH);
  return [k ** 0.7 * (1.6 + 2 * lip(x, 471)), k ** 0.8 * (3.4 + 2.6 * lip(x, 472))];
}
// true to the blade under it, then wandering off the line as a crack does
const gashMid = (x) => footY(x) + (lip(x * 0.55, 473) - 0.5) * 9 * clamp((Math.abs(x) - 15) / 26);

let NET = null;
function net() {
  if (NET) return NET;
  const seen = new Set(), cracks = [], stamp = new Float32Array(FW * FH);
  const put = (x, y, d, wide) => {
    const key = x + "," + y;
    if (seen.has(key) || x < -FX + 3 || y < -FY + 3 || x >= FW - FX - 3 || y >= FH - FY - 3) return;
    seen.add(key);
    cracks.push(x + 0.5, y + 0.5, d, wide);
  };
  // from each crack the dark rises as a thin wall, taller the nearer the blade
  const seep = (x, y, near) => {
    const H = lerp(7, 36, near ** 1.2), W = lerp(0.56, 1.2, near);
    for (let h = 0; h < H; h++)
      for (let dx = -3; dx <= 3; dx++) {
        const i = x + dx + FX, j = y - h + FY;
        if (i < 2 || j < 2 || i >= FW - 2 || j >= FH - 2) continue;
        stamp[j * FW + i] = Math.max(stamp[j * FW + i], W * (1 - h / H) * (1 - Math.abs(dx) / 4));
      }
  };
  // a crack keeps its bearing and zig-zags about it, in short straight runs; a few short splits leave it
  const walk = (x, y, a0, n, wide, d, id, depth) => {
    for (let k = 0; k < n; k++) {
      const l = 4 + rand(id, k, 463) * 7, a = a0 + (k % 2 ? 1 : -1) * (0.22 + rand(id, k, 464) * 0.6);
      const nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l;
      for (let e = 0; e < l; e += 0.4) {
        const gx = lerp(x, nx, e / l), gy = lerp(y, ny, e / l);
        put(Math.floor(gx), Math.floor(gy * TILT + footY(0)), d + e, k < 3 ? wide : 0);
      }
      x = nx;
      y = ny;
      d += l;
      if (!depth && k > 0 && rand(id, k, 465) > 0.66) walk(x, y, a0 + (rand(id, k, 466) < 0.5 ? -1 : 1) * (0.55 + rand(id, k, 467) * 0.5), 2 + Math.floor(rand(id, k, 468) * 3), 0, d, id * 7 + k + 1, 1);
    }
  };
  // bearings fanned out round the blade, leaving the line of the gash itself clear
  [-2.75, -2.25, -1.8, -1.25, -0.8, -0.38, 0.36, 0.82, 1.3, 1.85, 2.35, 2.8].forEach((a, i) => {
    const r = 10 + rand(i, 461) * 16;
    walk(Math.cos(a) * r * 1.5, Math.sin(a) * r * 0.5, a, 6 + Math.floor(rand(i, 469) * 5), i % 2 ? 1 : 0, r, i + 1, 0);
  });
  const gash = [], lipLow = [], lipHigh = [], core = [];
  for (let x = -REACH; x <= REACH; x++) {
    const [up, down] = gashAt(x + 0.5), mid = gashMid(x + 0.5), y0 = Math.round(mid - up), y1 = Math.round(mid + down);
    if (y1 <= y0) continue;
    for (let y = y0; y <= y1; y++) gash.push(x + 0.5, y + 0.5);
    lipHigh.push(x + 0.5, y0 - 0.5);
    lipLow.push(x + 0.5, y1 + 1.5);
    core.push(x + 0.5, Math.round(mid + down * 0.45) + 0.5, Math.abs(x) * 0.8);
    seep(x, y0, clamp(1.1 - Math.abs(x) / 70));
  }
  for (let i = 0; i < cracks.length; i += 4) seep(Math.floor(cracks[i]), Math.floor(cracks[i + 1]), clamp(1 - cracks[i + 2] / 72));
  const dark = [];
  for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) if (stamp[j * FW + i] > 0.05) dark.push(i - FX + 0.5, j - FY + 0.5, stamp[j * FW + i]);
  return (NET = { cracks, gash, lipLow, lipHigh, core, dark });
}

// slabs of the floor forced up along the gash, each a lit top and a dark broken face
const SLABS = [
  [-44, 14, [[-8, 2], [-5, -3], [3, -5], [8, -2], [6, 3], [-3, 4]]],
  [-30, 26, [[-4, 1], [-2, -2], [3, -2], [5, 1], [2, 3], [-3, 3]]],
  [43, 15, [[-8, 2], [-5, -3], [2, -4], [8, -2], [9, 2], [3, 4], [-4, 4]]],
  [27, 28, [[-4, 1], [-2, -2], [2, -3], [5, 0], [2, 2], [-2, 3]]],
  [-66, -9, [[-5, 1], [-3, -2], [3, -3], [6, 0], [3, 2], [-3, 3]]],
  [62, -11, [[-5, 2], [-2, -2], [3, -2], [5, 1], [1, 3]]],
];
function slab(p, x, y, pts) {
  const low = pts.map(([a, b]) => [x + a + 0.5, y + b + 3]);
  p.poly(low.map(([a, b]) => [a + 1, b + 1]), INK, 0.8);
  p.poly(low, STONE[0]);
  p.poly(pts.map(([a, b]) => [x + a, y + b + 1.5]), STONE[1]);
  p.poly(pts.map(([a, b]) => [x + a, y + b]), (lx, ly) => (lx - x + (ly - y) * 1.6 < -1.5 ? STONE[3] : STONE[2]));
}

export function create() {
  return {
    update() {},
    draw(p, t) {
      const N = net(), ph = t / LOOP, beat = pulse(t - 0.2) * 0.08;
      for (let i = 0; i < N.cracks.length; i += 4) {
        const x = N.cracks[i], y = N.cracks[i + 1], d = N.cracks[i + 2], near = clamp(1 - d / 92), b = pulse(t - d / 120) * near, c = LIGHT[Math.min(4, Math.round(near * 1.1 + b * 3.2))];
        p.px(x, y + 1, INK);
        p.px(x, y, c);
        if (N.cracks[i + 3]) p.px(x + 1, y, c);
      }
      for (let i = 0; i < N.lipHigh.length; i += 2) p.px(N.lipHigh[i], N.lipHigh[i + 1], STONE[0]);
      for (let i = 0; i < N.gash.length; i += 2) p.px(N.gash[i], N.gash[i + 1], INK);
      for (let i = 0; i < N.lipLow.length; i += 2) p.px(N.lipLow[i], N.lipLow[i + 1], STONE[2]);
      for (let i = 0; i < N.core.length; i += 3) {
        const b = pulse(t - N.core[i + 2] / 120);
        p.px(N.core[i], N.core[i + 1], LIGHT[Math.min(5, 1 + Math.round(b * 4.2))]);
        if (b > 0.3) p.light(N.core[i], N.core[i + 1] - 1, LIGHT[5], 0.22 * b);
      }
      for (const [x, y, pts] of SLABS) slab(p, x, y, pts);
      // the dark, last, so it drifts over the stones as well as out of the cracks
      for (let i = 0; i < N.dark.length; i += 3) {
        const x = N.dark[i], y = N.dark[i + 1], s = N.dark[i + 2], d = s * 1.05 + auraNoise(x, y, ph, 41) * 1.7 * Math.min(1, s * 2.4) - 0.3 + beat;
        if (d < STEPS[0]) continue;
        let k = 0;
        while (k < STEPS.length - 1 && d >= STEPS[k + 1]) k++;
        p.blend(x, y, VEIL[k], STEPS[k] + 0.06);
      }
      p.glow(0, 3, 40, LIGHT[4], 0.03 + pulse(t) * 0.1);
    },
  };
}
