// Cross sparks: the sparks thrown off the crossing of Mistilteinn's Moonlight slash (./cross-cut.js) as it bursts.
// A layer of its own, stamped with the cross cut at the same moment but never turned: the cut is laid at any angle, and the sparks must
// still fall down. Its clock is the cross cut's: nothing till frame BURST, when the second cut crosses the first.
// The sparks are Crimson flame's (./crimson-flame.js, after Campfire): a hot head on a streak along the flight, a cooler tail, two pixels
// wide and a red halo, and embers with them. But they are blown out of a blast, not lifted off a fire: flung hard every way at once,
// braked hard by the air, then pulled down once they have slowed, so they arc over and fall as they cool, and twinkle out.
// The streaks are as long as the spark is fast, so the first frames are a spray of long white streaks that shorten as they brake.
import { TAU, burst, clamp, hex } from "../vendor/src/core/index.js";
import { ember } from "../vendor/src/fx/fire/_lib.js";
import { C } from "./force-wave.js";
import { BURST } from "./cross-cut.js";

// everything has gone out by its last frame
export const FRAMES = 32;
export const meta = {
  name: "Cross sparks",
  desc: "The sparks blown off the crossing of the cross cut: flung every way, braked hard, then falling as they cool and twinkle out.",
  size: [420, 420],
  origin: [210, 190],
  duration: FRAMES / 30,
  loop: false,
  fps: 30,
  options: { seed: 1 },
};

const T0 = BURST / 30;
// white hot, pale, salmon, red
const SPARKS = [hex("#ffffff"), C[6], C[5], C[4]], EMBERS = [C[6], C[5], C[4], C[3]];

// A streak along (vx, vy) ending at its head (x, y): Crimson flame's spark, but as long as it is fast, up to `cap`,
// and its tail a shade cooler than its head even while it is white hot: an all-white streak reads as a crystal, not a spark
function streak(p, x, y, vx, vy, k, cap) {
  const sp = Math.hypot(vx, vy) || 1, ux = vx / sp, uy = vy / sp, len = Math.min(cap, 1 + sp * 0.026);
  const head = k > 0.6 ? SPARKS[0] : k > 0.3 ? SPARKS[1] : SPARKS[2];
  p.line(x - ux * len, y - uy * len, x - ux * len * 0.4, y - uy * len * 0.4, k > 0.6 ? SPARKS[1] : SPARKS[3]);
  p.line(x - ux * len * 0.45, y - uy * len * 0.45, x, y, head);
}

// Where a body flung from (x, y) at (vx, vy) is after t seconds: [x, y, vx, vy]. The air brakes it by the square of its speed, so a fast
// spark loses most of its speed in a few frames while a slow one hardly slows; then g pulls it down. Stepped at 240 a second.
function flight(x, y, vx, vy, t, c, g) {
  const n = Math.round(t * 240), dt = 1 / 240;
  for (let i = 0; i < n; i++) {
    const s = Math.hypot(vx, vy), k = 1 / (1 + c * s * dt);
    vx *= k; vy = vy * k + g * dt;
    x += vx * dt; y += vy * dt;
  }
  return [x, y, vx, vy];
}

// one spark flung from near the crossing along a at speed v, `age` seconds into a life of `life`
function sparkAt(p, r, a, v, c, g, age, life, cap) {
  const r0 = r.range(3, 10), ph = r.range(0, TAU);
  const [x, y, vx, vy] = flight(r0 * Math.cos(a), r0 * Math.sin(a), v * Math.cos(a), v * Math.sin(a), age, c, g);
  const q = 1 - age / life, hot = Math.min(1, q * 1.5);
  // they twinkle out
  if (q < 0.22 && Math.sin(age * 55 + ph) < -0.2) return;
  streak(p, x, y, vx, vy, hot, cap);
  // two pixels wide across the streak while it is hot
  if (q > 0.25) {
    if (Math.abs(vx) > Math.abs(vy)) streak(p, x, y + 1, vx, vy, hot, cap);
    else streak(p, x + 1, y, vx, vy, hot, cap);
  }
  p.glow(x, y, 6, C[4], 0.8 * hot);
}

function draw(p, t, S) {
  const age0 = t - T0;
  if (age0 < 0) return;
  // the blast: the fastest sparks, long white streaks bursting out past the rays of the crossing in a few frames,
  // burning out still in flight
  burst(24, S * 97 + 4, (r) => {
    const delay = 0.03 * r.next(), age = age0 - delay, life = r.range(0.2, 0.4);
    if (age < 0 || age >= life) return;
    const a = r.range(0, TAU), v = r.range(700, 1400), c = r.range(0.008, 0.012), g = r.range(600, 850);
    sparkAt(p, r, a, v, c, g, age, life, 18);
  });
  // the rest: slower, most of them slow, so they do not run out together into a ring like a firework.
  // A few straggle after the blast. They arc over and fall as they cool
  burst(30, S * 97 + 5, (r) => {
    const delay = 0.16 * Math.pow(r.next(), 3), age = age0 - delay, life = r.range(0.38, 0.8);
    if (age < 0 || age >= life) return;
    const a = r.range(0, TAU), v = 150 + 500 * Math.pow(r.next(), 1.5), c = r.range(0.012, 0.02), g = r.range(600, 850);
    sparkAt(p, r, a, v, c, g, age, life, 14);
  });
  // embers: thrown slower, they drift down after the sparks and wink out
  burst(14, S * 97 + 6, (r) => {
    const delay = 0.02 + 0.1 * r.next(), age = age0 - delay, life = r.range(0.55, 0.8);
    if (age < 0 || age >= life) return;
    const a = r.range(0, TAU), v = r.range(150, 420), r0 = r.range(4, 14);
    const [x, y] = flight(r0 * Math.cos(a), r0 * Math.sin(a), v * Math.cos(a), v * Math.sin(a), age, 0.02, r.range(150, 240));
    const size = r.chance(0.3) ? 2 : r.range(1, 1.6), q = 1 - age / life, sway = r.range(0, TAU);
    ember(p, x + 2 * Math.sin(age * 7 + sway) * clamp(age * 3), y, q, size, EMBERS, age * 40 + sway);
  });
}

export function create(o) {
  const S = o.seed;
  return { update() {}, draw(p, t) { draw(p, Math.round(t * 30) / 30, S); } };
}
