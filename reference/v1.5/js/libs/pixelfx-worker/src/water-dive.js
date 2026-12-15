// Something big going under or coming up: Water emerge, with a low crown of splash thrown up as the surface parts and a few beads torn off it. The crown is
// Meteor splash's, the one Water plunge uses. One recording for both, at one size: the game scales it up for the boss.
import { Rng, fit, TAU } from "../vendor/src/core/index.js";
import { WATER, Drops, Ripples } from "../vendor/src/fx/water/_lib.js";
import { crownOf } from "./meteor-splash.js";
import * as emerge from "./water-emerge.js";

export const meta = {
  name: "Water dive",
  desc: "Something big goes under or comes up: Water emerge with a low crown of splash as the surface parts and a few beads torn off it.",
  size: [230, 160],
  origin: [115, 110],
  duration: emerge.meta.duration,
  loop: false,
  fps: 30,
  options: { palette: WATER, seed: 3 },
};

// A bullet shows its first frame two ticks late, so the clock starts that far on. The crown goes up when Water emerge's surface parts, at BREAK
const LAG = 2 / 60, SY = 0.6, G = 1000, K = 1.5, FINGERS = 10, BREAK = 0.2, TEAR = BREAK + 0.11;

export function create(o) {
  const body = emerge.create(o), ramp = fit(o.palette, 8), C = [ramp[0], ramp[1], ramp[3], ramp[4], ramp[4], ramp[5], ramp[6], ramp[7]], S = o.seed, R = new Rng(S + 1), phi = R.range(0, TAU);
  const spikes = Array.from({ length: FINGERS }, (_, k) => ({ a: ((k * TAU) / FINGERS + phi) % TAU, L: R.range(0.18, 0.34) }));
  const rings = new Ripples({ sy: SY }), drops = new Drops({ sy: SY, g: G, onLand: (d) => rings.add(d.x, d.z, 0.6, 2 + d.s * 1.5, 0.28, { n: 1, k: 0.85, hot: 0.05 }) });
  let t = LAG, torn = false;
  const { height, lip, draw: crown } = crownOf({ K, SY, C, phi, spikes, seed: S, at: () => t - BREAK });

  return {
    update(dt) {
      t += dt;
      body.update(dt);
      if (!torn && t >= TEAR) {
        torn = true;
        const h = height(TEAR - BREAK), rt = lip(TEAR - BREAK);
        for (const f of spikes) {
          const a = f.a + R.range(-0.1, 0.1), v = R.range(24, 60) * K;
          drops.add({ x: Math.cos(f.a) * rt, z: Math.sin(f.a) * rt, h: h * (1 + f.L), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: R.range(50, 120) * K, s: R.chance(0.3) ? 3 : 2 });
        }
      }
      drops.update(dt);
      rings.update(dt);
    },
    drawBack(p) {
      body.drawBack(p);
      rings.draw(p, C, -1);
      crown(p, true);
      drops.draw(p, C, "back");
    },
    draw(p) {
      body.draw(p);
      rings.draw(p, C, 1);
      crown(p, false);
      drops.draw(p, C, "front");
    },
  };
}
