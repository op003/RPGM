// Something coming up out of the water. Local, in the water of Splash (pixelfx 0.3.0, src/fx/water/splash.js, MIT; its droplets after Sprite
// Fusion's open-source blood by Hugo Duprez, MIT), but with its physics turned round: nothing is thrown up. The surface bulges, shoves a low
// swell outward and parts, and the water that was lifted runs down off whatever came up, in rivulets and drips that fall straight back,
// landing with a fleck and a ring, on a plane tilted to 0.6. Foam closes the waterline last.
import { Rng, fit, clamp, smooth, ease, TAU, WHITE } from "../vendor/src/core/index.js";
import { WATER, Drops, Ripples, lace } from "../vendor/src/fx/water/_lib.js";

export const meta = {
  name: "Water emerge",
  desc: "Something rises out of the water: the surface bulges and parts, a low swell rolls outward, and the lifted water runs down in rivulets and drips, leaving rings and a little foam.",
  size: [190, 130],
  origin: [95, 84],
  duration: 1.3,
  loop: false,
  fps: 30,
  options: { palette: WATER, seed: 3 },
};

// A bullet shows its first frame two ticks late, so the clock starts that far on. The surface parts at BREAK
const STEP = 1 / 120, LAG = 2 / 60, SY = 0.6, G = 620, BREAK = 0.2, RUNS = 16, DRIPS = 15;

export function create(o) {
  const C = fit(o.palette, 8), S = o.seed, R = new Rng(S);
  const rings = new Ripples({ sy: SY }), plinks = [];
  const runs = Array.from({ length: RUNS }, (_, i) => ({ a: (i / RUNS) * TAU + R.range(-0.2, 0.2), at: BREAK + R.range(0, 0.34), from: R.range(18, 34), fly: R.range(0.22, 0.34), out: R.range(9, 16) }));
  const drops = new Drops({
    sy: SY,
    g: G,
    onLand: (d) => {
      rings.add(d.x, d.z, 0.6, 2 + d.s * 1.4, 0.3, { n: 1, k: 0.8, hot: 0.05 });
      plinks.push({ x: d.x, y: d.z * SY, age: 0 });
    },
  });
  let t = 0;
  const done = new Set(), once = (key, at) => !done.has(key) && t >= at && done.add(key);

  // the bulge: the surface lifting, lit like a ball so it reads in any colour of water, with no edge at its foot
  function bulge(p) {
    const q = smooth(0, BREAK, t), gone = smooth(BREAK, BREAK + 0.18, t), rx = (8 + 18 * q) * (1 + 0.28 * gone), H = (3 + 17 * ease.outCubic(q)) * (1 - gone), ry = rx * SY * 0.7;
    if (H < 0.6) return;
    p.shade(-rx - 1, -H - 1, rx + 1, ry + 1, (x, y, out) => {
      const nx = x / rx, up = y < 0 ? y / H : y / ry, d = nx * nx + up * up;
      if (d > 1) return;
      // lit by the normal of the ball, so the bands of light curve round it
      const nz = Math.sqrt(1 - d), lit = -nx * 0.5 - up * 0.62 + nz * 0.6;
      if (lit > 0.95) out.c = C[6];
      else if (d > 0.84) p.blend(x, y, lit > 0 ? C[6] : C[3], 0.55);
      else p.blend(x, y, lit > 0.62 ? C[5] : lit > 0.3 ? C[4] : C[3], 0.76);
    });
  }

  // the swell: a low wave rolling out from where it parted, its crest lit on the side the light comes from, flattening as it goes
  function swell(p, back) {
    const u = (t - BREAK * 0.7) / 0.72;
    if (u <= 0 || u >= 1) return;
    const r = 16 + 42 * ease.outCubic(u), h = 7 * (1 - u) * (1 - u), n = Math.ceil(r * TAU * 1.5), k = 1 - u;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, s = Math.sin(a), c = Math.cos(a);
      if (s < 0 !== back) continue;
      // it breaks into dashes as it dies away
      if (Math.sin(a * 7 + S) + Math.sin(a * 13 + 1) < 2.2 * u - 1.2) continue;
      const x = c * r, y = s * r * SY, lit = -c * 0.6 - s * 0.5;
      p.dot(x, y - h, lit > 0.45 ? WHITE : lit > -0.2 ? C[6] : C[5], Math.min(1, k * 2));
      for (let j = 0; j < h - 1; j++) p.dot(x, y - j, j < h * 0.5 ? C[4] : C[5], 0.7 * k);
    }
  }

  const update = (dt) => {
    t += dt;
    if (once("lift", 0.02)) rings.add(0, 0, 10, 32, 0.5, { n: 1, k: 0.75 });
    if (once("part", BREAK)) rings.add(0, 0, 14, 54, 0.9, { n: 2, gap: 5, k: 0.95 });
    // it drips: water hanging off whatever came up lets go and falls straight back
    if (t > BREAK && drops.count < 14 && t < 0.76 && R.chance(0.16)) {
      const a = R.range(0, TAU), r = R.range(6, 16);
      drops.add({ x: Math.cos(a) * r, z: Math.sin(a) * r, h: R.range(18, 40), vx: Math.cos(a) * R.range(0, 10), vz: Math.sin(a) * R.range(0, 10), vh: R.range(-8, 6), s: R.chance(0.4) ? 2 : 1 });
    }
    for (let i = plinks.length - 1; i >= 0; i--) if ((plinks[i].age += dt) > 0.14) plinks.splice(i, 1);
    drops.update(dt);
    rings.update(dt);
  };

  for (let i = 0, n = Math.round(LAG / STEP); i < n; i++) update(STEP);

  return {
    update,
    drawBack(p) {
      rings.draw(p, C, -1);
      swell(p, true);
      drops.draw(p, C, "back");
    },
    draw(p) {
      rings.draw(p, C, 1);
      bulge(p);
      // foam closes round the waterline
      const fk = smooth(BREAK, BREAK + 0.2, t) * (1 - smooth(0.6, 1.2, t)) * 0.62;
      if (fk > 0) lace(p, 0, 0, 16 + 16 * fk, (16 + 16 * fk) * SY + 0.5, fk, C, t + 0.4, S);
      swell(p, false);
      // rivulets run down off it, slowly at first, spreading as they reach the water
      for (const s of runs) {
        const q = (t - s.at) / s.fly;
        if (q <= 0 || q >= 1) continue;
        const at = (k) => {
          const e = k * k, d = 7 + s.out * e;
          return [Math.cos(s.a) * d, Math.sin(s.a) * d * SY - s.from * (1 - e)];
        };
        const [x, y] = at(q), [x0, y0] = at(Math.max(0, q - 0.3));
        p.line(x0 + 1, y0, x + 1, y, C[5]);
        p.line(x0, y0, x, y, C[6]);
        p.circle(x, y, 1.1, WHITE);
      }
      for (const q of plinks) if (q.age < 0.07) p.px(q.x, q.y, WHITE);
      drops.draw(p, C, "front");
      p.glow(0, -4, 22, C[4], 0.16 * (1 - smooth(0.2, 1, t)));
    },
  };
}
