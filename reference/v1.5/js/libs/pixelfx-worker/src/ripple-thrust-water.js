// Ripple thrust cast on water: the spell gathers the water of the pool, squeezes it and lets it go straight up. Local, its physics those of
// Splash (pixelfx 0.3.0, src/fx/water/splash.js, MIT; its droplets after Sprite Fusion's open-source blood by Hugo Duprez, MIT), by way of
// Meteor splash: a thin crown thrown up round the blow that tears into drops, every drop falling on one gravity to its own row of a
// plane tilted to 0.6 and landing with a fleck and a ring, foam and mist left behind. The water runs in over the surface on shrinking
// rings and heaps up, the heap is squeezed down to a tight white core, the surface sagging round it, and at the blow (tick 24, as the spell
// strikes) it shoots up in a spear of water, shaded like the column of Geyser (pixelfx 0.3.0, src/fx/water/geyser.js, MIT, whose column
// follows Sprite Fusion's holy-light): a white core with streaks racing up it. It stands a moment, the pressure goes, it falls apart into drops.
// Drops are in the air until well after a second has gone, so all of it plays at the full rate.
import { Particles, Lights, P, Rng, fit, sparkle, clamp, smooth, ease, noise, noise2, TAU, WHITE } from "../vendor/src/core/index.js";
import { WATER, Drops, Ripples, Mist, ring, lace } from "../vendor/src/fx/water/_lib.js";
import { crownOf } from "./meteor-splash.js";

export const meta = {
  name: "Ripple thrust water",
  desc: "Water runs in over the surface on shrinking rings, heaps up and is squeezed to a white core, then shoots up in a spear with a crown of spray round its foot, falls apart and rains back into the water.",
  size: [300, 240],
  origin: [150, 164],
  duration: 1.8,
  loop: false,
  fps: 30,
  options: { palette: WATER, seed: 9 },
};

// A bullet shows its first frame two ticks late, so the clock starts that far on. The blow falls at tick 24
const STEP = 1 / 120, LAG = 2 / 60, K = 1.35, SY = 0.6, G = 1300, FINGERS = 16, TEAR = 0.11, RING = 66, SQUEEZE = 0.28, ERUPT = 0.4, HIGH = 108, WIDE = 12, RUNS = 46, RINGS = 4;

// the spear over time u after the blow: it's there in a few frames, stands under pressure, then the pressure goes
const top = (u) => HIGH * ease.outCubic(clamp(u / 0.11)) * (1 - 0.08 * smooth(0.12, 0.26, u)) * (1 - ease.inQuad(clamp((u - 0.24) / 0.3)));
const girth = (u) => 1 - 0.7 * smooth(0.16, 0.52, u);

export function create(o) {
  const C = fit(o.palette, 8), S = o.seed, R = new Rng(S), phi = R.range(0, TAU);
  const ps = new Particles({ rng: R }), mist = new Mist(), lights = new Lights(), rings = new Ripples({ sy: SY });
  const plinks = [], spikes = Array.from({ length: FINGERS }, (_, k) => ({ a: ((k * TAU) / FINGERS + phi) % TAU, L: R.range(0.2, 0.4) }));
  const runs = Array.from({ length: RUNS }, () => ({ a: R.range(0, TAU), far: R.range(44, 96), at: R.range(0, 0.2), fly: R.range(0.14, 0.2), twist: R.range(0.3, 0.8) }));
  const drops = new Drops({
    sy: SY,
    g: G,
    onLand: (d) => {
      // every drop that comes down plinks: a white fleck, a ring, and the bigger ones throw up a tiny crown
      rings.add(d.x, d.z, 0.6, 2.4 + d.s * 1.8, 0.3 + d.s * 0.1, { n: 1, k: 0.95, hot: 0.06 });
      plinks.push({ x: d.x, y: d.z * SY, s: d.s, age: 0 });
      if (d.s > 1 && !d.small)
        for (let i = 0; i < d.s; i++) {
          const a = R.range(0, TAU), v = R.range(10, 34) * K;
          drops.add({ x: d.x, z: d.z, h: 0.5, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: R.range(55, 110) * K, s: 1, small: true, life: 1 });
        }
    },
  });
  let t = 0;
  const done = new Set(), once = (key, at) => !done.has(key) && t >= at && done.add(key);
  const after = () => t - ERUPT;
  const { height, lip, scallop, draw: crown } = crownOf({ K, SY, C, phi, spikes, seed: S, at: after });

  // the jet's width at height fraction v: a spear, wide at the foot and running to a point
  const reach = (v) => WIDE * (Math.pow(1 - v, 0.74) * 0.92 + 0.08 * (1 - v) * (1 - v));

  // the spear: a white core banded out to blue edges, shadowed on the right, ragged and running at the sides, streaks racing up it
  function spear(p, H, thin) {
    if (H < 1) return;
    p.shade(-WIDE * 2, -H - 3, WIDE * 2, 2, (x, y, out) => {
      const h = -y, v = clamp(h / H), sway = noise(t * 1.8 + h * 0.022, S + 5) * 1.8 * v;
      const rag = noise2(h * 0.16 - t * 16, x < sway ? 3 : 7, S + 6) * (0.4 + 1.5 * thin) * (1 - v), w = Math.max(0.5, reach(v) * thin + rag), q = (x - sway) / w, aq = Math.abs(q);
      if (aq > 1) return;
      const X = Math.floor(x), streak = noise2(X * 1.618 + 0.3, h * 0.05 - t * 26, S), body = noise2(Math.floor((x + 40) / 2) * 2.3, h * 0.03 - t * 11, S + 1);
      let lvl = aq < 0.34 ? 0 : aq < 0.62 ? 1 : aq < 0.86 ? 2 : 3;
      if (q > 0.34) lvl++;
      if (streak > 0.26) lvl--;
      if (body < -0.4) lvl++;
      out.c = [WHITE, C[6], C[5], C[4], C[3]][clamp(lvl, 0, 4)];
    });
    p.glowLine(0, 0, 0, -H, 16 * thin + 6, C[5], 0.16 * thin);
  }

  // the heap of water drawn in: the surface bulging, swelling while the water comes and squeezed down to a white core before the blow
  function heap(p) {
    const g = smooth(0.06, SQUEEZE, t), q = smooth(SQUEEZE, ERUPT, t), rx = (4 + 22 * g) * (1 - 0.64 * ease.inQuad(q)), H = (2 + 15 * g) * (1 + 0.28 * q), ry = rx * SY * 0.74, wob = 1 - 0.1 * Math.sin(t * 34);
    p.glow(0, -H * 0.4, rx * 1.8 + 8, C[5], 0.16 + 0.5 * q);
    p.shade(-rx - 2, -H - 2, rx + 2, ry + 2, (x, y, out) => {
      // a bulge lit like a ball from the upper left, so it reads in any colour of water, whiter the harder it's pressed; no edge at its foot
      const nx = x / rx, up = y < 0 ? y / (H * wob) : y / ry, d = nx * nx + up * up;
      if (d > 1) return;
      const lit = -nx * 0.6 - up * 0.8;
      if (d < q * 0.72) out.c = WHITE;
      else if (d < q * 1.1 || (lit > 0.5 && d > 0.2)) out.c = C[6];
      else if (d > 0.82) p.blend(x, y, lit > 0 ? C[6] : C[3], 0.6 * (1 - d) * 5);
      else p.blend(x, y, lit > 0.12 ? C[5] : lit > -0.25 ? C[4] : C[3], 0.8);
    });
  }

  const update = (dt) => {
    t += dt;
    const u = after(), H = top(u);
    if (once("erupt", ERUPT)) {
      lights.add(0, -46, 96, C[5], 0.8, 0.5);
      lights.add(0, -6, 40, WHITE, 0.7, 0.1);
      rings.add(0, 0, 8 * K, RING, 1.15, { n: 2, gap: 5, k: 1.35, hot: 0.14, glint: 1 });
      rings.add(0, 0, 5 * K, RING * 0.66, 1, { n: 1, k: 0.9, delay: 0.14 });
      // the first sheet of spray, thrown up fast and fine
      for (let i = 0; i < 46; i++) {
        const a = R.range(0, TAU), v = R.range(40, 120) * K;
        drops.add({ x: Math.cos(a) * 4 * K, z: Math.sin(a) * 4 * K, h: R.range(1, 8) * K, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: R.range(170, 330) * K, s: R.chance(0.3) ? 2 : 1, delay: R.range(0, 0.05) });
      }
      // mist rolls out low along the water, all round
      for (let i = 0; i < 12; i++) {
        const a = R.range(0, TAU), c = Math.cos(a), s = Math.sin(a) * SY, d = R.range(4, 12) * K, v = R.range(25, 66) * K;
        mist.add(c * d, s * d - R.range(1, 7), c * v, s * v - R.range(4, 16), R.range(5, 8), R.range(13, 21), R.range(0.6, 1), R.chance(0.5) ? C[6] : C[5], R.range(0.26, 0.38), R.range(0, 0.08));
      }
    }
    if (once("flakes", ERUPT + 0.03))
      for (let i = 0; i < 16; i++) {
        const a = R.range(0, TAU);
        ps.spawn(P.FLAKE, Math.cos(a) * 9 * K, Math.sin(a) * 9 * K * SY - R.range(8, 22) * K, Math.cos(a) * R.range(25, 80) * K, -R.range(50, 130) * K, R.range(0.4, 0.8), R.chance(0.5) ? WHITE : C[6], R.range(0.8, 1.4));
      }
    if (once("tear", ERUPT + TEAR)) {
      // the beads on the finger tips tear off and arc away
      const h = height(TEAR), rt = lip(TEAR);
      for (const f of spikes) {
        const a = f.a + R.range(-0.08, 0.08), v = R.range(32, 96) * K, L = h * f.L;
        drops.add({ x: Math.cos(f.a) * (rt + L * 0.45), z: Math.sin(f.a) * rt, h: h + L + 1, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: R.range(110, 210) * K, s: R.chance(0.4) ? 3 : 2 });
      }
    }
    // as the crown gives way its lip comes apart into drops
    if (u > 0.13 && u < 0.3 && R.chance(0.3)) {
      const a = R.range(0, TAU), rt = lip(u), v = R.range(15, 45) * K;
      drops.add({ x: Math.cos(a) * rt, z: Math.sin(a) * rt, h: scallop(a, height(u)) * R.range(0.6, 1), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: R.range(-10, 45) * K, s: R.chance(0.3) ? 2 : 1 });
    }
    // the jet tears along its length, flinging water up and out
    if (u > 0.02 && u < 0.3 && R.chance(0.45)) {
      const v = R.range(0.1, 0.92), a = R.range(0, TAU), w = reach(v) * 0.8, s = R.range(30, 80) * K;
      drops.add({ x: Math.cos(a) * w, z: Math.sin(a) * w, h: H * v, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vh: R.range(40, 220) * K * (1 - u * 2), s: R.chance(0.25) ? 2 : 1 });
    }
    if (once("break", ERUPT + 0.3)) {
      // the pressure goes: what's left of the spear falls apart into heavy drops and rains back down the way it came
      for (let i = 0; i < 16; i++) {
        const v = R.range(0.1, 1), a = R.range(0, TAU), s = R.range(4, 26) * K;
        drops.add({ x: Math.cos(a) * 2, z: Math.sin(a) * 2, h: H * v, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vh: R.range(-30, 70) * K, s: R.chance(0.5) ? 3 : 2 });
      }
      for (let i = 0; i < 4; i++) mist.add(R.range(-3, 3) * K, -H * R.range(0.3, 0.9), R.range(-14, 14) * K, -R.range(4, 12), 5, R.range(9, 14), R.range(0.5, 0.8), C[6], 0.26);
    }
    if (once("slump", ERUPT + 0.62)) {
      rings.add(0, 0, 3 * K, RING * 0.5, 0.75, { n: 2, gap: 4, k: 0.9 });
      for (let i = 0; i < 5; i++) mist.add(R.range(-6, 6) * K, -R.range(1, 4) * K, R.range(-30, 30) * K, -R.range(3, 10), 5, R.range(11, 17), R.range(0.5, 0.75), C[5], 0.24);
    }
    for (let i = plinks.length - 1; i >= 0; i--) if ((plinks[i].age += dt) > 0.14) plinks.splice(i, 1);
    drops.update(dt);
    rings.update(dt);
    mist.update(dt);
    ps.update(dt);
    lights.update(dt);
  };

  for (let i = 0, n = Math.round(LAG / STEP); i < n; i++) update(STEP);

  return {
    update,
    drawBack(p) {
      const u = after();
      // the water comes in: rings closing on the middle, tighter and brighter as they near it
      for (let i = 0; i < RINGS; i++) {
        const q = (t - i * 0.075) / 0.17;
        if (q > 0 && q < 1) ring(p, 0, 0, 7 + 74 * (1 - ease.inQuad(q)), SY, 0.34 + 0.46 * q, C, { n: 1, seed: S + i, wob: 1.4 });
      }
      // the surface sags round the squeezed water, and is punched open by the blow
      const dip = smooth(SQUEEZE, ERUPT, t) * (1 - smooth(0.12, 0.26, u)), bowl = (22 + 8 * smooth(0, 0.1, u)) * dip;
      if (bowl > 0.8)
        p.shade(-bowl, -bowl * SY, bowl, bowl * SY, (x, y) => {
          const d = Math.hypot(x / bowl, y / (bowl * SY));
          if (d < 1) p.blend(x, y, C[1], 0.62 * (1 - d * d));
        });
      rings.draw(p, C, -1);
      if (u >= 0) crown(p, true);
      drops.draw(p, C, "back");
    },
    draw(p) {
      const u = after(), H = top(u);
      // the water runs in over the surface, slowly at first
      for (const r of runs) {
        const q = (t - r.at) / r.fly;
        if (q <= 0 || q >= 1) continue;
        const at = (k) => {
          const d = r.far * (1 - ease.inCubic(k)) + 4, a = r.a + r.twist * ease.inQuad(k);
          return [Math.cos(a) * d, Math.sin(a) * d * SY];
        };
        const [x, y] = at(q), [x0, y0] = at(Math.max(0, q - 0.14));
        p.line(x0, y0 + 1, x, y + 1, C[4]);
        p.line(x0, y0, x, y, C[6]);
        p.circle(x, y, q > 0.4 ? 1.6 : 1.1, WHITE);
        p.glow(x, y, 6, C[5], 0.45);
      }
      rings.draw(p, C, 1);
      if (u > 0.2) {
        const rx = K * (5 + 12 * ease.outCubic(clamp((u - 0.2) / 0.7))), k = smooth(0.2, 0.32, u) * (1 - smooth(0.5, 1.3, u)) * 0.9;
        lace(p, 0, 0, rx, rx * SY + 0.5, k, C, t, S);
      }
      if (u < 0) heap(p);
      spear(p, H, girth(u));
      if (u >= 0) crown(p, false);
      for (const q of plinks) {
        const k = q.age / 0.14;
        if (k < 0.5) p.px(q.x, q.y, WHITE);
        if (q.s > 1) p.line(q.x, q.y - 1, q.x, q.y - 1 - 4 * (1 - k), k < 0.4 ? WHITE : C[6]);
        p.glow(q.x, q.y, 4, C[5], 0.3 * (1 - k));
      }
      drops.draw(p, C, "front");
      // the blow: a flat white flash on the surface for two frames
      if (u >= 0 && u < 0.07) {
        p.ellipse(0, 0, 13 * K, 13 * K * SY, (d) => (d < 0.6 ? WHITE : C[6]));
        sparkle(p, 0, -3 * K, 6 * K * (1 - u / 0.07), C[6], C[5], 0.5);
      }
      mist.draw(p, C[5]);
      ps.draw(p);
      lights.draw(p);
      // the disturbed water keeps a cool light on it while it settles
      if (u > 0) p.glow(0, -2, 40, C[4], 0.2 * (1 - smooth(0, 1.1, u)));
    },
  };
}
