// Fight pop: what flies off a head as it comes up out of a Fight cloud (fight-cloud.js): small puffs of the same white
// smoke trailing speed lines, and spinning yellow cartoon stars, thrown out a few at a time for over half a second. A
// one-shot drawn round the head's middle (0, 0), mostly up and to the sides, since the cloud is below; all of it is gone
// by the end. The game plays one on every head it shows, with a seed of a few and a random flip.
import { fit, clamp, ease, Rng, TAU, hex } from "../vendor/src/core/index.js";
import { lobe } from "../vendor/src/fx/explosions/_lib.js";
import { SMOKE } from "./fight-cloud.js";

export const meta = {
    name: "Fight pop",
    desc: "Small puffs with speed lines and spinning yellow stars thrown off a head popping out of a brawl cloud.",
    tags: ["smoke", "stars", "fight", "cartoon"],
    size: [176, 136], origin: [88, 80],
    duration: 1, loop: false, fps: 30,
    options: { palette: SMOKE, seed: 1 },
};

const INK = hex("#5e5c6e");
// a star: glint, body, its edge, a warm dark outline that reads on white smoke and a white floor
const STAR = ["#fff8c8", "#ffe14a", "#f2a516"].map(hex), STAR_INK = hex("#6b3d10");
const PUFF_LIFE = 0.42, STAR_LIFE = 0.46;

const plans = new Map();
function plan(seed) {
    if (plans.has(seed)) return plans.get(seed);
    const R = new Rng(seed * 4099 + 17);
    // out of the upper half and the sides, never straight down into the cloud
    const dir = () => R.pick([R.range(-Math.PI + 0.25, -0.25), R.range(-0.3, 0.2), R.range(Math.PI - 0.2, Math.PI + 0.3)]);
    // they start from the edge of the head (about 33 px wide), not over the face
    const puffs = Array.from({ length: 6 }, (_, j) => ({ t0: j * 0.085 + R.range(0, 0.05), a: dir(), r: R.range(5.5, 8.5), dist: R.range(18, 30), from: R.range(20, 24) }));
    const stars = Array.from({ length: 5 }, (_, j) => ({
        t0: 0.02 + j * 0.1 + R.range(0, 0.05), a: dir(), r: R.range(5.5, 7), dist: R.range(18, 32), from: R.range(20, 24),
        rot: R.range(0, TAU), spin: R.sign() * R.range(6, 11), drop: R.range(6, 12),
    }));
    const out = { puffs, stars };
    plans.set(seed, out);
    return out;
}

const starPts = (x, y, r, rot) => Array.from({ length: 10 }, (_, k) => {
    const rr = k % 2 ? r * 0.46 : r, a = rot + (k * Math.PI) / 5 - Math.PI / 2;
    return [x + Math.cos(a) * rr, y + Math.sin(a) * rr];
});

export function create(o) {
    const SM = fit(o.palette, 5), { puffs, stars } = plan(o.seed);
    return {
        update() {},
        draw(p, t) {
            for (const q of puffs) {
                const age = t - q.t0;
                if (age < 0 || age >= PUFF_LIFE) continue;
                const u = age / PUFF_LIFE, e = ease.outCubic(u), ca = Math.cos(q.a), sa = Math.sin(q.a);
                const x = ca * (q.from + q.dist * e), y = sa * (q.from + q.dist * e);
                const r = q.r * (u < 0.15 ? ease.outBack(u / 0.15, 2) : 1 - ease.inQuad(clamp((u - 0.4) / 0.6)));
                // two short streaks behind it while it is still flying fast
                if (u < 0.5) for (const s of [-1, 1]) {
                    const nx = -sa * s * r * 0.55, ny = ca * s * r * 0.55, l = q.r * (1.6 - 2.6 * u);
                    p.line(x - ca * r * 1.2 + nx, y - sa * r * 1.2 + ny, x - ca * (r * 1.2 + l) + nx, y - sa * (r * 1.2 + l) + ny, INK, 1 - u * 1.6);
                }
                if (r < 0.8) continue;
                p.circle(x, y, r + 1.3, INK);
                lobe(p, x, y, r, SM, SM, 0, 0, 1, 0, 0, 1);
            }
            for (const s of stars) {
                const age = t - s.t0;
                if (age < 0 || age >= STAR_LIFE) continue;
                const u = age / STAR_LIFE, e = ease.outCubic(u), ca = Math.cos(s.a), sa = Math.sin(s.a);
                // flung out, falling a little at the end; it winks out over its last frames
                if (u > 0.75 && Math.floor(age * 30) % 2) continue;
                const x = ca * (s.from + s.dist * e), y = sa * (s.from + s.dist * e) + s.drop * u * u;
                const r = s.r * (u < 0.12 ? ease.outBack(u / 0.12, 2) : 1 - 0.3 * clamp((u - 0.6) / 0.4)), rot = s.rot + s.spin * age;
                if (r < 1) continue;
                p.poly(starPts(x, y, r + 1.4, rot), STAR_INK);
                p.poly(starPts(x, y, r, rot), STAR[2]);
                p.poly(starPts(x - 0.4, y - 0.5, r * 0.78, rot), STAR[1]);
                p.poly(starPts(x - 0.8, y - 1, r * 0.34, rot), STAR[0]);
            }
        },
    };
}
