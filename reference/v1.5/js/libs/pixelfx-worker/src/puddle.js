// Top-down adaptation of upstream Toxic puddle (src/fx/nature/toxic-puddle.js, MIT). Upstream is a lens of tar seen
// side-on, its skin a line along the top. Here the pool lies flat on the ground plane, a ragged oval SY as deep as it is
// wide, with a sheen sliding across its whole surface; ripples are ovals, and the bubbles are domes standing on it. Its
// edge is the seed's outline(), the one Ice frost and Ice crust grow to, so a puddle freezes without changing shape.
// The plain puddle is shallow water and shows the floor through it. build({toxic: true}) is the same pool, pixel for
// pixel at any time for one seed, with upstream's bubbles and vapour, so a game can swap one for the other mid-loop;
// its color comes from the game (the tint option), which turns the water ramp purple.
import { cycle, fit, fly, rand, smooth, ease, clamp, mix, noise2, tileNoise, Rng, TAU, WHITE } from "../vendor/src/core/index.js";
import { outline, tinted } from "./ice-spikes.js";

const SY = 0.6, D = 4;

export const meta = {
    name: "Puddle", duration: D, loop: true, fps: 15,
    size: [120, 108], origin: [60, 78],
    options: { palette: ["#0e2a4a", "#174a78", "#2470a8", "#3a9ccc", "#66c4e6", "#a4e4f4", "#dcf8fc", "#ffffff"], radius: 38.3, seed: 4 },
};

// vapour: a thin ribbon that curls up off the water, then frays into wisps that wander apart and fade
function ribbon(p, C, x0, y0, age, life, R, k) {
    const u = age / life, len = R.range(10, 16), rise = R.range(7, 11), amp = R.range(1.5, 3.2), w = R.range(0.22, 0.34), ph = R.range(0, TAU);
    const head = rise * age, tail = Math.max(0, head - len), fray = smooth(0.35, 0.85, u), fade = smooth(0, 0.12, u) * (1 - smooth(0.5, 1, u)) * k;
    if (fade < 0.02) return;
    const n = fray > 0.05 ? 3 : 1;
    for (let h = tail; h <= head; h += 0.5) {
        const s = (h - tail) / Math.max(1, head - tail), cx = x0 + amp * Math.sin(h * w + ph + age * 1.6) * (0.3 + s), y = y0 - h, a = fade * Math.sin(Math.PI * s) * 0.4;
        const VAP = mix(C[6], C[5], Math.max(0, 1 - h / 16) * (1 - 0.6 * fray));
        for (let q = 0; q < n; q++) {
            const off = n === 1 ? 0 : fray * s * (q - 1) * 2.5 + fray * 2 * Math.sin(h * (0.35 + q * 0.17) + ph * (q + 1) + age * 2);
            p.blend(cx + off, y, VAP, a * (n === 1 ? 1 : 0.65 - 0.25 * fray));
        }
    }
}

// fat bubbles: dome up on the surface, stretch thin as light shows through their tops, pop in a ring that spreads flat
// over the water, a spatter, and a ribbon of vapour
function bubbles(p, C, within, R0, t, seed) {
    cycle(t, D, 7, seed, (g) => g.range(2.2, 3), (age, L, R) => {
        const swell = R.range(1, 1.5), a = R.range(0, TAU), d = R0 * 0.72 * Math.sqrt(R.next()), x = Math.cos(a) * d, sy = Math.sin(a) * d * SY, rmax = R.range(3, 5.5);
        if (age < swell) {
            const k = age / swell, st = smooth(0.65, 1, k), gr = ease.outCubic(Math.min(1, k * 1.3)), rx = rmax * gr * (1 - 0.18 * st), ry = rmax * gr * (0.85 + 0.45 * st);
            const X = Math.round(x), Y = Math.round(sy - ry * 0.5);
            for (let j = -Math.ceil(ry) - 1; j <= Math.ceil(ry) + 1; j++)
                for (let i = -Math.ceil(rx) - 1; i <= Math.ceil(rx) + 1; i++) {
                    const dd = Math.hypot(i / Math.max(0.6, rx), j / Math.max(0.6, ry));
                    if (dd > 1.1) continue;
                    p.dot(X + i, Y + j, dd > 0.9 ? C[1] : dd < 0.5 ? C[3] : j < 0 ? C[4] : C[2]);
                }
            if (rx > 1.8) for (let g = 3.5; g < 4.7; g += 0.16) p.dot(X + Math.cos(g) * rx * 0.68, Y + Math.sin(g) * ry * 0.68, g < 3.9 ? C[5] : C[6]);
            if (rx > 1.2) p.dot(X - Math.round(rx * 0.35), Y - Math.round(ry * 0.62), WHITE);
            p.glow(x, sy - ry * 0.5, 5 + rx, C[5], (0.1 + 0.2 * st) * gr);
            return;
        }
        const e = age - swell;
        if (e < 0.3) {
            const k = e / 0.3, rr = 2 + 11 * ease.outCubic(k);
            for (let g = 0; g < TAU; g += 0.5 / rr) {
                const rx2 = x + Math.cos(g) * rr, ry2 = sy + Math.sin(g) * rr * SY;
                if (within(rx2, ry2)) p.dot(rx2, ry2, k < 0.4 ? WHITE : k < 0.7 ? C[6] : C[5], (1 - k) * 1.3);
            }
            if (e < 0.1) p.glow(x, sy - 1, 10, C[5], 0.4 * (1 - e / 0.1));
        }
        for (let j = 0; j < 5; j++) {
            const vx = (rand(j, seed, Math.round(x * 10)) - 0.5) * 60, vy = -30 - rand(j, seed + 3, Math.round(x * 10)) * 50, [dx, dy] = fly(x, sy - 2, vx, vy, e, 420);
            if (dy < sy && e < 0.5) p.dot(dx, dy, j & 1 ? C[6] : C[3]);
        }
        ribbon(p, C, x, sy - 2, e, L - swell, R, 0.85);
    });
}

/** The effect's create() for a look: {toxic} adds the bubbles and vapour. */
export const build = ({ toxic = false } = {}) => function create(o) {
    const C = tinted(fit(o.palette, 8), o.tint), R0 = o.radius, S = new Rng(o.seed);
    // the look "a<k>" makes the water k times as opaque (3.4 and up: not see-through at all), for blood in the game's red
    // palette; the sky it no longer shows slides over it that much more faintly, its ripples a little more faintly
    const thick = /^a(\d+(?:\.\d+)?)$/.exec(o.look || ""), K = thick ? Math.max(1, Number(thick[1])) : 1, SHEEN = 1 / K, RING = 1 / Math.sqrt(K);
    const shape = outline(o.seed), rimOf = (g) => R0 * shape(g);
    const within = (x, y) => Math.hypot(x, y / SY) < rimOf(Math.atan2(y / SY, x)) - 1;
    // what never changes about each pixel is worked out once: the shallows pale, the middle deeper, a lit lip to the upper
    // left and a wet shadow to the lower right where the water meets the floor
    const pool = [], X = Math.ceil(R0 * 1.15), Y = Math.ceil(R0 * 1.15 * SY);
    for (let y = -Y; y <= Y; y++)
        for (let x = -X; x <= X; x++) {
            const gz = y / SY, d = Math.hypot(x, gz), g = Math.atan2(gz, x), rim = rimOf(g);
            if (d > rim) continue;
            const e = d / rim, lit = -Math.cos(g) * 0.55 - Math.sin(g) * 0.84, lip = rim - d < 1.6;
            // the deep water's edge wanders, so the two shades read as depth rather than rings
            const deep = e + 0.34 * (noise2(x * 0.09, y * 0.15, o.seed) - 0.5) < 0.52;
            pool.push({ x, y, c: lip ? (lit > 0.1 ? C[6] : lit < -0.35 ? C[3] : C[5]) : deep ? C[4] : C[5],
                a: Math.min(1, K * (lip ? (lit > 0.1 ? 0.8 : lit < -0.35 ? 0.45 : 0.5) : deep ? 0.4 : 0.3)), lip });
        }
    // spots that catch the light in turn
    const glints = Array.from({ length: 5 }, () => {
        const a = S.range(0, TAU), d = R0 * 0.75 * Math.sqrt(S.next());
        return { x: Math.round(Math.cos(a) * d), y: Math.round(Math.sin(a) * d * SY), at: S.range(0, 1) };
    });
    let t = 0;

    return {
        update(dt) {
            t += dt;
        },
        drawBack(p) {
            const ph = t / D, seed = o.seed;
            for (const q of pool) {
                p.blend(q.x, q.y, q.c, q.a);
                if (q.lip) continue;
                // the sky sliding over the surface in soft streaks
                const n = 0.7 * tileNoise(q.x * 0.05, q.y * 0.34 + ph * 4, 0, 4, seed) + 0.5 * tileNoise(q.x * 0.04 - ph * 4, q.y * 0.42, 4, 0, seed + 1);
                if (n > 0.42) p.blend(q.x, q.y, C[6], 0.5 * SHEEN);
                else if (n > 0.27) p.blend(q.x, q.y, C[6], 0.22 * SHEEN);
            }
            // a slow ripple or two spreading over it
            cycle(t, D, 3, seed + 20, 1.5, (age, life, R) => {
                const k = age / life, a = R.range(0, TAU), d = R0 * 0.6 * Math.sqrt(R.next()), x = Math.cos(a) * d, y = Math.sin(a) * d * SY, rr = 2 + R0 * 0.42 * ease.outCubic(k);
                for (let g = 0; g < TAU; g += 0.6 / rr) {
                    const rx = x + Math.cos(g) * rr, ry = y + Math.sin(g) * rr * SY;
                    if (within(rx, ry)) p.blend(rx, ry, C[6], (1 - k) * 0.5 * RING);
                }
            });
            for (const g of glints) {
                const v = Math.sin(TAU * (ph - g.at));
                if (v > 0.9) p.dot(g.x, g.y, WHITE, clamp((v - 0.9) * 12));
            }
        },
        draw(p) {
            if (!toxic) return;
            bubbles(p, C, within, R0, t, o.seed * 7 + 1);
            // a steady breath of vapour off the whole pool
            cycle(t, D, 6, o.seed * 13 + 4, (g) => g.range(2.2, 3), (age, L, R) => {
                const a = R.range(0, TAU), d = R0 * 0.8 * Math.sqrt(R.next());
                ribbon(p, C, Math.cos(a) * d, Math.sin(a) * d * SY - 1, age, L, R, 0.7);
            });
        },
    };
};
export const create = build();
