// Force wave spray: a red-hot blade tearing through water at speed, what force-wave-ground is on land. Wave crash (pixelfx 0.3.0,
// src/fx/water/wave-crash.js, MIT) gave it its billows of foam, its beads with their tails and its white-lipped water, but a wave rolls
// in slowly and this is thrown: water climbing the blade's leading edge as it cuts, jets flung up and back off its heel that stretch,
// tear into beads at the tip and leave the surface, a skirt of foam boiling round the cut, a storm of beads, and steam where the hot
// blade meets the water. Only what is in the air or right at the blade is here: what lies on the water is force-wave-wake.js, which
// stays where it is left, so that none of this drags out over the bank. Its colours are the game's own water tiles.
// It stands on the blade's origin and clock and flies with it on a bullet of its own, over the blade, fading in over water.
import { clamp, hex, rand, smooth, TAU, WHITE } from "../vendor/src/core/index.js";
import { bead, billow } from "../vendor/src/fx/water/_lib.js";
import { C as BLADE, ENTRY, FALL, IN, KX, LOOP, MX, MY, NB, NW, OUT, OUTLINE, PARTS as PARTS_BLADE, REST, inState, noiseOf, outState } from "./force-wave.js";

export const meta = {
  name: "Force wave spray",
  desc: "A red-hot blade tearing through water: water climbing its leading edge, jets flung up and back, a storm of beads, boiling foam, and steam.",
  size: [340, 232],
  origin: [240, 172],
  duration: LOOP / 30,
  loop: true,
  fps: 30,
  options: { seed: 7 },
};
export const PARTS = PARTS_BLADE;

// the game's water, as Meteor splash samples it off the tiles
export const WATER = ["#2f4437", "#405537", "#5e7d63", "#7b9c88", "#9dc2b2", "#b8dbcc", "#d4f6eb", "#ffffff"].map(hex);
const C = WATER, G = 0.3, X0 = -96, X1 = 44;

function marksOf(seed) {
  const beads = [], foam = [], steam = [], jets = [];
  for (let i = 0; i < 96; i++) {
    const r = (k) => rand(i, seed, k), ahead = i % 7 === 0;
    beads.push(ahead
      ? { x: ENTRY[0] + 4 + 16 * r(1), vx: 0.6 + 2.6 * r(2), vy: 2.2 + 3.8 * r(3), s: r(4) < 0.3 ? 2 : 1, off: r(5) }
      : { x: ENTRY[0] - 34 * r(1), vx: -FALL * (0.6 + 0.8 * r(2)), vy: 2.6 + 5.4 * Math.sqrt(r(3)), s: r(4) < 0.22 ? 3 : r(4) < 0.6 ? 2 : 1, off: r(5) });
  }
  // the jets: off the blade's heel, each with its own turn in the loop
  for (let i = 0; i < 12; i++) {
    const r = (k) => rand(i, seed, k + 60), ahead = i % 4 === 3;
    jets.push(ahead
      ? { x: ENTRY[0] + 8 + 10 * r(1), a: 0.95 + 0.5 * r(2), L: 22 + 20 * r(3), w: 2.6 + 1.6 * r(4), off: i / 12, droop: 0.008 }
      : { x: ENTRY[0] + 2 - 40 * r(1), a: 1.72 + 0.62 * r(2), L: 54 + 66 * r(3) + 20 * r(6), w: 4 + 4 * r(4), off: i / 12 + 0.04 * r(5), droop: 0.0016 + 0.0026 * r(7) });
  }
  for (let i = 0; i < 20; i++) {
    const r = (k) => rand(i, seed, k + 20);
    foam.push({ x: 24 - 62 * r(1), y: -1 - 10 * r(2), r: 2.2 + 3.8 * r(3), off: r(4), drift: FALL * (0.3 + 0.3 * r(5)) });
  }
  for (let i = 0; i < 12; i++) {
    const r = (k) => rand(i, seed, k + 40);
    steam.push({ x: 8 - 46 * r(1), off: i / 12, rise: 0.9 + 1.2 * r(2), r: 5 + 7 * r(3), life: 14 + 10 * r(4) });
  }
  return { beads, foam, steam, jets, seed, H: new Float32Array(X1 - X0 + 1) };
}

// the water churned white round the cut: seen from above it spreads on the surface, this side of the blade and that, and it is shoved up
// into a low lip ahead of the blade
function skirt(p, f, v, M) {
  const T = noiseOf(), ph = f / LOOP, sA = Math.round(ph * NW), sB = Math.round(ph * NW * 2), k = v.things;
  p.shade(X0, -22, X1, 18, (x, y, o) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const dx = (x + 16) / (x < -16 ? 40 : 44), dy = y < 3 ? (3 - y) / 13 : (y - 3) / 10, d = dx * dx + dy * dy;
    const bow = Math.exp(-(((x - 18) / 8) ** 2)) * 13, lift = -y - 2;
    if (d > 1.1 && !(lift > 0 && lift < bow)) return;
    const n = T[(((iy * 3 + 512) & MY) << NB) | (((ix * KX * 2.4 + sB + 4096) | 0) & MX)];
    const m = T[(((iy * 7 + 1033) & MY) << NB) | (((ix * KX * 5 + sA * 3 + 4096) | 0) & MX)];
    const h = (1 - d) * 0.8 + (lift > 0 && lift < bow ? 0.5 * (1 - lift / bow) : 0) + 0.5 * n + 0.22 * m - (1 - k) * 2 - 0.14;
    if (h < 0.02) return;
    if (h < 0.1) { o.l = C[6]; o.k = h * 4; return; }
    return h < 0.3 ? WHITE : h < 0.5 ? C[6] : h < 0.72 ? C[5] : C[4];
  });
}

// the jets: a sheet of water flung up and back, stretching as it goes, tearing at the tip, then let go at the root
function jets(p, f, v, M) {
  for (const q of M.jets) {
    const u = (f / LOOP * 2 + q.off) % 1, grow = 1 - Math.pow(1 - clamp(u / 0.62), 2.4), from = smooth(0.46, 1, u) * 0.92;
    if (grow - from < 0.04 || v.things <= 0) continue;
    const L = q.L * v.things, ca = Math.cos(q.a), sa = Math.sin(q.a), back = u * LOOP * 0.5 * FALL * 0.8;
    const at = (t) => { const d = t * L; return [q.x + ca * d - back, 1 - sa * d + q.droop * d * d]; };
    const n = Math.ceil((grow - from) * L / 1.6);
    // the body, dark edge first, then its lit side and its head
    for (const [c, wide, dx, dy] of [[C[3], 1, 0, 0.5], [C[5], 0.74, -0.2, -0.1], [C[6], 0.44, -0.5, -0.5], [WHITE, 0.18, -0.7, -0.7]]) {
      for (let i = 0; i <= n; i++) {
        const t = from + (grow - from) * (i / n), [x, y] = at(t), s = (t - from) / (grow - from);
        // thick low down, drawn out to a thread at the tip, with lumps in it
        const w = q.w * wide * Math.pow(1 - s, 0.72) * (1 - 0.65 * from) * (0.82 + 0.3 * Math.sin(t * 19 + q.off * 40 + u * 6));
        if (w >= 0.5) p.circle(x + dx, y + dy, w, c);
        else if (wide > 0.5) p.px(x, y, c);
      }
    }
    // the tip tears off into beads
    const [hx, hy] = at(grow);
    for (let i = 0; i < 4; i++) {
      const d = 3 + 9 * rand(i, q.off * 1e3 | 0, 71) * (0.4 + u);
      p.rect(hx + ca * d + (i - 1.5) * 1.4, hy - sa * d + (i % 2) * 2, i % 3 ? 1 : 2, i % 3 ? 1 : 2, i % 2 ? WHITE : C[6]);
    }
  }
}

// the leading edge at a height above the water
function edgeAt(h) {
  for (let i = OUTLINE.length - 1; i > 0; i--) {
    const [ax, ay] = OUTLINE[i - 1], [bx, by] = OUTLINE[i];
    if (-ay >= h && -by <= h) return bx + ((ax - bx) * (h + by)) / (by - ay || 1);
  }
  return OUTLINE[0][0];
}
const CLIMB = [{ top: 40, w: 9, off: 0, turns: 1 }, { top: 26, w: 12, off: 0.37, turns: 2 }, { top: 15, w: 15, off: 0.7, turns: 3 }];
// the water it cuts through climbs its leading edge, shoved up in sheets, white at the lip, and falls away off the top
function climb(p, f, v, M) {
  if (v.things <= 0) return;
  const ph = f / LOOP;
  for (const q of CLIMB) {
    const pulse = 0.62 + 0.38 * Math.sin((ph * q.turns + q.off) * TAU), top = q.top * pulse * v.things;
    for (let h = 0; h < top; h++) {
      const u = h / top, x = edgeAt(h), wob = 1.6 * Math.sin(h * 0.42 + ph * TAU * 3 + q.off * 9), w = q.w * Math.pow(1 - u, 0.8) * (0.8 + 0.25 * Math.sin(h * 0.9 + q.off * 20));
      // it stands out in front of the blade, its lit face forward
      p.rect(x - 1, -h, w + 1 + wob, 1, C[4]);
      p.rect(x + 1, -h, Math.max(1, w * 0.7 + wob), 1, C[6]);
      p.rect(x + w * 0.45 + wob, -h, Math.max(1, w * 0.55), 1, WHITE);
    }
    // it falls away off the top in lumps
    const hx = edgeAt(top);
    for (let i = 0; i < 3; i++) {
      const g = (ph * (q.turns + 1) + i / 3 + q.off) % 1, x = hx + 4 + 14 * g + i * 3, y = -top - 6 * Math.sin(g * Math.PI) * (1 + i) + 16 * g * g;
      p.rect(x, y, i ? 1 : 2, i ? 1 : 2, i % 2 ? C[6] : WHITE);
    }
  }
}

// where the hot blade meets the water it boils, and steam stands up off it and is left behind
function vapour(p, f, v, M) {
  for (const q of M.steam) {
    const age = ((f / LOOP + q.off) % 1) * q.life;
    const g = age / q.life, r = q.r * (0.5 + g * 1.2), a = 0.62 * Math.min(1, g * 6) * Math.pow(1 - g, 1.3) * v.things;
    const x = q.x - age * FALL * 0.62, y = -5 - age * q.rise;
    p.disc(x, y, r, g < 0.35 ? C[6] : C[5], (d) => a * (1 - d * d));
    p.disc(x - r * 0.2, y - r * 0.3, r * 0.5, WHITE, (d) => a * 0.6 * (1 - d) * (1 - d));
  }
}

// a bead lives longer than the loop, so several of its turns can be in the air at once, and they all join up
function droplets(p, f, v, M) {
  for (const q of M.beads) {
    const start = q.off * LOOP;
    for (let turn = 0; turn < 3; turn++) {
      const t = ((f - start + LOOP * 4) % LOOP) + turn * LOOP, y = -(q.vy * t - (G * t * t) / 2);
      if (t > 0 && y >= 0) {
        // it plinks down
        if (t - (2 * q.vy) / G < 1.2 && v.things > 0.3) p.px(q.x + q.vx * t, 1, WHITE);
        break;
      }
      const a = v.things * (t < 2 ? t / 2 : 1);
      if (a < 0.1) continue;
      bead(p, q.x + q.vx * t, y, q.vx * 30, (G * t - q.vy) * 30, q.s, C, a);
    }
  }
}

function foamUp(p, f, v, M) {
  for (const q of M.foam) {
    const u = (f / LOOP * 2 + q.off) % 1, r = q.r * (0.5 + u) * (1 - smooth(0.72, 1, u)) * v.things;
    if (r > 0.6) billow(p, q.x - u * LOOP * 0.5 * q.drift, q.y - u * 5, r, C);
  }
  // the blade's light on what it throws
  const k = v.glow * v.things;
  p.glow(ENTRY[0] - 6, -10, 58, BLADE[3], 0.3 * k);
  p.glowLine(ENTRY[0] - 34, -2, ENTRY[0] + 12, -2, 12, BLADE[4], 0.36 * k);
}

export function sprayFrame(p, F, v, M) {
  const f = ((F % LOOP) + LOOP) % LOOP;
  jets(p, f, v, M);
  skirt(p, f, v, M);
  climb(p, f, v, M);
  foamUp(p, f, v, M);
  vapour(p, f, v, M);
  droplets(p, f, v, M);
}

export function create(o) {
  const M = marksOf(o.seed);
  return {
    update() {},
    draw(p, t) {
      const F = Math.round(t * 30);
      if (o.part === "in") sprayFrame(p, F - IN + LOOP * 4, { ...inState(F), things: clamp(F / 8) }, M);
      else if (o.part === "out") sprayFrame(p, F, outState(Math.min(F, OUT)), M);
      else sprayFrame(p, F, REST, M);
    },
  };
}
