// Water orb (pixelfx 0.3.0, src/fx/water/water-orb.js, MIT; the orb's build after Sprite Fusion's open-source energy orb by Hugo
// Duprez, MIT) as a spell. Upstream's orb hangs over a floor, with a caustic under it and a drip landing on it. A game carries this
// one through the air, so it stays at the origin with no floor and no drip, and its motion runs on whole cycles of a 1.2 s loop.
// It plays in two parts. `hold` is the orb. `in` is local and lasts as long as the game's wind-up: drops and threads of water are
// pulled in out of the air on a spiral, swell into a lumpy blob, which squashes and stretches as it settles and snaps into a sphere.
// `in` runs on the loop's own clock, so its next frame would be the loop's first. In flight it is Water orb fly, the same drawing pulled
// out of shape, sharing what lights the inside of it (shading).
import { fit, rng, cycle, clamp, smooth, ease, sparkle, TAU, WHITE } from "../vendor/src/core/index.js";
import { WATER, bead } from "../vendor/src/fx/water/_lib.js";

export const meta = {
  name: "Water orb",
  desc: "Drops of water spiral in out of the air and swell into a wobbling sphere: a current circles inside it, it shines, spray orbits it. It stays on the spot: the game moves it.",
  size: [160, 160],
  origin: [80, 80],
  duration: 1.2,
  loop: true,
  fps: 30,
  options: { palette: WATER, radius: 14, seed: 2 },
};

const FPS = 30, LOOP = 36, RISE = 37, D = meta.duration;
// The wind-up, in seconds: the last drop has landed by WHOLE, the wobble has died by STILL, the glint is gone by SETTLED and from then on `in` is the orb itself
const DROPS = 30, THREADS = 5, WHOLE = 0.74, STILL = 1.04, GLINT = 0.94, SETTLED = 1.12;
export const PARTS = { in: { seconds: RISE / FPS }, hold: { loop: D } };

// size, wobble and the squash shape it while it forms; pull(a) moves what's inside it along the ray at angle a
const SHAPED = { size: 1, wobble: 1, sx: 1, sy: 1, current: 1, shine: 1, motes: 1, pull: null };
// the skin wobbles: radius at angle a
export const skin = (a, R, T, wobble) => R + wobble * (Math.sin(a * 3 + T * 2) * 0.6 + Math.sin(a * 5 - T * 3) * 0.35);

// motes of spray on tilted orbits round it: position, and whether it's in front
export function motes(ph, R) {
  return Array.from({ length: 7 }, (_, i) => {
    const a = (i / 7) * TAU + ph * TAU * (i % 2 ? 1 : -1), r = R + 4 + (i % 3) * 2.5, tilt = (i - 3) * 0.22, x = Math.cos(a) * r, z = Math.sin(a);
    return { x: x * Math.cos(tilt), y: x * Math.sin(tilt) + z * r * 0.28, z, i };
  });
}

/** The orb at clock t. shape shapes it (see SHAPED). */
export function orb(p, C, t, o, shape = SHAPED) {
  const v = { ...SHAPED, ...shape }, ph = t / D, T = ph * TAU, R = o.radius * v.size, { sx, sy, wobble } = v;
  if (v.motes && v.shine > 0.5) for (const m of motes(ph, R)) if (m.z < 0) p.px(m.x, m.y, C[4]);
  p.glow(0, 0, R * 2.3, C[4], 0.26 + 0.04 * Math.sin(T * 2));
  // the body: see-through water, a lit rim, a lens that's dark on the side the light comes from and gathers it low on the far side
  p.shade(-R * sx - 4, -R * sy - 4, R * sx + 4, R * sy + 4, (x, y, out) => {
    const dx = x / sx, dy = y / sy, d = Math.hypot(dx, dy), r = skin(Math.atan2(dy, dx), R, T, wobble);
    if (d > r) return;
    const q = d / r, lit = (-dx - dy) / Math.SQRT2 / Math.max(0.5, d);
    if (q > 0.9 || r < 3) {
      out.c = lit > 0.35 ? WHITE : lit > -0.2 ? C[5] : C[3];
      return;
    }
    const gather = Math.max(0, (dx + dy) / Math.SQRT2 / r) * q, raw = v.current < 0.6 ? 1 : 0;
    p.blend(x, y, gather > 0.45 ? C[4] : gather > 0.25 ? C[3 + raw] : q > 0.7 ? C[2 + raw] : C[1 + raw], gather > 0.25 ? 0.7 : 0.35 + 0.3 * q);
  });
  shading(p, C, t, o, v);
}

/** What's inside the orb and on it: the current, bubbles, the shine, motes. */
export function shading(p, C, t, o, v) {
  const ph = t / D, T = ph * TAU, R = o.radius * v.size, { sx, sy, pull } = v;
  // where a point of the round orb ends up
  const at = (x, y) => {
    const m = pull ? pull(Math.atan2(y, x)) : 1;
    return [x * m, y * m];
  };
  // the current inside: streaks circling on a tilted plane, bright where they pass in front
  for (let k = 0; k < 3 && v.current > 0; k++) {
    const rr = R * (0.38 + 0.2 * k), tilt = -0.5 + k * 0.35, spin = T * (k % 2 ? -1 : 1) + k * 2;
    for (let s = 0; s < 1; s += 0.012) {
      const a = spin + s * TAU, x = Math.cos(a) * rr, z = Math.sin(a), y = x * Math.sin(tilt) * 0.6 + z * rr * 0.62, dash = (s * 3 + k * 0.3) % 1;
      if (dash > 0.62 * v.current) continue;
      const [X, Y] = at(x * Math.cos(tilt) * sx, y * sy);
      p.px(X, Y, z > 0 ? (dash < 0.1 ? WHITE : dash < 0.4 ? C[6] : C[5]) : C[3]);
    }
  }
  if (v.shine <= 0.5) return;
  // bubbles drift up inside it
  cycle(t, D, 6, o.seed, (g) => g.range(0.5, 0.9), (age, life, r) => {
    const k = age / life, x = r.range(-0.5, 0.5) * R + Math.sin(age * 8 + r.range(0, TAU)) * 1.2, y = R * 0.6 - k * R * 1.2;
    if (Math.hypot(x, y) > R * 0.8) return;
    p.px(...at(x, y), k < 0.8 ? C[6] : WHITE);
  });
  // the shine: a bright crescent up on the left, a small refracted glint low on the right
  for (let a = 1.12; a < 1.4; a += 0.006)
    for (let w = -0.8; w <= 0.8; w += 0.4) {
      const u = (a - 1.12) / 0.28, r = R * 0.74 + w;
      p.px(...at(Math.cos(a * Math.PI) * r, Math.sin(a * Math.PI) * r), u > 0.25 && u < 0.75 && w > -0.2 ? WHITE : C[6]);
    }
  p.px(...at(-R * 0.45, -R * 0.62), WHITE);
  p.px(...at(R * 0.48, R * 0.5), C[6]);
  // motes in front
  if (v.motes)
    for (const m of motes(ph, R))
      if (m.z >= 0) {
        p.px(m.x, m.y, WHITE);
        p.glow(m.x, m.y, 4, C[5], 0.3);
      }
  // where the lens brings the light to a point, low on the far side: a bright fleck, pulsing
  const [fx, fy] = at(R * 0.36, R * 0.4), pulse = 0.8 + 0.2 * Math.sin(T * 4);
  p.circle(fx, fy, 1.4, C[6]);
  p.px(fx, fy, WHITE);
  p.glow(fx, fy, 7, C[5], 0.4 * pulse);
  p.glow(0, 0, R * 1.3, C[5], 0.2);
  p.glow(-R * 0.4, -R * 0.5, 5, WHITE, 0.22);
}

function rise(o) {
  const C = fit(o.palette, 8), g = rng(o.seed, 21);
  const drops = Array.from({ length: DROPS }, (_, i) => {
    const q = i / DROPS, fly = g.range(0.26, 0.4);
    return { born: q * (WHOLE - 0.4) + g.range(0, 0.06), fly, a: g.range(0, TAU), r: g.range(30, 62), twist: g.range(1.1, 2), s: g.chance(0.3) ? 3 : g.chance(0.5) ? 2 : 1 };
  });
  const threads = Array.from({ length: THREADS }, (_, i) => ({ at: 0.04 + (i / THREADS) * 0.34 + g.range(0, 0.04), fly: g.range(0.4, 0.5), a: (i / THREADS) * TAU * 2 + g.range(-0.4, 0.4), r: g.range(44, 66), twist: g.range(1.8, 2.6) }));
  const flecks = Array.from({ length: 8 }, (_, i) => ({ a: (i / 8) * TAU + g.range(-0.3, 0.3), L: g.range(6, 13) }));
  // how much of the water has arrived by t: a drop lands with a gulp, and the volume makes the radius
  const mass = (t) => drops.reduce((sum, d) => sum + (d.s + 1) * smooth(-0.03, 0.03, t - d.born - d.fly), 0) / drops.reduce((sum, d) => sum + d.s + 1, 0);
  return {
    update() {},
    draw(p, t) {
      const n = Math.round(t * FPS), clock = ((((n - RISE) % LOOP) + LOOP) % LOOP) / FPS;
      if (t >= SETTLED) return orb(p, C, clock, o);
      const size = 0.12 + 0.88 * Math.cbrt(clamp(t > WHOLE ? 1 : mass(t))), R = o.radius * size, since = t - WHOLE;
      // it arrives lumpy, then squashes and stretches as the sphere pulls itself together
      const squash = since > 0 ? 0.3 * Math.exp(-since * 4.5) * Math.cos(since * TAU * 3.2) * (1 - smooth(STILL - WHOLE - 0.14, STILL - WHOLE, since)) : 0.16 * smooth(WHOLE - 0.12, WHOLE, t);
      const shape = { size, wobble: 1 + 2.1 * (1 - smooth(0.5, STILL, t)), sx: 1 + squash, sy: 1 - squash, current: smooth(0.55, 0.98, t), shine: smooth(0.5, 0.9, t) };
      // threads of water reeled in on a spiral
      for (const s of threads) {
        const u = (t - s.at) / s.fly;
        if (u <= 0 || u >= 1.4) continue;
        const head = ease.inQuad(clamp(u)), tail = ease.inQuad(clamp(u - 0.4));
        let lx = 0, ly = 0;
        for (let m = 0; m <= 20; m++) {
          const f = tail + (head - tail) * (m / 20), rad = R + (s.r - R) * (1 - f), ang = s.a + s.twist * f * f, x = Math.cos(ang) * rad, y = Math.sin(ang) * rad;
          if (m && head > tail && m > 3) {
            p.line(lx, ly, x, y, m > 13 ? C[6] : C[5]);
            if (m > 9) p.line(lx, ly + 1, x, y + 1, C[4]);
          }
          lx = x;
          ly = y;
        }
      }
      // drops pulled in, slowly at first
      for (const d of drops) {
        const u = (t - d.born) / d.fly;
        if (u <= 0 || u >= 1) continue;
        const at = (k) => {
          const e = ease.inCubic(k), rad = R * 0.7 + (d.r - R * 0.7) * (1 - e), ang = d.a + d.twist * ease.inQuad(k);
          return [Math.cos(ang) * rad, Math.sin(ang) * rad];
        };
        const [x, y] = at(u), [x0, y0] = at(u - 0.04);
        bead(p, x, y, (x - x0) * 30, (y - y0) * 30, u < 0.25 ? 1 : d.s, C, clamp(u / 0.2));
      }
      orb(p, C, clock, o, shape);
      if (t < 0.3) p.glow(0, 0, 10, C[6], 0.5 * smooth(0, 0.12, t));
      // it snaps into a sphere: a glint on the shine, a ring running off the skin and the last of the spray thrown clear
      const q = (t - GLINT) / (SETTLED - GLINT);
      if (q > 0 && q < 1) {
        const e = ease.outCubic(q), r = o.radius + 2 + 9 * e;
        p.ring(0, 0, r, 1, C[6], 1 - q);
        for (const f of flecks) p.dot(Math.cos(f.a) * (o.radius + 1 + f.L * e), Math.sin(f.a) * (o.radius + 1 + f.L * e), q < 0.5 ? WHITE : C[5], 1 - q);
        sparkle(p, -o.radius * 0.45, -o.radius * 0.62, 8 * (1 - q) + 2, WHITE, C[6], 0.5);
      }
    },
  };
}

export function create(o) {
  if (o.part === "in") return rise(o);
  const C = fit(o.palette, 8);
  return { update() {}, draw: (p, t) => orb(p, C, Math.round(t * FPS) / FPS, o) };
}
