// Priestess sigil: the circle the Fallen Sanctuary's gate is summoned through. Everything on it is a shape lying on the floor, seen at a low
// angle: a stroke has a width on the floor, so a line running across the view is thin and one running away from it thick. Its pen follows
// Hex sigil's: a white-hot point traces the rim, the great ring and then the star, one triangle after another, spitting sparks; the runes
// pop in one by one, it pulses, and it flares white. The star is two hexagrams twenty degrees apart. Priestess gate plays on the same
// clock, over characters. Then the circle goes as Spawn portal's rift does: it swells, whips round and is wrung down to a point under the
// door, and pops. Its colour is the place behind the gate: `pure` the cream and gold of the pure church, `fallen` the indigo of the fallen one.
import { Particles, Lights, P, Rng, sparkle, band, seg, smooth, ease, rand, TAU, WHITE, hex } from "../vendor/src/core/index.js";
import { glowOval } from "./electric-net.js";

// the same as the top of the gate's plinth, which stands on this floor
export const SY = 0.55;
// where the circle's middle lies from the gate's feet: at the threshold, so it goes out under the door
export const CY = -6;
// the beats: it flares, the floor bursts, the second heave, the gate is up, the circle starts to go, the pop, nothing left
export const FLARE = 1.36;
export const BREAK = 1.5;
export const HEAVE = 2.12;
export const ARRIVE = 2.6;
export const SHUT = 2.8;
export const POP = 3.18;
export const END = 3.96;

export const meta = {
  name: "Priestess sigil",
  desc: "A white-hot pen traces a rim, a great ring and a twelve-pointed star of four triangles on the floor, runes pop in round it and it flares white; when its gate is up it whips round and is wrung down to a point, and pops.",
  size: [344, 216],
  origin: [172, 110],
  duration: END,
  loop: false,
  fps: 30,
  options: { seed: 11, look: "fallen" },
};

// each ramp is taken from that church's own painting, dark to bright
export const LOOKS = {
  fallen: { ramp: ["#0a0c18", "#171729", "#342c48", "#464770", "#67618c", "#908dbd", "#cccaec", "#ffffff"].map(hex), wash: hex("#0b0a1c"), washA: 0.62, pool: hex("#464770"), glow: hex("#908dbd") },
  pure: { ramp: ["#3a2a1c", "#6e5238", "#a08558", "#cdb67e", "#e9d9a8", "#f6ecd0", "#fffaf0", "#ffffff"].map(hex), wash: hex("#4d3b28"), washA: 0.5, pool: hex("#a08558"), glow: hex("#e9d9a8") },
};
export const lookOf = (o) => LOOKS[o.look] || LOOKS.fallen;

const UP = -Math.PI / 2;
// the rings, from the rim in: the rim and its hairline, the long dashes, a hairline, the outer runes, the ring the star's points touch, the
// great ring, the ring round the inner runes and the one inside them, and the innermost
export const RO = 115;
const R1 = 113, RD = 108.2, R2 = 104.6, RR = 100.4, RS = 95.8, RG = 81.3, RI = 47.5, RH = 37.6, RC = 26.1;
// the row of the mouth the gate comes up out of
const MOUTH = -2;

// runes of our own, as Hex sigil's are: a spine and two or three branches on a grid of three nodes by three
function rune(seed, i) {
  const r = new Rng(seed * 31 + i * 7 + 1), segs = [[[1, 0], [1, 2]]];
  for (let k = 0; k < 2 + (r.next() < 0.5 ? 1 : 0); k++) {
    const a = [r.int(0, 2), r.int(0, 2)], b = [Math.max(0, Math.min(2, a[0] + r.int(-1, 1))), Math.max(0, Math.min(2, a[1] + r.int(-1, 1)))];
    if (a[0] !== b[0] || a[1] !== b[1]) segs.push([a, b]);
  }
  return segs;
}

// the design, as marks on the floor in order of appearing: floor position, moment, brightness, which way it turns, how far out it is
let MARKS = null;
function design() {
  if (MARKS) return MARKS;
  const list = [], pens = [[], []], glows = [], pops = [];
  const add = (u, v, t, l, b = 0) => list.push({ u, v, t, l, b, r: Math.hypot(u, v) });
  const glow = (u, v, t, k) => glows.push({ u, v, t, k });
  // a ring, drawn from an angle round in time; w gives it a width on the floor, its edge a step darker
  const ring = (r, t0, secs, l, { from = UP, dir = 1, w = 0, b = 0, pen = -1, shine = 0 } = {}) => {
    const n = Math.ceil((TAU * r) / 0.4);
    for (let i = 0; i < n; i++) {
      const a = from + (dir * i * TAU) / n, c = Math.cos(a), s = Math.sin(a), t = t0 + (secs * i) / n;
      if (!w) add(c * r, s * r, t, l, b);
      else for (let o = -w / 2; o <= w / 2; o += 0.4) add(c * (r + o), s * (r + o), t, Math.abs(o) > w / 2 - 0.5 ? l - 2 : l, b);
      if (pen >= 0) pens[pen].push({ u: c * r, v: s * r, t });
      if (shine && i % 90 === 0) glow(c * r, s * r, t, shine);
    }
  };
  // a straight stroke with a width on the floor: every half pixel of the screen within w/2 of it, measured on the floor
  const line = (x0, y0, x1, y1, w, t0, secs, l, pen = -1) => {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), L2 = L * L, pad = w / 2 + 1;
    const X0 = Math.floor(Math.min(x0, x1) - pad), X1 = Math.ceil(Math.max(x0, x1) + pad), Y0 = Math.floor((Math.min(y0, y1) - pad) * SY), Y1 = Math.ceil((Math.max(y0, y1) + pad) * SY);
    for (let sy = Y0; sy <= Y1; sy += 0.5)
      for (let sx = X0; sx <= X1; sx += 0.5) {
        const u = sx + 0.25, v = (sy + 0.25) / SY, s = Math.max(0, Math.min(1, ((u - x0) * dx + (v - y0) * dy) / L2)), d = Math.hypot(u - x0 - dx * s, v - y0 - dy * s);
        if (d <= w / 2) add(u, v, t0 + secs * s, d > w / 2 - 0.9 ? l - 2 : l);
      }
    if (pen >= 0) for (let d = 0; d < L; d += 1) pens[pen].push({ u: x0 + (dx * d) / L, v: y0 + (dy * d) / L, t: t0 + (secs * d) / L });
    for (let d = 8.5; d < L; d += 22) glow(x0 + (dx * d) / L, y0 + (dy * d) / L, t0 + (secs * d) / L, 0.17);
  };
  // the pen goes round a triangle in one go, from one point to the next
  const triangle = (R, a0, w, t0, secs, l, pen) => {
    for (let k = 0; k < 3; k++) {
      const a = a0 + (k * TAU) / 3, b = a + TAU / 3;
      line(Math.cos(a) * R, Math.sin(a) * R, Math.cos(b) * R, Math.sin(b) * R, w, t0 + (k * secs) / 3, secs / 3, l, pen);
    }
    return t0 + secs;
  };

  // the rim, the hairlines rippling in after it, and the great ring back the other way
  ring(RO, 0.04, 0.26, 6, { pen: 0, shine: 0.1 });
  ring(R1, 0.06, 0.26, 4);
  ring(R2, 0.09, 0.26, 4);
  ring(RS, 0.12, 0.26, 5);
  ring(RG, 0.3, 0.16, 7, { from: -UP, dir: -1, w: 2.8, pen: 0, shine: 0.16 });

  // the star: two pens, a hexagram each, a triangle at a time
  const D20 = (20 / 360) * TAU;
  let t = triangle(RS, UP, 2.6, 0.46, 0.21, 7, 0);
  triangle(RS, UP + Math.PI, 2.6, t + 0.02, 0.21, 7, 0);
  t = triangle(RS, UP + D20, 2.6, 0.46, 0.21, 7, 1);
  t = triangle(RS, UP + D20 + Math.PI, 2.6, t + 0.02, 0.21, 7, 1);
  for (let k = 0; k < 12; k++) {
    const a = UP + (k % 2 ? D20 : 0) + (Math.floor(k / 2) * TAU) / 6, at = 0.46 + ((k >> 1) % 3) * 0.07 + (Math.floor(k / 2) % 2) * 0.23;
    pops.push({ u: Math.cos(a) * RS, v: Math.sin(a) * RS, t: at });
  }

  // the inner rings and a small hexagram in them, tilted
  ring(RI, t, 0.12, 6, { from: UP + 1, pen: 0, shine: 0.1 });
  ring(RH, t + 0.03, 0.12, 4, { from: UP + 1 });
  ring(RC, t + 0.05, 0.12, 5, { from: UP + 1, w: 1.4 });
  const T = 0.2;
  triangle(RH, UP + T, 1.5, t + 0.02, 0.09, 6, 1);
  triangle(RH, UP + T + Math.PI, 1.5, t + 0.11, 0.09, 6, 1);
  const penEnd = t + 0.2;

  // the long dashes, sweeping on round the rim as the rim is finished, and turning with the outer runes
  const DASHES = 37;
  for (let i = 0; i < DASHES; i++) {
    const a = UP + (i * TAU) / DASHES, at = 0.22 + (Math.min(i, DASHES - i) / DASHES) * 0.36;
    for (let q = 0; q < 0.72; q += 0.3 / RD) for (let o = -0.9; o <= 0.9; o += 0.4) add(Math.cos(a + (q * TAU) / DASHES) * (RD + o), Math.sin(a + (q * TAU) / DASHES) * (RD + o), at, 5, 1);
  }
  // shorter ones just inside the rim of the inner runes, turning the other way
  for (let i = 0; i < 26; i++) {
    const a = UP + (i * TAU) / 26, at = t + 0.03 + (i / 26) * 0.12;
    for (let q = 0; q < 0.55; q += 0.3 / (RI + 3)) add(Math.cos(a + (q * TAU) / 26) * (RI + 3), Math.sin(a + (q * TAU) / 26) * (RI + 3), at, 4, 2);
  }

  // the runes, popping in one at a time round each band: little strokes across the band, laid along it
  const runes = (r, h, w, count, seed, t0, gap, l, b) => {
    for (let i = 0; i < count; i++) {
      const a = UP + (i * TAU) / count, at = t0 + i * gap, c = Math.cos(a), s = Math.sin(a), tx = -s, ty = c;
      for (const [[ax, ay], [bx, by]] of rune(seed, i)) {
        const x0 = (ax - 1) * w, y0 = (ay - 1) * h, x1 = (bx - 1) * w, y1 = (by - 1) * h, n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.35);
        for (let k = 0; k <= n; k++) {
          const x = x0 + ((x1 - x0) * k) / n, y = y0 + ((y1 - y0) * k) / n, rr = r + y;
          add(c * rr + tx * x, s * rr + ty * x, at, l, b);
        }
      }
    }
  };
  runes((RR + R2 - 1) / 2 - 2, 2.2, 2.4, 29, 3, 0.96, 0.0105, 5, 1);
  runes((RI + RH) / 2, 2.8, 2.1, 13, 5, 1.04, 0.023, 5, 2);

  // four of the star's points are ruled with fine lines, each pair facing the other across the circle
  const hatched = [[UP, 1.08], [UP + Math.PI, 1.08], [UP + D20 + (2 * TAU) / 6, 1.14], [UP + D20 + (5 * TAU) / 6, 1.14]];
  for (const [a, at] of hatched) {
    const c = Math.cos(a), s = Math.sin(a), tan30 = Math.tan(Math.PI / 6);
    for (let x = RS / 2 + 2.6, k = 0; x < RS - 7.7; x += 4.8, k++) {
      const half = (RS - x) * tan30 - 1.9, n = Math.ceil((half * 2) / 0.4);
      for (let i = 0; i <= n; i++) {
        const o = -half + i * 0.4;
        add(c * x - s * o, s * x + c * o, at + k * 0.012, 2);
      }
    }
  }

  list.sort((a, b) => a.t - b.t);
  glows.sort((a, b) => a.t - b.t);
  for (const q of pens) q.sort((a, b) => a.t - b.t);
  return (MARKS = { list, pens, glows, pops, penEnd });
}

// how big the circle is: itself, until it swells and is wrung down to nothing
const size = (t) => {
  const k = seg(t, SHUT, POP);
  return k < 0.35 ? 1 + 0.09 * Math.sin((k / 0.35) * Math.PI * 0.5) : 1.09 * (1 - Math.pow((k - 0.35) / 0.65, 1.7));
};
// how far it has been wrung round
const wrung = (t) => 8.5 * Math.pow(seg(t, SHUT, POP), 2.1);
// the bands' slow turn, once the runes are in
const turned = (t) => 0.4 * ease.inQuad(seg(t, 1, 1.5)) + 0.32 * Math.max(0, t - 1.5);

export function create(o) {
  const D = design(), L = lookOf(o), C = L.ramp, R = new Rng(o.seed), floor = () => Infinity, pops = D.pops.map((m) => ({ ...m }));
  const ps = new Particles({ rng: R, ground: floor, sparks: [WHITE, C[6], C[5], C[4]] });
  const lights = new Lights(), done = {}, rings = [], ip = [0, 0];
  let t = 0;
  const once = (k, at) => !done[k] && t >= at && (done[k] = true);
  // a streak of light racing in across the floor to the middle
  const pull = (lo, hi) => {
    const a = R.range(0, TAU), D0 = R.range(lo, hi), T = R.range(0.22, 0.34), v = (D0 * 3) / (Math.exp(3 * T) - 1), ca = Math.cos(a), sa = Math.sin(a);
    ps.spawn(P.STREAK, ca * D0, CY + sa * D0 * SY, -ca * v, -sa * v * SY, T, R.chance(0.5) ? C[6] : C[5]);
  };
  const penAt = (k) => D.pens[k][ip[k]];
  return {
    update(dt) {
      t += dt;
      // the pens spit sparks as they write
      for (const k of [0, 1]) {
        const q = D.pens[k];
        while (ip[k] < q.length - 1 && q[ip[k] + 1].t <= t) ip[k]++;
        if (t > q[0].t && t < D.penEnd && R.chance(dt * 70)) ps.spawn(P.SPARK, q[ip[k]].u, CY + q[ip[k]].v * SY, R.range(-60, 60), R.range(-90, 10), R.range(0.12, 0.3));
      }
      // each point of the star catches as the pen rounds it
      for (const m of pops)
        if (!m.popped && t >= m.t) {
          m.popped = true;
          lights.add(m.u, CY + m.v * SY, 13, C[5], 0.6, 0.18);
          for (let i = 0; i < 3; i++) ps.spawn(P.SPARK, m.u, CY + m.v * SY, R.range(-50, 50), R.range(-70, 10), R.range(0.1, 0.24));
        }
      // power drawn into it while it holds, racing in from outside it
      if (t > 0.5 && t < BREAK && R.chance(dt * (6 + 26 * smooth(0.5, BREAK, t)))) pull(RO * 0.9, RO * 1.3);
      if (t > SHUT && t < POP - 0.05 && R.chance(dt * 60)) pull(RO * 1.05, RO * 1.5);
      if (once("flare", FLARE)) rings.push({ t0: t, life: 0.3, r0: RO * 0.96, r1: RO * 1.14, th: 3 });
      if (once("pop", POP)) {
        rings.push({ t0: t, life: 0.34, r0: 4, r1: RO * 0.72, th: 3 });
        for (let i = 0; i < 14; i++) ps.spawn(P.STAR, R.range(-1, 1) * RO * 0.8, CY + R.range(-1, 1) * RO * 0.42 * SY, R.range(-4, 4), -R.range(0, 5), R.range(0.3, 0.72), R.pick([C[6], C[5], C[5]]), R.range(0.5, 1), R.range(0, 0.1));
      }
      for (let i = rings.length - 1; i >= 0; i--) if (t - rings[i].t0 > rings[i].life) rings.splice(i, 1);
      ps.update(dt);
      lights.update(dt);
    },
    drawBack(p) {
      for (const r of rings) {
        const q = (t - r.t0) / r.life;
        band(p, 0, CY, r.r0 + (r.r1 - r.r0) * ease.outCubic(q), SY, Math.max(1, r.th * (1 - q)), 1.15 - q, [C[2], C[4], C[5], C[6]], undefined, q < 0.15);
      }
      if (t >= POP) return;
      const k = size(t), wash = smooth(0.02, 0.5, t), rx = RO * k, ry = rx * SY;
      // the floor under it dims and takes its colour, so the lines stand out on any ground
      if (wash > 0 && rx > 1)
        p.each(-rx, CY - ry, rx, CY + ry, (x, y, sx, sy) => {
          const u = x / rx, v = (y - CY) / ry, d = u * u + v * v;
          if (d < 1) p.blendPx(sx, sy, L.wash, L.washA * wash * (1 - d * d * 0.35));
        });
      const heat = smooth(0, 0.8, t) * 0.2 + 0.26 * smooth(0.7, BREAK, t) + 0.3 * Math.exp(-((t - BREAK) ** 2) / 0.02);
      glowOval(p, 0, CY, rx * 1.06, ry * 1.06, L.pool, heat);
      // the mouth it comes up out of
      const open = smooth(BREAK - 0.04, BREAK + 0.1, t) * (1 - smooth(ARRIVE - 0.1, ARRIVE + 0.05, t));
      if (open > 0) {
        const hx = 80 * open, hy = 16 * SY * open;
        p.shade(-hx - 1, MOUTH - hy - 1, hx + 1, MOUTH + hy + 1, (x, y, q) => {
          const d = Math.hypot(x / hx, (y - MOUTH) / hy);
          if (d > 1) return;
          q.c = d > 0.86 ? C[6] : d > 0.7 ? C[3] : d > 0.45 ? C[1] : C[0];
        });
        glowOval(p, 0, MOUTH, hx * 1.2, hy * 2.4, L.glow, 0.55 * open);
      }
    },
    draw(p) {
      const list = D.list, k = size(t), w = wrung(t), turn = turned(t), closing = t > SHUT, flare = seg(t, SHUT, POP);
      const wave = t > 0.9 && t < FLARE ? RO * (1 - seg(t, 0.9, FLARE)) : -99, white = t >= FLARE && t < FLARE + 0.12;
      const hold = t > 1.2 && t < BREAK ? 0.5 + 0.5 * Math.sin((t - 1.2) * 9) : 0;
      const c1 = Math.cos(turn), s1 = Math.sin(turn), c2 = Math.cos(-turn * 1.6), s2 = Math.sin(-turn * 1.6);
      const place = (m) => {
        let u = m.u, v = m.v;
        if (m.b === 1) { const x = u * c1 - v * s1; v = u * s1 + v * c1; u = x; }
        else if (m.b === 2) { const x = u * c2 - v * s2; v = u * s2 + v * c2; u = x; }
        if (closing) {
          const a = w * (0.3 + 1.5 * (1 - (m.r ?? Math.hypot(u, v)) / RO)), c = Math.cos(a), s = Math.sin(a), x = (u * c - v * s) * k;
          v = (u * s + v * c) * k;
          u = x;
        }
        return [u, v];
      };
      if (t < POP) {
        for (let i = 0; i < list.length; i++) {
          const m = list[i];
          if (m.t > t) break;
          const [u, v] = place(m), age = t - m.t;
          let l = white ? 8 : m.l + (age < 0.04 ? 8 : age < 0.1 ? 2 : age < 0.24 ? 1 : 0);
          if (wave > -9 && Math.abs(m.r - wave) < 8) l += 2;
          if (hold > 0.75) l += 1;
          if (closing) l += Math.round(flare * 3);
          p.px(u, CY + v * SY, C[Math.max(0, Math.min(7, l))]);
        }
        // the bloom along the lines, lying on the floor with them
        const bloom = (white ? 2.2 : 1) * (1 + 0.5 * flare);
        for (const g of D.glows) {
          if (g.t > t) break;
          const [u, v] = place(g);
          glowOval(p, u, CY + v * SY, 13, 5.5, L.glow, g.k * bloom);
        }
      }
      // the pens: white-hot points with a little cross of light
      for (const q of [0, 1]) {
        if (t < D.pens[q][0].t || t > D.penEnd) continue;
        const m = penAt(q), x = m.u, y = CY + m.v * SY;
        sparkle(p, x, y, 3 + Math.sin(t * 60), C[7], C[6], 0.6);
        p.glow(x, y, 14, C[5], 0.5);
      }
      ps.draw(p);
      lights.draw(p);
    },
  };
}
