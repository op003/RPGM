// Fireball, from pixelfx 0.3.0 (src/fx/fire/fireball.js, MIT, vendored unchanged): a fireball flying right on the spot, for
// a game to carry on a bullet and turn to its heading. It plays in two parts. `in` is local: a spark of ignition, the head
// swelling out of it and the tail drawing out behind as the head leaves. `hold` is upstream's loop, which `in` joins
// seamlessly: `in` runs on the loop's own clock, so its next frame would be the loop's first.
import { fit, rng, clamp, ease, sparkle, TAU, WHITE } from "../vendor/src/core/index.js";
import { hotFirst } from "../vendor/src/fx/fire/_lib.js";
import { draw, meta as upstream } from "../vendor/src/fx/fire/fireball.js";

export const meta = upstream;

const D = meta.duration, SPAWN = 0.4, SOFT = 10, TAIL = 116, SPARKS = 12;
export const PARTS = { in: { seconds: SPAWN }, hold: { loop: D } };

// Runs fn with everything more than reach px behind the head dissolving away (the sprite faces right).
export function behind(p, reach, fn) {
  const P = Object.getPrototypeOf(p), edge = p.toX(0, 0) - reach, keep = (sx) => clamp((sx - edge) / SOFT);
  p.put = (sx, sy, c, a = 1) => { const k = keep(sx); if (k > 0) P.put.call(p, sx, sy, c, a * k); };
  p.add = (sx, sy, c, a = 1) => { const k = keep(sx); if (k > 0) P.add.call(p, sx, sy, c, a * k); };
  p.blendPx = (sx, sy, c, a) => { const k = keep(sx); if (k > 0) P.blendPx.call(p, sx, sy, c, a * k); };
  try {
    fn();
  } finally {
    delete p.put;
    delete p.add;
    delete p.blendPx;
  }
}

export function create(o) {
  if (o.part !== "in") return { update() {}, draw: (p, t) => draw(p, t, o) };
  const H = hotFirst(fit(o.palette, 9)), R = rng(o.seed, 7), rays = Array.from({ length: SPARKS }, () => ({ a: R.range(0, TAU), L: R.range(14, 30), w: R.range(0.7, 1) }));
  return {
    update() {},
    draw(p, t) {
      const u = t / SPAWN, grown = { ...o, radius: o.radius * (0.25 + 0.75 * ease.outBack(u)) };
      behind(p, 3 + TAIL * Math.pow(u, 1.5), () => draw(p, D - SPAWN + t, grown));
      // the ignition: a white point that bursts and is gone by the time the ball has taken shape
      const q = clamp(u / 0.6);
      if (q >= 1) return;
      const e = ease.outCubic(q), r = 8.5 * (1 - q) + 1;
      p.circle(0, 0, r + 1.2, H[3], 1 - q);
      p.circle(0, 0, r, WHITE, 1 - q);
      sparkle(p, 0, 0, 13 * (1 - q) + 2, WHITE, H[2], 0.6);
      for (const s of rays) {
        const c = Math.cos(s.a), n = Math.sin(s.a), d = 3 + s.L * e * s.w;
        p.line(c * d * 0.55, n * d * 0.55, c * d, n * d, q < 0.5 ? H[1] : H[3], 1 - q);
      }
      p.glow(0, 0, 22 * (1 - q) + 6, H[1], 0.6 * (1 - q));
    },
  };
}
