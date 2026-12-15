// Dark explosion (pixelfx 0.3.0, src/fx/shadow/dark-explosion.js, MIT; its pull and collapse burst adapted from Sprite Fusion's
// open-source black-hole, its sparks, rings and smoke from his explosion, MIT, Copyright (c) 2026 Hugo Duprez) from the
// moment it lets go: a game brings its own charge, here Black hole winding in. The heart hangs over a top-down floor
// instead of a side-on one, so its shock rings run the whole way round, the ring on the ground is an oval, and shards, smoke
// and dust go every way, the shards each landing on a row of their own. It plays in two parts, joined frame for frame, at twice the
// rate of the simulation, so the whole blast takes half as long as upstream's.
import { Particles, P, B, Rng, fit, sparkle, band, clamp, smooth, ease, noise, hex, TAU, WHITE, mix } from "../vendor/src/core/index.js";
import { VOID, Puffs, PK, halo, ringLight, ringFast, unlight, blackStar, shard } from "../vendor/src/fx/shadow/_lib.js";
import { GroundBits } from "./freeze.js";

export const meta = {
  name: "Dark explosion",
  desc: "A black star cuts across a violet-white flash, a black sphere burns at the rim, throws lit shards and smoke, then collapses.",
  size: [320, 320],
  origin: [160, 160],
  duration: 3,
  loop: false,
  fps: 30,
  options: { palette: VOID, seed: 6 },
};

// the game plays both parts at twice the rate they're recorded at: quicker, on half the frames. 1.6 and 1.4 are whole
// frames at 15 and 10 fps
export const SPLIT = 1.6;
export const PARTS = { in: { seconds: SPLIT }, out: { seconds: meta.duration - SPLIT } };

const STEP = 1 / 120, SY = 0.6, SMOKE = hex("#5d5468");

// a black sphere: as upstream, a void body, a white rim and pointed tongues of violet flame crawling round it
function sphere(p, C, r, t, heat) {
  if (r < 0.6) return;
  const E = r + 12 * heat + 2;
  p.shade(-E, -E, E, E, (x, y, out) => {
    const d = Math.sqrt(x * x + y * y);
    if (d > E) return;
    if (d < r - 0.5) {
      const e = r - d, ang = Math.atan2(y, x);
      if (e < 1.4 && Math.cos(ang - 0.8) > 0.55) return C[2];
      if (r > 8 && (x + r * 0.45) ** 2 + (y + r * 0.45) ** 2 < 1.6) return C[3];
      return C[0];
    }
    const e = d - (r - 0.5);
    if (e < 1) {
      out.c = Math.sin(Math.atan2(y, x) * 7 + t * 9) > -0.6 ? WHITE : C[7];
      out.k = 0.4;
      return;
    }
    // the further out, the lower the angle it's sampled at: tongues bend upward like flame
    const ang = Math.atan2(y + e * 0.6, x), top = Math.max(0, -Math.sin(ang));
    const a1 = ang - t * 0.9, a2 = ang + t * 1.7;
    const i1 = Math.round((a1 * 9) / TAU), i2 = Math.round((a2 * 15) / TAU);
    const T1 = Math.pow(0.5 + 0.5 * Math.cos(a1 * 9), 3) * (0.55 + 0.45 * noise(t * 7 + i1 * 3.7, 1));
    const T2 = Math.pow(0.5 + 0.5 * Math.cos(a2 * 15), 4) * (0.5 + 0.5 * noise(t * 11 + i2 * 5.1, 2));
    const h = heat * (0.3 + 0.95 * top) * (1.5 + 12 * Math.max(0, T1) + 6 * Math.max(0, T2));
    if (e > h + 1) return;
    const u = (e - 1) / h;
    out.c = u < 0.18 ? WHITE : u < 0.4 ? C[7] : u < 0.62 ? C[6] : u < 0.84 ? C[5] : C[4];
    out.a = u < 0.8 ? 1 : (1 - u) * 5;
    if (u < 0.6 && ((Math.floor(x) + Math.floor(y)) & 1) === 0) out.k = 0.25 * (1 - u);
  });
}

// where the shock meets the floor: its cross-section with the floor's plane, an oval racing out
function floorRing(p, C, r, back, FLOOR) {
  if (r.delay > 0 || !r.hot || r.th < 3) return;
  const q = r.life / r.max, rr = r.r0 + (r.r1 - r.r0) * (1 - q * q * q);
  if (rr <= FLOOR) return;
  const rf = Math.sqrt(rr * rr - FLOOR * FLOOR);
  band(p, 0, FLOOR, rf, SY, Math.max(1, 3 * q), Math.min(1, q * 1.5), [C[3], C[4], C[5], C[6]], (g) => (Math.sin(g) < 0) === back);
}

// look: size scales the blast, count its particles, smoke how long what it throws lasts, soot how much smoke it makes (shove
// how much of that rolls along the floor); rings how many shock rings it throws; burn and pop are when the sphere starts to
// collapse and goes, counted from the release; star and flash are their radii. By default, the full blast.
export const build = ({ size = 1, count = 1, smoke = 1, soot = 1, shove = 1, rings: shells = 3, burn: BURN = 1.1, pop: POP = 1.32, star = 60, flash = 36, split = 0 } = {}) => function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), FLOOR = 30 * size, RS = 16 * size, thin = Math.sqrt(size), many = (n) => Math.round(n * count);
  const ps = new Particles({ rng: R, sparks: [WHITE, C[7], C[6], C[5]] });
  const embers = new Particles({ rng: R, sparks: [C[7], C[6], C[5], C[4]] });
  const puffs = new Puffs({
    rng: R,
    flame: [WHITE, C[7], C[6], C[5], C[5], C[4], C[4], C[3], C[2]],
    soot: [mix(mix(C[3], C[1], 0.3), SMOKE, 0.45), mix(C[1], SMOKE, 0.3)],
    cap: mix(mix(C[4], C[2], 0.5), SMOKE, 0.4),
    rim: [C[6], C[5], C[4]],
  });
  const bits = new GroundBits(), lights = [], rings = [];
  let t = 0, released = false, collapsing = false, popped = false, acc = 0, dustAcc = 0, flick = 1;

  const sphereR = (tt) => {
    if (tt < BURN) return RS * ease.outBack(clamp(tt / 0.14), 2.4) * (1 + 0.06 * smooth(Math.min(0.3, BURN * 0.3), BURN, tt) + 0.02 * Math.sin(tt * 11));
    if (tt < POP) return RS * 1.08 * (1 - ease.inQuad((tt - BURN) / (POP - BURN)));
    return 0;
  };
  const starL = (tt) => (tt > 0.26 ? 0 : star * (1 - ease.inQuad(clamp((tt - 0.05) / 0.21))));
  const starRot = (tt) => 0.32 + tt * 2.2;
  // how hard the sphere lights what's round it: the rims of the smoke, the edges of the shards
  const burning = (tt) => (tt < BURN ? 1 : tt < POP ? 1.2 : Math.max(0, 1 - (tt - POP) / 0.35));
  const light = (x, y, r, c, k, life) => lights.push({ x, y, r, c, k, life, max: life });
  const rim = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];

  function release() {
    light(0, 0, 100 * size, C[4], 1.25, 0.85);
    light(0, 0, 86 * size, mix(C[6], WHITE, 0.5), 1.3, 0.22);
    rings.push({ r0: RS, r1: 104 * size, life: 0.46, max: 0.46, th: 3.6 * thin, hot: true, delay: 0 });
    if (shells > 1) rings.push({ r0: RS * 0.8, r1: 62 * size, life: 0.3, max: 0.3, th: 1.6 * thin, hot: true, delay: 0.02 });
    if (shells > 2) rings.push({ r0: RS, r1: 124 * size, life: 0.62, max: 0.62, th: 1.2 * thin, hot: false, delay: 0.07 });
    // shards of the void: big slivers tumbling out and raining onto the floor all round, fine splinters faster
    for (let i = 0, n = many(34), bigs = many(20); i < n; i++) {
      const big = i < bigs, a = R.range(0, TAU), [x, y] = rim(a, RS * 0.7), sp = (big ? R.range(80, 170) : R.range(130, 220)) * size;
      bits.add({ kind: B.SHARD, x, y: y - FLOOR, floor: FLOOR, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp * SY, vy: -R.range(60, 130) * size, g: 0.75 * size, drag: big ? 1.3 : 1.7, bounce: 0.35, life: R.range(1.6, 2.6) * smoke, a: R.range(0, TAU), va: R.range(-16, 16), s: (big ? R.range(6, 11) : R.range(3, 4.5)) * thin });
    }
    for (let i = 0, n = many(84); i < n; i++) {
      const a = R.range(0, TAU), [x, y] = rim(a, RS * 0.8), sp = R.range(120, 235) * size;
      ps.spawn(P.SPARK, x, y, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.2, 0.7));
    }
    for (let i = 0, n = many(28); i < n; i++) {
      const a = R.range(0, TAU), [x, y] = rim(a, RS * 0.9), sp = R.range(30, 130) * size;
      embers.spawn(P.EMBER, x, y, Math.cos(a) * sp, Math.sin(a) * sp - 24 * size, R.range(1.3, 2.5) * smoke);
    }
    for (let i = 0, n = many(24 * soot); i < n; i++) {
      const a = R.range(0, TAU), [x, y] = rim(a, RS * 0.9), sp = R.range(15, 70) * size;
      puffs.spawn(PK.SOOT, x, y, Math.cos(a) * sp, Math.sin(a) * sp * 0.8 - 8 * size, R.range(2, 2.8) * smoke, R.range(7, 12) * size, R.range(0.02, 0.3));
    }
    // the shock flattens on the floor and shoves smoke out along it, all round
    for (let i = 0, n = many(16 * shove); i < n; i++) {
      const a = (i / n) * TAU + R.range(-0.2, 0.2), d = R.range(16, 40) * size, sp = R.range(50, 120) * size;
      puffs.spawn(PK.SOOT, Math.cos(a) * d, FLOOR + Math.sin(a) * d * SY, Math.cos(a) * sp, Math.sin(a) * sp * SY, R.range(1.6, 2.4) * smoke, R.range(5, 9) * size, R.range(0.08, 0.2));
    }
    for (let i = 0, n = many(10); i < n; i++) {
      const a = -Math.PI / 2 + R.range(-1.6, 1.6), [x, y] = rim(a, RS), sp = R.range(30, 80) * size;
      puffs.spawn(PK.FLAME, x, y, Math.cos(a) * sp, Math.sin(a) * sp - 30 * size, R.range(0.3, 0.6), R.range(2, 3.6) * thin, 0, R.chance(0.5));
    }
  }

  function pop() {
    light(0, 0, 56 * size, WHITE, 0.9, 0.18);
    light(0, 0, 120 * size, C[5], 0.8, 0.5);
    rings.push({ r0: 2, r1: 40 * size, life: 0.28, max: 0.28, th: 2 * thin, hot: true, delay: 0 });
    for (let i = 0, n = many(26); i < n; i++) {
      const a = R.range(0, TAU), sp = R.range(120, 250) * size;
      ps.spawn(P.SPARK, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.2, 0.6));
    }
    for (let i = 0, n = many(14); i < n; i++) {
      const a = R.range(0, TAU), sp = R.range(20, 90) * size;
      embers.spawn(P.EMBER, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp - 16 * size, R.range(0.9, 1.6) * smoke);
    }
    for (let i = 0, n = many(10 * soot); i < n; i++) {
      const a = R.range(0, TAU), sp = R.range(20, 70) * size;
      puffs.spawn(PK.SOOT, Math.cos(a) * 3, Math.sin(a) * 3, Math.cos(a) * sp, Math.sin(a) * sp - 8 * size, R.range(1.1, 1.7) * smoke, R.range(3, 6) * size, R.range(0, 0.08));
    }
    for (const q of [...embers.list, ...puffs.list]) {
      const dx = q.x, dy = q.y, d = Math.hypot(dx, dy) || 1, f = 90 * size * Math.max(0, 1 - d / (70 * size));
      q.vx += (dx / d) * f;
      q.vy += (dy / d) * f - f * 0.3;
    }
    // what's left of it thins away as a wisp of smoke: a column read as a lone ball drifting off a top-down floor
    for (let i = 0, n = many(7 * soot); i < n; i++) puffs.spawn(PK.SOOT, R.range(-8, 8) * size, R.range(-6, 6) * size, R.range(-14, 14) * size, -R.range(10, 26) * size, R.range(0.8, 1.1) * smoke, R.range(3.5, 6) * size, R.range(0.02, 0.14));
  }

  function update(dt) {
    t += dt;
    flick = 0.88 + 0.12 * Math.sin(t * 37) * Math.sin(t * 23);
    if (!released) {
      released = true;
      release();
    }
    // the sphere burns: flame licks off its rim, the odd spark and ember
    if (t < BURN) {
      const sr = sphereR(t);
      for (acc += dt * 34 * count; acc > 1; acc--) {
        const a = -Math.PI / 2 + R.gauss() * 1.1, [x, y] = rim(a, sr + 1), sp = R.range(10, 35) * size;
        puffs.spawn(PK.FLAME, x, y, Math.cos(a) * sp, Math.sin(a) * sp - R.range(10, 30) * size, R.range(0.25, 0.45), R.range(1.2, 2.2) * thin, 0, R.chance(0.2));
      }
      if (R.chance(dt * 10)) {
        const a = -Math.PI / 2 + R.range(-1.4, 1.4), [x, y] = rim(a, sr * 0.9);
        puffs.spawn(PK.SOOT, x, y, Math.cos(a) * 20, -R.range(15, 35), R.range(1.2, 1.7), R.range(5, 9));
      }
      if (R.chance(dt * 8)) {
        const a = R.range(0, TAU), [x, y] = rim(a, sr), sp = R.range(110, 200);
        ps.spawn(P.SPARK, x, y, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.2, 0.5));
      }
      if (R.chance(dt * 7)) {
        const a = -Math.PI / 2 + R.range(-1.2, 1.2), [x, y] = rim(a, sr);
        embers.spawn(P.EMBER, x, y, Math.cos(a) * 30, -R.range(20, 50), R.range(0.9, 1.6));
      }
    }
    // the collapse: the sphere draws its own flame back in, streaks race to the heart
    if (t >= BURN && !collapsing) {
      collapsing = true;
      for (let i = 0, n = many(14); i < n; i++) {
        const a = R.range(0, TAU), D = R.range(26, 48) * size, T = R.range(0.14, 0.2), v = (D * 3) / (Math.exp(3 * T) - 1);
        ps.spawn(P.STREAK, Math.cos(a) * D, Math.sin(a) * D, -Math.cos(a) * v, -Math.sin(a) * v, T, R.chance(0.5) ? WHITE : C[6]);
      }
    }
    if (collapsing && !popped) pull(dt);
    if (t >= POP && !popped) {
      popped = true;
      pop();
    }
    // the shock reaches the floor: dust rolls out under the ring
    for (const r of rings) {
      if (r.delay > 0 || !r.hot || r.th < 3) continue;
      const rr = r.r0 + (r.r1 - r.r0) * (1 - Math.pow(r.life / r.max, 3)), rf = rr > FLOOR ? Math.sqrt(rr * rr - FLOOR * FLOOR) : 0;
      if (rf > 0)
        for (dustAcc += dt * 90 * count; dustAcc > 1; dustAcc--) {
          const g = R.range(0, TAU), sp = R.range(20, 50) * size;
          ps.spawn(P.DUST, Math.cos(g) * rf, FLOOR + Math.sin(g) * rf * SY, Math.cos(g) * sp, Math.sin(g) * sp * SY - R.range(2, 8), R.range(0.4, 0.8), mix(C[2], C[3], R.next()), R.range(1.5, 3));
        }
    }
    for (const a of [lights, rings])
      for (let i = a.length - 1; i >= 0; i--) {
        const q = a[i];
        if (q.delay > 0) q.delay -= dt;
        else if ((q.life -= dt) <= 0) a.splice(i, 1);
      }
    bits.update(dt);
    for (const b of bits.list) {
      // a shard that comes to rest lies flat on the floor
      if (b.rest && !b.flat) {
        b.flat = true;
        b.a = Math.round(b.a / Math.PI) * Math.PI + R.range(-0.2, 0.2);
        b.y = -1;
      }
      // and once it has lain a while, it dissolves into a wisp
      if (b.life < 0.45 && !b.wisp) {
        b.wisp = true;
        puffs.spawn(PK.SOOT, b.x, b.y + b.floor - 1, R.range(-4, 4), -R.range(8, 16), R.range(0.6, 0.9), R.range(1.4, 2.4));
      }
    }
    puffs.update(dt);
    ps.update(dt);
    embers.update(dt);
  }

  // the sphere's own flame falling back in as it collapses
  function pull(dt) {
    for (const q of puffs.list) {
      if (q.delay > 0) continue;
      const d = Math.hypot(q.x, q.y) || 1, w = q.k === PK.FLAME ? 1 : 0.35, reach = 64 * size;
      if (d > reach) continue;
      const f = (1.4e6 * size * size / (d * d + 9)) * Math.min(1, (reach - d) / (16 * size)) * w * dt;
      q.vx += (-q.x / d - (q.y / d) * 0.6) * f;
      q.vy += (-q.y / d + (q.x / d) * 0.6) * f;
      const v = Math.hypot(q.vx, q.vy);
      if (v > 200) (q.vx *= 200 / v), (q.vy *= 200 / v);
    }
  }

  const layer = {
    drawBack(p) {
      const k = burning(t);
      for (const r of rings) floorRing(p, C, r, true, FLOOR);
      puffs.draw(p, PK.SOOT, { x: 0, y: 0, k: k * flick, reach: 84 * size });
      ps.draw(p, "back");
      if (k > 0) p.glow(0, FLOOR * 0.5, 74 * size, C[4], 0.24 * Math.min(1, k) * flick);
    },
    draw(p) {
      const sr = sphereR(t), k = burning(t), L = starL(t);
      for (const r of rings) floorRing(p, C, r, false, FLOOR);
      // the release: a violet-white flash with a black star cut across it
      const fu = t / 0.12;
      if (fu < 1) {
        const r = flash * (1 - 0.3 * fu);
        p.circle(0, 0, r + 1.5, C[5], 1.2 - fu);
        p.circle(0, 0, r, fu < 0.35 ? WHITE : C[6], 1.1 - fu);
        if (fu < 0.6) p.circle(0, 0, r * 0.62, WHITE);
      }
      // the shock rings in the air
      for (const r of rings) {
        if (r.delay > 0) continue;
        const q = r.life / r.max, rr = r.r0 + (r.r1 - r.r0) * (1 - q * q * q), th = Math.max(1, r.th * q + 0.4);
        ringFast(p, 0, 0, rr, th, (v) => (r.hot ? (v > 0.6 ? WHITE : v > 0.3 ? C[6] : C[5]) : v > 0.5 ? C[5] : C[4]), Math.min(1, q * 1.6));
        if (r.hot) ringLight(p, 0, 0, rr, 4 * thin, C[5], 0.4 * q);
      }
      sphere(p, C, sr, t, (t < BURN ? 1 : 1 + 0.5 * clamp((t - BURN) / (POP - BURN))) * thin);
      // the black star, burning at the edge where its arms leave the flash
      const star = L > 0 ? blackStar(0, L, starRot(t), 0.5, 0.4) : null;
      if (star) {
        const fr = t < 0.12 ? flash * (1 - 0.3 * (t / 0.12)) + 1.5 : 0, cut = Math.max(fr, sr);
        star.draw(p, C[0], t < 0.1 ? C[5] : C[4], (x, y) => x * x + y * y < cut * cut);
      }
      puffs.draw(p, PK.FLAME);
      for (const b of bits.list) shard(p, { ...b, y: b.y + b.floor }, C, 0, 0, Math.min(1, k) * 0.9);
      ps.draw(p, "front");
      embers.draw(p, "front");
      // the pop as it goes: a glint and a last hard light
      const pu = (t - POP) / 0.2;
      if (pu >= 0 && pu < 1) sparkle(p, 0, 0, 12 * thin * (1 - pu), C[6], C[5], 0.7 * (1 - pu));
      // light: the blast's flare and the sphere's corona; then black takes its light back
      for (const l of lights) {
        const q = l.life / l.max;
        p.glow(l.x, l.y, l.r * (0.55 + 0.45 * q), l.c, l.k * q * q);
      }
      if (sr > 1) {
        halo(p, 0, 0, sr - 0.5, sr + 16 * size, C[6], 0.5 * flick * Math.min(1, k));
        p.glow(0, 0, sr + 54 * size, C[4], 0.5 * flick * Math.min(1, k));
      }
      if (sr > 1) unlight(p, -sr - 1, -sr - 1, sr + 1, sr + 1, (x, y) => x * x + y * y < (sr - 0.5) ** 2);
      if (star) star.unlight(p);
    },
  };

  // The last part starts where the first ended: simulating there draws nothing, so it matches frame for frame.
  if (o.part === "out") for (let i = 0, n = Math.round(split / STEP); i < n; i++) update(STEP);
  return { update, ...layer };
};

export const create = build({ split: SPLIT });
