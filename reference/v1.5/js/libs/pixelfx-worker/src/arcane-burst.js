// The blast of a spell, after Mana burst (pixelfx 0.3.0, src/fx/arcane/mana-burst.js, MIT; its release after Sprite Fusion's
// open-source energy charge by Hugo Duprez, MIT), seen from above and starting at the release, since Arcane implosion
// does the gathering. Pure energy: a white flash swelling into a solid ball of light (upstream's is a release of mana, this
// is a blast, so it needs the mass: the ball fills the spell's hit area), a shell in the air over a ring running out across
// the ground, a spray of motes and stars, and glowing runes flung all round that flare and pop one after another. Nothing
// burns and nothing is left behind. Upstream's floor line, which cuts the rings off, becomes a plane tilted to SY.
// The spell is a fire mage's, so upstream's violet is orange-red; the fire itself is in Arcane implosion.
import { Particles, Lights, P, Rng, fit, band, flare, sparkle, smooth, ease, TAU, WHITE } from "../vendor/src/core/index.js";
import { cull, pool } from "../vendor/src/fx/explosions/_lib.js";
import { sigil } from "../vendor/src/fx/arcane/_lib.js";

export const meta = {
  name: "Arcane burst",
  desc: "A blast of pure energy: a white flash, a shell of light and a ring across the ground, a spray of motes, and glowing runes flung all round that flare and pop.",
  size: [264, 226],
  origin: [132, 118],
  duration: 1.55,
  loop: false,
  fps: 30,
  options: { palette: ["#2a0b08", "#5c1610", "#a82a14", "#e0401a", "#ff7a24", "#ffb84a", "#ffe9a0", "#ffffff"], seed: 9 },
};

const CY = -6, N = 12, SY = 0.6, BALL = 50, RING = 104;

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), [W, H] = meta.size, [OX, OY] = meta.origin;
  const ps = new Particles({ rng: R, sparks: [WHITE, C[6], C[5], C[4]] }), lights = new Lights();
  // the runes: flung out all round the burst, slowing hard, bobbing while they burn, each popping in its turn
  const runes = Array.from({ length: N }, (_, i) => {
    const a = (i / N) * TAU + R.range(-0.25, 0.25) - Math.PI / 2, sp = R.range(170, 240), sa = Math.sin(a);
    return { g: i, x: 0, y: CY, vx: Math.cos(a) * sp, vy: sa * sp * (sa > 0 ? 0.6 : 0.85), pop: 0.42 + i * 0.05 + R.range(0, 0.05), popped: false, ph: R.range(0, TAU) };
  });
  const pops = [];
  let t = 0, released = false;

  return {
    update(dt) {
      t += dt;
      if (!released) {
        released = true;
        lights.add(0, CY - 12, 110, C[5], 1, 0.5);
        lights.add(0, CY, 48, WHITE, 0.9, 0.1);
        // a spray of motes and stars, flatter toward us over the ground
        for (let i = 0; i < 110; i++) {
          const a = R.range(0, TAU), sp = R.range(100, 270), dn = Math.sin(a) > 0 ? 0.6 : 1;
          ps.spawn(R.chance(0.65) ? P.MOTE : P.STAR, 0, CY, Math.cos(a) * sp, Math.sin(a) * sp * dn, R.range(0.25, 0.55), R.pick([WHITE, C[6], C[5]]), R.range(0.8, 1.8));
        }
        for (let i = 0; i < 24; i++) {
          const a = R.range(0, TAU), sp = R.range(130, 300);
          ps.spawn(P.SPARK, 0, CY, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.2, 0.45));
        }
      }
      for (const r of runes) {
        if (r.popped) continue;
        r.vx -= r.vx * 4.2 * dt;
        r.vy -= r.vy * 4.2 * dt + 8 * dt;
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        if (R.chance(0.35)) ps.spawn(P.MOTE, r.x + R.range(-1.5, 1.5), r.y, r.vx * 0.2 + R.range(-10, 10), r.vy * 0.2 - R.range(5, 25), R.range(0.2, 0.4), C[5], 0.5);
        if (t >= r.pop) {
          r.popped = true;
          pops.push({ t, x: r.x, y: r.y });
          lights.add(r.x, r.y, 34, C[5], 0.9, 0.22);
          lights.add(r.x, r.y, 12, WHITE, 0.8, 0.06);
          for (let i = 0; i < 9; i++) {
            const a = R.range(0, TAU), sp = R.range(70, 200);
            ps.spawn(P.SPARK, r.x, r.y, Math.cos(a) * sp, Math.sin(a) * sp - 40, R.range(0.15, 0.4));
          }
          for (let i = 0; i < 5; i++) {
            const a = R.range(0, TAU), sp = R.range(20, 80);
            ps.spawn(i % 2 ? P.STAR : P.MOTE, r.x, r.y, Math.cos(a) * sp, Math.sin(a) * sp - 20, R.range(0.3, 0.6), R.pick([WHITE, C[6]]), R.range(0.8, 1.6));
          }
        }
      }
      ps.update(dt);
      cull(ps, -OX + 3, -OY + 3, W - OX - 3, H - OY - 3);
      lights.update(dt);
    },
    drawBack(p) {
      // the ground beneath catches the burst
      const k = Math.max(0, 1 - t / 1.1);
      if (k > 0) pool(p, 0, 0, 96, 58, C[4], 0.42 * k);
      const q = t / 0.6;
      if (q < 1) band(p, 0, 0, 6 + RING * ease.outCubic(q), SY, Math.max(1, 5 * (1 - q)), 1.15 - q, [C[4], C[5], C[6], WHITE]);
    },
    draw(p) {
      const q = t / 0.6;
      if (q < 1) {
        const e = ease.outCubic(q);
        // the ball of light: white right through as it swells, then it hollows to violet and dithers away
        const b = ease.outCubic(Math.min(1, t / 0.18)), r = 14 + (BALL - 14) * b, a = 1 - smooth(0.2, 0.46, t), cool = smooth(0.1, 0.3, t);
        if (a > 0) {
          p.circle(0, CY, r + 2.5, C[3], a);
          p.circle(0, CY, r, cool > 0.5 ? C[4] : C[5], a);
          p.circle(-r * 0.08, CY - r * 0.1, r * (0.86 - 0.2 * cool), cool > 0.5 ? C[5] : C[6], a);
          p.circle(-r * 0.14, CY - r * 0.18, r * (0.6 - 0.26 * cool), cool > 0.5 ? C[6] : WHITE, a);
        }
        if (q < 0.32) flare(p, 0, CY, 76 * (1 - q / 0.32) + 6, 1 - q / 0.32, C);
        p.ring(0, CY, 4 + 74 * e, Math.max(1, 5 * (1 - q)), q < 0.2 ? WHITE : C[6], 1.2 - q);
        p.ring(0, CY, 2 + 44 * ease.outCubic(Math.min(1, q * 1.4)), Math.max(1, 2 * (1 - q)), C[5], 1 - q);
        p.glow(0, CY, 70 * (0.4 + 0.6 * e), C[5], 0.9 * (1 - q));
      }
      // the runes: white as they fly, settling to gold, flaring white just before they pop
      for (const r of runes) {
        if (!released || r.popped) continue;
        const left = r.pop - t, hot = t < 0.08 || left < 0.06, bob = Math.sin(t * 9 + r.ph) * 0.6;
        sigil(p, r.g, r.x, r.y + bob, hot ? WHITE : C[6], 1, hot ? C[4] : C[3]);
        p.glow(r.x, r.y + bob, 10, C[5], hot ? 0.7 : 0.35);
        if (left < 0.06) sparkle(p, r.x, r.y + bob, 3 + 4 * (1 - left / 0.06), C[6], C[5], 0.5);
      }
      // each pop: a small flare and a ring
      for (const q2 of pops) {
        const k = (t - q2.t) / 0.32;
        if (k >= 1) continue;
        if (k < 0.35) flare(p, q2.x, q2.y, 11 * (1 - k / 0.35) + 2, 1 - k / 0.35, C);
        p.ring(q2.x, q2.y, 2 + 11 * ease.outCubic(k), Math.max(1, 2 * (1 - k)), k < 0.3 ? WHITE : C[6], 1.15 - k);
      }
      ps.draw(p);
      lights.draw(p);
    },
  };
}
