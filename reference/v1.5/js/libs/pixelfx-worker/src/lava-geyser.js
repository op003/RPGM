// Geyser (pixelfx 0.3.0, src/fx/water/geyser.js, MIT; its column and slam follow Sprite Fusion's open-source holy-light by
// Hugo Duprez, MIT) in molten rock, seen from above. Every colour of the lava is the game's lava tile's own, sampled off it
// (k-means over a pure lava tile): it should read as the floor itself rising, so it stands out by form and by the tile's
// darkest spots along its edges, never by a deeper red. Lava here is a liquid: nothing lies on the surface. The warning is
// the surface coming to the boil, in bubbles that swell and burst, and what falls just ripples and sinks back in. The floor
// tilts to SY like the game's other floors, so what falls lands all round the vent and it needs a taller canvas than
// upstream's. Heavier than water: thrown high, it arcs out in fat blobs.
import { Particles, Lights, P, Rng, fit, clamp, smooth, ease, noise, noise2, rand, hex, TAU } from "../vendor/src/core/index.js";
import { Drops, ring } from "../vendor/src/fx/water/_lib.js";

export const meta = {
  name: "Lava geyser",
  desc: "Lava comes to the boil, bubbles swelling and bursting faster and faster, then blasts up in a column with a churning head that rains back in fat blobs, and the boil dies away.",
  tags: ["fire", "lava", "geyser", "eruption", "column", "bubbles", "nature", "one-shot"],
  size: [240, 334],
  origin: [120, 260],
  duration: 3.6,
  loop: false,
  fps: 30,
  options: { palette: ["#5c3318", "#b55414", "#f76611", "#fe8112", "#ff9913", "#ffb715", "#ffe41a", "#fffe1f"], seed: 4 },
};

// The game's hit window runs from ERUPT to GONE, so its frame numbers follow these (QJ.MPMZ.tl.ex_lavaGeyser.hitFrames).
export const SY = 0.6;
export const ERUPT = 1;
export const GONE = 2.55;
export const SPLIT = 2.6;
export const PARTS = { in: { seconds: SPLIT }, out: { seconds: meta.duration - SPLIT } };
const STEP = 1 / 120, ARCS = 9, G = 760, HMAX = 165, FALL = 2.05, END = meta.duration;
const SOOT = ["#3a1a0c", "#6e4024"].map(hex);
// small spurts while it builds, and the sputters after: [time, height]
const SPURTS = [[0.42, 12], [0.66, 20], [0.84, 16], [0.93, 28], [GONE + 0.12, 26], [GONE + 0.45, 13]];

// a swell crossing the surface: a dark trough outside a bright crest, because the floor is as bright as the crest
export class Swells {
  constructor() { this.list = []; this.seq = 0; }
  add(x, y, r0, r1, life, k = 1, delay = 0) { this.list.push({ x, y, r0, r1, life, k, age: -delay, seed: ++this.seq }); }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) if ((this.list[i].age += dt) >= this.list[i].life) this.list.splice(i, 1);
  }
  draw(p, bright, dark, half) {
    for (const q of this.list) {
      if (q.age < 0) continue;
      const u = q.age / q.life, r = q.r0 + (q.r1 - q.r0) * (1 - Math.pow(1 - u, 2.6)), k = q.k * Math.pow(1 - u, 1.5);
      ring(p, q.x, q.y + 1, r + 1.5, SY, k, dark, { n: 1, half, seed: q.seed, wob: 1.2 });
      ring(p, q.x, q.y, r, SY, k, bright, { n: 1, half, seed: q.seed, wob: 1.2 });
    }
  }
}

// a blob of lava in flight: s 1 a fleck, 2 a clot, 3 and 4 a bead with a dark skin and a white-hot side, cooling as it goes
function blob(p, x, y, vx, vy, s, C, a, heat) {
  const sp = Math.hypot(vx, vy) || 1, ux = vx / sp, uy = vy / sp, tail = Math.min(4 + s * 1.5, sp * 0.012);
  const body = heat > 0.6 ? C[6] : heat > 0.32 ? C[5] : C[4];
  if (tail >= 1) p.line(x - ux * (tail + 1), y - uy * (tail + 1), x - ux, y - uy, (u) => (u < 0.4 ? C[2] : u < 0.75 ? C[3] : C[4]), a);
  if (s >= 3) {
    const r = s > 3 ? 3.3 : 2.3;
    p.circle(x, y, r + 0.9, C[1], a);
    p.circle(x + 0.2, y + 0.25, r, C[3], a);
    p.circle(x - 0.2, y - 0.2, r * 0.7, body, a);
    p.dot(x - r * 0.4, y - r * 0.45, C[7], a);
  } else if (s >= 2) {
    p.circle(x, y, 2, C[1], a);
    p.circle(x, y, 1.2, body, a);
    p.dot(x - 0.5, y - 0.5, heat > 0.5 ? C[7] : C[6], a);
  } else {
    p.dot(x + 0.5, y + 0.5, C[2], a);
    p.dot(x, y, body, a);
  }
}

// black smoke: soft dark puffs that swell, rise on a slowing push and thin away, with no lit cap, since nothing lights it
export class Soot {
  constructor() { this.list = []; }
  add(x, y, vx, vy, r0, r1, life, a = 0.5) { this.list.push({ x, y, vx, vy, r0, r1, life, max: life, a }); }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const m = this.list[i];
      if ((m.life -= dt) <= 0) { this.list.splice(i, 1); continue; }
      m.vx -= m.vx * 1.8 * dt;
      m.vy -= m.vy * 1.2 * dt + 5 * dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
    }
  }
  draw(p) {
    for (const m of this.list) {
      const age = 1 - m.life / m.max, r = m.r0 + (m.r1 - m.r0) * (1 - Math.pow(1 - age, 2)), a = m.a * Math.min(1, age / 0.1) * Math.pow(1 - age, 1.2);
      if (a < 0.01) continue;
      p.disc(m.x, m.y, r, SOOT[0], (d) => Math.min(1, a * 1.5) * (1 - d * d * d));
      p.disc(m.x - r * 0.2, m.y - r * 0.3, r * 0.6, SOOT[1], (d) => a * 0.7 * (1 - d) * (1 - d));
    }
  }
}

// a fat bubble on the boil: a dome swelling out of the surface, lit on top, darkest low on the shaded side, flat on no layer
export function bubble(p, b, C) {
  const g = b.age / b.life, r = b.r * (0.35 + 0.65 * ease.outCubic(g)) * (1 + 0.14 * smooth(0.72, 1, g)), h = r * (0.65 + 0.55 * g), low = r * SY;
  p.shade(b.x - r - 1, b.y - h - 1, b.x + r + 1, b.y + low + 1, (x, y, out) => {
    const dx = (x - b.x) / r, dy = (y - b.y) / (y < b.y ? h : low), d = dx * dx + dy * dy;
    if (d > 1) return;
    const lit = -dx * 0.55 - dy * 0.8;
    if (d > 0.55) out.c = lit > 0.4 ? C[3] : lit > -0.1 ? C[2] : C[1];
    else out.c = lit > 0.55 ? C[7] : lit > 0.22 ? C[6] : lit > -0.1 ? C[4] : C[3];
  });
}

export class Blobs extends Drops {
  draw(p, C, layer) {
    for (const d of this.list) {
      if (d.delay > 0 || (layer === "back" && d.z >= 0) || (layer === "front" && d.z < 0)) continue;
      const x = d.x, y = d.z * this.sy - d.h;
      blob(p, x, y, d.vx, d.vz * this.sy - d.vh, d.s, C, Math.min(1, d.life / 0.2), 1 - (d.max - d.life) / 1.3);
      p.glow(x, y, 3 + d.s, C[5], 0.08 + 0.05 * d.s);
    }
  }
}

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), S = o.seed;
  const BRIGHT = [0, 0, 0, 0, C[5], C[6], C[7]], DARK = [0, 0, 0, 0, C[2], C[1], C[1]];
  const ps = new Particles({ rng: R, sparks: [C[7], C[6], C[5], C[3]] }), lights = new Lights(), swells = new Swells(), soot = new Soot();
  const plinks = [], pops = [], bubbles = [];
  const V0 = Math.sqrt(2 * G * HMAX);
  let t = 0;
  const drops = new Blobs({
    sy: SY,
    g: G,
    onLand: (d) => {
      // it's a liquid landing in a liquid: a fleck, a ripple, and it's gone
      const y = d.z * SY;
      if (END - t < 0.35) return;
      plinks.push({ x: d.x, y, s: d.s, age: 0 });
      if (d.s > 1) swells.add(d.x, y, 1, 3 + d.s * 2.6, 0.26 + d.s * 0.05, 0.7);
      if (d.s > 2 && !d.small)
        for (let i = 0; i < d.s; i++) {
          const a = R.range(0, TAU), v = R.range(14, 42);
          drops.add({ x: d.x, z: d.z, h: 0.5, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: R.range(50, 110), s: 1, small: true, life: 1 });
        }
    },
  });
  // how far out the surface is stirred
  const stirR = (tt) => 26 + 18 * smooth(0, ERUPT, tt) + 16 * ease.outCubic(clamp((tt - ERUPT) / 0.7));
  const boil = (x, y, r, life) => { if (END - t > life + 0.45) bubbles.push({ x, y, r, age: 0, life, vx: (x / 40) * R.range(4, 12), vy: (y / 24) * R.range(2, 7) }); };
  // how tall the column stands: a fast blast, surging while it holds, slumping when the pressure goes
  const top = (tt) => {
    if (tt < ERUPT || tt > GONE) return 0;
    return HMAX * ease.outCubic(clamp((tt - ERUPT) / 0.26)) * (0.92 + 0.08 * noise(tt * 2.6, S)) * (1 - ease.inQuad(clamp((tt - FALL) / (GONE - FALL))));
  };
  const head = (tt) => smooth(ERUPT + 0.06, ERUPT + 0.26, tt) * (1 - smooth(FALL + 0.06, FALL + 0.34, tt));
  const spurt = (tt) => {
    let h = 0;
    for (const [s0, hs] of SPURTS) h = Math.max(h, hs * Math.sin(Math.PI * clamp((tt - s0) / 0.2)));
    return h;
  };
  const done = new Set(), once = (key, at) => !done.has(key) && t >= at && done.add(key);
  const emit = (rate, dt) => R.chance(Math.min(1, rate * dt));
  // nothing may outlive the effect
  const life = (a, b) => Math.min(R.range(a, b), END - t - 0.04);
  const smoke = (x, y, vx, vy, lo, hi, size) => { if (END - t > 0.3) soot.add(x, y, vx, vy, size * 0.8, size * 2.4, life(lo, hi)); };

  // the column: a white-hot core banded out through orange to a dark skin, shadowed on the right; strands run up it in
  // jet time and dark skins ride up with them; it spreads as it rises, its sides ragged and running, light all the way up
  function column(p, H, thin) {
    if (H < 1) return;
    const tau = (h) => (V0 - Math.sqrt(Math.max(0, V0 * V0 - 2 * G * Math.min(h, HMAX * 0.96)))) / G;
    const ramp = [C[7], C[6], C[5], C[4], C[3], C[2], C[1]];
    p.shade(-46, -H - 2, 46, 2, (x, y, out) => {
      const h = -y, v = clamp(h / H), sway = noise(t * 1.7 + h * 0.017, S + 5) * 4.5 * v;
      const rag = noise2(h * 0.13 - t * 8, x < sway ? 3 : 7, S + 6) * (1 + 2.8 * v);
      const w = (11 + 15 * Math.pow(v, 1.8)) * thin * Math.sqrt(1 - Math.pow(v, 7)) + rag * (1 - v * v * 0.6), band = noise2(h * 0.045 - t * 2.6, 1, S + 7) * 0.18;
      const q = (x - sway) / Math.max(1, w) + band * (1 - v), aq = Math.abs(q);
      if (aq > 1) return;
      const X = Math.floor(x), streak = noise2(X * 0.9 + 0.3, (tau(h) - t) * 10, S), skin = noise2(Math.floor((x + 60) / 3) * 1.7, (tau(h) - t) * 4.5, S + 1);
      let lvl = aq < 0.13 ? 0 : aq < 0.28 ? 1 : aq < 0.46 ? 2 : aq < 0.64 ? 3 : aq < 0.8 ? 4 : aq < 0.92 ? 5 : 6;
      if (q > 0.25) lvl++;
      if (streak > 0.3) lvl--;
      if (skin < -0.42) lvl += 3;
      out.c = ramp[clamp(lvl, 0, 6)];
    });
    p.glowLine(0, 0, 0, -H, 20 + 12 * thin, C[5], 0.1 * thin);
  }

  // the fountain: ribbons of rock thrown off the head that arc out and down, fat at the top, tearing into clots as they fall.
  // Uneven on purpose: a tidy ring of them reads as a palm tree. far 1 draws the ones behind the column, 0 the ones in front
  const arc = (i) => {
    const a = (i / ARCS) * TAU + 0.5 + (rand(i, S + 24) - 0.5) * 0.7;
    return { c: Math.cos(a), s: Math.sin(a), reach: 34 + 62 * rand(i, S + 25), drop: 0.34 + 0.46 * rand(i, S + 26), lift: 6 + 26 * rand(i, S + 27), fat: 0.65 + 0.8 * rand(i, S + 30), rate: 1.6 + rand(i, S + 28), ph: rand(i, S + 29) * 9 };
  };
  const arcPt = (A, H, k, u) => [A.c * (9 + A.reach * k * u), -H + 3 + A.s * A.reach * k * SY * u - A.lift * 4 * u * (1 - u) + A.drop * H * k * u * u];
  function arcs(p, H, k, far) {
    for (let i = 0; i < ARCS; i++) {
      const A = arc(i);
      if (A.s < 0 !== (far === 1)) continue;
      const end = 0.82 + 0.3 * noise(t * 2.1 + i, S + 41), STEPS = 12;
      for (let pass = 0; pass < 2; pass++)
        for (let j = 0; j < STEPS; j++) {
          const u0 = (j / STEPS) * end, u1 = ((j + 1) / STEPS) * end, [x0, y0] = arcPt(A, H, k, u0), [x1, y1] = arcPt(A, H, k, u1), g = noise2(u0 * 6 - t * A.rate * 4.5 + A.ph, i * 3.3, S + 42);
          if (u0 > 0.32 && g > 0.62 - u0 * 0.72) continue; // torn through
          const w = ((1 - u0) * (1 - u0) * 8.5 + 1.4) * A.fat * Math.min(1, 0.4 + k);
          if (pass === 0) p.beam(x0, y0, x1, y1, w + 1.6, C[1]);
          else p.beam(x0, y0, x1, y1, w, g > 0.14 ? C[5] : g > -0.26 ? C[4] : C[3]);
          if (pass === 1 && g > 0.3 && u0 < 0.55) p.line(x0, y0, x1, y1, C[6]);
        }
    }
  }

  // the head: rock boiling over the top and sheeting back round the column in heavy streaks, dark underneath, bright on
  // top
  function moltenHead(p, H, k, back) {
    if (k <= 0.01 || H < 4) return;
    if (back) arcs(p, H, k, 1);
    if (back) return;
    arcs(p, H, k, 0);
    // a lumpy mass boiling at the top of the column, its edge heaving, lit from the upper left
    const rx = 21 * k, ry = 20 * k, cy = -H + 3;
    p.shade(-rx * 1.5, cy - ry * 1.5, rx * 1.5, cy + ry * 1.5, (x, y, out) => {
      const nx = x / rx, ny = (y - cy) / ry, a = Math.atan2(ny, nx), c = Math.cos(a), s = Math.sin(a);
      const d = Math.hypot(nx, ny) / (1 + 0.3 * noise(c * 2.2 + s * 1.7 + t * 2.4, S + 51) + 0.16 * noise(c * 5 + s * 6 - t * 3.1, S + 52));
      if (d > 1) return;
      const l = -nx * 0.55 - ny * 0.75 + noise2(x * 0.15 + t * 1.6, y * 0.2 - t * 2.5, S + 53) * 0.8;
      out.c = d > 0.87 ? C[1] : l > 0.62 ? C[6] : l > 0.2 ? C[5] : l > -0.22 ? C[4] : l > -0.6 ? C[3] : C[2];
    });
    // clots turning over its rim
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + t * (i % 2 ? 1.3 : -1.1), x = Math.cos(a) * rx * 1.02, y = cy + Math.sin(a) * ry * 1.02 + noise(t * 3 + i, S + 9) * 2.5, r = (2.2 + 2.6 * rand(i, S + 2)) * k;
      p.circle(x + r * 0.15, y + r * 0.25, r + 0.9, C[1]);
      p.circle(x, y, r, C[4]);
      p.circle(x - r * 0.25, y - r * 0.3, r * 0.5, C[6]);
    }
    if (!back) p.glow(0, -H - 2, 44, C[5], 0.3 * k);
  }

  const update = (dt) => {
    t += dt;
    const H = top(t), hk = head(t), k = clamp(t / ERUPT);
    // coming to the boil: bubbles swell and burst all over the patch, faster, fatter and wider, the first smoke lifting
    if (t < ERUPT && emit(18 + 70 * k * k, dt)) {
      const a = R.range(0, TAU), far = Math.sqrt(R.next()), r = 3 + far * (16 + 32 * k);
      boil(Math.cos(a) * r, Math.sin(a) * r * SY, R.range(3.4, 5.5) + 5.5 * k * (1 - far * 0.6), R.range(0.28, 0.56));
    }
    if (t < ERUPT && emit(1.2 + 3 * k, dt)) swells.add(0, 0, 14 + 10 * k, 36 + 28 * k, 0.6, 0.6 + 0.3 * k);
    for (const [s0, hs] of SPURTS)
      if (once("spurt" + s0, s0 + 0.08))
        for (let i = 0; i < 4 + Math.round(hs / 4); i++) {
          const a = R.range(0, TAU), v = R.range(12, 46);
          drops.add({ x: 0, z: 0, h: hs * 0.8, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: R.range(30, 110), s: R.chance(0.3) ? 2 : 1 });
        }
    if (once("erupt", ERUPT)) {
      // the blast: light, a slam across the surface, rock flung high
      lights.add(0, -30, 80, C[5], 0.8, 0.6);
      lights.add(0, -6, 36, C[7], 0.8, 0.12);
      swells.add(0, 0, 9, 84, 1.05, 1.4);
      swells.add(0, 0, 5, 56, 0.9, 1, 0.12);
      for (let i = 0; i < 46; i++) {
        const a = R.range(0, TAU), v = R.range(30, 130);
        drops.add({ x: Math.cos(a) * 5, z: Math.sin(a) * 5, h: R.range(3, 14), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: R.range(170, 400), s: R.chance(0.1) ? 4 : R.chance(0.22) ? 3 : R.chance(0.45) ? 2 : 1, delay: R.range(0, 0.12) });
      }
      for (let i = 0; i < 26; i++) {
        const a = R.range(0, TAU), v = R.range(70, 230);
        ps.spawn(P.SPARK, Math.cos(a) * 5, -R.range(2, 14), Math.cos(a) * v, Math.sin(a) * v * SY - R.range(60, 200), R.range(0.3, 0.7), 0, 1, R.range(0, 0.08));
      }
    }
    // holding: the head sheds blobs that rain down round the column, sparks and embers fly, black smoke pours off the top
    if (hk > 0) {
      if (emit(26 * hk, dt)) {
        const a = R.range(0, TAU), v = R.range(14, 84);
        drops.add({ x: R.range(-14, 14), z: R.range(-7, 7), h: H + R.range(-10, 4), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: R.range(-30, 110), s: R.chance(0.08) ? 4 : R.chance(0.14) ? 3 : R.chance(0.4) ? 2 : 1 });
      }
      if (emit(16 * hk, dt)) {
        const A = arc(R.int(0, ARCS - 1)), [x, y] = arcPt(A, H, hk, 0.82);
        drops.add({ x, z: A.s * A.reach * hk * 0.82, h: -y + A.s * A.reach * hk * 0.82 * SY, vx: A.c * R.range(30, 70), vz: A.s * R.range(30, 70), vh: R.range(-120, -30), s: R.chance(0.4) ? 3 : 2 });
      }
      if (emit(16 * hk, dt)) smoke(R.range(-18, 18), -H - R.range(16, 30), R.range(-26, 26), -R.range(30, 64), 0.9, 1.5, R.range(5, 9));
            if (emit(30 * hk, dt)) {
        const s = R.sign(), hh = R.range(10, H * 0.95);
        ps.spawn(P.SPARK, s * (6 + 12 * Math.pow(hh / H, 1.8)), -hh, s * R.range(20, 90), R.range(-60, 10), R.range(0.25, 0.55));
      }
      if (emit(14 * hk, dt)) ps.spawn(P.EMBER, R.range(-14, 14), -R.range(10, H), R.range(-14, 14), -R.range(30, 70), life(0.5, 1.1), C[6]);
      if (emit(2.2 * hk, dt)) swells.add(0, 0, 14, stirR(t) * R.range(1, 1.35), 0.8, 0.55);
      if (emit(30 * hk, dt)) {
        const a = R.range(0, TAU), r = R.range(13, stirR(t));
        boil(Math.cos(a) * r, Math.sin(a) * r * SY, R.range(3, 7.5), R.range(0.22, 0.44));
      }
    }
    if (once("collapse", FALL + 0.08)) {
      // the head falls apart: a heavy rain of blobs all at once
      for (let i = 0; i < 26; i++) {
        const a = R.range(0, TAU), v = R.range(18, 96);
        drops.add({ x: R.range(-10, 10), z: R.range(-5, 5), h: top(t) + R.range(-12, 6), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: R.range(-30, 90), s: R.chance(0.1) ? 4 : R.chance(0.16) ? 3 : R.chance(0.4) ? 2 : 1, delay: R.range(0, 0.2) });
      }
      for (let i = 0; i < 6; i++) smoke(R.range(-12, 12), -top(t) + R.range(-8, 8), R.range(-24, 24), -R.range(14, 32), 0.7, 1, R.range(4, 7));
    }
    // dying: the vent still spits, and the boil settles down until the surface is just lava again
    if (t > GONE && emit(30 * (1 - smooth(GONE, END - 0.5, t)), dt)) {
      const a = R.range(0, TAU), r = R.range(2, 38);
      boil(Math.cos(a) * r, Math.sin(a) * r * SY, R.range(2.6, 6) * (1 - 0.4 * smooth(GONE, END, t)), R.range(0.22, 0.4));
    }
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if ((b.age += dt) < b.life) continue;
      bubbles.splice(i, 1);
      // it bursts: a ring of flecks, a ripple, a few drops thrown up
      pops.push({ x: b.x, y: b.y - b.r * 0.4, r: b.r, age: 0 });
      swells.add(b.x, b.y, 1, 3 + b.r * 1.8, 0.3, 0.75);
      const z = b.y / SY;
      if (b.r > 3.4 && END - t > 0.6) for (let j = 0; j < 3; j++) drops.add({ x: b.x, z, h: 2, vx: R.range(-30, 30), vz: R.range(-18, 18), vh: R.range(50, 130), s: 1, small: true, life: 1 });
    }
    for (let i = pops.length - 1; i >= 0; i--) if ((pops[i].age += dt) > 0.13) pops.splice(i, 1);
    for (let i = plinks.length - 1; i >= 0; i--) if ((plinks[i].age += dt) > 0.12) plinks.splice(i, 1);
    drops.update(dt);
    swells.update(dt);
    soot.update(dt);
    ps.update(dt);
    lights.update(dt);
  };

  // The last part starts where the first ended: simulating there draws nothing, so it matches frame for frame.
  if (o.part === "out") for (let i = 0, n = Math.round(SPLIT / STEP); i < n; i++) update(STEP);

  return {
    update,
    drawBack(p) {
      swells.draw(p, BRIGHT, DARK, -1);
      moltenHead(p, top(t), head(t), true);
      drops.draw(p, C, "back");
    },
    draw(p) {
      const H = top(t), hk = head(t), k = clamp(t / ERUPT), thin = smooth(ERUPT, ERUPT + 0.1, t) * (1 - 0.6 * smooth(FALL, GONE, t));
      swells.draw(p, BRIGHT, DARK, 1);
      if (t < ERUPT) p.glow(0, -4, 34 + 26 * k, C[5], 0.03 + 0.09 * k);
      for (const b of [...bubbles].sort((a, c) => a.y - c.y)) bubble(p, b, C);
      for (const q of pops) {
        const g = q.age / 0.13, n = q.r > 4 ? 8 : 6, far = q.r * (0.8 + 1.1 * ease.outCubic(g));
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + q.r;
          p.dot(q.x + Math.cos(a) * far, q.y + Math.sin(a) * far * 0.8 - g * 2, g < 0.5 ? C[6] : C[3]);
          p.dot(q.x + Math.cos(a) * (far + 1), q.y + Math.sin(a) * (far + 1) * 0.8 - g * 2 + 1, C[1]);
        }
      }
      for (const q of plinks) {
        const g = q.age / 0.12;
        p.dot(q.x, q.y, g < 0.5 ? C[7] : C[4]);
        if (q.s > 1) p.line(q.x, q.y - 1, q.x, q.y - 1 - 3 * (1 - g), g < 0.5 ? C[6] : C[3]);
      }
      // spurts while it builds and sputters as it dies: a short jet with a bead on top
      const sp = spurt(t);
      if (sp > 1 && H < 1) {
        p.shade(-3, -sp - 1, 3, 0, (x, y, out) => {
          const q = x / (1.4 + 1.1 * (1 + y / sp));
          if (Math.abs(q) > 1) return;
          out.c = q < -0.55 ? C[2] : q < -0.1 ? C[6] : q < 0.4 ? C[7] : q < 0.75 ? C[5] : C[2];
        });
        p.circle(0, -sp, 2, C[2]);
        p.circle(0, -sp, 1.3, C[6]);
        p.glowLine(0, 0, 0, -sp, 8, C[5], 0.3);
      }
      column(p, H, thin);
      // the foot: rock boiling out round it
      if (hk > 0 || (H > 1 && t < GONE))
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU + t * 2, r = 8 + 3 * Math.sin(t * 5 + i * 1.7), x = Math.cos(a) * r * 1.3, y = Math.sin(a) * r * SY - 2, br = (2.4 + 2 * rand(i, S + 4)) * Math.max(hk, thin * 0.6);
          p.circle(x + br * 0.15, y + br * 0.3, br + 0.9, C[1]);
          p.circle(x, y, br, C[4]);
          p.circle(x - br * 0.25, y - br * 0.3, br * 0.55, C[6]);
        }
      moltenHead(p, H, hk, false);
      drops.draw(p, C, "front");
      // the blast's first two frames: a white-hot burst at the vent
      const f = (t - ERUPT) / 0.07;
      if (f >= 0 && f < 1) {
        p.circle(0, -6, 12 * (1 - f * 0.4), C[7]);
        p.ellipse(0, 0, 24, 24 * SY, (d) => (d < 0.6 ? C[7] : C[6]));
      }
      soot.draw(p);
      ps.draw(p);
      lights.draw(p);
      if (H > 1) p.glowLine(0, 0, 0, -H, 30, C[4], 0.16 * thin);
      p.glow(0, 0, 70, C[4], 0.14 * smooth(0, 0.3, t) * (1 - smooth(GONE, END - 0.4, t)));
    },
  };
}
