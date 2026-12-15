// The burst of Charge up (pixelfx 0.3.0, src/fx/lightning/charge-up.js, MIT; its release after Sprite Fusion's open-source
// energy charge by Hugo Duprez, MIT) on its own: everything after the charge lets go. A flare and a white core blown open,
// bolts every way, struck and flickering, a ring bursting out with a fainter echo inside it, a spray of sparks and stars, a
// little smoke and a few last crackles. Upstream's caster is gone, and it goes off in the air over a top-down map, so its
// floor is gone too: the bolts, the rings and the sparks run the whole way round.
import { Particles, Lights, P, Rng, fit, flare, ease, rng, TAU, WHITE, hex, mix } from "../vendor/src/core/index.js";
import { VOLT, PLASMA, zigzag, stroke, crackle } from "../vendor/src/fx/lightning/_lib.js";

export const meta = {
  name: "Charge burst",
  desc: "A burst of lightning: a white flash, bolts every way, a ring and a spray of sparks.",
  size: [300, 300],
  origin: [150, 150],
  duration: 25 / 30,
  loop: false,
  fps: 30,
  options: { palette: VOLT, sparks: PLASMA, seed: 4 },
};

const BK = [1, 0.7, 0.95, 0.5, 0.8, 0.35], ASH = hex("#5b5566");

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed);
  const ps = new Particles({ rng: R, sparks: o.sparks }), lights = new Lights();
  const bolts = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * TAU + R.range(-0.25, 0.25), L = R.range(44, 72);
    return { x1: Math.cos(a) * L, y1: Math.sin(a) * L, t0: R.range(0, 0.05) };
  });
  let t = 0, released = false;
  return {
    update(dt) {
      t += dt;
      if (!released) {
        released = true;
        lights.add(0, 0, 110, C[4], 0.8, 0.5);
        lights.add(0, 0, 28, WHITE, 0.6, 0.08);
        for (let i = 0; i < 70; i++) {
          const a = R.range(0, TAU), sp = R.range(140, 330);
          ps.spawn(Math.sin(a) < -0.2 && R.chance(0.35) ? P.MOTE : P.SPARK, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.25, 0.55), R.pick([C[7], C[6], C[5]]), R.range(0.8, 1.4));
        }
        for (let i = 0; i < 10; i++) {
          const a = R.range(0, TAU), sp = R.range(60, 160);
          ps.spawn(P.STAR, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.4, 0.8), R.chance(0.5) ? C[6] : C[5], R.range(1.2, 2.4));
        }
        for (let i = 0; i < 4; i++) ps.spawn(P.SMOKE, R.range(-5, 5), R.range(-4, 4), R.range(-12, 12), -R.range(8, 18), R.range(0.6, 0.85), mix(ASH, C[4], 0.3), R.range(3, 5), R.range(0.05, 0.15));
      }
      ps.update(dt);
      lights.update(dt);
    },
    drawBack(p) {
      ps.draw(p, "back");
    },
    draw(p) {
      const a = t, f = Math.floor(t * 30 + 1e-4);
      // a flare, a white core blown open
      if (a < 0.22) {
        const q = a / 0.22;
        flare(p, 0, 0, 46 * Math.pow(1 - q, 1.4), 1 - q, C);
        if (q < 0.3) p.circle(0, 0, 12 * (1 - q * 2.5) + 1.5, WHITE);
      }
      // bolts every way, struck and flickering
      for (const [i, b] of bolts.entries()) {
        const ba = Math.floor((t - b.t0) * 30 + 1e-4);
        if (t < b.t0 || ba >= BK.length) continue;
        stroke(p, zigzag(rng(o.seed, 3, i, ba >> 1), 0, 0, b.x1, b.y1, 0.25, 0.75), BK[ba], C, ba === 0 ? 0.95 : 0.75, { hero: ba === 0 });
      }
      // a ring bursting out with a fainter echo inside it
      const q = a / 0.45;
      if (q < 1) {
        const r = 8 + 80 * ease.outCubic(q);
        p.ring(0, 0, r, Math.max(1, 3 * (1 - q)), q < 0.25 ? WHITE : C[5], 1.1 - q);
        p.ring(0, 0, 6 + 56 * ease.outCubic(Math.min(1, q * 1.3)), 1, C[4], 0.8 - q);
        p.glow(0, -6, Math.min(r * 0.9, 46), C[3], 0.42 * (1 - q) * (1 - q));
      }
      // the charge bleeds off in a few last crackles
      if (a > 0.15 && a < 0.5) {
        const qq = rng(o.seed, 8, f), ang = qq.range(0, TAU), l = qq.range(5, 10);
        crackle(p, zigzag(qq, 0, 0, Math.cos(ang) * l, Math.sin(ang) * l, 0.45, 0.3), 0.8 * (1 - (a - 0.15) / 0.35) + 0.15, C, 0.3);
      }
      ps.draw(p, "front");
      lights.draw(p);
    },
  };
}
