// Top-down adaptation of upstream Thunderclap (src/fx/lightning/thunderclap.js in pixelfx 0.3.0, MIT). Upstream goes off
// round a caster seen side-on, and half of it is a line along the floor. Here a lightning strike sets it off, so the
// caster, its pose and the breath before are gone; the clap hangs just above the ground and everything else lies on or
// rises off a floor tilted to SY: bolts stab down all round it and land on an oval, the shock ring is an oval, dust rolls
// out on every side and sparks and grit fly in three dimensions, each with its own row of the floor to land on (`floor`,
// `vz`, as in Big explosion). The cracks are upstream Lightning strike's, spread over the floor all round.
// It comes in two layers, so a game can play them round its characters: this one (the clap, the bolts and the sparks)
// over them and Thunderclap floor (ring, cracks, scorch, dust and grit) under them. They share the seed's bolts, so the
// scorches lie where the bolts land.
// The flash and flare, the bolts and their flicker, the plasma spray, the scorch and the dust follow Sprite Fusion's
// open-source lightning and explosion (https://www.spritefusion.com/pixel-art-vfx/lightning), MIT License, Copyright (c)
// 2026 Hugo Duprez.
import { Particles, Lights, P, Rng, fit, band, flare, sparkle, clamp, smooth, ease, rng, rand, TAU, hex } from "../vendor/src/core/index.js";
import { zigzag, stroke, crackle } from "../vendor/src/fx/lightning/_lib.js";
import { GOLD, SPARKS, glowOval } from "./electric-net.js";

const SY = 0.6, REACH = 100, CLAP = 0.1, CY = -14, BK = [1, 0.7, 0.95, 0.5, 0.8, 0.3];
const RING = 0.5, CRACK = REACH * 0.66, AIR_DUR = 33 / 30, FLOOR_DUR = 48 / 30;
// neutral stone: upstream's violet would tint the game's floors
const DUST = hex("#6f655a"), SOOT = hex("#17120f"), SOOT2 = hex("#241c17"), STONE = ["#6a5a4c", "#4f4338", "#372e27"].map(hex);

export const meta = {
    name: "Thunderclap", duration: AIR_DUR, loop: false, fps: 30,
    size: [290, 284], origin: [145, 186],
    options: { palette: GOLD, sparks: SPARKS, seed: 6 },
};
export const floorMeta = {
    name: "Thunderclap floor", duration: FLOOR_DUR, loop: false, fps: 30,
    size: [268, 176], origin: [134, 92],
    options: { palette: GOLD, sparks: SPARKS, seed: 6 },
};

// The bolts round the clap, even apart with a little play. Every other one stabs the floor, the rest tear out into the air.
function plan(seed) {
    const r = rng(seed, 1), n = 10, a0 = r.range(0, TAU);
    return Array.from({ length: n }, (_, i) => {
        const a = a0 + ((i + r.range(-0.28, 0.28)) / n) * TAU, down = i % 2 === 0, d = down ? r.range(0.5, 0.86) * REACH : r.range(0.45, 0.68) * REACH;
        return { i, down, x: Math.cos(a) * d, y: Math.sin(a) * d * SY - (down ? 0 : r.range(18, 40)), t0: CLAP + r.range(0, 0.06) };
    });
}

// Particles thrown off the plane: at (x, floor) and h above it, thrown across the ground at (vx, vz), up at up. Sparks
// bounce on their own row of the floor, grit settles on it; upstream's landing, with the floor each particle carries.
function thrower(R, sparks) {
    const ps = new Particles({ rng: R, sparks });
    return {
        ps,
        thrown(k, x, floor, h, vx, vz, up, life, col, size) {
            ps.spawn(k, x, floor - h, vx, -up, life, col, size);
            Object.assign(ps.list[ps.list.length - 1], { floor, vz });
        },
        land(dt) {
            for (const q of ps.list) {
                if (q.floor === undefined) continue;
                q.vz -= q.vz * (q.k === P.GRIT ? 0.8 : 2.2) * dt;
                q.floor += q.vz * dt;
                q.y += q.vz * dt;
                if (q.vy <= 0 || q.y < q.floor) continue;
                q.y = q.floor - 0.25;
                if (q.k === P.SPARK) (q.vy = -q.vy * 0.45), (q.vx *= 0.7), (q.vz *= 0.7);
                else if (q.vy > 130 && R.chance(0.4)) (q.vy = -q.vy * 0.25), (q.vx = q.vx * 0.5 + R.range(-10, 10)), (q.vz *= 0.5);
                else (q.vx = q.vy = q.vz = 0), (q.life = Math.min(q.life, 0.4));
            }
        },
    };
}

/** The layer over the characters: the flash at the clap, the bolts, the ring in the air, sparks, and the crackle after. */
export function create(o) {
    const C = fit(o.palette, 8), R = new Rng(o.seed), { ps, thrown, land } = thrower(R, o.sparks), lights = new Lights(), bolts = plan(o.seed);
    const landed = bolts.map(() => false);
    let t = 0, clapped = false;
    return {
        update(dt) {
            t += dt;
            if (t >= CLAP && !clapped) {
                clapped = true;
                lights.add(0, CY - 10, 100, C[4], 0.65, 0.45);
                lights.add(0, CY, 26, C[7], 0.5, 0.07);
                for (let i = 0; i < 64; i++) {
                    const a = R.range(0, TAU), sp = R.range(120, 300);
                    thrown(P.SPARK, Math.cos(a) * 6, Math.sin(a) * 6 * SY, -CY, Math.cos(a) * sp, Math.sin(a) * sp * SY, R.range(30, 240), R.range(0.2, 0.55));
                }
            }
            for (const b of bolts)
                if (b.down && !landed[b.i] && t >= b.t0) {
                    landed[b.i] = true;
                    lights.add(b.x, b.y - 4, 40, C[4], 0.7, 0.25);
                    for (let j = 0; j < 12; j++) {
                        const a = R.range(0, TAU), sp = R.range(30, 130);
                        thrown(P.SPARK, b.x, b.y, 1, Math.cos(a) * sp, Math.sin(a) * sp * SY, R.range(70, 240), R.range(0.2, 0.5));
                    }
                }
            ps.update(dt);
            land(dt);
            lights.update(dt);
        },
        draw(p) {
            const f = Math.floor(t * 30 + 1e-4), a = t - CLAP;
            if (a >= 0 && a < 0.2) {
                const q = a / 0.2;
                flare(p, 0, CY, 44 * Math.pow(1 - q, 1.4), 1 - q, C);
                if (q < 0.35) p.circle(0, CY, 10 * (1 - q * 2) + 2, C[7]);
                p.glow(0, CY, 44, C[5], 0.32 * (1 - q));
            }
            // the bolts: struck, flickering, re-struck every other frame, from the clap to the floor or out into the air
            for (const b of bolts) {
                const ba = Math.floor((t - b.t0) * 30 + 1e-4);
                if (t < b.t0 || ba >= BK.length) continue;
                stroke(p, zigzag(rng(o.seed, 3, b.i, ba >> 1), 0, CY, b.x, b.y, 0.25, b.down ? 0.5 : 0.8), BK[ba], C, ba === 0 ? 1 : 0.8, { hero: ba === 0 });
                if (b.down) {
                    const r = 3 * BK[ba] + 1;
                    p.ellipse(b.x, b.y, r, r * SY, C[5]);
                    p.ellipse(b.x, b.y, r * 0.5, r * 0.5 * SY, C[7]);
                    p.glow(b.x, b.y - 2, 20, C[5], 0.5 * BK[ba]);
                } else if (ba < 2) sparkle(p, b.x, b.y, 4, C[6], C[4], 0.4);
            }
            // the ring in the air, level with the clap and bursting out over the one on the floor
            const ua = a / 0.26;
            if (ua > 0 && ua < 1) {
                const ra = 8 + 62 * ease.outCubic(ua);
                band(p, 0, CY, ra, SY, Math.max(1, 3 * (1 - ua)), 1 - ua, [C[2], C[3], C[4], C[5]]);
            }
            // the hum after: small arcs crackle over the floor as the charge bleeds away
            if (a > 0.2 && a < 0.8) {
                const r = rng(o.seed, 9, f), k = 1 - (a - 0.2) / 0.6;
                if (r.next() < 0.85) {
                    const g = r.range(0, TAU), d = r.range(0.1, 0.6) * REACH, x0 = Math.cos(g) * d, z0 = Math.sin(g) * d, b = r.range(0, TAU), l = r.range(7, 15);
                    const bolt = zigzag(r, x0, z0, x0 + Math.cos(b) * l, z0 + Math.sin(b) * l, 0.4, 0.3);
                    for (const q of bolt.paths) q.pts = q.pts.map(([x, z]) => [x, z * SY]);
                    crackle(p, bolt, 0.85 * k + 0.1, C, 0.35);
                }
            }
            ps.draw(p, "back");
            ps.draw(p, "front");
            lights.draw(p);
        },
    };
}

// The cracks the strike splits in the floor: Lichtenberg branches running out over the ground from the point it hit.
function cracks(R) {
    const out = [];
    const grow = (x, z, a, len, w, d, depth) => {
        const pts = [[x, z * SY, d]];
        for (let s = 0; s < len; s += 1.5) {
            a += R.range(-0.32, 0.32);
            x += Math.cos(a) * 1.5;
            z += Math.sin(a) * 1.5;
            d += 1.5;
            pts.push([x, z * SY, d]);
            if (depth < 2 && s > 3 && R.chance(0.09)) grow(x, z, a + R.sign() * R.range(0.5, 1.2), (len - s) * R.range(0.3, 0.6), w * 0.6, d, depth + 1);
        }
        out.push({ pts, w });
    };
    const n = 7, a0 = R.range(0, TAU);
    for (let i = 0; i < n; i++) grow(R.range(-1, 1), R.range(-1, 1), a0 + ((i + R.range(-0.3, 0.3)) / n) * TAU, CRACK * R.range(0.55, 1), 1, 0, 0);
    return out;
}

// A color for heat T (1 fresh .. 0 cold), or 0 once cold. Upstream's fire ramp would burn red; here the floor cools through the gold.
const heat = (C, T) => (T > 0.06 ? C[7 - Math.min(5, Math.floor((1 - Math.min(1, T)) * 6))] : 0);

// Heat left on the floor, as upstream's scorch but a whole oval: the floor is seen from above, not along its line.
function scorchOval(p, C, cx, cy, rx, T0, fade) {
    if (fade <= 0) return;
    const ry = rx * SY;
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
            const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = Math.sqrt(dx * dx + dy * dy);
            if (d > 1) continue;
            const n = rand(x, y, 41), T = T0 * (1.25 - d) - n * 0.35;
            if (T > 0.06) p.dot(x, y, heat(C, T), fade);
            else p.dot(x, y, d < 0.5 ? SOOT : SOOT2, (d < 0.95 - n * 0.3 ? 0.85 : 0.85 * (1 - d)) * fade);
        }
}

/** The layer under the characters: everything that lies on the floor. */
export function createFloor(o) {
    const C = fit(o.palette, 8), R = new Rng(o.seed + 1), { ps, thrown, land } = thrower(R, o.sparks), bolts = plan(o.seed).filter((b) => b.down), tree = cracks(new Rng(o.seed + 7));
    const front = (t) => (t < CLAP ? 0 : 8 + (REACH - 8) * ease.outCubic(clamp((t - CLAP) / RING)));
    const heatAt = (t) => Math.pow(clamp(1 - t / 1.2), 1.4), gone = (t) => 1 - smooth(FLOOR_DUR - 0.5, FLOOR_DUR - 0.03, t);
    let t = 0;
    return {
        update(dt) {
            t += dt;
            // the ring tears the floor up as it passes: dust rolling out, grit tossed, all the way round
            const fr = front(t);
            if (t > CLAP && t < CLAP + RING) {
                if (R.chance(170 * dt)) {
                    const a = R.range(0, TAU), ca = Math.cos(a), sa = Math.sin(a), sp = R.range(20, 70);
                    ps.spawn(P.DUST, ca * fr, sa * fr * SY - R.range(0, 2), ca * sp, sa * sp * SY - R.range(2, 10), R.range(0.3, 0.6), DUST, R.range(1.5, 3));
                }
                if (R.chance(110 * dt)) {
                    const a = R.range(0, TAU), ca = Math.cos(a), sa = Math.sin(a), sp = R.range(10, 60);
                    thrown(P.GRIT, ca * fr, sa * fr * SY, 1, ca * sp, sa * sp * SY, R.range(60, 180), R.range(0.6, 0.9), R.pick(STONE), R.chance(0.3) ? 2 : 1);
                }
            }
            ps.update(dt);
            land(dt);
        },
        draw(p) {
            const fade = gone(t), T0 = heatAt(t), u = (t - CLAP) / RING, run = CRACK * ease.outCubic(clamp(t / 0.3));
            // the pool of light the strike and the clap throw on the floor
            if (t < 0.5) glowOval(p, 0, 0, REACH * 1.1, REACH * 1.1 * SY, C[4], 0.55 * Math.pow(1 - t / 0.5, 2));
            for (const b of bolts) if (t >= b.t0) scorchOval(p, C, b.x, b.y, 9, Math.pow(clamp(1 - (t - b.t0) / 0.9), 1.3), fade);
            // cracks race out gold, glow with heat, cool to soot and fade
            for (const br of tree)
                for (const [x, y, d] of br.pts) {
                    if (d > run) break;
                    const q = d / CRACK, n = rand(Math.round(x * 2), Math.round(y * 2), 9), fresh = d > run - 6 && run < CRACK;
                    const T = T0 * (1.15 - q) * (br.w < 1 ? 0.8 : 1) - n * 0.25, c = fresh ? C[7] : heat(C, T) || SOOT2;
                    p.dot(x, y + 1, SOOT, fade);
                    p.dot(x, y, c, fade);
                    if (br.w >= 1 && d < 9) p.dot(x, y + 2, SOOT, fade);
                    if (fresh && (Math.round(d) & 3) === 0) p.glow(x, y, 7, C[5], 0.4);
                    else if (T > 0.2 && (Math.round(d) & 3) === 0) p.glow(x, y, 5, c, 0.2 * T);
                }
            scorchOval(p, C, 0, 0, 13, T0, fade);
            if (u > 0 && u < 1) {
                band(p, 0, 0, front(t), SY, Math.max(2, 16 * (1 - u)), 1.15 * (1 - u), [C[1], C[2], C[4], C[6]]);
                for (let i = 0; i < 4; i++) {
                    const a = (i / 4) * TAU + 0.6;
                    p.glow(Math.cos(a) * front(t), Math.sin(a) * front(t) * SY, 24, C[4], 0.35 * (1 - u));
                }
            }
            ps.draw(p, "back");
            ps.draw(p, "front");
        },
    };
}
