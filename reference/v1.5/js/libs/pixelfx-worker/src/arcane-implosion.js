// The charge of a blast spell, after Implosion (pixelfx 0.3.0, src/fx/explosions/implosion.js, MIT; its gathering streaks
// and rings after Sprite Fusion's open-source energy charge by Hugo Duprez, MIT). Everything is sucked in: streaks and
// grit rush inward, rings contract and a dark sphere collapses onto a crushed white point, which trembles until the end.
// Upstream's pop is gone, since Arcane burst follows it, and its beats are stretched to the game's wind-up. It reads as
// a warning, so it starts wider than the blast will reach and leaves the moment of the blast clear. The spell is a fire
// mage's, so upstream's violet is orange-red, flames spiral in with the grit and tongues of fire lick off the crushed core.
import { Particles, Lights, P, Rng, fit, clamp, ease, TAU, WHITE, hex, mix } from "../vendor/src/core/index.js";
import { cull } from "../vendor/src/fx/explosions/_lib.js";
import { noiseFor, hotFirst, firePuff, flameBlade, LAYERS } from "../vendor/src/fx/fire/_lib.js";

export const meta = {
  name: "Arcane implosion",
  desc: "A blast spell gathering: streaks and grit rush inward, rings contract and a dark sphere collapses onto a trembling white point.",
  size: [208, 184],
  origin: [104, 92],
  duration: 71 / 60,
  loop: false,
  fps: 30,
  options: { palette: ["#120505", "#2c0d08", "#7a1c10", "#d8401a", "#ff8a2a", "#ffd27a", "#ffffff"], seed: 2 },
};

const SUCK = 0.93, VOID = hex("#0e0504"), NL = noiseFor(0), TONGUES = 8;
const FIRE = ["#4a1712", "#8a1f17", "#c9281f", "#f2561d", "#ff8a2a", "#ffc23d", "#ffe26b", "#fff3a6", "#ffffff"];

export function create(o) {
  const C = fit(o.palette, 7), H = hotFirst(fit(FIRE, 9)), R = new Rng(o.seed);
  const ps = new Particles({ rng: R, sparks: [C[6], C[5], C[4], C[3]] }), lights = new Lights();
  // grit pulled in: specks that spiral toward the middle, faster and faster
  const grit = Array.from({ length: 70 }, () => {
    const t0 = R.range(0, 0.46);
    return { a: R.range(0, TAU), d: R.range(40, 86), t0, T: R.range(0.34, SUCK - 0.04 - t0), spin: R.sign() * R.range(0.6, 1.6), c: R.pick([C[3], C[4], C[5], hex("#3a2622"), hex("#5a3a30")]) };
  });
  // flames dragged in with it, spiralling, burning down as they go
  const flames = Array.from({ length: 30 }, () => {
    const t0 = R.range(0, 0.5);
    return { a: R.range(0, TAU), d: R.range(44, 84), t0, T: R.range(0.3, 0.42), spin: R.sign() * R.range(0.7, 1.5), s: R.range(3, 6.5), f: R.next() };
  });
  let t = 0;
  return {
    update(dt) {
      t += dt;
      if (t < SUCK - 0.26) {
        // streaks of light rushing in from all round, accelerating, more of them as it goes
        const k = t / SUCK;
        for (let n = 0; n < 1 + Math.floor(k * 4); n++) {
          if (!R.chance(0.9)) continue;
          const a = R.range(0, TAU), D = R.range(34, 82) * (1 - 0.3 * k), T = R.range(0.14, 0.24), v = (D * 3) / (Math.exp(3 * T) - 1);
          ps.spawn(P.STREAK, Math.cos(a) * D, Math.sin(a) * D, -Math.cos(a) * v, -Math.sin(a) * v, T, R.chance(0.5) ? C[5] : C[4]);
        }
        // vapour drawn in along the way
        if (R.chance(14 * dt)) {
          const a = R.range(0, TAU), D = R.range(50, 80);
          ps.spawn(P.VAPOUR, Math.cos(a) * D, Math.sin(a) * D, -Math.cos(a) * 90, -Math.sin(a) * 90, R.range(0.4, 0.6), C[3], R.range(3, 5));
        }
      }
      // embers lifting off the core as it trembles
      if (t > SUCK && R.chance(26 * dt)) {
        const a = R.range(0, TAU), sp = R.range(16, 60);
        ps.spawn(P.EMBER, Math.cos(a) * 3, Math.sin(a) * 3, Math.cos(a) * sp, Math.sin(a) * sp - 34, R.range(0.3, 0.6), C[4], R.chance(0.3) ? 2 : 1);
      }
      ps.update(dt);
      cull(ps, -meta.origin[0] + 3, -meta.origin[1] + 3, meta.size[0] - meta.origin[0] - 3, meta.size[1] - meta.origin[1] - 3);
      lights.update(dt);
    },
    draw(p) {
      const k = clamp(t / SUCK), rise = clamp(t / 0.15);
      // the void: a dark sphere edged with light, coming up out of nothing and collapsing onto the core
      const vr = 64 * (1 - ease.inCubic(k)) + 3;
      if (k < 1) {
        p.disc(0, 0, vr, VOID, (0.35 + 0.35 * k) * rise);
        p.ring(0, 0, vr + 1, 1, k < 0.5 ? C[3] : C[4], (0.5 + 0.5 * k) * rise);
        p.glowRing(0, 0, vr, 5, C[4], (0.18 + 0.3 * k) * rise);
      }
      // rings pulled in after it, one after another, brighter as they go
      for (let i = 0; i < 4; i++) {
        const u = (t - i * 0.2) / 0.4;
        if (u <= 0 || u >= 1) continue;
        const r = (70 - i * 8) * (1 - ease.inQuad(u)) + 2;
        p.ring(0, 0, r, u > 0.7 ? 2 : 1, u > 0.6 ? C[5] : C[3], 0.4 + 0.6 * u);
      }
      // the grit, spiralling in
      for (const q of grit) {
        const u = (t - q.t0) / q.T;
        if (u <= 0 || u >= 1) continue;
        const d = q.d * (1 - ease.inCubic(u)), a = q.a + q.spin * ease.inQuad(u) * 2, x = Math.cos(a) * d, y = Math.sin(a) * d;
        const x2 = Math.cos(a - q.spin * 0.1) * (d + 4 * u * u + 0.5), y2 = Math.sin(a - q.spin * 0.1) * (d + 4 * u * u + 0.5);
        p.line(x2, y2, x, y, (v) => (v < 0.5 ? mix(q.c, VOID, 0.4) : q.c));
      }
      for (const q of flames) {
        const u = (t - q.t0) / q.T;
        if (u <= 0 || u >= 1) continue;
        const d = q.d * (1 - ease.inCubic(u)), a = q.a + q.spin * ease.inQuad(u) * 2, c = Math.cos(a), s = Math.sin(a);
        firePuff(p, c * d, s * d, 1 - u * 0.55, q.s * (1 - u * 0.45), q.f, H, 0.12, c, s);
      }
      // the core: growing hotter as it's crushed, then a white point trembling in the stillness
      const still = t > SUCK, jit = still ? (Math.floor(t * 40) % 2 ? 0.5 : -0.5) : 0, cr = still ? 1.6 : 1 + 3.5 * (1 - k) * k * 4;
      // tongues of fire lick off it, longer as it's squeezed, drawn first so their roots sit behind it
      const N = (rate, seed = 0, off = 0) => NL(t, rate, seed, off), lick = rise * (still ? 1 : 0.35 + 0.65 * k);
      for (let i = 0; i < TONGUES; i++) {
        const a = (i / TONGUES) * TAU + N(1.4, i + 40) * 0.5, n = (i + 3) * 17, L = lick * (7 + 9 * (N(6, n) * 0.5 + 0.5));
        flameBlade(p, jit + Math.cos(a) * cr, Math.sin(a) * cr, Math.cos(a), Math.sin(a), L, 2.6, N(3, n + 3) * 3, N, n, H, LAYERS, 0.4, 1.2);
      }
      p.disc(jit, 0, cr + 3.5, VOID, 0.85);
      p.circle(jit, 0, cr + 1.2, C[4]);
      p.circle(jit, 0, cr, WHITE);
      p.glow(0, 0, 10 + 26 * k, C[4], 0.3 + 0.5 * k);
      if (still) p.glow(0, 0, 8, WHITE, 0.4 + 0.2 * Math.sin(t * 60));
      ps.draw(p);
      lights.draw(p);
    },
  };
}
