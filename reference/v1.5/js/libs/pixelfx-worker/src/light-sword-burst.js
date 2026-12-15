// Light sword burst: Light sword (light-sword.js) coming apart into motes of light once weapon 35's sweep is done. On the
// same options and the same canvas origin as Light sword, so a game swaps one for the other on the same spot and transform:
// the first frame is the sword itself; then, from the point and the ends of the guard in to the crossing, every pixel of it
// flares white and either goes out or flies off as a mote, drifting away from the blade and on along it, cooling through
// cream and gold, twinkling, and gone. A light flares along the blade as it breaks.
// The sword is drawn once, into a frame of its own, and every lit pixel of it becomes one particle (pure: all from t).
import { sparkle, rand, createFrame, painterFor, WHITE } from "../vendor/src/core/index.js";
import { GOLD, ramp, sword } from "./sealing-swords.js";
import { swordOf, MAX } from "./light-sword.js";

// room for the motes beyond the sword's own canvas
const R = MAX + 44;
export const DURATION = 0.5;
export const meta = {
  name: "Light sword burst",
  desc: "Light sword breaking up from its point and guard in to the crossing: each pixel flares white and goes out or flies off as a mote of light, cooling to gold and twinkling away.",
  size: [R * 2, R * 2],
  origin: [R, R],
  duration: DURATION,
  loop: false,
  fps: 30,
  options: { palette: GOLD, seed: 7, direction: -45, look: "" },
};

// how hard the motes are slowed (1/s): they burst out and settle
const DRAG = 4.5;

/** Every lit pixel of the sword at the start of its loop, with when it breaks and where it flies if it does. */
function piecesOf(o) {
  const C = ramp(o), S = swordOf(o), W = R * 2, f = createFrame(W, W), p = painterFor(f);
  p.place(R, R, false, 0);
  p.fade = 1;
  p.lightK = 1;
  sword(p, C, S, 0, 0, o);
  const ca = Math.cos(S.a), sa = Math.sin(S.a), pieces = [];
  for (let iy = 0, n = 0; iy < W; iy++)
    for (let ix = 0; ix < W; ix++) {
      const c = f.color[iy * W + ix];
      if (!c) continue;
      const x = ix - R + 0.5, y = iy - R + 0.5, along = x * ca + y * sa, across = -x * sa + y * ca, i = n++;
      // the far ends go first, the crossing last
      const d = Math.min(1, Math.hypot(along, across * 1.6) / S.L);
      const out = across === 0 ? (rand(i, 9) < 0.5 ? -1 : 1) : Math.sign(across), on = along >= 0 ? 1 : -1;
      const va = on * (6 + 26 * rand(i, 4)), vc = out * (10 + 40 * rand(i, 5));
      pieces.push({
        x, y, c,
        breaks: 0.03 + 0.15 * (1 - d) + 0.04 * rand(i, 1),
        mote: rand(i, 2) < 0.5,
        life: 0.14 + 0.24 * rand(i, 3),
        vx: va * ca - vc * sa,
        vy: va * sa + vc * ca,
        star: rand(i, 6) < 0.025,
        i,
      });
    }
  return { pieces, S };
}

export function create(o) {
  const C = ramp(o);
  let made = null;
  function draw(p, t) {
    made = made || piecesOf(o);
    const { pieces, S } = made, frame = Math.round(t * 30);
    for (const k of pieces) {
      const age = t - k.breaks;
      if (age < 0) {
        // still whole, flaring white just before it breaks
        p.px(k.x, k.y, -age < 0.05 ? WHITE : k.c);
        continue;
      }
      if (!k.mote || age > k.life || rand(k.i, frame, 7) < 0.12) continue;
      const q = age / k.life, g = (1 - Math.exp(-DRAG * age)) / DRAG, x = k.x + k.vx * g, y = k.y + k.vy * g;
      const c = q < 0.3 ? WHITE : q < 0.6 ? C[6] : q < 0.85 ? C[5] : C[4];
      if (k.star) sparkle(p, x, y, 1 + 1.5 * Math.sin(q * Math.PI), WHITE, C[5], 0.12 * (1 - q));
      else p.px(x, y, c);
      p.light(x, y, C[5], 0.35 * (1 - q));
    }
    // the light it gives off as it breaks
    if (t < 0.24) {
      const k = 1 - t / 0.24, ca = Math.cos(S.a), sa = Math.sin(S.a);
      p.glowLine(0, 0, ca * S.L, sa * S.L, 9, C[6], 0.35 * k);
      p.glow(0, 0, 18, WHITE, 0.4 * k);
    }
  }
  return { update() {}, draw };
}
