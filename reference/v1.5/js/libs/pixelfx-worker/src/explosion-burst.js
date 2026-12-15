// Big explosion's blast with nothing round it: the white dome, the fireballs of its three beats, sparks and embers.
// No smoke, no cloud, no pit, and it leaves nothing behind, so the game can set it off often. Drawn two thirds of the
// size at the same pixel density: at scale 1 the fire fills a circle of radius 32, a hit area that size, with the
// sparks flying to about 100 px. The fire's mass sits over the origin rather than above a floor.
import { Particles, Lights, P, Rng, fit, flare, ease, TAU, WHITE, mix } from "../vendor/src/core/index.js";
import { fireRamp, drawPs, cull } from "../vendor/src/fx/explosions/_lib.js";
import { dome, meta as big } from "./big-explosion.js";

export const meta = {
  name: "Explosion burst",
  desc: "A fireball blast, alone: a white dome, rolling fireballs, sparks and embers, gone in a little over a second.",
  size: [260, 240],
  origin: [130, 128],
  duration: 35 / 30,
  loop: false,
  fps: 30,
  options: { palette: big.options.palette, seed: 11 },
};

const FOOT = 10;
// three detonations, a beat apart, climbing as they go
const BLASTS = [
  { t: 0, x: 0, y: FOOT - 6, rad: 20, power: 1, main: true },
  { t: 0.1, x: -11, y: FOOT - 20, rad: 11, power: 0.6 },
  { t: 0.2, x: 10, y: FOOT - 30, rad: 10, power: 0.55 },
];

// blasts: its beats. life: scales how long the fire burns. domeR, flareL: the white dome and the flare of rays. shell: the
// ring thrown off the first beat. spray: how hard sparks fly. A lesser blast can be built from this with its own meta.
export const build = ({ meta, blasts, life = 1, domeR = 30, flareL = 46, shell = true, spray = 1 }) => function create(o) {
  const F = fit(o.palette, 8), FR = fireRamp(F), R = new Rng(o.seed), WARM = mix(F[3], F[6], 0.45);
  const [W, H] = meta.size, [OX, OY] = meta.origin;
  const ps = new Particles({ rng: R, sparks: [F[6], F[5], F[3], F[2]] }), lights = new Lights(), flashes = [], rings = [];
  let t = 0, next = 0;

  const blast = ({ x, y, rad, power, main }) => {
    if (!main) flashes.push({ x, y, r: rad * 1.05, life: 0.06, max: 0.06 });
    if (!main) rings.push({ x, y, r0: rad * 0.45, r1: rad * 2.7, life: 0.3, max: 0.3, thick: 2.4, c: F[5] });
    lights.add(x, main ? y - 12 : y, main ? 48 : rad * 3.4, WARM, 0.6 * power, 0.6);
    lights.add(x, main ? y - 6 : y, main ? 30 : rad * 1.6, WHITE, 0.6, 0.1);
    for (let i = 0; i < 5; i++) ps.spawn(P.FIRE, x + R.range(-2, 2), y + R.range(-2, 2), R.range(-14, 14), R.range(-28, -8), R.range(0.18, 0.3), 0, R.range(rad * 0.4, rad * 0.55));
    for (let i = 0; i < Math.round(26 * power); i++) {
      const a = R.range(0, TAU), d = R.range(0, rad * 0.55), sp = R.range(30, 140) * power, ca = Math.cos(a), sa = Math.sin(a);
      ps.spawn(P.FIRE, x + ca * d, y + sa * d, ca * sp, sa * sp * 0.8 - 28, R.range(0.5, main ? 0.95 : 0.75) * life, 0, R.range(rad * 0.22, rad * 0.46));
    }
    for (let i = 0; i < Math.round(56 * power); i++) {
      const a = R.range(0, TAU), sp = R.range(120, main ? 320 : 260) * spray;
      ps.spawn(P.SPARK, x, y, Math.cos(a) * sp, Math.sin(a) * sp - 50, R.range(0.2, 0.6));
    }
    for (let i = 0; i < Math.round(18 * power); i++) {
      const a = R.range(0, TAU), sp = R.range(20, 100);
      ps.spawn(P.EMBER, x + Math.cos(a) * rad * 0.4, y + Math.sin(a) * rad * 0.4, Math.cos(a) * sp, Math.sin(a) * sp - 50, R.range(0.5, 0.95) * life, F[3]);
    }
  };

  return {
    update(dt) {
      t += dt;
      while (next < blasts.length && t >= blasts[next].t) blast(blasts[next++]);
      for (const a of [flashes, rings]) for (let i = a.length - 1; i >= 0; i--) if ((a[i].life -= dt) <= 0) a.splice(i, 1);
      ps.update(dt);
      cull(ps, -OX + 3, -OY + 3, W - OX - 3, H - OY - 3);
      lights.update(dt);
    },
    draw(p) {
      if (t < 0.04) {
        dome(p, F, domeR, 1, FOOT);
        p.glow(0, FOOT - 20, 46 * domeR / 30, WHITE, 0.6);
      } else if (t < 0.11) dome(p, F, domeR - 4 - (t - 0.04) * 80, 1 - (t - 0.04) / 0.07, FOOT);
      drawPs(p, ps, "front", FR);
      if (t < 0.24) flare(p, 0, FOOT - 14, flareL * Math.pow(1 - t / 0.24, 1.4), 1 - t / 0.24, F);
      if (shell && t < 0.4) {
        const u = t / 0.4;
        p.ring(0, FOOT - 6, 22 + 54 * ease.outCubic(u), Math.max(1, 2.4 * (1 - u) + 0.4), u < 0.3 ? F[6] : u < 0.6 ? F[5] : F[3], Math.min(1, (1 - u) * 1.6));
      }
      for (const f of flashes) {
        const k = f.life / f.max, r = f.r * (0.8 + 0.2 * k);
        p.circle(f.x, f.y, r + 1.2, F[2]);
        p.circle(f.x, f.y, r, k > 0.45 ? F[6] : F[5]);
        p.circle(f.x, f.y, r * 0.6, k > 0.45 ? WHITE : F[6]);
      }
      for (const r of rings) {
        const k = r.life / r.max, e = 1 - Math.pow(k, 3);
        p.ring(r.x, r.y, r.r0 + (r.r1 - r.r0) * e, Math.max(1, r.thick * k + 0.4), r.c, Math.min(1, k * 1.6));
      }
      lights.draw(p);
    },
  };
};

export const create = build({ meta, blasts: BLASTS });
