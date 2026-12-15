// Built on src/disintegrate.js: the body's own pixels let go and fly off as cooling motes, but here a gate pulls them.
// The side nearest the gate goes first, and the motes draw together into the three arms of a whirl that winds into it.
// Motes run on a closed curve rather than being stepped, so a tail is simply the same curve a moment earlier.
import { Rng, fit, sparkle, clamp, smooth, ease, rand, noise, TAU, WHITE, mix, scale } from "../vendor/src/core/index.js";
import { bodyOf, rimOf } from "../vendor/src/fx/spawn/_lib.js";

export const meta = {
    name: "Gate absorb",
    desc: "The character is gripped by a gate: its rim crackles, it strains toward the gate, and from the near side on its pixels tear away and spiral into the gate's centre.",
    size: [220, 220],
    origin: [110, 150],
    duration: 1.8, // played at twice the rate: 0.9 s on screen, a fresh frame every game frame
    loop: false,
    fps: 30,
    actor: 2,
    options: {
        palette: ["#0e0a2e", "#1c1458", "#3225a0", "#4f3fe0", "#8a5cff", "#c77dff", "#ffc2f5", "#ffffff"],
        to: [64, -30], // the gate's centre, from the feet
        seed: 5
    }
};

/** Seconds into the effect at which it draws the whole body itself, so the game can hide the real one. */
export const BODY_AT = 0;

const GRIP = 0.15, PEEL = 0.55, LIFE = [0.7, 1.05], STRAIN = 0.08;
// the gate is taller than it is wide, and so is the whirl in it
const ASPECT = 1.3, WHIRL = 40, TURN = 2.1, EYE = 3, ARMS = 3, SPIN = 5.5;
// how far a mote strays outward on its way round
const FLING = 0.15;
/** The angle of an arm at radius r: wound tighter toward the centre, the whole whirl turning. */
const armAt = (r, time) => time * SPIN + TURN * Math.log((WHIRL + EYE) / (r + EYE));
/** The way to the nearest arm from angle a: one arm's span at most, so no mote crosses the gate to reach one. */
const toArm = a => { const span = TAU / ARMS; return a - Math.round(a / span) * span; };

/** How far the motes reach from the gate's centre: the far corner of the body, as the whirl measures it. */
function reach({ actor, to }) {
    const far = (x, y) => Math.hypot(x - to[0], (y - to[1]) / ASPECT);
    const x0 = actor.x, x1 = actor.x + actor.w, y0 = -actor.h;
    return Math.max(WHIRL, far(x0, y0), far(x1, y0), far(x0, 0), far(x1, 0)) * (1 + FLING);
}

/** The body and every orbit round the gate, with room for the gate's own light. */
export function canvasOf(o) {
    const { actor, to } = o, R = reach(o), m = 12;
    const left = Math.ceil(Math.max(-actor.x, R - to[0]) + m), top = Math.ceil(Math.max(actor.h, R * ASPECT - to[1]) + m);
    const right = Math.ceil(Math.max(actor.x + actor.w, to[0] + R) + m), bottom = Math.ceil(Math.max(0, to[1] + R * ASPECT) + m);
    return { width: left + right, height: top + bottom, origin: [left, top] };
}

export function create(o) {
    const C = fit(o.palette, 8), R = new Rng(o.seed), [SX, SY] = o.to;
    const body = bodyOf(o.actor, C), rim = rimOf(body);
    // who goes when: near the gate first, a ragged front, the rim a beat before the middle
    const dist = b => Math.hypot(b.x - SX, (b.y - SY) / ASPECT);
    let near = Infinity, far = 0;
    for (const b of body.list) {
        const d = dist(b);
        if (d < near) near = d;
        if (d > far) far = d;
    }
    const span = Math.max(1, far - near);
    for (const b of body.list) {
        b.key = (dist(b) - near) / span + 0.22 * (rand(b.mx, b.my, 3) - 0.5) + 0.08 * noise(b.mx * 0.4 + b.my * 0.4, 7) - (b.edge ? 0.03 : 0);
        b.gone = false;
    }
    const front = time => -0.14 + 1.3 * ease.inOutSine(clamp((time - GRIP) / PEEL));
    // what is left strains toward the gate, the near side first
    const strain = time => STRAIN * smooth(0, GRIP + PEEL, time);
    const motes = [];
    let t = 0;

    function letGo(b) {
        b.gone = true;
        const k = strain(t), x = b.x + (SX - b.x) * k, y = b.y + (SY - b.y) * k, dy = (y - SY) / ASPECT, r = Math.hypot(x - SX, dy);
        motes.push({
            c: b.c, t0: t, life: R.range(LIFE[0], LIFE[1]), r, off: toArm(Math.atan2(dy, x - SX) - armAt(r, t)), glow: R.chance(0.16),
            own: R.range(0.18, 0.4), fling: R.range(0, FLING), width: R.range(-0.28, 0.28)
        });
    }
    // measured from its arm, so it sets off from the body and only the distance to the arm has to close
    const place = (m, u) => {
        const r = m.r * (1 - Math.pow(u, 1.25)) * (1 + m.fling * Math.sin(Math.PI * u));
        const a = armAt(r, m.t0 + u * m.life) + m.off * (1 - smooth(0.05, 0.6, u)) + m.width * smooth(0, 0.3, u);
        return [SX + Math.cos(a) * r, SY + Math.sin(a) * r * ASPECT];
    };
    const whirl = time => smooth(0, 0.3, time) * (1 - smooth(1.35, 1.7, time));
    const gulp = time => smooth(1.1, 1.4, time) * (1 - smooth(1.4, 1.72, time));

    return {
        update(dt) {
            t += dt;
            if (t >= GRIP) {
                const f = front(t);
                for (const b of body.list) if (!b.gone && b.key < f) letGo(b);
            }
            for (let i = motes.length - 1; i >= 0; i--) if (t - motes[i].t0 >= motes[i].life) motes.splice(i, 1);
        },
        drawBack(p) {
            // the whirl: thin streams winding down into the gate, along the arms the motes gather on
            const v = whirl(t);
            if (v <= 0) return;
            for (let arm = 0; arm < ARMS; arm++) {
                for (let s = 0.04; s < 1; s += 0.012) {
                    const r = WHIRL * s, a = (arm / ARMS) * TAU + armAt(r, t), fade = v * (1 - s) * smooth(0, 0.16, s);
                    p.dot(SX + Math.cos(a) * r, SY + Math.sin(a) * r * ASPECT, s < 0.4 ? C[5] : C[4], Math.min(1, fade * 1.5));
                }
            }
            p.glow(SX, SY, 30, C[3], 0.34 * v);
        },
        draw(p) {
            const f = front(t), k = strain(t), grip = smooth(0, GRIP, t);
            // the grip: light crackles round the outline
            if (t < GRIP + PEEL * 0.5) {
                const fr = Math.floor(t * 30);
                for (const c of rim) {
                    const h = rand(c.mx * 61 + c.my, fr, 7);
                    if (h < 0.1 + 0.3 * grip) p.px(c.x + (SX - c.x) * k, c.y + (SY - c.y) * k, h < 0.16 ? C[6] : C[5]);
                }
            }
            // the body: what is still whole, hot along the tear
            for (const b of body.list) {
                if (b.gone) continue;
                const d = b.key - f;
                const c = d < 0.04 ? WHITE : d < 0.1 ? mix(b.c, C[6], 0.6) : b.edge ? mix(b.c, C[5], 0.4 * grip) : mix(b.c, C[4], 0.06 * grip);
                p.px(b.x + (SX - b.x) * k, b.y + (SY - b.y) * k, c);
            }
            // the motes: flare, cool from their own colour into the gate's, and burn brighter as they fall in
            for (const m of motes) {
                const u = (t - m.t0) / m.life, a = u > 0.9 ? (1 - u) / 0.1 : 1;
                const c = u < 0.04 ? WHITE : u < m.own ? mix(m.c, C[6], (u - 0.04) / (m.own - 0.04)) : mix(C[6], WHITE, (u - m.own) / (1 - m.own) * 0.7);
                const [x, y] = place(m, u);
                if (u > 0.12) {
                    const [x1, y1] = place(m, u - 0.04), [x2, y2] = place(m, u - 0.08), [x3, y3] = place(m, u - 0.12);
                    p.dot(x3, y3, scale(c, 0.35), a * 0.3);
                    p.dot(x2, y2, scale(c, 0.55), a * 0.55);
                    p.dot(x1, y1, scale(c, 0.75), a * 0.8);
                }
                p.dot(x, y, c, a);
                if (m.glow) p.glow(x, y, 3, C[5], 0.16);
            }
            // the gate swallows
            const g = gulp(t);
            if (g > 0) {
                p.glow(SX, SY, 30, C[5], 0.5 * g);
                sparkle(p, SX, SY, 7 * g, C[6], C[5], 0.3 * g);
            }
        }
    };
}
