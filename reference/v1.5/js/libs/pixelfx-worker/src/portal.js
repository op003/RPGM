// A rift in the floor where space has cracked like glass, lying in the ground plane, SY as deep as it is wide, seen
// from above and to the south. The hole is a torn polygon with splinters driven out into the floor, ringed in black;
// along its far edges the broken slab shows its cut face (the near edges hide theirs), and through it, far below, a
// void of stars and nebula turns about a white core. Cracks run out over the floor from the hole's points, cutting it
// into facets that each catch the light, and light pulses out along them. Three splinters of the broken floor hang
// over the rim and bob: this layer holds their shadows, Portal shards draws them above the characters. Its swirl and
// dithered light ramp follow upstream Portal (src/fx/arcane/portal.js, pixelfx 0.3.0, MIT), which adapts them from
// Sprite Fusion's open-source black hole
// (https://www.spritefusion.com/pixel-art-vfx/black-hole), MIT License, Copyright (c) 2026 Hugo Duprez.
import { PAL, fit, smooth, clamp, rand, noise2, hash, ease, flare, sparkle, TAU, WHITE, Rng } from "../vendor/src/core/index.js";
import { tone } from "../vendor/src/fx/arcane/_lib.js";

const D = 2.4;
// the ground's depth on screen, as Big explosion's and this map's own magic circle
export const SY = 0.6;
// the void's floor lies far below: its middle shows this far down the screen from the hole's (over R * SY)
const SINK = 0.3;
// the black of the torn edge, a hair darker than the ramp's darkest
const INK = 0xff0c0508;
// the rift's stretch along its length and across it, and the slant of its length (cos, sin)
const STRETCH = [1.18, 0.96, Math.cos(-0.22), Math.sin(-0.22)];

export const meta = {
    name: "Portal",
    desc: "Space cracked like glass in the floor: a torn hole ringed in black over a void of stars turning about a white core, cracks running out over the floor, splinters hanging over it.",
    tags: ["arcane", "portal", "rift", "crack", "teleport", "magic", "ground", "loop", "top-down"],
    size: [256, 156],
    origin: [128, 78],
    duration: D,
    loop: true,
    fps: 30,
    bg: "ground",
    options: { palette: PAL.arcane, radius: 50, seed: 5 },
};

// ---- the shape, worked out once for a radius and seed

function inPoly(P, x, y) {
    let inside = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
        const [xi, yi] = P[i], [xj, yj] = P[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
}
function edgeDist(P, x, y) {
    let best = Infinity;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
        const [ax, ay] = P[j], [bx, by] = P[i], dx = bx - ax, dy = by - ay;
        const u = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1e-9)), ex = ax + dx * u - x, ey = ay + dy * u - y;
        best = Math.min(best, ex * ex + ey * ey);
    }
    return Math.sqrt(best);
}

// a crack: a jagged run of [x, ground y, s] (s = ground distance from the hole) heading out at angle a
function crackFrom(g, x, y, a, len, s0, level, out) {
    const pts = [[x, y, s0]], home = a;
    let s = s0, cx = x, cy = y;
    while (s - s0 < len) {
        const step = g.range(6, 11);
        a += g.range(-0.24, 0.24);
        a += (home - a) * 0.3;
        cx += Math.cos(a) * step; cy += Math.sin(a) * step; s += step;
        pts.push([cx, cy, s]);
        if (level === 0 && pts.length > 1 && s - s0 < len * 0.7 && g.chance(0.3)) {
            const side = g.sign();
            crackFrom(g, cx, cy, a + side * g.range(0.45, 0.8), (len - (s - s0)) * g.range(0.4, 0.7) + 5, s, 1, out);
        }
    }
    out.push({ pts, level, L: s, phase: g.next() });
    return pts;
}

const shapes = new Map();
function shapeOf(R, S) {
    const key = R + ":" + S;
    if (shapes.has(key)) return shapes.get(key);
    const g = new Rng(hash(S, 7177));
    // the hole: a ring of points at uneven radii; at five of them the floor has split far out, in a broad tooth or a
    // thin sliver; every edge is broken once more in the middle
    const N = 15, base = [];
    for (let i = 0; i < N; i++) base.push({ a: ((i + g.range(-0.3, 0.3)) / N) * TAU, r: R * (i % 2 ? g.range(0.84, 1.02) : g.range(0.7, 0.86)) });
    const spikes = new Set();
    for (let k = 0; k < 5; k++) spikes.add((Math.round((k * N) / 5 + g.range(-0.4, 0.4)) + N) % N);
    const ring = [];
    for (let i = 0; i < N; i++) {
        const { a, r } = base[i];
        if (!spikes.has(i)) { ring.push({ a, r }); continue; }
        const d = g.chance(0.5) ? g.range(0.035, 0.06) : g.range(0.09, 0.14);
        ring.push({ a: a - d, r: r * 0.97 }, { a, r: R * g.range(1.25, 1.45), tip: true }, { a: a + d, r: r * 0.97 });
    }
    // a rift, not a round hole: drawn out along a slant
    const place = (a, r) => { const x = Math.cos(a) * r * STRETCH[0], y = Math.sin(a) * r * STRETCH[1]; return [x * STRETCH[2] - y * STRETCH[3], x * STRETCH[3] + y * STRETCH[2]]; };
    const P = [], tips = [];
    for (let i = 0; i < ring.length; i++) {
        const A = ring[i], B = ring[(i + 1) % ring.length], [ax, ay] = place(A.a, A.r);
        P.push([ax, ay]);
        if (A.tip) tips.push([ax, ay, Math.atan2(ay, ax)]);
        if (A.tip || B.tip) continue;
        // broken twice more along the edge, into little teeth
        const [bx, by] = place(B.a, B.r), nx = -(by - ay), ny = bx - ax, nl = Math.hypot(nx, ny) || 1;
        for (const u of [0.33, 0.66]) {
            const j = R * (u < 0.5 ? g.range(-0.07, 0.02) : g.range(-0.02, 0.08));
            P.push([ax + (bx - ax) * u + (nx / nl) * j, ay + (by - ay) * u + (ny / nl) * j]);
        }
    }
    // cracks: long ones out of every point the floor split at, shorter ones out of a few others
    const cracks = [];
    for (const [x, y, a] of tips) crackFrom(g, x, y, a + g.range(-0.15, 0.15), R * g.range(0.4, 0.62), 0, 0, cracks);
    for (let i = 0; i < N; i++) {
        if (spikes.has(i) || !g.chance(0.6)) continue;
        const [x, y] = place(base[i].a, base[i].r), a = Math.atan2(y, x);
        crackFrom(g, x, y, a + g.range(-0.2, 0.2), R * g.range(0.3, 0.5), 0, 0, cracks);
    }
    // splinters of the broken floor hanging over the hole's rim, their shadows on the floor just past it
    const shards = [];
    for (let k = 0; k < 3; k++) {
        // round the left and right of the rim: one on the near side would hang in front of the core
        const a = [Math.PI * 0.95, -0.75, 0.35][k] + g.range(-0.25, 0.25), r = R * g.range(1.02, 1.2), n = g.chance(0.5) ? 4 : 5, sz = g.range(7, 8.5), rot = g.range(0, TAU), long = g.range(1.25, 1.5);
        const local = [];
        for (let i = 0; i < n; i++) {
            const t = (i / n) * TAU + g.range(-0.35, 0.35), m = sz * g.range(0.7, 1.1);
            local.push([Math.cos(t) * m * long, Math.sin(t) * m]);
        }
        // over the floor, not over a splinter of the hole, so its shadow has somewhere to fall
        let [x, y] = place(a, r);
        for (let rr = r; inPoly(P, x, y) || edgeDist(P, x, y) < 5; rr += 2) [x, y] = place(a, rr);
        shards.push({ x, y, h: g.range(13, 19), bob: g.range(2, 3), ph: g.next(), rot, local, glint: g.next() });
    }
    // every pixel of the floor round the hole: inside it or not, how far from its edge, and for the hole, how far
    // below the edge above it (the slab's cut face is the first few pixels under a far edge)
    const X = Math.ceil(R * 2), Y = Math.ceil(R * 2 * SY), W = 2 * X, H = 2 * Y, inside = new Uint8Array(W * H), dist = new Float32Array(W * H), under = new Uint8Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const x = i - X + 0.5, gy = (j - Y + 0.5) / SY, k = j * W + i;
        inside[k] = inPoly(P, x, gy) ? 1 : 0;
        dist[k] = edgeDist(P, x, gy);
    }
    for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) {
        const k = j * W + i;
        if (!inside[k]) continue;
        let t = 1;
        while (t < 24 && j - t >= 0 && inside[(j - t) * W + i]) t++;
        under[k] = t;
    }
    const at = (x, y) => {
        const i = Math.floor(x) + X, j = Math.floor(y) + Y;
        return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i;
    };
    // the floor round the hole is a pane of space shattered by the cracks: cut it into facets along them, each one
    // catching the light its own way
    const wall = new Uint8Array(W * H), reach = R * 1.05;
    for (const c of cracks) for (let i = 1; i < c.pts.length; i++) {
        const [x0, y0, s0] = c.pts[i - 1], [x1, y1, s1] = c.pts[i], sx0 = x0, sy0 = y0 * SY, sx1 = x1, sy1 = y1 * SY;
        const n = Math.max(1, Math.ceil(Math.hypot(sx1 - sx0, sy1 - sy0) * 2)), wide = Math.abs(sx1 - sx0) < Math.abs(sy1 - sy0) * 1.6;
        for (let k = 0; k <= n; k++) {
            const u = k / n, x = sx0 + (sx1 - sx0) * u, y = sy0 + (sy1 - sy0) * u, f = (s0 + (s1 - s0) * u) / reach;
            const a = at(x, y);
            if (a >= 0) wall[a] = 1;
            if (c.level === 0 && f < 0.3 && wide && at(x + 1, y) >= 0) wall[at(x + 1, y)] = 1;
        }
    }
    // the pane reaches out a little way from the hole, but never as far as the edge of this grid
    const Z = R * 0.75, OUT = R * 1.75, facet = new Int32Array(W * H).fill(-1), shine = [], pane = new Float32Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const k = j * W + i, rad = Math.hypot(i - X + 0.5, (j - Y + 0.5) / SY);
        pane[k] = inside[k] || dist[k] < 2.2 ? 0 : Math.min(Math.max(0, 1 - dist[k] / Z) ** 1.5, smooth(OUT, OUT * 0.75, rad));
    }
    for (let k0 = 0; k0 < W * H; k0++) {
        if (facet[k0] >= 0 || wall[k0] || !(pane[k0] > 0)) continue;
        const id = shine.length, stack = [k0];
        shine.push(g.next());
        facet[k0] = id;
        while (stack.length) {
            const k = stack.pop(), i = k % W, j = (k / W) | 0;
            for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const ii = i + di, jj = j + dj, kk = jj * W + ii;
                if (ii < 0 || jj < 0 || ii >= W || jj >= H || facet[kk] >= 0 || wall[kk] || !(pane[kk] > 0)) continue;
                facet[kk] = id; stack.push(kk);
            }
        }
    }
    const s = { P, cracks, shards, X, Y, inside, dist, under, at, facet, shine, pane };
    shapes.set(key, s);
    return s;
}

// light pooled on the floor: a glow squashed flat onto the ground
function floorGlow(p, x, y, r, c, k) {
    if (r < 1 || k <= 0.004) return;
    const ry = r * SY;
    for (let sy = Math.floor(y - ry); sy <= Math.ceil(y + ry); sy++)
        for (let sx = Math.floor(x - r); sx <= Math.ceil(x + r); sx++) {
            const dx = (sx + 0.5 - x) / r, dy = (sy + 0.5 - y) / ry, d = dx * dx + dy * dy;
            if (d >= 1) continue;
            const f = 1 - Math.sqrt(d);
            p.light(sx + 0.5, sy + 0.5, c, f * f * k);
        }
}

// ---- the close (Portal close and Portal shards close): the rift takes over from frame k of its loop (look "k<k>",
// at 30 a second), so its first frame is that frame, and over CLOSE seconds drinks in whatever stands on it and heals.
// Its swirl spins up and the splinters are drawn in; at SWALLOW (when Blink sink, src/blink-sink.js, has pulled the
// character under) it flares and its swirl eases back; it stays open for WAIT seconds (60 game frames); then the cracks
// over the floor knit back from their tips to the hole and the hole's torn edges grow back over it (see healOf), the
// knitting edge glowing as it goes, until the last of the seam shuts. The splinters are all in by SWALLOW, so their
// layer (Portal shards close) is only SHARDS_CLOSE long.
export const SWALLOW = 0.58;
export const WAIT = 1;
export const CLOSE = 2.6;
export const SHARDS_CLOSE = 0.8;
const HELD = { c: -1, spin: 0, flare: 0, reach: Infinity, sheen: 1, glow: 1 };
// the swirl's extra turn: it spins up while it drinks, then its extra speed (SWALLOW at the swallow) runs out over EASE
const EASE = 0.5;
const spinAt = (c) => (c < SWALLOW ? 0.5 * c * c : 0.5 * SWALLOW * SWALLOW + SWALLOW * (Math.min(c - SWALLOW, EASE) - Math.min(c - SWALLOW, EASE) ** 2 / (2 * EASE)));
function closing(c) {
    const fl = Math.exp(-(((c - SWALLOW) / 0.07) ** 2));
    return { c, spin: spinAt(c), flare: fl, reach: c < HEAL0 - 0.17 ? Infinity : 60 * (1 - smooth(HEAL0 - 0.17, HEAL0 + 0.38, c)), sheen: 1 - smooth(HEAL0 - 0.17, HEAL0 + 0.23, c), glow: 1 + 1.2 * fl };
}

// ---- healing. Each pixel of the hole gets the time its torn edge grows back over it: by its distance to that edge,
// measured mostly across the rift (along it, a gap counts ANISO times as far), so the narrow places go first (the
// splinters from their tips in, the ends) and the hole narrows to a slit down its length that zips shut from its ends
// to its widest place; noise keeps the knitting edge ragged.
const ANISO = 2.2, HEAL0 = SWALLOW + WAIT + 0.04, HEAL1 = HEAL0 + 0.56;
function healOf(shape, S) {
    if (shape.heal) return shape.heal;
    const { P, X, Y, inside, dist } = shape, W = 2 * X, H = 2 * Y, ca = STRETCH[2], sa = STRETCH[3];
    // the torn edge, a point every 0.75 ground pixels, in the rift's own frame (u along it, v across)
    const edge = [];
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
        const [ax, ay] = P[j], [bx, by] = P[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.75));
        for (let k = 0; k < n; k++) {
            const x = ax + ((bx - ax) * k) / n, y = ay + ((by - ay) * k) / n;
            edge.push(x * ca + y * sa, -x * sa + y * ca);
        }
    }
    const deep = new Float32Array(W * H), at = new Float32Array(W * H).fill(Infinity), times = [];
    let top = 0, last = -1;
    for (let k = 0; k < W * H; k++) {
        if (!inside[k]) continue;
        const x = (k % W) - X + 0.5, y = (((k / W) | 0) - Y + 0.5) / SY, u = x * ca + y * sa, v = -x * sa + y * ca;
        let best = Infinity;
        for (let e = 0; e < edge.length; e += 2) {
            const du = (u - edge[e]) * ANISO, dv = v - edge[e + 1], d = du * du + dv * dv;
            if (d < best) best = d;
        }
        deep[k] = Math.sqrt(best);
        top = Math.max(top, deep[k]);
    }
    for (let k = 0; k < W * H; k++) {
        if (!inside[k]) continue;
        const i = k % W, j = (k / W) | 0;
        deep[k] /= top;
        at[k] = HEAL0 + (HEAL1 - HEAL0) * Math.pow(deep[k], 0.85) + 0.035 * noise2(i * 0.22, j * 0.36, S + 5) + 0.012 * (rand(i, j, S, 61) - 0.5);
        times.push(at[k]);
        if (last < 0 || at[k] > at[last]) last = k;
    }
    times.sort((a, b) => a - b);
    // the black rim on the floor round the hole is torn edge for as long as the hole beside it is open: each rim pixel
    // follows the nearest pixel of the hole
    const rim = new Int32Array(W * H).fill(-1);
    for (let k = 0; k < W * H; k++) {
        if (inside[k] || dist[k] >= 2.2) continue;
        const i = k % W, j = (k / W) | 0;
        let best = Infinity;
        for (let dj = -4; dj <= 4; dj++) for (let di = -6; di <= 6; di++) {
            const ii = i + di, jj = j + dj, kk = jj * W + ii, d = di * di + (dj / SY) ** 2;
            if (ii >= 0 && jj >= 0 && ii < W && jj < H && inside[kk] && d < best) (best = d), (rim[k] = kk);
        }
    }
    return (shape.heal = { at, deep, times, rim, last, lastAt: [(last % W) - X + 0.5, ((last / W) | 0) - Y + 0.5], end: at[last], c: null, now: null });
}
// what is still open at c, the cut face under its far edges now, and the share of the hole still open
function openAt(shape, S, c) {
    const h = healOf(shape, S);
    if (h.c === c) return h.now;
    const { X, Y, inside } = shape, W = 2 * X, H = 2 * Y, open = new Uint8Array(W * H), under = new Uint8Array(W * H);
    for (let k = 0; k < W * H; k++) open[k] = inside[k] && h.at[k] > c ? 1 : 0;
    for (let i = 0; i < W; i++) for (let j = 0, t = 0; j < H; j++) {
        const k = j * W + i;
        t = open[k] ? Math.min(24, t + 1) : 0;
        under[k] = t;
    }
    let lo = 0, hi = h.times.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (h.times[m] > c) hi = m; else lo = m + 1; }
    h.c = c;
    return (h.now = { open, under, frac: (h.times.length - lo) / h.times.length });
}
// the ellipse of pixels a torn edge reaches over (2.2 ground pixels: a little thinner up and down the screen)
const RIM = [[-2, 0], [-1, 0], [1, 0], [2, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
// a pixel the edge has just grown back over: white at first, cooling down the ramp and gone; along the seam it holds
// a little longer
function knit(out, C, age, deep) {
    const life = 0.09 + 0.05 * deep;
    if (age < 0 || age > life) return;
    const u = age / life;
    out.c = u < 0.25 ? WHITE : u < 0.55 ? C[6] : C[5];
    out.a = u < 0.55 ? 1 : (1 - u) / 0.45;
    out.k = 0.25 * (1 - u);
}
const startFrame = (look) => (typeof look === "string" && /^k\d+$/.test(look) ? Number(look.slice(1)) : 0);

function setup(t, o, closes = false) {
    // t % D: the loop's last frame lands exactly on its first
    const C = fit(o.palette, 8), R = o.radius, S = o.seed, tl = closes ? startFrame(o.look) / 30 + t : t, ph = (tl % D) / D;
    return { C, R, ph, S, shape: shapeOf(R, S), core: [0, R * SY * SINK], q: closes ? closing(t) : HELD };
}

// the slab's thickness under a far edge, in screen pixels: it varies along the edge
const thick = (x, S) => 4 + Math.round(2.4 * (0.5 + 0.5 * noise2(x * 0.09, 3.3, S)));

// the hole: black torn edge on the floor, the cut face under far edges, and the void far below
function hole(p, s) {
    const { C, R, ph, S, shape, core, q } = s, { X, Y, inside, dist, at } = shape, Rv = R * 1.15, W = 2 * X;
    // healing, what is open and the cut face are this moment's
    const now = q.c >= HEAL0 - 0.05 ? openAt(shape, S, q.c) : null, h = now && shape.heal;
    const open = now ? now.open : inside, under = now ? now.under : shape.under;
    const edgeNear = (k) => {
        const i = k % W;
        for (const [di, dj] of RIM) { const ii = i + di, kk = k + dj * W + di; if (ii >= 0 && ii < W && kk >= 0 && kk < open.length && open[kk]) return true; }
        return false;
    };
    p.shade(-X, -Y, X, Y, (x, y, out) => {
        const k = at(x, y);
        if (k < 0) return;
        if (!open[k]) {
            // grown back over: the torn edge where it meets what is still open, behind it the knitting glow
            if (inside[k]) {
                if (edgeNear(k)) out.c = INK;
                else knit(out, C, q.c - h.at[k], h.deep[k]);
                return;
            }
            // ringed in black where the floor tore, for as long as the hole beside it is open
            if (dist[k] < 2.2) {
                // (a splinter's very tip, with no hole pixel near it, goes with the first to knit)
                const r = h ? h.rim[k] : -1;
                if (!h || (r >= 0 ? open[r] : q.c < HEAL0)) out.c = INK;
                else knit(out, C, q.c - (r >= 0 ? h.at[r] : HEAL0), 0);
                return;
            }
            // the shattered pane round it: each facet holds its own sheen, and a glint sweeps round once a loop
            const id = shape.facet[k];
            if (id < 0) return;
            const b = shape.shine[id], fade = shape.pane[k], ang = Math.atan2(y / SY, x);
            const sweep = Math.pow(0.5 + 0.5 * Math.cos(ang - TAU * ph), 10);
            out.l = C[5];
            out.k = (0.04 + 0.14 * b * b + 0.35 * sweep * b) * fade * q.sheen;
            return;
        }
        const t = under[k], T = thick(x, S);
        if (t <= T) {
            // the cut face of the slab: a white lip, then glassy facets slanting down, darker as they go
            const f = (t - 1) / T;
            if (t === 1) {
                const glint = 0.5 + 0.5 * Math.sin(TAU * (ph * 2 - x / 37));
                out.c = glint > 0.6 ? WHITE : C[6];
                out.k = 0.12 + 0.25 * glint;
                return;
            }
            const col = Math.floor((x + t * 0.6) / 3), shade = rand(col, S, 41);
            out.c = shade > 0.88 && f < 0.6 ? C[5] : C[clamp(Math.round(3.6 - 2.8 * f + 1.4 * (shade - 0.5)), 1, 4)];
            if (shade > 0.88 && f < 0.6) out.k = 0.12;
            return;
        }
        // the void, a floor of space far below seen through the hole: nebula and stars, three bright arms and three
        // faint ones winding in to a white core a turn a loop, and the shadow of the slab just under the far edges
        const u = (x - core[0]) / Rv, v = (y - core[1]) / SY / Rv, r = Math.hypot(u, v), a = Math.atan2(v, u);
        const z = -Math.log(Math.max(0.03, r)), phi = 3 * a + 4.4 * z - TAU * 3 * (ph + q.spin), near = Math.max(0, 1 - r);
        const c1 = 0.5 + 0.5 * Math.cos(phi), c2 = 0.5 + 0.5 * Math.cos(phi + Math.PI + 0.6 * z);
        const knot = Math.pow(Math.max(0, Math.cos(4 * z - phi / 3 + TAU * 5 * ph)), 6), fade = smooth(1.15, 0.45, r);
        const neb = 0.5 + 0.5 * noise2(u * 3.2 + 7, v * 3.2, S + 11);
        let st = 0.1 + 0.75 * neb * neb * neb + 1.6 * Math.pow(near, 2.6);
        // broad arms, several pixels across and brightest down their middle, with a hot line along them
        st += Math.pow(c1, 5) * (0.9 + 2.6 * near) * fade;
        st += Math.pow(c1, 22) * (0.6 + 3 * near) * (1 + 0.6 * knot) * fade;
        st += Math.pow(c2, 8) * (0.35 + 1 * near) * fade;
        if (r < 0.2) st += (1 - r / 0.2) * 4.5;
        // closing: it flares as it swallows, and burns brighter as it is shut in
        if (q.c >= 0) st += q.flare * 4 * (0.4 + near) + (now ? (1 - now.frac) * 2.5 : 0);
        // the slab's shadow on the space under the far edges
        const shadow = smooth(T + 7, T + 1, t);
        st *= 1 - 0.7 * shadow;
        out.c = tone(C, st / 7, x, y, 0, 0.6);
        // stars
        const sr = rand(Math.floor(x), Math.floor(y), S, 97);
        if (sr < 0.022 && r > 0.22 && shadow < 0.5) {
            const tw = Math.sin(TAU * (ph * (1 + (((sr * 1000) % 3) | 0)) + sr * 40));
            if (tw > -0.2) out.c = tw > 0.7 ? WHITE : sr < 0.008 ? C[6] : C[5];
        }
        if (r < 0.1) out.k = 0.3 * (1 - r / 0.1);
    });
}

// the cracks out over the floor, brightest by the hole; light pulses out along them
function cracks(p, s) {
    const { C, R, ph, shape, q } = s;
    for (const c of shape.cracks) {
        const pts = c.pts, dim = c.level === 1 ? 0.85 : 1, reach = R * 1.05, pos = ((ph + c.phase) % 1) * (c.L + 24) - 12;
        for (let i = 1; i < pts.length; i++) {
            const [x0, y0, s0] = pts[i - 1], [x1, y1, s1] = pts[i], sx0 = x0, sy0 = y0 * SY, sx1 = x1, sy1 = y1 * SY;
            const n = Math.max(1, Math.ceil(Math.hypot(sx1 - sx0, sy1 - sy0) * 2));
            for (let k = 0; k <= n; k++) {
                const u = k / n, x = sx0 + (sx1 - sx0) * u, y = sy0 + (sy1 - sy0) * u, sAt = s0 + (s1 - s0) * u;
                const kk = shape.at(x, y);
                if ((kk >= 0 && shape.inside[kk]) || sAt > q.reach || q.reach <= 0) continue;
                // closing, the cracks knit back from their tips to the hole, a bright bead at the knitting end
                const f = clamp(sAt / reach), pulse = Math.exp(-(((sAt - pos) / 5) ** 2)), bead = q.reach < Infinity ? Math.exp(-(((sAt - q.reach) / 4) ** 2)) : 0;
                const I = (0.3 + 0.55 * (1 - f) + 0.7 * pulse + 0.9 * q.flare + 0.8 * bead) * dim, a = Math.max(smooth(1.02, 0.7, f), bead);
                if (a <= 0) continue;
                p.dot(x, y, I > 0.95 ? WHITE : I > 0.7 ? C[6] : I > 0.48 ? C[5] : I > 0.3 ? C[4] : C[3], a);
                // the first stretch of a long crack is two pixels wide where it runs up and down the screen
                if (c.level === 0 && f < 0.3 && Math.abs(sx1 - sx0) < Math.abs(sy1 - sy0) * 1.6) p.dot(x + 1, y, I > 0.7 ? C[6] : C[5], a);
                if ((k & 1) === 0) p.light(x, y, C[5], (0.05 + 0.3 * pulse) * (1 - f) * dim);
            }
        }
    }
}

// where a splinter hangs at this moment: bobbing, and turning a little
const TIP = 0.85;
// Closing, each is drawn in after the one before: it swings round with the swirl as it falls, shrinking and spinning
// faster, and is gone (in) before the rift swallows. pull runs 0 to 1 over its flight.
const pullOf = (i, c) => (c < 0 ? 0 : clamp((c - (0.06 + 0.07 * i)) / 0.38));
function shardAt(sh, i, ph, q) {
    const w = TAU * (ph + sh.ph), pull = pullOf(i, q.c), e = ease.inCubic(pull);
    const a0 = Math.atan2(sh.y, sh.x), r0 = Math.hypot(sh.x, sh.y), an = a0 + 1.2 * e, rr = r0 * (1 - e);
    const h = (sh.h + sh.bob * Math.sin(w)) * (1 - e) + 2 * e, rot = sh.rot + 0.25 * Math.sin(w + 1.3) + 7 * pull * pull, size = 1 - 0.85 * e;
    const cs = Math.cos(rot) * size, sn = Math.sin(rot) * size;
    // tipped a little towards us in the air, not lying flat, so only a little squashed
    const gx = Math.cos(an) * rr, gy = Math.sin(an) * rr * SY, pts = sh.local.map(([lx, ly]) => [gx + lx * cs - ly * sn * TIP, gy - h + lx * sn + ly * cs * TIP]);
    return { w, h, gx, gy, pts, half: Math.max(...pts.map(([x]) => Math.abs(x - gx))), pull, e, in: pull >= 1 };
}

// A pixel of shadow: it takes away the light already pooled there as well, or the glow added over a half-dark pixel
// would come out brighter than the floor round it. Drawn after all the light.
function shadowPx(p, x, y, a) {
    const sx = p.cellX(x, y), sy = p.cellY(x, y), i = (sy - p.oy) * p.w + (sx - p.ox);
    if (sx < p.ox || sy < p.oy || sx >= p.ox + p.w || sy >= p.oy + p.h) return;
    const l = p.L[i], k = 1 - a;
    if (l) p.L[i] = (l & 0xff000000) | ((((l >>> 16) & 255) * k) << 16) | ((((l >>> 8) & 255) * k) << 8) | ((l & 255) * k);
    p.blend(x, y, 0xff000000, a);
}

// the splinters' shadows on the floor (not on the void), a little smaller and fainter the higher they bob
function shardShadows(p, s) {
    const { ph, shape, q } = s;
    shape.shards.forEach((sh, i) => {
        const { h, gx, gy, half, e, in: gone } = shardAt(sh, i, ph, q), k = shape.at(gx, gy);
        if (gone || k < 0 || shape.inside[k] || shape.dist[k] < 2.5) return;
        const sr = Math.max(3, half * 0.85 - (h - sh.h) * 0.3), a = (0.5 - (h - sh.h) * 0.03) * (1 - e);
        for (let yy = -1; yy <= 1; yy++) for (let xx = -Math.ceil(sr); xx <= Math.ceil(sr); xx++)
            if ((xx / sr) ** 2 + yy * yy * 0.45 < 1) shadowPx(p, gx + xx, gy + yy, a);
    });
}

// the splinters themselves: a lit facet and a darker one, white along the edges facing the top left and a dark line
// along the others so they hold up against the stars; a glint comes round once a loop
function shardBodies(p, s) {
    const { C, ph, shape, q } = s;
    shape.shards.forEach((sh, i) => {
        const { w, h, gx, gy, pts, pull, in: gone } = shardAt(sh, i, ph, q);
        if (gone) {
            // a wink of white where it went in
            const k = 1 - (q.c - (0.44 + 0.07 * i)) / 0.12;
            if (k > 0 && k <= 1) sparkle(p, 0, -2, 1 + 3 * k, C[6], C[5], 0.4 * k);
            return;
        }
        // falling, a streak of light behind it
        if (pull > 0.05) {
            const back = shardAt(sh, i, ph, { ...q, c: q.c - 0.06 });
            p.line(back.gx, back.gy - back.h, gx, gy - h, C[5], 0.8);
        }
        const glint = Math.max(Math.max(0, Math.sin(w + sh.glint * TAU)) ** 6, pull > 0.6 ? 1 : 0);
        p.poly(pts, C[glint > 0.5 ? 7 : 6]);
        p.poly([pts[0], pts[1], pts[2]], glint > 0.5 ? C[5] : C[4]);
        for (let i = 0; i < pts.length; i++) {
            const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
            p.line(ax, ay, bx, by, bx - ax + (ay - by) > 0 ? WHITE : C[3]);
        }
        p.glow(gx, gy - h, 9, C[6], 0.14 + 0.4 * glint);
    });
}

// how much light the rift gives: all of it held; closing, it flares as it swallows and dims as it is shut in
function lightOf(s) {
    const { S, shape, q } = s;
    return q.glow * (q.c >= HEAL0 - 0.05 ? Math.sqrt(openAt(shape, S, q.c).frac) : 1);
}

function back(p, s) {
    const { C, R, ph } = s, pulse = 0.85 + 0.15 * Math.sin(ph * TAU * 2), k = lightOf(s);
    // light welling up out of the hole onto the floor round it
    floorGlow(p, 0, 0, R * 1.9, C[4], 0.12 * pulse * k);
    floorGlow(p, 0, 0, R * 1.25, C[5], 0.08 * pulse * k);
}

function front(p, s) {
    const { C, R, ph, core, q } = s, pulse = 0.85 + 0.15 * Math.sin(ph * TAU * 2), k = lightOf(s);
    hole(p, s);
    cracks(p, s);
    // the core's light, rising out of the deep
    if (k > 0.01) {
        p.glow(core[0], core[1], R * 0.45, C[6], 0.35 * pulse * k);
        p.glow(core[0], core[1], 7, WHITE, 0.5 * Math.min(1, k));
        floorGlow(p, 0, 0, R * 0.95, C[5], 0.1 * pulse * k);
    }
    shardShadows(p, s);
    if (q.c >= 0) sealed(p, s);
}

// the seam's last stitch: a wink of light where it shut
function sealed(p, s) {
    const { C, S, shape, q } = s, h = healOf(shape, S), c = q.c - h.end;
    if (c < 0 || c > 0.24) return;
    const k = c / 0.24, [x, y] = h.lastAt;
    flare(p, x, y, 12 * Math.pow(1 - k, 1.5) + 1, 1 - k, C);
    p.glow(x, y, 18, C[6], 0.6 * (1 - k));
    if (k < 0.5) sparkle(p, x, y, 2, C[6], C[5], 0.3 * (1 - k * 2));
}

export function drawBack(p, t, o) {
    back(p, setup(t, o));
}

export function draw(p, t, o) {
    front(p, setup(t, o));
}

// a pure function of time: nothing to step
export function create() {
    return { update() {}, drawBack, draw };
}

// Portal shards (src/portal-shards.js) draws the splinters on a layer of their own, above the characters, on the
// same clock and seed as the floor that holds their shadows
export function drawShards(p, t, o) {
    shardBodies(p, setup(t, o));
}

// the close, t the time since the hand-over: Portal close (src/portal-close.js) and Portal shards close
export function drawCloseBack(p, t, o) {
    back(p, setup(t, o, true));
}
export function drawClose(p, t, o) {
    front(p, setup(t, o, true));
}
export function drawShardsClose(p, t, o) {
    shardBodies(p, setup(t, o, true));
}
