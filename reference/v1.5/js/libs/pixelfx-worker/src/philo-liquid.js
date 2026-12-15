// Philosopher liquid (贤者之石熔液, Map051 event 2): the philosopher's stone shard melted down, held in the air by the
// Star Gate's magic circle. The liquid is built as Water orb (pixelfx 0.3.0, src/fx/water/water-orb.js, MIT; the orb after
// Sprite Fusion's open-source energy orb by Hugo Duprez, MIT) builds its sphere: a wobbling see-through skin, a lit rim, a
// lens dark on the side the light comes from and gathering it low on the far side, a current in streaks, bubbles, a shine,
// motes of spray. Here the skin is any distance field, so one drawing serves the sphere and everything the melt makes.
// It plays in two parts, on Philosopher shard's canvas. `in` (4.03 s) starts from the stone already molten, a liquid only
// just keeping the crystal's long double point (Philosopher molten, philo-molten.js, is that liquid on its own, a loop of
// MOLTEN frames: `in` frame 0 is its frame 0): at once, and then every third of a second, a lump swells out
// of its flank and is pinched off like a dividing cell, flung onto a wide ring round it and dragged out along its curve as
// it goes, while what is left shrinks; the last lump is all that is left. With all seven going round, the ring spins up as
// it closes in and they run together into one drop that kneads itself into a sphere. `in` runs on the loop's clock, so its
// next frame is the loop's first. `hold` is the sphere, a 2.4 s loop. look 'rubedo' is the liquid after the reddening
// (红化): deeper, warmer reds.
import { fit, cycle, clamp, smooth, ease, lerp, rand, sparkle, TAU, WHITE } from "../vendor/src/core/index.js";
import * as shard from "./philo-shard.js";

export const LOOKS = {
  // the shard's reds, a little darker at the bottom for the depth of the liquid
  stone: ["#2a0008", "#5c0012", "#a3001c", "#e0002c", "#ff2d6f", "#ff70a2", "#ffc4d6", "#ffffff"],
  // icon 532's red marrow liquid
  rubedo: ["#26000a", "#5e0020", "#9a0032", "#d0002e", "#ff0018", "#ff5246", "#ff8a71", "#fff0e6"],
};

export const meta = {
  name: "Philosopher liquid",
  desc: "The philosopher's stone melted into a sphere of glowing red liquid hanging in the air: it wobbles, a current circles inside it, bubbles rise, it shines, motes of spray orbit it. Its in part splits the molten stone into seven lumps that circle and run together into it.",
  size: shard.meta.size,
  origin: shard.meta.origin,
  duration: 2.4,
  loop: true,
  fps: 30,
  options: { radius: 11, seed: 5 },
};

// SPEED: the melt's story (its timing below, in seconds) plays SPEED times as fast as it was laid out, u = frame * SPEED /
// FPS. Its clock for the sphere stays the loop's, and the stone's own swaying stays the molten loop's, frame by frame.
const FPS = 30, D = meta.duration, LOOP = Math.round(D * FPS), SPEED = 1.5, MELT = 121;
// the molten stone's own loop, in frames
export const MOLTEN = 36;
export const PARTS = { in: { seconds: MELT / FPS }, hold: { loop: D } };
const palette = (o) => fit(LOOKS[o.look] || o.palette || LOOKS.stone, 8);

// the shape and what's shown of it: size and wobble of the skin, its squash, its height, and how much of the current,
// the shine and the motes there is; alpha fades the whole body in
export const SHAPED = { size: 1, wobble: 1, sx: 1, sy: 1, cy: 0, current: 1, shine: 1, motes: 1, alpha: 1 };
// the skin wobbles: radius at angle a
export const skin = (a, R, T, wobble) => R + wobble * (Math.sin(a * 3 + T * 2) * 0.32 + Math.sin(a * 2 - T * 3) * 0.22);
// the sphere as a distance field (px, negative inside)
export const sphere = (R, T, v) => (x, y) => {
  const dx = x / v.sx, dy = (y - v.cy) / v.sy;
  return Math.hypot(dx, dy) - skin(Math.atan2(dy, dx), R, T, v.wobble);
};

// motes of spray on tilted orbits round it: position, and whether it's in front
export function motes(ph, R) {
  return Array.from({ length: 7 }, (_, i) => {
    const a = (i / 7) * TAU + ph * TAU * (i % 2 ? 1 : -1), r = R + 3.5 + (i % 3) * 2, tilt = (i - 3) * 0.22, x = Math.cos(a) * r, z = Math.sin(a);
    return { x: x * Math.cos(tilt), y: x * Math.sin(tilt) + z * r * 0.28, z, i };
  });
}

/**
 * The liquid where field(x, y) < 0, over the local box: a lit 1 px skin (white where it faces the light, dark on the
 * far side), and inside a lens around (cx, cy), radius R: see-through on the lit side, the light gathered low on
 * the far side (lens(x, y) may give each pixel its own [cx, cy, R]). It's denser than water: more of it shows.
 */
export function body(p, C, field, box, cx, cy, R, a = 1, lens = null) {
  p.shade(box[0], box[1], box[2], box[3], (x, y, out) => {
    const d = field(x, y);
    if (d > 0) return;
    // which way the skin faces matters only within two pixels of it
    const e = -d;
    let lit = 0;
    if (e < 2.2) {
      const gx = field(x + 0.5, y) - field(x - 0.5, y), gy = field(x, y + 0.5) - field(x, y - 0.5);
      lit = (-gx - gy) / (Math.hypot(gx, gy) || 1) / Math.SQRT2;
    }
    if (e < 1.1) {
      const c = lit > 0.35 ? WHITE : lit > -0.2 ? C[5] : C[3];
      if (a >= 1) return c;
      p.blend(x, y, c, a);
      return;
    }
    if (lens) [cx, cy, R] = lens(x, y);
    const q = clamp(1 - e / R), gather = Math.max(0, ((x - cx) + (y - cy)) / Math.SQRT2 / R) * q;
    // a shadowed band inside the skin on the far side gives it volume
    if (e < 2.1 && lit < -0.45) return p.blend(x, y, C[1], 0.9 * a);
    p.blend(x, y, gather > 0.5 ? C[4] : gather > 0.26 ? C[3] : q > 0.55 ? C[3] : C[2], (gather > 0.26 ? 0.9 : 0.62 + 0.25 * q) * a);
  });
}

/** The sphere at clock t (shape: see SHAPED). */
export function orb(p, C, t, o, shape = SHAPED) {
  const v = { ...SHAPED, ...shape }, ph = t / D, T = ph * TAU, R = o.radius * v.size;
  if (v.motes && v.shine > 0.5) for (const m of motes(ph, R)) if (m.z < 0) p.px(m.x, m.y + v.cy, C[4]);
  p.glow(0, v.cy, R * 2.3, C[4], (0.26 + 0.04 * Math.sin(T * 2)) * v.alpha);
  const ex = R * v.sx + 3, ey = R * v.sy + 3;
  body(p, C, sphere(R, T, v), [-ex, v.cy - ey, ex, v.cy + ey], 0, v.cy, R, v.alpha);
  shading(p, C, t, o, v, R);
}

/** What's inside the liquid and on it: the current, bubbles, the shine, motes; centred on (0, v.cy), radius R. */
export function shading(p, C, t, o, v, R) {
  const ph = t / D, T = ph * TAU, { sx, sy, cy } = v;
  // the current inside: streaks circling on a tilted plane, bright where they pass in front
  for (let k = 0; k < 2 && v.current > 0; k++) {
    const rr = R * (0.42 + 0.22 * k), tilt = -0.5 + k * 0.5, spin = T * (k % 2 ? -1 : 1) + k * 2;
    for (let s = 0; s < 1; s += 0.02) {
      const a = spin + s * TAU, x = Math.cos(a) * rr, z = Math.sin(a), y = x * Math.sin(tilt) * 0.6 + z * rr * 0.62, dash = (s * 2 + k * 0.3) % 1;
      if (dash > 0.42 * v.current || (z < 0 && dash > 0.25)) continue;
      p.px(x * Math.cos(tilt) * sx, cy + y * sy, z > 0 ? (dash < 0.1 ? WHITE : dash < 0.4 ? C[6] : C[5]) : C[3]);
    }
  }
  if (v.shine <= 0.5) return;
  // bubbles drift up inside it
  cycle(t, D, 4, o.seed, (g) => g.range(0.6, 1.1), (age, life, r) => {
    const k = age / life, x = r.range(-0.5, 0.5) * R + Math.sin(age * 8 + r.range(0, TAU)) * 1, y = R * 0.6 - k * R * 1.2;
    if (Math.hypot(x, y) > R * 0.8) return;
    p.px(x * sx, cy + y * sy, k < 0.8 ? C[6] : WHITE);
  });
  // the shine: a bright crescent up on the left, a small refracted glint low on the right
  for (let a = 1.12; a < 1.4; a += 0.008)
    for (let w = -0.6; w <= 0.6; w += 0.4) {
      const u = (a - 1.12) / 0.28, r = R * 0.72 + w;
      p.px(Math.cos(a * Math.PI) * r * sx, cy + Math.sin(a * Math.PI) * r * sy, u > 0.25 && u < 0.75 && w > -0.2 ? WHITE : C[6]);
    }
  p.px(-R * 0.45 * sx, cy - R * 0.62 * sy, WHITE);
  p.px(R * 0.48 * sx, cy + R * 0.5 * sy, C[6]);
  // motes in front
  if (v.motes)
    for (const m of motes(ph, R))
      if (m.z >= 0) {
        p.px(m.x, m.y + cy, WHITE);
        p.glow(m.x, m.y + cy, 4, C[5], 0.3);
      }
  // where the lens brings the light to a point, low on the far side: a bright fleck, pulsing
  const fx = R * 0.36 * sx, fy = cy + R * 0.4 * sy, pulse = 0.8 + 0.2 * Math.sin(T * 4);
  p.circle(fx, fy, 1.2, C[6]);
  p.px(fx, fy, WHITE);
  p.glow(fx, fy, 6, C[5], 0.4 * pulse);
  p.glow(0, cy, R * 1.3, C[5], 0.2);
  p.glow(-R * 0.4, cy - R * 0.5, 4, WHITE, 0.22);
}

// ---- the melt (`in`)

// polynomial smooth minimum: two fields joined with a neck k px wide
export const smin = (a, b, k) => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k);
  return lerp(b, a, h) - k * h * (1 - h);
};

// The timing, in the story's seconds (see SPEED). Every EVERY seconds from BUD0 a lump swells out of its flank (GROW), its waist pinches through (SNAP) and it is flung onto a ring
// round it (TRAVEL), where it goes round at SPIN radians a second; each takes a seventh of the stone, the last what is left
// of it. Spaced in time as they are in angle, the seven reach the ring at one place (ENTER) and end evenly round it. Then
// the ring spins up as it closes in (GATHER), they run together into one drop growing in the middle (BALL), which kneads
// itself round; the last squash has died by STILL, a frame before the loop's first.
const LUMPS = 7, BUD0 = 0.15, EVERY = 0.5, GROW = 0.4, SNAP = 0.22, TRAVEL = 0.8;
const SPIN = TAU / (LUMPS * EVERY), RING = 22, RING_Y = 0.72, LUMP_R = 3.8, ENTER = SPIN * TRAVEL - 0.2;
const LAST = BUD0 + (LUMPS - 1) * EVERY + GROW + TRAVEL;
const GATHER = [LAST + 0.2, LAST + 1.15], BALL = [LAST + 0.75, LAST + 1.2], STILL = ((MELT - 1) * SPEED) / FPS - 0.02;
const budAt = (k) => BUD0 + k * EVERY;

// how much of the stone is left at u (a seventh goes into each lump as it swells), and its size for that
const left = (u) => 1 - Array.from({ length: LUMPS }, (_, k) => smooth(budAt(k), budAt(k) + GROW, u)).reduce((a, b) => a + b) / LUMPS;
const coreSize = (u) => Math.sqrt(Math.max(0, left(u)));

// Where lump k buds: a place on the stone's right flank (its own height, at full size; the last is its heart, all that is
// left of it).
const SITES = [-4, 3, -1, 5, -6, 1, 0];
const site = (k, size) => (k === LUMPS - 1 ? { x: 0, y: 0 } : { x: half(-SITES[k]) * size, y: SITES[k] * size });

// lump k at time u: { x, y, r, ax, ay (unit heading), s (stretch along it), trail, patch, k, bound } or null.
// It buds the way a cell divides: the stone's edge bulges there (patch), the bulge swells out into a lump and the waist
// between them pinches in (k, the join, tightens) until it tears through and the lump flies off.
// On the move its body is dragged out behind it along the way it came: beads of it, thinning, at where it was a moment
// before (TRAIL of them, DRAG seconds apart), so a fast lump draws itself out into a curved tongue and a still one stays round.
const TRAIL = 7, DRAG = 0.024;
function lump(k, u, sx, sy) {
  const b = budAt(k), dep = b + GROW, arrive = dep + TRAVEL, gone = smooth(BALL[0] + 0.05, BALL[1], u), heart = k === LUMPS - 1;
  if (u < b || gone >= 1) return null;
  // the ring it goes round on: it spins up and closes in at the end
  const ring = (w) => ENTER + SPIN * (w - arrive) + TAU * 0.45 * ease.inQuad(smooth(GATHER[0], GATHER[1], w));
  const rho = (w) => RING * (1 - ease.inQuad(smooth(GATHER[0], GATHER[1], w)));
  const grownAt = (w) => ease.outQuad(smooth(b + 0.04, dep, w));
  // budding: from just inside the edge, pushed out as it swells
  const bud = (w) => {
    const A = site(k, coreSize(w)), q = smooth(b + 0.04, dep, w), off = heart ? 0 : lerp(-1.2, LUMP_R * grownAt(w) + 1.3, ease.inOutQuad(q));
    return [A.x + off, A.y];
  };
  const at = (w) => {
    const [bx, by] = bud(Math.min(w, dep)), e = ease.outCubic(smooth(dep, arrive, w)), a0 = Math.atan2(by / RING_Y, bx), r0 = Math.hypot(bx, by / RING_Y);
    const ang = ring(w) - (1 - e) * (ring(dep) - a0), rad = lerp(r0, rho(w), e);
    return [Math.cos(ang) * rad + sx * (1 - e), Math.sin(ang) * rad * RING_Y + sy * (1 - e), Math.sin(ang) * e];
  };
  const r = LUMP_R * grownAt(u);
  const [x, y, z] = at(u), [x0, y0] = at(u - 0.02), [x1, y1] = at(u + 0.02), vx = (x1 - x0) / 0.04, vy = (y1 - y0) / 0.04, sp = Math.hypot(vx, vy);
  const R = r * (1 - gone) * (1 + 0.1 * z), trail = [];
  let reach = 0;
  for (let j = 1; j <= TRAIL && u - j * DRAG > dep; j++) {
    const [tx, ty] = at(u - j * DRAG);
    reach = Math.max(reach, Math.hypot(tx - x, ty - y));
    trail.push({ x: tx, y: ty, r: R * Math.pow(1 - j / (TRAIL + 1), 0.75) });
  }
  // the bulge on the stone it swells out of: it rises at once, then drains into the lump and is gone as it tears loose
  const size = coreSize(Math.min(u, dep)), A = site(k, size), ps = smooth(b - 0.04, b + 0.1, u) * (1 - smooth(dep - 0.06, dep + SNAP, u));
  const patch = ps > 0.02 && !heart ? { x: A.x - 1 + sx, y: A.y + sy, rx: 2.5 * ps + 0.4, ry: 4.6 * Math.max(0.6, size) * ps + 0.4 } : null;
  // what goes into the tongue comes out of the head; a lump that has just torn loose springs back from the pull
  const pulled = clamp(reach / (R * 3 + 0.01)), recoil = u > dep ? Math.sin((u - dep) * 22) * Math.exp(-(u - dep) * 7) * 0.18 : 0;
  const head = R * (1 - 0.18 * pulled), s = 1 + Math.min(0.15, sp / 400) + recoil, join = lerp(3.2, 0.9, smooth(b + 0.15, dep, u));
  // how far from its middle any of it reaches (for skipping it far away)
  let bound = head * s;
  for (const t of trail) bound = Math.max(bound, Math.hypot(t.x - x, t.y - y) + t.r);
  if (patch) bound = Math.max(bound, Math.hypot(patch.x - x, patch.y - y) + Math.max(patch.rx, patch.ry));
  return { x, y, r: head, ax: sp > 1e-3 ? vx / sp : 1, ay: sp > 1e-3 ? vy / sp : 0, s, trail, patch, k: join, budding: u < dep + SNAP, bound: bound + 3.5 };
}
const ellipse = (e, x, y) => (Math.hypot((x - e.x) / e.rx, (y - e.y) / e.ry) - 1) * Math.min(e.rx, e.ry);
// a lump's field: its head (an ellipse stretched s along its heading, thinned to keep its area), its tongue, the patch it buds from
const lumpField = (l, x, y) => {
  const dx = x - l.x, dy = y - l.y, far = dx * dx + dy * dy;
  // well clear of it: past where its joins could reach another's, how far is all that counts
  if (far > (l.bound + 4) ** 2) return Math.sqrt(far) - l.bound;
  const al = (dx * l.ax + dy * l.ay) / l.s, pe = (-dx * l.ay + dy * l.ax) * Math.sqrt(l.s);
  let f = l.r > 0.2 ? Math.hypot(al, pe) - l.r : 1e9;
  for (const t of l.trail) if (t.r > 0.3) f = smin(f, Math.hypot(x - t.x, y - t.y) - t.r, 2);
  if (l.patch) f = smin(f, ellipse(l.patch, x, y), l.k);
  return f;
};

// The molten stone: the crystal's outline (at size), only just held by a liquid: its corners are rounded off, its points
// are blunt beads that sway, the lower one a drop that sags and is drawn up again, and its sides heave as waves run
// along it. w is its own time in seconds; it repeats every MOLTEN frames. After a lump tears off it, it shivers.
const PERIOD = MOLTEN / FPS, HALF = Array.from({ length: 201 }, (_, i) => {
  // the crystal's half width, its corners rounded off (a mean over 6 px)
  const y = (i - 100) / 4;
  let sum = 0;
  for (let d = -3; d <= 3; d += 0.5) sum += shard.halfWidth((y + d) * 1.04);
  return sum / 13;
});
function half(y) {
  const i = clamp(y * 4 + 100, 0, 199.999), k = Math.floor(i);
  return lerp(HALF[k], HALF[k + 1], i - k);
}
// how it stands at w: how far it is drawn out, where its axis is at height y (down), its upper bead and its drop
function stance(w) {
  const W = (w / PERIOD) * TAU, axis = (y) => 1.5 * clamp((Math.abs(y) - 3) / 13) * Math.sin(W - Math.sign(y) * 0.9 - Math.abs(y) * 0.05);
  const sag = 0.5 - 0.5 * Math.cos(W + 0.6);
  return { W, axis, pull: 0.035 * Math.sin(W), top: { x: axis(-14), y: -13.2, r: 2.3 }, drop: { x: axis(14), y: 12.6 + 3 * sag, r: 2.6 + 0.4 * sag } };
}
function stone(w, size, shiver) {
  const { W, axis, pull, top, drop } = stance(w), amp = 0.85 * (1 + 1.4 * shiver), jx = 1 - pull * 1.6, jy = 1 + pull;
  return (px, py) => {
    const x = px / size / jx, y = py / size / jy, tip = clamp((Math.abs(y) - 8) / 8), side = x > 0 ? 1 : -1;
    const wob = amp * (1 - 0.8 * tip) * (Math.sin(y * 0.3 - W) * 0.65 + Math.sin(y * 0.5 + W + 1) * 0.2 + side * 0.5 * Math.sin(y * 0.36 - W + 2));
    let f = (Math.abs(x - axis(y)) - half(-y) - wob) * 0.85 - 0.45;
    if (y < -6) f = smin(f, Math.hypot(x - top.x, y - top.y) - top.r, 3);
    if (y > 6) f = smin(f, Math.hypot(x - drop.x, y - drop.y) - drop.r, 3);
    return f * size;
  };
}
// what moves in the molten stone and shines on it: a current of light winding through it, two bubbles, the shine on its
// shoulder, the light gathered low on its far side
function churn(p, C, w, field, size) {
  const { W, axis } = stance(w), T = w / PERIOD;
  for (let y = -12 * size; y <= 12 * size; y++) {
    const x = (axis(y / size) + Math.sin(y * 0.28 + W) * 1.3) * size, dash = (((y + T * 26) % 13) + 13) % 13;
    if (dash > 4 || field(x, y) > -1.9) continue;
    p.px(x, y, dash < 1.2 ? C[6] : C[5]);
  }
  if (size < 0.7) return;
  for (let i = 0; i < 2; i++) {
    const k = (T + i / 2) % 1, y = (8 - 15 * k) * size, x = (axis(y / size) + (i ? -1.6 : 1.8) + Math.sin(k * 8 + i * 2) * 0.5) * size;
    if (k < 0.88 && field(x, y) < -2) p.px(x, y, C[6]);
  }
  for (let y = -7; y <= -3; y++) {
    let x = axis(y) * size - 8;
    while (x < 4 && field(x, y * size) > -2.9) x += 0.5;
    if (x < 4) p.px(x, y * size, y === -7 || y === -3 ? C[6] : WHITE);
  }
  const gx = (axis(6) + 1.5) * size, gy = (6 + Math.sin(W) * 0.8) * size;
  if (field(gx, gy) < -1.6) {
    p.px(gx, gy, WHITE);
    p.glow(gx, gy, 5, C[5], 0.35);
  }
}

// the melt at story time u; the stone's own time is w, the sphere's clock is `clock`
function scene(p, C, o, u, w, clock) {
  const R = o.radius, T = (clock / D) * TAU;
  // the stone: it flares as each lump swells out of it and shivers after each tears off
  const size = coreSize(u);
  let flare = 0, shiver = 0;
  for (let k = 0; k < LUMPS; k++) {
    const b = budAt(k);
    flare = Math.max(flare, smooth(b - 0.1, b + 0.05, u) * (1 - smooth(b + 0.15, b + 0.4, u)));
    if (u > b + GROW) shiver += Math.exp(-(u - b - GROW) * 8);
  }
  const rock = size > 0.03 ? stone(w, size, shiver) : null;
  // the drop they run into, kneading itself round
  const since = u - BALL[1], squash = since > 0 ? 0.16 * Math.exp(-since * 5) * Math.cos(since * TAU * 2.6) * (1 - smooth(STILL - 0.18, STILL, u)) : 0.12 * smooth(BALL[0], BALL[1], u);
  const v = {
    ...SHAPED,
    size: ease.outCubic(smooth(BALL[0], BALL[1], u)),
    wobble: 1 + 0.9 * (1 - smooth(BALL[1] - 0.1, STILL, u)),
    sx: 1 + squash,
    sy: 1 - squash,
    current: smooth(BALL[1], STILL - 0.05, u),
    shine: smooth(BALL[0] + 0.15, BALL[1], u),
    motes: u > BALL[1] + 0.1 ? 1 : 0,
  };
  const Rs = R * v.size, ball = Rs > 0.3 ? sphere(Rs, T, v) : null;
  const lumps = Array.from({ length: LUMPS }, (_, k) => lump(k, u, 0, 0)).filter(Boolean);
  // apart, they only just cling to each other; running together, they flow into one
  const neck = lerp(1.4, 2.6, smooth(GATHER[0], GATHER[1], u));
  const field = lumps.length || rock ? (px, py) => {
    let f = ball ? ball(px, py) : 1e9;
    if (rock) f = smin(f, rock(px, py), 2);
    for (const l of lumps) f = smin(f, lumpField(l, px, py), neck);
    return f;
  } : ball;
  // each lump's lens is its own, the stone's is its own; inside the drop, the drop's
  const lens = lumps.length || rock ? (px, py) => {
    let best = ball ? ball(px, py) : 1e9, out = [0, 0, Rs];
    if (rock) {
      const d = rock(px, py);
      if (d < best) (best = d), (out = [0, 0, 6.5 * size + 1]);
    }
    for (const l of lumps) {
      const d = Math.hypot(px - l.x, py - l.y) - l.r;
      if (d < best) (best = d), (out = [l.x, l.y, Math.max(1.5, l.r)]);
    }
    return out;
  } : null;
  if (!field) return;
  if (v.motes && v.shine > 0.5) for (const m of motes(clock / D, Rs)) if (m.z < 0) p.px(m.x, m.y + v.cy, C[4]);
  if (Rs > 0) p.glow(0, v.cy, Rs * 2.3, C[4], (0.26 + 0.04 * Math.sin(T * 2)) * v.alpha);
  if (rock) {
    p.glowRing(0, 0, 7 * size, 18, C[4], 0.18 * size);
    p.glow(0, 0, 16 * size + 4, C[5], (0.28 + 0.2 * flare) * Math.min(1, size * 2));
  }
  for (const l of lumps) p.glow(l.x, l.y, 4 + l.r * 1.5, C[4], 0.22 * (l.r / LUMP_R));
  // only the box round what there is of it
  let x0 = -Rs * 1.3 - 3, x1 = -x0, y0 = v.cy - Rs * 1.3 - 3, y1 = v.cy + Rs * 1.3 + 3;
  if (rock) (x0 = Math.min(x0, -9 * size - 3)), (x1 = Math.max(x1, 9 * size + 3)), (y0 = Math.min(y0, -21 * size - 3)), (y1 = Math.max(y1, 22 * size + 3));
  for (const l of lumps) (x0 = Math.min(x0, l.x - l.bound)), (x1 = Math.max(x1, l.x + l.bound)), (y0 = Math.min(y0, l.y - l.bound)), (y1 = Math.max(y1, l.y + l.bound));
  body(p, C, field, [Math.max(-31, x0), Math.max(-34, y0), Math.min(31, x1), Math.min(33, y1)], 0, v.cy, Rs, v.alpha, lens);
  if (rock) churn(p, C, w, field, size);
  if (ball) shading(p, C, clock, o, v, Rs);
  // the last of the stone goes into the last lump with a flash
  const end = budAt(LUMPS - 1) + GROW, pop = smooth(end - 0.25, end - 0.05, u) * (1 - smooth(end - 0.05, end + 0.25, u));
  if (pop > 0) sparkle(p, 0, 0, 2 + 4 * pop, C[6], C[4], 0.5 * pop);
}

function melt(o) {
  const C = palette(o);
  return {
    update() {},
    draw(p, t) {
      const n = Math.round(t * FPS);
      scene(p, C, o, (n * SPEED) / FPS, n / FPS, ((((n - MELT) % LOOP) + LOOP) % LOOP) / FPS);
    },
  };
}
/** The molten stone before it splits, a loop (philo-molten.js). */
export function molten(o) {
  const C = palette(o);
  return { update() {}, draw: (p, t) => scene(p, C, o, 0, (Math.round(t * FPS) % MOLTEN) / FPS, 0) };
}

export function create(o) {
  if (o.part === "in") return melt(o);
  const C = palette(o);
  return { update() {}, draw: (p, t) => orb(p, C, (Math.round(t * FPS) % LOOP) / FPS, o) };
}
