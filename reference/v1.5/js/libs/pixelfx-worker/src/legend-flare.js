// Legend flare: the game's Light4 sprite redrawn as a pixel effect, looped under a legendary drop. Light4 is one field
// of brightness pushed through a gold ramp, so this is too: haze, rings, heart and rays add up per pixel, then the ramp
// colours the sum, which is why it stays one soft glow at a large pixel size. Only the rays keep a hard edge. The curves
// and the ray table were read off Light4 itself.
import { clamp, smooth, rand, TAU } from "../vendor/src/core/index.js";

export const meta = {
    name: "Legend flare",
    desc: "A soft gold flare behind a legendary drop: a white heart swells, rings of gold run out through an orange haze and thin rays lean to and fro, then it all sinks and flares again.",
    tags: ["pickup", "flare", "glow", "gold", "legendary", "loop"],
    duration: 2, loop: true, fps: 30,
    size: [132, 132], origin: [66, 66],  // shown at scale 1, so its pixels are as fine as the icon's
    options: {}
};

const FRAMES = 30;                 // Light4's own frames, over one loop
const S = 0.66;                    // our pixels per Light4 pixel: every length below is in Light4 pixels
const R = meta.size[0] / 2, SIZE = R * 2;

// Brightness, reach of the haze, size of the heart, and how much of the outer band shows, frame by frame.
const ones = (n) => new Array(n).fill(1);
const AMP = [.87, ...ones(26), .95, .9, .8];
const REACH = [.72, .78, .88, .98, ...ones(23), .9, .7, .55];
const HEART = [.7, .7, .7, .75, .75, .8, .8, .9, .95, ...ones(19), .75, .7];
const BAND = [0, 0, .4, .8, ...ones(17), .8, .6, .45, .3, .2, .1, 0, 0, 0];
const RAYS_ON = [.45, .6, .8, ...ones(23), .9, .62, .4, .28];

// The gold ramp: brightness (its red) to green and blue.
const RAMP = [[0, 0, 0], [20, 5, 0], [40, 11, 0], [60, 18, 0], [80, 29, 0], [100, 45, 0], [120, 68, 0], [140, 96, 0], [155, 121, 0], [170, 140, 4],
    [185, 163, 43], [200, 184, 86], [215, 210, 139], [230, 226, 189], [245, 243, 237], [255, 255, 255]];
const RG = new Uint8Array(256), RB = new Uint8Array(256);
for (let j = 0; j + 1 < RAMP.length; j++) {
    const [r0, g0, b0] = RAMP[j], [r1, g1, b1] = RAMP[j + 1];
    for (let r = r0; r <= r1; r++) {
        const u = (r - r0) / (r1 - r0);
        RG[r] = g0 + (g1 - g0) * u; RB[r] = b0 + (b1 - b0) * u;
    }
}

// The haze by radius, outside the heart.
const HAZE = [[0, 150], [24, 146], [30, 121], [36, 106], [42, 95], [48, 83], [54, 77], [60, 69], [66, 57], [72, 40], [78, 29], [84, 17], [90, 9], [97, 0]];
const HZ = new Float32Array(200);
for (let j = 0; j + 1 < HAZE.length; j++) {
    const [r0, a] = HAZE[j], [r1, b] = HAZE[j + 1];
    for (let r = r0; r <= r1; r++) HZ[r] = a + (b - a) * ((r - r0) / (r1 - r0));
}

// Rings of gold leave the heart and brake: born on a frame, slowing by a time constant in frames.
const RINGS = [[1.2, 1.6], [6.2, 3], [13.5, 3]];

// A ray is a wedge from the centre: angle at the start, angle at the turn (frame 18), strength, half width as an angle,
// length, the moment it is strongest. None of them spin: they lean over, then partway back, and neighbours lean opposite ways.
const TURN = 0.6;
const DEG = TAU / 360;
const RAYS = [
    [73, 55.5, 1, .058, 88, .55], [271, 258, 1, .046, 96, .45], [145.5, 133, .95, .06, 86, .15], [145.5, 168, .9, .055, 88, .5],
    [345.5, 351.5, .92, .06, 92, .6], [226, 259, .72, .038, 84, .3], [250.5, 249.5, .72, .05, 80, .5], [324, 323.5, .62, .03, 78, .25],
    [87.5, 91, .6, .026, 80, .35], [31, 45, .46, .034, 86, .7], [23.5, 11, .4, .03, 76, .6], [188.5, 203.5, .4, .026, 70, .5],
    [111, 123, .28, .028, 80, .7]
].map(([a0, a1, k, w, len, peak]) => ({a0: a0 * DEG, d: (a1 - a0) * DEG, k, w, len, peak}));

const at = (table, f) => {
    const n = table.length, i = Math.floor(f), u = f - i;
    return table[((i % n) + n) % n] * (1 - u) + table[(((i + 1) % n) + n) % n] * u;
};

// Fine radial grain: the serrated rim of the haze and the streaks through it. One lap of periodic noise.
const GRAIN = new Float32Array(1024);
for (let i = 0; i < 1024; i++) {
    const u = i / 1024;
    let v = 0;
    for (const [n, w, s] of [[46, .5, 1], [83, .32, 2], [131, .18, 3]]) {
        const f = u * n, a = Math.floor(f), b = f - a, e = b * b * (3 - 2 * b);
        v += w * (rand(a % n, s, 21) * (1 - e) + rand((a + 1) % n, s, 21) * e);
    }
    GRAIN[i] = v * 2 - 1;
}

// Each pixel's place in Light4's disc is fixed, so it is worked out once.
const RAD = new Float32Array(SIZE * SIZE), ANG = new Float32Array(SIZE * SIZE);
for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
        const dx = x + .5 - R, dy = y + .5 - R, i = y * SIZE + x;
        RAD[i] = Math.hypot(dx, dy) / S;
        ANG[i] = (Math.atan2(dy, dx) + TAU) % TAU;
    }

// Leans fast, slows into the turn, and comes partway back.
const lean = (ph) => (ph < TURN ? Math.sin((ph / TURN) * Math.PI / 2) : 1 - 0.32 * smooth(TURN, 1, ph));

// The look "bare" leaves out the round heart, for an icon with a Legend halo in its place.
export const create = (o) => ({update() {}, draw: (p, t) => draw(p, t, o.look !== "bare")});

function draw(p, t, round) {
    const ph = ((t / meta.duration) % 1 + 1) % 1, f = ph * FRAMES - .5;
    const amp = at(AMP, f), reach = at(REACH, f), heart = at(HEART, f), band = at(BAND, f), on = at(RAYS_ON, f), L = lean(ph);
    const rays = RAYS.map((r) => ({...r, a: r.a0 + r.d * L, s: r.k * on * (.66 + .34 * Math.cos((ph - r.peak) * TAU)), white: smooth(.55, .95, r.k)}));
    const rings = RINGS.map(([born, tau]) => ({age: f - born, r: 58 * (1 - Math.exp(-(f - born) / tau))})).filter((g) => g.age > 0 && g.age < 8);
    const drift = Math.sin(ph * TAU) * 6;      // the grain leans with the rays, a little

    p.shade(-R, -R, R, R, (x, y, out) => {
        const i = (Math.floor(y) + R) * SIZE + Math.floor(x) + R, r = RAD[i], th = ANG[i];
        const grain = GRAIN[Math.floor((th / TAU) * 1024 + drift) & 1023];
        let I = 0, W = 0;

        // The haze, its rim torn by the grain and streaked more the further out it is.
        const q = (r * (1 - grain * .1 * smooth(38, 84, r))) / reach;
        if (q < 97) {
            const n = q | 0, u = q - n;
            I += (HZ[n] * (1 - u) + HZ[n + 1] * u) * amp * (1 + grain * .3 * smooth(26, 70, r));
        }
        // The band of light it holds at about two thirds out.
        const b = (r - 56) / 15;
        if (b * b < 1) I += 28 * band * amp * (1 - b * b) * (1 - b * b);

        // Rings of gold running out through it.
        for (let j = 0; j < rings.length; j++) {
            const g = rings[j], d = (r - g.r) / 11;
            if (d * d < 1) I += 44 * clamp(1 - g.age / 8) * (1 - d * d) * (1 - d * d) * amp;
        }

        // Rays: thin at the heart, widest and whitest out past halfway. Their edge is one pixel of coverage, not a step,
        // so a thin wedge stays a fine line instead of breaking into dashes, with a little light beside it.
        for (let j = 0; j < rays.length; j++) {
            const a = rays[j], u = r / a.len;
            if (u >= 1) continue;
            let d = Math.abs(th - a.a);
            if (d > Math.PI) d = TAU - d;
            const across = d * r * S, half = a.w * r * S * .8, past = across - half;
            if (past >= 2) continue;
            const edge = clamp(.5 - past), e = half > 0 ? clamp(across / half) : 1, P = (.2 + .8 * smooth(.08, .42, u)) * (1 - smooth(.7, 1, u));
            I += 170 * a.s * P * ((1 - .3 * e * e) * edge + (past > 0 ? .12 * (1 - past / 2) : 0));
            W += 120 * a.white * a.s * edge * (1 - e * e) * smooth(.25, .5, u) * (1 - smooth(.66, .94, u));
        }

        // The white heart.
        const h = r / heart;
        if (round && h < 24) I += h < 9 ? 112 - h : 103 * (1 - smooth(9, 24, h));

        const n = Math.min(255, I) | 0, R8 = Math.min(255, n + W) | 0, G8 = Math.min(255, RG[n] + W) | 0, B8 = Math.min(255, RB[n] + W * .94) | 0;
        if (R8 + G8 + B8 === 0) return;
        out.l = (0xff000000 | (B8 << 16) | (G8 << 8) | R8) >>> 0;
        out.k = 1;
    });
}
