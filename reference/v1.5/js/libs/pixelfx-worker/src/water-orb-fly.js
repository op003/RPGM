// Water orb in flight. Local, drawn with what lights Water orb: water doesn't fly as a ball. It is thrown, the back of it lags, and it
// comes out of shape along the way it goes. The nose presses flat and the head stays round, while the back of it is dragged out into a
// tail and a couple of thinner tongues that sway, swell and thin. All of it is one distance field, the head and tubes along each spine
// run together with a smooth union, so they neck like liquid and a drop running off the end of a tongue stays joined until it pinches off.
// The light doesn't turn: it stays up on the left whichever way the orb flies, so a game plays this upright and picks the recording for
// its heading (o.direction, as QJ measures it: 0 up, 90 right). `in` starts as the still orb, on the frame the orb's loop starts on, and
// is thrown out of shape, overshooting as the liquid catches up; `hold` carries on from it. Both play at twice their rate, and a low one: there are as many recordings as headings.
import { fit, ease, clamp, rng, TAU, WHITE } from "../vendor/src/core/index.js";
import { WATER } from "../vendor/src/fx/water/_lib.js";
import { orb, shading, skin, motes } from "./water-orb.js";
import { Field } from "./water-field.js";

export const meta = {
  name: "Water orb fly",
  desc: "A water orb in flight, dragged out of shape along its heading: a pressed nose, a tail and tongues of water torn out of its back, necking and pinching off drops. It stays on the spot: the game moves it.",
  size: [150, 150],
  origin: [75, 75],
  duration: 0.8,
  loop: true,
  fps: 20,
  options: { palette: WATER, radius: 14, seed: 2, direction: 90 },
};

const FPS = 20, LOOP = 16, SPAWN = 8, D = 1.2, DROPS = 3, STEP = 1.5;
export const PARTS = { in: { seconds: SPAWN / FPS }, hold: { loop: LOOP / FPS } };

// the spines: where each leaves the body (back along the heading, out to the side, in radii), which way it leans off straight back,
// how long and how thick it starts, how fast it tapers, its phase, and how many times it sways round the loop
const SPINES = [
  { back: 0.2, side: 0, lean: 0, long: 2.25, thick: 0.92, taper: 1.5, ph: 0, n: 1, sway: 4.6 },
  { back: 0.95, side: 0.3, lean: 0.34, long: 0.95, thick: 0.2, taper: 1.05, ph: 2.2, n: 2, sway: 2 },
  { back: 0.8, side: -0.34, lean: -0.4, long: 0.75, thick: 0.17, taper: 1, ph: 4.1, n: 1, sway: 1.6 },
];

const WATERY = new Field(meta.size, meta.origin);

function body(p, C, T, s, o, ux, uy) {
  const R = o.radius, nx = -uy, ny = ux, wobble = 1 + 0.7 * clamp(s), F = WATERY, size = R + 6;
  F.clear();
  // the head: pressed flat on the nose and in at the waist
  F.add(-size, -size, size, size, (lx, ly) => {
    const a = Math.atan2(ly, lx), c = (lx * ux + ly * uy) / Math.max(0.5, Math.hypot(lx, ly)), nose = c > 0 ? c * c : 0;
    return Math.hypot(lx, ly) - skin(a, R, T, wobble) * (1 - s * (0.1 * nose + 0.06 * (1 - c * c)));
  });
  // the spines: tubes that sway more toward the end, swell and thin as waves run down them
  const ends = [];
  for (const g of SPINES) {
    const pulse = 1 + 0.11 * Math.sin(T * (g.n + 1) + g.ph * 1.7), L = R * g.long * s * pulse, lean = g.lean, bx = -ux * Math.cos(lean) + uy * Math.sin(lean), by = -uy * Math.cos(lean) - ux * Math.sin(lean);
    const x0 = (-ux * g.back + nx * g.side) * R, y0 = (-uy * g.back + ny * g.side) * R, steps = Math.max(2, Math.ceil(L / STEP));
    let x = x0, y = y0;
    for (let i = 0; i <= steps; i++) {
      const k = i / steps, bend = Math.sin(k * 3.4 - T * g.n + g.ph) * g.sway * k * Math.min(1, s), r = R * g.thick * Math.pow(1 - k, g.taper) * (1 + 0.17 * k * Math.sin(k * 10 - T * 2 + g.ph));
      x = x0 + bx * L * k + nx * bend;
      y = y0 + by * L * k + ny * bend;
      if (r > 0.3) F.stamp(x, y, r);
    }
    ends.push([x, y, bx, by]);
    F.melt();
  }
  // a drop runs off the end of a tongue: joined at first, then pinched off and left behind
  if (s > 0.5)
    for (let i = 0; i < DROPS; i++) {
      const g = rng(o.seed, 40, i), at = (i + g.next() * 0.5) / DROPS, age = ((T / TAU - at + 1) % 1) / g.range(0.3, 0.42);
      if (age >= 1) continue;
      const [x, y, bx, by] = ends[i % ends.length], d = 2 + g.range(14, 22) * age;
      F.stamp(x + bx * d, y + by * d, g.range(1.4, 2) * (1 - 0.5 * age));
      F.melt();
    }
  // the water: a lit rim, the orb's lens in the head, paler where it's stretched thin, a band of light running down it
  F.paint(p, C, (x, y, sd, out) => {
    const d = Math.hypot(x, y), behind = -(x * ux + y * uy) / R, q = Math.min(1, d / R), gather = Math.max(0, (x + y) / Math.SQRT2 / R) * q, shift = behind > 1.1 ? 2 : behind > 0.75 ? 1 : 0;
    // the light runs down it in long streaks, the way the water's going
    if (behind > 0.7 && Math.sin((x * nx + y * ny) * 0.95 + behind * 1.4 - T) > 0.8 && Math.sin(behind * 5 - T * 2) > -0.3) {
      out.c = C[5];
      return;
    }
    p.blend(x, y, gather > 0.45 ? C[4] : gather > 0.25 ? C[3 + (shift ? 1 : 0)] : q > 0.7 ? C[2 + shift] : C[1 + shift], gather > 0.25 ? 0.7 : 0.35 + 0.3 * q + 0.14 * shift);
  });
}

function fly(p, C, n, T, s, o) {
  if (s <= 0) return orb(p, C, 0, o);
  const aim = ((o.direction - 90) * Math.PI) / 180, ux = Math.cos(aim), uy = Math.sin(aim), R = o.radius, t = (T / TAU) * D;
  p.glow(-ux * R * 0.3 * clamp(s), -uy * R * 0.3 * clamp(s), R * 1.7, C[4], 0.26);
  body(p, C, T, s, o, ux, uy);
  shading(p, C, t, o, { size: 1, sx: 1, sy: 1, current: 1, shine: 1, motes: 0, pull: (a) => {
    const c = Math.cos(a - aim), nose = c > 0 ? c * c : 0;
    return 1 - s * (0.1 * nose + 0.06 * (1 - c * c));
  } });
  // what orbited it is thrown off behind at the start
  if (n < 5)
    for (const m of motes(t / D, R)) {
      const k = 8 * n * n;
      p.px(m.x - ux * k, m.y - uy * k, m.z < 0 ? C[4] : WHITE);
    }
}

export function create(o) {
  const C = fit(o.palette, 8), starts = o.part === "in";
  return {
    update() {},
    draw(p, t) {
      const n = Math.round(t * FPS), k = starts ? n : n + SPAWN, T = (k / LOOP) * TAU;
      // the liquid is left behind when it's thrown, runs past where it settles and comes back; after that it only pulses
      const s = (starts ? ease.outBack(n / SPAWN) : 1) + 0.05 * Math.sin(T * 2) * (starts ? n / SPAWN : 1);
      fly(p, C, starts ? n : SPAWN, T, s, o);
    },
  };
}
