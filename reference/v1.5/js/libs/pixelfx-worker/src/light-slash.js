// Light slash: the trail of Light sword swung flat through 300 degrees round the one who holds it, as weapon 35 sweeps the
// screen, seen on a tilted floor (the circle it cuts is an ellipse, TILT as tall as it is wide). The blow takes three
// keyframes: a smear out to the first, most of the arc by the second, all of it by the third, each a thick crescent of white
// light whose tail comes to a point at the rim and whose head fans in along the whole blade to its guard, so blade and trail
// are one shape. The moment the blow is done the sword breaks into motes (light-sword-burst.js); the trail stays where it is,
// its head still on the blade, and fades out (truly translucent, after the user's second reference): the body goes quickly,
// the fan along the blade with the sword, flinging motes on the way the blade was going, and a thin white line along the
// path of the point lingers longest, thinning as it goes; sparkles are strewn where the band was.
// The origin is the hand that swings it; the crossing of the guard is OFFSET out along the blade, the point R away.
// Drawn at half the size it is shown (the game plays it at scale 2).
// look 'R': from in front and to the left round clockwise behind to in front and to the right, leaving only the front
// open; 'L': its mirror.
// part 'front' (the default) draws what lies below the origin on screen, for the layer over the character; 'back' what lies
// above it, for the layer under them (light-slash-back.js); 'all' both, for previews.
// After the reference the user gave: a held beat, the cut in three frames, then only the light fading.
import { sparkle, rand, smooth, noise, ease, TAU, WHITE } from "../vendor/src/core/index.js";
import { GOLD, ramp } from "./sealing-swords.js";

const D = Math.PI / 180;
export const FPS = 30;
// the reach (the sword's tip: the crossing 56 out from the hand, then Light sword's 88 scaled 3 times, halved), how much the
// floor is foreshortened, where the band starts in from the tip at its fullest (a part of the reach), where the guard is (the
// head reaches in to it), how far the blow turns (degrees)
export const R = 160, TILT = 0.55, INNER = 0.45, HILT = 0.175, SPAN = 300;
// where the blow starts on the floor (degrees, 0 right, 90 towards the camera) for each side, and which way it turns
export const SIDES = { R: { a0: 135, dir: 1 }, L: { a0: 45, dir: -1 } };
// how far the blade has gone at each of the three keyframes, and how many frames the light lingers after the last
export const KEYS = [0.24, 0.62, 1];
export const FADE = 14;
const FRAMES = KEYS.length + FADE;
const W = R + 18, H = Math.ceil(R * TILT + 22);

export const meta = {
  name: "Light slash",
  desc: "A flat sweep of a sword of light through 300 degrees on a tilted floor: three keyframes of thick white crescent fanning in along the blade, then it fades out where it is, truly translucent, a thin white rim lingering, sparkles strewn along it.",
  size: [W * 2, H * 2],
  origin: [W, H],
  duration: FRAMES / FPS,
  loop: false,
  fps: FPS,
  options: { palette: GOLD, seed: 3, look: "R" },
};

/** Where on screen a point on the floor at radius r and angle a (radians) lies, h pixels up. */
export const onScreen = (r, a, h = 0) => [r * Math.cos(a), r * TILT * Math.sin(a) - h];
/** How long a stretch of floor along angle a looks on screen, per unit. */
const foreshorten = (a) => Math.hypot(Math.cos(a), TILT * Math.sin(a));
/** How opaque the trail still is as the light lingers (u 0..1): the body fades fast, the fan along the blade goes as the
 * sword breaks, the line along the rim lingers. */
const bodyAlpha = (u) => Math.pow(1 - u, 4);
const fanAlpha = (u) => bodyAlpha(u) * (1 - smooth(0.08, 0.4, u));
const rimAlpha = (u) => Math.pow(1 - u, 1.5);

// speed lines in the band: rings a shade down, each over a stretch of the arc
const STREAKS = Array.from({ length: 8 }, (_, i) => ({
  r: R * (INNER + (1 - INNER) * (0.14 + (0.78 * (i + rand(i, 7))) / 8)),
  s0: 0.04 + 0.4 * rand(i, 8),
  s1: 0.55 + 0.45 * rand(i, 9),
}));
// sparkles along the arc, let go as the band fades
const SPECKS = Array.from({ length: 56 }, (_, i) => ({
  s: (i + rand(i, 1)) / 56, r: 0.68 + 0.46 * rand(i, 2), born: 0.08 + 0.4 * rand(i, 3), life: 0.26 + 0.28 * rand(i, 4),
  out: 4 + 12 * rand(i, 5), up: 2 + 7 * rand(i, 6), on: 0, arm: 1 + 2.2 * rand(i, 7),
}));
// motes the fan breaks into along the blade as the sword goes, flung on the way it was swinging
const MOTES = Array.from({ length: 40 }, (_, i) => ({
  s: 1 - 0.1 * rand(i, 11), r: HILT + (0.95 - HILT) * rand(i, 12), born: 0.1 + 0.25 * rand(i, 13), life: 0.18 + 0.22 * rand(i, 14),
  out: 2 + 6 * rand(i, 15), up: 1 + 4 * rand(i, 16), on: 8 + 22 * rand(i, 17), arm: 0.6 + 1.6 * rand(i, 18),
}));

/** The state of the blow at frame i: how far it has gone, how thick and how hot it is, how far into its fading (u). */
function stateAt(i) {
  if (i < KEYS.length) return { head: KEYS[i], thin: 1, heat: i === KEYS.length - 1 ? 1.08 : 1, u: 0 };
  const u = (i - KEYS.length + 1) / FADE;
  return { head: 1, thin: 1 - 0.3 * u, heat: 1 - 0.12 * u, u };
}

export function build(o, part = "front") {
  const C = ramp(o), side = SIDES[o.look] || SIDES.R, a0 = side.a0 * D, dir = side.dir;
  const front = part !== "back", back = part !== "front";
  const keep = (y) => (y >= 0 ? front : back);
  const angleAt = (s) => a0 + dir * s * SPAN * D;
  function draw(p, t) {
    const i = Math.min(FRAMES - 1, Math.floor(t * FPS + 1e-6)), { head, thin, heat, u } = stateAt(i);
    const aBody = bodyAlpha(u), aFan = fanAlpha(u), aRim = rimAlpha(u), rimW = 1.4 + 1.2 * (1 - u);
    // how thick the band is at s along the arc (a part of R - R * INNER): thickest at the head, thinning back to a point at
    // the tail; as it fades it thins a little, its inner edge going ragged
    const widthAt = (s) => {
      if (s > head) return 0;
      let w = (1 - Math.pow(1 - s / head, 1.8)) * thin;
      if (u > 0) w *= 1 + 0.2 * u * noise(s * 6, 5);
      return w;
    };
    // the head fans in along the blade to the guard
    const bodyAt = (s) => R - R * (1 - INNER) * widthAt(s);
    const innerAt = (s) => {
      if (widthAt(s) <= 0) return R;
      const body = bodyAt(s);
      return body + (R * HILT - body) * smooth(0.62, 1, s / head);
    };
    // the band, pixel by pixel: opaque while the blow is on, truly translucent as it fades
    p.each(-W, -H, W, H, (x, y, sx, sy) => {
      if (!keep(y)) return;
      const gy = y / TILT, r = Math.hypot(x, gy);
      if (r > R + 0.5 || r < R * HILT - 1) return;
      const a = Math.atan2(gy, x);
      let g = (a - a0) * dir;
      g -= Math.floor(g / TAU) * TAU;
      const s = g / (SPAN * D);
      if (widthAt(s) < 0.03) return;
      const inner = innerAt(s);
      if (r < inner) return;
      const f = foreshorten(a), q = (r - inner) / (R - inner);
      // pale gold on the inside of the band, white over the outer part
      let v = heat * (0.6 + 0.45 * Math.pow(q, 0.8));
      if (u < 0.55) for (const k of STREAKS) if (s > k.s0 && s < k.s1 && Math.abs(r - k.r) * f < 0.7) v -= 0.18;
      let c = v > 0.84 ? WHITE : v > 0.7 ? C[6] : v > 0.58 ? C[5] : v > 0.46 ? C[4] : C[3];
      // a hot rim along the path of the point (it lingers), a warm one along the inside
      const rim = (R - r) * f < rimW;
      if (rim) c = WHITE;
      else if ((r - inner) * f < 1.6) c = heat > 0.9 ? C[4] : C[3];
      const alpha = rim ? aRim : r < bodyAt(s) ? aFan : aBody;
      if (alpha <= 0.02) return;
      if (alpha >= 0.995) p.put(sx, sy, c, 1);
      else p.blendPx(sx, sy, c, alpha);
      if (u < 0.6) p.add(sx, sy, q < 0.35 ? C[4] : C[5], 0.16 * heat * (0.5 + q) * alpha);
    });
    const lit = (x, y) => keep(y);
    // the path of the point, a thin line just outside the band, fading with the rim
    if (aRim > 0.05) {
      const from = Math.max(0, head - 0.5), r = R + 7;
      for (let s = from; s <= head; s += 0.003) {
        const k = (s - from) / (head - from || 1);
        if (k <= 0.2) continue;
        const [x, y] = onScreen(r, angleAt(s));
        if (lit(x, y)) p.blend(x, y, k > 0.5 ? WHITE : C[6], aRim * (u > 0 ? 0.7 : 1));
      }
    }
    // light over the band while it is hot, strongest at the head
    if (u < 0.6) {
      for (let s = 0; s <= head; s += 0.05) {
        if (widthAt(s) < 0.1) continue;
        const [x, y] = onScreen((R + innerAt(s)) / 2, angleAt(s));
        if (lit(x, y)) p.glow(x, y, 20, C[5], 0.14 * aBody * (0.4 + 0.6 * (s / head)));
      }
    }
    // a halo round the rim while it is white hot
    if (u < 0.3) {
      for (let s = 0; s <= head; s += 0.035) {
        if (widthAt(s) < 0.15) continue;
        const [x, y] = onScreen(R, angleAt(s));
        if (lit(x, y)) p.glow(x, y, 12, C[6], 0.2 * (1 - u / 0.3));
      }
    }
    // the blade cutting through: a beam of light along it at the first two keyframes
    if (i < KEYS.length - 1) {
      const a = angleAt(head), [x0, y0] = onScreen(R * HILT, a), [x1, y1] = onScreen(R, a);
      if (lit(x1, y1)) p.glowLine(x0, y0, x1, y1, 9, C[6], 0.4);
    }
    // sparkles and motes, each drifting out (and on, the way the blade went) and winking away
    if (u > 0) {
      const spark = (sp, n) => {
        const age = (u - sp.born) / sp.life;
        if (age < 0 || age > 1) return;
        const q = ease.outQuad(age), rr = R * sp.r + sp.out * q, a = angleAt(sp.s) + (dir * sp.on * q) / Math.max(rr, 1);
        const [x, y] = onScreen(rr, a, sp.up * q);
        if (lit(x, y)) sparkle(p, x, y, sp.arm * Math.sin(Math.min(1, age * 1.4) * Math.PI) + 0.4, WHITE, n % 2 ? C[6] : C[5], 0.22 * (1 - age));
      };
      SPECKS.forEach(spark);
      MOTES.forEach(spark);
    }
  }
  return { update() {}, draw };
}

// the game's runtime builds every effect through create()
export const create = (o) => build(o, "front");
