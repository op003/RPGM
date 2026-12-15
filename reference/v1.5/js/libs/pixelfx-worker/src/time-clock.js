// The running clock of upstream Time stop (src/fx/arcane/time-stop.js, pixelfx 0.3.0, MIT), without its slowing, its
// freeze drained of colour and its shatter, and without what flies about it (motes, stars off the hand, ripples): only
// the clock going round, laid flat on the floor (SY as deep as it is wide, as every floor effect of the game) under the
// feet of whoever wears watch 84 (「时间差不多咯！」).
// One seamless loop, a pure function of time: the long hand ticks round the hour marks REVS times and the short hand,
// geared to it, once, so both come back to where they began; the floor glows under the tip of the long hand.
// Nothing here knows how many watches are worn: the game plays it at a tenth of its pace for each (the instance's rate),
// a tick a second for one. So slow, upstream's snap a hair past each mark would drag on for most of a second: each tick
// is a clean jump, all a tick shows is one still frame, and a frame a tick (10 a second) is all it needs.
import { PAL, fit, TAU } from "../vendor/src/core/index.js";

// the ground's tilt, as in every other floor effect of the game
export const SY = 0.6;
// the face's radius on the floor (upstream's)
const RC = 26;
// a tick every TICK seconds, PER_REV of them round the face, REVS turns of the long hand to the loop
const TICK = 0.1, PER_REV = 12, REVS = 4, TICKS = PER_REV * REVS, D = TICK * TICKS;

export const meta = {
    name: "Time clock",
    desc: "A clock face lying on the floor, its hands ticking round, the floor glowing under the long hand's tip.",
    tags: ["arcane", "time", "clock", "magic", "ground", "loop", "top-down"],
    size: [104, 64],
    origin: [52, 32],
    duration: D,
    loop: true,
    fps: 10,
    bg: "ground",
    options: { palette: PAL.arcane, seed: 14 },
};

// whole ticks gone by in the loop, 0..TICKS-1: the time is settled onto the tick grid first, so 3 / 30 / 0.1 comes to 1
// and not a hair under, and the loop's last frame leads into its first
const tickOf = (t) => {
    const u = Math.floor(Math.round((t / TICK) * 1e6) / 1e6);
    return ((u % TICKS) + TICKS) % TICKS;
};
const longAt = (n) => -Math.PI / 2 + (n / PER_REV) * TAU;
const shortAt = (n) => -Math.PI / 2 + 0.9 + (n / TICKS) * TAU;
// a point on the floor, r out at angle a, as it shows on screen
const flat = (a, r) => [Math.cos(a) * r, Math.sin(a) * r * SY];

// a 1 px oval on the floor (gold-ring's)
function oval(p, r, c, a = 1) {
    if (r < 0.5) return;
    for (let j = 0, n = Math.ceil(r * TAU * 1.5) + 6; j < n; j++) {
        const g = (j / n) * TAU;
        p.dot(Math.cos(g) * r, Math.sin(g) * r * SY, c, a);
    }
}
// light on the floor round x, y: a glow r across, pressed into the tilt
function floorGlow(p, x, y, r, c, k) {
    if (r < 1 || k <= 0.004) return;
    const cx = p.toX(x, y), cy = p.toY(x, y), ry = r * SY;
    for (let sy = Math.floor(cy - ry); sy <= Math.ceil(cy + ry); sy++) {
        const dy = (sy + 0.5 - cy) / ry;
        for (let sx = Math.floor(cx - r); sx <= Math.ceil(cx + r); sx++) {
            const dx = (sx + 0.5 - cx) / r, d = dx * dx + dy * dy;
            if (d >= 1) continue;
            const f = 1 - Math.sqrt(d);
            p.add(sx, sy, c, f * f * k);
        }
    }
}
// light hugging the rim, R out on the floor, falling off over w (upstream glowRing, on the tilt)
function floorGlowRing(p, R, w, c, k) {
    if (w < 1 || k <= 0.004) return;
    const cx = p.toX(0, 0), cy = p.toY(0, 0), E = R + w;
    for (let sy = Math.floor(cy - E * SY); sy <= Math.ceil(cy + E * SY); sy++) {
        const z = (sy + 0.5 - cy) / SY;
        for (let sx = Math.floor(cx - E); sx <= Math.ceil(cx + E); sx++) {
            const d = Math.abs(Math.hypot(sx + 0.5 - cx, z) - R) / w;
            if (d >= 1) continue;
            const f = 1 - d;
            p.add(sx, sy, c, f * f * k);
        }
    }
}

export function create(o) {
    const C = fit(o.palette, 8);

    // the face, in ramp K: glass, rims, minute dots and hour ticks, hands, hub (upstream's, on the floor)
    function face(p, n) {
        const K = C, r = RC;
        p.each(-r - 1, -r * SY - 1, r + 1, r * SY + 1, (x, y, sx, sy) => {
            const z = y / SY, d2 = (x * x + z * z) / (r * r);
            if (d2 <= 1) p.blendPx(sx, sy, K[1], 0.3 + 0.35 * d2);
        });
        oval(p, r + 0.5, K[6]);
        oval(p, r - 1.5, K[4]);
        oval(p, r + 2, K[3], 0.6);
        for (let i = 0; i < 60; i++) {
            const a = (i / 60) * TAU;
            if (i % 5) p.dot(...flat(a, r - 3.5), K[4], 0.8);
            else {
                const q = i % 15 === 0;
                p.line(...flat(a, r - (q ? 8 : 6.5)), ...flat(a, r - 3), q ? K[7] : K[6]);
            }
        }
        oval(p, r * 0.3, K[4], 0.8);
        const ha = shortAt(n), sa = longAt(n);
        p.beam(0, 0, ...flat(ha, r * 0.48), 2.6, (u, v) => (v < 0.5 ? K[6] : K[4]));
        p.line(...flat(sa + Math.PI, 5), ...flat(sa, r - 4), (u) => (u > 0.75 ? K[7] : K[6]));
        p.line(...flat(sa + Math.PI, 4.5), ...flat(sa + Math.PI, 2), K[5]);
        p.ellipse(0, 0, 2.2, 1.6, K[5]);
        p.ellipse(0, 0, 1.2, 0.8, K[7]);
    }

    return {
        update() {},
        drawBack(p) {
            // the floor lit beneath the clock
            floorGlow(p, 0, -1, 40, C[4], 0.25);
        },
        draw(p, t) {
            const n = tickOf(t);
            face(p, n);
            floorGlow(p, 0, 0, RC * 1.9, C[4], 0.32);
            floorGlowRing(p, RC, 7, C[5], 0.28);
            // the floor under the long hand's tip, lit where it stands (upstream lit it at each tick)
            floorGlow(p, ...flat(longAt(n), RC - 4), 16, C[6], 0.3);
        },
    };
}
