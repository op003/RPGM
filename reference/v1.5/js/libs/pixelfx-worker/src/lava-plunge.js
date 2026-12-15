// Something falling into lava, in the molten rock of Lava geyser. Lava is denser and thicker than water, so it still splashes, but heavily: a thick lip
// heaves up round the dent and rolls outward, fat tongues stand up off it and tear into clots at their tips, a spatter of smaller drops goes up with them,
// and a blunt plug swells up the middle, sags and sinks back. The heave is a height field over the floor, so the floor itself is what rises: nothing lies
// on the surface and nothing stays. It settles in slow swells and a boil of fat bubbles.
import { Particles, Lights, P, Rng, fit, clamp, smooth, ease, noise, noise2, TAU } from "../vendor/src/core/index.js";
import { meta as geyser, SY, Swells, Soot, Blobs, bubble } from "./lava-geyser.js";

export const meta = {
  name: "Lava plunge",
  desc: "Something falls into lava: a thick lip heaves up and rolls outward, fat tongues tear into clots, a heavy spatter goes up, a blunt plug swells and sinks back, and it settles in slow swells and fat bubbles.",
  size: [180, 150],
  origin: [90, 104],
  duration: 1.4,
  loop: false,
  fps: 30,
  options: { palette: geyser.options.palette, seed: 6 },
};

// A bullet shows its first frame two ticks late, so the clock starts that far on
const STEP = 1 / 120, LAG = 2 / 60, G = 760, ANGLES = 64, TONGUES = 11, TONGUE_STEPS = 9, GLUGS = [0.6, 0.7, 0.8, 0.9, 1];

export function create(o) {
  const C = fit(o.palette, 8), S = o.seed, R = new Rng(S), phi = R.range(0, TAU);
  const BRIGHT = [0, 0, 0, 0, C[5], C[6], C[7]], DARK = [0, 0, 0, 0, C[2], C[1], C[1]];
  const swells = new Swells(), soot = new Soot(), lights = new Lights(), ps = new Particles({ rng: R, sparks: [C[7], C[6], C[5], C[3]] });
  const plinks = [], pops = [], bubbles = [], lumps = new Float32Array(ANGLES);
  // the tongues that stand up off the lip, each with its own height, lean and moment to tear
  const tongues = Array.from({ length: TONGUES }, (_, i) => ({ a: (i / TONGUES) * TAU + R.range(-0.2, 0.2), h: R.range(13, 25), reach: R.range(10, 22), fat: R.range(0.8, 1.3), at: R.range(0, 0.05), tear: R.range(0.25, 0.36), torn: false }));
  const drops = new Blobs({
    sy: SY,
    g: G,
    onLand: (d) => {
      // a clot goes back in with a slow ring and no splash
      plinks.push({ x: d.x, y: d.z * SY, s: d.s, age: 0 });
      swells.add(d.x, d.z * SY, 1, 4 + d.s * 2.6, 0.34, 0.75);
    },
  });
  let t = 0, lumpsAt = -1;
  const done = new Set(), once = (key, at) => !done.has(key) && t >= at && done.add(key);

  // the surface: a dent where it hit, the lip rolling out round it and the plug up the middle, all slow and all heavy
  const dent = () => 7 * ease.outCubic(clamp(t / 0.08)) * (1 - smooth(0.08, 0.34, t));
  const lipH = () => 15 * ease.outCubic(clamp(t / 0.18)) * (1 - smooth(0.24, 0.96, t));
  const lipR = () => 14 + 24 * ease.outCubic(clamp(t / 1));
  const plugH = () => 15 * Math.pow(Math.sin(Math.PI * clamp((t - 0.26) / 0.74)), 1.4);
  function surface(x, z, H, r0, w, plug) {
    const r = Math.hypot(x, z), a = Math.atan2(z, x), q = ((a / TAU + 1) * ANGLES) % ANGLES, i = Math.floor(q) % ANGLES, k = q - Math.floor(q), bump = lumps[i] * (1 - k) + lumps[(i + 1) % ANGLES] * k, e = (r - r0 * (1 + 0.14 * bump)) / w;
    return H * (1 + 0.42 * bump) * Math.exp(-e * e) + plug * Math.exp(-Math.pow(r / 10, 3.2));
  }

  // where a tongue is, v along it: it climbs off the lip, leans outward and droops at the tip
  function tonguePt(f, v, grow, slump) {
    // the near ones come at the viewer, so they stand straighter and taller or they'd lie flat along the lip
    const c = Math.cos(f.a), s = Math.sin(f.a), near = Math.max(0, s), r = lipR() * 0.92 + f.reach * (1 - 0.7 * near) * v * grow, h = lipH() * 0.72 + (f.h * (1 + 0.45 * near) * Math.sin(Math.min(1, v * 1.2) * Math.PI * 0.5) * grow - 7 * v * v * v) * (1 - slump);
    return [c * r, s * r * SY - h, c * r, s * r, h];
  }
  function tongue(p, f) {
    const grow = ease.outCubic(clamp((t - f.at) / 0.18)), fall = clamp((t - f.tear) / 0.26);
    if (grow <= 0 || fall >= 1) return;
    const slump = ease.inQuad(fall), end = 1 - 0.3 * fall;
    for (let pass = 0; pass < 2; pass++)
      for (let j = 0; j < TONGUE_STEPS; j++) {
        const v0 = (j / TONGUE_STEPS) * end, v1 = ((j + 1) / TONGUE_STEPS) * end, [x0, y0] = tonguePt(f, v0, grow, slump), [x1, y1] = tonguePt(f, v1, grow, slump), w = ((1 - v0) * (1 - v0) * 7.5 + 1.6) * f.fat;
        // the root melts into the lip: no outline there
        if (pass === 0) {
          if (v0 > 0.3) p.beam(x0, y0, x1, y1, w + 1.6, C[2]);
        } else p.beam(x0, y0, x1, y1, w, v0 > 0.45 ? C[5] : C[4]);
        if (pass === 1 && v0 > 0.3 && v0 < 0.7) p.line(x0 - w * 0.2, y0, x1 - w * 0.2, y1, C[6]);
      }
    if (!f.torn) {
      const [x, y] = tonguePt(f, end, grow, slump), r = 2.4 * f.fat;
      p.circle(x, y, r + 0.9, C[2]);
      p.circle(x, y, r, C[5]);
      p.dot(x - r * 0.4, y - r * 0.45, C[7]);
    }
  }

  function heave(p) {
    const H = lipH(), plug = plugH();
    if (H < 0.7 && plug < 0.7) return;
    if (lumpsAt !== t) {
      lumpsAt = t;
      for (let i = 0; i < ANGLES; i++) {
        const a = (i / ANGLES) * TAU;
        lumps[i] = noise(Math.cos(a) * 1.9 + Math.sin(a) * 1.3 + phi + t * 1.3, S) * 0.75 + noise(Math.cos(a) * 4.4 - Math.sin(a) * 3.1 - t * 2, S + 3) * 0.25;
      }
    }
    const fade = smooth(0.6, 5, Math.max(H, plug)), r0 = lipR(), w = 8 + 7 * clamp(t / 1), reach = r0 * 1.14 + w * 1.8, top = Math.max(H * 1.42, plug) + 1, bottom = reach * SY + 2;
    p.shade(-reach, -reach * SY - top, reach, bottom, (x, y, out) => {
      let h = -1;
      for (let k = top; k >= 0.9; k -= 1) {
        if (surface(x, (y + k) / SY, H, r0, w, plug) >= k) {
          h = k;
          break;
        }
      }
      if (h < 0) return;
      const z = (y + h) / SY, dx = surface(x + 1, z, H, r0, w, plug) - surface(x - 1, z, H, r0, w, plug), dz = surface(x, z + 1, H, r0, w, plug) - surface(x, z - 1, H, r0, w, plug);
      // lit from the upper left, by the slope of the surface
      const lit = dx * 0.24 + dz * 0.13, r = Math.hypot(x, z), a = Math.atan2(z, x), crust = noise2(r * 0.17 - t * 2.2, a * 2.6, S + 7);
      const lvl = 0.3 + lit + 0.16 * crust + 0.016 * h;
      // the body is the floor's own orange, yellow only where the light is full on it, the tile's dark browns only round the foot and in the deepest shade
      const c = h < 1.9 && H > 6 ? C[2] : lvl > 1.02 ? C[7] : lvl > 0.72 ? C[6] : lvl > 0.5 ? C[5] : lvl > 0.28 ? C[4] : lvl > -0.34 ? C[3] : C[2];
      // as it settles it's the floor again: it thins away instead of leaving a dark ring
      if (fade < 1) p.blend(x, y, c, fade);
      else out.c = c;
    });
  }

  const update = (dt) => {
    t += dt;
    if (once("hit", 0)) {
      lights.add(0, -4, 34, C[6], 0.5, 0.26);
      swells.add(0, 0, 24, 58, 0.9, 0.9);
      for (let i = 0; i < 6; i++) ps.spawn(P.SPARK, R.range(-6, 6), -R.range(2, 8), R.range(-60, 60), -R.range(30, 110), R.range(0.25, 0.5));
    }
    if (once("spatter", 0.04))
      for (let i = 0; i < 16; i++) {
        const a = R.range(0, TAU), v = R.range(34, 92), r = lipR() * 0.8;
        drops.add({ x: Math.cos(a) * r, z: Math.sin(a) * r, h: R.range(4, 12), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: R.range(130, 235), s: R.chance(0.3) ? 2 : 1, delay: R.range(0, 0.07) });
      }
    if (once("clots", 0.12))
      for (let i = 0; i < 9; i++) {
        const a = R.range(0, TAU), v = R.range(26, 70), r = lipR() * 0.9;
        drops.add({ x: Math.cos(a) * r, z: Math.sin(a) * r, h: R.range(8, 16), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: R.range(90, 175), s: i < 3 ? 4 : i < 7 ? 3 : 2, delay: R.range(0, 0.1) });
      }
    // the beads on the tongues' tips tear off and carry on outward
    for (const f of tongues)
      if (!f.torn && t >= f.tear) {
        f.torn = true;
        const [, , x, z, h] = tonguePt(f, 1, 1, 0), v = R.range(24, 56);
        drops.add({ x, z, h, vx: Math.cos(f.a) * v, vz: Math.sin(f.a) * v, vh: R.range(30, 90), s: R.chance(0.4) ? 4 : 3 });
      }
    if (once("swell", 0.46)) swells.add(0, 0, 40, 72, 0.8, 0.8);
    if (once("sink", 0.98)) swells.add(0, 0, 8, 42, 0.4, 0.7);
    if (once("soot", 0.14))
      for (let i = 0; i < 2; i++) soot.add(R.range(-20, 20), -R.range(38, 46), R.range(-10, 10), -R.range(34, 52), 3, R.range(7, 10), R.range(0.5, 0.7), 0.13);
    if (t > 0.1 && t < 0.9 && R.chance(0.03)) ps.spawn(P.EMBER, R.range(-22, 22), -R.range(4, 20), R.range(-10, 10), -R.range(24, 54), R.range(0.3, 0.45), C[6]);
    GLUGS.forEach((at, i) => {
      if (once("glug" + i, at)) {
        const a = R.range(0, TAU), r = R.range(2, 26);
        bubbles.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * SY, r: R.range(4, 7) - i * 0.4, age: 0, life: R.range(0.2, 0.26), vx: 0, vy: 0 });
      }
    });
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      if ((b.age += dt) < b.life) continue;
      bubbles.splice(i, 1);
      pops.push({ x: b.x, y: b.y - b.r * 0.4, r: b.r, age: 0 });
      swells.add(b.x, b.y, 1, 3 + b.r * 1.8, Math.min(0.28, 1.36 - t), 0.75);
    }
    for (let i = pops.length - 1; i >= 0; i--) if ((pops[i].age += dt) > 0.13) pops.splice(i, 1);
    for (let i = plinks.length - 1; i >= 0; i--) if ((plinks[i].age += dt) > 0.12) plinks.splice(i, 1);
    drops.update(dt);
    swells.update(dt);
    soot.update(dt);
    ps.update(dt);
    lights.update(dt);
  };

  for (let i = 0, n = Math.round(LAG / STEP); i < n; i++) update(STEP);

  return {
    update,
    drawBack(p) {
      swells.draw(p, BRIGHT, DARK, -1);
      drops.draw(p, C, "back");
    },
    draw(p) {
      swells.draw(p, BRIGHT, DARK, 1);
      // the dent: dark for the moment the surface is pressed down
      const d = dent();
      if (d > 0.4) {
        const rx = 14 + d;
        p.shade(-rx, -rx * SY, rx, rx * SY, (x, y) => {
          const q = (x * x + (y * y) / (SY * SY)) / (rx * rx);
          if (q < 1) p.blend(x, y, C[1], 0.1 * d * (1 - q));
        });
      }
      for (const f of tongues) if (Math.sin(f.a) < 0) tongue(p, f);
      heave(p);
      for (const f of tongues) if (Math.sin(f.a) >= 0) tongue(p, f);
      for (const b of [...bubbles].sort((q, w) => q.y - w.y)) bubble(p, b, C);
      for (const q of pops) {
        const g = q.age / 0.13, n = q.r > 4 ? 8 : 6, far = q.r * (0.8 + 1.1 * ease.outCubic(g));
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + q.r;
          p.dot(q.x + Math.cos(a) * far, q.y + Math.sin(a) * far * 0.8 - g * 2, g < 0.5 ? C[6] : C[3]);
          p.dot(q.x + Math.cos(a) * (far + 1), q.y + Math.sin(a) * (far + 1) * 0.8 - g * 2 + 1, C[1]);
        }
      }
      for (const q of plinks) {
        const g = q.age / 0.12;
        p.dot(q.x, q.y, g < 0.5 ? C[7] : C[4]);
        if (q.s > 2) p.line(q.x, q.y - 1, q.x, q.y - 1 - 3 * (1 - g), g < 0.5 ? C[6] : C[3]);
      }
      drops.draw(p, C, "front");
      soot.draw(p);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
