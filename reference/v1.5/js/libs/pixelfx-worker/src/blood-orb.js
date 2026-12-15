// Blood orb: the blood the drawn bow has drunk, held in front of it under pressure. look "lv1".."lv10" sets its size
// (the game records each size on its own, so the pixels stay whole), growing one step with each drink.
import { fit, smooth, TAU, WHITE, clamp } from "../vendor/src/core/index.js";

export const meta = {
  name: "Blood orb",
  desc: "Drunk blood held under pressure in front of the bow: a dark-rimmed crimson ball whose insides churn, lit top-left, beads circling it, breathing as if it could burst.",
  tags: ["shadow", "blood", "orb", "charge", "loop"],
  size: [40, 40],
  origin: [20, 20],
  duration: 1,
  loop: true,
  fps: 30,
  bg: "ground",
  options: { palette: ["#14040a", "#3a0a14", "#6a101c", "#a01824", "#d42a30", "#ff5a50", "#ff9a8a", "#ffe6de"], look: "lv5" },
};

const D = 1;
export const levelOf = (o) => clamp(Math.round(Number(String(o.look ?? "").replace(/\D/g, "")) || 5), 1, 10);
export const radiusOf = (lv) => 2 + 0.55 * lv;

function drawOrb(p, t, o) {
  const C = fit(o.palette, 8), lv = levelOf(o), R0 = radiusOf(lv), ph = (TAU * t) / D;
  // under pressure: it breathes, a wobble running round its rim
  const R = R0 * (1 + 0.05 * Math.sin(ph * 2));
  p.glow(0, 0, R + 6 + lv * 0.6, C[3], 0.3 + 0.02 * lv);
  p.shade(-R - 2, -R - 2, R + 2, R + 2, (x, y) => {
    const a = Math.atan2(y, x), wob = 1 + 0.035 * Math.sin(a * 3 - ph * 2) + 0.02 * Math.sin(a * 5 + ph * 3);
    const d = Math.hypot(x, y) / (R * wob);
    if (d > 1) return;
    if (d > 1 - 1 / R) return C[1];
    // a sphere lit from the top left; the blood inside churns, a slow strand of brighter and darker running round
    const nx = x / (R * wob), ny = y / (R * wob), nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const swirl = Math.sin(a * 2 + ph + d * 5) * (1 - d * 0.6) * 0.22;
    const lit = -0.5 * nx - 0.58 * ny + 0.64 * nz + swirl;
    if (lit > 0.97 && R > 3) return C[7];
    if (lit > 0.82) return C[5];
    if (lit > 0.56) return C[4];
    // light thrown back up from below on the far rim
    if (d > 0.7 && nx + ny > 0.9) return C[4];
    if (lit > 0.2) return C[3];
    return C[2];
  });
  // the hottest point of the highlight
  p.px(-R * 0.45, -R * 0.5, lv > 4 ? WHITE : C[7]);
  // beads held in orbit, in front of it and behind it
  const n = 1 + Math.floor(lv / 3);
  for (let k = 0; k < n; k++) {
    const a = ph * (k % 2 ? -1 : 1) + (k * TAU) / n, rx = R + 3 + (k % 2) * 1.5, ex = Math.cos(a) * rx, ey = Math.sin(a) * rx * 0.45 - 0.5;
    const front = Math.sin(a) > 0;
    if (!front && Math.hypot(ex, ey) < R) continue;
    p.px(ex, ey, front ? C[6] : C[3]);
    if (front) p.glow(ex, ey, 3, C[5], 0.3);
  }
  p.glow(-R * 0.35, -R * 0.4, R * 0.5, C[6], 0.08 + 0.006 * lv);
}

// The game's runtime steps effects through create(); the orb is a function of time, so it only keeps the clock
export function create(o) {
  let t = 0;
  return { update(dt) { t += dt; }, draw(p) { drawOrb(p, t % D, o); } };
}
