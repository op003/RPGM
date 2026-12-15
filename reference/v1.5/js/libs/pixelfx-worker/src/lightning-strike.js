// Upstream Lightning strike (src/fx/lightning/lightning-strike.js in pixelfx 0.3.0, MIT) with its wind-up cut away: no
// sigil, no darkening, no stepped leader, no static. The bolt is simply there on the first frame, flickers, strikes once
// more, and its channel cools and crumbles from the top down in well under a second. What the strike does to the ground
// (cracks, scorch, ring) belongs to Thunderclap, which follows it at once; this is only the bolt and its impact, so a game
// can play it over its characters. It is tall enough for a game to scale it so that it comes down from above the top of
// the screen, wherever it lands: its upper end is meant never to show.
// The stroke flicker and the cooling channel follow Sprite Fusion's open-source lightning
// (https://www.spritefusion.com/pixel-art-vfx/lightning), MIT License, Copyright (c) 2026 Hugo Duprez.
import { Particles, Lights, P, Rng, fit, sparkle, clamp, rand, TAU } from "../vendor/src/core/index.js";
import { zigzag, bend, stroke } from "../vendor/src/fx/lightning/_lib.js";
import { GOLD, SPARKS } from "./electric-net.js";

const SY = 0.6, DUR = 18 / 30;
const STROKES = [{ t: 0, k: 1 }, { t: 0.2, k: 0.62 }], LAST = STROKES[STROKES.length - 1];
const FLICK = [1, 0.72, 0.3, 0.95, 0.5, 0.8, 0.22];
const level = (a) => (a < 0 ? 0 : FLICK[Math.floor(a * 30 + 1e-4)] ?? 0);

// A look: top, the bolt's height (it must stay inside the ink grid of the lightning helpers, 512 px each way: beyond it a bolt
// keeps its glow but loses its line); leg, the length of its jagged legs; wander, how far they stray; x0, how far off centre it
// starts; fork, the reach and drop of its two long forks; W, half the canvas; hero, where the first frame's light hangs and
// how wide it is; bloom, a glow where the bolt starts, for one that comes out of a cloud rather than from off the screen.
const SKY = { top: -500, leg: 110, wander: 24, stray: 64, x0: [10, 26], fork: [44, 90, 70, 130], W: 120, hero: [-120, 100] };

export const meta = {
    name: "Lightning strike", duration: DUR, loop: false, fps: 30,
    size: [240, 546], origin: [120, 508],
    options: { palette: GOLD, sparks: SPARKS, seed: 5 },
};

// A bolt this long can't be one zigzag: midpoint displacement spends its swing on one slow bend and leaves the line smooth.
// So it is cut into legs of about the length the effect was first drawn at, each jagged in its own right, wandering a
// little from leg to leg and coming home to the point of impact, with two long forks for its silhouette.
function longBolt(R, x0, { top, leg, wander, stray, fork }) {
    const n = Math.round(-top / leg), trunk = [], paths = [];
    let x = x0;
    for (let i = 0; i < n; i++) {
        const y0 = top + (-top * i) / n, y1 = i === n - 1 ? -1 : top + (-top * (i + 1)) / n, nx = i === n - 1 ? 0 : clamp(x * (1 - 1 / (n - i)) + R.range(-wander, wander), -stray, stray);
        const b = zigzag(R, x, y0, nx, y1, 0.17, 0.5);
        trunk.push(...b.paths[0].pts.slice(i ? 1 : 0));
        paths.push(...b.paths.slice(1));
        x = nx;
    }
    for (const u of [R.range(0.3, 0.45), R.range(0.55, 0.75)]) {
        const [fx, fy] = trunk[Math.floor(u * trunk.length)], side = R.sign();
        paths.push(...zigzag(R, fx, fy, fx + side * R.range(fork[0], fork[1]), fy + R.range(fork[2], fork[3]), 0.2, 0.5, 0.55, 1).paths);
    }
    return { paths: [{ pts: trunk, w: 1 }, ...paths] };
}

// Keep forks on the canvas and above the floor.
function keep(b, top, W) {
    const paths = [];
    for (const q of b.paths) {
        const pts = [];
        for (const pt of q.pts) {
            if (Math.abs(pt[0]) > W - 5 || pt[1] > -3 || pt[1] < top + 6) break;
            pts.push(pt);
        }
        if (q.w >= 1 || pts.length > 3) paths.push({ w: q.w, pts: q.w >= 1 ? q.pts : pts });
    }
    return { paths };
}

/** The effect's create() for a look, so a shorter bolt in another color can share all of this. */
export const build = (look) => function create(o) {
    const { top: TOP, W, hero: heroAt, bloom } = look;
    const C = fit(o.palette, 8), R = new Rng(o.seed), ps = new Particles({ rng: R, sparks: o.sparks }), lights = new Lights();
    const X0 = R.range(look.x0[0], look.x0[1]) * (R.chance(0.5) ? 1 : -1), main = keep(longBolt(R, X0, look), TOP, W), trunk = main.paths[0].pts;
    const drift = (dx) => (x, y) => [x + dx * Math.sin((Math.PI * y) / TOP), y];
    const again = bend({ paths: [{ pts: trunk, w: 1 }] }, drift(3));
    const bolts = [main, again], end = again.paths[0].pts;
    const gone = end.map(([, y], i) => LAST.t + 0.24 + 0.11 * (0.55 * rand(o.seed, i, 5) + 0.45 * (1 - y / TOP)));
    let t = 0, struck = -1;
    const now = () => {
        for (let i = STROKES.length - 1; i >= 0; i--) if (t >= STROKES[i].t) return { i, s: STROKES[i], a: t - STROKES[i].t, k: level(t - STROKES[i].t) * STROKES[i].k };
        return null;
    };
    // a few sparks spat off the point of impact, all round it; the storm that follows brings the rest
    const spray = (k) => {
        for (let j = 0; j < Math.round(20 * k); j++) {
            const a = R.range(0, TAU), sp = R.range(40, 150), z = R.range(-3, 3) * SY;
            ps.spawn(P.SPARK, R.range(-2, 2), z - 2, Math.cos(a) * sp, Math.sin(a) * sp * SY - R.range(60, 200), R.range(0.12, 0.36));
        }
    };
    return {
        update(dt) {
            t += dt;
            for (const [i, s] of STROKES.entries()) {
                if (struck >= i || t < s.t) continue;
                struck = i;
                lights.add(0, -34, 66, C[4], 0.55 * s.k, 0.25);
                lights.add(0, -3, 24, C[7], 0.5 * s.k, 0.1);
                spray(s.k);
            }
            for (let i = 0; i < gone.length - 1; i++)
                if (gone[i] <= t && gone[i] > t - dt && rand(o.seed, i, 6) < 0.4) {
                    const [x, y] = end[i];
                    ps.spawn(P.MOTE, x, y, R.range(-8, 8), R.range(6, 22), Math.max(0.04, DUR - gone[i] - 0.03), R.chance(0.5) ? C[5] : C[4], R.range(0.5, 0.9));
                }
            ps.update(dt);
            lights.update(dt);
        },
        draw(p) {
            const s = now();
            if (s && s.k > 0 && (s.i < STROKES.length - 1 || s.a < 7 / 30)) {
                const hero = s.i === 0 && s.a < 1 / 30;
                stroke(p, bolts[s.i], s.k, C, s.i === 0 ? 1.5 : 1.2, { hero, core: s.k > 0.6 ? (hero ? 1.2 : 0.8) : 0, minY: TOP + 14 });
                const r = 4.5 * s.k;
                p.ellipse(0, -1, r + 3, (r + 3) * SY, C[2]);
                p.ellipse(0, -1, r + 2, (r + 2) * SY, C[5]);
                p.ellipse(0, -1, (r + 1) * 0.8, (r + 1) * 0.8 * SY, C[7]);
                if (s.a < 0.07) sparkle(p, 0, -2, Math.round(12 * s.k * (1 - s.a / 0.07)), C[6], C[4], 0.25);
                p.glow(0, -24, 58, C[3], 0.42 * s.k);
                p.glow(0, -3, 22, C[5], 0.3 * s.k);
                if (hero) p.glow(X0 * 0.5, heroAt[0], heroAt[1], C[3], 0.3);
                if (bloom) (p.glow(X0, TOP + 4, bloom, C[4], 0.7 * s.k), p.glow(X0, TOP + 4, bloom * 0.45, C[6], 0.6 * s.k));
            } else if (s) {
                for (let i = 0; i < end.length - 1; i++) {
                    if (t >= gone[i]) continue;
                    const h = 1 - clamp((t - LAST.t - 0.23) / (gone[i] - LAST.t - 0.23));
                    p.line(end[i][0], end[i][1], end[i + 1][0], end[i + 1][1], h > 0.7 ? C[5] : h > 0.4 ? C[4] : h > 0.15 ? C[3] : C[2]);
                    if (i % 6 === 0 && h > 0.3) p.glow(end[i][0], end[i][1], 6, C[4], 0.15 * h);
                }
            }
            ps.draw(p, "back");
            ps.draw(p, "front");
            lights.draw(p);
        },
    };
};

export const create = build(SKY);
