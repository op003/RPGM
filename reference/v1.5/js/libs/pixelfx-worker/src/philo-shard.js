// Philosopher's stone shard (贤者之石碎片, Map051 event 2): Crystal shard (pixelfx 0.3.0, src/fx/pickups/crystal-shard.js,
// MIT; its crystal shading and orbiting motes follow Sprite Fusion's open-source ice crystals and pickup, MIT, Hugo Duprez)
// cut to the game's philosopher's stone: an upright, whole, long six-sided crystal (the event's own picture of it) in icon
// 64's reds and pinks. Upstream's sheared top, chipped corners and orbiting splinters are gone, so the pulse climbing its
// cracks flares out of its top point. It hangs at the origin with no floor under it: the game puts it over the magic circle. One 3.2 s loop.
// The event shows it first, on its own; Philosopher liquid's `in` then starts from the stone already molten.
// What is drawn here takes a control object (ctl) to hold, heat or shrink it; with none it is the loop.
import { fit, Layer, drawGem, glint } from "../vendor/src/fx/pickups/_lib.js";
import { clamp, rand, lerp, ease, TAU, WHITE } from "../vendor/src/core/index.js";

// icon 64's ramp under a darker outline step, so most faces land on its reds and only the lit ones on its pinks
export const STONE = ["#4a000c", "#760000", "#ad0000", "#f30005", "#ff007f", "#ff66a1", "#ffacbc", "#ffffff"];

export const meta = {
  name: "Philosopher shard",
  desc: "A whole crimson crystal shaped like the game's philosopher's stone hovers and sways: light pulses up through glowing cracks and flares out of its top point.",
  size: [64, 84],
  origin: [32, 50],
  duration: 3.2,
  loop: true,
  fps: 30,
  options: { palette: STONE, seed: 8 },
};

// the crystal, as long and thin as the event's own picture of it (about 12 x 38 with its outline, a third as wide as it is
// tall): six faces round a short waist that narrows a little downwards, widest a third of the way down, then a straight
// point above and a longer one below
// (one export a line: the worker bundler takes the first name of each)
export const TOP = 18;
export const WAIST_TOP = 6;
export const WAIST_BOTTOM = -2;
export const BOTTOM = -18;
export const R0 = 4.7;
export const R1 = 4.3;
export const TILT = 0.18;
export const SOLID = (() => {
  const planes = [];
  // a ring of six faces from radius r1 at height y1 to radius r2 at y2, heights measured along the axis in direction sgn
  const ring = (r1, y1, r2, y2, kind, sgn, turn = 0) => {
    const l = Math.hypot(y2 - y1, r1 - r2), nr = (y2 - y1) / l, ny = (r1 - r2) / l, d = nr * r1 + ny * y1;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + turn;
      planes.push({ n: [nr * Math.cos(a), ny * sgn, nr * Math.sin(a)], d, kind });
    }
  };
  ring(R0, -WAIST_TOP, R1, -WAIST_BOTTOM, 6, -1);
  ring(R0 * 1.04, WAIST_TOP, 0, TOP, 7, 1, Math.PI / 6);
  ring(R1 * 1.04, -WAIST_BOTTOM, 0, -BOTTOM, 8, -1, Math.PI / 6);
  return { planes, r: R0 / Math.cos(Math.PI / 6), top: TOP, bottom: -BOTTOM };
})();
/** About how far the crystal's outline is from its axis at height y (its own frame, y up), as it is drawn turned 0.3. */
export function halfWidth(y) {
  const w0 = R0 * 1.1, w1 = R1 * 1.1;
  if (y > WAIST_TOP) return (w0 * (TOP - y)) / (TOP - WAIST_TOP);
  if (y > WAIST_BOTTOM) return w1 + ((w0 - w1) * (y - WAIST_BOTTOM)) / (WAIST_TOP - WAIST_BOTTOM);
  return (w1 * (y - BOTTOM)) / (WAIST_BOTTOM - BOTTOM);
}
const L = new Layer(32, 48);

// cracks running through it, in its own frame (y up, the waist on 0): they turn with it
const CRACKS = [
  [[0.2, -14.5, 0.3], [-0.5, -9, 0.5], [0.4, -3.5, 0.2], [-0.2, 2.5, 0.6], [0.5, 8, 0.4], [0.1, 13.5, 0.4]],
  [[0.4, -3.5, 0.2], [1.9, 0, 0.9], [2.6, 4.5, 1]],
  [[-0.2, 2.5, 0.6], [-1.5, 6.5, 0.4], [-1.5, 11, 0.2]],
  [[-0.5, -9, 0.5], [-2.2, -5.5, 0.7]],
  [[0.2, -14.5, 0.3], [1.3, -11, 0.5]],
];

/** Where it is at loop phase ph: its height (y, screen down) and how far it has turned about its upright axis. */
export const pose = (ph) => ({ y: -1.8 * Math.sin(ph * TAU), spin: 0.3 + 0.62 * Math.sin(ph * TAU) });
// a pulse of light climbing the cracks, twice a loop: where it is, from below the crystal (-0.3) to past its top
const climb = (ph) => ((ph * 2) % 1) * 1.7 - 0.3;

// where a point of the crystal lands on screen, turned by spin and seen from a little above; s scales it
export const project = (pt, spin, cy, s = 1) => {
  const [x, y, z] = pt, xr = x * Math.cos(spin) - z * Math.sin(spin), zr = x * Math.sin(spin) + z * Math.cos(spin);
  return [xr * s, cy - (y * Math.cos(TILT) - zr * Math.sin(TILT)) * s];
};

// a scaled copy of the crystal (ctl.size)
const scaled = new Map();
export function solidAt(s) {
  const k = Math.round(s * 40) / 40;
  if (k >= 1) return SOLID;
  if (!scaled.has(k)) scaled.set(k, { planes: SOLID.planes.map((q) => ({ ...q, d: q.d * k })), r: SOLID.r * k, top: SOLID.top * k, bottom: SOLID.bottom * k });
  return scaled.get(k);
}

// ctl: heat 0..1 (the cracks blaze white, the faces brighten), size (the crystal shrinks), x, y (it trembles)
function cracks(p, C, spin, cy, ph, ctl) {
  const s0 = climb(ph), rim = C[0] >>> 0, heat = ctl.heat ?? 0, s = ctl.size ?? 1;
  for (const crack of CRACKS)
    for (let i = 1; i < crack.length; i++) {
      const [x0, y0] = project(crack[i - 1], spin, cy, s), [x1, y1] = project(crack[i], spin, cy, s), n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
      for (let j = 0; j <= n; j++) {
        const u = j / n, x = x0 + (x1 - x0) * u + (ctl.x ?? 0), y = y0 + (y1 - y0) * u, h = crack[i - 1][1] + (crack[i][1] - crack[i - 1][1]) * u;
        const c = L.get(x, y) >>> 0;
        if (!c || c === rim) continue;
        // light runs up the crack: brightest where the pulse is; heat lights all of it
        const b = 0.2 + Math.exp(-((((h - BOTTOM) / (TOP - BOTTOM) - s0) / 0.16) ** 2)) * (1 - heat) + heat * 1.1;
        if (b < 0.42) continue;
        p.px(x, y, b > 0.9 ? WHITE : b > 0.55 ? C[6] : C[5]);
        if (j % 4 === 0 && b > 0.5) p.glow(x + 0.5, y + 0.5, 2 + 3 * b, C[5], 0.16 * b);
      }
    }
}

// embers thrown up out of the top point each time the pulse reaches it; none is born after `until` (those in the air fly on)
export function embers(p, C, t, o, fx, fy, until = Infinity) {
  const P2 = meta.duration / 2, burst = ((1.05 + 0.3) / 1.7) * P2;
  for (let i = 0; i < 7; i++) {
    const born = burst + rand(i, o.seed, 1) * 0.12, at = (((t - born) % P2) + P2) % P2, life = 0.6 + rand(i, o.seed, 2) * 0.45;
    if (at > life || t - at > until) continue;
    const k = 1 - at / life, x = fx + (rand(i, o.seed, 3) - 0.5) * 4 + Math.sin(at * 5 + i) * 2 * (at / life), yy = fy - at * (14 + rand(i, o.seed, 4) * 14);
    p.px(x, yy, k > 0.6 ? WHITE : k > 0.3 ? C[6] : C[5]);
    p.glow(x + 0.5, yy + 0.5, 3, C[5], 0.35 * k);
  }
}

// The reflections on it, laid over the facets: a rim of light down both edges (brighter on the lit left, brightest on the
// upper point) and, once a loop between the pulses in its cracks, slanted streaks of light sweeping down its faces. k fades
// them (ctl.sheen).
const SWEEP = [0.5, 0.78];
function sheen(p, C, ph, X, Y, k) {
  if (k <= 0) return;
  const f = L.f, col = f.color, w = f.w, h = f.h, rim = C[0] >>> 0;
  const q = (ph - SWEEP[0]) / (SWEEP[1] - SWEEP[0]), band = q > 0 && q < 1 ? lerp(TOP + 5, BOTTOM - 5, ease.inOutSine(q)) : null;
  const up = (c, n) => {
    const i = C.findIndex((v) => v >>> 0 === c);
    return i < 0 ? c : C[Math.min(7, i + n)];
  };
  const edge = (i, j) => i < 0 || i >= w || !col[j * w + i] || col[j * w + i] >>> 0 === rim;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const c = col[j * w + i] >>> 0;
      if (!c || c === rim) continue;
      const x = i + f.ox, y = j + f.oy, yc = Y - y;
      let n = edge(i - 1, j) ? (yc > WAIST_BOTTOM ? 2 : 1) : edge(i + 1, j) ? 1 : 0;
      if (band !== null) {
        // a broad streak and a thin one following it, as light runs across glass
        const d = yc + (x - X) * 0.7 - band;
        if (Math.abs(d) < 1.4) n = Math.max(n, Math.abs(d) < 0.55 ? 3 : 2);
        else if (Math.abs(d - 3.6) < 0.5) n = Math.max(n, 2);
      }
      if (n) p.dot(x, y, up(c, n), k);
    }
}

export function drawBack(p, t, o, ctl = {}) {
  const C = fit(o.palette, 8), ph = t / meta.duration, y = (ctl.y ?? pose(ph).y);
  p.glowRing(0, y, 7, 20, C[4], 0.16 * (ctl.ring ?? 1));
}

/** The crystal itself, its cracks and its light; ctl as for cracks, plus spin. */
export function crystal(p, C, t, o, ctl = {}) {
  const ph = t / meta.duration, at = pose(ph), y = ctl.y ?? at.y, spin = ctl.spin ?? at.spin, s0 = climb(ph), heat = ctl.heat ?? 0, size = ctl.size ?? 1;
  if (size <= 0.04) return;
  drawGem(L, p, solidAt(size), ctl.x ?? 0, y, spin, C, { tilt: TILT, gain: 0.56 + 0.22 * heat, a: ctl.alpha ?? 1 });
  sheen(p, C, ph, Math.round(ctl.x ?? 0), Math.round(y), ctl.sheen ?? 1);
  cracks(p, C, spin, y, ph, ctl);
  // lit from within, brighter while the pulse is inside it
  const inside = Math.exp(-(((s0 - 0.45) / 0.45) ** 2)) * (1 - heat) + heat * 1.6;
  p.glow(ctl.x ?? 0, y, 10 * Math.max(0.5, size), C[5], 0.2 * inside);
}

export function draw(p, t, o, ctl = {}) {
  const C = fit(o.palette, 8), ph = t / meta.duration, at = pose(ph), y = ctl.y ?? at.y, spin = ctl.spin ?? at.spin, s0 = climb(ph);
  crystal(p, C, t, o, ctl);
  // when the pulse reaches the top point it flares out of it and throws up embers
  const [fx, fy] = project([0, TOP - 0.8, 0], spin, y), out = clamp(1 - Math.abs(s0 - 1.05) / 0.18) * (ctl.flare ?? 1);
  if (out > 0) glint(p, fx, fy, 3.5 * out, WHITE, 0.55 * out), p.glow(fx, fy, 12, C[5], 0.4 * out);
  embers(p, C, t, o, fx, fy, ctl.embers ?? Infinity);
}

// a pure function of time: nothing to step (the game's runtime passes a fourth argument that is not a ctl); the clock is
// taken on whole frames of the loop, so a phase of exactly one turn never lands on a different pixel than zero
const N = Math.round(meta.duration * meta.fps), clock = (t) => (Math.round(t * meta.fps) % N) / meta.fps;
export function create() {
  return { update() {}, drawBack: (p, t, o) => drawBack(p, clock(t), o), draw: (p, t, o) => draw(p, clock(t), o) };
}
