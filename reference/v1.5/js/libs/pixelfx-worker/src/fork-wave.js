// Fork wave: the small crescent the sword throws off when it lands in Scarlet fork, several at once, each its own way. It is Force wave's
// blade at under half the size and with the fire taken out of it: a dark crimson body with only its leading edge burning, a few short
// licks off the trailing edge, a scatter of embers, and no lightning, rocks or dust, so that the two read apart at a glance and the big
// one stays the one to fear. It has none of Force wave's ground in it, because it can be going any way at all: the game lays the ground
// under it. The game also stands it in its direction of travel, as the `heading` option of a hosted effect: it is drawn side on, going
// right, half buried at y = 0, and the x axis gets laid along its path while up stays up.
// In three parts: `in` jumps up out of the ground, `hold` loops, `out` burns away from the back.
import { clamp, ease, lerp, rand, smooth, TAU } from "../vendor/src/core/index.js";
import { C, KX, MX, MY, NB, NW, OUTLINE, TRAILING, measured, nearest, noiseOf, spline } from "./force-wave.js";

export const LOOP = 12;
export const IN = 9;
export const OUT = 12;
export const meta = {
  name: "Fork wave",
  desc: "A small dark crimson crescent, half buried, with only its leading edge burning and a few short licks of flame behind it.",
  size: [136, 96],
  origin: [96, 76],
  duration: LOOP / 30,
  loop: true,
  fps: 30,
  options: { seed: 7 },
};
export const PARTS = { in: { seconds: IN / 30 }, hold: { loop: LOOP / 30 }, out: { seconds: OUT / 30 } };

const K = 0.46, REACH = [3, 15], ENTRY = [-2, 0];
const FW = meta.size[0], FH = meta.size[1], OX = meta.origin[0], OY = meta.origin[1];
const shrink = (pts) => pts.map(([x, y]) => [x * K, y * K]);
const OUTER = measured(spline(shrink(OUTLINE), 10)), INSIDE = measured(spline(shrink(TRAILING), 10));
const groundOf = (line) => {
  for (let i = 1; i < line.pts.length; i++) if (line.pts[i - 1][1] < 0 && line.pts[i][1] >= 0) return line.len[i] / line.total;
  return 1;
};
const GROUND_S = groundOf(OUTER), GROUND_T = groundOf(INSIDE), burning = (u) => Math.sin((Math.PI / 2) * clamp(u));

let shared = null;
function field() {
  if (shared) return shared;
  const n = FW * FH, dO = new Float32Array(n), dI = new Float32Array(n), along = new Float32Array(n), inside = new Uint8Array(n), res = {};
  const poly = [...OUTER.pts, ...INSIDE.pts.slice().reverse()], edgeX = new Float32Array(FH).fill(-1e6), edgeS = new Float32Array(FH);
  for (let y = 0; y < FH; y++) {
    const ly = y - OY + 0.5, cross = [];
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [ax, ay] = poly[i], [bx, by] = poly[j];
      if ((ay > ly) !== (by > ly)) cross.push(ax + ((ly - ay) * (bx - ax)) / (by - ay));
    }
    cross.sort((a, b) => a - b);
    for (let k = 0; k + 1 < cross.length; k += 2) {
      const x0 = Math.max(0, Math.ceil(cross[k] + OX - 0.5)), x1 = Math.min(FW - 1, Math.floor(cross[k + 1] + OX - 0.5));
      for (let x = x0; x <= x1; x++) inside[y * FW + x] = 1;
    }
    for (let x = 0; x < FW; x++) {
      const i = y * FW + x, lx = x - OX + 0.5;
      nearest(OUTER, lx, ly, res);
      dO[i] = res.d; along[i] = res.at / OUTER.total;
      nearest(INSIDE, lx, ly, res);
      dI[i] = res.d;
    }
  }
  for (let i = 1; i < INSIDE.pts.length; i++) {
    const [ax, ay] = INSIDE.pts[i - 1], [bx, by] = INSIDE.pts[i];
    for (let y = Math.ceil(Math.min(ay, by) + OY - 0.5); y <= Math.floor(Math.max(ay, by) + OY - 0.5); y++) {
      if (y < 0 || y >= FH) continue;
      const u = clamp((y - OY + 0.5 - ay) / (by - ay || 1)), x = lerp(ax, bx, u);
      if (x > edgeX[y]) { edgeX[y] = x; edgeS[y] = lerp(INSIDE.len[i - 1], INSIDE.len[i], u) / INSIDE.total / GROUND_T; }
    }
  }
  return (shared = { dO, dI, along, inside, edgeX, edgeS });
}

const REST = { size: 1, reach: 1, heat: 0, gone: 0, glow: 1, things: 1 };

function blade(p, f, v, M) {
  const S = field(), T = noiseOf(), dOs = S.dO, dIs = S.dI, along = S.along, inside = S.inside, edgeX = S.edgeX, edgeS = S.edgeS, size = v.size, gone = v.gone, heat = v.heat, glow = v.glow, reach = M.reach;
  const ph = f / LOOP, sA = Math.round(ph * NW), sB = Math.round(ph * NW * 2);
  for (let y = 0; y < FH; y++) {
    const big = T[((((y * 1.8) | 0) & MY) << NB) | (sA & MX)], fine = T[((((y * 4.6 + 41) | 0) & MY) << NB) | ((NW * 8 - sB) & MX)];
    reach[y] = lerp(REACH[0], REACH[1], Math.pow(clamp(0.5 + 0.55 * (big * 0.6 + fine * 0.4)), 1.3)) * v.reach;
  }
  p.shade(-OX, -OY, FW - OX, 1, (x, y, o) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    if (iy >= 0) return;
    const fx = (size === 1 ? ix : Math.round((ix - ENTRY[0]) / size) + ENTRY[0]) + OX, fy = (size === 1 ? iy : Math.round(iy / size)) + OY;
    if (fx < 0 || fy < 0 || fx >= FW || fy >= FH) return;
    const i = fy * FW + fx, dO = dOs[i], dI = dIs[i], s = along[i], env = burning(s / GROUND_S);
    const lx = fx - OX, rear = !inside[i] && lx < edgeX[fy];
    const n = 0.68 * T[(((fy + 512) & MY) << NB) | (((lx * KX * 3 + sA * 2 + 4096) | 0) & MX)] + 0.32 * T[(((fy * 2 + 1101) & MY) << NB) | (((lx * KX * 6 + sB * 2 + 4096) | 0) & MX)];
    if (inside[i]) {
      // it burns away from the back
      const m = dO / Math.max(1, dO + dI);
      if (m + 0.3 * n > 1.12 - gone * 1.5) return;
      // only the leading edge is alight: the body is dark, and darker the further back
      const tone = dO < 1.3 ? (heat > 0.4 ? 7 : 6) : dO < 2.6 ? 5 : dO < 4 ? 4 : m + 0.2 * n < 0.56 ? 2 : 1;
      o.l = C[4];
      o.k = (dO < 4 ? 0.14 : 0.04) * glow;
      return C[tone];
    }
    if (rear) {
      // a few short licks off the trailing edge
      const e = burning(edgeS[fy]), R = reach[fy] * (0.15 + 0.85 * e), past = edgeX[fy] - lx, u = past / Math.max(1, R);
      const h = 0.4 * (1 - u) + 0.46 * n - gone * 0.8;
      const tone = u > 1.2 ? -1 : h > 0.34 ? 3 : h > 0.2 ? 2 : -1;
      if (tone >= 0) return C[tone];
      const k = 0.3 * Math.exp(-past / 9) * e * glow;
      if (k > 0.012) { o.l = C[3]; o.k = k; }
      return;
    }
    const k = 0.34 * Math.exp(-dO / 5) * Math.sqrt(env) * glow;
    if (k > 0.012) { o.l = C[3]; o.k = k; }
  });
}

function embers(p, f, v, M) {
  const ph = f / LOOP;
  for (const q of M.embers) {
    const u = (ph + q.off) % 1;
    if (u > q.life) continue;
    const g = u / q.life;
    if (v.things * (1 - g * g) < rand(f, q.id, 31)) continue;
    p.px(q.x - u * 26, q.y - g * 9, g < 0.4 ? C[5] : C[3]);
  }
}

function marksOf(seed) {
  const list = [];
  for (let i = 0; i < 18; i++) list.push({ id: i, x: -26 * rand(i, seed, 1) + 4, y: -4 - 40 * rand(i, seed, 2), off: rand(i, seed, 3), life: 0.4 + 0.5 * rand(i, seed, 4) });
  return { embers: list, reach: new Float32Array(FH) };
}

function frame(p, F, v, M) {
  const f = ((F % LOOP) + LOOP) % LOOP;
  blade(p, f, v, M);
  embers(p, f, v, M);
}

export function create(o) {
  const M = marksOf(o.seed);
  return {
    update() {},
    draw(p, t) {
      const F = Math.round(t * 30);
      if (o.part === "in") {
        const u = F / IN;
        frame(p, F - IN + LOOP * 4, { ...REST, size: u < 0.55 ? lerp(0.3, 1.14, ease.outCubic(u / 0.55)) : lerp(1.14, 1, smooth(0.55, 1, u)), reach: clamp(u), heat: Math.max(0, 1 - u * 1.2), glow: 1 + 0.6 * (1 - u), things: clamp(u * 2 - 1) }, M);
      } else if (o.part === "out") {
        const u = F / OUT;
        frame(p, F, { ...REST, gone: u, reach: 1 - 0.6 * u, glow: 1 - u, things: Math.max(0, 1 - u * 2) }, M);
      } else frame(p, F, REST, M);
    },
  };
}
