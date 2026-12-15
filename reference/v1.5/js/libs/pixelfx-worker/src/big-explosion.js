// Top-down adaptation of vendored Big explosion (MIT, its blast recipe after Sprite Fusion's open-source explosion by
// Hugo Duprez). The column and the mushroom stand as they did; everything on the ground leaves upstream's floor line
// for a plane tilted to SY: the shock ring and the scorch are ovals, dust rolls out all round, and what is thrown up
// lands anywhere on the plane, its own row of the ground kept in `floor` and its speed across the ground in `vz`.
// It plays in two parts so the slow end of the cloud costs half the frames.
// A game plays this over its characters and Big explosion pit (the pit's own file) under them: both run this one
// simulation, so with the same seed the brands of the blast land where the fires of the pit start. Each draws its half.
import { Particles, Lights, Blazes, P, PF, B, Rng, fit, band, flare, smooth, ease, noise2, clamp, TAU, WHITE, hex, mix } from "../vendor/src/core/index.js";
import { stone, fireRamp, heatRamp, drawPs, draft, cull, rock, glowDome, pool, trail, Plume, Column } from "../vendor/src/fx/explosions/_lib.js";
import { GroundBits } from "./freeze.js";

export const meta = {
  name: "Big explosion",
  desc: "A huge ground blast in three beats, seen from above: a white dome, a rolling fireball that climbs into a mushrooming smoke column, heavy rocks, and fires left burning all round.",
  size: [360, 386],
  origin: [180, 262],
  duration: 7.2,
  loop: false,
  fps: 30,
  options: { palette: ["#4a1712", "#c9281f", "#f2561d", "#ff8a2a", "#ffc23d", "#ffe26b", "#fff3a6", "#ffffff"], stone: "#57493f", seed: 11 },
};

// the blast and the rising fireball; after it only the cloud climbs and thins
export const SPLIT = 2;
export const PARTS = { in: { seconds: SPLIT }, out: { seconds: meta.duration - SPLIT } };

const STEP = 1 / 120, SY = 0.6, RAD = 30, POWER = 1.45, EARTH = 1.6;
const SOOT = hex("#0d0a12"), SOOT2 = hex("#17121d");
// the plume's smoke, lit on top to sooty underneath
const SM = ["#83777f", "#6e6470", "#575060", "#3f3947", "#29242f"].map(hex);
// three detonations, a beat apart, climbing as they go
const BLASTS = [
  { t: 0, x: 0, y: -9, rad: RAD, power: POWER, main: true },
  { t: 0.13, x: -17, y: -30, rad: 17, power: 0.9 },
  { t: 0.25, x: 15, y: -46, rad: 15, power: 0.8 },
];

// A hemisphere of white-hot air standing on the plane at row y: a half disc above its oval foot.
export function dome(p, F, r, k, y = 0) {
  const e = 1.4 / r;
  p.shade(-r - 1.5, y - r - 1.5, r + 1.5, y + r * SY + 1.5, (px, py) => {
    const dy = py - y, d = Math.hypot(px, dy > 0 ? dy / SY : dy) / r;
    if (d > 1 + e) return;
    return d > 1 ? F[2] : d > 0.8 ? (k > 0.45 ? F[6] : F[5]) : d > 0.5 ? (k > 0.45 ? WHITE : F[6]) : k > 0.2 ? WHITE : F[6];
  });
}

// Upstream's scorch on the plane, its edge ragged and its heat in patches: a burn that glows white-hot and cools through
// the heat ramp to soot, thin veins holding their glow twice as long. Blended, so it fades without a dither.
export function scorch(p, HR, t, rx0, cool, fade) {
  const rx = rx0 * Math.min(1, t / 0.08), ry = rx * SY, n = HR.length;
  if (fade <= 0 || rx < 1) return;
  const burn = Math.pow(clamp(1 - t / cool), 1.4), veins = Math.pow(clamp(1 - t / (cool * 2)), 1.2);
  p.each(-rx - 1, -ry - 1, rx + 1, ry + 1, (x, y, sx, sy) => {
    const d = Math.hypot(x / rx, y / ry) + noise2(x * 0.11, y * 0.18) * 0.2;
    if (d >= 1) return;
    const k = noise2(x * 0.17 + 7, y * 0.28 + 3) * 0.5 + 0.5, T = burn * (1.25 - d) - k * 0.35;
    const H = Math.max(T, Math.abs(k - 0.5) < 0.035 && d < 0.85 ? veins * (1.15 - d) * 0.8 : 0);
    if (H > 0.06) p.blendPx(sx, sy, HR[Math.min(n - 1, Math.floor((1 - Math.min(1, H)) * (n - 1)))], fade);
    else p.blendPx(sx, sy, d < 0.5 ? SOOT : SOOT2, fade * Math.min(1, (1 - d) * 3));
  });
  pool(p, 0, 0, rx * 1.15, ry * 1.15, HR[3], 0.4 * burn * fade);
}

export const build = (pit, split) => function create(o) {
  const F = fit(o.palette, 8), FR = fireRamp(F), HR = heatRamp(FR), st = stone(o.stone), R = new Rng(o.seed), WARM = mix(F[3], F[6], 0.45);
  const [W, H] = meta.size, [OX, OY] = meta.origin, X0 = -OX + 3, X1 = W - OX - 3, Y0 = -OY + 3, Y1 = H - OY - 3;
  const ps = new Particles({ rng: R, sparks: [F[6], F[5], F[3], F[2]] }), blazes = new Blazes(ps);
  const rocks = new GroundBits(), lights = new Lights(), flashes = [], rings = [];
  const plume = new Plume(R, {
    x: 0, y: -34, rise: 118, tau: 1.25, drift: 4, tube: [9, 21], ring: [2, 19], grow: 1.0, n: 42, size: [6, 11], swell: 0.9,
    spin: 2.6, spinTau: 1.7, heat: 1.2, cool: 0.42, under: 0.5, tilt: 0.22, squash: 0.72, fade: [4.4, 6.4], spread: 22,
  });
  const column = new Column(R, { w: 5, foot: 18, speed: 85, size: [7, 11], n: 28, sway: 2.5 });
  const top = () => { const S = plume.shape(); return S.y + S.tube * 0.45; };
  let t = 0, next = 0;

  // A particle coming down on the plane: at (x, floor), height h above it, thrown across the ground at (vx, vz), up at up.
  const thrown = (k, x, floor, h, vx, vz, up, life, col, size) => {
    ps.spawn(k, x, floor - h, vx, -up, life, col, size);
    Object.assign(ps.list[ps.list.length - 1], { floor, vz });
  };
  // Upstream's landing, with the floor each particle carries.
  const land = (dt) => {
    for (let i = ps.list.length - 1; i >= 0; i--) {
      const q = ps.list[i];
      if (q.floor === undefined) continue;
      q.vz -= q.vz * (q.k === P.GRIT ? 0.8 : q.k === P.BRAND ? 0.9 : 2.2) * dt;
      q.floor += q.vz * dt;
      q.y += q.vz * dt;
      if (q.vy <= 0 || q.y < q.floor) continue;
      q.y = q.floor - 0.25;
      if (q.k === P.BRAND) {
        blazes.add(q.x, q.y, R.range(3, 4.4), R.range(0.7, 1.25));
        ps.list.splice(i, 1);
      } else if (q.k === P.SPARK) (q.vy = -q.vy * 0.45), (q.vx *= 0.7), (q.vz *= 0.7);
      else if (q.vy > 130 && R.chance(0.4)) (q.vy = -q.vy * 0.25), (q.vx = q.vx * 0.5 + R.range(-10, 10)), (q.vz *= 0.5);
      else (q.vx = q.vy = q.vz = 0), (q.life = Math.min(q.life, 0.5));
    }
  };

  const blast = ({ x, y, rad, power, main }) => {
    // the later beats flash and ring in the air; the first is a dome on the floor (drawn from t)
    if (!main) flashes.push({ x, y, r: rad * 1.05, life: 0.06, max: 0.06 });
    if (!main) rings.push({ x, y, r0: rad * 0.45, r1: rad * 2.7, life: 0.36, max: 0.36, thick: 3, c: F[5] }, { x, y, r0: rad * 0.3, r1: rad * 1.6, life: 0.24, max: 0.24, thick: 1.8, c: F[3] });
    // light: a big warm flare (raised for a ground blast, so it lights the air and the floor gets a pool)
    lights.add(x, main ? y - 24 : y, main ? 72 : rad * 3.4, WARM, 0.6 * power, 0.8);
    lights.add(x, main ? y - 12 : y, main ? 44 : rad * 1.6, WHITE, 0.6, 0.1);
    for (let i = 0; i < 5; i++) ps.spawn(P.FIRE, x + R.range(-2.5, 2.5), y + R.range(-2.5, 2.5), R.range(-20, 20), R.range(-40, -10), R.range(0.18, 0.3), 0, R.range(rad * 0.4, rad * 0.55));
    for (let i = 0; i < Math.round(26 * power); i++) {
      // a ground blast spreads toward us over the plane, flatter than it climbs
      const a = R.range(0, TAU), d = R.range(0, rad * 0.55), sp = R.range(40, 200) * power, ca = Math.cos(a), sa = Math.sin(a) * (main && Math.sin(a) > 0 ? SY : 1);
      ps.spawn(P.FIRE, x + ca * d, y + sa * d, ca * sp, sa * sp * 0.8 - 40, R.range(0.55, 1.15), 0, R.range(rad * 0.22, rad * 0.46), 0, R.chance(0.45) ? PF.SMOKES | PF.BIG : 0);
    }
    for (let i = 0; i < 5; i++) {
      const a = R.range(-Math.PI, 0), d = R.range(rad * 0.1, rad * 0.5);
      ps.spawn(P.SMOKE, x + Math.cos(a) * d, y + Math.sin(a) * d, Math.cos(a) * 30, Math.sin(a) * 20 - 30, R.range(0.9, 1.5), hex("#221d26"), R.range(rad * 0.15, rad * 0.26), R.range(0.06, 0.2), PF.BIG);
    }
    for (let i = 0; i < Math.round(8 * power); i++) {
      const a = R.range(-Math.PI, 0), d = R.range(0, rad * 0.7), sp = R.range(15, 90);
      ps.spawn(P.SMOKE, x + Math.cos(a) * d, y + Math.sin(a) * d, Math.cos(a) * sp, Math.sin(a) * sp * 0.6 - 35, R.range(1.8, 2.8), 0, R.range(rad * 0.26, rad * 0.4), R.range(0.12, 0.45), PF.BIG);
    }
    for (let i = 0; i < Math.round(80 * power); i++) {
      const a = R.range(0, TAU), sp = R.range(170, main ? 470 : 380), sa = Math.sin(a);
      ps.spawn(P.SPARK, x, y, Math.cos(a) * sp, sa * sp - 70, R.range(0.2, 0.65));
      if (main) Object.assign(ps.list[ps.list.length - 1], { floor: Math.max(y + 1, R.range(-24, 24) + Math.max(0, sa) * R.range(20, 70)), vz: 0 });
    }
    for (let i = 0; i < Math.round(30 * power); i++) {
      const a = R.range(0, TAU), sp = R.range(30, 150);
      ps.spawn(P.EMBER, x + Math.cos(a) * rad * 0.4, y + Math.sin(a) * rad * 0.4, Math.cos(a) * sp, Math.sin(a) * sp - 75, R.range(1.4, 3), F[3]);
    }
    if (!main) return;
    // burning brands that land and keep the ground on fire
    for (let i = 0; i < 14; i++) {
      const lean = R.range(0.25, 1.3), a = (i + R.range(-0.3, 0.3)) * TAU / 14, sp = R.range(160, 340), out = Math.sin(lean) * sp;
      thrown(P.BRAND, 0, 0, 9, Math.cos(a) * out, Math.sin(a) * out * SY, Math.cos(lean) * sp, R.range(0.8, 1.5));
    }
    // the ground's part: dust rolling out all round, a dust column, grit and heavy rocks thrown up
    for (let i = 0; i < 26; i++) {
      const a = R.range(0, TAU), ca = Math.cos(a), sa = Math.sin(a) * SY, d = R.range(0, RAD * 0.6), sp = R.range(3, 9) * RAD;
      ps.spawn(P.SMOKE, ca * d, sa * d - R.range(1, 6), ca * sp, sa * sp - R.range(2, 15), R.range(1.3, 2.2), st.dust, R.range(8, 12), R.range(0, 0.06), PF.BIG);
    }
    for (let i = 0; i < Math.round(EARTH * 12); i++)
      ps.spawn(P.SMOKE, R.range(-0.3, 0.3) * RAD, -R.range(2, RAD * 0.6), R.range(-15, 15), -R.range(60, 190) * EARTH * 0.6, R.range(1.6, 2.6), st.dust, R.range(8, 12), R.range(0, 0.15), PF.BIG);
    for (let i = 0; i < Math.round(EARTH * RAD * 4); i++) {
      const u = R.range(0, 1), a = R.range(0, TAU), lean = u * 0.55, sp = R.range(5, 15) * RAD * (1 - 0.45 * u), out = Math.sin(lean) * sp, d = u * 0.25 * RAD;
      thrown(P.GRIT, Math.cos(a) * d, Math.sin(a) * d * SY, 1, Math.cos(a) * out, Math.sin(a) * out * SY, Math.cos(lean) * sp, R.range(1.4, 2.4), R.pick([st.light, st.body, st.body, st.shade]), R.chance(0.45) ? 2 : 1);
    }
    for (let i = 0; i < 26; i++) {
      const big = i < 10, hot = R.chance(0.45), a = R.range(0, TAU), d = R.range(0, 0.4) * RAD, sp = R.range(30, big ? 120 : 150);
      rocks.add({ kind: B.CHUNK, x: Math.cos(a) * d, y: -4, floor: Math.sin(a) * d * SY, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp * SY, vy: -R.range(big ? 280 : 320, big ? 480 : 560), g: 1, drag: 0.3, bounce: 0.3, life: R.range(3.6, 5), a: R.range(0, TAU), va: R.range(-14, 14), s: big ? R.range(2.6, 3.8) : R.range(1.2, 2.4), heat: hot ? R.range(0.6, 1) : 0 });
    }
  };

  const update = (dt) => {
    t += dt;
    while (next < BLASTS.length && t >= BLASTS[next].t) blast(BLASTS[next++]);
    if (t > 0.08) plume.update(dt);
    const S = plume.shape(), k = 1 - smooth(2.2, 3.1, t);
    // the column: smoke and fire boil up off the floor into the fireball, dust is drawn in along the ground
    if (t > 0.2 && t < 3.1) {
      if (R.chance(8 * k * dt)) ps.spawn(P.SMOKE, R.range(-10, 10), R.range(-6, 6), R.range(-8, 8), -R.range(40, 80), R.range(1.5, 2.3), st.dust, R.range(5, 8), 0, PF.BIG);
      if (t < 1.5 && R.chance(16 * dt)) ps.spawn(P.FIRE, R.range(-6, 6), -R.range(4, 14), R.range(-10, 10), -R.range(90, 150), R.range(0.5, 0.8), 0, R.range(4, 7.5), 0, R.chance(0.5) ? PF.SMOKES | PF.BIG : 0);
      if (t > 0.45 && R.chance(12 * k * dt)) {
        const a = R.range(0, TAU), ca = Math.cos(a), sa = Math.sin(a) * SY, d = R.range(40, 120), sp = R.range(20, 45);
        ps.spawn(P.SMOKE, ca * d, sa * d - R.range(1, 4), -ca * sp, -sa * sp - R.range(0, 5), R.range(1.3, 1.9), st.dust, R.range(3.5, 5.5), 0, PF.BIG);
      }
    }
    // the fireball sheds embers, then ash drifts down out of the cloud
    if (t > 0.3 && t < 3 && R.chance(10 * plume.hot() * dt)) {
      const a = R.range(0, TAU);
      ps.spawn(P.EMBER, S.x + Math.cos(a) * (S.ring + S.tube), S.y + Math.sin(a) * S.tube * 0.5, Math.cos(a) * R.range(40, 90), -R.range(10, 60), R.range(1.2, 2.4), F[3]);
    }
    if (t > 1.4 && t < 4.6 && R.chance(7 * dt)) ps.spawn(P.FLAKE, S.x + R.range(-1, 1) * (S.ring + S.tube), S.y + S.tube * 0.6, R.range(-6, 6), R.range(0, 10), R.range(2, 3), R.pick([SM[1], SM[2], F[2]]), R.range(0.6, 1.2));
    column.update(dt, top(), t > 0.22 && t < 2.5 ? 1 : 0);
    draft(ps, dt, { x: 0, top: S.y + S.tube * 0.4, w: 9 + 7 * Math.min(1, t), up: 170, k: 1 - smooth(2.5, 3.8, t) });
    for (const a of [flashes, rings]) for (let i = a.length - 1; i >= 0; i--) if ((a[i].life -= dt) <= 0) a.splice(i, 1);
    // rocks: molten ones cool and trail smoke and flame; every hard landing kicks up dust
    for (const b of rocks.list) b.pvy = b.vy;
    rocks.update(dt);
    for (let i = rocks.list.length - 1; i >= 0; i--) {
      const b = rocks.list[i], y = b.y + b.floor;
      if (b.x < X0 + 4 || b.x > X1 - 4 || b.floor > Y1 - 6) {
        rocks.list.splice(i, 1);
        continue;
      }
      if (b.heat > 0) {
        b.heat = Math.max(0, b.heat - dt * 0.3);
        if (!b.rest && b.heat > 0.25) {
          (b.pts ??= []).push({ x: b.x, y, t });
          if (R.chance(14 * dt)) ps.spawn(P.FIRE, b.x, y, b.vx * 0.1, b.vy * 0.1 - 8, R.range(0.16, 0.3), 0, R.range(1.2, 2.2));
        } else if (b.rest && R.chance(3 * b.heat * dt)) ps.spawn(P.SMOKE, b.x, y - 1, R.range(-3, 3), -R.range(5, 12), R.range(0.8, 1.4), 0, R.range(1.6, 2.6));
      }
      const landed = (b.pvy > 0 && b.vy <= 0) || (b.rest && !b.dusted);
      if (landed && b.pvy > 60) {
        for (let j = 0; j < 2 + Math.round(b.s); j++) ps.spawn(P.DUST, b.x + R.range(-1.5, 1.5), b.floor - 0.5, R.sign() * R.range(10, 50), -R.range(2, 20), R.range(0.3, 0.7), st.dust, R.range(1.3, 1 + b.s));
        if (b.heat > 0.5 && !b.dusted) blazes.add(b.x, b.floor - 0.25, R.range(1.2, 2.2), 0.45);
      }
      if (b.rest) b.dusted = true;
      if (b.pts) while (b.pts.length && t - b.pts[0].t > 0.45) b.pts.shift();
    }
    blazes.update(dt);
    ps.update(dt);
    land(dt);
    cull(ps, X0, Y0, X1, Y1);
    lights.update(dt);
  };
  const drawRocks = (p, keep) => {
    for (const b of rocks.list) {
      if (!keep(b)) continue;
      if (b.pts && !b.rest) trail(p, b.pts, t, FR, SM, 0.45, 0.6 + b.s * 0.3, b.heat);
      b.y += b.floor;
      rock(p, b, st, FR);
      b.y -= b.floor;
    }
  };
  // Only the flames of the blazes carry PF.BACK: they burn in the pit, all the rest flies with the blast.
  const drawParticles = (p, layer) => {
    const all = ps.list;
    ps.list = all.filter((q) => !!(q.flag & PF.BACK) === pit);
    drawPs(p, ps, layer, FR);
    ps.list = all;
  };

  const blastLayer = {
    drawBack(p) {
      drawRocks(p, (b) => !b.rest && b.floor < 0);
      drawParticles(p, "back");
      column.draw(p, top(), FR, SM, 1 - t / 1.4, plume.hot());
      plume.draw(p, FR, SM);
    },
    draw(p) {
      // the first beat: a white hero frame, a dome of white-hot air that cools into the fire, a flare, a shell of light
      if (t < 0.04) {
        dome(p, F, 44, 1);
        p.glow(0, -30, 68, WHITE, 0.6);
      } else if (t < 0.11) dome(p, F, 38 - (t - 0.04) * 120, 1 - (t - 0.04) / 0.07);
      drawRocks(p, (b) => !b.rest && b.floor >= 0);
      drawParticles(p, "front");
      if (t < 0.24) flare(p, 0, -14, 70 * Math.pow(1 - t / 0.24, 1.4), 1 - t / 0.24, F);
      if (t < 0.5) {
        const u = t / 0.5, r = 34 + 80 * ease.outCubic(u);
        p.ring(0, 0, r, Math.max(1, 3 * (1 - u) + 0.5), u < 0.3 ? F[6] : u < 0.6 ? F[5] : F[3], (v, a) => (Math.sin(a) > 0 ? 0 : Math.min(1, (1 - u) * 1.6)));
        glowDome(p, 0, 0, r, 6, F[4], 0.35 * (1 - u));
      }
      for (const f of flashes) {
        const k2 = f.life / f.max, r = f.r * (0.8 + 0.2 * k2);
        p.circle(f.x, f.y, r + 1.2, F[2]);
        p.circle(f.x, f.y, r, k2 > 0.45 ? F[6] : F[5]);
        p.circle(f.x, f.y, r * 0.6, k2 > 0.45 ? WHITE : F[6]);
      }
      for (const r of rings) {
        const k2 = r.life / r.max, e = 1 - Math.pow(k2, 3);
        p.ring(r.x, r.y, r.r0 + (r.r1 - r.r0) * e, Math.max(1, r.thick * k2 + 0.4), r.c, Math.min(1, k2 * 1.6));
      }
      lights.draw(p);
    },
  };
  const pitLayer = {
    draw(p) {
      // wider than upstream's: whatever blew up still stands on it, and the pit has to show round its wreck
      scorch(p, HR, t, 84, 4.4, 1 - smooth(meta.duration - 1.6, meta.duration - 0.3, t));
      const k = t / 0.6;
      if (k < 1) band(p, 0, 0, 132 * ease.outCubic(k), SY, Math.max(1, 6 * (1 - k)), 1.15 - k, [st.body, st.light, F[3], F[6]]);
      drawRocks(p, (b) => b.rest);
      drawParticles(p, "back");
      blazes.drawBack(p);
      // the fireball lights the floor under it while it burns
      const flash = Math.max(0, 1 - t / 0.9);
      pool(p, 0, 0, 140, 84, F[3], 0.24 * plume.hot() + 0.5 * flash * flash);
    },
  };

  // The last part starts where the first ended: simulating there draws nothing, so it matches frame for frame.
  if (o.part === "out") for (let i = 0, n = Math.round(split / STEP); i < n; i++) update(STEP);
  return { update, ...(pit ? pitLayer : blastLayer) };
};

export const create = build(false, SPLIT);
