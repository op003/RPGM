// Light scar: the wound weapon 35's sweep of light leaves on what it cuts, a slash of light that holds the target for two seconds
// and then bursts. A long lens of a cut drawn out to hair points, white-hot inside an amber rim with gold brush strands along
// it (the way Cross cut draws its cuts), drawn level (the game tilts it); light leaks out of it as
// Sunburst draws its corona (src/fx/holy/sunburst.js, pixelfx 0.3.0, MIT): tapered rays fanning out either side of the cut,
// white at the root and cooling to gold, breathing, with glints running out along them, in Sunburst's holy gold.
// It is cut across in three frames; then it burns, pulsing quicker and quicker, its rays lengthening as it gathers itself;
// at BURST it blows: a white flash, the cut splits wide, rays shoot out all round, a ring runs out, sparkles fly, and it is gone.
// One shot of DURATION seconds; the game deals the burst's damage when the effect's own clock reaches BURST.
import { sparkle, clamp, rand, smooth, ease, TAU, WHITE } from "../vendor/src/core/index.js";
import { GOLD, ramp } from "./sealing-swords.js";

export const BURST = 2, DURATION = 2.5;
const CUT = 0.1;
export const meta = {
  name: "Light scar",
  desc: "A slash of light left on a body: a white-hot lens in an amber rim leaking Sunburst rays, pulsing quicker and quicker for two seconds, then bursting in a white flash, rays all round and a ring.",
  size: [168, 148],
  origin: [84, 74],
  duration: DURATION,
  loop: false,
  fps: 30,
  options: { palette: GOLD, seed: 1 },
};

// half the length of the cut, half its width at the middle
const L = 27, W = 3.8;
const frac = (x) => x - Math.floor(x);

/** The cut's half-width at x along it: a lens drawn out to hair points at both ends. */
const lens = (x, w = W) => (Math.abs(x) >= L ? 0 : w * Math.pow(1 - (x / L) ** 2, 1.3));

// the rays leaking out of the cut: from along its middle, fanned out either side like a corona, long and short in turn
function raysOf(seed) {
  const rays = [];
  for (let i = 0; i < 12; i++) {
    const side = i % 2 ? 1 : -1, k = (i >> 1) / 5, u = (k - 0.5) * 1.3 + (rand(seed, i, 1) - 0.5) * 0.12, x = u * L * 0.55;
    rays.push({
      x, side, a: side * (Math.PI / 2 - u * 1.25) + (side < 0 ? 0 : 0) + (rand(seed, i, 2) - 0.5) * 0.18,
      len: ((i >> 1) % 2 ? 11 : 20) * (0.8 + 0.4 * rand(seed, i, 3)) * (1 - 0.3 * Math.abs(u)), w: ((i >> 1) % 2 ? 2.6 : 3.8) + rand(seed, i, 4),
      off: rand(seed, i, 5), glint: rand(seed, i, 6),
    });
  }
  // and one out of each point, along the cut
  rays.push({ x: -L * 0.92, side: 0, a: Math.PI, len: 13, w: 2.6, off: 0.3, glint: 0.2 }, { x: L * 0.92, side: 0, a: 0, len: 13, w: 2.6, off: 0.7, glint: 0.6 });
  return rays;
}
// gold brush strands along the cut, flickering on and off either side
const STRANDS = Array.from({ length: 8 }, (_, i) => ({
  x: (rand(i, 21) - 0.5) * 1.5 * L, len: 6 + 10 * rand(i, 22), side: i % 2 ? 1 : -1, gap: 1 + 1.6 * rand(i, 23), off: rand(i, 24),
}));
const BURSTS = Array.from({ length: 16 }, (_, i) => ({ a: (i / 16) * TAU + (rand(i, 7) - 0.5) * 0.2, len: (i % 2 ? 34 : 58) * (0.8 + 0.4 * rand(i, 8)), w: i % 2 ? 2.6 : 4 }));
const FLYERS = Array.from({ length: 18 }, (_, i) => ({ a: rand(i, 9) * TAU, v: 34 + 32 * rand(i, 10), arm: 1.2 + 2 * rand(i, 11), life: 0.5 + 0.5 * rand(i, 12) }));
const MOTES = Array.from({ length: 10 }, (_, i) => ({ x: (rand(i, 13) - 0.5) * 1.6 * L, period: 0.5 + 0.4 * rand(i, 14), off: rand(i, 15), rise: 6 + 8 * rand(i, 16) }));

/** A tapered ray from (x0, y0) along angle a, len long: white at the root, cooling to gold, thinning into light (after Sunburst).
 * Solid along most of it, truly translucent towards the tip and as k falls (no dither: thin lines would break into dots). */
function ray(p, C, x0, y0, a, len, w0, k) {
  if (len < 1 || k <= 0.02) return;
  const ca = Math.cos(a), sa = Math.sin(a), x1 = x0 + ca * len, y1 = y0 + sa * len, pad = w0 + 1;
  p.each(Math.min(x0, x1) - pad, Math.min(y0, y1) - pad, Math.max(x0, x1) + pad, Math.max(y0, y1) + pad, (x, y, sx, sy) => {
    const dx = x - x0, dy = y - y0, u = (dx * ca + dy * sa) / len;
    if (u < 0 || u > 1) return;
    const across = Math.abs(-dx * sa + dy * ca), w = (w0 / 2) * (1 - u * 0.85) + 0.3;
    if (across > w) return;
    const spine = across < 0.55;
    const c = spine ? (u < 0.45 ? WHITE : u < 0.8 ? C[6] : C[5]) : u < 0.3 ? C[6] : u < 0.62 ? C[5] : C[4];
    const alpha = Math.min(1, k * (u < 0.65 ? 1 : 1 - (u - 0.65) / 0.35));
    if (alpha >= 0.98) p.put(sx, sy, c, 1);
    else p.blendPx(sx, sy, c, alpha);
  });
  p.glowLine(x0, y0, x0 + ca * len * 0.8, y0 + sa * len * 0.8, 4, C[5], 0.16 * k);
}

/** The cut itself: white-hot inside, pale gold, an amber rim; front is how far along it has been cut (from -L). */
function cut(p, C, w, front, hot) {
  p.shade(-L - 1, -w - 2, Math.min(L, front) + 1, w + 2, (x, y, out) => {
    if (x > front) return;
    const h = lens(x, w);
    if (h <= 0.2) return;
    const q = Math.abs(y) / h;
    if (q > 1) return;
    out.c = q < 0.42 || hot > 0.8 ? WHITE : q < 0.68 ? C[6] : q < 0.86 ? C[4] : C[2];
    out.l = C[5];
    out.k = 0.3 * (1 - q) * (0.6 + 0.4 * hot);
  });
}

export function create(o) {
  const C = ramp(o), RAYS = raysOf(o.seed);
  function draw(p, t) {
    if (t < BURST) {
      // how far it has been cut, how much it has gathered itself for the burst, and its pulse, quicker and quicker
      const front = -L + 2 * L * clamp(t / CUT), charge = smooth(1.1, BURST, t);
      const phase = 2 * t + 0.5 * t * t * t, pulse = 0.5 + 0.5 * Math.cos(TAU * phase), k = 0.55 + 0.45 * pulse;
      const grow = smooth(0.04, 0.3, t);
      const w = W * (1 + 0.25 * pulse * charge + 0.35 * charge);
      // the light it gives off
      p.glowLine(-L * 0.8, 0, L * 0.8, 0, 9 + 5 * charge, C[4], (0.2 + 0.25 * k) * (0.6 + 0.6 * charge));
      p.glow(0, 0, 14 + 10 * charge, C[5], 0.18 * k + 0.25 * charge);
      // rays leaking out either side, breathing, longer as it gathers itself
      for (const r of RAYS) {
        if (r.x > front) continue;
        const breath = 0.72 + 0.28 * Math.sin(TAU * (t * 0.9 + r.off)), len = r.len * grow * breath * (1 + 0.9 * charge) * (0.8 + 0.3 * pulse);
        const y0 = r.side * lens(r.x, w) * 0.6;
        ray(p, C, r.x, y0, r.a, len, r.w * (1 + 0.3 * charge), 0.55 + 0.45 * k);
        // a glint running out along it, winking at the tip
        const g = frac(t * 1.1 + r.glint);
        if (grow > 0.5 && g < 0.85) {
          const d = len * ease.outQuad(g / 0.85);
          p.px(r.x + Math.cos(r.a) * d, y0 + Math.sin(r.a) * d, g < 0.6 ? WHITE : C[6]);
        }
      }
      // motes of light lifting off it
      for (const m of MOTES) {
        if (m.x > front) continue;
        const g = frac(t / m.period + m.off);
        if (g > 0.7) continue;
        p.dot(m.x + (g - 0.35) * 2, -2 - m.rise * g, g < 0.35 ? WHITE : C[5], 1 - g / 0.7);
      }
      cut(p, C, w, front, t < CUT + 0.04 ? 1 : charge * pulse);
      // brush strands along it, each lit on its own turn
      for (const q of STRANDS) {
        if (q.x > front || frac(t * 1.6 + q.off) > 0.6) continue;
        for (let x = Math.floor(q.x - q.len / 2); x < q.x + q.len / 2; x++) {
          const h = lens(x, w);
          if (h < 0.8 || x > front) continue;
          const u = (x - (q.x - q.len / 2)) / q.len, th = Math.sin(Math.PI * u);
          if (th > 0.3) p.px(x, q.side * (h + q.gap * th), th > 0.75 ? C[5] : C[3]);
        }
      }
      // the stroke itself: a flash running along at the front as it is cut
      if (t < CUT + 0.03) p.glow(Math.min(front, L), 0, 10, WHITE, 0.7);
      // just before it blows: it flares white
      if (t > BURST - 0.12) p.glow(0, 0, 20, WHITE, 0.6 * smooth(BURST - 0.12, BURST, t));
      return;
    }
    // the burst
    const e = (t - BURST) / (DURATION - BURST);
    // a white flash, the cut split wide and fading
    if (e < 0.16) {
      const r = 10 + 32 * ease.outQuad(e / 0.16);
      p.disc(0, 0, r, e < 0.06 ? WHITE : C[6], (1 - e / 0.16) * 0.9);
      p.glow(0, 0, r * 1.6, WHITE, 0.9 * (1 - e / 0.16));
    }
    if (e < 0.3) cut(p, C, W * (2.4 + 2 * e), L, 1 - e / 0.3 > 0.5 ? 1 : 0);
    // rays shooting out all round
    for (const b of BURSTS) {
      const g = ease.outQuart(clamp(e / 0.45)), fade = 1 - smooth(0.25, 0.7, e);
      ray(p, C, Math.cos(b.a) * 4, Math.sin(b.a) * 4, b.a, b.len * g, b.w * (1 - 0.5 * e), fade);
    }
    // a ring running out
    const ringR = 8 + 56 * ease.outQuart(clamp(e / 0.6));
    p.glowRing(0, 0, ringR, 4, C[5], 0.55 * (1 - smooth(0.2, 0.7, e)));
    if (e < 0.25) p.glowRing(0, 0, ringR, 2, WHITE, 0.8 * (1 - e / 0.25));
    // sparkles flung off
    for (const [i, f] of FLYERS.entries()) {
      const g = e / f.life;
      if (g > 1) continue;
      const d = f.v * (1 - Math.exp(-3 * g)) / 1.4;
      sparkle(p, Math.cos(f.a) * d, Math.sin(f.a) * d * 0.8 - 6 * g, f.arm * Math.sin(Math.min(1, g * 1.3) * Math.PI) + 0.4, WHITE, i % 2 ? C[6] : C[5], 0.25 * (1 - g));
    }
  }
  return { update() {}, draw };
}
