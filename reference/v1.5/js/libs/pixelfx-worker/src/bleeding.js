// Bleeding: src/fx/status/bleeding.js from pixelfx 0.3.0 (MIT; its beads, drops and splats follow Sprite Fusion's MIT
// blood), worn by a game character seen from above who keeps walking about while it bleeds. Changed in six ways:
// - the wounds are not fixed: the seed puts two or three of them anywhere on the trunk (seed-picked fractions of the
//   body's height and of each row's width), so every character, and every way it faces, bleeds in its own places;
// - everything is drawn to the body's size (sizeOf): a body 45 pixels tall bleeds at 1, a big one up to 2 (gashes,
//   patches, runs, beads, drops, splashes and spurts all grow, still in single pixels); the game reads a taller body
//   smaller and shows it scaled up, so a recording never needs more than twice the detail;
// - no flash of the whole body on the heartbeat: the silhouette is read once, and a walking frame would leave a red
//   ghost of the old one, so the game flashes the real sprite instead;
// - no pool under the feet: it would slide along with a walking character, so the game leaves its own blood on the
//   floor where it bleeds (red water puddles, which merge and grow);
// - drops land on a floor seen from above: each on its own row round the feet, splashing as a little oval, and the
//   splash only lasts a moment (the puddle stays behind as the game's);
// - no glow: blood does not shine in a dark dungeon.
import { fit, rand, smooth } from "../vendor/src/core/index.js";

export const meta = {
    name: "Bleeding",
    desc: "Bleeding: gashes open at random on the trunk, blood runs from them, beads swell, let go and fall to splash at the feet; each heartbeat squeezes a little spurt.",
    tags: ["status", "bleed", "blood", "dot", "debuff", "wound", "loop"],
    size: [96, 96], origin: [48, 72], duration: 2.4, loop: true, fps: 30,
    actor: 2,
    options: { palette: ["#350711", "#5e0c1b", "#931327", "#c71e33", "#f2384a", "#ff8a7a"], seed: 5 },
};

const D = meta.duration, BEAT = D / 2, G = 900;
const SPLASH = 0.7; // how long a drop's splash lasts on the floor
// the size everything is drawn at: 1 for a body REF pixels tall, never past MAX (the game reads a taller one smaller)
export const REF = 45;
export const MAX = 2;
export const sizeOf = (A) => Math.min(MAX, Math.max(0.6, A.h / REF));

// The body's rows: [left, right] of each (-1 where empty), in mask space.
function bodyOf(A) {
    const { w, h, data } = A.mask, on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && data[y * w + x] > 0;
    const rows = [];
    for (let y = 0; y < h; y++) {
        let l = -1, r = -1;
        for (let x = 0; x < w; x++) if (on(x, y)) { if (l < 0) l = x; r = x; }
        rows.push([l, r]);
    }
    return { w, h, on, rows };
}

// The wounds, in the effect's space (feet on the floor line y = 0). Each is a short slanted gash with the blood running
// down the body from its middle and beading at the end of the run. The seed picks the same fractions whatever the
// silhouette, so a character who turns keeps its wounds about where they were.
function woundsOf(A, seed) {
    const B = bodyOf(A), H = B.h, K = sizeOf(A), small = H < 30;
    const want = small ? 2 : 2 + (rand(seed, 1) < 0.55 ? 1 : 0);
    // a small body bleeds anywhere; a tall one below the head (the game's characters are big-headed: their faces reach
    // down to 60% of their height) and above the feet, never on bare skin (a face that hangs low, a hand)
    const top = H < 18 ? 0.3 : 0.6, span = H < 18 ? 0.5 : 0.28;
    const skin = (x, y) => {
        const c = A.pixels ? A.pixels[y * A.w + x] : 0, r = c & 255, g = (c >>> 8) & 255, b = (c >>> 16) & 255;
        return r > 160 && g > 110 && b > 80 && r >= g && g >= b && r - b > 20 && r - b < 120;
    };
    const bi = Math.round(2 * K), bj = Math.max(1, Math.round(K));
    const bare = (x, y) => { for (let j = -bj; j <= bj; j++) for (let i = -bi; i <= bi; i++) if (B.on(x + i, y + j) && skin(x + i, y + j)) return true; return false; };
    const out = [];
    for (let i = 0; out.length < want && i < 48; i++) {
        const my = Math.round((top + span * rand(seed, i, 2)) * (H - 1)), [l, r] = B.rows[my];
        if (l < 0 || r - l < 3 * K) continue;
        const mx = Math.round(l + 1.5 * K + (0.1 + 0.8 * rand(seed, i, 3)) * (r - l - 3 * K));
        if (!B.on(mx, my) || !B.on(mx, my + 1) || !B.on(mx - 1, my) || !B.on(mx + 1, my) || bare(mx, my)) continue;
        if (out.some((o) => Math.abs(o.mx - mx) < 5 * K && Math.abs(o.my - my) < 5 * K)) continue;
        // the run: down the body while there is body under it; two pixels wide on a big body
        const reach = 1 + Math.round((1 + 2.2 * rand(seed, i, 4)) * K);
        let run = 1;
        while (run < reach && B.on(mx, my + run + 1)) run++;
        const rw = K >= 1.5 ? 2 : 1;
        const mid = (l + r) / 2, side = mx < mid ? -1 : 1, slope = rand(seed, i, 5) < 0.5 ? -1 : 1;
        // the gash: a few pixels slanting one way, darkest in its middle third, a dark lip under it on a big body
        const len = Math.max(2, Math.round((rand(seed, i, 6) < 0.45 ? 3 : 2) * K)), cut = [];
        for (let j = 0; j < len; j++) {
            const x = mx - (len >> 1) + j, y = my - 1 + Math.round((j - (len - 1) / 2) * slope * 0.5), core = Math.abs(j - (len - 1) / 2) <= len / 6;
            if (B.on(x, y)) cut.push([A.x + x, A.y + y, core ? 0 : 1]);
            if (K >= 1.5 && B.on(x, y + 1)) cut.push([A.x + x, A.y + y + 1, core ? 1 : 2]);
        }
        // the blood soaked into what it wears round the gash: a lumpy patch, darkest at its edge, so the wound shows
        // on dark clothes too (smaller on a narrow body, a character seen from the side, or its wounds run into one)
        const narrow = Math.min(1, Math.max(0.6, (r - l + 1) / (22 * K))), sx = 2.6 * K * narrow, sy = 1.9 * K * narrow, soak = [];
        for (let dy = -Math.ceil(sy * 1.3); dy <= Math.ceil(sy * 1.3); dy++)
            for (let dx = -Math.ceil(sx * 1.3); dx <= Math.ceil(sx * 1.3); dx++) {
                const q = Math.hypot(dx / sx, dy / sy) * (0.75 + 0.5 * rand(seed, i, 11, dx * 7 + dy));
                if (q <= 1 && B.on(mx + dx, my + dy) && !skin(mx + dx, my + dy)) soak.push([A.x + mx + dx, A.y + my + dy, q > 0.6]);
            }
        // the drops leave from the bead and land on their own rows round the feet, behind or in front of them
        const drops = rand(seed, i, 7) < 0.5 ? 2 : 3, ground = [];
        for (let k = 0; k < drops; k++) ground.push(-1 + Math.floor(rand(seed, i, 8, k) * 4 * K) - (rand(seed, i, 9, k) < 0.25 ? Math.round(K) : 0));
        out.push({
            mx, my, x: A.x + mx, y0: A.y + my, yb: A.y + my + run + 1, rw, cut, soak, side, drops, ground,
            phase: rand(seed, i, 10), edge: Math.abs(mx - mid) / Math.max(1, (r - l) / 2),
        });
    }
    return out;
}

// a drop in flight, n pixels across: a bead lit at its top-left, with a tail when it is fast (Hugo's drop)
function drop(p, C, x, y, v, n, K) {
    const tail = Math.min(5 * K, v * 0.012);
    if (tail >= 1) for (let i = 0; i < Math.min(n, 2); i++) p.line(x + i, y - tail, x + i, y - 1, n >= 2 ? C[3] : C[2]);
    if (n === 1) return p.px(x, y, C[4]);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) p.px(x + i, y + j, i + j === 0 ? C[5] : i + j < n ? C[4] : i + j < n + 1 ? C[3] : C[2]);
}

// where a drop lands: an oval on a floor seen from above spreads, throws a crown of droplets that fall back round it,
// then darkens and is gone (the game's stain stays)
function splash(p, C, x, ground, age, big, seed, K) {
    if (age < 0 || age > SPLASH) return;
    // it goes by shrinking into the floor, not by dithering (a big splash would show the dither's grid)
    const fade = 1 - smooth(SPLASH - 0.3, SPLASH, age);
    if (fade < 0.08) return;
    const spread = smooth(0, 0.1, age), hw = (big ? 2.2 : 1.4) * K * (0.5 + 0.5 * spread) * (0.35 + 0.65 * fade);
    const ry = big ? Math.max(0.6, hw * 0.42) : Math.max(0.4, hw * 0.28);
    const wet = age < 0.25 ? 4 : age < 0.5 ? 3 : 2;
    for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++)
        for (let xx = Math.floor(x - hw); xx <= Math.ceil(x + hw); xx++) {
            const q = Math.hypot((xx + 0.5 - x) / hw, dy / ry);
            if (q > 1.2) continue;
            p.px(xx, ground + dy, q > 0.75 || dy < 0 ? C[wet - 1] : C[wet]);
        }
    if (age < 0.2) p.px(x - 0.5, ground, C[5]);
    // the crown: droplets thrown up and out, falling back to the floor beside the splash (as far again on a body twice the size)
    const s = Math.sqrt(K);
    if (age < 0.4 * s)
        for (let j = 0; j < (big ? 3 : 2) + (K >= 1.5 ? 1 : 0); j++) {
            const vx = (j % 2 ? 1 : -1) * (14 + 20 * rand(seed, j, 1)) * s, vy = -(36 + 36 * rand(seed, j, 2)) * s, tt = age;
            const dx = vx * tt, dy = vy * tt + 0.5 * G * tt * tt;
            if (dy <= 0) p.px(x + dx, ground + dy, j ? C[3] : C[4]);
        }
}

export function create(o) {
    const C = fit(o.palette, 6), K = sizeOf(o.actor), W = woundsOf(o.actor, o.seed);
    // the heartbeat squeezes its spurt out of the wound nearest the body's edge, outward
    const spurt = W.reduce((a, w) => (!a || w.edge > a.edge ? w : a), null);
    const head = K >= 1.6 ? 2 : 1, spurts = K >= 1.5 ? 8 : 6;
    return {
        update() {},
        draw(p, t) {
            const ph = ((t % BEAT) + BEAT) % BEAT, beat = Math.max(0, 1 - ph / 0.14);
            for (const w of W) {
                // the soaked patch, then the gash: dark in the middle, its ends a little lighter, wet on the lip under it
                for (const [x, y, rim] of w.soak) p.px(x, y, rim ? C[1] : C[2]);
                for (const [x, y, c] of w.cut) p.px(x, y, C[c]);
                p.px(w.x - w.side, w.y0, C[2]);
                // the run, catching the light on the heartbeat; its second column is in shadow
                for (let i = 0; i < w.rw; i++)
                    for (let y = w.y0; y < w.yb; y++) p.px(w.x + i, y, y === w.y0 ? (beat > 0.3 && !i ? C[5] : C[4]) : y >= w.yb - 1 ? C[3] : i ? C[1] : C[2]);
                // drops: a bead swells, sags, lets go, falls, splashes
                const period = D / w.drops;
                for (let k = 0; k < w.drops; k++) {
                    const born = w.phase * period + k * period, age = (((t - born) % D) + D) % D, swell = period * 0.55;
                    const big = (k + w.mx) % 2 === 0, ground = w.ground[k], n = Math.max(1, Math.round((big ? 2 : 1) * K));
                    const fall = Math.sqrt((2 * Math.max(1, ground - (w.yb + 2 * K))) / G);
                    if (age < swell) {
                        // a bead gathers at the end of the run, sags and stretches
                        const u = age / swell, len = Math.round((u < 0.35 ? 1 : u < 0.75 ? 2 : 3) * K) || 1;
                        for (let i = 0; i < w.rw; i++) for (let j = 0; j < len; j++) p.px(w.x + i, w.yb + j, j === len - 1 ? C[2] : i ? C[2] : C[3]);
                        if (u >= 0.75) p.px(w.x - 1, w.yb + len - 1, C[1]);
                        p.px(w.x, w.yb + Math.max(0, len - 2), u > 0.5 ? C[5] : C[4]);
                    } else if (age < swell + fall) {
                        const f = age - swell, y = w.yb + 2 * K + 0.5 * G * f * f;
                        drop(p, C, w.x, Math.min(y, ground), G * f, n, K);
                    } else splash(p, C, w.x, ground, age - swell - fall, big, w.mx * 31 + w.my * 7 + k, K);
                }
            }
            // the spurt: droplets streak out of the wound sideways and fall to the floor round the feet
            if (!spurt || ph >= 0.5) return;
            const s = Math.sqrt(K);
            for (let j = 0; j < spurts; j++) {
                const vx = spurt.side * (16 + 36 * rand(o.seed, j, 7)) * K, vy = -(12 + 44 * rand(o.seed, j, 8)) * s, tt = ph - j * 0.014;
                if (tt <= 0) continue;
                const floor = -1 + Math.round((j % 3) * K);
                const at = (a) => [spurt.x + vx * (1 - Math.exp(-1.2 * a)) / 1.2, spurt.y0 + travel(vy, G * 0.8, 0.6, a)];
                const [x, y] = at(tt), [x2, y2] = at(Math.max(0, tt - 0.02));
                if (y >= floor) continue;
                p.line(x2, y2, x, y, j % 3 ? C[3] : C[2]);
                for (let i = 0; i < head; i++) for (let jj = 0; jj < head; jj++) p.px(x + i, y + jj, i + jj ? C[3] : j % 2 ? C[5] : C[4]);
            }
        },
    };
}

// how far something has moved after age a, launched at speed v under acceleration g with linear drag d
const travel = (v, g, d, a) => (g / d) * a + ((v - g / d) * (1 - Math.exp(-d * a))) / d;

// room round a body of this size: the spurt flies about 30 pixels out (more on a big body), splashes land a few rows
// below the feet
export function canvasOf({ actor: A }) {
    const K = sizeOf(A), side = Math.ceil(Math.max(-A.x, A.x + A.w) + 36 * K), top = Math.ceil(-A.y + 12);
    return { width: side * 2, height: top + Math.ceil(10 * K), origin: [side, top] };
}

export { woundsOf };
