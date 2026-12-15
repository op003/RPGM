// Adapted from vendored ice/freeze (MIT) for a top-down game. The character is whatever o.actor holds (in the
// game, an MZ character's current frame), so the block, the frost and where particles start scale with its size.
// There is no frost on the ground (the game wants only the character frozen); debris lands round the feet. The effect
// comes in three parts the game strings together (o.part): "in" freezes the character (sealed by FORMED, 15
// frames at 30 fps) and lets what it threw off settle; "hold" is the sealed block as a pure function of its phase,
// so a HOLD-second recording loops for as long as the game keeps the character frozen; "out" flashes, bursts at once and
// thaws, starting from the hold's phase 0. The act (the stock character's poses) is dropped, and the block's panes
// are built per instance so several runs can share the Worker.
// The crack-and-burst recipe (cracks walking out from a point, a white frame, the ice flung apart as shards
// with ice dust and glints) is adapted from Sprite Fusion's open-source ice
// (https://www.spritefusion.com/pixel-art-vfx/ice), MIT License, Copyright (c) 2026 Hugo Duprez.
import { Particles, Bits, Lights, P, B, Rng, fit, flare, sparkle, clamp, smooth, seg, ease, rand, noise, mix, TAU, WHITE } from "../vendor/src/core/index.js";
import { Panes, endBy, inPoly, centroid, splitPoly, iceOf } from "../vendor/src/fx/ice/_lib.js";

// in
const SNAP = 0.12; // cold vapour puffs out round the feet as the freeze takes hold
const CLIMB = [0.06, 0.34]; // frost climbs the character from the feet
const SEAL = 0.33, FORM = 0.54; // the block crystallizes pane by pane, upstream's pane timings squeezed by FORM
const TRACE = 0.04; // a pane's edges trace in white just before it sets
const IN = 1.4; // by then everything the freeze threw off has settled
// hold
const HOLD = 2, SWEEPS = [0.7], GLINTS = 8, GLINT_LIFE = 0.45, TWINKLES = 10, TWINKLE_LIFE = 0.3;
// out, from hold phase 0
// no cracking build-up: the game breaks the ice when the freeze ends, so a white frame and it bursts on the next one
const OUT_AT = IN + HOLD, FLASH = OUT_AT, BURST = OUT_AT + 1 / 30, THAW = 0.36;
const END = OUT_AT + 1.5;
/** Where each part starts on the effect's clock, and how long it lasts or loops. */
export const PARTS = { in: { start: 0, seconds: IN }, hold: { start: IN, loop: HOLD }, out: { start: OUT_AT, seconds: END - OUT_AT } };

export const meta = {
  name: "Freeze",
  desc: "Frost climbs the character from the feet, turning it to ice; a faceted block crystallizes round it pane by pane and glints while it holds, then bursts, and the character thaws free.",
  tags: ["ice", "freeze", "frozen", "status", "crowd-control"],
  size: [176, 128],
  origin: [88, 108],
  duration: IN,
  loop: false,
  fps: 30,
  bg: "ground",
  actor: 2,
  options: { palette: ["#151a3d", "#212f6b", "#2c58aa", "#3a8bd8", "#62c8f4", "#a6ecff", "#dcfbff", "#ffffff"], seed: 5, part: "in" },
};

// The ice: a coat traced round the silhouette a pixel out, simplified to as many corners as its outline needs
// (at most MAX_CORNERS), cut into panes round a handful of points spread over it, lit from the upper left.
const MARGIN = 1, MAX_CORNERS = 64, LIGHT = [-0.55, -0.84];
const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
function hull(pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const lo = [], hi = [];
  for (const q of pts) {
    while (lo.length > 1 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop();
    lo.push(q);
  }
  for (let i = pts.length - 1; i >= 0; i--) {
    const q = pts[i];
    while (hi.length > 1 && cross(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop();
    hi.push(q);
  }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}
// The silhouette grown by m px, never below the floor, as a grid whose top-left sits at (A.x - m, A.y - m).
function grown(A, m) {
  const W = A.w + 2 * m, H = A.h + m, g = new Uint8Array(W * H);
  for (let y = 0; y < A.h; y++)
    for (let x = 0; x < A.w; x++) {
      if (!A.mask.data[y * A.w + x]) continue;
      for (let dy = -m; dy <= m; dy++) if (y + m + dy < H) for (let dx = -m; dx <= m; dx++) g[(y + m + dy) * W + x + m + dx] = 1;
    }
  return { W, H, g, ox: A.x - m, oy: A.y - m };
}
// The outer boundary of a grid region along pixel edges, clockwise (the region on the right), corners only.
function trace({ W, H, g, ox, oy }) {
  const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && g[y * W + x] === 1;
  let sx = 0, sy = 0;
  find: for (sy = 0; sy < H; sy++) for (sx = 0; sx < W; sx++) if (on(sx, sy)) break find;
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
  // the edge leaving corner (x, y) in direction d has the region on its right
  const ok = (x, y, d) => (d === 0 ? on(x, y) && !on(x, y - 1) : d === 1 ? on(x - 1, y) && !on(x, y) : d === 2 ? on(x - 1, y - 1) && !on(x - 1, y) : on(x, y - 1) && !on(x - 1, y - 1));
  const pts = [[ox + sx, oy + sy]];
  let x = sx + 1, y = sy, d = 0;
  while (!(x === sx && y === sy)) {
    // turn right first, so pixels touching at a corner count as one region
    const nd = [(d + 1) % 4, d, (d + 3) % 4].find((c) => ok(x, y, c));
    if (nd === undefined) break;
    if (nd !== d) pts.push([ox + x, oy + y]);
    d = nd;
    x += DX[d];
    y += DY[d];
  }
  return pts;
}
// Douglas-Peucker on a closed ring: drops corners within eps of the line through their neighbours; floor corners stay.
function simplify(pts, eps) {
  const n = pts.length, keep = new Uint8Array(n);
  const off = (q, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, u = L ? clamp(((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L) : 0;
    return Math.hypot(a[0] + dx * u - q[0], a[1] + dy * u - q[1]);
  };
  const dp = (a, b) => {
    let at = -1, worst = eps;
    for (let i = a + 1; i < b; i++) {
      const d = off(pts[i], pts[a], pts[b % n]);
      if (d > worst) (worst = d), (at = i);
    }
    if (at < 0) return;
    keep[at] = 1;
    dp(a, at);
    dp(at, b);
  };
  let far = 0;
  for (let i = 1; i < n; i++) if (Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]) > Math.hypot(pts[far][0] - pts[0][0], pts[far][1] - pts[0][1])) far = i;
  keep[0] = keep[far] = 1;
  dp(0, far);
  dp(far, n);
  pts.forEach((q, i) => q[1] === 0 && (keep[i] = 1));
  return pts.filter((_, i) => keep[i]);
}

/**
 * The ice round actor A, worked out once per character frame (costs grow with its outline and area, not its
 * corners): the outline of the silhouette grown by MARGIN px, flat on the floor, simplified until it has at most
 * MAX_CORNERS corners. Panes are the cells round 4-16 points spread over it (each pixel to its nearest point),
 * lit by how far up and left they sit, setting from the floor up. Returns the shell (OUTLINE, its sides OUT), each
 * pixel's pane (fid), the seams between panes (INNER), the panes (FACETS: pts = hull, rim = boundary pixels by
 * angle), CORE (a point well inside) and kx, ky: the shell against upstream's 34 x 52 block, for particle spots.
 */
export function blockFor(A) {
  const silhouette = (P) => {
    for (let y = 0; y < A.h; y++)
      for (let x = 0; x < A.w; x++) if (A.mask.data[y * A.w + x] && !inPoly(P, A.x + x + 0.5, A.y + y + 0.5)) return false;
    return true;
  };
  let OUTLINE = null;
  for (let m = MARGIN; !OUTLINE; m++) {
    const ring = trace(grown(A, m));
    let eps = 0.9, P = simplify(ring, eps);
    while (P.length > MAX_CORNERS) P = simplify(ring, (eps *= 1.25));
    if (silhouette(P) || m >= MARGIN + 3) OUTLINE = P;
  }
  const xs = OUTLINE.map((q) => q[0]), ys = OUTLINE.map((q) => q[1]);
  const X0 = Math.min(...xs) - 1, X1 = Math.max(...xs) + 1, Y0 = Math.min(...ys) - 1, Y1 = 0, BW = X1 - X0, BH = Y1 - Y0;
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, top = OUTLINE.reduce((t, q) => (q[1] < t[1] ? q : t));
  const shell = new Uint8Array(BW * BH);
  let area = 0;
  for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) if (inPoly(OUTLINE, x + 0.5, y + 0.5)) (shell[(y - Y0) * BW + x - X0] = 1), area++;
  const inside = (x, y) => x >= X0 && x < X1 && y >= Y0 && y < Y1 && shell[(y - Y0) * BW + x - X0] === 1;
  // pane seeds, spread out: as many as the area wants
  const K = Math.max(4, Math.min(16, Math.round(area / 90))), gap = Math.sqrt(area / K) * 0.75, seeds = [];
  for (let i = 0; i < 600 && seeds.length < K; i++) {
    const x = Math.floor(X0 + rand(i, 61) * BW), y = Math.floor(Y0 + rand(i, 67) * BH);
    if (inside(x, y) && seeds.every((q) => Math.hypot(q[0] - x, q[1] - y) >= gap)) seeds.push([x, y]);
  }
  if (!seeds.length) seeds.push([Math.round(cx), Math.round(Y0 / 2)]);
  const fid = new Int8Array(BW * BH).fill(-1), cells = seeds.map(() => ({ rows: new Map(), sx: 0, sy: 0, n: 0 }));
  for (let y = Y0; y < Y1; y++)
    for (let x = X0; x < X1; x++) {
      if (!inside(x, y)) continue;
      let f = 0;
      for (let j = 1; j < seeds.length; j++) if (Math.hypot(seeds[j][0] - x, seeds[j][1] - y) < Math.hypot(seeds[f][0] - x, seeds[f][1] - y)) f = j;
      fid[(y - Y0) * BW + x - X0] = f;
      const c = cells[f], r = c.rows.get(y);
      c.rows.set(y, r ? [Math.min(r[0], x), Math.max(r[1], x)] : [x, x]);
      (c.sx += x + 0.5), (c.sy += y + 0.5), c.n++;
    }
  const cellAt = (x, y) => (x >= X0 && x < X1 && y >= Y0 && y < Y1 ? fid[(y - Y0) * BW + x - X0] : -1);
  const mid = [cx, Y0 / 2];
  const FACETS = cells.map((c, j) => {
    const pts = [];
    for (const [y, [a, b]] of c.rows) pts.push([a, y], [b + 1, y], [a, y + 1], [b + 1, y + 1]);
    const C = { x: c.sx / (c.n || 1), y: c.sy / (c.n || 1) }, dx = C.x - mid[0], dy = C.y - mid[1], d = Math.hypot(dx, dy) || 1;
    return { j, seed: seeds[j], pts: hull(pts), c: C, rim: [], lit: clamp(0.5 + 0.5 * ((dx * LIGHT[0] + dy * LIGHT[1]) / d) + (rand(j, 71) - 0.5) * 0.25) };
  });
  // seams between panes, and each pane's rim, in order round its seed (for tracing it)
  const INNER = [];
  for (let y = Y0; y < Y1; y++)
    for (let x = X0; x < X1; x++) {
      const f = cellAt(x, y);
      if (f < 0) continue;
      for (const [nx, ny] of [[x + 1, y], [x, y + 1]]) {
        const g = cellAt(nx, ny);
        if (g >= 0 && g !== f) INNER.push({ x, y, a: f, b: g });
      }
      if (cellAt(x + 1, y) !== f || cellAt(x - 1, y) !== f || cellAt(x, y + 1) !== f || cellAt(x, y - 1) !== f) {
        const F = FACETS[f], a = Math.atan2(y - F.seed[1], x - F.seed[0]) / TAU;
        F.rim.push({ x, y, ang: a - Math.floor(a) });
      }
    }
  for (const F of FACETS) F.rim.sort((p, q) => p.ang - q.ang);
  // they set from the floor up
  const order = FACETS.slice().sort((p, q) => q.c.y - p.c.y);
  order.forEach((F, i) => (F.at = SEAL + (0.31 * FORM * i) / Math.max(1, order.length - 1)));
  for (const q of INNER) (q.a = FACETS[q.a]), (q.b = FACETS[q.b]);
  // the sides of the shell: lit where they face the light, each appearing with the pane inside it
  const OUT = OUTLINE.map((a, i) => {
    const b = OUTLINE[(i + 1) % OUTLINE.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L;
    const f = cellAt(Math.floor((a[0] + b[0]) / 2 - nx * 1.5), Math.floor((a[1] + b[1]) / 2 - ny * 1.5));
    return { a, b, lit: nx * LIGHT[0] + ny * LIGHT[1], floor: a[1] === 0 && b[1] === 0, F: FACETS[f < 0 ? order[0].j : f] };
  });
  const core = FACETS.reduce((b, F) => (Math.hypot(F.seed[0] - cx, F.seed[1] - Y0 * 0.45) < Math.hypot(b.seed[0] - cx, b.seed[1] - Y0 * 0.45) ? F : b)).seed;
  const kx = (BW - 2) / 34, ky = (BH - 1) / 52;
  return { kx, ky, k: (kx + ky) / 2, cx, top, OUTLINE, OUT, FACETS: order, INNER, fid, X0, X1, Y0, Y1, CORE: core.slice() };
}
/** An ellipse on the ground round actor A's feet (the lowest quarter of the silhouette), flattened by the view: where debris lands. */
export function floorFor(A) {
  let a = Infinity, b = -Infinity;
  for (let y = Math.floor(A.h * 0.75); y < A.h; y++) for (let x = 0; x < A.w; x++) if (A.mask.data[y * A.w + x]) (a = Math.min(a, x)), (b = Math.max(b, x));
  const feet = b >= a ? b - a + 1 : A.w, mid = b >= a ? A.x + (a + b + 1) / 2 : A.x + A.w / 2;
  const rx = Math.max(6, Math.round(Math.max(feet * 0.55, A.w * 0.42)));
  return { cx: Math.round(mid), rx, ry: Math.max(3, Math.round(rx * 0.4)) };
}

// Debris seen from above: each piece keeps its own spot on the ground (floor, a screen y) that travels with it across
// the ground plane (vz: toward or away from the viewer, already foreshortened), while upstream's side-on physics runs
// on its height above that spot. So pieces land and slide all round the feet instead of along one line.
const onGround = (Base) => class extends Base {
  constructor(opts = {}) {
    super({ ...opts, ground: () => 0 });
  }
  add(q) {
    const floor = q.floor ?? 0;
    super.add({ vz: 0, ...q, floor, y: q.y - floor });
  }
  update(dt) {
    for (const q of this.list) {
      q.floor += q.vz * dt;
      q.vz -= q.vz * (q.rest ? 7 : q.drag || 0) * dt;
    }
    super.update(dt);
  }
  draw(p, ...rest) {
    for (const q of this.list) q.y += q.floor;
    try {
      super.draw(p, ...rest);
    } finally {
      for (const q of this.list) q.y -= q.floor;
    }
  }
};
export const GroundBits = onGround(Bits);
export const GroundPanes = onGround(Panes);

export function create(o) {
  const part = PARTS[o.part] ? o.part : "in", start = PARTS[part].start, last = part === "in" ? IN : part === "out" ? END : Infinity;
  const C = fit(o.palette, 8), R = new Rng(o.seed), A = o.actor;
  const { kx, ky, k, cx, top, FACETS, OUTLINE, OUT, INNER, fid, X0, X1, Y0, Y1, CORE } = blockFor(A), BW = X1 - X0, BH = Y1 - Y0, FLOOR = floorFor(A);
  // offsets round upstream's stock block, stretched to this shell
  const sx = (x) => cx + x * kx, sy = (y) => y * ky;
  // debris comes to rest across the near half of the ground round the feet rather than on one line
  const floor = (x) => Math.round(FLOOR.ry * 0.5 * (1 + noise(x * 0.15, 77)));
  const ps = new Particles({ rng: R, ground: floor, sparks: [C[7], C[6], C[5], C[4]], haze: C[5] });
  const bits = new GroundBits(), lights = new Lights();
  const panes = new GroundPanes({
    onLand: (q, x, y0, v) => {
      const y = q.floor + y0; // onto the ground under the pane
      // a pane that lands breaks into splinters that skip along the floor, with a puff of ice dust and a glint
      for (let i = 0; i < 3; i++) bits.add({ kind: B.SHARD, x: x + R.range(-2, 2), y: y - 1, floor: q.floor, vz: q.vz * 0.6 + R.range(-15, 15), vx: q.vx * 0.6 + R.range(-50, 50), vy: -R.range(30, 100), g: 0.8, drag: 0.6, bounce: 0.35, life: R.range(0.4, 0.8), a: R.range(0, TAU), va: R.range(-18, 18), s: R.range(1.2, 2.4), c: C[R.int(5, 7)] });
      ps.spawn(P.VAPOUR, x, y - 1, R.range(-25, 25), -R.range(2, 10), R.range(0.4, 0.7), C[6], R.range(1.4, 2.4));
      if (R.chance(0.4)) ps.spawn(P.STAR, x, y - 2, 0, -6, R.range(0.2, 0.4), WHITE, R.range(0.8, 1.6));
    },
  });

  // ---- the character: each pixel's frozen color and when the frost reaches it. A randomized flood up from the
  // feet, quicker round the outline, so the front creeps up the edges first in ragged fingers.
  const W = A.w, H = A.h, N = W * H, on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && A.mask.data[y * W + x] > 0;
  const hidden = (x, y) => on(x - A.x, y - A.y);
  const dist = new Float32Array(N).fill(Infinity), ice = new Uint32Array(N), rim = new Uint8Array(N);
  const open = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!on(x, y)) continue;
      const i = y * W + x;
      rim[i] = !on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) ? 1 : 0;
      const up = !on(x - 1, y) || !on(x, y - 1);
      ice[i] = mix(up ? C[Math.min(7, C.indexOf(iceOf(A.pixels[i], C)) + 1)] : iceOf(A.pixels[i], C), C[6], 0.2);
      if (y === H - 1 || !on(x, y + 1)) if (y >= H - 4) (dist[i] = R.range(0, 1.5)), open.push(i);
    }
  const done = new Uint8Array(N);
  while (open.length) {
    let bi = 0;
    for (let j = 1; j < open.length; j++) if (dist[open[j]] < dist[open[bi]]) bi = j;
    const i = open[bi];
    open[bi] = open[open.length - 1];
    open.pop();
    if (done[i]) continue;
    done[i] = 1;
    const x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) {
      const nx = x + dx, ny = y + dy;
      if (!on(nx, ny)) continue;
      const j = ny * W + nx, w = (rim[j] ? 0.55 : 1) * (dy < 0 ? 1 : 1.3) + R.range(0, 1.5);
      if (dist[i] + w < dist[j]) (dist[j] = dist[i] + w), open.push(j);
    }
  }
  let maxD = 0;
  for (let i = 0; i < N; i++) if (dist[i] < Infinity) maxD = Math.max(maxD, dist[i]);
  const reach = new Float32Array(N), order = [];
  for (let i = 0; i < N; i++)
    if (dist[i] < Infinity) {
      reach[i] = CLIMB[0] + (CLIMB[1] - CLIMB[0]) * Math.pow(dist[i] / (maxD || 1), 0.85);
      order.push(i);
    }
  order.sort((a, b) => reach[a] - reach[b]);
  // rime feathers: little ticks of frost standing out from the outline once the frost has passed
  const feathers = [];
  for (const i of order) {
    const x = i % W, y = (i / W) | 0;
    if (!rim[i] || rand(i, o.seed, 3) > 0.42 || y > H - 3) continue;
    const dx = !on(x - 1, y) ? -1 : !on(x + 1, y) ? 1 : rand(i, 9) < 0.5 ? -1 : 1, dy = !on(x, y - 1) ? -1 : rand(i, 4) < 0.5 ? -1 : 0;
    feathers.push({ x: A.x + x + dx, y: A.y + y + dy, dx, dy, L: 1 + Math.floor(rand(i, 7) * 2.6), at: reach[i] + 0.04 });
  }

  // ---- the panes' looks
  const inBlock = (x, y) => inPoly(OUTLINE, x, y);
  const at = (x, y) => (x < X0 || x >= X1 || y < Y0 || y >= Y1 ? -1 : fid[(y - Y0) * BW + (x - X0)]);
  for (const F of FACETS) {
    F.tint = C[3 + Math.round(F.lit * 3)];
    F.alpha = 0.2 + 0.24 * F.lit;
    F.d = clamp(((F.c.x - cx) / kx + 0.55 * F.c.y / ky + 36) / 46);
  }
  const byJ = [];
  for (const F of FACETS) byJ[F.j] = F;
  const VERTS = OUTLINE, SEALED = FACETS[FACETS.length - 1].at;
  // while it holds: glints that wink on the corners, the same ones every hold period
  const glints = Array.from({ length: GLINTS }, (_, j) => ({
    at: 0.1 + ((j + rand(j, 41) * 0.7) * (HOLD - GLINT_LIFE - 0.1)) / GLINTS, v: VERTS[Math.floor(rand(j, 43) * VERTS.length)],
    arm: 2 + rand(j, 47) * 2.2, c: rand(j, 49) < 0.5 ? WHITE : C[6],
  }));
  // and little twinkles deep in the ice, at spots inside the shell
  const twinkles = [];
  for (let j = 0, tries = 0; twinkles.length < TWINKLES && tries < 400; tries++) {
    const x = X0 + Math.floor(rand(tries, 91) * BW), y = Y0 + Math.floor(rand(tries, 93) * BH);
    if (at(x, y) < 0 || at(x, y - 2) < 0 || at(x, y + 2) < 0) continue;
    twinkles.push({ x, y, at: 0.05 + ((j + rand(j, 95) * 0.8) * (HOLD - TWINKLE_LIFE - 0.1)) / TWINKLES, arm: 1 + rand(j, 97) * 1.6 * Math.sqrt(k) });
    j++;
  }

  // ---- the shine, worked out once. It never changes, so the ice reads as glass between sweeps too (a sweep makes
  // it flare): each pane is lighter toward the light (over its lit half), and the panes facing the light carry a glare,
  // a "/" streak across their light side with a thinner one beside it, tapering at both ends and kept a pixel off the seams.
  const shade = new Float32Array(BW * BH), glare = new Float32Array(BW * BH);
  {
    const vOf = (F, x, y) => (x + 0.5 - F.c.x) * LIGHT[0] + (y + 0.5 - F.c.y) * LIGHT[1];
    for (const F of FACETS) Object.assign(F, { u0: Infinity, u1: -Infinity, v0: Infinity, v1: -Infinity, w0: Infinity, w1: -Infinity });
    for (let y = Y0; y < Y1; y++)
      for (let x = X0; x < X1; x++) {
        const f = at(x, y);
        if (f < 0) continue;
        const F = byJ[f], v = vOf(F, x, y);
        (F.u0 = Math.min(F.u0, x + y)), (F.u1 = Math.max(F.u1, x + y)), (F.v0 = Math.min(F.v0, v)), (F.v1 = Math.max(F.v1, v));
      }
    for (const F of FACETS) {
      const span = F.u1 - F.u0;
      // the panes facing the light, and a few others at random, fainter, so the glare isn't only up one side
      F.glare = span < 6 ? 0 : F.lit > 0.45 ? 0.55 + 0.45 * F.lit : rand(F.j, 85) < 0.35 ? 0.45 : 0;
      F.wide = span >= 22 ? 1 : 0; // the streak's half-width, in diagonals
      F.s = Math.round(F.u0 + span * (0.24 + 0.12 * rand(F.j, 83)));
    }
    // how far each streak runs: the pane's reach along it
    for (let y = Y0; y < Y1; y++)
      for (let x = X0; x < X1; x++) {
        const f = at(x, y);
        if (f < 0) continue;
        const F = byJ[f];
        if (Math.abs(x + y - F.s) <= F.wide) (F.w0 = Math.min(F.w0, x - y)), (F.w1 = Math.max(F.w1, x - y));
      }
    for (let y = Y0; y < Y1; y++)
      for (let x = X0; x < X1; x++) {
        const f = at(x, y);
        if (f < 0) continue;
        const F = byJ[f], i = (y - Y0) * BW + (x - X0), v = vOf(F, x, y), half = (F.v1 - F.v0) / 2;
        const gr = half > 0 ? clamp((v - (F.v0 + half)) / half) : 0;
        shade[i] = Math.pow(gr, 1.5) * (0.45 + 0.55 * F.lit);
        if (!F.glare || F.w1 < F.w0 || at(x - 1, y) !== f || at(x + 1, y) !== f || at(x, y - 1) !== f || at(x, y + 1) !== f) continue;
        const d = x + y - F.s, mid = (F.w0 + F.w1) / 2, L = (F.w1 - F.w0) / 2 + 1, w = (x - y - mid) / L;
        if (Math.abs(d) <= F.wide) glare[i] = F.glare * Math.max(0, 1 - w * w);
        else if (d === F.wide + 2) glare[i] = 0.6 * F.glare * Math.max(0, 1 - (w / 0.6) * (w / 0.6));
      }
  }

  // the clock counts whole steps, so a hold period comes back to exactly the same phase
  let n = 0, t = start, formed = part === "in" ? 0 : FACETS.length, sealed = part !== "in", burst = false, white = false;
  const phase = () => (t >= SEALED && t < FLASH ? (((t - IN) % HOLD) + HOLD) % HOLD : -1);

  // the frozen character: each pixel turns as the frost reaches it, white at the front; after the burst the
  // ice runs off it from the top down
  const drawCharacter = (p) => {
    const thaw = t >= BURST ? ease.inQuad(seg(t, BURST, BURST + THAW)) * (H + 2) - 2 : -1;
    for (const i of order) {
      const age = t - reach[i];
      if (age < 0) break;
      const x = i % W, y = (i / W) | 0;
      if (y < thaw) continue;
      p.px(A.x + x, A.y + y, y < thaw + 1.2 && t >= BURST ? C[7] : age < 0.016 ? WHITE : age < 0.045 ? C[6] : ice[i]);
      if (age < 0.03) p.light(A.x + x, A.y + y, C[6], 0.3);
    }
    if (t >= BURST) return;
    for (const f of feathers) {
      const g = clamp((t - f.at) / 0.08);
      if (g <= 0) continue;
      const L = Math.round(f.L * g);
      for (let j = 0; j < L; j++) p.px(f.x + f.dx * j, f.y + f.dy * j, j === L - 1 ? WHITE : C[6]);
    }
  };

  // the block: panes fill in as they crystallize (edges traced in white, a white flash, then glassy), a light
  // sweep that breaks at every facet while it holds, the white frame before it bursts
  const drawBlock = (p) => {
    if (t >= BURST || t < SEAL - TRACE) return;
    const wh = t >= FLASH, ph = phase();
    // light slides across the block: each facet flashes whole as the light passes it, the lit ones brightest
    for (const F of FACETS) F.g = ph < 0 ? 0 : SWEEPS.reduce((g, s0) => Math.max(g, Math.sin(Math.PI * clamp((ph - s0 - F.d * 0.32) / 0.13))), 0) * (0.35 + 0.65 * F.lit);
    for (let y = Y0; y < Y1; y++)
      for (let x = X0; x < X1; x++) {
        const f = at(x, y);
        if (f < 0) continue;
        const F = byJ[f], age = t - F.at;
        if (age < 0) continue;
        if (wh) {
          p.px(x, y, WHITE);
          continue;
        }
        if (age < 0.02) {
          p.blend(x, y, C[7], 0.55);
          continue;
        }
        const fresh = 1 - clamp((age - 0.02) / 0.06), g = F.g, i = (y - Y0) * BW + (x - X0);
        p.blend(x, y, fresh > 0.5 || g > 0.5 ? C[6] : F.tint, F.alpha + 0.25 * fresh + 0.15 * g);
        // the shine: lighter toward the light, a glare streak on the lit panes that flares as the sweep crosses
        if (shade[i] > 0.02) p.blend(x, y, C[6], 0.42 * shade[i] * (1 - 0.6 * g));
        if (glare[i] > 0) p.blend(x, y, WHITE, Math.min(0.92, glare[i] * (0.8 + 0.3 * g)));
        if (g > 0.05) p.light(x, y, C[5], 0.42 * g);
      }
    // seams between set panes: pale, white on panes that have just set or that the light is crossing
    for (const q of INNER) {
      if (t < q.a.at || t < q.b.at) continue;
      const fresh = t - q.a.at < 0.06 || t - q.b.at < 0.06 || q.a.g > 0.6 || q.b.g > 0.6;
      p.px(q.x, q.y, wh ? C[6] : fresh ? WHITE : q.y < -30 * ky ? C[6] : C[5]);
    }
    // the shell's sides: lit where they face up and left, cool on the shadow side with a deep rim outside it
    for (const e of OUT) {
      if (e.floor || t < e.F.at) continue;
      const [x0, y0] = e.a, [x1, y1] = e.b, fresh = t - e.F.at < 0.06 || e.F.g > 0.6;
      if (e.lit < 0 && !wh) p.line(x0 + 1, y0, x1 + 1, y1, C[1]);
      p.glowLine(x0, y0, x1, y1, 5, C[4], 0.1);
      p.line(x0, y0, x1, y1, wh ? C[6] : fresh ? WHITE : e.lit > 0.3 ? WHITE : e.lit > -0.2 ? C[6] : C[4]);
    }
    // a pane about to set: its rim traced in white round its seed, a bead of light at the head
    for (const F of FACETS) {
      const age = t - F.at;
      if (age < -TRACE || age >= 0) continue;
      const u = (age + TRACE) / TRACE;
      let head = null;
      for (const q of F.rim) {
        if (q.ang > u) break;
        p.px(q.x, q.y, WHITE);
        head = q;
      }
      if (head) p.glow(head.x, head.y, 6, C[6], 0.6);
    }
  };

  return {
    debug() {
      return { debris: [...bits.list, ...panes.list].filter((q) => q.kind !== B.DRIP).map((q) => [q.x, q.floor, q.rest ? 1 : 0]) };
    },
    update(dt) {
      // the hold's clock goes round its period in whole steps, so it never runs on into the break
      n++;
      t = start + (part === "hold" ? n % Math.round(HOLD / dt) : n) * dt;
      // cold vapour puffs out round the feet
      if (t < SNAP && R.chance(0.3)) {
        const a = R.range(0, TAU), e = t / SNAP;
        ps.spawn(P.VAPOUR, cx + Math.cos(a) * FLOOR.rx * e, Math.sin(a) * FLOOR.ry * e, Math.cos(a) * R.range(10, 30), -R.range(2, 8), R.range(0.3, 0.5), C[6], R.range(1.2, 2));
      }
      // stars and motes kicked off the climbing front
      if (t > CLIMB[0] && t < CLIMB[1] + 0.03) {
        let lo = 0;
        while (lo < order.length && reach[order[lo]] < t - 0.06) lo++;
        let hi = lo;
        while (hi < order.length && reach[order[hi]] <= t) hi++;
        if (hi > lo && R.chance(0.45)) {
          const i = order[R.int(lo, hi - 1)];
          ps.spawn(P.STAR, A.x + (i % W) + 0.5, A.y + ((i / W) | 0), R.range(-8, 8), -R.range(0, 18), R.range(0.2, 0.42), R.chance(0.5) ? C[6] : WHITE, R.range(0.6, 1.9));
        }
        if (hi > lo && R.chance(0.12)) {
          const i = order[R.int(lo, hi - 1)];
          ps.spawn(P.FLAKE, A.x + (i % W), A.y + ((i / W) | 0), R.range(-20, 20), -R.range(10, 30), R.range(0.5, 0.9), C[6], R.range(0.5, 1.2));
        }
      }
      // each pane snaps into place with a chip of shards, a puff and a glint
      while (formed < FACETS.length && t >= FACETS[formed].at) {
        const F = FACETS[formed++], c = centroid(F.pts);
        for (let i = 0; i < 3; i++) {
          const a = Math.atan2(c.y - CORE[1], c.x - CORE[0]) + R.range(-0.7, 0.7), sp = R.range(50, 120);
          bits.add({ kind: B.SHARD, x: c.x, y: c.y, vz: R.range(-15, 15), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, g: 0.8, drag: 0.8, bounce: 0.3, life: R.range(0.35, 0.7), a: R.range(0, TAU), va: R.range(-18, 18), s: R.range(1, 2.2), c: C[R.int(5, 7)] });
        }
        if (c.y > sy(-14)) ps.spawn(P.VAPOUR, c.x, -1, Math.sign(c.x - cx || 1) * R.range(10, 30), -R.range(2, 8), R.range(0.5, 0.8), C[6], R.range(2.2, 3.4));
        ps.spawn(P.STAR, c.x + R.range(-2, 2), c.y + R.range(-2, 2), 0, -4, R.range(0.25, 0.45), WHITE, R.range(1.2, 2.2));
        lights.add(c.x, c.y, 16 * k, C[6], 0.4, 0.12);
      }
      if (!sealed && formed === FACETS.length) {
        sealed = true;
        lights.add(cx, sy(-26), 70 * k, C[5], 0.6, 0.4);
        for (let i = 0; i < 5; i++) ps.spawn(P.STAR, sx(R.range(-15, 15)), sy(-R.range(6, 44)), R.range(-6, 6), -R.range(0, 8), R.range(0.3, 0.6), R.chance(0.5) ? WHITE : C[6], R.range(1, 2.2));
      }
      if (!white && t >= FLASH) {
        white = true;
        lights.add(CORE[0], CORE[1], 60 * k, WHITE, 0.9, 0.1);
      }
      // it bursts: the panes fly off tumbling, shards and ice dust, glints, a flurry, a flash of light
      if (!burst && t >= BURST) {
        burst = true;
        lights.add(CORE[0], CORE[1], 64 * k, WHITE, 0.85, 0.14);
        lights.add(CORE[0], CORE[1] - 4, 72 * k, C[4], 0.55, 0.6);
        const chop = (pts, depth) => {
          const c = centroid(pts);
          return c.area < 20 || depth > 2 ? [pts] : splitPoly(pts, c.x, c.y, R.range(0, Math.PI)).flatMap((q) => chop(q, depth + 1));
        };
        for (const F of FACETS) {
          for (const part of chop(F.pts, 0)) {
            const m = centroid(part), dx = m.x - CORE[0], dy = m.y - CORE[1], d = Math.hypot(dx, dy) || 1, sp = R.range(40, 85) * (1.2 - Math.min(0.5, m.area / 120));
            panes.add({
              pts: part.map(([x, y]) => [x - m.x, y - m.y]), x: m.x, y: m.y, vz: R.range(-1, 1) * sp * 0.45, vx: (dx / d) * sp + R.range(-15, 15), vy: (dy / d) * sp * 0.6 - R.range(90, 190),
              a: 0, va: R.range(-9, 9), f: R.range(-0.8, 0.8), vf: R.sign() * R.range(5, 13), lit: F.lit, g: 0.85, drag: 0.7, brittle: true, life: R.range(1, 1.45),
            });
          }
        }
        for (let i = 0; i < 50; i++) {
          let x = CORE[0], y = 0;
          for (let n = 0; n < 12 && at(x, y) < 0; n++) (x = R.int(X0, X1 - 1)), (y = R.int(Y0, Y1 - 1));
          const dx = x - CORE[0], dy = y - CORE[1], d = Math.hypot(dx, dy) || 1, sp = R.range(50, 130);
          bits.add({ kind: B.SHARD, x, y, vz: R.range(-1, 1) * sp * 0.45, vx: (dx / d) * sp, vy: (dy / d) * sp * 0.7 - R.range(60, 170), g: 0.85, drag: 0.9, bounce: 0.3, life: R.range(0.8, 1.4), a: R.range(0, TAU), va: R.range(-22, 22), s: R.range(1.5, 3.2), c: C[R.int(4, 7)] });
        }
        for (const f of feathers)
          if (R.chance(0.5)) bits.add({ kind: B.SHARD, x: f.x, y: f.y, vz: R.range(-25, 25), vx: f.dx * R.range(20, 70), vy: -R.range(20, 90), g: 0.8, drag: 0.8, bounce: 0.3, life: R.range(0.4, 0.8), a: R.range(0, TAU), va: R.range(-20, 20), s: R.range(1, 1.8), c: WHITE });
        for (let i = 0; i < 12; i++) {
          const s = R.sign();
          ps.spawn(P.VAPOUR, sx(s * R.range(2, 16)), -R.range(1, 6), s * R.range(30, 90), -R.range(4, 16), R.range(0.6, 1.1), C[6], R.range(2.2, 4));
        }
        for (let i = 0; i < 8; i++) ps.spawn(P.VAPOUR, sx(R.range(-14, 14)), sy(-R.range(8, 40)), R.range(-30, 30), -R.range(10, 30), R.range(0.6, 1), C[6], R.range(3, 5));
        for (let i = 0; i < 18; i++) {
          const a = R.range(-Math.PI, 0), sp = R.range(40, 130);
          ps.spawn(P.FLAKE, sx(R.range(-10, 10)), CORE[1] + sy(R.range(-12, 12)), Math.cos(a) * sp, Math.sin(a) * sp, R.range(1, 1.5), R.chance(0.6) ? WHITE : C[6], R.range(0.5, 1.6));
        }
        for (let i = 0; i < 7; i++) ps.spawn(P.STAR, sx(R.range(-26, 26)), sy(-R.range(6, 52)), R.range(-12, 12), -R.range(4, 16), R.range(0.4, 0.8), R.chance(0.5) ? WHITE : C[6], R.range(1, 2.4));
      }
      // glints wink on the debris as it settles
      if (burst && t < BURST + 0.9 && R.chance(0.07)) {
        const b = R.pick(bits.list.length ? bits.list : [{ x: cx, y: sy(-10) }]);
        ps.spawn(P.STAR, b.x, b.y + (b.floor ?? 0) - 1, 0, -3, R.range(0.2, 0.4), R.chance(0.5) ? WHITE : C[6], R.range(0.6, 1.6));
      }
      // the last of the ice runs off the character
      if (burst && t < BURST + THAW && R.chance(0.12)) {
        const y = A.y + ease.inQuad(seg(t, BURST, BURST + THAW)) * H;
        bits.add({ kind: B.DRIP, x: sx(R.range(-9, 9)), y, vy: 10, g: 0.5, life: 0.8, c: C[5] });
      }
      ps.update(dt);
      bits.update(dt);
      panes.update(dt);
      lights.update(dt);
      // nothing outlives its part: the hold starts from a clean, settled block
      if (last < Infinity) endBy(t, last, ps, bits, panes);
    },
    drawBack(p) {
      ps.draw(p, "back");
    },
    draw(p) {
      drawCharacter(p);
      drawBlock(p);
      // the cold light: a glow at the feet, a glow in the ice, the climbing front's light
      const ph = phase(), hold = smooth(CLIMB[0], SEAL, t) * (1 - smooth(BURST, BURST + 0.6, t));
      if (hold > 0) {
        p.glow(cx, -2, FLOOR.rx, C[4], 0.22 * hold * (0.85 + 0.15 * Math.sin((ph < 0 ? 0 : ph) * TAU / HOLD)));
        p.glow(CORE[0], CORE[1] - 4, 40 * k, C[3], 0.22 * hold);
      }
      if (t > CLIMB[0] && t < CLIMB[1]) p.glow(cx, sy(-38) * ease.outQuad(seg(t, CLIMB[0], CLIMB[1])), 18 * k, C[5], 0.28);
      // the seal: a star at the crown as the last pane sets
      const g = t - SEALED;
      if (g > 0 && g < 0.3) sparkle(p, top[0], top[1], 8 * k * ease.outBack(Math.min(1, g / 0.06)) * (1 - g / 0.3), C[6], C[4], 0.6);
      // while it holds: glints on the corners, twinkles in the ice
      if (ph >= 0) {
        for (const q of glints) {
          const age = ph - q.at;
          if (age < 0 || age >= GLINT_LIFE) continue;
          const e = Math.sin((Math.PI * age) / GLINT_LIFE);
          sparkle(p, q.v[0], q.v[1], q.arm * e * k, q.c, C[4], 0.5 * e);
        }
        for (const q of twinkles) {
          const age = ph - q.at;
          if (age < 0 || age >= TWINKLE_LIFE) continue;
          const e = Math.sin((Math.PI * age) / TWINKLE_LIFE);
          sparkle(p, q.x, q.y, q.arm * e, WHITE, C[6], 0.35 * e);
        }
      }
      if (t >= FLASH && t < BURST + 0.16) {
        const a = clamp((t - FLASH) / 0.22);
        flare(p, CORE[0], CORE[1], 34 * k * Math.pow(1 - a, 1.4), 1 - a, C);
      }
      // debris whose ground spot is behind the feet hides behind the character's silhouette
      const behind = Object.create(p), hid = (sx, sy) => hidden(sx - p.tx, sy - p.ty);
      behind.put = (sx, sy, c, a) => hid(sx, sy) || p.put(sx, sy, c, a);
      behind.add = (sx, sy, c, k) => hid(sx, sy) || p.add(sx, sy, c, k);
      behind.blendPx = (sx, sy, c, a) => hid(sx, sy) || p.blendPx(sx, sy, c, a);
      for (const [sys, show] of [[panes, (q) => panes.draw(q, C)], [bits, (q) => bits.draw(q)]]) {
        const all = sys.list;
        sys.list = all.filter((q) => q.floor < 0);
        show(behind);
        sys.list = all.filter((q) => q.floor >= 0);
        show(p);
        sys.list = all;
      }
      ps.draw(p, "front");
      lights.draw(p);
    },
  };
}
