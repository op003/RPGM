// Top-down adaptation of upstream Tesla coil (src/fx/lightning/tesla-coil.js in pixelfx 0.3.0, MIT). Upstream is a machine
// seen side-on: a copper coil under a steel torus, arcs lashing out into the air, zaps down to a floor line. Here the
// machine is gone and its discharge lies on the ground plane: one bright point in the middle, spokes running out from it
// and rings joining them into a round net, a circle on the floor that shows as an oval SY as deep as it is wide. The
// volleys, the flicker of an arc over its life, the corona, the zaps that land in a spray of sparks and the pool of light
// are upstream's. Every bolt is built on the floor and then laid onto the tilt (bend), so its jags and forks foreshorten
// with the ground; sparks fly in three dimensions and bounce where they land. The effect comes in three parts (o.part):
// "in" runs out from the point and closes the rim, "hold" is a seamless loop kept up for as long as the game wants the
// net, and "out" drains back into the point and pops. Each is a pure function of its time.
// The arcs and the way they are inked follow Sprite Fusion's open-source lightning and energy orb
// (https://www.spritefusion.com/pixel-art-vfx/lightning), MIT License, Copyright (c) 2026 Hugo Duprez.
import { fit, clamp, rng, hex, TAU } from "../vendor/src/core/index.js";
import { zigzag, stroke, crackle, flight, spark, bend } from "../vendor/src/fx/lightning/_lib.js";

// The ground's tilt, as in every other floor effect of the game.
const SY = 0.6;
// The parts: in and out are recorded at 30 fps, the hold at 20. Frame numbers below are in each part's own rate.
export const IN_FPS = 30, HOLD_FPS = 20, IN = 16 / IN_FPS, HOLD = 2, OUT = 16 / IN_FPS, N = HOLD * HOLD_FPS;
/** Where each part starts on the effect's clock, and how long it lasts or loops. */
export const PARTS = { in: { start: 0, seconds: IN }, hold: { start: IN, loop: HOLD }, out: { start: IN + HOLD, seconds: OUT } };

// Gold to the very core: nothing here is white, or the bolts would read as plain lightning, and on a bright floor the
// game's additive layer would wash them out altogether.
export const GOLD = ["#241005", "#5e2c08", "#a8580b", "#e08a10", "#ffb81a", "#ffd23c", "#ffe67a", "#fff3b0"];
export const SPARKS = ["#fff3b0", "#ffe67a", "#ffc02e", "#e8861a"];
// An arc's brightness over the frames it lives: struck, flickered, re-struck, gone.
const FL = [1, 0.7, 0.95, 0.55, 0.85, 0.45, 0.7, 0.35];

export const meta = {
    name: "Electric net", duration: IN, loop: false, fps: IN_FPS,
    size: [300, 204], origin: [150, 108],
    options: { palette: GOLD, sparks: SPARKS, seed: 7, part: "in" },
};

// A look: the net's radius on the floor, its spokes, its rings as shares of the radius, how thick the bolts are drawn.
const FULL = { R: 110, spokes: 12, rings: [0.36, 0.68, 1], s: 0.5, sparks: 12 };

const ageOf = (f, f0) => (((f - f0) % N) + N) % N;
const flat = (x, z) => [x, z * SY];

// The net: nodes where spokes cross rings, nudged a little off a perfect web, and the edges between them.
function weave(seed, look) {
    const r = rng(seed, 1), { R, spokes: S, rings } = look, K = rings.length, a0 = r.range(0, TAU), angle = [], rad = [], edges = [];
    for (let i = 0; i < S; i++) {
        angle.push(a0 + ((i + r.range(-0.2, 0.2)) / S) * TAU);
        // the rim stays true: the circle is the shape that has to read
        rad.push(rings.map((q, k) => R * (k === K - 1 ? 1 : q * r.range(0.92, 1.08))));
    }
    const node = (i, k) => (k < 0 ? [0, 0] : [Math.cos(angle[i]) * rad[i][k], Math.sin(angle[i]) * rad[i][k]]);
    const spoke = [], ring = [];
    for (let i = 0; i < S; i++) {
        spoke.push([]);
        ring.push([]);
        for (let k = 0; k < K; k++) {
            const [x0, z0] = node(i, k - 1), [x1, z1] = node(i, k), id = edges.length;
            edges.push({ id, x0, z0, x1, z1 });
            spoke[i].push(id);
        }
    }
    for (let i = 0; i < S; i++)
        for (let k = 0; k < K; k++) {
            const j = (i + 1) % S, a1 = angle[j] + (j === 0 ? TAU : 0), id = edges.length;
            edges.push({ id, a0: angle[i], a1, r0: rad[i][k], r1: rad[j][k], L: (a1 - angle[i]) * (rad[i][k] + rad[j][k]) * 0.5 });
            ring[i].push(id);
        }
    // arcs that jump a cell of the web: only ever struck, never part of the standing threads, so the web stays clean
    const threads = edges.slice(), cross = [];
    for (let i = 0; i < S; i++) {
        cross.push([]);
        for (let k = 0; k < K - 1; k++)
            for (const j of [(i + 1) % S, (i - 1 + S) % S]) {
                const [x0, z0] = node(i, k), [x1, z1] = node(j, k + 1), id = edges.length;
                edges.push({ id, x0, z0, x1, z1 });
                cross[i].push(id);
            }
    }
    return { S, K, node, edges, threads, spoke, ring, cross };
}

// An edge's bolt, on the tilted floor. Rings are drawn unrolled and wrapped back round the circle, so they follow it.
function bolt(e, r, forks = 0.55) {
    if (e.L === undefined) return bend(zigzag(r, e.x0, e.z0, e.x1, e.z1, 0.24, forks), flat);
    return bend(zigzag(r, 0, 0, e.L, 0, 0.17, forks), (u, v) => {
        const q = u / e.L, g = e.a0 + (e.a1 - e.a0) * q, rr = e.r0 + (e.r1 - e.r0) * q + v;
        return [Math.cos(g) * rr, Math.sin(g) * rr * SY];
    });
}

// The hold's events, frame by frame. A volley fires down a few spokes from the middle, and at each ring the charge runs
// off sideways along it, so the light travels through the net instead of blinking at random. Three zaps land on the rim.
function plan(seed, W) {
    const r = rng(seed, 2), lit = [], { S, K, spoke, ring, cross } = W;
    const run = (i, f0) => {
        for (let k = 0; k < K; k++) {
            lit.push({ id: spoke[i][k], f0: f0 + k, len: r.int(3, 6) });
            if (k < K - 1 && r.chance(0.6)) lit.push({ id: r.pick(cross[i]), f0: f0 + k + 1, len: r.int(3, 5) });
            const spread = r.int(1, 3);
            for (let s = 0; s < spread; s++) {
                lit.push({ id: ring[(i + s) % S][k], f0: f0 + k + 1 + s, len: r.int(3, 5) });
                lit.push({ id: ring[(i - 1 - s + S * 2) % S][k], f0: f0 + k + 1 + s, len: r.int(3, 5) });
            }
        }
    };
    for (const [v, n] of [[0, 4], [7, 3], [13, 4], [20, 3], [27, 4], [33, 3]]) {
        const from = r.int(0, S - 1), step = Math.floor(S / n);
        for (let j = 0; j < n; j++) run((from + j * step + r.int(0, 1)) % S, v + j * r.int(0, 2));
    }
    const zaps = [4, 17, 31].map((f0) => ({ f0, i: r.int(0, S - 1) }));
    return { lit, zaps };
}

// Upstream's p.glow is round; the light of something lying on the floor is an oval.
export function glowOval(p, x, y, rx, ry, c, k) {
    if (k <= 0.004) return;
    const cx = p.toX(x, y), cy = p.toY(x, y);
    for (let sy = Math.floor(cy - ry); sy <= Math.ceil(cy + ry); sy++) {
        const dy = (sy + 0.5 - cy) / ry;
        for (let sx = Math.floor(cx - rx); sx <= Math.ceil(cx + rx); sx++) {
            const dx = (sx + 0.5 - cx) / rx, d = dx * dx + dy * dy;
            if (d >= 1) continue;
            const f = 1 - Math.sqrt(d);
            p.add(sx, sy, c, f * f * k);
        }
    }
}

// The net standing between discharges: the air along every edge stays lit, a thin thread of light, drifting every few frames.
function threads(p, W, C, seed, f, k) {
    if (k <= 0.01) return;
    const beat = Math.floor(f / 4);
    for (const e of W.threads) {
        const pts = bolt(e, rng(seed, 31, e.id, beat), 0).paths[0].pts;
        for (let i = 0; i < pts.length - 1; i++) {
            const [ax, ay] = pts[i], [bx, by] = pts[i + 1], l = Math.max(1, Math.hypot(bx - ax, by - ay));
            for (let d = 0; d <= l; d++) {
                const x = ax + ((bx - ax) * d) / l, y = ay + ((by - ay) * d) / l;
                p.add(Math.round(p.toX(x, y)), Math.round(p.toY(x, y)), C[3], 0.42 * k);
            }
        }
    }
}

// The point everything leaves from: a gold-hot bead, a corona crawling round it, short streamers hissing off.
function hub(p, C, seed, f, k, look) {
    if (k <= 0.01) return;
    const rc = rng(seed, 9, f), pulse = 0.75 + 0.25 * rc.next();
    glowOval(p, 0, 0, 34 * k, 34 * k * SY, C[4], 0.5 * pulse);
    p.glow(0, -2, 20 * k, C[4], 0.45 * pulse);
    for (let i = 0; i < 5; i++) {
        const a = rc.range(0, TAU), d = rc.range(5, 8), x = Math.cos(a) * d * k, y = Math.sin(a) * d * SY * k - 2;
        p.px(x, y, rc.chance(0.3) ? C[5] : C[3]);
    }
    for (let i = 0; i < 3; i++) {
        const a = rc.range(0, TAU), l = rc.range(8, 16) * k, b = zigzag(rc, 0, 0, Math.cos(a) * l, Math.sin(a) * l, 0.4, 0.4);
        crackle(p, bend(b, (x, z) => [x, z * SY - 2]), rc.range(0.4, 0.7), C, 0.25);
    }
    p.circle(0, -2, 3.2 * k, C[4]);
    p.circle(0, -2, 2.2 * k, C[6]);
    p.circle(0, -2, 1.3 * k, C[7]);
}

// Where a zap lands: a flat flash on the floor and a bead of light.
function flash(p, C, x, y, k) {
    p.ellipse(x, y, 5 * k + 2, (5 * k + 2) * SY, C[3]);
    p.ellipse(x, y, 4 * k + 1, (4 * k + 1) * SY, C[5]);
    p.ellipse(x, y, 2.5 * k, 2.5 * k * SY, C[7]);
    glowOval(p, x, y, 34, 34 * SY, C[4], 0.55 * k);
}

// Sparks thrown off a spot on the floor, in three dimensions: out across the ground and up, bouncing where they land.
function sprayAt(p, S, x, z, seed, salt, age, count, lives = [0.3, 0.6]) {
    if (age < 0) return;
    for (let j = 0; j < count; j++) {
        const r = rng(seed, 51, salt, j), life = r.range(lives[0], lives[1]);
        if (age >= life) continue;
        const a = r.range(0, TAU), ux = Math.cos(a), uz = Math.sin(a), [d, y, vd, vy] = flight(0, 0, r.range(30, 110), -r.range(60, 150), age, { floor: 0 });
        spark(p, x + ux * d, (z + uz * d) * SY + y, ux * vd, uz * vd * SY + vy, 1 - age / life, S);
    }
}

/** The effect's create() for a look, so a smaller net can share all of this. */
export const build = (look) => function create(o) {
    const part = PARTS[o.part] ? o.part : "in", C = fit(o.palette, 8), S = o.sparks.map(hex), seed = o.seed, W = weave(seed, look), { R, s } = look;
    const { lit, zaps } = plan(seed, W), { edges, spoke, ring, K } = W;
    const draws = {
        // the charge runs out down every spoke, each ring catching as it passes, and the rim closes in a bright frame
        in(p, t) {
            const f = Math.floor(t * IN_FPS + 1e-6), up = clamp(f / 8);
            glowOval(p, 0, 0, R * 1.1 * up, R * 1.1 * SY * up, C[3], 0.3 * up);
            threads(p, W, C, seed, f, clamp((f - 7) / 6));
            for (let i = 0; i < W.S; i++) {
                const late = i % 3;
                for (let k = 0; k < K; k++) {
                    const age = f - (k * 2 + late), e = edges[spoke[i][k]];
                    if (age >= 0 && age < 8) stroke(p, bolt(e, rng(seed, 21, e.id, f)), FL[age], C, s, { light: 0.3, hero: age === 0 && k === K - 1 });
                    const age2 = f - (k * 2 + 2 + late + (i % 2)), e2 = edges[ring[i][k]];
                    if (age2 >= 0 && age2 < 7) stroke(p, bolt(e2, rng(seed, 22, e2.id, f)), k === K - 1 && age2 < 2 ? 1 : FL[age2], C, s, { light: 0.3, hero: k === K - 1 && age2 === 0 });
                }
            }
            hub(p, C, seed, f, clamp(0.6 + f / 3), look);
            if (f < 2) p.glow(0, -2, 40, C[6], 0.7 - f * 0.25);
            for (let i = 0; i < W.S; i++) {
                const [x, z] = W.node(i, K - 1);
                sprayAt(p, S, x, z, seed, 900 + i, t - (K * 2 + 2) / IN_FPS, 2);
            }
        },
        // volleys through the net, zaps to the rim, the threads and the pool of light under it all
        hold(p, t) {
            const f = Math.floor(t * HOLD_FPS + 1e-6) % N, live = lit.filter((l) => ageOf(f, l.f0) < l.len);
            let act = 0;
            for (const l of live) act += FL[ageOf(f, l.f0)];
            for (const z of zaps) if (ageOf(f, z.f0) < 4) act += 6;
            act = Math.min(1, act / 26);
            glowOval(p, 0, 0, R * 1.1, R * 1.1 * SY, C[3], 0.2 + 0.16 * act);
            threads(p, W, C, seed, f, 1);
            for (const l of live) {
                const age = ageOf(f, l.f0), e = edges[l.id], k = FL[age];
                stroke(p, bolt(e, rng(seed, 21, l.f0, l.id, f)), k, C, s, { light: 0.3 });
                if (e.L === undefined && age === 0) {
                    const [x, y] = flat(e.x1, e.z1);
                    p.glow(x, y, 8, C[5], 0.5);
                }
            }
            for (const z of zaps) {
                const age = ageOf(f, z.f0), [x, zz] = W.node(z.i, K - 1), [fx, fy] = flat(x, zz);
                if (age < 4) {
                    const k = [1, 0.7, 0.9, 0.5][age], b = bend(zigzag(rng(seed, 41, z.f0, f), 0, 0, x, zz, 0.16, 0.6), flat);
                    stroke(p, b, k, C, 0.8, { hero: age === 0, light: 0.45 });
                    flash(p, C, fx, fy, k);
                }
                sprayAt(p, S, x, zz, seed, z.f0, ((t - z.f0 / HOLD_FPS + HOLD * 2) % HOLD), look.sparks);
            }
            hub(p, C, seed, f, 1, look);
        },
        // the rim lets go first and the charge drains back down the spokes into the point, which pops and is gone
        out(p, t) {
            const f = Math.floor(t * IN_FPS + 1e-6), gone = clamp(f / 9);
            glowOval(p, 0, 0, R * 1.1 * (1 - gone), R * 1.1 * SY * (1 - gone), C[3], 0.26 * (1 - gone));
            threads(p, W, C, seed, f, 1 - clamp(f / 5));
            for (let k = 0; k < K; k++) {
                const start = (K - 1 - k) * 2;
                for (let i = 0; i < W.S; i++) {
                    const age = f - start - (i % 2), e = edges[ring[i][k]], e2 = edges[spoke[i][k]];
                    if (age >= 0 && age < 4 && i % 2 === k % 2) stroke(p, bolt(e, rng(seed, 23, e.id, f)), FL[age + 2], C, s, { light: 0.25 });
                    const age2 = f - start - 1 - (i % 3);
                    if (age2 >= 0 && age2 < 4) stroke(p, bolt(e2, rng(seed, 24, e2.id, f)), FL[age2 + 1], C, s, { light: 0.25 });
                }
            }
            const POP = 9;
            if (f < POP) hub(p, C, seed, f, 1 - f / (POP * 2.5), look);
            else if (f < POP + 2) (p.glow(0, -2, 34, C[6], 0.8 - (f - POP) * 0.35), p.circle(0, -2, 4 - (f - POP) * 1.5, C[7]));
            // the last sparks must be out by the end of the part, or they would vanish in mid-air
            if (f >= POP) sprayAt(p, S, 0, 0, seed, 950, t - POP / IN_FPS, 10, [0.1, OUT - POP / IN_FPS - 0.06]);
        },
    };
    return { update() {}, draw(p, t) { draws[part](p, t); } };
};

export const create = build(FULL);
