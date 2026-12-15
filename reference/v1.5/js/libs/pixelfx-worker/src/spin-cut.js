// Spin cut: one stroke of the slashes Mistilteinn's Spinning slash rains down as it spins, part of the redraw of Effekseer's MGC_W2_Slash,
// seen from above. There is only ever the one line here: the game fires them one after another every few frames, each at a random angle.
// It is a long lens drawn out to hair points: white hot along its spine at the belly, grading through the reds across its width and away
// along its length, with a soft light round it. It opens out from the belly in a couple of frames, then cools and draws in from its tips.
// Drawn fine and played at scale 1, and the plugin samples it smoothly: a line this thin cannot be turned to any angle on nearest pixels.
import { clamp, ease, lerp, rand, smooth } from "../vendor/src/core/index.js";
import { C } from "./force-wave.js";

export const FRAMES = 10;
export const meta = {
  name: "Spin cut",
  desc: "A single long lens of a cut drawn out to hair points, white hot along its spine, grading through the reds, opening in a flash and cooling inwards from its tips.",
  size: [560, 48],
  origin: [280, 24],
  duration: FRAMES / 30,
  loop: false,
  fps: 30,
  options: { seed: 1 },
};

const FW = meta.size[0], FH = meta.size[1], OX = meta.origin[0], OY = meta.origin[1];

function draw(p, F, M) {
  const u = clamp(F / FRAMES), open = ease.outCubic(clamp((F + 1) / 2.5)), shut = smooth(0.25, 1, u), reach = open * (1 - 0.7 * shut * shut), wide = 1 - 0.75 * shut;
  p.shade(-OX, -OY, FW - OX, FH - OY, (px, py, o) => {
    const x = Math.floor(px) + 0.5, y0 = Math.floor(py) + 0.5, L = x > 0 ? M.fore : M.back, s = Math.abs(x) / (L * reach);
    if (s >= 1) return;
    const y = Math.abs(y0 - M.sag * (1 - (x / L) * (x / L))), w = Math.max(0.52, M.w * Math.pow(1 - s, 1.7) * wide), q = y / w;
    if (q < 1) {
      const h = 1.2 - 0.62 * Math.pow(s, 0.75) - 0.62 * q * q - 0.85 * shut;
      o.l = C[4];
      o.k = 0.2 * (1 - shut);
      return C[h > 1 ? 7 : h > 0.86 ? 6 : h > 0.72 ? 5 : h > 0.56 ? 4 : h > 0.38 ? 3 : h > 0.2 ? 2 : 1];
    }
    const k = 0.62 * Math.exp(-(y - w) / 3.6) * Math.pow(1 - s, 1.1) * (1 - shut * 0.85);
    if (k > 0.012) { o.l = C[3]; o.k = k; }
  });
}

function marksOf(seed) {
  return { fore: lerp(200, 262, rand(seed, 1, 1)), back: lerp(120, 240, rand(seed, 1, 2)), w: lerp(4.5, 7, rand(seed, 1, 3)), sag: (rand(seed, 1, 4) - 0.5) * 16 };
}

export function create(o) {
  const M = marksOf(o.seed);
  return { update() {}, draw(p, t) { draw(p, Math.round(t * 30), M); } };
}
