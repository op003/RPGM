// Elixir bottle (空瓶接住熔液, Map051 event 2): the hero holds out the empty bottle of Elixir Rubrum (icon 532, uncorked)
// and Philosopher liquid's sphere drops into it, fills it, turns to red marrow (红化) and is corked: the potion. Built from
// those two effects' own drawing (their sources: pixelfx 0.3.0 Potion and Water orb, MIT, see UPSTREAM.md); the timing,
// the fall, the pour, the reaction and the cork are local.
// Three parts, the bottle at the origin as in Elixir Rubrum. `in`: the bottle pops into sight (taken out). `hold`: the empty
// bottle, held still. `out`: the sphere, drawn as Philosopher liquid's loop draws its frame k DROP px above (look
// 'drop<px>k<k>': 62 and 0 unless given), drops, splats on the mouth like a jelly and is squeezed in whole through the neck,
// slowly and then all at once; what has come through swells in the bulb and slams down, the bottle dipping under it; it
// reddens from the bottom up, boiling, red sparks crackling off the glass; the cork drops in; the bottle starts to rock and
// the wisps rise. Its last frame comes just before Elixir Rubrum's first. Let it go (release) on the frame Philosopher
// liquid's loop comes round to frame k, with the bottle DROP px below that sphere, and it takes over from both.
import { fit, clamp, smooth, ease, lerp, rand, sparkle, TAU, WHITE } from "../vendor/src/core/index.js";
import { glint } from "../vendor/src/fx/pickups/_lib.js";
import * as elixir from "./elixir-rubrum.js";
import * as philo from "./philo-liquid.js";

export const meta = {
  name: "Elixir bottle",
  desc: "The empty red marrow bottle is held out; a sphere of molten philosopher's stone drops into it, pours in through the neck, turns red from the bottom up, boiling and crackling, and the cork drops in: the potion.",
  size: [72, 126],
  origin: [36, 92],
  duration: 2.4,
  loop: true,
  fps: 30,
  options: { radius: 11, seed: 5 },
};

const FPS = 30, IN = 0.5, OUT = 96 / FPS, LOOP = Math.round(elixir.meta.duration * FPS);
export const PARTS = { in: { seconds: IN }, hold: { loop: 0.2 }, out: { seconds: OUT } };
/**
 * How far above the bottle the sphere hangs when it lets go: look 'drop<px>', 62 unless given, taken to the nearest 4k + 2.
 * Dithered pixels follow the canvas's own grid, so the canvas keeps Elixir Rubrum's origin and Philosopher liquid's sphere
 * on the same steps of it as their own canvases do: then they take over from each other to the pixel.
 */
export const dropOf = (look) => 4 * Math.round((clamp(+(/^drop(\d+)/.exec(look ?? "")?.[1] ?? 62), 24, 200) - 2) / 4) + 2;
/** Which frame of Philosopher liquid's loop the sphere is on as it lets go: look 'drop62k17' (0 unless given). */
export const frameOf = (look) => (+(/k(\d+)$/.exec(look ?? "")?.[1] ?? 0)) % Math.round(philo.meta.duration * 30);
export const canvasOf = (o) => {
  const d = dropOf(o.look);
  return { width: 72, height: d + 64, origin: [36, d + 30] };
};

// The timing of `out`, in seconds. The sphere drops (FALL) and splats on the mouth; it is squeezed in whole (SQUEEZE), a
// slime forced through a hole: what is outside shrinks, the neck is full of it, what is through swells in the bulb until it
// fills it and slams down (SLAM); the liquid reddens (REACT); the cork drops in (CORK); the bottle comes alive (LIVE).
const FALL = 0.42, SQUEEZE = [0.46, 0.7], SLAM = 0.72, REACT = [0.95, 1.8], CORK = [1.85, 2.05], LIVE = [2.07, OUT - 0.05];
const MOUTH = elixir.MOUTH, STONE = fit(philo.LOOKS.stone, 8), RUBRUM = fit(elixir.RUBRUM, 8);

// the still, empty, uncorked bottle (hold, and the bottle in `out` before anything happens to it)
const EMPTY = { rock: 0, level: 0, cork: false, wisps: 0, bubbles: 0, glow: 0, glint: 0 };
function still(p, o, extra = {}) {
  elixir.draw(p, 0, { ...o, palette: elixir.RUBRUM }, { ...EMPTY, ...extra });
}

// `in`: taken out, it pops into sight, a flash of white settling into the glass, a few twinkles round it
function appear(o) {
  return {
    update() {},
    draw(p, t) {
      const q = clamp(t / (IN - 0.05));
      still(p, o, { scale: 0.55 + 0.45 * ease.outBack(q), flash: 1 - smooth(0, 0.7, q) });
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 0.6, k = Math.sin(Math.PI * smooth(0.1 + i * 0.08, 0.75 + i * 0.05, q)), r = 13 + 4 * q;
        if (k > 0.05) sparkle(p, Math.cos(a) * r, Math.sin(a) * r * 1.1 - 2, 1 + 2.4 * k, RUBRUM[7], RUBRUM[6], 0.35 * k);
      }
    },
  };
}

// how much of the sphere has gone through the mouth: little at first, then all of it in a rush
const through = (u) => ease.inCubic(smooth(SQUEEZE[0], SQUEEZE[1], u));
// the sphere at `out` time u: its middle, size, squash, how hard it wobbles and how far it is wedged in; null once all in
function sphereAt(u, drop, R) {
  if (u <= 0) return { y: -drop, r: R, sx: 1, sy: 1, wobble: 1, wedge: 0, still: true };
  const rest = MOUTH - R * 0.8;
  // it drops faster and faster, drawn out downwards with the speed
  if (u < FALL) {
    const q = u / FALL, y = lerp(-drop, rest, q * q), v = (2 * q * (rest + drop)) / FALL, sy = 1 + Math.min(0.3, v / 300);
    return { y, r: R, sx: 1 / Math.sqrt(sy), sy, wobble: 1, wedge: 0 };
  }
  // a slime landing: it splats wide on the mouth and quivers, then is forced in, its bottom wedged into the neck, the rest
  // drawn down after it, narrowing, quivering harder
  const s = u - FALL, splat = 0.34 * Math.exp(-s * 11) * Math.cos(s * TAU * 4.2), r = R * Math.cbrt(1 - through(u));
  if (r < 0.9) return null;
  const q = smooth(SQUEEZE[0], SQUEEZE[1], u), pull = 0.55 * Math.sin(Math.PI * Math.min(1, q * 1.25));
  return { y: lerp(rest, MOUTH - r * 0.45, ease.inQuad(q)) + R * 0.12 * splat, r, sx: (1 + splat) * (1 - pull * 0.45), sy: (1 - splat) * (1 + pull), wobble: 1 + 2.6 * Math.exp(-s * 5), wedge: smooth(FALL, SQUEEZE[0] + 0.04, u) };
}
// what has come through, swelling inside the bulb from the neck down until it fills it (the glass holds it in)
function lobeAt(u) {
  const k = through(u);
  if (k <= 0.01 || u >= SLAM) return null;
  return { y: lerp(-7, 2.2, Math.sqrt(k)), r: 8.6 * Math.cbrt(k), sy: 1 + 0.35 * (1 - k) };
}

function fill(o) {
  const drop = dropOf(o.look), R = o.radius, so = { ...o, palette: elixir.RUBRUM }, k0 = frameOf(o.look) / FPS;
  return {
    update() {},
    drawBack(p, t) {
      const n = Math.round(t * FPS), clock = ((((n - Math.round(OUT * FPS)) % LOOP) + LOOP) % LOOP) / FPS, u = n / FPS;
      elixir.drawBack(p, clock, so, { rock: smooth(LIVE[0], LIVE[1], u), wisps: smooth(LIVE[0] + 0.2, LIVE[1], u) });
    },
    draw(p, t) {
      const n = Math.round(t * FPS), u = n / FPS, clock = ((((n - Math.round(OUT * FPS)) % LOOP) + LOOP) % LOOP) / FPS;
      // the sphere: its first frame is Philosopher liquid's loop's, as it hangs DROP px up
      const b = sphereAt(u, drop, R);
      if (b?.still) philo.orb(p, STONE, k0, o, { cy: -drop });
      else if (b) ball(p, b, u, o, drop, k0);
      // the bottle: still while it is filled, then rocking like the potion. While it is forced in the neck is full of it;
      // then it slams down into the bulb: the level overshoots and falls back, choppy, and the bottle dips under the blow
      const lobe = lobeAt(u), hit = u > FALL ? 1.6 * Math.exp(-(u - FALL) * 9) * Math.cos((u - FALL) * TAU * 3) : 0;
      const slammed = u >= SLAM, since = u - SLAM, slam = slammed ? Math.exp(-since * 6) * Math.cos(since * TAU * 2.4) : 0;
      const level = slammed ? 1 + 0.14 * slam : 0, react = smooth(REACT[0], REACT[1], u), boil = Math.sin(Math.PI * react);
      const sunk = slammed ? 2.2 * Math.exp(-since * 8) * Math.sin(Math.min(Math.PI, since * 10)) : 0;
      const live = smooth(LIVE[0], LIVE[1], u), corkQ = smooth(CORK[0], CORK[1], u), landed = u >= CORK[1];
      const bump = landed ? -1.4 * Math.sin(Math.PI * clamp((u - CORK[1]) / 0.14)) : 0;
      const dy = Math.round(Math.max(0, hit) * 0.6 + sunk);
      const ctl = {
        rock: live,
        dy,
        level: slammed && react >= 1 ? undefined : level,
        slosh: 1,
        chop: slammed ? 1.3 * Math.exp(-since * 3.4) + 0.25 * boil : 0,
        stone: react < 1 ? STONE : undefined,
        front: lerp(9, -6, ease.inOutQuad(react)),
        cork: u >= CORK[0],
        corkDy: u >= CORK[0] ? -16 * (1 - ease.inQuad(corkQ)) + bump : 0,
        pour: !slammed && (b?.wedge > 0 || lobe) ? { x: 0, w: 3.2 * (b ? b.wedge : 1), y1: lobe ? lobe.y : MOUTH + 6, solid: true } : null,
        boil: boil * 0.9,
        bubbles: smooth(REACT[0], LIVE[1] - 0.2, u),
        wisps: smooth(LIVE[0] + 0.2, LIVE[1], u),
        glow: slammed ? 0.25 + 0.75 * react : 0,
        glint: live > 0.5 ? 1 : 0,
      };
      elixir.draw(p, clock, so, ctl);
      // what has come through, pressed against the inside of the glass
      if (lobe) {
        const ly = lobe.y + dy, field = (x, y) => (elixir.clearAt(x, y, dy) ? (Math.hypot(x / (1 / Math.sqrt(lobe.sy)), (y - ly) / lobe.sy) - lobe.r) * 0.9 : 1);
        p.glow(0, ly, lobe.r * 2, STONE[4], 0.25);
        philo.body(p, STONE, field, [-10, dy - 12, 10, dy + 10], 0, ly, lobe.r, 1);
      }
      // the last of it snapping in: a flash at the mouth; the slam: a flash in the bulb and flecks thrown up inside the glass
      const snap = Math.sin(Math.PI * smooth(SQUEEZE[1] - 0.06, SQUEEZE[1] + 0.1, u));
      if (snap > 0.02) sparkle(p, 0, MOUTH - 1 + dy, 1 + 3 * snap, STONE[7], STONE[6], 0.45 * snap);
      if (slammed && since < 0.2) p.glow(0, 3 + dy, 14, STONE[6], 0.5 * (1 - since / 0.2));
      if (slammed && since < 0.36) {
        const top = elixir.levelAt(Math.min(1, level), dy);
        for (let i = 0; i < 8; i++) {
          const k = (since - i * 0.015) / 0.3;
          if (k <= 0 || k >= 1) continue;
          const x = (rand(i, o.seed, 3) - 0.5) * 12, y = top - Math.sin(Math.PI * k) * (3 + rand(i, o.seed, 4) * 4);
          p.px(x, y, k < 0.5 ? STONE[6] : STONE[5]);
        }
      }
      // the reaction: red light pulsing, sparks crackling off the glass
      if (boil > 0.01) {
        p.glow(0, 3, 22, RUBRUM[4], 0.3 * boil * (0.75 + 0.25 * Math.sin(u * 40)));
        crackle(p, u, boil, o.seed);
      }
      const done = Math.sin(Math.PI * smooth(REACT[1] - 0.12, REACT[1] + 0.2, u));
      if (done > 0.02) sparkle(p, -1, 1, 2 + 5 * done, RUBRUM[7], RUBRUM[5], 0.6 * done);
      // the cork goes home with a pop of light
      const pop = landed ? 1 - smooth(CORK[1], CORK[1] + 0.25, u) : 0;
      if (pop > 0) glint(p, 3, MOUTH - 5, 3 * pop, WHITE, 0.5 * pop);
    },
  };
}

// the dropping, splatting, squeezed-in sphere: Philosopher liquid's skin and inside, drawn out behind it as it drops, its
// bottom wedged into the neck as it is forced in
function ball(p, b, u, o, drop, k0) {
  const R = o.radius, c = k0 + u, T = ((c / philo.meta.duration) % 1) * TAU, k = b.r / R;
  const v = { ...philo.SHAPED, cy: b.y, sx: b.sx, sy: b.sy, wobble: b.wobble, current: 1 - smooth(FALL, SQUEEZE[0] + 0.1, u), shine: k > 0.3 ? 1 : 0, motes: u < 0.15 ? 1 : 0 };
  const skin = philo.sphere(b.r, T, v), trail = [];
  for (let j = 1; j <= 5 && u < FALL; j++) {
    const a = sphereAt(u - j * 0.025, drop, R);
    if (a && a.y < b.y - 0.5) trail.push({ y: a.y, r: b.r * (1 - j / 6) * 0.9 });
  }
  // wedged in, it narrows into a funnel down to the neck: wide as it is at its middle, as wide as the neck at the mouth
  const neck = b.wedge > 0 ? { y0: b.y, y1: MOUTH + 4, w0: b.r * b.sx * 0.85, w1: 3.4 * b.wedge } : null;
  const field = (x, y) => {
    let f = skin(x, y);
    for (const s of trail) f = philo.smin(f, Math.hypot(x, y - s.y) - s.r, 2);
    if (neck && y > neck.y0 - 1) {
      const q = clamp((y - neck.y0) / (neck.y1 - neck.y0)), w = lerp(neck.w0, neck.w1, Math.sqrt(q));
      f = philo.smin(f, Math.max(Math.abs(x) - w, y - neck.y1) * 0.8, 1.6);
    }
    return f;
  };
  const C = STONE, top = Math.min(b.y - b.r * b.sy, ...trail.map((s) => s.y - s.r)) - 4, wide = b.r * Math.max(1, b.sx) + 4;
  if (v.motes) for (const m of philo.motes(T / TAU, b.r)) if (m.z < 0) p.px(m.x, m.y + b.y, C[4]);
  p.glow(0, b.y, b.r * 2.3, C[4], 0.26 + 0.04 * Math.sin(T * 2));
  philo.body(p, C, field, [-wide, top, wide, neck ? neck.y1 : b.y + b.r * b.sy + 4], 0, b.y, b.r, 1);
  philo.shading(p, C, c, o, v, b.r);
}

// red sparks leaping off the glass while it reacts: short forked zigzags, a new set every few frames
function crackle(p, u, k, seed) {
  const set = Math.floor(u * 15);
  for (let i = 0; i < 3; i++) {
    if (rand(set, i, seed, 11) > 0.35 + 0.5 * k) continue;
    const a = rand(set, i, seed, 12) * TAU, r0 = 9.5, len = 5 + rand(set, i, seed, 13) * 5;
    let x = Math.cos(a) * r0, y = 1.5 + Math.sin(a) * r0 * 1.05;
    for (let s = 0; s < 4; s++) {
      const d = len / 4, j = (rand(set, i, s, seed) - 0.5) * 3, nx = x + Math.cos(a) * d - Math.sin(a) * j, ny = y + Math.sin(a) * d + Math.cos(a) * j;
      // a white core with a red fringe on one side, as the event's own red lightning is drawn
      p.line(x + 1, y, nx + 1, ny, RUBRUM[5]);
      p.line(x, y, nx, ny, WHITE);
      p.glowLine(x, y, nx, ny, 4, RUBRUM[5], 0.35 * k);
      (x = nx), (y = ny);
    }
  }
}

export function create(o) {
  if (o.part === "in") return appear(o);
  if (o.part === "out") return fill(o);
  return { update() {}, draw: (p) => still(p, o) };
}
