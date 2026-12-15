// A water orb bursting, seen from above: local, in the water of Splash (pixelfx 0.3.0, src/fx/water/splash.js, MIT; its droplets after
// Sprite Fusion's open-source blood by Hugo Duprez, MIT). The orb squashes on the blow and its skin lets go: a flat sheet of water
// blows out, hollows from the middle and tears into crescents as it falls, while a spray of drops arcs out all round, each on its own
// row of a floor tilted to 0.6, and lands with a fleck, and a faint ripple runs out across the floor. All of it is a function of time, so
// its two parts share one clock.
import { fit, rng, ease, TAU, WHITE } from "../vendor/src/core/index.js";
import { WATER, bead, ring } from "../vendor/src/fx/water/_lib.js";
import { orb } from "./water-orb.js";

export const meta = {
  name: "Water orb burst",
  desc: "A water orb bursting: it squashes, a sheet of water blows out and tears into crescents, drops arc out all round and land, and a ripple runs out across the floor.",
  size: [230, 190],
  origin: [115, 105],
  duration: 1,
  loop: false,
  fps: 30,
  options: { palette: WATER, radius: 14, seed: 5 },
};

const SPLIT = 0.4, SY = 0.6, TILT = 0.78, POP = 0.1, SHEET = 0.56, DROPS = 34, HEIGHT = 8;
export const PARTS = { in: { seconds: SPLIT }, out: { seconds: meta.duration - SPLIT } };

export function create(o) {
  const C = fit(o.palette, 8), g = rng(o.seed, 31), R = o.radius, lead = o.part === "out" ? SPLIT : 0;
  const ph = Array.from({ length: 6 }, () => g.range(0, TAU));
  // the sheet's edge, and where it tears: whole harmonics, so they close round the circle
  const lobe = (a) => (Math.sin(3 * a + ph[0]) + 0.7 * Math.sin(5 * a + ph[1]) + 0.5 * Math.sin(8 * a + ph[2])) / 2.2;
  const seam = (a) => (Math.sin(4 * a + ph[3]) + 0.7 * Math.sin(7 * a + ph[4]) + 0.4 * Math.sin(13 * a + ph[5])) / 2.1;
  const drops = Array.from({ length: DROPS }, () => {
    const a = g.range(0, TAU), dist = 18 + 48 * Math.pow(g.next(), 0.8);
    return { a, x: Math.cos(a) * dist, y: Math.sin(a) * dist * SY, at: POP + g.range(0, 0.1), T: g.range(0.26, 0.44) + dist * 0.002, lift: g.range(5, 18), s: g.chance(0.3) ? 3 : g.chance(0.5) ? 2 : 1 };
  });
  const puffs = Array.from({ length: 5 }, () => ({ a: g.range(0, TAU), d: g.range(4, 20), r: g.range(8, 15), at: POP + g.range(0, 0.1), L: g.range(0.32, 0.5) }));
  return {
    update() {},
    draw(p, time) {
      const t = time + lead;
      // the ripple it sends across the floor
      const wave = (t - POP - 0.1) / 0.7;
      if (wave > 0 && wave < 1) ring(p, 0, 4, 10 + 40 * ease.outCubic(wave), SY, 0.62 * (1 - wave), C, { n: 1, seed: o.seed, wob: 1.8 });
      // where a drop came down: a fleck, and a small ring where a big one did
      for (const d of drops) {
        const since = t - d.at - d.T;
        if (since <= 0 || since > 0.22) continue;
        if (since < 0.06) p.px(d.x, d.y, WHITE);
        if (d.s > 2) ring(p, d.x, d.y, 1.2 + since * 12, SY, 0.7 * (1 - since / 0.22), C, { n: 1, seed: d.s });
      }
      // mist hanging where it was
      for (const m of puffs) {
        const u = (t - m.at) / m.L;
        if (u <= 0 || u >= 1) continue;
        const e = ease.outCubic(u), r = m.r * (0.4 + 0.6 * e), a = 0.26 * Math.min(1, u * 6) * (1 - u) * (1 - u);
        p.disc(Math.cos(m.a) * m.d * e, Math.sin(m.a) * m.d * e * SY - 4 * u, r, C[6], (d) => a * (1 - d * d));
      }
      // the orb takes the blow: it squashes before the skin lets go
      if (t < POP) {
        const u = t / POP;
        orb(p, C, 0, o, { size: 1, wobble: 1 + 2 * u, sx: 1 + 0.42 * u, sy: 1 - 0.36 * u, current: 1, shine: 1 });
        p.glow(0, 0, 20, WHITE, 0.3 * u);
      }
      // the skin lets go: a flat sheet of water blown out, hollowing from the middle, thinning, tearing into crescents as it falls
      const u = (t - POP) / SHEET;
      if (u >= 0 && u < 1) {
        const out = R * 1.2 + 32 * ease.outCubic(u), thick = R * 1.7 * Math.pow(1 - u, 2.4) + 1.5 * (1 - u), tear = -1.25 + 2.5 * Math.pow(u, 1.3), fall = 30 * u * u, hot = u < 0.05;
        p.glow(0, fall, out * 0.8, C[5], 0.5 * (1 - u) * (1 - u));
        p.shade(-out * 1.3, -out * TILT * 1.3 + fall, out * 1.3, out * TILT * 1.3 + fall, (x, y, res) => {
          const dy = (y - fall) / TILT, rho = Math.hypot(x, dy), a = Math.atan2(dy, x), L = lobe(a), edge = out * (1 + 0.2 * L), inner = edge - thick * (0.75 + 0.5 * seam(a + 1));
          if (rho > edge || rho < inner || seam(a) < tear) return;
          const v = (edge - rho) / Math.max(1, edge - Math.max(0, inner)), lit = (-x - dy) / Math.SQRT2 / Math.max(1, rho);
          if (hot && v > 0.35) res.c = WHITE;
          else if (edge - rho < 1.6) res.c = lit > 0.1 ? WHITE : lit > -0.45 ? C[6] : C[5];
          else if (v < 0.5) res.c = C[5];
          else {
            p.blend(x, y, C[4], 0.8);
            return;
          }
        });
      }
      // the drops, thrown up and out, each falling to its own row of the floor
      for (const d of drops) {
        const q = (t - d.at) / d.T;
        if (q <= 0 || q > 1) continue;
        const at = (k) => {
          const e = ease.outQuad(k);
          return [Math.cos(d.a) * R + (d.x - Math.cos(d.a) * R) * e, Math.sin(d.a) * R * TILT + (d.y - Math.sin(d.a) * R * TILT) * e - HEIGHT * (1 - k) - 4 * d.lift * k * (1 - k)];
        };
        const [x, y] = at(q), [x0, y0] = at(q - 0.03);
        bead(p, x, y, (x - x0) / (0.03 * d.T), (y - y0) / (0.03 * d.T), d.s, C);
      }
    },
  };
}
