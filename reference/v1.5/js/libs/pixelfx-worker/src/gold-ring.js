// Gold adaptation of upstream Healing ring (src/fx/holy/heal-aoe.js, MIT). The floor takes the tilt of the game's
// magic circles, so the ring lies over them, and coins rise from the floor in place of the plus signs.
// The coin comes from upstream Coin collect (src/fx/ui/coin-collect.js), which adapts Sprite Fusion's open-source
// pickup (https://www.spritefusion.com/pixel-art-vfx/pickup), MIT License, Copyright (c) 2026 Hugo Duprez.
import { Particles, Lights, P, Rng, fit, sparkle, flare, band, clamp, smooth, seg, ease, rand, TAU, WHITE } from "../vendor/src/core/index.js";

// SEED and ROLL also time the transmutation in QJ.MPMZ.tl.ex_areaTransmutationCircle, and SY is the tilt of its
// storm_ring circle and the range it checks: keep the two in step.
export const SEED = 0.3, ROLL = 1.0, SY = 0.62;

export const meta = {
    name: "Gold ring", duration: 2.9, loop: false, fps: 30,
    size: [240, 206], origin: [120, 118],
    options: {palette:["#2a1405","#5c3008","#9a5a0e","#d48e18","#f5b92c","#ffde5e","#fff4bc","#ffffff"],reach:104,seed:6}
};

// A coin r px across, turned so its face is w wide (0..1), from upstream Coin collect.
function coin(p, C, x, y, r, w, white = false) {
    const rx = Math.max(0.7, r * w), ry = r;
    p.shade(x - rx - 1, y - ry - 1, x + rx + 1, y + ry + 1, (px, py) => {
        const u = (px - x) / rx, v = (py - y) / ry, d = Math.hypot(u, v);
        if (d > 1) return;
        const e = (1 - d) * Math.min(rx * 1.6, ry);
        if (white) return e < 1 ? C[6] : WHITE;
        if (e < 1) return C[1];
        if (rx < 2) return v < -0.2 ? C[6] : v < 0.4 ? C[4] : C[3];
        if (e < 2) return u + v < -0.2 ? C[6] : C[3];
        if (Math.abs(px - x) < 0.55 && Math.abs(v) < 0.5) return C[3];
        if (px - x >= 0.55 && px - x < 1.55 && Math.abs(v) < 0.5) return C[7];
        const l = -(u * 0.6 + v * 0.8);
        return l > 0.4 ? C[7] : l > 0.05 ? C[6] : l > -0.35 ? C[5] : C[4];
    });
}

// A 1 px oval on the floor; c may be a function of the angle round it, keep picks the part to draw (upstream holy/_lib.js).
function oval(p, r, c, a, keep) {
    if (r < 0.5) return;
    for (let j = 0, n = Math.ceil(r * TAU * 1.5) + 6; j < n; j++) {
        const g = (j / n) * TAU;
        if (keep(g)) p.dot(Math.cos(g) * r, Math.sin(g) * r * SY, c(g), a);
    }
}

export function create(o) {
    const C = fit(o.palette, 8), REACH = o.reach, R = new Rng(o.seed);
    // Coins on the far half stand behind the ring: one step down the ramp.
    const FAR = [C[0], C[0], C[1], C[2], C[3], C[4], C[5], C[6]];
    const ps = new Particles({rng: R, ground: () => Infinity, sparks: [WHITE, C[6], C[5], C[4]]});
    const lights = new Lights();
    const front = (tt) => (tt < SEED ? 0 : REACH * ease.outCubic(seg(tt, SEED, SEED + ROLL)));
    const passed = (d) => SEED + ROLL * (1 - Math.cbrt(1 - Math.min(0.999, d / REACH)));
    // Where coins rise: scattered over the floor, each waiting for the ring to reach it.
    const sites = Array.from({length: 36}, (_, i) => {
        const a = R.range(0, TAU), d = REACH * Math.sqrt(R.range(0.04, 0.92)), big = i % 5 < 2;
        return {x: Math.cos(a) * d, z: Math.sin(a) * d, t0: passed(d) + R.range(0, 0.06), rise: R.range(18, 34), life: R.range(0.9, 1.3),
            sway: R.range(0, TAU), size: big ? 6.5 : 4.5, spin: R.range(8, 12) * R.sign(), popped: false};
    });
    // The rolling ring carries little lights round with it.
    const riders = Array.from({length: 14}, (_, i) => ({a: (i / 14) * TAU + R.range(-0.2, 0.2), w: R.range(0.6, 1.1) * (i % 2 ? 1 : -1)}));
    let t = 0, released = false;

    function wash(p) {
        // The floor glows behind the front and fades after it.
        const fr = front(t);
        if (fr < 2 || t > 2.6) return;
        p.shade(-fr - 1, -fr * SY - 1, fr + 1, fr * SY + 1, (x, y, out) => {
            const d = Math.hypot(x, y / SY);
            if (d > fr) return;
            const age = t - passed(d), k = Math.exp(-age / 0.35) * smooth(fr, fr - 6, d) * (1 - smooth(1.4, 1.9, t));
            if (k < 0.04) return;
            out.l = C[4];
            out.k = 0.32 * k;
        });
    }

    function ring(p, back) {
        if (t < SEED) return;
        const u = seg(t, SEED, SEED + ROLL + 0.25), fr = front(t), k = u < 0.7 ? 1 : (1 - u) / 0.3;
        if (k <= 0) return;
        const keep = back ? (g) => Math.sin(g) < 0 : (g) => Math.sin(g) >= 0;
        band(p, 0, 0, fr, SY, Math.max(2, 7 * (1 - u * 0.7)), k, C.slice(2), keep, t < SEED + 0.08);
        oval(p, fr + 1, (g) => (Math.sin(g) > 0.3 ? WHITE : C[6]), k * (back ? 0.7 : 1), keep);
        // A crest of light blades flickers up along the front as it rolls.
        for (let j = 0, n = Math.ceil(fr * 0.9); j < n; j++) {
            const g = (j / n) * TAU, near = Math.sin(g) >= 0;
            if (near === back || rand(j, Math.floor(t * 20)) > 0.45) continue;
            const x = Math.cos(g) * fr, y = Math.sin(g) * fr * SY, h = (1 + rand(j, 7) * 4) * k * (near ? 1 : 0.6);
            for (let i = 1; i <= h; i++) p.dot(x, y - i, i > h - 1 ? WHITE : C[6], k * (1.2 - i / (h + 1)));
        }
        // Lights riding round the ring as it rolls.
        for (const r of riders) {
            const g = r.a + r.w * (t - SEED) * 2.2, near = Math.sin(g) >= 0;
            if (near === back) continue;
            const x = Math.cos(g) * fr, y = Math.sin(g) * fr * SY;
            if (near) sparkle(p, x, y - 1, 2 + (Math.sin(t * 9 + r.a * 5) > 0.3 ? 1 : 0), WHITE, C[6], 0.35 * k);
            else p.dot(x, y, C[6], k);
        }
        if (!back) for (let i = 0; i < 8; i++) {
            const g = (i / 8) * TAU;
            p.glow(Math.cos(g) * fr, Math.sin(g) * fr * SY - 2, 16, C[4], 0.22 * k);
        }
    }

    function sprouts(p, back) {
        for (const s of sites) {
            const a = t - s.t0;
            if (a < 0 || a > s.life || s.z < 0 !== back) continue;
            const u = a / s.life, h = s.rise * ease.outCubic(u), x = s.x + Math.sin(a * 4 + s.sway) * 1.5 * u, y = s.z * SY - 2 - h;
            const pop = ease.outBack(clamp(a / 0.12), 2.6), end = s.life - 0.15;
            if (a < 0.04) sparkle(p, x, y, 3, WHITE, C[6], 0.5);
            else if (a < end) {
                const face = Math.abs(Math.cos(a * s.spin + s.sway));
                coin(p, back ? FAR : C, x, y, Math.max(1, s.size * pop), Math.max(0.15, face));
                // Light catches a coin now and then as it turns to face us.
                if (!back && face > 0.9 && Math.sin(a * 12 + s.sway * 3) > 0.8) sparkle(p, x - 1, y - 2, 3, WHITE, C[6], 0.4);
            } else {
                const v = (a - end) / 0.15;
                for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) p.dot(x + dx * (2 + v * 5), y + dy * (2 + v * 5) - v * 2, v < 0.4 ? WHITE : C[6], 1 - v);
            }
            // A thread of light still ties it to the floor while it rises.
            if (u < 0.5) for (let j = 1; j < h * (1 - u * 2); j += 1.5) p.dot(s.x, s.z * SY - 2 - h + j + 3, C[5], (1 - j / h) * (1 - u * 2) * (back ? 0.5 : 0.8));
            p.glow(x, y, 7 + s.size * 2, C[5], (back ? 0.16 : 0.22) * (a < end ? 1 : 1 - (a - end) / 0.15));
        }
    }

    return {
        update(dt) {
            t += dt;
            // The seed gathers: motes slide in over the floor to a point that brightens.
            if (t < SEED - 0.04 && R.chance(0.7)) {
                const a = R.range(0, TAU), D = R.range(24, 48), x = Math.cos(a) * D, y = Math.sin(a) * D * SY - R.range(1, 8);
                const T = R.range(0.16, 0.24), l = Math.hypot(x, y + 3) || 1, v = (l * 3) / (Math.exp(3 * T) - 1);
                ps.spawn(P.STREAK, x, y, (-x / l) * v, ((-3 - y) / l) * v, T, R.chance(0.5) ? C[6] : C[5]);
            }
            if (!released && t >= SEED) {
                released = true;
                lights.add(0, -16, 76, C[5], 0.85, 0.55);
                lights.add(0, -6, 28, WHITE, 0.8, 0.12);
                for (let i = 0; i < 10; i++) ps.spawn(P.MOTE, R.range(-2, 2), -R.range(2, 10), R.range(-25, 25), -R.range(80, 170), R.range(0.3, 0.6), R.chance(0.5) ? WHITE : C[6], R.range(0.6, 1));
                for (let i = 0; i < 16; i++) {
                    const a = R.range(Math.PI * 1.05, Math.PI * 1.95), sp = R.range(40, 120);
                    ps.spawn(P.STAR, 0, -3, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.4, 0.8), R.chance(0.5) ? WHITE : C[6], R.range(0.6, 2));
                }
            }
            for (const s of sites)
                if (!s.popped && t >= s.t0) {
                    s.popped = true;
                    // A splash of gold dust where each one breaks the floor.
                    for (let i = 0; i < 3; i++) ps.spawn(P.STAR, s.x + R.range(-3, 3), s.z * SY - 1, R.range(-10, 10), -R.range(15, 40), R.range(0.3, 0.6), R.chance(0.5) ? WHITE : C[6], R.range(0.5, 1.2), 0, s.z < 0 ? 4 : 0);
                }
            // Gold dust rising off the glowing floor behind the ring.
            if (t > SEED + 0.1 && t < 1.9 && R.chance(0.35)) {
                const fr = front(t), a = R.range(0, TAU), d = fr * Math.sqrt(R.next());
                ps.spawn(P.EMBER, Math.cos(a) * d, Math.sin(a) * d * SY - 1, R.range(-5, 5), -R.range(10, 30), R.range(0.5, 1), C[5], 1, 0, Math.sin(a) < 0 ? 4 : 0);
            }
            ps.update(dt);
            lights.update(dt);
        },
        drawBack(p) {
            wash(p);
            ring(p, true);
            sprouts(p, true);
            ps.draw(p, "back");
        },
        draw(p) {
            ring(p, false);
            // The seed: a point of light pulsing on the floor, then a flare as it lets go.
            if (t < SEED) {
                const k = t / SEED;
                sparkle(p, 0, -3, 2 + 4 * k * k, WHITE, C[6], 0.3 + 0.4 * k);
                p.glow(0, -3, 10 + 16 * k, C[4], 0.5 * k);
            } else if (t < SEED + 0.2) flare(p, 0, -3, 22 * Math.pow(1 - (t - SEED) / 0.2, 1.5), 1 - (t - SEED) / 0.2, C.slice(3));
            // As it lets go, a jet of light leaps out of the floor, lets go of it and dissolves upward.
            const g = seg(t, SEED, SEED + 0.5);
            if (g > 0 && g < 1) {
                const top = -4 - 46 * ease.outCubic(Math.min(1, g * 2.2)) - 10 * g, bot = -2 - 50 * ease.inQuad(seg(g, 0.35, 1)), w = 1 + 2.4 * (1 - g);
                if (bot - top > 2) {
                    p.beam(0, bot, 0, top, w * 2, (u, v) => (v < 0.45 ? WHITE : u > 0.8 ? C[5] : C[6]));
                    p.glowLine(0, bot, 0, top, 12, C[5], 0.55 * (1 - g));
                    sparkle(p, 0, top, 4 * (1 - g) + 1, WHITE, C[6], 0.5 * (1 - g));
                }
            }
            sprouts(p, false);
            ps.draw(p, "front");
            lights.draw(p);
        },
    };
}
