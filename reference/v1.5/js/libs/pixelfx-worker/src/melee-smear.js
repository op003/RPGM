// Melee smear: the blade light a normal attack leaves when its weapon jumps from one held pose to the next. The attack is drawn in a few
// still frames, like the character's own animation, so the light is what pixel animation draws on the frame between: the band the
// blade swept through, from where it was to where it is now. It is given the two blades (hilt, direction, reach) in the effect's own
// pixels, origin at the character's feet, so any pose the game is given makes its own band, foreshortened blades included.
// It is drawn the way Force wave draws its flames (Mistilteinn's crescent): a solid body whose rim is the path of the tip, clean and
// bright, opening out along the new blade so it runs off the whole edge, half the reach in from the tip; and behind it, nothing smooth
// and nothing round. Think of the band as rows, one for each distance out from the hilt. Each row's body ends at its own place, the
// outer rows furthest back so the whole is a crescent, and from there that row is drawn on back along the sweep as sharp licks, how far
// each from two scales of noise down the rows, and torn into separate streaks by noise drawn out along the sweep, so the tail and the
// inner edge break into speed lines rather than taper to a hair. The licks are a shade darker than the body, which keeps a pale lip
// along its trailing edge so the crescent reads through them, and streaks of lighter and darker run along it. Nothing in it is half
// there (no dithered fade): as it goes the licks shorten and it burns away from the back along the same streaks.
// It shows whole on the first frame, holds, then its tail runs after the blade while it thins and cools.
// The colors are a ramp the game takes from the weapon's own picture (`palette`, dark to bright).
import { clamp, fit, lerp, rand, smooth, TAU } from "../vendor/src/core/index.js";
import { KX, MX, MY, NB, NW, noiseOf } from "./force-wave.js";

export const FRAMES = 9;
export const meta = {
  name: "Melee smear",
  desc: "The crescent a held blade sweeps between two still poses: bright along the tip's path, opening out along the new blade, breaking up behind into sharp licks like speed lines.",
  size: [260, 240],
  origin: [130, 160],
  duration: FRAMES / 60,
  loop: false,
  fps: 60,
  // smear: [hilt x, hilt y, angle (0 up, clockwise, degrees), reach] of the blade it left, then of the blade it reached
  options: { seed: 1, smear: [0, -18, 0, 60, 0, -18, 90, 60], palette: ["#14161c", "#262a34", "#3e4452", "#5e6676", "#8a92a2", "#b8c0cc", "#e2e8ee", "#ffffff"] },
};

const STEPS = 64; // samples of the sweep used to find where a pixel sits in it
const HOLD = 1.5, TRAIL = 6.5; // frames it holds whole, then frames its tail takes to run after the blade
// where each row's body ends, as a share of what is left of it: the rim's, and how much further on the inner edge's
const BACK = [0.42, 0.4];
// how far each row's licks reach behind its body, as a share of what is left of it, shortest to longest
const REACH = [0.08, 0.7];

// The blade at s (0 where it was, 1 where it is): hilt, unit direction and reach. The hilt and the reach slide, the angle turns by the
// stored values, so a sweep the long way round stays the long way round.
function bladesOf(S) {
  const list = [];
  for (let i = 0; i <= STEPS; i++) {
    const s = i / STEPS, a = (lerp(S[2], S[6], s) * Math.PI) / 180;
    list.push({ s, x: lerp(S[0], S[4], s), y: lerp(S[1], S[5], s), dx: Math.sin(a), dy: -Math.cos(a), r: lerp(S[3], S[7], s) });
  }
  return list;
}

// Where pixel (x, y) sits in the sweep: s along it, r out from the hilt and R the reach there, or null. A pixel crossed by the blade more
// than once (a sweep past half a turn near the hilt) takes the newest crossing, so the bright edge stays on top.
function place(B, x, y) {
  let prev = null, hit = null;
  for (const b of B) {
    const vx = x - b.x, vy = y - b.y, side = b.dx * vy - b.dy * vx, r = b.dx * vx + b.dy * vy;
    if (prev && r > 0 && prev.r > 0 && (side === 0 || Math.sign(side) !== Math.sign(prev.side))) {
      const k = prev.side / (prev.side - side);
      hit = { s: lerp(prev.b.s, b.s, k), r: lerp(prev.r, r, k), R: lerp(prev.b.r, b.r, k) };
    }
    prev = { b, side, r };
  }
  return hit;
}

// A point on the blade at s, `inset` pixels in from its tip.
function tipAt(B, s, inset = 0) {
  const f = clamp(s) * STEPS, i = Math.min(STEPS - 1, Math.floor(f)), k = f - i, a = B[i], b = B[i + 1];
  const r = lerp(a.r, b.r, k) - inset;
  return [lerp(a.x, b.x, k) + lerp(a.dx, b.dx, k) * r, lerp(a.y, b.y, k) + lerp(a.dy, b.dy, k) * r];
}

// What the sweep covers: its box in local pixels (with room for the glow), the tip's path length, the band's width along its body and
// its width against the new blade.
function sweepOf(S) {
  const blades = bladesOf(S);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, arc = 0, last = null;
  for (const b of blades) {
    const tx = b.x + b.dx * b.r, ty = b.y + b.dy * b.r;
    if (last) arc += Math.hypot(tx - last[0], ty - last[1]);
    last = [tx, ty];
    for (const [x, y] of [[b.x, b.y], [tx, ty]]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  }
  // Sword slash is 12 wide on a radius of 42, and this is half as thick again; a short sweep gets a slimmer body, so it stays a crescent
  // and not a blob. Against the blade it reaches half the reach in from the tip, most of the blade without running onto the hand.
  const reach = Math.max(1, (S[3] + S[7]) / 2), W = Math.min(0.435 * reach, 0.3 * arc), Wh = Math.max(W, 0.5 * reach), pad = Math.ceil(9 + Wh);
  return { blades, arc: Math.max(1, arc), reach, W, Wh, box: { x0: Math.floor(x0) - pad, y0: Math.floor(y0) - pad, x1: Math.ceil(x1) + pad, y1: Math.ceil(y1) + pad } };
}

/** The canvas a sweep needs: its own box, so a long weapon is never cut off and a short swing records no empty pixels. */
export function canvasFor(o) {
  const { box } = sweepOf(o.smear || meta.options.smear);
  return { width: box.x1 - box.x0 + 1, height: box.y1 - box.y0 + 1, origin: [-box.x0, -box.y0] };
}

export function create(o) {
  const { blades, arc, reach, W, Wh, box } = sweepOf(o.smear);
  // where each pixel sits in the sweep never changes, so it is found once
  const w = box.x1 - box.x0 + 1, h = box.y1 - box.y0 + 1, S = new Float32Array(w * h).fill(-1), RP = new Float32Array(w * h), RR = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const at = place(blades, box.x0 + x + 0.5, box.y0 + y + 0.5);
    if (at) { const i = y * w + x; S[i] = at.s; RP[i] = at.r; RR[i] = at.R; }
  }
  // seven steps, as Sword slash has: the weapon's darkest step is its outline, too dark for light
  const R = fit(o.palette, 8).slice(1), n = R.length;
  const T = noiseOf(), seed = o.seed | 0, row0 = (seed * 37) & MY, col0 = (seed * 53) & MX, glowStep = Math.max(0.05, Math.min(1, (0.3 * reach) / arc));
  // the teeth its back edge breaks into, across the band from the rim in (in shares of its width, so they shrink with it): each one
  // spike drawn back along the sweep, its own length and sharpness, with a gap down to the body between it and the next
  const teeth = [];
  for (let y = 0, j = 0; y < Wh / Math.max(1, W) + 0.1; j++) {
    const wd = (lerp(3.5, 8.5, rand(seed, j, 1)) * clamp(W / 22, 0.6, 1.5)) / Math.max(1, W);
    // now and then a short one, so the long ones stand apart; some run a fine needle on past their point
    const L = Math.pow(rand(seed, j, 2), 0.6) * (rand(seed, j, 5) < 0.3 ? 0.3 : 1);
    teeth.push({ y0: y, y1: y + wd, L, p: lerp(0.7, 1.4, rand(seed, j, 3)), ph: rand(seed, j, 4) * TAU, needle: rand(seed, j, 6) < 0.45 ? Math.min(1, L + 0.35) : 0 });
    y += wd;
  }
  // each row's back edge and reach, worked out once a frame, two rows a pixel
  const NY = Math.ceil(Wh * 2) + 4, back = new Float32Array(NY), lick = new Float32Array(NY);
  return {
    update() {},
    draw(p, t) {
      const F = Math.round(t * 60);
      if (W < 0.35) return; // a blade that barely moved sweeps nothing
      const tail = smooth(HOLD, HOLD + TRAIL, F), age = clamp(F / (HOLD + TRAIL)), ts = tail, span = 1 - ts, len = span * arc;
      const Wa = W * (1 - tail * 0.55), Wha = Wh * (1 - tail * 0.55), gone = smooth(0.45, 1, age);
      if (tail >= 1) return;
      // the back edge a little ragged down the rows; the teeth flicker in length as the frames go
      const sC = (col0 * 2 + F * 7) & MX;
      for (let r = 0, j = 0; r < NY; r++) {
        const Y = r / 2, qd = Y / Wa, fine = T[((((Y * 3.6 + 41 + row0) | 0) & MY) << NB) | ((NW * 8 - sC) & MX)];
        back[r] = BACK[0] + BACK[1] * Math.pow(clamp(qd), 1.3) + 0.04 * fine;
        while (j < teeth.length - 1 && qd >= teeth[j].y1) j++;
        const th = teeth[j], mid = (th.y0 + th.y1) / 2, tri = 1 - Math.abs((2 * (qd - th.y0)) / (th.y1 - th.y0) - 1);
        let L = lerp(REACH[0], REACH[1], th.L) * Math.pow(clamp(tri), th.p);
        if (th.needle && Math.abs(qd - mid) * Wa < 0.5) L = Math.max(L, lerp(REACH[0], REACH[1], th.needle));
        lick[r] = L * (1 - 0.45 * clamp(qd)) * (0.88 + 0.12 * Math.sin(F * 1.1 + th.ph)) * (1 - 0.6 * gone);
      }
      p.shade(box.x0, box.y0, box.x1, box.y1, (px, py, out) => {
        const ix = Math.floor(px) - box.x0, iy = Math.floor(py) - box.y0, i = iy * w + ix, s = S[i];
        if (!(s >= 0)) return;
        const v = (s - ts) / span;
        if (v > 1 || v < 0) return;
        const Rp = RR[i], r = RP[i], Y = Rp - r; // pixels in from the tip's path
        if (Y < 0) return;
        // the band, opening out along the new blade
        const wv = v > 0.45 ? Wa + (Wha - Wa) * Math.pow(smooth(0.45, 1, v), 1.5) : Wa;
        if (Y > wv) return;
        const k = Math.max(0.3, r / Rp), ri = Math.min(NY - 1, (Y * 2) | 0), b = back[ri];
        // noise drawn out along the sweep, fixed to it and pouring back towards where the blade was
        const at = s * arc * k, row = ((Y * 3 + row0) | 0) & MY;
        const nA = T[(row << NB) | (((at * KX * 1.3 + F * 4 + col0) | 0) & MX)];
        const nB = T[(((((Y * 6 + 77 + row0) | 0) & MY) << NB)) | (((at * KX * 2.6 + F * 7 + col0) | 0) & MX)];
        const nz = nA * 0.68 + nB * 0.32, q = Y / Math.max(1, wv);
        // brightest at the rim, stepping down inwards, with age and towards the end
        const base = q * (n - 1) * 0.66 + age * 2.2 - clamp(v) * 0.6 + 0.5;
        let ci;
        if (v >= b) {
          // it burns away from the back, along its streaks
          const m = 1 - (v - b) / Math.max(0.05, 1 - b);
          if (gone > 0 && m * 0.7 + 0.25 * q + 0.3 * nz > 1.12 - gone * 1.6) return;
          ci = Math.round(base);
          // streaks of lighter and darker running along it
          if (nz > 0.36) ci--;
          else if (nz < -0.42) ci++;
          // a pale lip along its trailing edge, so the crescent reads through its licks
          if ((v - b) * len * k < 1.6 && gone < 0.4 && nA > -0.45) ci = Math.min(ci, 2);
          if (Y < 1.2 && age < 0.5) ci = 0;
          else if (Y < 2.2) ci = Math.min(ci, 1 + Math.round(age * 2));
        } else {
          // behind it: the row drawn on back as part of its tooth, a shade darker than the body and darker again towards the point,
          // torn by the noise only near its point
          const past = (b - v) * len * k, u = past / Math.max(0.5, lick[ri] * len * k);
          if (u > 1.2) return;
          const hh = 0.4 * (1 - u) + 0.25 * nz * u - gone * 0.5;
          const step = hh > 0.22 ? 1 : hh > 0.08 ? 2 : hh > 0 ? 3 : -1;
          if (step < 0) return;
          ci = Math.round(base) + step - (Y < 1.5 ? 1 : 0);
        }
        out.c = R[n - 1 - clamp(ci, 0, n - 2)];
      });
      // weak light along the rim
      for (let kk = 0; kk <= 1; kk += glowStep) {
        const [x, y] = tipAt(blades, ts + span * (BACK[0] + (1 - BACK[0]) * kk), Wa * 0.4);
        p.glow(x, y, 5 + Wa, R[n - 3], 0.22 * (1 - age) * kk);
      }
    },
  };
}
