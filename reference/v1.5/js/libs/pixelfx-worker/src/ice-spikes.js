// Top-down adaptation of upstream Ice spikes (src/fx/ice/ice-spikes.js, MIT). Upstream stands flat blades on one floor
// line, seen side-on. Here each blade is a pyramid rooted on the ground plane, so its foot is an oval, its near faces
// show, a blade leaning at the viewer is foreshortened and one leaning away looks taller; blades are drawn far to near
// and cast a shadow across the floor. The frost line becomes veins racing out over a frosted oval, the blades burst up
// behind them from the middle outward, and debris lands all round (GroundBits, GroundPanes). The effect comes in three
// parts (o.part): "in" erupts and settles; "hold" is a pure function of its phase, looped for as long as the game
// keeps the spikes standing; "out" flashes white and shatters at once, starting from the hold's phase 0.
// The eruption recipe (a frost line racing ahead, each spike punching up white with a spray of shards, a puff
// and a glint, the floor frosting behind) is adapted from Sprite Fusion's open-source ice
// (https://www.spritefusion.com/pixel-art-vfx/ice), MIT License, Copyright (c) 2026 Hugo Duprez.
import { Particles, Lights, P, B, Rng, fit, sparkle, cycle, clamp, smooth, seg, ease, rand, noise2, red, green, blue, rgb, TAU, WHITE } from "../vendor/src/core/index.js";
import { endBy, splitPoly, fractures, glassPoly } from "../vendor/src/fx/ice/_lib.js";
import { GroundBits, GroundPanes } from "./freeze.js";

// The ground's tilt: an oval on the floor is SY as deep as it is wide. Heights stay full size, like the game's sprites.
const SY = 0.6;
// in: the frost runs out and the blades rise behind it; IN and the out part fit the game's 30-recorded, 60-played frames
const START = 0, RUN = 0.5, POP = 0.14, IN = 46 / 30;
// hold
const HOLD = 2;
// out, from hold phase 0: no build-up, the game ends the spikes when it ends them, so a white frame and they burst
const OUT_AT = IN + HOLD, FLASH = OUT_AT, BREAK = OUT_AT + 1 / 30, END = OUT_AT + 47 / 30;
const MELT = [BREAK + 0.45, END - 0.1];
/** Where each part starts on the effect's clock, and how long it lasts or loops. */
export const PARTS = { in: { start: 0, seconds: IN }, hold: { start: IN, loop: HOLD }, out: { start: OUT_AT, seconds: END - OUT_AT } };

export const meta = {
    name: "Ice spikes", duration: IN, loop: false, fps: 30,
    size: [216, 176], origin: [108, 118],
    options: { palette: ["#151a3d", "#212f6b", "#2c58aa", "#3a8bd8", "#62c8f4", "#a6ecff", "#dcfbff", "#ffffff"], height: 76, seed: 3, part: "in" },
};

// How far out the blades go as a share of the height, and how many spots each one tries before keeping the emptiest.
const SPREAD = 0.72, TRIES = 14;
// A look: how many blades stand on the oval and how many of them are tall, both up to the seed; the heights of the tall
// ones and of the rest as shares of the height, and their foot radius as a share of their own height, between foot[0]
// and foot[1] px; light, how bright the blades are lit up; glint, the height share from which a tip catches the light;
// quiet, nothing thrown off the floor, so any frame can stand still; shaped, the frost takes its seed's outline.
const SPIKES = { blades: [16, 24], tall: [3, 5], tallH: [0.5, 0.64], tallFoot: 0.27, restH: [0.2, 0.44], restFoot: 0.29, foot: [3.6, 14], light: 1, glint: 0.3 };
// Where the light comes from on (x, z, up): upper left and high, so left faces are lit and right faces are deep.
const LIGHT = [-0.62, -0.2, 0.76];
const SIDES = 5;
const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
/** A ramp shifted the way a sprite's tone [r, g, b] shifts it, so a recording carries the color and needs no filter in play. */
export const tinted = (C, tint) => (tint ? C.map((c) => rgb(clamp(red(c) + tint[0], 0, 255), clamp(green(c) + tint[1], 0, 255), clamp(blue(c) + tint[2], 0, 255))) : C);
/**
 * The ragged edge of a patch of ground as a share of its radius at angle g. Effects that turn into one another on the
 * same spot (Puddle, Ice frost, Ice crust) share it by sharing a seed, so the edge stays put as one becomes the next.
 */
export function outline(seed) {
    const p3 = rand(seed, 41) * TAU, p5 = rand(seed, 42) * TAU, p11 = rand(seed, 43) * TAU;
    return (g) => 1 + 0.07 * Math.sin(3 * g + p3) + 0.05 * Math.sin(5 * g + p5) + 0.03 * Math.sin(11 * g + p11);
}

// The blades spread evenly over the oval, none of them owning the middle: the tall ones go round it first, then each of
// the others takes the spot furthest from those taken, as seen on screen. They open like a flower: the further out a
// blade stands the shorter it is and the further it leans out, from nearly upright to lying well over at the rim.
function crown(R, H, look) {
    const list = [];
    const add = (x, z, h, foot, lean) => {
        const d = Math.hypot(x, z) || 1, a0 = R.range(0, TAU), lx = (x / d) * lean + R.range(-0.05, 0.05) * h, lz = (z / d) * lean;
        const corners = Array.from({ length: SIDES }, (_, i) => {
            const a = a0 + ((i + R.range(-0.24, 0.24)) / SIDES) * TAU, r = foot * R.range(0.82, 1.16);
            return [Math.cos(a) * r, Math.sin(a) * r];
        });
        // each face's brightness from its normal, and where a lighter facet cuts across it
        const tones = corners.map((c, i) => {
            const e = corners[(i + 1) % SIDES], ex = e[0] - c[0], ez = e[1] - c[1], ux = lx - c[0], uz = lz - c[1];
            const nx = ez * h, nz = -ex * h, nh = ex * uz - ez * ux, l = Math.hypot(nx, nz, nh) || 1;
            return clamp(Math.round(2.7 + (3.5 * (nx * LIGHT[0] + nz * LIGHT[1] + nh * LIGHT[2])) / l), 1, 6);
        });
        list.push({ x, z, h, d: Math.hypot(x, z), lx, lz, corners, tones, cut: R.range(-0.35, 0.25), jag: R.range(0.3, 0.62), phase: R.range(0.08, 0.78), up: false });
    };
    const far = H * SPREAD, a0 = R.range(0, TAU), splay = (out) => 0.08 + 0.8 * out, blades = R.int(...look.blades), tall = R.int(...look.tall);
    for (let i = 0; i < tall; i++) {
        const a = a0 + ((i + R.range(-0.2, 0.2)) / tall) * TAU, d = far * R.range(0.38, 0.62), h = H * R.range(...look.tallH);
        add(Math.cos(a) * d, Math.sin(a) * d, h, clamp(h * look.tallFoot, ...look.foot), h * splay(d / far) * R.range(0.9, 1.1));
    }
    for (let i = tall; i < blades; i++) {
        let spot = null, room = -1;
        for (let k = 0; k < TRIES; k++) {
            const a = R.range(0, TAU), d = far * Math.sqrt(R.next()), x = Math.cos(a) * d, z = Math.sin(a) * d;
            const gap = list.reduce((m, b) => Math.min(m, Math.hypot(x - b.x, (z - b.z) * SY)), Infinity);
            if (gap > room) (spot = [x, z]), (room = gap);
        }
        const [x, z] = spot, out = Math.hypot(x, z) / far, h = H * R.range(...look.restH) * (1 - 0.5 * out * out);
        add(x, z, h, clamp(h * look.restFoot, ...look.foot), h * splay(out));
    }
    return list.sort((a, b) => a.z - b.z);
}

// One pyramid: F its foot corners on screen, T its tip. Only the faces turned to us are drawn, each its own tone, with a
// lighter facet cut across it, pale ridges where faces meet, a frosted foot, a white tip and a dark rim round the
// silhouette. Returns its pixels as x, y, height up the blade (-1 on the rim), length to the tip, color, whether a glint shows.
function raster(b, F, T, C, dim) {
    const n = F.length, faces = [], px = [], K = (i) => C[clamp(i - dim, 0, C.length - 1)];
    for (let i = 0; i < n; i++) {
        const A = F[i], E = F[(i + 1) % n], w = cross(A, E, T);
        if (w > 0.01) faces.push({ A, E, w, i, L: Math.hypot(E[0] - T[0], E[1] - T[1]) || 1 });
    }
    if (!faces.length) return px;
    let x0 = T[0], x1 = T[0], y0 = T[1], y1 = T[1];
    for (const [x, y] of F) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y));
    x0 = Math.floor(x0) - 1; y0 = Math.floor(y0) - 1;
    const W = Math.ceil(x1) + 2 - x0, H = Math.ceil(y1) + 2 - y0, mask = new Uint8Array(W * H), wa = new Float32Array(W * H), we = new Float32Array(W * H);
    const q = [0, 0], len = Math.max(1, y1 - T[1]), tip = 1 - Math.min(0.3, 5 / len);
    for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
            q[0] = x + x0; q[1] = y + y0;
            for (let i = 0; i < faces.length; i++) {
                const f = faces[i], wA = cross(f.E, T, q) / f.w, wE = cross(T, f.A, q) / f.w;
                if (wA < -0.001 || wE < -0.001 || wA + wE > 1.001) continue;
                mask[y * W + x] = i + 1; wa[y * W + x] = wA; we[y * W + x] = wE;
                break;
            }
        }
    for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
            const i = y * W + x, X = x + x0, Y = y + y0;
            if (!mask[i]) {
                if ((x > 0 && mask[i - 1]) || (x < W - 1 && mask[i + 1]) || (y > 0 && mask[i - W]) || (y < H - 1 && mask[i + W])) px.push(X, Y, -1, len, K(0), 0);
                continue;
            }
            const f = faces[mask[i] - 1], wA = wa[i], wE = we[i], u = 1 - wA - wE, tone = b.tones[f.i], grain = ((X * 73856093) ^ (Y * 19349663)) % 997;
            let c;
            if (u > tip) c = WHITE;
            // ridge: the edge this face shares with the next one round
            else if (wA * f.w < 0.75 * f.L) c = tone > 3 ? K(6) : K(4);
            else if (u * len < 3.5 ? grain < 330 : tone > 3 && grain < 24) c = K(u * len < 3.5 ? 6 : 7);
            else c = K(tone + ((wE - wA) / Math.max(0.001, wA + wE) < b.cut + (u > b.jag ? 0.4 : 0) ? 1 : 0) + (u < 0.14 ? 1 : 0));
            px.push(X, Y, u, len, c, tone > 2 ? 1 : 0);
        }
    return px;
}
function blit(p, px, C, white, glint) {
    for (let i = 0; i < px.length; i += 6) {
        const u = px[i + 2];
        let c = px[i + 4];
        if (u >= 0 && white) c = WHITE;
        else if (u >= 0 && glint >= 0 && px[i + 5]) {
            const g = Math.abs(u - glint) * px[i + 3];
            if (g < 0.8) c = WHITE;
            else if (g < 1.8) c = C[6];
        }
        p.dot(px[i], px[i + 1], c);
    }
}

/** The effect's create() for a look. */
export const build = (look) => function create(o) {
    const part = PARTS[o.part] ? o.part : "in", C = tinted(fit(o.palette, 8), o.tint), R = new Rng(o.seed), H = o.height, REACH = H * 0.86, RF = H * 0.8;
    const ps = new Particles({ rng: R, sparks: [C[7], C[6], C[5], C[4]], haze: C[5] });
    const bits = new GroundBits(), lights = new Lights();
    const splinter = (x, y, floor, vx, vz, n) => {
        for (let i = 0; i < n; i++) bits.add({ kind: B.SHARD, x: x + R.range(-2, 2), y: y - 1, floor, vz: vz * 0.5 + R.range(-16, 16), vx: vx * 0.5 + R.range(-45, 45), vy: -R.range(30, 100), g: 0.8, drag: 0.6, bounce: 0.35, life: R.range(0.4, 0.75), a: R.range(0, TAU), va: R.range(-18, 18), s: R.range(1.2, 2.4), c: C[R.int(4, 7)] });
    };
    const panes = new GroundPanes({
        onCrumble: (q) => {
            splinter(q.x, q.floor, q.floor, 0, 0, 2);
            ps.spawn(P.VAPOUR, q.x, q.floor - 1, R.range(-12, 12), -R.range(2, 8), R.range(0.4, 0.7), C[6], R.range(1.4, 2.2));
        },
        onLand: (q, x, y0, v) => {
            if (v < 110) return;
            const y = q.floor + y0;
            ps.spawn(P.VAPOUR, x, y - 1, R.range(-20, 20), -R.range(2, 8), R.range(0.4, 0.7), C[6], R.range(1.4, 2.4));
            splinter(x, y, q.floor, q.vx, q.vz, 2);
            if (R.chance(0.3)) ps.spawn(P.STAR, x, y - 2, 0, -5, R.range(0.2, 0.4), WHITE, R.range(0.8, 1.6));
        },
    });
    const front = (tt) => REACH * (1 - Math.pow(1 - seg(tt, START, START + RUN), 1.7));
    const reachedAt = (d) => START + RUN * (1 - Math.pow(1 - clamp(d / REACH), 1 / 1.7));

    const blades = crown(R, H, look), tall = blades.reduce((a, b) => (b.h > a.h ? b : a), blades[0]);
    for (const b of blades) (b.t0 = reachedAt(b.d) + 0.012), (b.up = part !== "in");
    // the frost veins run out over the ground from the point of impact
    const veins = fractures(R, (x, y) => Math.hypot(x, y) < RF * 0.94, 0, 0, 6, { len: 16, step: [3, 5], fork: 0.1 });
    for (const pts of veins) for (const q of pts) q[1] *= SY;

    let t = PARTS[part].start, broke = false;
    const phase = () => (((t - IN) % HOLD) + HOLD) % HOLD;

    // a blade right now: its foot on the ground and where its tip has got to
    const pose = (b) => {
        const g = t >= IN ? 1 : ease.outBack(clamp((t - b.t0) / POP), 2.2), f = Math.min(1, g * 1.5);
        return { g, foot: b.corners.map(([x, z]) => [b.x + x * f, (b.z + z * f) * SY]), tip: [b.x + b.lx * g, (b.z + b.lz * g) * SY - b.h * g] };
    };

    // The floor frost: a thin sheet spreading out behind the veins, its rim ragged and crusted with rime and little
    // crystals, a pure function of t. It goes from the outside in once the spikes have broken.
    const shape = look.shaped ? outline(o.seed) : (g) => 1 + 0.07 * Math.sin(3 * g + 1.3) + 0.05 * Math.sin(5 * g + 4.1) + 0.03 * Math.sin(11 * g + 0.7);
    const rimOf = (g) => RF * shape(g);
    // what never changes about each pixel is worked out once: only when it freezes and when it melts depend on t
    const sheet = [], X = Math.ceil(RF * 1.16), Y = Math.ceil(RF * 1.16 * SY);
    for (let y = -Y; y <= Y; y++)
        for (let x = -X; x <= X; x++) {
            const gz = y / SY, d = Math.hypot(x, gz), g = Math.atan2(gz, x), rim = rimOf(g);
            if (d > rim) continue;
            const e = d / rim, h = rand(x, y, 31), edge = smooth(0.76, 0.98, e), crust = noise2(x * 0.2, y * 0.34, 3) > 0.48 && h < 0.5 * edge;
            sheet.push({ x, y, h, seen: e + (h - 0.5) * 0.2, at: reachedAt(d), from: d / (1 + 0.1 * Math.sin(7 * g + 2)),
                c: crust ? (h < 0.1 * edge ? WHITE : C[6]) : noise2(x * 0.14, y * 0.26, 5) > 0.55 ? C[5] : C[4],
                a: crust ? 0 : (0.2 + 0.1 * noise2(x * 0.3, y * 0.5, 8)) * (1 - edge * 0.55) });
        }
    function frost(p) {
        const fr = front(t), melt = seg(t, MELT[0], MELT[1]);
        if (fr <= 0 || melt >= 1) return;
        for (const q of sheet) {
            if (q.from > fr) continue;
            const k = 1 - smooth(1 - melt * 1.3, 1.25 - melt * 1.3, q.seen);
            if (k <= 0) continue;
            // a quiet frost can stop at any frame, so its front is a scatter of rime, not a white-hot line
            if (t - q.at < 0.03 && q.h < (look.quiet ? 0.22 : 0.6)) p.dot(q.x, q.y, look.quiet ? C[6] : WHITE, k);
            else if (q.a) p.blend(q.x, q.y, q.c, k * q.a);
            else p.dot(q.x, q.y, q.c, k);
        }
        // the veins: white where they run, settling into the sheet
        const a = 1 - smooth(MELT[0], MELT[0] + 0.5, t);
        if (a > 0) for (const pts of veins)
            for (let i = 1; i < pts.length; i++) {
                const [x0, y0, d0] = pts[i - 1], [x1, y1, d1] = pts[i];
                if (d0 >= fr) break;
                const u = Math.min(1, (fr - d0) / Math.max(0.01, d1 - d0)), run = !look.quiet && fr < REACH && fr - d1 < 4, fresh = !look.quiet && t - reachedAt(d1) < 0.22;
                p.line(x0, y0, x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, run ? WHITE : fresh ? C[6] : C[5], (run || fresh ? 1 : 0.6) * a);
                if (run) p.glow(x1, y1, 6, C[5], 0.4 * a);
            }
        // crystals of rime standing round the rim, a pixel or three tall
        for (let i = 0; i < 44; i++) {
            const g = ((i + rand(i, 5)) / 44) * TAU, rr = rimOf(g) - 2, age = t - reachedAt(rr) - 0.02;
            if (age < 0 || rand(i, 6) > 0.6) continue;
            const x = Math.round(Math.cos(g) * rr), y = Math.round(Math.sin(g) * rr * SY), L = Math.round(smooth(0, 0.3, age) * (1 + rand(i, 7) * 2.4));
            for (let j = 1; j <= L; j++) p.dot(x, y - j, j === L ? WHITE : C[5], 1 - smooth(0.1, 0.5, melt));
        }
    }

    // each blade lays a shadow over the floor, down and to the right, away from the light
    function shadows(p) {
        if (t >= BREAK) return;
        for (const b of blades) {
            if (t < b.t0) continue;
            const s = pose(b), tx = b.x + (b.lx + b.h * 0.44) * s.g, ty = (b.z + b.lz * s.g) * SY + b.h * 0.2 * s.g;
            const nx = -(ty - b.z * SY), ny = tx - b.x, side = (q) => (q[0] - b.x) * nx + (q[1] - b.z * SY) * ny;
            let lo = s.foot[0], hi = s.foot[0];
            for (const q of s.foot) {
                if (side(q) < side(lo)) lo = q;
                if (side(q) > side(hi)) hi = q;
            }
            glassPoly(p, [lo, [tx, ty], hi], C[0], 0.3);
        }
    }

    // cold mist curling over the frost, a pure function of the hold's phase so the joins don't show
    function mist(p) {
        const k = smooth(0.5, IN - 0.1, t) * (1 - smooth(BREAK, BREAK + 0.4, t));
        if (k <= 0) return;
        cycle(t - IN, HOLD, 7, o.seed + 40, (g) => g.range(1.1, 1.7), (age, life, r) => {
            const u = age / life, a = r.range(0, TAU), d = r.range(0.3, 0.8) * H, size = r.range(4, 7);
            p.disc(Math.cos(a) * d + r.range(-6, 6) * u, Math.sin(a) * d * SY - 3 * u, size * (0.7 + 0.5 * u), C[6], 0.09 * Math.sin(Math.PI * u) * k);
        });
    }

    return {
        debug: () => ({ blades: blades.length, tall: blades.filter((b) => b.h >= H * look.tallH[0]).length }),
        update(dt) {
            t += dt;
            if (look.quiet) return;
            if (part === "in") {
                if (t - dt <= START && t > START) {
                    // the arrow's point goes in: a white pop and a puff
                    for (let i = 0; i < 5; i++) {
                        const a = R.range(0, TAU), sp = R.range(16, 46);
                        ps.spawn(P.VAPOUR, Math.cos(a) * 4, Math.sin(a) * 4 * SY, Math.cos(a) * sp, Math.sin(a) * sp * SY, R.range(0.4, 0.7), C[6], R.range(2, 3.2));
                    }
                    lights.add(0, -2, 22, WHITE, 0.6, 0.16);
                }
                // the running front throws frost off the floor
                const fr = front(t);
                if (t > START && fr < REACH - 1) {
                    const a = R.range(0, TAU), x = Math.cos(a) * fr, y = Math.sin(a) * fr * SY;
                    if (R.chance(0.5)) ps.spawn(P.STREAK, x, y - 1, Math.cos(a) * 70, Math.sin(a) * 70 * SY, R.range(0.08, 0.14), R.chance(0.5) ? C[6] : WHITE);
                    if (R.chance(0.3)) ps.spawn(P.FLAKE, x, y - 1, Math.cos(a) * 30, Math.sin(a) * 30 * SY - R.range(20, 60), R.range(0.5, 0.9), R.chance(0.5) ? WHITE : C[6], R.range(0.5, 1.2));
                }
                for (const b of blades) {
                    if (b.up || t < b.t0) continue;
                    b.up = true;
                    // each blade bursts up: shards sprayed away from the middle, a puff at its foot, a glint at its tip
                    const big = b === tall, floor = b.z * SY, n = 2 + Math.round(b.h / 12), out = Math.atan2(b.z, b.x);
                    for (let i = 0; i < n; i++) {
                        const a = b.d > 2 ? out + R.range(-0.9, 0.9) : R.range(0, TAU), sp = R.range(20, 70) * (0.5 + b.h / 60);
                        bits.add({ kind: B.SHARD, x: b.x + R.range(-3, 3), y: floor - 1, floor, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp * SY, vy: -R.range(50, 170) * (0.5 + b.h / 90), g: 0.8, drag: 0.6, bounce: 0.3, life: R.range(0.6, 1), a: R.range(0, TAU), va: R.range(-18, 18), s: R.range(1.2, 3), c: C[R.int(5, 7)] });
                    }
                    ps.spawn(P.VAPOUR, b.x, floor - 1, R.range(-14, 14), -R.range(2, 10), R.range(0.5, 0.9), C[6], R.range(2.2, 3.4) * (0.6 + b.h / 60));
                    if (b.h > 16) ps.spawn(P.STAR, b.x + b.lx, floor - b.h * 0.96, 0, -4, R.range(0.3, 0.5), WHITE, R.range(1.2, 2.2), 0.08);
                    lights.add(b.x, floor - b.h * 0.4, 14 + b.h * 0.55, C[5], 0.45 * look.light, 0.18);
                    if (big) {
                        lights.add(b.x, floor - b.h * 0.3, 40, WHITE, 0.35 * look.light, 0.12);
                        for (let i = 0; i < 4; i++) {
                            const a = R.range(0, TAU), sp = R.range(14, 50);
                            ps.spawn(P.VAPOUR, b.x + R.range(-6, 6), floor - R.range(0, 4), Math.cos(a) * sp, Math.sin(a) * sp * SY, R.range(0.6, 1), C[6], R.range(3, 4.5));
                        }
                    }
                }
                ps.update(dt);
                bits.update(dt);
                lights.update(dt);
                endBy(t, IN, ps, bits);
            } else if (part === "out") {
                if (!broke && t >= BREAK) {
                    broke = true;
                    // all at once: every blade breaks into pieces that fly out from the middle and land round it
                    for (const b of blades) {
                        const s = pose(b), bx = b.x, by = b.z * SY, ax = s.tip[0] - bx, ay = s.tip[1] - by, L = Math.hypot(ax, ay) || 1;
                        const nx = -ay / L, ny = ax / L, hw = 0.72 * b.corners.reduce((m, c) => Math.max(m, Math.hypot(c[0], c[1])), 0), out = b.d > 2 ? Math.atan2(b.z, b.x) : R.range(0, TAU);
                        let pieces = [[[bx - nx * hw, by - ny * hw], [s.tip[0], s.tip[1]], [bx + nx * hw, by + ny * hw]]];
                        // cut across the blade on the slant, the taller the more often
                        for (const c of b.h > 40 ? [0.2, 0.42, 0.66] : b.h > 20 ? [0.34, 0.68] : b.h > 10 ? [0.45] : [])
                            pieces = pieces.flatMap((poly) => splitPoly(poly, bx + ax * c, by + ay * c, Math.atan2(ay, ax) + Math.PI / 2 + R.range(-0.55, 0.55)));
                        for (const piece of pieces) {
                            let mx = 0, my = 0;
                            for (const [x, y] of piece) (mx += x), (my += y);
                            (mx /= piece.length), (my /= piece.length);
                            const up = clamp((by - my) / 50), a = out + R.range(-0.8, 0.8), sp = R.range(10, 58);
                            panes.add({ pts: piece.map(([x, y]) => [x - mx, y - my]), x: mx, y: my, floor: by, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp * SY, vy: -R.range(40, 130) * (1 - 0.7 * up), a: 0, va: R.range(-8, 8), f: R.range(-0.7, 0.7), vf: R.range(-6, 6), lit: 0.7, g: 0.9, drag: 0.6, bounce: 0.3, solid: true, ridge: Math.atan2(ay, ax), brittle: b.h > 30 ? 2 : 1, crumble: R.range(0.1, 0.32), life: R.range(0.8, 1.2) });
                        }
                        for (let i = 0; i < 1 + b.h / 12; i++) {
                            const u = R.next(), a = out + R.range(-1.1, 1.1), sp = R.range(14, 72);
                            bits.add({ kind: R.chance(0.15) ? B.CHUNK : B.SHARD, x: bx + ax * u + R.range(-1.5, 1.5), y: by + ay * u, floor: by, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp * SY, vy: -R.range(60, 200), g: 0.9, drag: 0.6, bounce: 0.3, life: R.range(0.7, 1.2), a: R.range(0, TAU), va: R.range(-20, 20), s: R.range(1.2, 3.2), c: C[R.int(4, 7)], ramp: [C[1], C[3], C[4], C[6], C[7]] });
                        }
                        if (b.h > 12) ps.spawn(P.VAPOUR, bx + R.range(-5, 5), by - R.range(1, 6), R.range(-30, 30), -R.range(4, 16), R.range(0.5, 0.9), C[6], R.range(2.4, 3.6) * (0.7 + b.h / 60));
                        if (b.h > 12 && R.chance(0.7)) ps.spawn(P.STAR, bx + R.range(-5, 5), by - R.range(4, b.h), R.range(-10, 10), -R.range(6, 20), R.range(0.3, 0.6), R.chance(0.5) ? WHITE : C[6], R.range(1, 2));
                        if (b.h > H * look.glint) lights.add(bx, by - b.h * 0.5, 12 + b.h * 0.6, WHITE, 0.22 * look.light, 0.1);
                    }
                    lights.add(0, -H * 0.2, H * 0.8, C[4], 0.4 * look.light, 0.3);
                }
                if (broke && t < BREAK + 0.7 && R.chance(0.06) && bits.list.length) {
                    const b = R.pick(bits.list);
                    ps.spawn(P.STAR, b.x, b.y + b.floor - 1, 0, -3, R.range(0.2, 0.4), R.chance(0.5) ? WHITE : C[6], R.range(0.6, 1.5));
                }
                ps.update(dt);
                bits.update(dt);
                panes.update(dt);
                lights.update(dt);
                endBy(t, END, ps, bits, panes);
            }
        },
        drawBack(p) {
            frost(p);
            shadows(p);
            ps.draw(p, "back");
        },
        draw(p) {
            const standing = t < BREAK, h = phase();
            if (standing) {
                for (const b of blades) {
                    if (t < b.t0) continue;
                    const s = pose(b), age = t - b.t0, gl = (h / HOLD - b.phase) / 0.2, dim = b.z < -H * 0.1 ? 1 : 0;
                    // once it has settled a blade never changes shape
                    const px = s.g === 1 ? (b.px ??= raster(b, s.foot, s.tip, C, dim)) : raster(b, s.foot, s.tip, C, dim);
                    blit(p, px, C, age < 0.03 || t >= FLASH, t >= 0.5 && gl >= 0 && gl <= 1 ? gl : -1);
                    const pop = clamp(1 - age / 0.15);
                    if (pop > 0) p.glow(b.x, b.z * SY - 2, 8 + b.h * 0.25, WHITE, 0.3 * pop);
                }
                // the cold light the crown gives off
                const k = smooth(START, 0.4, t);
                p.glow(0, -H * 0.26 * look.light, H * 0.7, C[4], ((0.16 + 0.03 * Math.sin((h / HOLD) * TAU)) * k + (t >= FLASH ? 0.2 : 0)) * look.light);
                // tips catch the light in turn
                for (const b of blades) {
                    if (b.h < H * look.glint) continue;
                    const v = (h / HOLD - b.phase - 0.05) / 0.1;
                    if (t > 0.6 && v > 0 && v < 1) sparkle(p, b.x + b.lx, (b.z + b.lz) * SY - b.h, 2 + 3.5 * Math.sin(Math.PI * v), WHITE, C[6], 0.32);
                }
            }
            mist(p);
            panes.draw(p, C);
            bits.draw(p);
            ps.draw(p, "front");
            lights.draw(p);
        },
    };
};
export const create = build(SPIKES);
