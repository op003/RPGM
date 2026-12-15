// The impact of Meteor (pixelfx 0.3.0, src/fx/fire/meteor.js, MIT; its particle recipe after Sprite Fusion's open-source
// explosion by Hugo Duprez, MIT), seen from above as Big explosion is: upstream's floor line becomes a plane tilted to
// SY, so the crater, its lip and the shock ring are ovals, dust rolls out all round, and what is thrown up comes down
// anywhere on the plane (`floor`, `vz`). The rock stays in the crater and cools there.
// A game plays this over its characters and Meteor impact pit under them, with one seed: both run this simulation.
import { Particles, Lights, Blazes, P, PF, B, Rng, fit, band, flare, smooth, ease, clamp, rand, TAU, WHITE, mix, rgb } from "../vendor/src/core/index.js";
import { stone, heatRamp, drawPs, cull, rock, pool, OUTLINE } from "../vendor/src/fx/explosions/_lib.js";
import { hotFirst } from "../vendor/src/fx/fire/_lib.js";
import { GroundBits } from "./freeze.js";
import { dome, scorch } from "./big-explosion.js";
import { makeBoulder, meta as flight } from "./meteor-flight.js";

export const meta = {
  name: "Meteor impact",
  desc: "A meteor smashing into the ground, seen from above: a white flash, a fireball, rocks and brands thrown all round, a glowing crater that cools.",
  size: [344, 330],
  origin: [172, 214],
  duration: 5,
  loop: false,
  fps: 30,
  options: { palette: flight.options.palette, rock: flight.options.rock, stone: "#57493f", seed: 9 },
};

// the blast at full rate; after it the smoke thins and the crater cools, so half the rate costs half the frames
export const SPLIT = 1.5;
export const PARTS = { in: { seconds: SPLIT }, out: { seconds: meta.duration - SPLIT } };

const STEP = 1 / 120, SY = 0.6, RX = 54, CORE = 14, COOL = 2.8, CLUMPS = 34, WARM = rgb(255, 176, 96);

export const build = (pit, split) => function create(o) {
  const F = fit(o.palette, 9), H = hotFirst(F), HR = heatRamp(H), RK = fit(o.rock, 5), st = stone(o.stone), R = new Rng(o.seed), S = o.seed * 11, boulder = makeBoulder(CORE, S, H, RK, 1.5, 0.5); // the head went in first
  const D = [F[0], F[2], F[3], F[4], F[5], F[6], F[7], F[8]]; // dome() reads an eight-colour palette
  const [W, HT] = meta.size, [OX, OY] = meta.origin, X0 = -OX + 3, X1 = W - OX - 3, Y0 = -OY + 3, Y1 = HT - OY - 3;
  const ps = new Particles({ rng: R, sparks: [H[1], H[2], H[4], H[5]] }), blazes = new Blazes(ps), rocks = new GroundBits(), lights = new Lights();
  const CHUNK = [OUTLINE, st.shade, st.body, st.light, mix(st.light, WHITE, 0.3)];
  let t = 0, hit = false;

  // A particle coming down on the plane: at (x, floor), height h above it, thrown across the ground at (vx, vz), up at up.
  const thrown = (k, x, floor, h, vx, vz, up, life, col, size) => {
    ps.spawn(k, x, floor - h, vx, -up, life, col, size);
    Object.assign(ps.list[ps.list.length - 1], { floor, vz });
  };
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
        blazes.add(q.x, q.y, R.range(1.8, 3), R.range(0.6, 0.95));
        ps.list.splice(i, 1);
      } else if (q.k === P.SPARK) (q.vy = -q.vy * 0.45), (q.vx *= 0.7), (q.vz *= 0.7);
      else if (q.vy > 130 && R.chance(0.4)) (q.vy = -q.vy * 0.25), (q.vx = q.vx * 0.5 + R.range(-10, 10)), (q.vz *= 0.5);
      else (q.vx = q.vy = q.vz = 0), (q.life = Math.min(q.life, 0.5));
    }
  };

  // upstream's counts, spread round the plane: the rock came from above, not from one side
  const impact = () => {
    lights.add(0, -30, 110, WARM, 0.95, 0.9);
    lights.add(0, -14, 52, WHITE, 0.9, 0.12);
    for (let i = 0; i < 40; i++) {
      const a = R.range(0, TAU), sp = R.range(50, 230), ca = Math.cos(a), sa = Math.sin(a) * (Math.sin(a) > 0 ? SY : 1);
      ps.spawn(P.FIRE, ca * R.range(0, 14), sa * R.range(0, 14) - R.range(2, 10), ca * sp, sa * sp * 0.75 - 40, R.range(0.45, 0.9), 0, R.range(5, 9.5), 0, R.chance(0.5) ? PF.SMOKES | PF.BIG : 0);
    }
    for (let i = 0; i < 9; i++) ps.spawn(P.FIRE, R.range(-8, 8), -6, R.range(-16, 16), -R.range(130, 230), R.range(0.55, 0.85), 0, R.range(7, 10), R.range(0, 0.12), PF.SMOKES | PF.BIG);
    for (let i = 0; i < 20; i++) {
      const a = R.range(-Math.PI, 0), d = R.range(4, 20);
      ps.spawn(P.SMOKE, Math.cos(a) * d, -R.range(6, 24), Math.cos(a) * R.range(10, 40), -R.range(30, 110), R.range(1.6, 2.6), 0, R.range(9, 13), R.range(0.15, 0.5), PF.BIG);
    }
    for (let i = 0; i < 24; i++) {
      const a = R.range(0, TAU), ca = Math.cos(a), sa = Math.sin(a) * SY, d = R.range(4, 20), sp = R.range(80, 170);
      ps.spawn(P.SMOKE, ca * d, sa * d - R.range(1, 5), ca * sp, sa * sp - R.range(2, 12), R.range(1.2, 2), st.dust, R.range(6, 9), R.range(0, 0.06), PF.BIG);
    }
    for (let i = 0; i < 90; i++) {
      const a = R.range(0, TAU), sp = R.range(120, 340), sa = Math.sin(a);
      ps.spawn(P.SPARK, 0, -4, Math.cos(a) * sp, sa * sp - 90, R.range(0.2, 0.7));
      Object.assign(ps.list[ps.list.length - 1], { floor: R.range(-24, 24) + Math.max(0, sa) * R.range(20, 70), vz: 0 });
    }
    for (let i = 0; i < 36; i++) {
      const a = R.range(0, TAU), sp = R.range(40, 150);
      ps.spawn(P.EMBER, Math.cos(a) * 10, -8 + Math.sin(a) * 6, Math.cos(a) * sp, Math.sin(a) * sp - 70, R.range(1.2, 2.6), H[3]);
    }
    for (let i = 0; i < 12; i++) {
      const lean = R.range(0.25, 1.3), a = ((i + R.range(-0.3, 0.3)) * TAU) / 12, sp = R.range(150, 280), out = Math.sin(lean) * sp;
      thrown(P.BRAND, 0, 0, 8, Math.cos(a) * out, Math.sin(a) * out * SY, Math.cos(lean) * sp, R.range(0.7, 1.3));
    }
    for (let i = 0; i < 28; i++) {
      const big = i < 9, hot = R.chance(0.45), a = R.range(0, TAU), d = R.range(0, 14), sp = R.range(30, big ? 110 : 140);
      rocks.add({ kind: B.CHUNK, x: Math.cos(a) * d, y: -4, floor: Math.sin(a) * d * SY, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp * SY, vy: -R.range(big ? 200 : 240, big ? 340 : 420), g: 1, drag: 0.4, bounce: 0.3, life: R.range(2.6, 3.6), a: R.range(0, TAU), va: R.range(-16, 16), s: big ? R.range(2.4, 3.4) : R.range(1, 2.2), ramp: CHUNK, heat: hot ? R.range(0.6, 1) : 0 });
    }
    for (let i = 0; i < 80; i++) {
      const u = R.range(0, 1), a = R.range(0, TAU), lean = u * 0.7, sp = R.range(90, 270) * (1 - 0.4 * u), out = Math.sin(lean) * sp;
      thrown(P.GRIT, Math.cos(a) * u * 8, Math.sin(a) * u * 8 * SY, 1, Math.cos(a) * out, Math.sin(a) * out * SY, Math.cos(lean) * sp, R.range(1.2, 2.2), R.pick([st.light, st.body, st.body, st.shade]), R.chance(0.45) ? 2 : 1);
    }
  };

  const update = (dt) => {
    t += dt;
    if (!hit) (hit = true), impact();
    // the hot crater smokes as it cools
    if (t > 0.5 && t < 3.6 && R.chance(5 * (1 - t / 3.6) * dt * 2)) {
      const a = R.range(0, TAU), d = R.range(0, RX * 0.7);
      ps.spawn(P.SMOKE, Math.cos(a) * d, Math.sin(a) * d * SY, R.range(-5, 5), -R.range(24, 50), R.range(1.2, 2), 0, R.range(5, 8), 0, PF.BIG);
    }
    for (const b of rocks.list) b.pvy = b.vy;
    rocks.update(dt);
    for (let i = rocks.list.length - 1; i >= 0; i--) {
      const b = rocks.list[i], y = b.y + b.floor;
      if (b.x < X0 + 4 || b.x > X1 - 4 || b.floor > Y1 - 6) {
        rocks.list.splice(i, 1);
        continue;
      }
      if (b.heat > 0) {
        b.heat = Math.max(0, b.heat - dt * 0.35);
        if (!b.rest && b.heat > 0.25 && R.chance(14 * dt)) ps.spawn(P.FIRE, b.x, y, b.vx * 0.1, b.vy * 0.1 - 8, R.range(0.16, 0.3), 0, R.range(1.2, 2.2));
      }
      if (((b.pvy > 0 && b.vy <= 0) || (b.rest && !b.dusted)) && b.pvy > 60) {
        for (let j = 0; j < 2 + Math.round(b.s); j++) ps.spawn(P.DUST, b.x + R.range(-1.5, 1.5), b.floor - 0.5, R.sign() * R.range(10, 40), -R.range(2, 18), R.range(0.3, 0.6), st.dust, R.range(1.3, 2.6));
      }
      if (b.rest) b.dusted = true;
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
      b.y += b.floor;
      rock(p, b, st, H);
      b.y -= b.floor;
    }
  };
  // Only the flames of the blazes carry PF.BACK: they burn on the ground, all the rest flies with the blast.
  const drawParticles = (p, layer) => {
    const all = ps.list;
    ps.list = all.filter((q) => !!(q.flag & PF.BACK) === pit);
    drawPs(p, ps, layer, H);
    ps.list = all;
  };
  // Broken ground heaped round the crater in clumps with gaps, back of the oval first; the fire inside lights it.
  const lip = (p, fade) => {
    const rx = RX * Math.min(1, t / 0.08), ry = rx * SY, glow = clamp(1 - t / 2);
    if (fade <= 0 || rx < 6) return;
    for (let side = 0; side < 2; side++)
      for (let i = 0; i < CLUMPS; i++) {
        const th = ((i + 0.5 + 0.6 * (rand(i, S + 2) - 0.5)) / CLUMPS) * TAU, c = Math.cos(th), s = Math.sin(th);
        if (s > 0 !== (side === 1) || rand(i, S + 3) < 0.22) continue;
        const r = 1 + 0.1 * (rand(i, S + 4) - 0.5), x = c * rx * r, y = s * ry * r, w = 1.6 + 2.6 * rand(i, S + 5), h = 1.4 + 2.2 * rand(i, S + 6);
        const lit = (s < 0 ? 0.7 : 0.3) * glow, top = mix(st.light, H[4], lit), mid = mix(st.body, H[5], lit * 0.6);
        for (let v = -h - 1; v <= 1; v++)
          for (let u = -w - 1; u <= w + 1; u++) {
            const d = Math.hypot(u / (w + 0.6), v / (h + 0.6));
            if (d > 1.18) continue;
            p.dot(x + u, y + v, d > 0.92 ? OUTLINE : v < -h * 0.45 ? top : v < 0.2 ? mid : st.shade, fade);
          }
      }
  };

  const blastLayer = {
    drawBack(p) {
      drawRocks(p, (b) => !b.rest && b.floor < 0);
      drawParticles(p, "back");
    },
    draw(p) {
      // the hero frames: a dome of white-hot air on the crater that cools into the fire, a flare of rays
      if (t < 0.04) {
        dome(p, D, 50, 1);
        p.glow(0, -30, 76, WHITE, 0.6);
      } else if (t < 0.11) dome(p, D, 44 - (t - 0.04) * 150, 1 - (t - 0.04) / 0.07);
      drawRocks(p, (b) => !b.rest && b.floor >= 0);
      drawParticles(p, "front");
      if (t < 0.24) flare(p, 0, -8, 72 * Math.pow(1 - t / 0.24, 1.4), 1 - t / 0.24, [H[6], H[4], H[2], H[1]]);
      lights.draw(p);
    },
  };
  const pitLayer = {
    draw(p) {
      const fade = 1 - smooth(meta.duration - 1.2, meta.duration - 0.2, t), cool = clamp(t / COOL);
      scorch(p, HR, t, RX, COOL, fade);
      lip(p, fade);
      drawRocks(p, (b) => b.rest);
      if (fade > 0) {
        boulder(p, 0, -3, cool, fade, t);
        p.glow(0, -2, 26, mix(H[3], H[4], 0.5), 0.4 * (1 - cool) * fade);
      }
      const k = t / 0.55;
      if (k < 1) band(p, 0, 0, 124 * ease.outCubic(k), SY, Math.max(1, 6 * (1 - k)), 1.15 - k, [st.body, st.light, H[4], H[1]]);
      drawParticles(p, "back");
      blazes.drawBack(p);
      // the fireball lights the floor under it while it burns
      const flash = Math.max(0, 1 - t / 0.9);
      pool(p, 0, 0, 132, 80, H[4], 0.55 * flash * flash);
    },
  };

  // The last part starts where the first ended: simulating there draws nothing, so it matches frame for frame.
  if (o.part === "out") for (let i = 0, n = Math.round(split / STEP); i < n; i++) update(STEP);
  return { update, ...(pit ? pitLayer : blastLayer) };
};

export const create = build(false, SPLIT);
