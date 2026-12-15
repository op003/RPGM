// Fight cloud (ケンカ煙): the brawl cloud of Japanese cartoons, two people rolling about inside a ball of dust. Local work
// for the nurse sisters' quarrel: the smoke is Big explosion's (the vendored `lobe`, a cel-shaded ball lit from the top
// left), turned white, with a dark line round it so it reads on the hospital's white floor.
// The fight keeps throwing up smoke: a solid core (rows of puffs on a 0.6-tilt floor that hide the fighters and the cut
// edge of their heads) is wrapped in puffs that burst out of it all the time, swell, fly off and thin away within a
// fraction of a second, each emitter on a whole number of cycles of the loop so the loop has no seam. Fists punch the
// core out, it shakes and sways, and puffs are kicked out of it with speed lines.
// The game shows the sisters' heads popping in and out between two layers: this file (the core and the puffs bursting
// from its back and sides, under the heads) and Fight cloud front (fight-cloud-front.js: the core's two lower rows, the
// puffs bursting from its foot and the kicked puffs, over them), one seed.
// Three parts (o.part): "in" bursts out from the middle, "hold" is a seamless loop, "out" stops the bursts and breaks the
// core up. Each is a pure function of time on one clock, so in runs into the loop's first frame and out starts from it.
import { fit, clamp, ease, Rng, TAU, hex } from "../vendor/src/core/index.js";
import { lobe } from "../vendor/src/fx/explosions/_lib.js";

// one export a line: the bundler keeps only the first name of a list
export const IN = 0.5;
export const LOOP = 2.4;
export const OUT = 0.9;
/** Where each part starts on the effect's clock, and how long it lasts or loops. */
export const PARTS = { in: { start: 0, seconds: IN }, hold: { start: IN, loop: LOOP }, out: { start: IN + LOOP, seconds: OUT } };
// Big explosion's smoke ramp (lit to dark) in white, its shadows a cool grey.
export const SMOKE = ["#ffffff", "#f1f2f6", "#dcdde6", "#b8b9c9", "#8e8ea3"];
const INK = hex("#5e5c6e"), SHADOW = hex("#2c2836");
// The cloud's size: every length below is multiplied by it (1 was the first, too big for two people grappling). The
// puffs keep their pixels; change FRONT_TOP (and the game's copy of it) with it.
const K = 0.75;
// The core's middle and the oval its surface lies on, for the bursts.
const CX = 0, CY = -42 * K, RX = 68 * K, RY = 36 * K;
// Rows of the core, back to front: y of the row, its half width, how many, their radius. The last two rows are the front
// layer: the game hides the bodies and the heads' chins behind them. Their puffs only ever swell out from their own size
// and the top row only ever rises, so that size is the least the front covers (its top edge never sinks under
// FRONT_TOP + 5), and the row is packed close: a dip between two puffs would bare the cut edge of a head.
const ROWS = [
    { y: -76, w: 34, n: 4, r: [15, 19] },
    { y: -60, w: 54, n: 5, r: [16, 20] },
    { y: -43, w: 66, n: 6, r: [15, 19] },
    { y: -22, w: 70, n: 11, r: [14, 16], front: true, steady: true },
    { y: -8, w: 58, n: 6, r: [11, 14], front: true },
].map((row) => ({ ...row, y: row.y * K, w: row.w * K, r: row.r.map((v) => v * K) }));
export const FRONT_TOP = -28;
// Emitters of bursting puffs: so many round the back and sides, so many at the foot (in front); and so many on the face
// of the core, so its middle boils too (the back ones behind the heads, the front ones below their chins).
const BACK_BURSTS = 46, FRONT_BURSTS = 18, INNER_BACK = 26, INNER_FRONT = 30;

export const meta = {
    name: "Fight cloud",
    desc: "A white brawl cloud of cartoon smoke that keeps throwing up puffs that burst, fly off and thin away, is punched out from inside and kicks out small puffs; it bursts out, loops and breaks up.",
    tags: ["smoke", "cloud", "fight", "cartoon", "loop"],
    size: [208, 132], origin: [104, 100],
    duration: IN, loop: false, fps: 30,
    options: { palette: SMOKE, seed: 5, part: "in" },
};

// A pulse that wraps round the loop: 1 at phase c, 0 further than w away.
const pulse = (ph, c, w) => {
    const d = Math.abs(((ph - c + 1.5) % 1) - 0.5);
    return d >= w ? 0 : Math.pow(1 - d / w, 2);
};
const wrap = (v) => ((v % 1) + 1) % 1;

// Everything that does not move with time, worked out once per seed.
const plans = new Map();
function plan(seed) {
    if (plans.has(seed)) return plans.get(seed);
    const R = new Rng(seed * 7919 + 101), core = [];
    ROWS.forEach((row, ri) => {
        for (let i = 0; i < row.n; i++) {
            const u = row.n === 1 ? 0 : i / (row.n - 1) * 2 - 1;
            // rows bow down at their ends, so the cloud is round rather than a stack of bars
            const x = u * row.w + R.range(-1, 1) * (row.front ? 1.5 : 4) * K, y = row.y + (Math.abs(u) * (ri < 3 ? 10 : -3) + R.range(-2.5, 2.5)) * K;
            core.push({
                // the top front row swells least: its top edge is where the heads' chins hide, it should not climb over a face
                x, y, r: R.range(row.r[0], row.r[1]) * (1 - 0.12 * Math.abs(u)), front: !!row.front, steady: !!row.steady, boil: row.steady ? 0.08 : 0.18,
                f1: R.int(2, 5), p1: R.range(0, TAU), f2: R.int(2, 4), p2: R.range(0, TAU),
                // when the burst reaches it, when it breaks up
                d0: R.range(0, 0.12) + 0.05 * Math.hypot(x / (70 * K), (y - CY) / (34 * K)), d1: R.range(0, 0.28),
                ox: x / (70 * K) + R.range(-0.4, 0.4), oy: -0.5 - R.range(0, 0.8),
            });
        }
    });
    // The bursts: each emitter throws up one puff after another, k a loop, from a new place each time (that place is
    // the same every loop). Back ones come out of the top and sides; front ones out of the foot, low and sideways, so
    // they do not cover the heads. Inner ones swell up out of the core's face and sink back into it.
    const kinds = [[BACK_BURSTS, false, false], [FRONT_BURSTS, true, false], [INNER_BACK, false, true], [INNER_FRONT, true, true]];
    // k puffs a loop each: 5 to 9, so a puff lives 0.27 to 0.48 s and the cloud never settles
    const bursts = kinds.flatMap(([n, front, inner]) => Array.from({ length: n }, () => ({ front, inner, k: R.pick([5, 6, 6, 7, 8, 9]), o: R.range(0, 1) })));
    bursts.forEach((b, i) => (b.i = i));
    // six punches a loop: a fist pushes the core out round one point of its rim
    const punches = Array.from({ length: 6 }, (_, k) => {
        const a = (k / 6) * TAU + R.range(-0.5, 0.5) - Math.PI / 2;
        return { c: k / 6 + R.range(0, 0.1), a, x: Math.cos(a) * 66 * K, y: CY + Math.sin(a) * 40 * K };
    });
    // eight puffs kicked out of the cloud a loop, some of them low along the floor. None is in the air as the loop wraps
    // (the last is down by 0.87 of it), so the burst runs into the loop and the loop into the break-up without one
    // popping up or vanishing.
    const kicks = Array.from({ length: 8 }, (_, k) => {
        const low = k % 3 === 2, side = k % 2 ? 1 : -1;
        const a = low ? (side > 0 ? 0.15 : Math.PI - 0.15) : -Math.PI / 2 + side * R.range(0.5, 1.3);
        return { c: 0.04 + k * 0.09 + R.range(0, 0.03), a, r: R.range(5, 7.5) * K, dist: R.range(22, 32) * K, low };
    });
    const out = { core, bursts, punches, kicks };
    plans.set(seed, out);
    return out;
}

// Where an emitter's puff of cycle c starts and goes: the same every loop.
function burstOf(seed, b, c) {
    const R = new Rng((seed * 131 + b.i * 977 + (((c % b.k) + b.k) % b.k) * 61 + 7) >>> 0);
    if (b.inner) {
        if (!b.front) {
            // anywhere on the upper part of the core's face, swelling up and a little out
            const u = Math.sqrt(R.next()), a = R.range(0, TAU), x = Math.cos(a) * 52 * K * u, y = (-54 + Math.sin(a) * 20 * u) * K;
            const dx = x / (60 * K) + R.range(-0.3, 0.3), dy = -0.6 + R.range(-0.2, 0.2), l = Math.hypot(dx, dy);
            return { x, y, dx: dx / l, dy: dy / l, r: R.range(9, 15) * K, dist: R.range(5, 12) * K };
        }
        // all over the front rows, billowing out from their middle line: down over the foot and out at the sides; the
        // ones going up start low and go only a third as far, so the top edge boils but stays under the faces
        const x = R.range(-64, 64) * K, y = R.range(-26, 0) * K, mid = -14 * K;
        let dx = x / (64 * K) + R.range(-0.4, 0.4), dy = (y - mid) / (14 * K) + R.range(-0.3, 0.3);
        const l = Math.hypot(dx, dy) || 1, up = dy < 0;
        return { x, y, dx: dx / l, dy: dy / l, r: R.range(8, 13) * K, dist: R.range(6, 13) * K * (up ? 0.3 : 1) };
    }
    const th = b.front ? R.range(0.45, Math.PI - 0.45) : R.pick([R.range(-Math.PI + 0.1, -0.1), R.range(-0.5, 0.35), R.range(Math.PI - 0.35, Math.PI + 0.5)]);
    const ca = Math.cos(th), sa = Math.sin(th), rho = R.range(0.88, 1.12);
    const x = CX + ca * RX * rho, y = CY + sa * RY * rho + (b.front ? 8 * K : 0);
    // out from the core, the top ones rising, the foot ones running along the floor
    let dx = ca, dy = b.front ? sa * 0.25 : sa * 0.85 - 0.35;
    const l = Math.hypot(dx, dy) || 1;
    return { x, y, dx: dx / l, dy: dy / l, r: (b.front ? R.range(8, 12) : R.range(10, 17)) * K, dist: (b.front ? R.range(12, 24) : R.range(16, 34)) * K };
}

// The cloud at a moment: part and t on that part's clock. Returns the puffs to draw (solid or thinning), the kicked
// puffs and how dark the shadow is.
function state(seed, part, t) {
    const { core, bursts, punches, kicks } = plan(seed);
    // everything periodic runs on the wrapped phase w: the loop's last frame then comes back to its first bit for bit
    // (sin(TAU * k + a) is not exactly sin(a) in floating point, and a see-through seam turns that into a pixel)
    const ph = part === "in" ? (t - IN) / LOOP : t / LOOP, w = wrap(ph);
    const shakeX = (1.6 * Math.sin(TAU * 12 * w) + 3 * Math.sin(TAU * 2 * w)) * K, shakeY = 1.2 * K * Math.sin(TAU * 17 * w + 0.7);
    // the burst out of the middle: offsets from it grow, sizes swell
    const grow = part === "in" ? ease.outCubic(clamp(t / 0.4)) : 1, swell = part === "in" ? ease.outCubic(clamp((t - 0.12) / 0.3)) : 1;
    const list = [];
    for (const q of core) {
        const wob = 3 * K, sway = Math.sin(TAU * q.f2 * w + q.p2), bob = Math.sin(TAU * q.f2 * w + q.p2 + 1.3), breathe = Math.sin(TAU * q.f1 * w + q.p1);
        let x = q.x + wob * sway + shakeX, y = q.y + wob * 0.75 * bob + shakeY;
        let r = q.r * (1 + q.boil * breathe);
        // the front rows only swell out from their size, and the top one only rises: its top edge never sinks
        if (q.front) {
            r = q.r * (1 + q.boil * (0.5 + 0.5 * breathe));
            if (q.steady) y = q.y - wob * 0.3 * (0.5 + 0.5 * bob) + Math.min(0, shakeY);
        }
        for (const k of punches) {
            const b = pulse(w, k.c, 0.05), near = Math.max(0, 1 - Math.hypot(q.x - k.x, q.y - k.y) / (34 * K));
            if (b * near <= 0) continue;
            x += Math.cos(k.a) * 10 * K * b * near;
            y += Math.sin(k.a) * 8 * K * b * near;
            r *= 1 + 0.28 * b * near;
        }
        if (part === "in") {
            // each puff flies to its place and swells past its size before it settles
            const k = clamp((t - q.d0) / 0.3), e = ease.outCubic(k);
            x = q.x * 0.15 + (x - q.x * 0.15) * e;
            y = CY + (y - CY) * e;
            r *= k <= 0 ? 0 : ease.outBack(k, 2.2);
        } else if (part === "out") {
            // it breaks up: each puff drifts off and shrinks away, some sooner than others
            const k = clamp((t - q.d1) / 0.55), e = ease.outCubic(k);
            x += q.ox * 18 * K * e;
            y += q.oy * 14 * K * e;
            r *= 1 - ease.inQuad(k);
        }
        if (r >= 0.8) list.push({ x, y, r, a: 1, front: q.front });
    }
    // the bursts: swell out of the core, fly off, shrink a little and thin away
    for (const b of bursts) {
        const pos = w * b.k - b.o, c = Math.floor(pos), u = pos - c, life = LOOP / b.k;
        // the break-up throws up nothing new; the burst before the loop shows nothing yet
        if (part === "out" && t - u * life >= 0) continue;
        const s = burstOf(seed, b, c), e = ease.outCubic(u);
        let r = s.r * (u < 0.16 ? ease.outBack(u / 0.16, 1.8) : 1 - 0.35 * clamp((u - 0.55) / 0.45));
        const a = 1 - ease.inQuad(clamp((u - 0.5) / 0.5));
        r *= swell;
        if (r < 0.8 || a <= 0.02) continue;
        const x = CX + (s.x - CX) * grow + s.dx * s.dist * e + shakeX * 0.6, y = CY + (s.y - CY) * grow + s.dy * s.dist * e + shakeY * 0.6;
        list.push({ x, y, r, a, front: b.front, inner: b.inner });
    }
    // the inner bursts over the core they swell out of
    list.sort((u, v) => (u.inner ? 1000 : 0) + u.y - ((v.inner ? 1000 : 0) + v.y));
    const flung = [];
    // kicked puffs, on the loop's clock (the burst throws its own)
    const kick = (k, age, life) => {
        if (age < 0 || age >= life) return;
        const u = age / life, e = ease.outCubic(u), ca = Math.cos(k.a), sa = Math.sin(k.a);
        const x0 = ca * 64 * K, y0 = CY + (sa * (k.low ? 4 : 40) + (k.low ? 32 : 0)) * K;
        flung.push({ x: x0 + ca * k.dist * e + shakeX * (1 - u), y: y0 + sa * k.dist * (k.low ? 0.3 : 0.8) * e - (k.low ? 3 * K * e : 0), r: k.r * (1 - ease.inQuad(u)), a: 1, ca, sa, u });
    };
    if (part === "hold") for (const k of kicks) kick(k, wrap(w - k.c) * LOOP, 0.4);
    // the burst throws its own, all down before the loop starts (the last leaves at 0.19 s and lands by 0.49 s)
    if (part === "in") kicks.forEach((k, i) => kick({ ...k, dist: k.dist * 1.5, r: k.r * 1.3 }, t - 0.06 - i * 0.018, 0.3));
    const shadow = part === "in" ? ease.outCubic(clamp(t / 0.3)) : part === "out" ? 1 - clamp((t - 0.15) / 0.6) : 1;
    return { list, flung, shadow };
}

// A thin dark ring round a puff that is thinning away, fading sooner than the puff (a ring left on its own reads as a
// soap bubble).
const thinRing = (p, x, y, r, a) => {
    a *= a;
    const R1 = r + 1.3;
    p.each(x - R1, y - R1, x + R1, y + R1, (lx, ly, sx, sy) => {
        const d = Math.hypot(lx - x, ly - y);
        if (d > r && d <= R1) p.blendPx(sx, sy, INK, a);
    });
};
// A line over the top of a puff swelling out of the core's face, as cartoon clouds draw the seam where a nearer puff
// lies over the ones behind it: white on white shading alone barely shows, and the middle of the cloud would look
// still. (Under it, the next puff down would cover it.) It follows the puff as it swells, sinks and thins, and tapers
// off at both ends.
const seam = (p, x, y, r, a) => {
    const R1 = r + 1.2;
    p.each(x - R1, y - R1, x + R1, y + R1, (lx, ly, sx, sy) => {
        const dx = lx - x, dy = ly - y, d = Math.hypot(dx, dy);
        if (d <= r || d > R1) return;
        const k = -dy / d;   // 1 straight above, 0 level with the middle
        if (k > 0.05) p.blendPx(sx, sy, INK, a * Math.min(1, (k - 0.05) * 3));
    });
};
// Puffs as Big explosion draws its smoke (cel-shaded, style 1): the solid ones share one outline round them all (each
// first drawn a little larger in ink, so it only shows round the whole); the thinning ones carry their own see-through
// ring, except on the core's face, where a whole ring would read as a bubble: there a seam under it shows the puff.
const drawPuffs = (p, list, SM) => {
    for (const q of list) if (q.a >= 0.99) p.circle(q.x, q.y, q.r + 1.3, INK);
    for (const q of list) {
        if (q.a >= 0.99) lobe(p, q.x, q.y, q.r, SM, SM, 0, 0, 1, 0, 0, 1);
        else {
            if (!q.inner) thinRing(p, q.x, q.y, q.r, q.a);
            lobe(p, q.x, q.y, q.r, SM, SM, 0, 0, q.a, 0, 0, 1);
        }
        if (q.inner) seam(p, q.x, q.y, q.r, 0.75 * q.a * q.a);
    }
};
const drawFlung = (p, flung, SM) => {
    for (const f of flung) {
        // two short streaks behind a puff while it is still flying fast
        if (f.u < 0.45) for (const s of [-1, 1]) {
            const nx = -f.sa * s * f.r * 0.55, ny = f.ca * s * f.r * 0.55, l = f.r * (1.4 - 2 * f.u);
            p.line(f.x - f.ca * f.r * 1.2 + nx, f.y - f.sa * f.r * 1.2 + ny, f.x - f.ca * (f.r * 1.2 + l) + nx, f.y - f.sa * (f.r * 1.2 + l) + ny, INK, 1 - f.u);
        }
        if (f.r >= 0.8) drawPuffs(p, [f], SM);
    }
};

/** create() for one layer: front draws only the front rows, the bursts at the foot and the kicked puffs. */
export const build = (front) => function create(o) {
    const part = PARTS[o.part] ? o.part : "in", SM = fit(o.palette, 5), seed = o.seed;
    return {
        update() {},
        draw(p, t) {
            const s = state(seed, part, t);
            if (front) {
                drawPuffs(p, s.list.filter((q) => q.front), SM);
                drawFlung(p, s.flung, SM);
                return;
            }
            // the cloud's shadow on the floor
            if (s.shadow > 0) {
                const rx = 86 * K * (0.6 + 0.4 * s.shadow), ry = rx * 0.6 * 0.32;
                p.each(-rx, 2 - ry, rx, 2 + ry, (x, y, sx, sy) => {
                    const d = Math.hypot(x / rx, (y - 2) / ry);
                    if (d < 1) p.blendPx(sx, sy, SHADOW, 0.26 * s.shadow * (d < 0.8 ? 1 : 0.6));
                });
            }
            // the whole core (its front rows again in the front layer, so the two layers never leave a gap), the bursts
            // from its back and sides
            drawPuffs(p, s.list.filter((q) => q.a >= 0.99 || !q.front), SM);
        },
    };
};

export const create = build(false);
