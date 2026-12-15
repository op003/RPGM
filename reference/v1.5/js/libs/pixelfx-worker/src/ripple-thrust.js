// Ripple thrust, the staff's water spell cast on land. Local, after the game's own sprite and in the water of Water orb: a ball of water
// swells and bursts in a white star, comes apart into two jagged jaws of water that draw back, then slam shut with a burst of spikes,
// and what's left shrinks away to a few falling drops. The jaws close on the frame the spell strikes (ticks 29 to 34 of 60). It is a
// function of time, drawn at the game's 30 fps. The orb is Water orb's, the water a Field.
import { fit, ease, clamp, smooth, rng, TAU, WHITE } from "../vendor/src/core/index.js";
import { WATER, bead, ring } from "../vendor/src/fx/water/_lib.js";
import { orb } from "./water-orb.js";
import { Field } from "./water-field.js";

export const meta = {
  name: "Ripple thrust",
  desc: "A ball of water swells, bursts and tears into two jagged jaws that draw back and slam shut with a burst of spikes, then shrinks away to a few falling drops.",
  size: [190, 160],
  origin: [95, 78],
  duration: 1,
  loop: false,
  fps: 30,
  options: { palette: WATER, radius: 15, seed: 7 },
};

// its beats, in game ticks at 60 a second; a bullet shows its first frame LAG ticks late, so the clock runs that far ahead to land on them
const LAG = 2, SWELL = 8, STAR = 12, TORN = 16, WIDE = 20, SNAP = 28, HELD = 36, SMALL = 44, GONE = 52, TEETH = 7, FLOOR = 30;
const WATERY = new Field(meta.size, meta.origin);
const tri = (u) => 1 - Math.abs(2 * (u - Math.floor(u)) - 1);

// The two jaws. gap how far each stands off the middle, W and H its half width and thickness, tooth how long its teeth are
function jaw(F, top, gap, W, H, tooth, wob, jit) {
  const up = top ? -1 : 1, shift = top ? 0 : 0.5, n = TEETH;
  F.add(-W - 2, up > 0 ? -18 : -gap - H - 8, W + 2, up > 0 ? gap + H + 8 : 18, (x, y) => {
    const u = y * up, k = x / W;
    if (Math.abs(k) >= 1) return 3;
    const dome = Math.sqrt(1 - k * k), base = gap - 5 * k * k, cell = Math.floor((k + 1) / 2 * n + shift), bite = tooth * (0.62 + 0.38 * jit[(cell % n + n) % n]) * Math.pow(tri((k + 1) / 2 * n + shift), 1.15) * Math.min(1, dome * 1.6);
    const out = base + H * dome + 2.2 * Math.pow(tri((k + 1) / 2 * n * 1.7 + 0.2 + shift), 2) * dome * wob;
    return Math.max(base - bite - u, u - out);
  });
}

export function create(o) {
  const C = fit(o.palette, 8), g = rng(o.seed, 3), R = o.radius, F = WATERY;
  const jit = Array.from({ length: TEETH + 1 }, () => g.next());
  // the spikes thrown out when the jaws meet: along the bite, off the corners, and short ones up and down
  const spikes = [[0, 54], [Math.PI, 50], [0.42, 34], [-0.4, 30], [Math.PI - 0.4, 32], [Math.PI + 0.44, 34], [1.5, 24], [-1.6, 26], [2.5, 22], [-2.5, 20], [0.9, 20], [-0.86, 22]].map(([a, L]) => ({ a, L: L * g.range(0.9, 1.1), r: g.range(3.4, 5) }));
  const drops = Array.from({ length: 24 }, (_, i) => ({ x: g.range(-34, 34), y: g.range(-22, 14), at: SNAP - 4 + g.range(0, 14), T: g.range(8, 14), s: g.chance(0.3) ? 2 : 1 }));
  const motes = Array.from({ length: 16 }, () => ({ a: g.range(0, TAU), v: g.range(22, 52), at: g.range(STAR, WIDE + 4), L: g.range(8, 14) }));
  return {
    update() {},
    draw(p, t) {
      const tick = Math.round(t * 60) + LAG, T = t * TAU * 2;
      // the ball swells
      if (tick < STAR + 1) {
        const size = 0.3 + 0.7 * ease.outBack(clamp(tick / SWELL));
        orb(p, C, 0, o, { size, wobble: 1 + (1 - clamp(tick / SWELL)) * 1.5, current: smooth(2, SWELL, tick), shine: smooth(2, SWELL, tick), motes: 0 });
      }
      // and bursts in a white star
      if (tick >= SWELL && tick < TORN) {
        const q = (tick - SWELL) / (TORN - SWELL), r = R * (1.2 + 0.5 * q);
        p.shade(-r * 2, -r * 2, r * 2, r * 2, (x, y, out) => {
          const a = Math.atan2(y, x), d = Math.hypot(x, y), spike = Math.pow(tri((a / TAU) * 10 + 0.1), 3) * (0.7 + 0.3 * Math.sin(a * 3 + 1));
          if (d > r * (1.02 + 0.8 * spike * (1 - 0.4 * q))) return;
          if (d < r * 0.82 && q > 0.3) return;
          out.c = d > r * 1.1 ? C[6] : WHITE;
        });
        p.glow(0, 0, r * 2, C[5], 0.5 * (1 - q));
      }
      const wide = smooth(STAR, WIDE, tick), snap = tick >= SNAP, shrink = 1 - 0.55 * smooth(HELD, SMALL, tick) - 0.45 * smooth(SMALL, GONE, tick);
      // the jaws: they tear apart, draw back and slam shut; what's left shrinks
      if (tick >= STAR && tick < GONE) {
        const back = snap ? 0 : 3 + 11 * ease.inOutQuad(clamp((tick - STAR) / (SNAP - STAR))), W = (R + 19 * wide) * shrink, H = (R - 3 * wide + (snap ? 2 : 0)) * shrink, tooth = (2 + 9 * wide + (snap ? 3 : 0)) * shrink, S = snap ? 1 + 0.18 * (1 - smooth(SNAP, SNAP + 8, tick)) : 1, A = F;
        A.clear();
        jaw(A, true, back * shrink, W * S, H, tooth, 1, jit);
        jaw(A, false, back * shrink, W * S, H, tooth, 1, jit);
        // the spikes shoot out of the bite and are drawn back in
        const q = (tick - SNAP) / (HELD + 8 - SNAP);
        if (q >= 0 && q < 1) {
          for (const s of spikes) {
            const L = s.L * ease.outExpo(clamp(q * 3.5)) * (1 - ease.inQuad(clamp((q - 0.35) / 0.65))), n = Math.ceil(L / 1.5), ux = Math.cos(s.a), uy = Math.sin(s.a) * 0.8, from = 0.72 / Math.hypot(ux / W, uy / (H + 2));
            for (let i = 0; i <= n; i++) {
              const k = i / Math.max(1, n), r = s.r * Math.pow(1 - k, 1.1);
              if (r > 0.3) A.stamp(ux * (from + L * k), uy * (from + L * k), r);
            }
            A.melt();
          }
          p.glow(0, 0, 44 * (1 - q) + 8, C[5], 0.6 * (1 - q) * (1 - q));
        }
        const hot = tick >= SNAP && tick < SNAP + 2.5;
        A.paint(p, C, (x, y, d, out) => {
          if (hot) {
            out.c = WHITE;
            return;
          }
          // the orb's lens over each jaw: dark on the side the light comes from, gathering low on the far one, a current running through it
          const mid = snap ? 0 : (y < 0 ? -1 : 1) * (back * shrink + H * 0.4), gather = (x / Math.max(8, W) + (y - mid) / Math.max(4, H)) * 0.8, flow = Math.sin(x * 0.42 + y * 0.9 - T * 1.5) * Math.sin(x * 0.17 - y * 0.5 + T);
          if (-d > 1.5 && flow > 0.72) out.c = flow > 0.86 ? C[6] : C[5];
          else p.blend(x, y, gather > 0.32 ? C[4] : gather > -0.1 ? C[3] : C[2], gather > 0.32 ? 0.86 : 0.78);
        }, { level: true, rim: 1.4 });
        // where the teeth lock: a white zigzag down the bite
        if (snap && shrink > 0.5)
          for (let i = -1; i <= 1; i += 0.02) {
            const x = i * W * 0.8, z = (tri((i + 1) / 2 * TEETH) - 0.5) * tooth * 0.6;
            p.px(x, z, tick < HELD ? WHITE : C[6]);
          }
      }
      // spray thrown off the jaws as they part
      for (const m of motes) {
        const q = (tick - m.at) / m.L;
        if (q <= 0 || q >= 1) continue;
        const d = R + m.v * ease.outCubic(q), x = Math.cos(m.a) * d, y = Math.sin(m.a) * d * 0.8 + 18 * q * q;
        p.dot(x, y, q < 0.6 ? WHITE : C[5]);
      }
      // a ripple runs out from the blow along the floor
      const wave = (tick - SNAP) / 26;
      if (wave > 0 && wave < 1) ring(p, 0, 12, 12 + 38 * ease.outCubic(wave), 0.6, 0.6 * (1 - wave), C, { n: 1, seed: o.seed, wob: 1.6 });
      // drops fall from it to the floor
      for (const d of drops) {
        const q = (tick - d.at) / d.T, y = d.y + (FLOOR + 6 - d.y) * q * q;
        if (q <= 0) continue;
        if (q < 1) bead(p, d.x, y, 0, 120 + 300 * q, d.s, C);
        else if (q < 1.4) p.dot(d.x, FLOOR + 6, q < 1.15 ? WHITE : C[5]);
      }
    },
  };
}
