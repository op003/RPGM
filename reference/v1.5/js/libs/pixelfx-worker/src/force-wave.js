// Force wave: a crescent of red fire cutting along through the ground, side on. Its lower half is under the ground and only the
// upper half stands above it, so the origin is on the ground line, y = 0, and nothing of the blade is drawn below that. Where it
// goes in there is a hot slit, the floor lit by it and the soil thrown up. It has no line work: one field of heat colours the whole of it, hottest on the leading edge, cooling back through the red of the body to dark
// tips, so the flames are the blade itself burning and not something stuck on behind it. Fire inside runs round the arc from the
// crown out to the tips, and behind it streams back off the trailing edge. How fast it burns is what says how fast it goes: there
// are no speed lines, only BURN, how many times the flames pour past in one loop, and REACH, how far they are drawn out.
// A game carries it, so it stays at the origin, facing right. Lightning, specks, rocks and dust are thrown off it as it goes.
// It is the sword's own stroke carrying on. The boss's swing (Mistilteinn_forceWave, frame 5) ends in a slash that is the upper half
// of this crescent, in the same place and at the same size at a scale of 2.2. The game plays it a tenth smaller than that, about the
// point where the sword's tip meets the ground, so it lies along the same curve just inside the slash. `in` starts there on the frame
// the slash appears and surges up as the blow lands, never shrinking away from it, and burns down to red as it picks up speed. `hold`
// loops. `out` burns away while the game carries it on. What happens to the ground stays where it happens: see force-wave-burst.js.
// What the blade tears up as it goes is force-wave-ground.js, on a bullet of its own, because over water or lava there is none.
import { clamp, lerp, smooth, ease, rand, rng, hex, bolt, forks, tileFbm, TAU } from "../vendor/src/core/index.js";

// SURGE: frames of `in` the blow takes to swell it to its height; LUNGE: how long the game should hold it still
export const LOOP = 18;
export const IN = 14;
export const OUT = 18;
export const SURGE = 5;
export const LUNGE = 2;
export const meta = {
  name: "Force wave",
  desc: "A side-on crescent of red fire tears along the ground, burning hottest on its leading edge, flames pouring back off it, lightning forking round it, rocks and specks thrown up behind.",
  size: [320, 232],
  origin: [205, 172],
  duration: LOOP / 30,
  loop: true,
  fps: 30,
  options: { seed: 7 },
};
export const PARTS = { in: { seconds: IN / 30 }, hold: { loop: LOOP / 30 }, out: { seconds: OUT / 30 } };

export const C = ["#2a0306", "#5a070c", "#a40b12", "#d81f2a", "#ff4043", "#ff7d6a", "#ffc4ae", "#fff1e6"].map(hex);
const INK = C[0], ROCK = ["#2e2024", "#54403f", "#7c6058"].map(hex), DUST = ["#6a5a54", "#4a2c2a"].map(hex);

// the two edges of the sword's slash, row by row off Mistilteinn_forceWave frame 5 and divided by the scale of 2.2, so that the blade
// lies along the stroke that makes it: the leading edge is a circle round (-47, -40), widest well above the ground and coming back in
// as it goes down into it, and the blade thickens all the way down. Past y = 0 they only close the shape for the distances
export const OUTLINE = [[-68, -110], [-57, -109.5], [-35, -107], [-20, -101], [-6.4, -93], [4.5, -82], [12.3, -71], [16.8, -60], [19.5, -49.5], [20, -38.6], [18.6, -27.7], [16.4, -19.5], [13.6, -11.4], [6.8, 0], [-6.8, 13.6], [-18, 20]];
export const TRAILING = [[-68, -110], [-42, -107.5], [-33.6, -104], [-23.2, -98.6], [-13.2, -90.5], [-4.5, -79.5], [0.9, -66], [3.2, -52], [2.7, -44], [0, -33], [-2.7, -25], [-8.2, -16.8], [-16, -8], [-27, 0], [-24, 14], [-18, 20]];
// where it goes into the ground
export const ENTRY = [-4, 0];
// how fast it burns: whole tiles of noise poured past in one loop (each tile BURN_PX long), and how far back the flames reach
const BURN = 1, BURN_PX = 190, REACH = [12, 66];
// how far the world falls behind the blade in one frame of the effect, at the game's 9 px a frame and a scale of 1.98
export const FALL = 4.5;

const FW = meta.size[0], FH = meta.size[1], OX = meta.origin[0], OY = meta.origin[1];

export function spline(pts, n) {
  const P = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))], out = [];
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n; k++) {
    const t = k / n, t2 = t * t, t3 = t2 * t, [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    const at = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
    out.push([at(0), at(1)]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}
// the nearest point of a polyline: its distance and how far along it (px)
export function nearest(line, x, y, res) {
  const n = line.pts.length - 1, step = 6;
  let best = Infinity, at = 0;
  for (let i = 0; i <= n; i += step) {
    const dx = line.pts[i][0] - x, dy = line.pts[i][1] - y, d = dx * dx + dy * dy;
    if (d < best) { best = d; at = i; }
  }
  best = Infinity;
  let along = 0;
  for (let i = Math.max(0, at - step), e = Math.min(n, at + step); i < e; i++) {
    const a = line.pts[i], b = line.pts[i + 1], ex = b[0] - a[0], ey = b[1] - a[1], l2 = ex * ex + ey * ey || 1e-6;
    const u = clamp(((x - a[0]) * ex + (y - a[1]) * ey) / l2), px = a[0] + ex * u - x, py = a[1] + ey * u - y, d = px * px + py * py;
    if (d < best) { best = d; along = line.len[i] + u * Math.sqrt(l2); }
  }
  res.d = Math.sqrt(best); res.at = along;
}
export const measured = (pts) => {
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, len, total: len[len.length - 1] };
};

// the two edges as lines, and for every pixel how far it is from each, where along the blade it is and whether it is inside
const OUTER = measured(spline(OUTLINE, 12));
const INSIDE = measured(spline(TRAILING, 12));
// how far along each edge the ground comes
const groundOf = (line) => {
  for (let i = 1; i < line.pts.length; i++) if (line.pts[i - 1][1] < 0 && line.pts[i][1] >= 0) return line.len[i] / line.total;
  return 1;
};
export const GROUND_S = groundOf(OUTER);
const GROUND_T = groundOf(INSIDE);
// how strongly it burns along its length: nothing at the tip, most at the ground
const burning = (u) => Math.sin((Math.PI / 2) * clamp(u));
let shared = null;
function field() {
  if (shared) return shared;
  const n = FW * FH, dO = new Float32Array(n), dI = new Float32Array(n), along = new Float32Array(n), inside = new Uint8Array(n), res = {};
  const poly = [...OUTER.pts, ...INSIDE.pts.slice().reverse()];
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
  // the wind blows straight back, so flames are measured along the row from the trailing edge
  const edgeX = new Float32Array(FH).fill(-1e6), edgeS = new Float32Array(FH);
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

// one tile of stretched noise, looked up rather than worked out: every pixel of every frame reads it three times
export const NB = 8;
export const NW = 1 << NB;
export const MX = NW - 1;
export const MY = 127;
export const KX = NW / BURN_PX;
const NH = MY + 1;
let noiseTable = null;
export function noiseOf() {
  if (noiseTable) return noiseTable;
  noiseTable = new Float32Array(NW * NH);
  for (let y = 0; y < NH; y++) for (let x = 0; x < NW; x++) noiseTable[(y << NB) | x] = clamp(tileFbm((x / NW) * 5, (y / NH) * 12, 5, 12, 31, 3) * 1.7, -1, 1);
  return noiseTable;
}

export const REST = { size: 1, slit: 1, reach: 1, heat: 0, gone: 0, glow: 1, cool: 0, things: 1 };
const toneOf = (h) => (h > 1.12 ? 7 : h > 0.93 ? 6 : h > 0.73 ? 5 : h > 0.47 ? 4 : h > 0.31 ? 3 : h > 0.2 ? 2 : h > 0.11 ? 1 : -1);

export function marksOf(seed) {
  const rocks = [];
  for (let i = 0; i < 8; i++) {
    const q = rng(seed * 31 + i * 7 + 3), big = i < 2, size = big ? 4.2 + q.next() * 1.4 : 1.6 + q.next() * 1.8, n = big ? 6 : 5 + Math.floor(q.next() * 3), pts = [];
    for (let k = 0; k < n; k++) pts.push([(k + (q.next() - 0.5) * 0.5) * TAU / n, size * (0.68 + q.next() * 0.42)]);
    rocks.push({ big, size, pts, x: 6 + q.next() * 40, h: 10 + q.next() * 40, off: q.next(), turns: (q.next() < 0.5 ? -1 : 1) * (big ? 1 : 2) });
  }
  const specks = [];
  for (let i = 0; i < 90; i++) specks.push({ s: GROUND_S * Math.pow(rand(i, seed, 1), 0.7), out: 2 + 44 * Math.pow(rand(i, seed, 2), 1.8), off: rand(i, seed, 3), life: 0.3 + 0.6 * rand(i, seed, 4), hot: rand(i, seed, 5) < 0.14 });
  return { rocks, specks, seed, reach: new Float32Array(FH) };
}

function blade(p, f, v, M) {
  const S = field(), T = noiseOf(), dOs = S.dO, dIs = S.dI, alongs = S.along, insides = S.inside, edgeX = S.edgeX, edgeS = S.edgeS, reach = M.reach;
  const ph = f / LOOP, glow = v.glow, cool = v.cool, gone = v.gone, heat = v.heat;
  // the flames pour back past the blade, in whole tiles a loop so that they join up; round the arc they run from the crown out
  const sA = Math.round(ph * NW * BURN), sB = Math.round(ph * NW * (BURN + 1)), sC = Math.round(ph * NW * 2), sD = Math.round(ph * NW);
  // two scales of noise, or the flames line up evenly like the teeth of a comb
  for (let y = 0; y < FH; y++) {
    const big = T[((((y * 0.8) | 0) & MY) << NB) | (sD & MX)], fine = T[((((y * 2.3 + 41) | 0) & MY) << NB) | ((NW * 8 - sC - sD) & MX)];
    reach[y] = lerp(REACH[0], REACH[1], Math.pow(clamp(0.5 + 0.55 * (big * 0.62 + fine * 0.38)), 1.3)) * v.reach;
  }
  const shakeX = (rand(f, M.seed, 21) * 3 | 0) - 1;
  const size = v.size;
  p.shade(-200, -134, 84, 4, (x, y, o) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    // it swells from where it goes into the ground
    const fx = (size === 1 ? ix : Math.round((ix - ENTRY[0]) / size) + ENTRY[0]) + OX - shakeX, fy = (size === 1 ? iy : Math.round(iy / size)) + OY;
    if (fx < 0 || fy < 0 || fx >= FW || fy >= FH) return;
    // the ground stops it, along a broken edge of soil
    if (iy >= Math.round(1.6 * T[(9 << NB) | ((ix * 2 + sC + 4096) & MX)])) return;
    const i = fy * FW + fx, dI = dIs[i], s = alongs[i], env = burning(s / GROUND_S);
    // the heat makes the leading edge shiver, a little
    const shiver = 1.3 * Math.sin(s * 37 + ph * TAU * 4) + 0.9 * Math.sin(s * 83 - ph * TAU * 5);
    const dO = insides[i] ? dOs[i] + shiver * env : shiver * env - dOs[i], inside = dO > 0;
    const lx = fx - OX, rear = !inside && lx < edgeX[fy], lead = !inside && !rear;
    if (rear && edgeX[fy] - lx > reach[fy] * 1.5 + 30) return;
    // the wind fans the flames out as it carries them back
    const fan = iy * 1.7 * (1 + Math.min(0, ix) * 0.0034) | 0;
    const nA = T[(((fan + 512) & MY) << NB) | (((ix * KX + sA + 4096) | 0) & MX)];
    const nB = T[(((fan * 2 + 1024 + 77) & MY) << NB) | (((ix * KX * 2 + sB + 4096) | 0) & MX)];
    const n = nA * 0.68 + nB * 0.32;
    const hz = 0.6 + 0.4 * nA;
    if (inside) {
      const m = dO / Math.max(1, dO + dI);
      // the leading edge burns hottest and the fire's own shapes run through the body and on out of it
      let h = 0.64 + 0.46 * Math.exp(-dO / 5) - 0.24 * m * m + 0.17 * n + heat;
      h -= gone * 1.72 * (1 - 0.45 * dO / (dO + dI + 1));
      let tone = toneOf(h);
      if (tone < 0) return;
      // a few licks of brighter fire running out along the arc
      const a = Math.abs(GROUND_S - s) * 420 - sC, st = T[((((dO * 2.4 + 300) | 0) & MY) << NB) | (((a + 8192) | 0) & MX)];
      if (st > 0.36 && tone >= 3 && tone < 6) tone++;
      else if (st < -0.42 && tone > 3 && tone < 6) tone--;
      // a bright lip along the trailing edge, so that the curve of the crescent reads through its flames
      if (dI < 1.8 && gone < 0.4 && nA > -0.45) tone = Math.max(tone, 5);
      // only a thin dark edge, and only where the fire is still whole
      if (dO < 1 && gone < 0.3) tone = 2;
      if (cool > 0) tone = Math.max(1, Math.round(tone - 4.5 * cool));
      o.l = C[4];
      o.k = 0.15 * glow;
      return C[tone];
    }
    if (lead) {
      const k = 0.58 * Math.exp(dO / 10) * Math.sqrt(env) * hz * glow;
      if (k > 0.012) { o.l = C[4]; o.k = k; }
      return;
    }
    if (!rear) return;
    // behind it: the same fire, carried straight back and drawn out by how fast it burns. Its noise grows with distance, so that
    // the flames part into licks; past the solid fire they thin to a breath of light
    const e = burning(edgeS[fy]), R = reach[Math.max(0, Math.min(FH - 1, iy + OY))] * (0.1 + 0.9 * Math.pow(e, 0.75));
    const past = edgeX[fy] - lx + 3 * Math.sin(edgeS[fy] * 21 - ph * TAU * 3) * e, u = past / Math.max(1, R);
    const h = 0.34 * (1 - u) + 0.5 * n * (0.8 + 0.4 * u) - gone * 0.9 + heat * 0.6;
    // separate licks from the very edge, with gaps of nothing between them, a shade darker than the blade so that it stands clear
    let tone = u > 1.3 ? -1 : h > 0.44 ? 4 : h > 0.26 ? 3 : h > 0.17 ? 2 : -1;
    let k = 0.42 * Math.exp(-past / 26) * Math.sqrt(e) * hz * glow;
    if (tone < 0) k = Math.max(k, 0.7 * clamp((h + 0.02) / 0.18) * Math.sqrt(e) * glow);
    if (k > 0.012) { o.l = C[3]; o.k = Math.min(0.8, k); }
    if (tone >= 0) return C[cool > 0 ? Math.max(1, Math.round(tone - 4 * cool)) : tone];
  });
}

function at(line, s) {
  const want = s * line.total, n = line.pts.length - 1;
  let a = 0, b = n;
  while (b - a > 1) { const m = (a + b) >> 1; if (line.len[m] < want) a = m; else b = m; }
  return line.pts[b];
}
const rimAt = (s) => at(OUTER, s);

function specks(p, f, v, M) {
  const ph = f / LOOP;
  for (const q of M.specks) {
    const u = (ph + q.off) % 1;
    if (u > q.life) continue;
    const g = u / q.life, [x, y] = rimAt(q.s), out = q.out * (0.6 + g * 0.7);
    const px = x + out * 0.8 - u * LOOP * FALL * 0.8, py = y + y * 0.006 * out - 2 * Math.sin(g * 7 + q.off * 40);
    if (v.things * (1 - g * g) < rand(f, q.off * 1e4 | 0, 31)) continue;
    p.px(px, py, q.hot ? C[6] : g > 0.5 ? C[3] : C[4]);
    if (q.hot) p.light(px, py, C[4], 0.5);
  }
}

export function rock(p, q, x, y, ang) {
  const pts = q.pts.map(([a, r]) => [x + Math.cos(a + ang) * r, y + Math.sin(a + ang) * r]), n = pts.length;
  // a pale chip of stone, lit red from the blade on its leading side, inked round the rest
  p.poly(pts, ROCK[q.big ? 1 : 0]);
  if (q.big) {
    p.poly([pts[0], pts[1], pts[2], [x, y]], ROCK[2]);
    p.poly([pts[3], pts[4], [x, y]], ROCK[0]);
    p.line(x, y, pts[0][0], pts[0][1], INK);
    p.line(x, y, pts[3 % n][0], pts[3 % n][1], INK);
  }
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    p.line(a[0], a[1], b[0], b[1], (a[0] + b[0]) / 2 - x > q.size * 0.45 ? C[4] : INK);
  }
  p.glow(x + q.size * 0.5, y, q.size * 2, C[3], 0.2);
}

// thrown up out of the cut, behind the blade, and left behind
function thrown(p, f, v, M) {
  if (v.things <= 0) return;
  const ph = f / LOOP;
  for (const q of M.rocks) {
    if (q.big) continue;
    const u = (ph + q.off) % 1, x = ENTRY[0] - 14 - q.x * 0.4 - u * LOOP * FALL * 0.6, y = 2 - q.h * 4 * u * (1 - u);
    if (u < 0.92) rock(p, q, x, y, ph * TAU * q.turns * 2);
  }
}
// heaved up by the blade, low on either side of it
function carried(p, f, v, M) {
  if (v.things <= 0) return;
  const ph = f / LOOP, [a, b] = M.rocks;
  rock(p, a, 28 + 3 * Math.sin(ph * TAU * 2 + 1), -13 - 5 * Math.sin(ph * TAU * 3 + 2), ph * TAU * a.turns * 2);
  rock(p, b, -46 + 3 * Math.sin(ph * TAU * 2 + 4), -14 - 4 * Math.sin(ph * TAU * 3), ph * TAU * b.turns * 2);
}

// the ground it tears up: dust rolling back from the cut, and clods flung out of it
function wake(p, f, v, M) {
  if (v.things <= 0) return;
  const ph = f / LOOP, [ex, ey] = ENTRY;
  for (let i = 0; i < 9; i++) {
    const u = (ph * 3 + i / 9) % 1, sw = rand(i, M.seed, 41);
    const a = 0.52 * Math.pow(1 - u, 1.4) * v.things;
    p.disc(ex - 8 - u * 96 - sw * 8, ey + 3 + 3 * sw - u * (6 + 10 * sw), 4 + u * (11 + 9 * sw), i % 3 ? DUST[1] : DUST[0], (d) => a * (1 - d * d));
  }
  for (let i = 0; i < 14; i++) {
    const u = (ph + rand(i, M.seed, 42)) % 1, h = 14 + 34 * rand(i, M.seed, 43), x = ex - u * (58 + 60 * rand(i, M.seed, 44)), y = ey + 2 - h * 4 * u * (1 - u);
    if (u < 0.9) p.rect(x, y, 1 + (i % 3 === 0 ? 1 : 0), 1 + (i % 4 === 0 ? 1 : 0), i % 2 ? INK : ROCK[0]);
  }
  // the soil it ploughs up ahead of it, heaved over its leading edge
  for (let i = 0; i < 12; i++) {
    const u = (ph * 2 + rand(i, M.seed, 45)) % 1, h = 6 + 22 * rand(i, M.seed, 46), big = i % 3 === 0;
    const x = ex + 22 - u * (6 + 34 * rand(i, M.seed, 47)) + 14 * rand(i, M.seed, 48), y = ey + 1 - h * 4 * u * (1 - u);
    p.rect(x, y, big ? 3 : 2, big ? 2 : 1, i % 4 === 1 ? C[5] : i % 2 ? ROCK[0] : INK);
  }
  // and the dust standing round the cut
  for (let i = 0; i < 5; i++) {
    const b = (ph * 3 + i / 5) % 1, a = 0.46 * (1 - b) * v.things, sw = rand(i, M.seed, 49);
    p.disc(ex + 14 - 26 * sw, ey - 1 - b * 5, 5 + b * 6, DUST[i % 2], (d) => a * (1 - d * d));
  }
}

// where it goes in: the floor lit by the fire, and a slit opening just ahead of it, white-hot under the blade and cooling behind
function slit(p, f, v, M) {
  const k = v.glow, [ex] = ENTRY, r = v.slit;
  if (k <= 0 || r <= 0) return;
  p.glowLine(-74, 4, ex + 14, 4, 22, C[2], 0.3 * k);
  p.glowLine(ex - 24, 2, ex + 16, 2, 11, C[4], 0.5 * k);
  const G = f >> 1;
  for (let x = ex + 12; x > ex - 34 * r; x--) {
    const y = 1 + (rand(x >> 1, G, M.seed, 81) * 3.4 | 0), back = ex + 12 - x, w = rand(x >> 1, G, M.seed, 82) < 0.5 ? 1 : 0;
    if (rand(x, G, M.seed, 83) < back / 46) continue;
    for (let d = -w; d <= w; d++) p.px(x, y + d, INK);
    p.px(x, y, back < 14 ? C[6] : back < 28 ? C[5] : C[4]);
  }
}

// the lightning crawls up the outside of the blade and forks at its end. Each slot strikes for a few frames and is gone
const up = (u) => u * GROUND_S;
const ARCS = [
  { s: up(0.68), dx: 5, dy: 0, to: up(0.18), tx: 34, ty: -40, every: 18, at: 0, n: 4 },
  { s: up(0.92), dx: 8, dy: -6, to: up(0.48), tx: 78, ty: -14, every: 9, at: 3, n: 3 },
  { s: up(1), dx: 8, dy: -2, to: up(1), tx: 62, ty: 4, every: 18, at: 10, n: 2 },
  { s: up(0.4), dx: 3, dy: -2, to: up(0.04), tx: -30, ty: -30, every: 18, at: 7, n: 3 },
  { s: up(0.8), dx: -66, dy: -4, to: up(0.32), tx: -46, ty: 40, every: 18, at: 14, n: 2, dim: true },
];
export function strike(p, path, wide, k, dim) {
  const n = path.length;
  for (let i = 3; i < n; i += 3) p.glowLine(path[i - 3][0], path[i - 3][1], path[i][0], path[i][1], wide * 2.6, C[2], 0.2 * k);
  for (let i = 2; i < n; i += 2) p.glowLine(path[i - 2][0], path[i - 2][1], path[i][0], path[i][1], wide, C[3], 0.44 * k);
  p.polyline(path, dim ? C[3] : k > 0.6 ? C[5] : C[4]);
  // thick at its root, down to a hair at its end
  if (wide > 6) for (let i = 1; i < n * 0.66; i++) p.line(path[i - 1][0] + 1, path[i - 1][1], path[i][0] + 1, path[i][1], dim ? C[2] : C[4]);
}
function arcs(p, f, v, M) {
  if (v.things <= 0) return;
  ARCS.forEach((A, i) => {
    const age = (f - A.at + A.every) % A.every;
    if (age > 3) return;
    const round = Math.floor((f + LOOP - A.at) / A.every) % (LOOP / A.every);
    const r = rng(M.seed * 101 + i * 13 + round * 7 + (age >> 1) * 3 + 1);
    const [x, y] = rimAt(A.s), [bx, by] = rimAt(A.to), reach = [0.6, 1, 1, 0.92][age];
    const x0 = x + A.dx, y0 = y + A.dy, x1 = bx + A.tx + (r.next() - 0.5) * 18, y1 = by + A.ty + (r.next() - 0.5) * 18;
    const path = bolt(r, x0, y0, lerp(x0, x1, reach), lerp(y0, y1, reach), { jag: 0.17, depth: 4 });
    const kids = forks(r, path.slice(Math.floor(path.length * 0.4)), { count: A.n, len: Math.hypot(x1 - x0, y1 - y0) * 0.34, jag: 0.26, spread: 0.8 });
    const fade = [1, 1, 0.65, 0.35][age] * v.things * (A.dim ? 0.6 : 1);
    strike(p, path, 7, fade, A.dim);
    for (const b of kids) strike(p, b, 5, fade * 0.8, A.dim);
  });
}

function frame(p, F, v, M) {
  const f = ((F % LOOP) + LOOP) % LOOP;
  blade(p, f, v, M);
  arcs(p, f, v, M);
  specks(p, f, v, M);
}

// what it tears out of the ground, on the same clock as the blade
export function groundFrame(p, F, v, M) {
  const f = ((F % LOOP) + LOOP) % LOOP;
  wake(p, f, v, M);
  thrown(p, f, v, M);
  slit(p, f, v, M);
  carried(p, f, v, M);
}

// `in` and `out` frame by frame, shared with the ground: it starts inside the sword's slash and the blow swells it up, then it settles.
// It is hot from the blow, and its flames only draw out as the game gets it moving
export function inState(F) {
  const u = clamp(F / SURGE);
  const size = F < SURGE ? lerp(0.84, 1.07, ease.outCubic(u)) : lerp(1.07, 1, ease.inOutSine((F - SURGE) / (IN - SURGE)));
  return { ...REST, size, slit: u, reach: ease.inQuad(clamp((F - 1) / (IN - 1))), heat: 0.16 * (1 - clamp((F - 3) / 8)), glow: 1 + 0.9 * (1 - F / IN), things: clamp((F - 6) / (IN - 6)) };
}
export function outState(F) {
  const u = F / OUT;
  return { ...REST, reach: 1 - 0.55 * u, heat: Math.max(0, 0.32 - u * 3.5), gone: Math.pow(clamp((u - 0.04) / 0.92), 2), glow: Math.max(0, 1 - u * 1.15), cool: smooth(0.4, 0.95, u), things: Math.max(0, 1 - u * 2) };
}

// what is left of it blowing away as it burns out
function ashes(p, F, M) {
  const u = F / OUT;
  for (let i = 0; i < 90; i++) {
    const g = (u - 0.3 * rand(i, M.seed, 71)) / (0.45 + 0.25 * rand(i, M.seed, 72));
    if (g < 0 || g >= 1) continue;
    const [x, y] = rimAt(GROUND_S * rand(i, M.seed, 73)), d = 10 + 34 * rand(i, M.seed, 74), px = x - d * rand(i, M.seed, 75) - g * (24 + 66 * rand(i, M.seed, 76)), py = y - g * 16 * rand(i, M.seed, 77) + 6 * Math.sin(g * 6 + i);
    if (g < 0.55 && i % 2) p.rect(px, py, 2, 2, g < 0.3 ? C[5] : C[4]);
    else p.px(px, py, g < 0.5 ? C[5] : C[3]);
    if (g < 0.5) p.light(px, py, C[4], 0.45 * (1 - g * 2));
  }
}

export function create(o) {
  const M = marksOf(o.seed);
  if (o.part === "in") return {
    update() {},
    draw(p, t) {
      const F = Math.round(t * 30);
      frame(p, F - IN + LOOP * 4, inState(F), M);
    },
  };
  if (o.part === "out") return {
    update() {},
    draw(p, t) {
      const F = Math.round(t * 30);
      frame(p, F, outState(F), M);
      ashes(p, F, M);
    },
  };
  return { update() {}, draw: (p, t) => frame(p, Math.round(t * 30), REST, M) };
}
