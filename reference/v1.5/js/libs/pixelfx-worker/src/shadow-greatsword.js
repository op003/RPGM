// Shadow greatsword: a sword driven into the ground to pin down something under it, though nothing about it says so at first. It is one
// plain shape, and it has been here a long time: a huge slab of chipped, rusting steel with a black panel let into it, a square block of a
// guard, a thin grip with a torn bandage still tied round it, its long tail streaming in the wind. Nothing is cut or lit on the blade: it is
// whole. It stands in a long split in the floor, opened along its width, and the dark seeps out of that split and the cracks running off it,
// with a slow heartbeat coming up through them. On the floor that is the other effect's work,
// Shadow greatsword floor, played under characters on the same clock. Here it burns up both edges of the blade: a body of black fire
// streaming up past the guard, drawn the way Crimson flame is, its puffs billowing and its ash flying off.
// It is a seamless loop centred on the point where the blade enters the ground.
import { clamp, lerp, rand, hex, mix, tileFbm, cycle, fly, flyV, TAU } from "../vendor/src/core/index.js";
import { ember, drift } from "../vendor/src/fx/fire/_lib.js";
import { puff, colourOf } from "./crimson-flame.js";

// two heartbeats a loop, the second weaker
export const LOOP = 6, BEAT = 3;
export const meta = {
  name: "Shadow greatsword",
  desc: "A huge old greatsword pinning something under the ground: chipped, rusting steel round a black panel, a square guard, a torn bandage streaming from its grip, black fire burning up both its edges.",
  size: [188, 196],
  origin: [90, 176],
  duration: LOOP,
  loop: true,
  fps: 20,
  options: {},
};

// how far it leans, its length to the guard and half its width; x, y from the blade's own u (up it) and v (across it)
export const TILT = -0.17, BL = 78, HW = 12;
const AX = Math.sin(TILT), AY = -Math.cos(TILT), NX = Math.cos(TILT), NY = Math.sin(TILT);
export const toX = (u, v) => AX * u + NX * v, toY = (u, v) => AY * u + NY * v;
// the line the blade goes into the ground along: the foot of the blade and the split in the floor are cut to the same line
export const footY = (x) => 1.5 + x * 0.05;

const INK = hex("#040306");
// dull steel on the blade's slopes, darker steel on its face, and the black forged iron of the guard and pommel
const EDGE = ["#3d3c3d", "#4f4d4d", "#615f5e", "#767371", "#8d8a86"].map(hex);
const FACE = ["#151413", "#1d1c1b", "#262523", "#302e2c"].map(hex);
const IRON = ["#100e0f", "#1b1819", "#272324", "#36312f", "#4f4946", "#746c67", "#a39a92"].map(hex);
// the dull red of what is under the floor
const RED = ["#3a0c12", "#7a1a1a"].map(hex);
const RUST = ["#3f2f29", "#533c30"].map(hex);
export const STONE = ["#0f0808", "#221416", "#3d2622", "#5c3a30"].map(hex);
// old linen, dark in its folds, and the brown of what soaked into it
const CLOTH = ["#3a322b", "#675d50", "#968b78", "#c2b7a0"].map(hex), STAIN = hex("#4a2a22");
const VEIL = ["#1a1520", "#15111b", "#100d15", "#0b090f", "#070609", INK].map(hex);

/** How hard the thing under the floor is beating at t: a sharp knock, a softer one on its heels, then quiet. */
export function pulse(t) {
  const c = ((t % LOOP) + LOOP) % LOOP, a = c % BEAT, k = c < BEAT ? 1 : 0.68;
  const knock = (x) => (x < 0 ? 0 : x < 0.07 ? x / 0.07 : Math.exp(-(x - 0.07) / 0.24));
  return k * (knock(a) + 0.6 * knock(a - 0.34));
}

// ---- the sword, in the blade's own frame: u up it, v across it. Few parts, each one flat, because at this size nothing finer survives
const PANEL = 6.8, GUARD = 9, GW = 15, G1 = BL + GUARD + 25, CAP = G1 + 8;

// what time has done to it. The steel is dull and blotched, not scarred: broad soft patches along the slopes, a dark face, a few shallow nicks
// in the edges, a thin scratch or two a shade darker than the steel, rust only low down and in the nicks. Nothing on it catches the light
const NICKS = [[33, -1, 4, 1], [62, -1, 3, 0.8], [15, 1, 5, 1.2], [47, 1, 3, 0.8]];
function nick(u, side) {
  let d = 0;
  for (const [c, s, w, k] of NICKS)
    if (s === side) {
      const q = 1 - Math.abs(u - c) / (w / 2);
      if (q > 0) d = Math.max(d, k * Math.min(1, q * 1.7) * (0.75 + 0.5 * rand(Math.floor(u), 57)));
    }
  return d;
}
const SCRATCHES = [[[-11, 20], [-7.5, 29]], [[7.5, 60], [11, 52]], [[-11, 54], [-7.5, 47]], [[7.5, 16], [11, 9]]];
function scratched(u, v) {
  for (const [[ax, ay], [bx, by]] of SCRATCHES) {
    const dx = bx - ax, dy = by - ay, k = clamp(((v - ax) * dx + (u - ay) * dy) / (dx * dx + dy * dy));
    if (Math.hypot(v - ax - dx * k, u - ay - dy * k) < 0.6) return true;
  }
  return false;
}
function blade(u, v) {
  const a = Math.abs(v), side = v < 0 ? -1 : 1, edge = HW - nick(u, side);
  if (u > BL || a >= edge) return 0;
  if (a < PANEL) {
    if (a > PANEL - 1) return FACE[0];
    const w = tileFbm(u * 0.06, v * 0.14, 0, 0, 56, 3);
    return FACE[w > 0.15 ? 3 : w > 0.02 ? 2 : w > -0.14 ? 1 : 0];
  }
  // rust wants the ground and the nicks, in patches: a long brown stripe up the blade reads as paint
  const r = tileFbm(u * 0.16 + 7, v * 0.35, 0, 0, 59, 2) + (1 - clamp(u / 18)) * 0.28 + (nick(u + 2, side) > 0 || nick(u - 2, side) > 0 ? 0.28 : 0);
  if (r > 0.42) return RUST[r > 0.5 ? 1 : 0];
  if (a > edge - 1) return v < 0 ? (rand(Math.floor(u / 9), 41) < 0.2 ? EDGE[3] : EDGE[4]) : EDGE[1];
  const m = tileFbm(u * 0.07 + 3, v * 0.2, 0, 0, 45, 3);
  // light comes from the upper left: the left slope is the paler one
  const tone = clamp(Math.round((v < 0 ? 3 : 1.6) + m * 5), 0, 4);
  return EDGE[scratched(u, v) ? Math.max(0, tone - 1) : tone];
}

// a low block of black iron, its top a shallow bow and its ends rounded, worn pale along the upper edge, with a square socket at its heart
function guard(u, v) {
  const U = u - BL, a = Math.abs(v), top = GUARD - 2.4 * (a / GW) ** 2, end = GW - a;
  if (U < 0 || end <= 0 || U >= top || (end < 2 && (U < 2 - end || U > top - 2 + end))) return 0;
  const s = Math.max(a / 3.4, Math.abs(U - 4.4) / 2.4);
  if (s < 1) return s > 0.58 ? (v - (U - 4.4) < 0 ? IRON[6] : IRON[4]) : IRON[0];
  if (U > top - 1) return v < 4 ? IRON[5] : IRON[4];
  if (U < 1) return IRON[0];
  if (v < -GW + 1.2) return IRON[4];
  if (v > GW - 1.2) return IRON[3];
  const r = tileFbm(u * 0.2, v * 0.2, 0, 0, 60, 2);
  return r > 0.14 ? IRON[3] : v < 0 ? IRON[2] : IRON[1];
}

// the grip, bound in old cord from guard to pommel, its turns slipped and uneven, standing a little proud. The pommel is a cut block of the
// same iron as the guard, twice the grip's width
function grip(u, v) {
  if (u >= G1 && u < CAP) {
    const c = u - G1, w = c < 3 ? lerp(2.8, 4.6, c / 3) : lerp(4.6, 3, (c - 3) / 5);
    if (Math.abs(v) >= w) return 0;
    if (c > 6.8) return v < 1 ? IRON[6] : IRON[4];
    if (v < -1.8) return c < 3 ? IRON[3] : IRON[5];
    if (v < 1.2) return c < 3 ? IRON[2] : IRON[3];
    return c < 3 ? IRON[0] : IRON[1];
  }
  if (u < BL + GUARD - 2 || u >= G1) return 0;
  const lift = 2.6 + rand(Math.floor(u / 3), 62) * 0.7;
  if (Math.abs(v) >= lift) return 0;
  const turn = ((u + v * 0.9 + Math.sin(u * 0.5)) % 4 + 4) % 4;
  if (turn < 0.9) return CLOTH[0];
  return v < -0.6 ? CLOTH[3] : v < 1 ? CLOTH[2] : CLOTH[1];
}

// the bandage's loose ends, leaving the grip at a knot: each a strip of cloth whose heading is rewritten every frame, so it keeps its
// length as it streams. Waves run from the knot to the end, each a whole number of times a loop, growing as they go. It is ragged: its
// edges are torn back by a fixed profile that travels with the cloth, it has holes, and its end comes apart into strips
const KNOT = BL + GUARD + 16;
const TAILS = [
  { len: 80, w: 3.4, head: 1.9, sag: -0.1, l1: 46, n1: 2, l2: 19, n2: 5, lt: 34, nt: 3, ph: 0.6, tear: 11 },
  { len: 38, w: 2.3, head: 1.2, sag: 0.3, l1: 30, n1: 3, l2: 14, n2: 6, lt: 23, nt: 2, ph: 3.4, tear: 23 },
];
const edgeTear = (s, seed) => 0.68 + 0.5 * (tileFbm(s * 0.21, 0.5, 0, 0, 63 + seed, 3) + 0.5);
function bandage(p, t) {
  const ph = t / LOOP;
  for (const T of TAILS) {
    let x = toX(KNOT, 2.4), y = toY(KNOT, 2.4);
    for (let s = 0; s < T.len; s += 0.5) {
      const k = s / T.len, grow = k ** 0.8;
      const a = T.head + T.sag * k + grow * (0.62 * Math.sin(TAU * (s / T.l1 - T.n1 * ph) + T.ph) + 0.26 * Math.sin(TAU * (s / T.l2 - T.n2 * ph) + T.ph * 2));
      const dx = Math.sin(a), dy = -Math.cos(a), nx = -dy, ny = dx;
      // it turns over as it goes, showing its edge at the turn and its duller back after it
      const turn = Math.cos(TAU * (s / T.lt - T.nt * ph) + T.ph), open = 0.48 + 0.52 * Math.abs(turn);
      const width = T.w * Math.min(1, 0.4 + s / 10) * (1 - 0.3 * k ** 2) * open;
      const up = width * edgeTear(s, T.tear), down = width * edgeTear(s + 40, T.tear);
      for (let q = -down; q <= up; q += 0.55) {
        const c = q / (T.w + 0.01);
        // the end has split into strips, wider apart the nearer the tip
        if (k > 0.78 && Math.abs(c - 0.12) < (k - 0.78) * 1.5) continue;
        // and the holes the years have worn in it
        if (rand(Math.floor(s / 3), Math.floor(q + 8), 64 + T.tear) > 0.95 && k > 0.25 && k < 0.8) continue;
        const edge = q > up - 0.7 || q < -down + 0.7, light = turn > 0 ? 2.6 : 1.4;
        const fold = Math.round(light + 0.9 * Math.sin(a * 2 + s * 0.08) - (edge ? 0.7 : 0));
        const dirty = rand(Math.floor(s / 6), Math.floor(q / 2), 65 + T.tear) > 0.93;
        p.px(x + nx * q, y + ny * q, dirty ? STAIN : CLOTH[clamp(fold, 0, 3)]);
      }
      x += dx * 0.5;
      y += dy * 0.5;
    }
  }
  // the knot itself, a lump that does not move
  const kx = toX(KNOT, 2.2), ky = toY(KNOT, 2.2);
  p.circle(kx, ky, 2.6, CLOTH[2]);
  p.px(kx - 1, ky - 1, CLOTH[3]);
  p.px(kx + 1, ky + 1, CLOTH[0]);
}

let BAKE = null;
function sword() {
  if (BAKE) return BAKE;
  const solid = [], top = 124, wide = 40;
  for (let y = -top; y < 8; y++)
    for (let x = -wide; x < wide; x++) {
      const px = x + 0.5, py = y + 0.5, u = px * AX + py * AY, v = px * NX + py * NY;
      // it ends in the dark of the split, the last of it unevenly lost
      if (py > footY(px) + 0.5 + rand(Math.floor(x / 3), 66) * 1.6) continue;
      const c = grip(u, v) || guard(u, v) || blade(u, v);
      // the foot sinks into the dark in hard steps
      if (c) solid.push(px, py, u < 14 ? mix(c, INK, u < 4 ? 0.88 : u < 9 ? 0.62 : 0.3) : c);
    }
  return (BAKE = solid);
}

function drawSword(p) {
  const S = sword();
  for (let i = 0; i < S.length; i += 3) p.px(S[i], S[i + 1], S[i + 2]);
}

// ---- the dark on the floor. It is a field, not a set of things: noise climbing through a shape, warped by slower noise so it folds, cut into
// hard steps of alpha. Each tile scrolls a whole number of its repeats in a loop
const FW = meta.size[0], FH = meta.size[1], FX = meta.origin[0], FY = meta.origin[1];
const TILE = 256, MASK = TILE - 1;
// px of screen one tile covers across and up, and how many repeats each climbs in a loop
const BODY_W = 150, BODY_H = 130, WARP_W = 170, WARP_H = 170;
let NOISE = null;
function noises() {
  if (NOISE) return NOISE;
  const a = new Float32Array(TILE * TILE), b = new Float32Array(TILE * TILE), c = new Float32Array(TILE * TILE);
  for (let j = 0; j < TILE; j++)
    for (let i = 0; i < TILE; i++) {
      a[j * TILE + i] = tileFbm((i / TILE) * 7, (j / TILE) * 4, 7, 4, 431, 4);
      b[j * TILE + i] = tileFbm((i / TILE) * 3, (j / TILE) * 3, 3, 3, 432, 2);
      c[j * TILE + i] = tileFbm((i / TILE) * 3, (j / TILE) * 3, 3, 3, 433, 2);
    }
  return (NOISE = { a, b, c });
}
/** The climbing noise at a point of the screen, about -0.5..0.5: the floor's dark and the blade's are the one smoke. */
export function auraNoise(x, y, ph, seed) {
  const N = noises(), row = Math.floor(((y + seed) / WARP_H) * TILE), col = Math.floor(((x + seed) / WARP_W) * TILE);
  const wx = N.b[(row + Math.floor(ph * TILE) & MASK) * TILE + (col & MASK)], wy = N.c[(row + Math.floor(ph * TILE * 2) & MASK) * TILE + (col & MASK)];
  return N.a[(Math.floor(((y + wy * 22 + seed) / BODY_H) * TILE + ph * TILE * 2) & MASK) * TILE + (Math.floor(((x + wx * 26 + seed) / BODY_W) * TILE) & MASK)];
}
const STEPS = [0.2, 0.34, 0.5, 0.66, 0.82];
// the pool of it at the foot, where the fire stands
function pool(p, t) {
  const ph = t / LOOP, beat = pulse(t - 0.3) * 0.08;
  for (let j = 0; j < FH; j++) {
    const y = j - FY + 0.5;
    if (y > 12) break;
    for (let i = 0; i < FW; i++) {
      const x = i - FX + 0.5, shape = (1 - Math.hypot(x / 34, (y + 2) / 9)) * 1.05;
      if (shape <= 0) continue;
      const d = shape * 0.72 + auraNoise(x, y, ph, 0) * 2.3 * Math.min(1, shape * 2.2) - 0.3 + beat;
      if (d < STEPS[0]) continue;
      let k = 0;
      while (k < STEPS.length - 1 && d >= STEPS[k + 1]) k++;
      p.blend(x, y, VEIL[k], STEPS[k] + 0.06);
    }
  }
}

// ---- the fire, drawn the way Crimson flame is (./crimson-flame.js). Jets stand all the way up both edges, each the same cone, worked out once
// and added softly into one body of fire. Noise streams up through that body, its density read off a continuous ramp of colour and of alpha:
// no steps, no hard outline. Soft puffs billow behind the blade and in front of it, streaks race through, ash flies off. It is the same recipe
// with the palette turned over: that fire climbs towards white where this one climbs towards black, and it gives no light
const FIRE = ["#0a080e", "#0f0c13", "#15111a", "#040306", "#16111b", "#0c0a10", "#060508", "#040306"].map(hex);
const fireColour = colourOf(FIRE);
// the template's clock and sizes: its 1.2 second loop takes 2 seconds here, three times round in one of ours. The noise and the puffs run once
// round all three, so the fire never repeats inside a loop
const CLOCK = 3.6, SLOW = CLOCK / LOOP, ROUNDS = 3, Q = 0.3, GRAIN = 0.6;
// Its cones are narrower than the template's: jets stand in a line up a long edge here, and wide cones in a line add up to one egg of smoke
const UP = -Math.PI / 2, LEN = 170 * Q, STEP = 5, BASE = 4.5, SPREAD = 0.12;
// Fire goes straight up and the blade leans. Half that lean goes into the jets, or the edge it leans over would burn behind the blade where
// nothing of it shows. Then they fan: out from the edge low down, in towards the grip high up, so their tips part into tongues
const CANT = TILT * 0.5, LEAN = 0.26, GATHER = 1.35;

// A second, smaller fire burns in front of the sword, or the sword sits on top of its own flames like a sticker. Thin tongues cross the edge from
// outside and lean in over the slopes, and a low row stands in the split in front of its foot. It is only ever part-way opaque, and nothing else
// is drawn over the blade. Solid black lying along a slope merges with the fire behind it, the edge of the blade is gone, what is left of the
// steel is broken into pieces, and the fire seems to come up through cracks in the sword. Small previews hide this
const WRAP = 0.5, NEAR_BASE = 2.4, NEAR_ALPHA = 0.66;
// the cones of a set of jets, together: how much gust a pixel can hold, and how much of a jet's heart it is
function field(list, base = BASE) {
  list.forEach((c, i) => {
    c.ux = Math.cos(c.th);
    c.uy = Math.sin(c.th);
    c.reach = LEN * lerp(c.lo, c.hi, (i * 0.618 + 1.1) % 1);
  });
  const cones = new Float32Array(FW * FH), heart = new Float32Array(FW * FH), sp = Math.tan(SPREAD) * 1.08;
  for (let j = 0; j < FH; j++)
    for (let i = 0; i < FW; i++) {
      const x = i - FX + 0.5, y = j - FY + 0.5;
      let sum = 0, hot = 0;
      for (const c of list) {
        const dx = x - c.x, dy = y - c.y, along = dx * c.ux + dy * c.uy, u = along / c.reach;
        if (u <= 0 || u >= 1) continue;
        const v = (dy * c.ux - dx * c.uy) / (base + along * sp);
        if (v * v >= 1) continue;
        sum += ((1 - v * v) * (u < 0.08 ? u / 0.08 : 1) * (1 - u) ** 0.8) ** 4;
        hot = Math.max(hot, (1 - Math.abs(v)) * (1 - u) ** 1.5);
      }
      cones[j * FW + i] = sum ** 0.25;
      heart[j * FW + i] = hot;
    }
  return { cones, heart };
}
let JETS = null;
function jets() {
  if (JETS) return JETS;
  const list = [], near = [];
  for (const side of [-1, 1])
    for (let u = 1; u < BL; u += STEP) {
      const at = { x: toX(u, side * HW), y: toY(u, side * HW) };
      list.push({ ...at, lo: 0.55, hi: 1.4, th: UP + CANT + side * NX * LEAN * (1 - (GATHER * u) / BL) });
      // they start a little outside the edge, so each one is seen to cross it
      const out = { x: toX(u, side * (HW + 3)), y: toY(u, side * (HW + 3)) };
      if (rand(Math.floor(u), side, 871) < 0.5) near.push({ ...out, lo: 0.2, hi: 0.46, th: UP + CANT - side * NX * WRAP });
    }
  for (let v = -14; v <= 14; v += 4) near.push({ x: toX(0, v), y: toY(0, v) + 4, lo: 0.22, hi: 0.55, th: UP + CANT + v * 0.012 });
  return (JETS = { list, back: field(list), near: field(near, NEAR_BASE) });
}

const launch = (r, c, lo, hi, wide) => {
  const th = c.th + r.range(-wide, wide), v = r.range(lo, hi) * Q;
  return [v * Math.cos(th), v * Math.sin(th)];
};
const pick = (r, list) => list[Math.floor(r.next() * list.length)];

// The body of the gust, streaming up. The noise scrolls a whole number of its tiles a loop. It is thicker than red fire at the same density and
// its noise cuts finer: thin black over a dark floor shows nothing, so at the template's density all that shows is scattered blots
function gust(p, t, { cones, heart }, seed = 11, body = 0.74, most = 0.94, extra = null) {
  const ph = (t % LOOP) / LOOP;
  for (let j = 0; j < FH; j++)
    for (let i = 0; i < FW; i++) {
      const e = cones[j * FW + i], x = extra ? extra[j * FW + i] : 0;
      if (e <= 0 && x <= 0) continue;
      const n = tileFbm(((FY - j) * 0.055) / GRAIN - ph * 10 * ROUNDS, ((i - FX) * 0.2) / GRAIN + 7, 10 * ROUNDS, 0, seed, 2);
      // What comes up off the seam joins this fire in the one pass, so where the two cross they do not stack into solid black. Its own body
      // may run thicker than the tongues along the edges: over the dark panel nothing thinner shows
      const dc = clamp(body + n * 1.25 + heart[j * FW + i] * 0.3) * Math.min(1.25, e * 1.15), dx = clamp(x * 1.15 + n * 0.7 - 0.06), d = Math.max(dc, dx);
      if (d < 0.08) continue;
      const top = dx > dc ? lerp(most, PLUME_ALPHA, clamp((dx - dc) / 0.3)) : most;
      p.blendPx(p.cellX(i - FX, j - FY), p.cellY(i - FX, j - FY), fireColour(d), Math.min(top, d * 1.7) * clamp((d - 0.08) / 0.3));
    }
}

// Now and then a tongue of the dark works free of the seam where the blade goes into the ground, anywhere across its width, and climbs the face
// of the blade in front of it: it grows out of the seam, lets go, rises swaying, thins and is gone. Seven a loop, born at odd times
const PLUME = new Float32Array(FW * FH), PLUME_ALPHA = 0.82;
let plumed = [];
function plumes(t) {
  for (const i of plumed) PLUME[i] = 0;
  plumed = [];
  cycle(t, LOOP, 7, 931, (g) => g.range(1.6, 2.4), (age, life, r) => {
    // It rises with half the blade's lean, as the edge fire does, and starts left of the middle: straight up, the lean would carry it off over
    // the right edge, and a slope covered for a second at a time looks cut away
    const v = r.range(-8, 3), L = r.range(18, 30), W = r.range(3.4, 5.2), rise = r.range(28, 40), sw = r.range(0, TAU), q = age / life;
    const len = L * (q < 0.3 ? q / 0.3 : 1 - (0.35 * (q - 0.3)) / 0.7), lift = Math.max(0, age - life * 0.3) * rise;
    const fade = q < 0.7 ? 1 : 1 - (q - 0.7) / 0.3, x0 = toX(1.5, v) + Math.sin(CANT) * lift, y0 = toY(1.5, v) - lift;
    for (let s = 0; s <= len; s++) {
      const k = s / len, y = Math.floor(y0 - s), half = W * Math.min(1, 0.35 + k * 3) * (1 - k) ** 0.7, cx = x0 + Math.sin(CANT) * s + Math.sin(s * 0.18 + age * 3 + sw) * 1.6 * k;
      if (half <= 0) continue;
      for (let x = Math.floor(cx - half - 1); x <= cx + half + 1; x++) {
        const a = 1 - Math.abs(x + 0.5 - cx) / half, i = (y + FY) * FW + x + FX;
        if (a <= 0 || x + FX < 0 || x + FX >= FW || y + FY < 0 || y + FY >= FH) continue;
        const d = a ** 0.7 * fade * (1.05 - 0.25 * k);
        if (d > PLUME[i]) {
          if (!PLUME[i]) plumed.push(i);
          PLUME[i] = d;
        }
      }
    }
  });
  return PLUME;
}

// the big slow billows, behind the blade
function billows(p, t) {
  const { list } = jets();
  cycle(t, CLOCK, 16 * ROUNDS, 11, (g) => g.range(1, 1.25), (age, life, r) => {
    const c = pick(r, list), [vx, vy] = launch(r, c, 170, 230, SPREAD), [x, y] = fly(c.x, c.y, vx, vy, age, 0, 1.4);
    const k = age / life;
    puff(p, FIRE, x, y, 1 + 5.5 * k ** 0.75, 0.75 * (1 - k) ** 1.2 * Math.min(1, age / 0.08), k, false);
  });
}

// smaller, quicker puffs, streaks with a black head and a thin tail, and the ash carried up off it. Red fire can burn these in front of what it
// burns on; here they stay behind the blade, where over steel a dark streak reads as a crack in it and a speck of ash as a pit
function licks(p, t) {
  const { list } = jets();
  cycle(t, CLOCK, 14 * ROUNDS, 12, (g) => g.range(0.7, 0.95), (age, life, r) => {
    const c = pick(r, list), [vx, vy] = launch(r, c, 190, 260, SPREAD * 0.8), [x, y] = fly(c.x, c.y, vx, vy, age, 0, 1.6);
    const k = age / life;
    puff(p, FIRE, x, y, 0.8 + 3.8 * k ** 0.7, 0.85 * (1 - k) ** 1.3 * Math.min(1, age / 0.06), k, true);
  });
  cycle(t, CLOCK, 14 * ROUNDS, 14, (g) => g.range(0.22, 0.36), (age, life, r) => {
    const c = pick(r, list), [v0x, v0y] = launch(r, c, 280, 380, SPREAD * 0.9), [x, y] = fly(c.x, c.y, v0x, v0y, age, 0, 0.9);
    const [vx, vy] = flyV(v0x, v0y, age, 0, 0.9), s = Math.hypot(vx, vy), L = 2 + s * 0.03, ux = vx / s, uy = vy / s, k = age / life;
    p.line(x - ux * L, y - uy * L, x, y, (w) => (w > 0.8 ? FIRE[7] : w > 0.4 ? FIRE[6] : FIRE[4]), (w) => (w > 0.35 ? 1 : w / 0.35) * (k < 0.75 ? 1 : (1 - k) / 0.25));
  });
  cycle(t, CLOCK, 18 * ROUNDS, 13, (g) => g.range(0.9, 1.2), (age, life, r) => {
    const c = pick(r, list), [vx, vy] = launch(r, c, 90, 170, SPREAD * 1.1), [x, y] = drift(c.x, c.y, vx, vy, age, 0, -30 * Q, 1.6, 1.6);
    const a = r.range(0, TAU), b = r.range(0, TAU);
    ember(p, x + 3 * (Math.sin(age * 2.3 + a) - Math.sin(a)), y + (Math.sin(age * 3 + b) - Math.sin(b)), 1 - age / life, r.range(1, 1.6), [FIRE[7], FIRE[6], FIRE[5], FIRE[3]], age * 40 + a);
  });
}

// broken stone lying on the near lip of the split, in front of the blade
const RUBBLE = [
  [-16, 7.5, [[-4, 1], [-2, -2], [2, -2.5], [4, 0], [2, 2], [-3, 2]]],
  [-3, 8.5, [[-3, 1], [-1, -1.6], [2, -1.5], [3, 1], [0, 2]]],
  [11, 8, [[-5, 1], [-2, -2.5], [3, -2], [5, 0.5], [2, 2.5], [-3, 2]]],
  [20, 6.5, [[-2.5, 0.5], [-1, -1.4], [2, -1], [2.5, 1], [-1, 1.6]]],
];
function rubble(p) {
  for (const [x, y, pts] of RUBBLE) {
    p.poly(pts.map(([a, b]) => [x + a + 0.5, y + b + 2]), STONE[0]);
    p.poly(pts.map(([a, b]) => [x + a, y + b]), (lx, ly) => (lx - x + (ly - y) * 1.6 < -0.5 ? STONE[3] : STONE[2]));
  }
}

// a few dull sparks of the same red as what is under the floor, carried up with it
function flecks(p, t) {
  cycle(t, LOOP, 12, 91, (r) => r.range(1.8, 3.6), (age, L, r) => {
    const q = age / L, a = r.range(0, TAU), rad = r.range(6, 40), up = r.range(46, 110), ph = r.range(0, TAU);
    const x = Math.cos(a) * rad * (1 - q * 0.6) + Math.sin(age * 2 + ph) * 3, y = Math.sin(a) * rad * 0.5 - up * q;
    p.dot(x, y, q < 0.5 ? RED[1] : RED[0], Math.min(1, q * 7) * (1 - q) * 1.4);
  });
}

export function create() {
  return {
    update() {},
    drawBack(p, t) {
      pool(p, t);
      gust(p, t, jets().back);
      billows(p, (t % LOOP) * SLOW);
      licks(p, (t % LOOP) * SLOW);
      // behind the sword: one red pixel passing over the blade reads as a pit in it
      flecks(p, t);
    },
    draw(p, t) {
      drawSword(p);
      gust(p, t, jets().near, 23, 0.52, NEAR_ALPHA, plumes(t));
      rubble(p);
      bandage(p, t);
    },
  };
}
