// A sonic boom, local to this game: rings of shocked air a falling meteor leaves behind it. The ring stands across the
// line of flight, so seen from the side it is a flat oval: a hard white front with a veil of compressed air behind it,
// opening fast and thinning out, a second one inside it. A game sets one off every few frames at the rock's head and
// leaves it hanging in the air while the rock falls on, so they trail behind as a cone, and turns it to the line of flight.
import { clamp, ease, noise, rng, TAU, hex } from "../vendor/src/core/index.js";

export const meta = {
  name: "Meteor shock",
  desc: "A flat ring of shocked air opening across a meteor's line of flight, and gone in half a second.",
  size: [300, 108],
  origin: [150, 54],
  duration: 0.5,
  loop: false,
  fps: 30,
  options: { seed: 9 },
};

const SY = 0.3, RMAX = 134, AIR = hex("#ffffff"), HAZE = hex("#e8f2f6"), WARM = hex("#ffd9a0");

export function create(o) {
  const S = o.seed * 7, R = rng(S, 3), bits = Array.from({ length: 22 }, () => ({ a: R.range(0, TAU), d: R.range(0.9, 1.22), s: R.chance(0.3) ? 2 : 1 }));
  let t = 0;
  // A veil falling off behind the front, its alpha in a few hard steps; the near side of the ring is the stronger.
  const veil = (p, r, k, width) => {
    const ry = r * SY, c = t < 0.1 ? WARM : HAZE;
    p.each(-r - 2, -ry - 2, r + 2, ry + 2, (x, y, sx, sy) => {
      const d = Math.hypot(x / r, y / ry), g = Math.atan2(y, x);
      if (d > 1 || d < 1 - width) return;
      const tear = noise(Math.cos(g) * 1.8 + Math.sin(g) * 2.4, S) * 0.5 + 0.5;
      const a = ((d - (1 - width)) / width) ** 2 * k * (y > 0 ? 1 : 0.6) * (0.55 + 0.45 * tear);
      if (a > 0.04) p.blendPx(sx, sy, d > 0.97 - 0.5 / ry ? AIR : c, Math.ceil(a * 6) / 6);
    });
  };
  return {
    update(dt) {
      t += dt;
    },
    draw(p) {
      const u = clamp(t / meta.duration), r = 22 + (RMAX - 22) * ease.outCubic(u), fade = 1 - u;
      veil(p, r, Math.min(1, fade * 1.5) * 0.8, 0.3);
      if (u > 0.08) veil(p, r * 0.66, fade * 0.55, 0.3);
      for (const b of bits) {
        const rr = r * b.d;
        p.dot(Math.cos(b.a) * rr, Math.sin(b.a) * rr * SY, AIR, fade * fade * 1.3);
        if (b.s > 1) p.dot(Math.cos(b.a) * rr + 1, Math.sin(b.a) * rr * SY, AIR, fade * fade);
      }
    },
  };
}
