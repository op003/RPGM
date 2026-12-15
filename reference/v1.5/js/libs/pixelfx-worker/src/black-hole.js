// Black hole: local work after the game's own Effekseer spell (animation 209): a black ball with a violet inner glow, a
// white rim and broken blue-white rings turning inside it, a magenta disc wound round it, strands of light dragged down
// spirals into it, black and pink motes falling in. Its dithered tone ramp and the way debris stretches as it falls follow upstream's
// shadow/black-hole (pixelfx 0.3.0, MIT; after Sprite Fusion's open-source black-hole by Hugo Duprez, MIT), whose light-bent
// disc this does not use.
// It plays in three parts. `in` tears a hole in a point, swells the ball and unwinds the disc; `hold` is the loop; `out`
// winds the lot into a point. `in` runs on the loop's clock and `out` carries on from its first frame, so both join it pixel
// for pixel, as long as the game holds it for whole loops. It splits into two layers so characters can stand between them:
// this one, under them, is the ball, the far half of the disc and what falls in behind; black-hole-front, over them, is the
// near half and what falls in before it.
import { cycle, clamp, smooth, ease, rng, hex, TAU, WHITE } from "../vendor/src/core/index.js";
import { halo, unlight } from "../vendor/src/fx/shadow/_lib.js";

export const meta = {
  name: "Black hole",
  desc: "A black ball with a white rim and broken rings turning inside, a magenta disc wound round it, motes falling in.",
  size: [272, 180],
  origin: [136, 90],
  duration: 1.2,
  loop: true,
  fps: 30,
  options: { seed: 3 },
};

const D = meta.duration, SPAWN = 0.7, CLOSE = 0.4, TEAR = 0.14, A = TAU / D;
export const PARTS = { in: { seconds: SPAWN }, hold: { loop: D }, out: { seconds: CLOSE } };

// the ball's radius, the disc's, how far it's tipped towards us and turned on the screen
const R = 30, RD = 118, SI = 0.24, TILT = -0.08, CT = Math.cos(TILT), ST = Math.sin(TILT);
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const dither = (x, y) => BAYER[((Math.floor(y) & 3) << 2) | (Math.floor(x) & 3)];
const ramp = (list) => list.map(hex);

const DISC = ramp(["#1b0c38", "#2c1270", "#4422bc", "#7a2ce6", "#b638ee", "#ec50e6", "#ff90f0", "#ffd6f8", "#ffffff"]);
const FRESNEL = ramp(["#05030a", "#0d0620", "#1e0b40", "#3a1378", "#6a1fb8", "#a033e0", "#d86cf2"]);
const SWIRL = ramp(["#16307e", "#2a66d4", "#56b4ff", "#bff0ff"]);
const INK = hex("#07040e"), LILAC = hex("#ecc8ff"), VIOLET = hex("#6f2cc0"), PINK = hex("#ffb4f4"), MAGENTA = hex("#e848e8"), ORCHID = hex("#a64ae0");

// rings inside the ball, as shares of its radius; each is broken into m arcs and turns k/m of the way round a loop
const RINGS = [
  { at: 0.22, w: 0.05, m: 2, k: 1, off: 0.4 },
  { at: 0.46, w: 0.042, m: 3, k: 1, off: 2.2 },
  { at: 0.7, w: 0.036, m: 4, k: 1, off: 4.1 },
];
// streams of light peeling off the disc: each leaves it at radius `far`, `turn` radians back along the disc's own spin from
// where it meets the ball (`end`), and `at` is when in the loop it sets off. Those meeting the lower half pass before the ball.
const STRANDS = [
  { at: 0.04, end: 1.15, turn: 2.3, far: 84, life: 0.56 },
  { at: 0.28, end: 4.4, turn: 2.1, far: 76, life: 0.52 },
  { at: 0.52, end: 2.05, turn: 2.5, far: 92, life: 0.58 },
  { at: 0.76, end: 5.3, turn: 2.2, far: 80, life: 0.54 },
];
const TAIL = 0.85;

// how the frame is drawn: r the ball's radius, rim its white edge, s how far the disc has been drawn in (1 at rest), turn a
// twist on the disc, reach its outer edge in its own plane, k its brightness, motes and strands how much of those shows
const REST = { r: R, rim: 1.7, s: 1, turn: 0, reach: Infinity, k: 1, motes: 1, strands: 1 };

// brightness of the disc at a point of its plane: three spiral arms over finer ones, each turning a whole number of its
// repeats a loop. Fine arcs read as streaks wound round the ball.
function disk(rho, th, t) {
  const inner = R * 0.94;
  if (rho < inner || rho > RD) return 0;
  const l = Math.log(rho / R), ph = A * t;
  const arms = 0.5 + 0.5 * Math.cos(3 * th + 6.5 * l - ph);
  const weave = 0.5 + 0.5 * Math.cos(5 * th + 11 * l - ph);
  const fine = 0.5 + 0.5 * Math.cos(13 * th + 24 * l - 2 * ph);
  const env = smooth(inner, inner + 7, rho) * Math.pow(1 - smooth(R * 1.25, RD, rho), 1.5);
  return env * (0.24 + 0.76 * arms * arms) * (0.58 + 0.42 * weave) * (0.72 + 0.28 * fine) * 2.05;
}

// one half of the disc, seen tipped: near, the half before the ball. Its colour stays dithered but the pixels are truly
// translucent, the dim ones more so, so what stands behind the near half still shows; both halves share this, so no seam.
function plane(p, t, v, near) {
  const X = Math.min(RD, v.reach * 1.1) * v.s + 3, Y = X * SI + X * 0.1 + 3, n = DISC.length;
  if (X < 2 || v.k <= 0) return;
  p.each(-X, -Y, X, Y, (x, y, sx, sy) => {
    const u = x * CT + y * ST, w = -x * ST + y * CT;
    if (near ? w < 0 : w >= 0) return;
    const Z = w / SI, rho = Math.sqrt(u * u + Z * Z) / v.s;
    if (rho > RD || rho > v.reach) return;
    const th = Math.atan2(Z, u) + v.turn, I = disk(rho, th, t) * v.k * (1 - 0.18 * (u / rho));
    if (I < 0.07) return;
    const f = clamp(I) * (n - 1);
    let i = Math.floor(f);
    if (f - i > dither(x, y)) i = Math.min(n - 1, i + 1);
    p.blendPx(sx, sy, DISC[i], 0.62 + 0.38 * clamp(I));
    if (i >= n - 3) p.add(sx, sy, DISC[i], 0.22);
  });
}

// the ball: void black, a violet glow under the skin, a white rim, the broken rings turning inside
function ball(p, t, v) {
  const r = v.r, ph = A * t, E = r + 4;
  if (r < 0.4) return;
  p.glow(0, 0, r + 36, VIOLET, 0.22);
  halo(p, 0, 0, r - 0.5, r + 13, MAGENTA, 0.42);
  unlight(p, -r, -r, r, r, (x, y) => x * x + y * y < (r - 0.6) ** 2);
  p.shade(-E, -E, E, E, (x, y, out) => {
    const d = Math.sqrt(x * x + y * y);
    if (d > E) return;
    // a dark line round it, so its rim stands out on a bright floor
    if (d >= r) {
      out.a = 0.55 * (1 - (d - r) / 4);
      return INK;
    }
    const th = Math.atan2(y, x);
    if (d > r - v.rim) {
      out.k = 0.3;
      return Math.cos(7 * th + 2 * ph) > -0.5 ? WHITE : LILAC;
    }
    const e = d / r;
    for (const q of RINGS) {
      const at = q.at * r * (1 + 0.08 * Math.cos(2 * th + q.off)), dd = Math.abs(d - at) / Math.max(0.6, q.w * r);
      if (dd >= 1) continue;
      // arcs that taper off behind a bright head: thinner where the arc is weak, white where it's strongest
      const g = Math.pow(0.5 + 0.5 * Math.cos(q.m * th - q.k * ph + q.off), 0.8) * (0.74 + 0.26 * Math.cos(3 * q.m * th - 2 * q.k * ph));
      if (g < 0.3 + 0.4 * dd) {
        // the rest of the ring, faint and broken, so the arcs read as bright stretches of a whole circle
        if (dd < 0.45 && g > 0.06 && dither(x, y) < 0.55) return SWIRL[0];
        continue;
      }
      if (g > 0.76) {
        out.k = 0.3;
        return WHITE;
      }
      return SWIRL[Math.min(SWIRL.length - 1, Math.floor(g * 5.2))];
    }
    const f = Math.pow(clamp((e - 0.42) / 0.58), 1.5) * (FRESNEL.length - 1);
    let i = Math.floor(f);
    if (f - i > dither(x, y)) i = Math.min(FRESNEL.length - 1, i + 1);
    return FRESNEL[i];
  });
}

// black and pink motes falling in on the disc's plane, stretching into streaks as they near the ball
function motes(p, t, v, near, seed) {
  if (v.motes <= 0) return;
  cycle(t, D, 40, seed + 1, (g) => g.range(0.7, 1.15), (age, L, q) => {
    const ph0 = q.range(0, TAU), rho0 = q.range(46, RD + 8), dark = q.chance(0.5), size = dark ? q.range(1, 2.5) : q.range(0.5, 1.4), lift = q.range(-9, 9);
    const at = (aa) => {
      const u = clamp(aa / L), rho = (rho0 - (rho0 - R) * Math.pow(u, 1.8)) * v.s, ph = ph0 + 1.7 * Math.pow(u, 1.6) + v.turn, sy = Math.sin(ph) * rho * SI + lift * (1 - u) * v.s;
      const sx = Math.cos(ph) * rho;
      return { x: sx * CT - sy * ST, y: sx * ST + sy * CT, front: Math.sin(ph) > 0, rho };
    };
    const a = at(age);
    if (a.front !== near) return;
    const fade = Math.min(1, age * 7) * v.motes, heat = 1 - smooth(R * 1.1, R * 1.9, a.rho / v.s);
    if (fade <= 0) return;
    if (heat > 0.05) {
      const b = at(age - 0.05);
      p.line(b.x, b.y, a.x, a.y, (u) => (u > 0.6 ? WHITE : MAGENTA), fade);
    } else if (dark) {
      p.circle(a.x, a.y, size, INK, fade);
      if (size > 1.6) p.dot(a.x - 0.6, a.y - 0.8, MAGENTA, fade);
    } else {
      p.circle(a.x, a.y, size, PINK, fade);
      p.glow(a.x, a.y, 4, MAGENTA, 0.3 * fade);
    }
  });
}

// streams of light dragged off the disc and down a spiral into the ball: flat on the disc and dim where they leave it,
// lifting into a round orbit and heating to white as they near the ball, so each one reads as joined to it. It goes out at
// the rim with a spark.
function strands(p, t, v, near) {
  if (v.strands <= 0) return;
  for (const b of STRANDS) {
    if (Math.sin(b.end) > 0 !== near) continue;
    const age = (t / D - b.at + 1) % 1;
    if (age >= b.life) continue;
    const u = age / b.life, head = (1 + TAIL) * Math.pow(u, 1.6), tail = head - TAIL, a = v.strands * Math.min(1, u * 6);
    const at = (s) => {
      const rho = (b.far - (b.far - R) * Math.pow(s, 1.4)) * v.s, ph = b.end - b.turn * (1 - Math.pow(s, 1.3)), q = 0.3 + 0.7 * s * s;
      const sx = Math.cos(ph) * rho, sy = Math.sin(ph) * rho * q;
      return { x: sx * CT - sy * ST, y: sx * ST + sy * CT };
    };
    for (let i = 0, n = Math.ceil(b.far * 4.5); i <= n; i++) {
      const s = i / n;
      if (s < tail || s > head) continue;
      const q = at(s), k = Math.min(1, ((s - tail) / TAIL) * 3), fade = a * k * (0.45 + 0.55 * s);
      p.dot(q.x, q.y, s > 0.8 ? WHITE : s > 0.55 ? PINK : s > 0.3 ? MAGENTA : ORCHID, fade);
      if (s > 0.6) p.dot(q.x, q.y + 1, s > 0.85 ? WHITE : PINK, fade);
    }
    if (head >= 1) {
      const q = at(1), k = 1 - (head - 1) / TAIL;
      p.glow(q.x, q.y, 11, PINK, 0.8 * k * a);
      p.circle(q.x, q.y, 0.6 + 1.8 * k, WHITE, k * a);
    }
  }
}

// a whole frame of one layer
function frame(p, t, v, front, seed) {
  if (front) {
    plane(p, t, v, true);
    motes(p, t, v, true, seed);
    strands(p, t, v, true);
    return;
  }
  plane(p, t, v, false);
  motes(p, t, v, false, seed);
  strands(p, t, v, false);
  ball(p, t, v);
}

// the tear: streaks racing to a point, a flash, a thin ring thrown off as the ball bursts out of it
function tear(p, t, front, seed) {
  const q = t / TEAR;
  if (!front && q < 1.1) {
    for (let i = 0; i < 16; i++) {
      const g = rng(seed, 7, i), a = g.range(0, TAU), far = g.range(34, 74), start = g.range(0, 0.45), u = clamp((q - start) / 0.55);
      if (u <= 0 || u >= 1) continue;
      const d0 = far * (1 - ease.inQuad(u)), d1 = far * (1 - ease.inQuad(Math.max(0, u - 0.22)));
      p.line(Math.cos(a) * d1, Math.sin(a) * d1, Math.cos(a) * d0, Math.sin(a) * d0, (w) => (w > 0.6 ? WHITE : MAGENTA), 0.9);
    }
    p.glow(0, 0, 8 + 20 * q, MAGENTA, 0.5 * Math.min(1, q));
    p.circle(0, 0, 0.6 + 1.2 * Math.min(1, q), q < 0.8 ? INK : WHITE);
  }
  const u = (t - TEAR) / 0.34;
  if (front && u >= 0 && u < 1) {
    const rr = 12 + 56 * ease.outQuad(u), k = 1 - u;
    p.ring(0, 0, rr, Math.max(1, 2.4 * k), u < 0.3 ? WHITE : PINK, k);
    p.glow(0, 0, 40 * k + 8, MAGENTA, 0.5 * k * k);
  }
}

export const build = (front) => function create(o) {
  const seed = o.seed ?? meta.options.seed;
  if (o.part === "in") {
    return {
      update() {},
      draw(p, t) {
        const b = clamp((t - TEAR) / 0.4), c = clamp((t - TEAR - 0.02) / (SPAWN - TEAR - 0.02));
        // the disc unwinds out of the ball, turning hard at first and settling on the loop's own turn
        const v = {
          ...REST,
          r: t < TEAR ? 0 : R * ease.outBack(b, 1.5),
          rim: 1.7 + 1.6 * (1 - b),
          turn: 5 * (1 - c) ** 2,
          reach: R + (RD * 1.05 - R) * ease.outCubic(c),
          k: 0.5 + 0.5 * c,
          motes: smooth(0.2, 1, c),
          strands: smooth(0.75, 1, c),
        };
        const clock = D - SPAWN + t;
        if (t >= TEAR) frame(p, clock, v, front, seed);
        tear(p, t, front, seed);
      },
    };
  }
  if (o.part === "out") {
    return {
      update() {},
      draw(p, t) {
        const u = clamp(t / CLOSE), s = 1 - ease.inCubic(u), v = { ...REST, r: R * (1 - ease.inCubic(u)), rim: 1.7 + 2.2 * u, s: Math.max(0.02, s), turn: 7 * u * u, k: 1 + 1.1 * u, motes: 1 - smooth(0.7, 1, u), strands: 1 - smooth(0, 0.3, u) };
        frame(p, t, v, front, seed);
        // the last of the light racing in
        if (!front) p.glow(0, 0, 16 + 44 * u, MAGENTA, 0.5 * u);
        if (front) {
          for (let i = 0; i < 22; i++) {
            const g = rng(seed, 11, i), a = g.range(0, TAU), far = g.range(70, 124), start = g.range(0, 0.6), w = clamp((u - start) / 0.4);
            if (w <= 0 || w >= 1) continue;
            const d0 = far * (1 - ease.inQuad(w)), d1 = far * (1 - ease.inQuad(Math.max(0, w - 0.24)));
            p.line(Math.cos(a) * d1, Math.sin(a) * d1 * 0.6, Math.cos(a) * d0, Math.sin(a) * d0 * 0.6, (e) => (e > 0.6 ? WHITE : PINK), 1);
          }
          if (u > 0.8) p.circle(0, 0, 1 + 3 * (1 - u) * 5, WHITE);
        }
      },
    };
  }
  return { update() {}, draw: (p, t) => frame(p, t, REST, front, seed) };
};

export const create = build(false);
