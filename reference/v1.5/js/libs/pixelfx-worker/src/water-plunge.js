// Something falling into the water: Splash (pixelfx 0.3.0, src/fx/water/splash.js, MIT; its droplets after Sprite Fusion's open-source blood
// by Hugo Duprez, MIT) at a gentle size with the stone gone, since the game's own thing falls. A low crown round the hit tears into a few
// drops, a short jet bounces back up the middle and the surface closes over it; then strings of bubbles come up where it went down, popping
// with a little ring. The crown is Meteor splash's, on a plane tilted to 0.6.
import { Rng, fit, clamp, smooth, ease, TAU, WHITE } from "../vendor/src/core/index.js";
import { WATER, Drops, Ripples, Mist, lace } from "../vendor/src/fx/water/_lib.js";
import { crownOf } from "./meteor-splash.js";

export const meta = {
  name: "Water plunge",
  desc: "Something drops into the water: a low crown tears into a few drops, a short jet bounces back, the surface closes and strings of bubbles come up and pop.",
  size: [210, 150],
  origin: [105, 100],
  duration: 1.6,
  loop: false,
  fps: 30,
  options: { palette: WATER, seed: 6 },
};

// A bullet shows its first frame two ticks late, so the clock starts that far on
const STEP = 1 / 120, LAG = 2 / 60, K = 1.25, SY = 0.6, G = 1000, FINGERS = 12, TEAR = 0.11, JET = 0.28, RING = 56, GLUGS = [0.62, 0.74, 0.86, 0.98, 1.1];

// the jet that bounces back up the middle once the crown has fallen
const jetH = (u) => 24 * K * (ease.outCubic(clamp(u / 0.12)) - ease.inQuad(clamp((u - 0.15) / 0.28)));

export function create(o) {
  // the crown is thin water with light through it, so its walls take the middle of the ramp: real water's darkest steps are all but black
  const ramp = fit(o.palette, 8), C = [ramp[0], ramp[1], ramp[3], ramp[4], ramp[4], ramp[5], ramp[6], ramp[7]], S = o.seed, R = new Rng(S), phi = R.range(0, TAU);
  const mist = new Mist(), rings = new Ripples({ sy: SY }), plinks = [], bubbles = [];
  const spikes = Array.from({ length: FINGERS }, (_, k) => ({ a: ((k * TAU) / FINGERS + phi) % TAU, L: R.range(0.18, 0.34) }));
  const drops = new Drops({
    sy: SY,
    g: G,
    onLand: (d) => {
      rings.add(d.x, d.z, 0.6, 2 + d.s * 1.5, 0.28 + d.s * 0.08, { n: 1, k: 0.85, hot: 0.05 });
      plinks.push({ x: d.x, y: d.z * SY, s: d.s, age: 0 });
    },
  });
  let t = 0;
  const done = new Set(), once = (key, at) => !done.has(key) && t >= at && done.add(key);
  const { height, lip, scallop, draw: crown } = crownOf({ K, SY, C, phi, spikes, seed: S, at: () => t });

  function jet(p) {
    const u = t - JET, h = jetH(u), W = 1.5;
    if (u < 0 || h < 0.8) return;
    p.ellipse(0, 0, 5 * K, 5 * K * SY, (d, a) => (Math.sin(a) > 0 ? null : d < 0.5 ? WHITE : Math.cos(a) < 0 ? C[6] : C[5]));
    p.shade(-3 * W, -h - 2, 3 * W, 0, (x, y, out) => {
      // a thin finger of water, drawn to a point, not a pole
      const v = clamp((y + h) / h), w = (0.5 + 1.7 * v * v) * W * Math.sqrt(clamp(v / 0.3)), q = x / Math.max(0.4, w);
      if (Math.abs(q) > 1) return;
      out.c = q < -0.4 ? C[6] : q < 0.2 ? (v < 0.7 ? WHITE : C[6]) : q < 0.7 ? C[5] : C[4];
    });
    if (u < 0.12) {
      p.circle(0, -h - 1, 1.7 * W, C[5]);
      p.circle(-0.3, -h - 1.3, 1.1 * W, C[6]);
    }
  }

  const update = (dt) => {
    t += dt;
    if (once("hit", 0)) {
      rings.add(0, 0, 6 * K, RING, 1.15, { n: 2, gap: 4, k: 1.1, hot: 0.1 });
      rings.add(0, 0, 4 * K, RING * 0.66, 0.95, { n: 1, k: 0.8, delay: 0.14 });
      // a thin sheet of spray, thrown out more than up
      for (let i = 0; i < 16; i++) {
        const a = R.range(0, TAU), v = R.range(30, 80) * K;
        drops.add({ x: Math.cos(a) * 3 * K, z: Math.sin(a) * 3 * K, h: R.range(1, 5), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: R.range(90, 180) * K, s: R.chance(0.25) ? 2 : 1, delay: R.range(0, 0.05) });
      }
      for (let i = 0; i < 5; i++) {
        const a = R.range(0, TAU), c = Math.cos(a), s = Math.sin(a) * SY, v = R.range(24, 54);
        mist.add(c * 7, s * 7 - R.range(1, 4), c * v, s * v - R.range(2, 8), 5, R.range(12, 17), R.range(0.45, 0.7), C[6], 0.22, R.range(0, 0.06));
      }
    }
    if (once("tear", TEAR)) {
      // the beads on the finger tips tear off and arc away
      const h = height(TEAR), rt = lip(TEAR);
      for (const f of spikes) {
        const a = f.a + R.range(-0.1, 0.1), v = R.range(24, 62) * K;
        drops.add({ x: Math.cos(f.a) * rt, z: Math.sin(f.a) * rt, h: h * (1 + f.L), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: R.range(50, 120) * K, s: R.chance(0.3) ? 3 : 2 });
      }
    }
    if (t > 0.13 && t < 0.3 && R.chance(0.14)) {
      const a = R.range(0, TAU), rt = lip(t), v = R.range(12, 34) * K;
      drops.add({ x: Math.cos(a) * rt, z: Math.sin(a) * rt, h: scallop(a, height(t)) * R.range(0.6, 1), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: R.range(-10, 34) * K, s: 1 });
    }
    if (once("bead", JET + 0.12)) drops.add({ x: 0, z: 0.2, h: jetH(0.12) + 1, vx: R.range(-5, 5), vz: 0, vh: 50 * K, s: 2 });
    if (once("close", JET + 0.34)) rings.add(0, 0, 3 * K, RING * 0.55, 0.7, { n: 1, k: 0.85 });
    // what went down lets go of its air: bubbles come up and pop
    GLUGS.forEach((at, i) => {
      if (once("glug" + i, at)) bubbles.push({ x: R.range(-10, 10), z: R.range(-10, 10), t0: t, r: R.range(2.2, 3.8), popped: false });
    });
    for (const b of bubbles)
      if (!b.popped && t - b.t0 > 0.18) {
        b.popped = true;
        rings.add(b.x, b.z, 1, 11, 0.4, { n: 1, k: 0.85 });
        plinks.push({ x: b.x, y: b.z * SY, s: 1, age: 0 });
      }
    for (let i = plinks.length - 1; i >= 0; i--) if ((plinks[i].age += dt) > 0.14) plinks.splice(i, 1);
    drops.update(dt);
    rings.update(dt);
    mist.update(dt);
  };

  for (let i = 0, n = Math.round(LAG / STEP); i < n; i++) update(STEP);

  return {
    update,
    drawBack(p) {
      // the hole it punches, dark inside the foot of the crown
      if (t < 0.26) {
        const r = 7 * K * ease.outCubic(clamp(t / 0.1)) * (1 - smooth(0.12, 0.26, t));
        if (r > 0.6) p.shade(-r, -r * SY, r, r * SY, (x, y) => {
          const d = Math.hypot(x / r, y / (r * SY));
          if (d < 1) p.blend(x, y, ramp[2], 0.5 * (1 - d * d));
        });
      }
      rings.draw(p, C, -1);
      crown(p, true);
      drops.draw(p, C, "back");
    },
    draw(p) {
      rings.draw(p, C, 1);
      if (t > 0.22) {
        const rx = 11 + 15 * ease.outCubic(clamp((t - 0.22) / 0.5)), k = smooth(0.22, 0.34, t) * (1 - smooth(0.5, 1.15, t)) * 0.7;
        lace(p, 0, 0, rx, rx * SY + 0.5, k, C, t, S);
      }
      crown(p, false);
      jet(p);
      for (const b of bubbles) {
        const g = (t - b.t0) / 0.18;
        if (g > 1) continue;
        const r = b.r * ease.outBack(g), x = b.x, y = b.z * SY;
        for (let a = Math.PI; a <= TAU + 0.01; a += 0.5 / Math.max(1, r)) p.dot(x + Math.cos(a) * r, y + Math.sin(a) * r, C[6]);
        p.px(x - r * 0.4, y - r * 0.6, WHITE);
      }
      for (const q of plinks) {
        const k = q.age / 0.14;
        if (k < 0.5) p.px(q.x, q.y, WHITE);
        if (q.s > 1) p.line(q.x, q.y - 1, q.x, q.y - 1 - 3 * (1 - k), k < 0.4 ? WHITE : C[6]);
      }
      drops.draw(p, C, "front");
      mist.draw(p, C[5]);
    },
  };
}
