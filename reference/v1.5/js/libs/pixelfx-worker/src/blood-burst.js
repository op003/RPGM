// Blood burst: where the blood laser goes through something, seen from above. After the game's water-orb-burst (a water orb bursting:
// it squashes, a flat sheet blows out, hollows and tears into crescents as it falls, drops arc out all round onto a floor tilted to
// 0.6), made blood: opaque and dark, a gloss instead of see-through water, no ripple on the floor, the drops landing as dark spots.
// look "lv1".."lv10" sizes it like the jet that made it. The origin is on the floor under the hit (a target's feet): the gout bursts
// LIFT above it, where the jet went through the body, and rains down round the feet. All of it is a function of time, so its two
// parts share one clock.
import { fit, rng, ease, clamp, TAU, WHITE } from "../vendor/src/core/index.js";

export const meta = {
  name: "Blood burst",
  desc: "A gout of blood bursting where a jet goes through: it squashes, a sheet of blood blows out and tears into crescents, drops arc out all round and spot the floor.",
  tags: ["shadow", "blood", "impact", "burst", "one-shot"],
  size: [200, 160],
  origin: [100, 104],
  duration: 0.9,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#14040a", "#3a0a14", "#6a101c", "#a01824", "#d42a30", "#ff5a50", "#ff9a8a", "#ffe6de"], look: "lv10", seed: 5 },
};

const SPLIT = 0.36, SY = 0.6, TILT = 0.78, POP = 0.08, SHEET = 0.5, HEIGHT = 8, LIFT = 20;
export const PARTS = { in: { seconds: SPLIT }, out: { seconds: meta.duration - SPLIT } };
const levelOf = (o) => clamp(Math.round(Number(String(o.look ?? "").replace(/\D/g, "")) || 10), 1, 10);

// a drop of blood in flight: a dark tail, a lit bead
function bead(p, x, y, vx, vy, s, C) {
  const sp = Math.hypot(vx, vy) || 1, ux = vx / sp, uy = vy / sp, tail = Math.min(5, sp * 0.011);
  if (tail >= 1) p.line(x - ux * (tail + 1), y - uy * (tail + 1), x - ux * 1.2, y - uy * 1.2, (u) => (u < 0.45 ? C[2] : C[3]));
  if (s >= 3) {
    p.circle(x, y, 1.75, C[3]);
    p.circle(x - 0.25, y - 0.25, 1.15, C[4]);
    p.px(x - 0.7, y - 0.7, C[6]);
  } else if (s >= 2) {
    const X = Math.floor(x), Y = Math.floor(y);
    p.px(X, Y, C[6]);
    p.px(X + 1, Y, C[4]);
    p.px(X, Y + 1, C[4]);
    p.px(X + 1, Y + 1, C[3]);
  } else p.px(x, y, sp > 160 ? C[5] : C[4]);
}

export function create(o) {
  const C = fit(o.palette, 8), g = rng(o.seed, 31), lv = levelOf(o), k = 0.45 + 0.055 * lv, R = 14 * k, lead = o.part === "out" ? SPLIT : 0;
  const ph = Array.from({ length: 6 }, () => g.range(0, TAU));
  // the sheet's edge, and where it tears: whole harmonics, so they close round the circle
  const lobe = (a) => (Math.sin(3 * a + ph[0]) + 0.7 * Math.sin(5 * a + ph[1]) + 0.5 * Math.sin(8 * a + ph[2])) / 2.2;
  const seam = (a) => (Math.sin(4 * a + ph[3]) + 0.7 * Math.sin(7 * a + ph[4]) + 0.4 * Math.sin(13 * a + ph[5])) / 2.1;
  const drops = Array.from({ length: Math.round(16 + 2 * lv) }, () => {
    const a = g.range(0, TAU), dist = (16 + 44 * Math.pow(g.next(), 0.8)) * k;
    return { a, x: Math.cos(a) * dist, y: Math.sin(a) * dist * SY, at: POP + g.range(0, 0.08), T: g.range(0.22, 0.36) + dist * 0.002, lift: g.range(5, 16) * k, s: g.chance(0.3) ? 3 : g.chance(0.5) ? 2 : 1 };
  });
  const puffs = Array.from({ length: 4 }, () => ({ a: g.range(0, TAU), d: g.range(4, 18) * k, r: g.range(7, 13) * k, at: POP + g.range(0, 0.08), L: g.range(0.28, 0.42) }));
  let clock = 0;
  return {
    update(dt) { clock += dt; },
    // the game's runtime passes the part's own time; the preview tools only step update()
    draw(p, time) {
      const t = (typeof time === "number" ? time : clock) + lead;
      // where a drop came down: a dark spot that soaks in
      for (const d of drops) {
        const since = t - d.at - d.T;
        if (since <= 0 || since > 0.3) continue;
        const f = since / 0.3;
        if (f < 0.25) p.px(d.x, d.y, C[5]);
        else if (d.s > 1 || f < 0.6) p.px(d.x, d.y, f < 0.6 ? C[3] : C[2]);
        if (d.s > 2 && f < 0.5) { p.px(d.x - 1, d.y, C[2]); p.px(d.x + 1, d.y, C[2]); }
      }
      // a fine red mist hanging where it was
      for (const m of puffs) {
        const u = (t - m.at) / m.L;
        if (u <= 0 || u >= 1) continue;
        const e = ease.outCubic(u), r = m.r * (0.4 + 0.6 * e), a = 0.24 * Math.min(1, u * 6) * (1 - u) * (1 - u);
        p.disc(Math.cos(m.a) * m.d * e, Math.sin(m.a) * m.d * e * SY - LIFT * (1 - 0.6 * u), r, C[3], (d) => a * (1 - d * d));
      }
      // the gout takes the blow: a glossy ball of blood squashes before it lets go
      if (t < POP) {
        const u = 0.35 + 0.65 * t / POP, sx = 1 + 0.45 * u, sy = 1 - 0.38 * u;   // it arrives already flattening
        p.glow(0, -LIFT, R * 2, C[4], 0.35 + 0.3 * u);
        p.shade(-R * sx - 2, -LIFT - R * sy - 2, R * sx + 2, -LIFT + R * sy + 2, (x, y) => {
          const dx = x / (R * sx), dy = (y + LIFT) / (R * sy), d = Math.hypot(dx, dy);
          if (d > 1) return;
          if (d > 1 - 1.2 / R) return C[1];
          const lit = -0.5 * dx - 0.6 * dy + 0.6 * Math.sqrt(Math.max(0, 1 - d * d));
          return lit > 0.9 ? (u > 0.6 ? WHITE : C[7]) : lit > 0.62 ? C[5] : lit > 0.25 ? C[4] : C[3];
        });
      }
      // it lets go: a flat sheet of blood blown out, hollowing from the middle, thinning, tearing into crescents as it falls
      const u = (t - POP) / SHEET;
      if (u >= 0 && u < 1) {
        const out = R * 1.2 + 30 * k * ease.outCubic(u), thick = R * 1.7 * Math.pow(1 - u, 2.4) + 1.5 * (1 - u), tear = -1.25 + 2.5 * Math.pow(u, 1.3), fall = -LIFT + (LIFT + 14 * k) * u * u, hot = u < 0.05;
        p.glow(0, fall, out * 0.8, C[4], 0.45 * (1 - u) * (1 - u));
        p.shade(-out * 1.3, -out * TILT * 1.3 + fall, out * 1.3, out * TILT * 1.3 + fall, (x, y, res) => {
          const dy = (y - fall) / TILT, rho = Math.hypot(x, dy), a = Math.atan2(dy, x), L = lobe(a), edge = out * (1 + 0.2 * L), inner = edge - thick * (0.75 + 0.5 * seam(a + 1));
          if (rho > edge || rho < inner || seam(a) < tear) return;
          const v = (edge - rho) / Math.max(1, edge - Math.max(0, inner)), lit = (-x - dy) / Math.SQRT2 / Math.max(1, rho);
          // blood, not water: opaque, a lit lip, a dark underside
          if (hot && v > 0.35) res.c = C[7];
          else if (edge - rho < 1.6) res.c = lit > 0.25 ? C[6] : lit > -0.35 ? C[5] : C[3];
          else res.c = v < 0.5 ? C[4] : lit > 0 ? C[3] : C[2];
        });
      }
      // the drops, thrown up and out, each falling to its own row of the floor
      for (const d of drops) {
        const q = (t - d.at) / d.T;
        if (q <= 0 || q > 1) continue;
        const at = (s) => {
          const e = ease.outQuad(s);
          const y0 = Math.sin(d.a) * R * TILT - LIFT;
          return [Math.cos(d.a) * R + (d.x - Math.cos(d.a) * R) * e, y0 + (d.y - y0) * s - HEIGHT * k * (1 - s) - 4 * d.lift * s * (1 - s)];
        };
        const [x, y] = at(q), [x0, y0] = at(q - 0.03);
        bead(p, x, y, (x - x0) / (0.03 * d.T), (y - y0) / (0.03 * d.T), d.s, C);
      }
    },
  };
}
