// Spin ring: the shock that keeps bursting off Mistilteinn's Spinning slash, part of the redraw of Effekseer's MGC_W2_Slash, in the fire of
// Force wave and not a drawn line. Its front is a bright broken lip with light thrown out ahead of it. Behind that the same noise as Force
// wave's flames, stretched along the radius, parts into licks streaming back towards the centre as it runs out, thinning to a breath of
// light, and it burns away unevenly as it goes: it never stops running, so that it fades out on the move, and its flames are measured from
// the front so that they travel with it. The game fires them every few frames at two sizes.
import { clamp, ease, lerp, smooth, TAU } from "../vendor/src/core/index.js";
import { C, MX, MY, NB, NW, noiseOf } from "./force-wave.js";

export const FRAMES = 14;
export const meta = {
  name: "Spin ring",
  desc: "A shock of fire running out from a point, a bright broken lip in front, licks of flame streaming back behind it, burning away unevenly at its widest.",
  size: [236, 236],
  origin: [118, 118],
  duration: FRAMES / 30,
  loop: false,
  fps: 30,
  options: { seed: 1 },
};

const FW = meta.size[0], FH = meta.size[1], OX = meta.origin[0], OY = meta.origin[1];

export function create(o) {
  const lane = (o.seed * 37) & MY;
  return {
    update() {},
    draw(p, t) {
      const F = Math.round(t * 30), u = clamp((F + 1) / FRAMES), ring = 14 + 56 * (1 - Math.pow(1 - u, 2.4)) + 36 * u, gone = 0.42 * smooth(0.35, 1, u), depth = lerp(5, 15, ease.outCubic(u)) + 7 * u, T = noiseOf();
      p.shade(-OX, -OY, FW - OX, FH - OY, (px, py, out) => {
        const x = Math.floor(px) + 0.5, y = Math.floor(py) + 0.5, r = Math.hypot(x, y);
        if (r < ring - depth * 2.2 || r > ring + 16) return;
        const turn = Math.atan2(x, -y) / TAU + 0.5;
        // the front wanders, and the flames behind it are noise pulled out along the radius
        const lip = ring + 2.2 * T[((lane & MY) << NB) | ((turn * NW * 3 | 0) & MX)] + 1.2 * T[(((lane + 40) & MY) << NB) | ((turn * NW * 7 + F * 9 | 0) & MX)];
        const past = lip - r, back = Math.max(0, past);
        const nA = T[((((back * 0.3 + lane) | 0) & MY) << NB) | ((turn * NW * 4 | 0) & MX)], nB = T[((((back * 0.55 + lane + 77) | 0) & MY) << NB) | ((turn * NW * 9 + F * 5 | 0) & MX)];
        const n = nA * 0.62 + nB * 0.38;
        if (past < 0) {
          const k = 0.62 * Math.exp(past / 6) * (1 - gone) * (0.65 + 0.35 * nA);
          if (k > 0.012) { out.l = C[4]; out.k = k; }
          return;
        }
        const v = past / depth, h = 0.52 * (1 - v) + 0.62 * n * (0.8 + 0.4 * v) + 0.5 * Math.exp(-past / 1.6) - gone * 1.05;
        const tone = v > 1.5 ? -1 : h > 0.92 ? 6 : h > 0.76 ? 5 : h > 0.6 ? 4 : h > 0.42 ? 3 : h > 0.28 ? 2 : -1;
        let k = 0.26 * Math.exp(-past / 10) * (0.6 + 0.4 * nA) * (1 - gone);
        if (tone < 0) k = Math.max(k, 0.32 * clamp((h + 0.04) / 0.3) * (1 - gone));
        if (k > 0.012) { out.l = C[3]; out.k = Math.min(0.75, k); }
        if (tone >= 0) return C[tone];
      });
    },
  };
}
