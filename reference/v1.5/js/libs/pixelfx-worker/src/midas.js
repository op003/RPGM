// A Midas touch for a top-down game, built on the freeze's frame (src/freeze.js): the character is whatever o.actor
// holds (in the game, an MZ character's current frame) and turns to polished gold from the chest out. It comes in
// parts the game strings together (o.part): "in" floods the character with gold, molten white at the front and
// setting into its polished tones (set by FORMED, 15 frames at 30 fps); "hold" is the statue as a pure function of
// its phase (a shine sweeping across it, glints, glitter rising, a breathing aura), so a HOLD-second recording loops
// for as long as the game keeps the character gold. Then one of two endings, both from the hold's phase 0: "out"
// (the spell wears off: the gold leaf peels away from the top down and flutters to the ground) or "break" (the statue
// is smashed: cracks race out from the chest and it bursts into its own pieces, which then lie round the feet in
// "rest"; the game hides the character itself from the break on, so nothing of it is left standing).
// The break follows upstream's Shatter death (src/fx/spawn/shatter-death.js at a841596): cracks walking out from the
// chest, then each piece flying as one, carrying its own pixels, drawn back from its own little map so it turns
// without holes, bouncing, skidding and crumbling away pixel by pixel. Here the pieces land round the feet on a
// ground seen from above, flash as they turn to the light, ring when they land and crumble into glitter.
import { Particles, Lights, P, B, Rng, fit, sparkle, clamp, smooth, seg, ease, rand, noise, luma, TAU, WHITE } from "../vendor/src/core/index.js";
import { endBy } from "../vendor/src/fx/ice/_lib.js";
import { floorFor, GroundBits } from "./freeze.js";

// in
const SPREAD = [0.03, 0.4]; // the gold floods out from the chest
const SET = 0.1; // a pixel goes from molten to its polished tone
const FORMED = SPREAD[1] + SET;
const IN = 1;
// hold: shines that sweep across the statue (the first as soon as it has formed), glints, glitter rising
const HOLD = 2, SWEEP = 0.32, SWEEPS = [[HOLD - (IN - FORMED), 1], [0.6, 0.55]];
const GLINTS = 7, GLINT_LIFE = 0.4, MOTES = 9, MOTE_LIFE = 1.1;
// the endings, from hold phase 0
const END_AT = IN + HOLD;
const PEEL = [END_AT + 0.02, END_AT + 0.45], OUT_END = END_AT + 1.1;
// no build-up the player waits through: the cracks are drawn in on two frames, the statue bursts on the third; what
// it broke into lies round the feet until 3 s after the burst (90 game frames, played at twice its pace), crumbling
// away in the last CRUMBLE seconds. "break" is the burst and the fall, up to REST (35 frames at 30 fps, by when
// everything has come to rest); "rest" is the gold lying there, where little moves but glints, so the game can
// record it at a much lower frame rate. It carries on from exactly where "break" stops: it runs the break's
// simulation up to REST itself before its first frame.
const CRACK = END_AT, BURST = END_AT + 2 / 30, REST = END_AT + 35 / 30, BREAK_END = BURST + 3, CRUMBLE = 0.45;
/** Where each part starts on the effect's clock, and how long it lasts or loops. */
export const PARTS = {
  in: { start: 0, seconds: IN }, hold: { start: IN, loop: HOLD }, out: { start: END_AT, seconds: OUT_END - END_AT },
  break: { start: END_AT, seconds: REST - END_AT }, rest: { start: REST, seconds: BREAK_END - REST },
};

export const meta = {
  name: "Midas",
  desc: "Gold floods the character from the chest out and sets into a polished statue that shines and glints while it holds; then the gold leaf peels away, or the statue cracks and bursts into its own tumbling gold pieces.",
  tags: ["gold", "midas", "transmute", "status"],
  size: [176, 128],
  origin: [88, 108],
  duration: IN,
  loop: false,
  fps: 30,
  bg: "ground",
  actor: 2,
  options: { palette: ["#1e1206", "#4a2c08", "#86520c", "#c48412", "#f0b424", "#ffe066", "#fff6c4", "#ffffff"], seed: 7, part: "in" },
};

const unit = (v) => {
  const l = Math.hypot(...v);
  return v.map((c) => c / l);
};
// lit from the upper left and a little in front; the half vector for highlights, the viewer straight above
const LIGHT = unit([-0.5, -0.75, 0.8]), HALF = unit([LIGHT[0], LIGHT[1], LIGHT[2] + 1]);

/**
 * The statue: each pixel of actor A as a step (0..7) of an 8-step gold ramp. Polished metal reads through broad,
 * smooth light and dark and a few crisp highlights; the sprite's own pixel texture would only make it look rough,
 * like stone. So its light and dark are smoothed and only its real strokes (outlines, eyes) are cut in as lines.
 * The silhouette is domed a few pixels in from its edge, lit from the upper left, and reflects the sky in broad
 * diagonal bands that bend with the surface; where the dome squares up to the light it goes pale to white.
 * Returns tone (-1 off the character), lit (0..1, how squarely each pixel faces the light) and spots (the brightest
 * pixels, where glints wink).
 */
export function statueFor(A) {
  const W = A.w, H = A.h, N = W * H, on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && A.mask.data[y * W + x] > 0;
  // distance in from the edge; the feet stand on the floor, so the bottom row is not an edge
  const d = new Int16Array(N), queue = [], l = new Float32Array(N);
  let lo = 1, hi = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!on(x, y)) continue;
      const i = y * W + x;
      l[i] = luma(A.pixels[i]);
      (lo = Math.min(lo, l[i])), (hi = Math.max(hi, l[i]));
      if (!on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || (y < H - 1 && !on(x, y + 1))) (d[i] = 1), queue.push(i);
    }
  for (let h = 0; h < queue.length; h++) {
    const i = queue[h], x = i % W, y = (i / W) | 0;
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      const j = ny * W + nx;
      if (on(nx, ny) && !d[j]) (d[j] = d[i] + 1), queue.push(j);
    }
  }
  // the sprite's light and dark, smoothed over its neighbours and stretched round the middle tone (a sprite of one
  // flat color stays in the middle); a pixel well darker than its neighbours is a stroke
  const span = Math.max(0.35, hi - lo), mean = (lo + hi) / 2;
  const shade = new Float32Array(N), stroke = new Uint8Array(N);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!d[i]) continue;
      const around = (r) => {
        let sum = 0, n = 0;
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (on(x + dx, y + dy)) (sum += l[(y + dy) * W + x + dx]), n++;
        return sum / n;
      };
      shade[i] = clamp(0.5 + (around(1) - mean) / span);
      stroke[i] = l[i] < around(2) - 0.07 && l[i] < lo + span * 0.5 ? 1 : 0;
    }
  // height: a dome R px deep round the edge, with the smoothed light and dark as a gentle relief
  const R = Math.max(2, Math.round(Math.min(W, H) * 0.14)), dome = new Float32Array(N), relief = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    if (!d[i]) continue;
    const s = (Math.min(d[i], R) - 0.5) / R;
    dome[i] = R * Math.sqrt(1 - (1 - s) * (1 - s));
    relief[i] = dome[i] + 1.6 * shade[i];
  }
  const normal = (h, x, y) => {
    const at = (x, y) => (on(x, y) ? h[y * W + x] : 0), i = y * W + x, below = y === H - 1 ? h[i] : at(x, y + 1);
    return unit([(at(x - 1, y) - at(x + 1, y)) / 2, (at(x, y - 1) - below) / 2, 1]);
  };
  const bell = (q, c, w) => Math.exp(-((q - c) / w) * ((q - c) / w));
  const tone = new Int8Array(N).fill(-1), lit = new Float32Array(N), spots = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!d[i]) continue;
      const n = normal(relief, x, y), m = normal(dome, x, y), face = n[0] * LIGHT[0] + n[1] * LIGHT[1];
      // the sky in the metal: a broad bright band, a dark one after it, a faint second sheen, bent by the dome
      const q = (x + 0.55 * y) / (W + 0.55 * H) + 0.12 * m[0] + 0.08 * m[1];
      const env = 0.38 * bell(q, 0.34, 0.1) - 0.38 * bell(q, 0.58, 0.07) + 0.14 * bell(q, 0.8, 0.05);
      const v = 0.55 + 0.35 * (shade[i] - 0.5) + 1.4 * face + env;
      let k = clamp(Math.round(1.4 + 4.2 * v), 2, 5);
      const spec = Math.pow(Math.max(0, m[0] * HALF[0] + m[1] * HALF[1] + m[2] * HALF[2]), 28);
      if (spec > 0.45) k = Math.max(k, spec > 0.8 ? 7 : 6);
      else if (stroke[i]) k = Math.max(1, Math.min(k - 2, 3));
      // the edge: dark where the surface turns away, a bright lip where it faces the light
      if (d[i] === 1) {
        const side = m[0] * LIGHT[0] + m[1] * LIGHT[1];
        if (side < -0.1) k = Math.min(k, stroke[i] ? 1 : 2);
        else if (side > 0.15) k = Math.max(k, 5);
      }
      tone[i] = k;
      lit[i] = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
      if (k >= 6) spots.push(i);
    }
  if (!spots.length) for (let i = 0; i < N; i++) if (tone[i] >= 4) spots.push(i);
  return { tone, lit, spots };
}

export function create(o) {
  const part = PARTS[o.part] ? o.part : "in", smash = part === "break" || part === "rest";
  // the rest's clock starts where the break's does (it catches up before its first frame); the break hands
  // what is flying on to the rest, so nothing has to end with it
  const start = part === "rest" ? PARTS.break.start : PARTS[part].start, last = part === "break" || part === "hold" ? Infinity : PARTS[part].start + PARTS[part].seconds;
  const C = fit(o.palette, 8), R = new Rng(o.seed), A = o.actor, FLOOR = floorFor(A);
  const W = A.w, H = A.h, N = W * H, on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && A.mask.data[y * W + x] > 0;
  const k = clamp(Math.sqrt((W * H) / (24 * 38)), 0.6, 3), cx = A.x + W / 2, mid = A.y + H * 0.5;
  const { tone, lit, spots } = statueFor(A);
  // debris comes to rest across the near half of the ground round the feet, as with the freeze
  const floor = (x) => Math.round(FLOOR.ry * 0.5 * (1 + noise(x * 0.15, 77)));
  const ps = new Particles({ rng: R, ground: floor, sparks: [C[7], C[6], C[5], C[3]], haze: C[5] });
  const bits = new GroundBits(), lights = new Lights();

  // ---- the gold's spread: a randomized flood out from the chest (where the touch lands), quicker round the
  // outline, so it races out along the limbs in ragged fingers
  const [tx, ty] = [clamp(Math.round(A.chest[0] - A.x), 0, W - 1), clamp(Math.round(A.chest[1] - A.y), 0, H - 1)];
  let seed = -1;
  for (let i = 0, best = Infinity; i < N; i++) {
    const dd = on(i % W, (i / W) | 0) ? Math.hypot((i % W) - tx, ((i / W) | 0) - ty) : Infinity;
    if (dd < best) (best = dd), (seed = i);
  }
  const dist = new Float32Array(N).fill(Infinity), done = new Uint8Array(N), open = [seed];
  dist[seed] = 0;
  while (open.length) {
    let bi = 0;
    for (let j = 1; j < open.length; j++) if (dist[open[j]] < dist[open[bi]]) bi = j;
    const i = open[bi];
    open[bi] = open[open.length - 1];
    open.pop();
    if (done[i]) continue;
    done[i] = 1;
    const x = i % W, y = (i / W) | 0;
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y - 1], [x, y + 1]]) {
      if (!on(nx, ny)) continue;
      const j = ny * W + nx, edge = !on(nx - 1, ny) || !on(nx + 1, ny) || !on(nx, ny - 1);
      const w = (edge ? 0.6 : 1) + R.range(0, 1.4);
      if (dist[i] + w < dist[j]) (dist[j] = dist[i] + w), open.push(j);
    }
  }
  let maxD = 0;
  for (let i = 0; i < N; i++) if (dist[i] < Infinity) maxD = Math.max(maxD, dist[i]);
  const reach = new Float32Array(N), order = [];
  for (let i = 0; i < N; i++)
    if (tone[i] >= 0 && dist[i] < Infinity) {
      reach[i] = SPREAD[0] + (SPREAD[1] - SPREAD[0]) * Math.pow(dist[i] / (maxD || 1), 0.9);
      order.push(i);
    }
  order.sort((a, b) => reach[a] - reach[b]);
  // and when it peels off again: from the top down along a ragged line
  const peel = new Float32Array(N), byPeel = order.slice();
  for (const i of order) {
    const x = i % W, y = (i / W) | 0;
    peel[i] = PEEL[0] + (PEEL[1] - PEEL[0]) * clamp((y + 5 * (noise(x * 0.3, 13) - 0.5) + rand(i, 17) * 1.5) / (H + 2));
  }
  byPeel.sort((a, b) => peel[a] - peel[b]);

  // ---- the hold's looks, as functions of its phase: shines across the statue, glints on its bright spots,
  // glitter rising off it
  const S0 = Math.min(...order.map((i) => (i % W) + 0.5 * ((i / W) | 0))) - 4, S1 = Math.max(...order.map((i) => (i % W) + 0.5 * ((i / W) | 0))) + 4;
  const glints = Array.from({ length: GLINTS }, (_, j) => ({
    at: 0.1 + ((j + rand(j, 41) * 0.7) * (HOLD - GLINT_LIFE - 0.1)) / GLINTS, i: spots[Math.floor(rand(j, 43) * spots.length)],
    arm: 1.5 + rand(j, 47) * 1.6, c: rand(j, 49) < 0.5 ? WHITE : C[6],
  }));
  const motes = Array.from({ length: MOTES }, (_, j) => {
    const i = order[Math.floor(rand(j, 51) * order.length)];
    return { at: (j + rand(j, 53) * 0.8) * (HOLD / MOTES), x: A.x + (i % W) + 0.5, y: A.y + ((i / W) | 0), rise: (10 + rand(j, 55) * 8) * k, sway: rand(j, 57) * TAU };
  });
  const cycle = (ph, at) => (((ph - at) % HOLD) + HOLD) % HOLD;
  const top = order.reduce((b, i) => (((i / W) | 0) < ((b / W) | 0) ? i : b), order[0]);

  // ---- smashed: cracks walking out from the chest (where the touch landed), forking now and then, stopping at the
  // statue's edge; and the pieces it breaks into, the statue cut round seeds spread over it (each pixel to its
  // nearest), as many as its size wants
  const IX = seed % W, IY = (seed / W) | 0, cracks = [], cell = new Int16Array(N).fill(-1), pieces = [], dust = [];
  const LINGER = BREAK_END - 0.05 - BURST; // how long the pieces and splinters last from the burst
  let seeds = [];
  if (smash) {
    const walk = (x, y, a, len) => {
      const pts = [[x, y]];
      for (let s = 0; s < len; s++) {
        a += R.range(-0.5, 0.5);
        x += Math.cos(a) * R.range(1.4, 2.4);
        y += Math.sin(a) * R.range(1.4, 2.4);
        if (!on(Math.floor(x), Math.floor(y))) break;
        pts.push([x, y]);
        if (pts.length > 3 && cracks.length < 18 && R.chance(0.15)) walk(x, y, a + R.sign() * R.range(0.6, 1.1), len / 2);
      }
      cracks.push(pts);
    };
    for (let i = 0; i < 7; i++) walk(IX + 0.5, IY + 0.5, (i / 7) * TAU + R.range(-0.3, 0.3), 20 * k);
    const K = clamp(Math.round(order.length / 60), 4, 15), gap = Math.sqrt(order.length / K) * 0.7;
    for (let i = 0; i < 800 && seeds.length < K; i++) {
      const j = order[Math.floor(rand(i, 81) * order.length)], x = (j % W) + 0.5, y = ((j / W) | 0) + 0.5;
      if (seeds.every(([sx, sy]) => Math.hypot(sx - x, sy - y) >= gap)) seeds.push([x, y]);
    }
    for (const i of order) {
      const x = (i % W) + 0.5, y = ((i / W) | 0) + 0.5;
      let best = Infinity;
      seeds.forEach(([sx, sy], j) => {
        const dd = Math.hypot(x - sx, (y - sy) * 0.85);
        if (dd < best) (best = dd), (cell[i] = j);
      });
    }
  }
  // the burst: every piece flies as one, carrying its own pixels in a little map round its middle (tone + 1, 0 for
  // none), bevelled: lit along its upper left edges, in shadow along its lower right
  function shatter() {
    const cells = seeds.map(() => []);
    for (const i of order) cells[cell[i]].push(i);
    cells.forEach((px, j) => {
      if (!px.length) return;
      let mx = 0, my = 0, r = 1;
      for (const i of px) (mx += (i % W) + 0.5), (my += ((i / W) | 0) + 0.5);
      (mx /= px.length), (my /= px.length);
      for (const i of px) r = Math.max(r, Math.hypot((i % W) + 0.5 - mx, ((i / W) | 0) + 0.5 - my));
      const S = Math.ceil(r) + 1, size = 2 * S + 1, map = new Int8Array(size * size);
      const other = (x, y) => !on(x, y) || cell[y * W + x] !== j;
      for (const i of px) {
        const x = i % W, y = (i / W) | 0;
        let tn = tone[i];
        if (other(x + 1, y) || other(x, y + 1)) tn = Math.max(1, tn - 2);
        else if (other(x - 1, y) || other(x, y - 1)) tn = Math.min(6, tn + 1);
        map[(Math.round(y + 0.5 - my) + S) * size + Math.round(x + 0.5 - mx) + S] = tn + 1;
      }
      // up, and out across the ground in a ring round the feet: away from the chest sideways, toward or away from
      // the viewer at random, that part foreshortened
      const dx = mx - IX - 0.5, dy = my - IY - 0.5, d = Math.hypot(dx, dy) || 1, sp = R.range(40, 95), fl = R.range(-1, 1), life = LINGER - R.range(0, 0.12);
      const across = Math.atan2(R.range(-1, 1), (dx / d) * 1.5 + R.range(-0.5, 0.5));
      pieces.push({
        id: j + 1, x: A.x + mx, fl, h: A.y + my - fl, vx: Math.cos(across) * sp, vh: (dy / d) * sp * 0.5 - R.range(110, 210), vz: Math.sin(across) * sp * 0.5,
        a: 0, va: R.range(-9, 9), ph: R.range(0, TAU), r, S, size, map, life, max: life, rest: false, n: px.length,
      });
    });
    const X = A.x + IX, Y = A.y + IY;
    for (let i = 0; i < 20; i++) {
      const a = -Math.PI / 2 + R.range(-1.45, 1.45), sp = R.range(60, 170);
      bits.add({ kind: B.SHARD, x: X + R.range(-4, 4), y: Y + R.range(-6, 6), vz: R.range(-0.6, 1) * sp * 0.4, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 0.85, drag: 0.6, bounce: 0.3, life: LINGER - R.range(0, 0.12), a: R.range(0, TAU), va: R.range(-20, 20), s: R.range(1.2, 2.6), c: R.pick([C[7], C[6], C[5]]) });
    }
    for (let i = 0; i < 7; i++) {
      const a = R.range(-Math.PI, 0), sp = R.range(60, 160);
      ps.spawn(P.SPARK, X, Y, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.3, 0.6), C[6], 1);
    }
    for (let i = 0; i < 8; i++) ps.spawn(P.STAR, cx + R.range(-0.7, 0.7) * W, A.y + R.range(0, 1) * H, R.range(-40, 40), -R.range(10, 60), R.range(0.4, 1), R.pick([WHITE, C[6]]), R.range(1, 2.4));
    lights.add(X, Y, 36 * k, WHITE, 0.5, 0.12);
    lights.add(X, Y, 64 * k, C[5], 0.4, 0.45);
  }

  // the clock counts whole steps, so a hold period comes back to exactly the same phase
  let n = 0, t = start, touched = part !== "in", formed = part !== "in", burst = false, peeled = 0;
  const phase = () => (t >= FORMED ? (((t - IN) % HOLD) + HOLD) % HOLD : -1);
  // how much of the statue's glow is left: it builds as the gold spreads and goes as the gold goes
  const glowOf = () => smooth(SPREAD[0], FORMED, t) * (1 - smooth(PEEL[0], PEEL[1] + 0.15, part === "out" ? t : 0)) * (smash ? 1 - smooth(BURST, BURST + 0.3, t) : 1);

  const drawStatue = (p) => {
    if (smash && t >= BURST) return;
    const ph = smash ? -1 : phase();
    // the shines: a pale band crossing the statue, brightest where the metal faces the light
    const bands = [];
    if (ph >= 0) for (const [at, kk] of SWEEPS) {
      const u = cycle(ph, at) / SWEEP;
      if (u < 1) bands.push([S0 + (S1 - S0) * ease.inOutQuad(u), kk]);
    }
    for (const i of order) {
      const x = i % W, y = (i / W) | 0, X = A.x + x, Y = A.y + y;
      if (part === "in") {
        const age = t - reach[i];
        if (age < 0) break;
        if (age < SET) {
          // molten at the front, cooling into its tone
          p.px(X, Y, age < 0.02 ? WHITE : age < 0.05 ? C[6] : C[Math.round(6 + (tone[i] - 6) * seg(age, 0.05, SET))]);
          if (age < 0.04) p.light(X, Y, C[5], 0.35);
          continue;
        }
      } else if (part === "out") {
        const left = peel[i] - t;
        if (left <= 0) continue;
        if (left < 0.05) {
          // a lifting edge of leaf catches the light
          p.px(X, Y, left < 0.02 ? WHITE : C[6]);
          continue;
        }
      }
      let c = tone[i];
      for (const [s, kk] of bands) {
        const dd = Math.abs(x + 0.5 * y - s), g = kk * (0.45 + 0.55 * lit[i]);
        if (dd < 1.6 && g > 0.5) (c = Math.max(c, g > 0.8 ? 7 : 6)), p.light(X, Y, C[5], 0.3 * g);
        else if (dd < 3.4) c = Math.max(c, Math.min(6, c + Math.round(2.4 * g)));
        else if (dd < 5.5) c = Math.max(c, Math.min(6, c + Math.round(1.2 * g)));
      }
      p.px(X, Y, C[c]);
      if (c >= 6) p.light(X, Y, C[5], 0.2); // highlights shine
    }
    // the cracks race out from the chest, white at their heads, a dark lip under them
    if (smash) {
      const u = clamp((t - CRACK) / (BURST - CRACK) + 0.4);
      for (const pts of cracks)
        for (let i = 1, n = Math.ceil(pts.length * u); i < n; i++) {
          const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], fresh = i > n - 3;
          if (!fresh) p.line(A.x + x0, A.y + y0 + 1, A.x + x1, A.y + y1 + 1, C[1]);
          p.line(A.x + x0, A.y + y0, A.x + x1, A.y + y1, fresh ? WHITE : C[6]);
          p.light(A.x + x1, A.y + y1, C[5], 0.4);
        }
      p.glow(A.x + IX, A.y + IY, 14 * k * u, C[6], 0.6 * u);
    }
  };

  const drawHold = (p) => {
    const ph = phase(), g = glowOf();
    if (g <= 0) return;
    // the gold's radiance: round the statue and pooled on the ground at its feet, breathing with the period
    const breathe = 0.85 + 0.15 * Math.sin(((ph < 0 ? 0 : ph) * TAU) / HOLD);
    p.glow(cx, mid, Math.max(W, H) * 0.8, C[4], 0.18 * g * breathe);
    p.glow(FLOOR.cx, 0, FLOOR.rx * 1.4, C[4], 0.24 * g * breathe);
    if (ph < 0 || smash) return;
    // the hold's own sparkle fades in once the statue has formed, so the in part arrives at hold phase 0 exactly
    const f = (part === "in" ? smooth(FORMED, FORMED + 0.25, t) : 1) * g;
    for (const q of glints) {
      const age = cycle(ph, q.at);
      if (age >= GLINT_LIFE || (part === "out" && t >= peel[q.i])) continue;
      const e = Math.sin((Math.PI * age) / GLINT_LIFE) * f;
      sparkle(p, A.x + (q.i % W), A.y + ((q.i / W) | 0), q.arm * e * k, q.c, C[4], 0.5 * e);
    }
    for (const m of motes) {
      const age = cycle(ph, m.at);
      if (age >= MOTE_LIFE) continue;
      const u = age / MOTE_LIFE, a = Math.sin(Math.PI * u) * f, x = m.x + Math.sin(m.sway + u * 5) * 1.5, y = m.y - m.rise * ease.outQuad(u);
      const tw = Math.sin(age * 23 + m.sway) > 0.3;
      p.dot(x, y, tw ? WHITE : C[6], a);
      p.light(x, y, C[5], 0.45 * a);
    }
  };

  // what lies behind the feet hides behind the character, as long as the character is there to hide it
  const hidden = (x, y) => !smash && on(x - A.x, y - A.y);

  const fx = {
    debug() {
      return { debris: bits.list.map((q) => [q.x, q.floor, q.rest ? 1 : 0]), pieces: pieces.map((q) => ({ x: q.x, y: q.fl + q.h, fl: q.fl, rest: q.rest, n: q.n })), statue: statueFor(A), seed: [IX, IY] };
    },
    update(dt) {
      n++;
      t = start + (part === "hold" ? n % Math.round(HOLD / dt) : n) * dt;
      // the touch: a flash of gold light at the chest
      if (!touched) {
        touched = true;
        const X = A.x + (seed % W), Y = A.y + ((seed / W) | 0);
        lights.add(X, Y, 24 * k, C[6], 0.8, 0.18);
        for (let i = 0; i < 6; i++) {
          const a = R.range(0, TAU), sp = R.range(40, 90);
          ps.spawn(P.SPARK, X, Y, Math.cos(a) * sp, Math.sin(a) * sp - 30, R.range(0.2, 0.4), C[6], 1);
        }
      }
      // glints and sparks thrown off the spreading front
      if (part === "in" && t > SPREAD[0] && t < SPREAD[1] + 0.03) {
        let a = 0;
        while (a < order.length && reach[order[a]] < t - 0.06) a++;
        let b = a;
        while (b < order.length && reach[order[b]] <= t) b++;
        if (b > a && R.chance(0.5)) {
          const i = order[R.int(a, b - 1)];
          ps.spawn(P.STAR, A.x + (i % W) + 0.5, A.y + ((i / W) | 0), R.range(-8, 8), -R.range(0, 16), R.range(0.2, 0.4), R.chance(0.5) ? C[6] : WHITE, R.range(0.6, 1.8));
        }
        if (b > a && R.chance(0.14)) {
          const i = order[R.int(a, b - 1)];
          ps.spawn(P.SPARK, A.x + (i % W), A.y + ((i / W) | 0), R.range(-50, 50), -R.range(30, 90), R.range(0.2, 0.35), C[6], 1);
        }
      }
      // formed: a swell of light and a burst of glints round the statue
      if (!formed && t >= FORMED) {
        formed = true;
        lights.add(cx, mid, 52 * k, C[5], 0.6, 0.35);
        for (let i = 0; i < 6; i++) ps.spawn(P.STAR, cx + R.range(-0.6, 0.6) * W, A.y + R.range(0.05, 0.9) * H, R.range(-6, 6), -R.range(0, 8), R.range(0.3, 0.55), R.chance(0.5) ? WHITE : C[6], R.range(1, 2.2));
      }
      // the leaf peeling off: flakes that flutter down and come to rest round the feet, glints as they go
      if (part === "out")
        for (; peeled < byPeel.length && peel[byPeel[peeled]] <= t; peeled++) {
          const i = byPeel[peeled], x = A.x + (i % W), y = A.y + ((i / W) | 0);
          if (R.chance(0.09)) {
            const fl = R.range(-FLOOR.ry * 0.6, FLOOR.ry * 0.9);
            bits.add({ kind: B.SHARD, x, y, floor: fl, vz: R.range(-8, 8), vx: R.range(-35, 35), vy: -R.range(10, 50), g: 0.35, drag: 2.4, bounce: 0.2, life: R.range(0.55, 0.95), a: R.range(0, TAU), va: R.range(-14, 14), s: R.range(1, 1.8), c: C[R.int(4, 6)] });
          }
          if (R.chance(0.04)) ps.spawn(P.STAR, x, y, R.range(-6, 6), -R.range(2, 10), R.range(0.2, 0.4), R.chance(0.5) ? WHITE : C[6], R.range(0.7, 1.5));
        }
      if (smash && !burst && t >= BURST) (burst = true), shatter();
      // the pieces: tumble, bounce on the ground round the feet (ringing), skid to a stop, crumble into glitter
      for (let i = pieces.length - 1; i >= 0; i--) {
        const q = pieces[i];
        if ((q.life -= dt) <= 0) {
          pieces.splice(i, 1);
          continue;
        }
        if (q.life < CRUMBLE && R.chance(0.15)) ps.spawn(P.STAR, q.x + R.range(-q.r, q.r), q.fl + q.h + R.range(-q.r, q.r) * 0.6, 0, -R.range(4, 12), R.range(0.2, 0.4), R.chance(0.5) ? WHITE : C[6], R.range(0.4, 0.9));
        if (q.rest) continue;
        q.vh += 900 * dt;
        q.vx -= q.vx * 0.5 * dt;
        q.vz -= q.vz * 0.5 * dt;
        q.x += q.vx * dt;
        q.h += q.vh * dt;
        q.fl += q.vz * dt;
        q.a += q.va * dt;
        const g = -q.r * 0.55;
        if (q.h > g && q.vh > 0) {
          q.h = g;
          if (q.vh > 90) {
            dust.push({ x: q.x, fl: q.fl, w: 1.5 + q.r * 0.5, t0: t });
            (q.vh *= -0.32), (q.vx *= 0.65), (q.vz *= 0.65), (q.va = q.va * 0.5 + R.range(-4, 4));
            ps.spawn(P.SPARK, q.x, q.fl - 1, R.range(-50, 50), -R.range(40, 100), R.range(0.15, 0.3), C[6], 1);
            if (q.n > 8) ps.spawn(P.STAR, q.x, q.fl + q.h, 0, -6, 0.3, WHITE, 1.2);
          } else if (Math.abs(q.vx) > 12 || Math.abs(q.vz) > 12) (q.vh = 0), (q.vx *= 0.9), (q.vz *= 0.9), (q.va *= 0.85);
          else (q.rest = true), (q.vx = q.vh = q.vz = 0);
        }
      }
      // glints wink on the gold lying round the feet
      if (burst && R.chance(0.05) && pieces.length) {
        const q = R.pick(pieces);
        ps.spawn(P.STAR, q.x, q.fl + q.h - 1, 0, -3, R.range(0.2, 0.4), R.chance(0.5) ? WHITE : C[6], R.range(0.6, 1.6));
      }
      ps.update(dt);
      bits.update(dt);
      lights.update(dt);
      // nothing outlives its part: the hold starts from a clean statue
      if (last < Infinity) endBy(t, last, ps, bits, { list: pieces });
    },
    drawBack(p) {
      // gold dust left where the pieces hit the ground
      const fade = 1 - smooth(BREAK_END - 0.6, BREAK_END - 0.1, t);
      for (const m of dust) {
        const a = clamp((t - m.t0) / 0.08) * fade, y = Math.round(m.fl);
        for (let x = Math.floor(m.x - m.w); x <= m.x + m.w; x++) {
          const hh = rand(x, y, 23);
          if (hh < 0.6) p.dot(x, y, hh < 0.2 ? WHITE : C[5], a);
          if (hh < 0.25) p.dot(x, y + 1, C[4], a * 0.7);
        }
      }
      ps.draw(p, "back");
    },
    draw(p) {
      drawStatue(p);
      drawHold(p);
      // the touch: a star at the chest and a ring of gold light running out from it
      if (part === "in" && t < 0.22) {
        const X = A.x + (seed % W), Y = A.y + ((seed / W) | 0), u = t / 0.22;
        sparkle(p, X, Y, 7 * k * Math.sin(Math.PI * u), C[6], C[4], 0.7);
        p.glowRing(X, Y, 4 + 26 * k * ease.outQuad(u), 3, C[5], 0.5 * (1 - u));
      }
      // formed: a star at the crown
      const g = t - FORMED;
      if (part === "in" && g > 0 && g < 0.3) sparkle(p, A.x + (top % W), A.y + ((top / W) | 0), 8 * k * ease.outBack(Math.min(1, g / 0.06)) * (1 - g / 0.3), C[6], C[4], 0.6);
      // the burst frame, and the pieces, far ones first, each drawn back from its own map so it turns without
      // holes; a piece flashes as it turns its face to the light and crumbles away pixel by pixel at the end
      if (smash && t >= BURST && t < BURST + 0.08) p.circle(A.x + IX, A.y + IY, 10 * k * (1 - (t - BURST) / 0.08) + 3, WHITE);
      for (const q of pieces.slice().sort((a, b) => a.fl - b.fl)) {
        const ca = Math.cos(q.a), sa = Math.sin(q.a), fade = Math.min(1, q.life / CRUMBLE), S = q.S;
        const shine = q.rest ? 0 : Math.pow(Math.max(0, Math.cos(q.a * 2 + q.ph)), 10);
        const lift = q.max - q.life < 0.04 || shine > 0.5 ? 2 : shine > 0.2 ? 1 : 0, X = Math.floor(q.x), Y = Math.floor(q.fl + q.h);
        for (let py = -S; py <= S; py++)
          for (let px = -S; px <= S; px++) {
            const ux = Math.round(px * ca + py * sa), uy = Math.round(-px * sa + py * ca);
            if (ux < -S || ux > S || uy < -S || uy > S) continue;
            const tn = q.map[(uy + S) * q.size + ux + S];
            if (tn && rand(ux, uy, q.id) < fade) p.px(X + px, Y + py, C[Math.min(7, tn - 1 + lift)]);
          }
        if (q.n > 6) p.glow(q.x, q.fl + q.h, 5 + q.r, C[5], (0.12 + 0.3 * shine) * fade);
      }
      // debris whose ground spot is behind the feet hides behind the character's silhouette
      const behind = Object.create(p), hid = (sx, sy) => hidden(sx - p.tx, sy - p.ty);
      behind.put = (sx, sy, c, a) => hid(sx, sy) || p.put(sx, sy, c, a);
      behind.add = (sx, sy, c, kk) => hid(sx, sy) || p.add(sx, sy, c, kk);
      behind.blendPx = (sx, sy, c, a) => hid(sx, sy) || p.blendPx(sx, sy, c, a);
      const all = bits.list;
      bits.list = all.filter((q) => q.floor < 0);
      bits.draw(behind);
      bits.list = all.filter((q) => q.floor >= 0);
      bits.draw(p);
      bits.list = all;
      ps.draw(p, "front");
      lights.draw(p);
    },
  };
  // the rest catches up with the break, step for step as a recording of it would (drawing changes nothing)
  if (part === "rest") for (let i = Math.round((REST - start) * 120); i > 0; i--) fx.update(1 / 120);
  return fx;
}
