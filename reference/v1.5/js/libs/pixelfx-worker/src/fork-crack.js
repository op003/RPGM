// Fork crack: the ground splitting where the sword lands in Scarlet fork, seen from above, so that it lies on the floor as an oval. The
// branches tear out from a dark pit in a few frames, white-hot, throwing rocks and dust outward over the floor. That energy is what the
// fork waves are, so it does not stay: as they go it drains out along the branches and is gone in under a third of a second, leaving a
// cold crack for as long as the sword stands in it, which then fades. Fork waves run out from its middle and the cuts they leave carry on
// from it. `look: "small"` is what is left of it by the bank of water or lava: the pit and short branches, with nothing thrown.
// The crack has depth. The game's camera looks a little north, so what you see down a crack is its far wall: broken rock in layers, lit at
// the lip and sinking into the dark, then the black of the drop, and the near edge catching the light. Drawn at the map's own pixel size
// (the game plays it at scale .99), or a wall a few pixels high has nothing to show.
import { clamp, ease, hex, lerp, rand, rng, seg, smooth, TAU } from "../vendor/src/core/index.js";
import { C, MX, MY, NB, noiseOf, rock } from "./force-wave.js";

export const IN = 24;
// a black crack stands still, so its hold is as short as a loop can be
export const HOLD = 0.2;
export const OUT = 1.5;
// the frames of `in` over which the energy drains out of it
export const DRAIN = [5, 18];
export const meta = {
  name: "Fork crack",
  desc: "The ground splitting under a sword, seen from above: white-hot branches tear out of a dark pit, rocks and dust fly out, the energy drains away along them and leaves a deep crack with broken rock walls, which fades.",
  size: [136, 88],
  origin: [68, 44],
  duration: IN / 30 + HOLD + OUT,
  loop: false,
  fps: 30,
  options: { seed: 5 },
};
export const PARTS = { in: { seconds: IN / 30 }, hold: { loop: HOLD }, out: { seconds: OUT } };

const K = 1, SY = 0.6, R = 44 * K, INK = hex("#050103"), DUST = ["#6a5a54", "#4a2c2a"].map(hex);
// the far wall from its lip down, the near edge in the light, and the shadows round it
const WALL = ["#74645a", "#544640", "#3a2f30", "#282022", "#191316"].map(hex), DEEP = ["#150c10", "#0c0609", "#050103"].map(hex), LIP = hex("#d2c4b4"), SHADE = hex("#140c0e");
const FW = meta.size[0], FH = meta.size[1], OX = meta.origin[0], OY = meta.origin[1];

// a wedge of split ground: wide at the root, coming to a point, with hard kinks in it. Its centre line in the plane of the floor
function wedge(r, x, y, a, L, W, bend = 0.42) {
  const n = 5, pts = [[x, y]];
  let t = a;
  for (let i = 1; i <= n; i++) {
    t += (r.next() - 0.5) * 2 * bend;
    const d = (L / n) * (0.75 + r.next() * 0.5);
    x += Math.cos(t) * d;
    y += Math.sin(t) * d;
    pts.push([x, y]);
  }
  return { pts, W, a: t };
}

function marksOf(seed, small) {
  const r = rng(seed * 13 + 7), reach = small ? 0.5 : 1, off = r.next() * TAU, branches = [];
  const N = 7;
  for (let i = 0; i < N; i++) {
    const a = off + ((i + (r.next() - 0.5) * 0.55) * TAU) / N, long = i % 2 === 0, L = R * reach * (long ? 0.8 + r.next() * 0.2 : 0.42 + r.next() * 0.14);
    const b = wedge(r, Math.cos(a) * 3 * K, Math.sin(a) * 3 * K, a, L, ((long ? 2.6 : 1.9) + r.next() * 0.7) * K, 0.34);
    b.kids = [];
    if (long) {
      const at = b.pts[3], sign = r.next() < 0.5 ? -1 : 1;
      b.kids.push(wedge(r, at[0], at[1], a + sign * (0.55 + r.next() * 0.4), L * (0.26 + r.next() * 0.12), (1.2 + r.next() * 0.5) * K, 0.28));
    }
    b.at = r.next();
    branches.push(b);
  }
  // the hole it all runs out of: a torn star, nothing like a circle
  const pit = [], M = 18;
  for (let i = 0; i < M; i++) {
    const a = (i * TAU) / M, d = (i % 2 ? 3 + 2 * r.next() : 6 + 3 * r.next()) * K;
    pit.push([Math.cos(a) * d, Math.sin(a) * d * SY]);
  }
  const rocks = [];
  for (let i = 0; i < (small ? 0 : 12); i++) {
    const q = rng(seed * 37 + i * 11 + 5), big = i % 4 === 0, size = (big ? 2.6 + q.next() * 1 : 1.2 + q.next() * 1) * K, n = big ? 6 : 5, pts = [];
    for (let k = 0; k < n; k++) pts.push([(k + (q.next() - 0.5) * 0.5) * TAU / n, size * (0.68 + q.next() * 0.42)]);
    const a = off + (i * TAU) / 12 + (q.next() - 0.5) * 0.4;
    rocks.push({ big, size, pts, ca: Math.cos(a), sa: Math.sin(a), far: (14 + q.next() * 30) * K, h: (7 + q.next() * 18) * K, T: 12 + q.next() * 12, spin: (q.next() < 0.5 ? -1 : 1) * (0.2 + q.next() * 0.3), a: q.next() * TAU });
  }
  return { branches, pit, rocks, seed, small };
}

// heat 1 white-hot .. 0 black
const seam = (heat) => C[Math.round(lerp(1, 7, clamp(heat)))];

// the wedge as far as `reach` of the way along it, opening from the root
function outline(b, reach, open) {
  const pts = b.pts, n = pts.length - 1, end = reach * n, left = [], right = [], mid = [];
  for (let i = 0; i <= Math.ceil(end); i++) {
    const k = Math.min(i, end), j = Math.min(n - 1, Math.floor(k)), f = k - j, x = lerp(pts[j][0], pts[j + 1][0], f), y = lerp(pts[j][1], pts[j + 1][1], f);
    const A = pts[Math.max(0, j)], B = pts[j + 1], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1;
    const w = b.W * open * Math.pow(1 - k / n, 0.9), nx = (-dy / l) * w, ny = (dx / l) * w;
    left.push([x + nx, (y + ny) * SY]);
    right.push([x - nx, (y - ny) * SY]);
    mid.push([x, y * SY]);
  }
  return { poly: [...left, ...right.reverse()], mid };
}

// every wedge as drawn at this opening
function shapesOf(M, open) {
  const shapes = [];
  for (const b of M.branches) {
    const reach = clamp(ease.outCubic(clamp(open * 1.15 - b.at * 0.15))), width = 0.5 + 0.5 * clamp(open);
    shapes.push(outline(b, Math.max(0.02, reach), width));
    if (reach > 0.55) for (const k of b.kids) shapes.push(outline(k, (reach - 0.55) / 0.45, width));
  }
  return shapes;
}

// the open crack, worked out once a pixel at a time: which pixels are its far wall, which the drop, and how the ground round it takes the light
function solidOf(M) {
  if (M.solid) return M.solid;
  const T = noiseOf(), mask = new Uint8Array(FW * FH), polys = [...shapesOf(M, 1).map((s) => s.poly), M.pit], lane = M.seed * 41;
  for (const poly of polys) for (let y = 0; y < FH; y++) {
    const ly = y - OY + 0.5, cross = [];
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [ax, ay] = poly[i], [bx, by] = poly[j];
      if ((ay > ly) !== (by > ly)) cross.push(ax + ((ly - ay) * (bx - ax)) / (by - ay));
    }
    cross.sort((a, b) => a - b);
    for (let k = 0; k + 1 < cross.length; k += 2) for (let x = Math.ceil(cross[k] + OX - 0.5); x <= Math.floor(cross[k + 1] + OX - 0.5); x++) if (x >= 0 && x < FW) mask[y * FW + x] = 1;
  }
  const inside = (x, y) => x >= 0 && y >= 0 && x < FW && y < FH && mask[y * FW + x] === 1;
  const noise = (x, y) => T[((((y + lane) | 0) & MY) << NB) | (((x * 7 + lane) | 0) & MX)];
  const px = [];
  for (let x = 0; x < FW; x++) for (let y = 0; y < FH; y++) {
    if (!inside(x, y)) continue;
    let top = y, bottom = y, left = x, right = x;
    while (inside(x, top - 1)) top--;
    while (inside(x, bottom + 1)) bottom++;
    while (inside(left - 1, y)) left--;
    while (inside(right + 1, y)) right++;
    const up = y - top, H = bottom - top + 1, side = Math.min(x - left, right - x);
    // only the wide parts open far enough to see much wall: a thin crack is dark with a line of light along its far lip. The foot of it is broken
    const wall = Math.min(8, Math.max(1, (H - 2) * 0.5)) * (0.72 + 0.5 * (0.5 + 0.5 * noise(x * 0.6, 3)));
    if (up < wall) {
      // layers of rock, tilted a little, with breaks running down through them
      const v = up / wall, band = noise(x * 0.35, (y + x * 0.22) * 1.6), fissure = noise(x * 2.2, 40) > 0.42 ? 1 : 0;
      px.push({ x, y, c: WALL[clamp(Math.round(v * 3.2 + band * 1.3 + fissure), up === 0 ? 0 : 1, 4)], a: 1, lit: 1 - v });
    } else if (side < 1 && H > 6) {
      px.push({ x, y, c: WALL[3], a: 1, lit: 0.3 });
    } else {
      const deep = Math.min(y - top - wall, bottom - y);
      px.push({ x, y, c: DEEP[deep < 1.5 ? 0 : deep < 3.5 ? 1 : 2], a: 1, lit: 0 });
    }
  }
  // the ground: the near edge catches the light, the far edge overhangs a thin shadow, and everything round it is a little darker
  const near = new Float32Array(FW * FH).fill(99);
  for (let x = 0; x < FW; x++) for (let y = 0; y < FH; y++) if (inside(x, y)) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
    const nx = x + dx, ny = y + dy, d = Math.hypot(dx, dy / SY * 0.8);
    if (nx >= 0 && ny >= 0 && nx < FW && ny < FH && d < near[ny * FW + nx]) near[ny * FW + nx] = d;
  }
  for (let x = 0; x < FW; x++) for (let y = 0; y < FH; y++) {
    if (inside(x, y)) continue;
    const d = near[y * FW + x];
    if (d > 4) continue;
    if (inside(x, y - 1) && noise(x * 1.4, 70) > -0.3) px.push({ x, y, c: LIP, a: 0.7, lit: 0 });
    else if (inside(x, y - 2) && noise(x * 1.4, 70) > 0.05) px.push({ x, y, c: LIP, a: 0.3, lit: 0 });
    else if (inside(x, y + 1) || inside(x - 1, y) || inside(x + 1, y)) px.push({ x, y, c: SHADE, a: 0.55, lit: 0 });
    else px.push({ x, y, c: SHADE, a: 0.26 * (1 - d / 4), lit: 0 });
  }
  return (M.solid = px);
}

// heat: how alight it is. drain: how far along the branches the energy has already left
function crack(p, open, heat, drain, a, M) {
  // the light it throws on the floor
  const glow = clamp(heat * 1.2) * a;
  if (glow > 0) p.glow(0, 0, (26 + 22 * heat) * K, C[3], 0.42 * glow);
  // black first, every wedge, so that they join, until it is fully open and has walls, then the fire down the middle of them
  const shapes = shapesOf(M, open);
  if (open < 1) {
    for (const s of shapes) p.poly(s.poly, INK, a);
    p.poly(M.pit, INK, a);
  } else for (const q of solidOf(M)) {
    p.blend(q.x - OX, q.y - OY, q.c, q.a * a);
    // the walls glow with the heat going out of them
    if (heat > 0 && q.lit > 0) p.add(p.cellX(q.x - OX, q.y - OY), p.cellY(q.x - OX, q.y - OY), C[3], 0.7 * heat * q.lit);
  }
  if (heat <= 0) return;
  const c = seam(heat), c2 = seam(heat * 0.72);
  for (const s of shapes) {
    const last = Math.max(1, Math.floor(s.mid.length * 0.8) - 1), first = 1 + Math.floor(last * drain);
    for (let i = first; i <= last; i++) {
      const A = s.mid[i - 1], B = s.mid[i];
      p.beam(A[0], A[1], B[0], B[1], K, i < last * 0.6 ? c : c2, a);
    }
  }
  // down in the pit, the first thing to go dark
  if (drain < 0.5) {
    p.ellipse(0, 0, 3 * K, 1.9 * K, (d) => (d < 0.55 ? c : c2), a);
    p.glow(0, 0, 8 * K, C[4], 0.6 * glow);
  }
}

function thrown(p, G, M) {
  const S = M.seed;
  if (M.small) return;
  // dust rolling out over the floor, low and wide, in an oval
  for (let i = 0; i < 18; i++) {
    const u = G / (16 + 7 * rand(i, S, 21));
    if (u >= 1) continue;
    const t = (i / 18) * TAU + rand(i, S, 22), grow = ease.outCubic(u), d = (6 + (23 + 15 * rand(i, S, 23)) * grow) * K, al = 0.58 * Math.pow(1 - u, 1.3);
    p.disc(Math.cos(t) * d, Math.sin(t) * d * SY - 2 * K * grow, (2.5 + 4.5 * grow) * K, DUST[i % 2], (e) => al * (1 - e * e));
  }
  for (const q of M.rocks) {
    const u = G / q.T;
    if (u >= 1) continue;
    const k = u > 0.84 ? (1 - u) / 0.16 : 1;
    rock(p, k < 1 ? { ...q, pts: q.pts.map(([a, r]) => [a, r * k]) } : q, q.ca * q.far * u, q.sa * q.far * u * SY - q.h * 4 * u * (1 - u), q.a + G * q.spin);
  }
}

export function create(o) {
  const M = marksOf(o.seed, o.look === "small");
  return {
    update() {},
    draw(p, t) {
      if (o.part === "hold") crack(p, 1, 0, 1, 1, M);
      else if (o.part === "out") crack(p, 1, 0, 1, 1 - smooth(0.2, 0.98, t / OUT), M);
      else {
        const G = t * 30;
        crack(p, G / 3, 1 - smooth(DRAIN[0], DRAIN[1], G), ease.inQuad(seg(G, DRAIN[0], DRAIN[1])), 1, M);
        thrown(p, G, M);
      }
    },
  };
}
