// Top-down adaptation of pixelfx 0.3.0 src/fx/spawn/disintegrate.js. Its flickering outline, white silhouette flash
// and the body's own pixels flying off as bits of light are adapted from Sprite Fusion's open-source movement
// (https://www.spritefusion.com/pixel-art-vfx/movement), MIT License, Copyright (c) 2026 Hugo Duprez.
// Upstream is a 24 x 38 figure on a side-on floor line. Here every reach follows the body's size on a 0.6-tilt ground,
// ash settles round the body instead of along one line, and upstream's floor ring is gone: only the light and the dust remain.
import { Particles, Lights, P, Rng, fit, sparkle, clamp, smooth, ease, rand, noise, noise2, TAU, WHITE, mix, scale } from "../vendor/src/core/index.js";
import { bodyOf, rimOf } from "../vendor/src/fx/spawn/_lib.js";

export const meta = {
    name: "Disintegrate",
    desc: "The character crackles with light, flashes white, then peels away from the head down: each pixel flares white-hot and streams off on the wind as a cooling mote of light.",
    size: [176, 100],
    origin: [48, 86],
    duration: 3.4,
    loop: false,
    fps: 30,
    actor: 2,
    options: {
        palette: ["#120a26", "#2a1658", "#3d2f9c", "#3f68d4", "#3fa8ec", "#86e0ff", "#d6f8ff", "#ffffff"],
        accent: ["#7a3ae4", "#b682ff", "#ecd2ff"],
        wind: 1,
        seed: 5
    }
};

// A look recolours the light from the sprite's own colours, and each mote cools through the material it came from:
// the warm one (the golem's crimson crystal, Asaba's orange hair) through palette, the rest (pale stone, cream fur) through accent.
const LOOKS = {
    golem: {
        palette: ["#2b1328", "#622b49", "#8d2e59", "#bc3b5f", "#dd4763", "#ff4856", "#ffb9ad", "#ffffff"],
        accent: ["#687461", "#a7c5a9", "#c1dcc5"],
        byMaterial: true, wash: 0.45
    },
    asaba: {
        palette: ["#3a3633", "#6d3c29", "#9c5818", "#c1793e", "#ffa258", "#ffb884", "#ffd4b0", "#ffffff"],
        accent: ["#9c5818", "#d7ad7e", "#ece0d2"],
        byMaterial: true, wash: 0.55
    }
};
const warm = c => (c & 255) > ((c >> 8) & 255) * 1.15; // hex() packs red in the low byte

const SY = 0.6, FLASH = 0.42, WHITE_T = 0.07, P0 = FLASH + WHITE_T, PEEL = 1.2;
/** Seconds into the effect at which it draws the whole body itself, so the game can hide the real one. */
export const BODY_AT = FLASH - 0.1;

/** What the effect's reaches scale by: 1 for the 24 x 38 figure upstream draws. */
export const sizeOf = actor => Math.max(actor.w, actor.h, 38) / 38;

export function create(o) {
    const look = LOOKS[o.look] ?? o, C = fit(look.palette, 8), A = fit(look.accent, 3), R = new Rng(o.seed), W = o.wind;
    // how strongly the light tints the body: a colder ramp over warm stone turns it to something else entirely
    const WASH = look.wash ?? 1;
    // what a mote cools through after its white flare: the main ramp, or the accent for variety
    const COOL = [[C[6], C[5], C[5], C[4]], [A[2], A[1], A[1], A[0]], [WHITE, C[6], C[5], C[5]]];
    const body = bodyOf(o.actor, C), rim = rimOf(body), top = body.y, H = body.h, K = sizeOf(o.actor);
    const MID = body.x + body.w / 2, CORE_Y = top + H * 0.47;
    // a standing body lights the floor at its feet, a heap lying on the floor under its middle
    const FLOOR = H > body.w ? 0 : CORE_Y;
    const ps = new Particles({ rng: R, sparks: [C[7], C[6], C[5], C[3]] }), lights = new Lights();
    // when each pixel lets go: row by row from the crown, a ragged front, the rim a beat before the middle
    for (const b of body.list) {
        const u = (b.y - top) / H;
        b.key = u + 0.14 * (rand(b.mx, b.my, 3) - 0.5) + 0.05 * noise(b.mx * 0.45, 7) - (b.edge ? 0.03 : 0);
        b.gone = false;
    }
    const front = time => -0.06 + 1.14 * ease.inOutSine(clamp((time - P0) / PEEL));
    const motes = [];
    // the wind: a steady push with gusts, and a slow swirl so neighbouring motes travel in sheets
    const gust = time => 0.7 + 0.5 * (noise(time * 1.6, 11) * 0.5 + 0.5);
    const coolFor = b => look.byMaterial ? COOL[warm(b.c) ? (R.chance(0.2) ? 2 : 0) : 1]
        : COOL[R.chance(0.3) ? 1 : R.chance(0.3) ? 2 : 0];
    let t = 0, flashed = false;

    function letGo(b) {
        b.gone = true;
        const lo = (b.y - top) / H > 0.76 && R.chance(0.22), kind = lo ? 2 : R.chance(0.42) ? 1 : R.chance(0.07) ? 3 : 0;
        if (kind === 3) {
            ps.spawn(P.STAR, b.x, b.y, R.range(-6, 14) * W, R.range(-26, -8), R.range(0.6, 1.1), R.chance(0.5) ? C[6] : WHITE, R.range(1, 2.2));
            return;
        }
        const life = kind === 2 ? R.range(0.7, 1.2) : kind === 1 ? R.range(0.25, 0.5) : R.range(0.9, 1.7);
        // a pop off the body, outward from its middle and up, before the wind takes it
        const out = ((b.x + 0.5 - MID) / K) * R.range(2, 6);
        motes.push({
            x: b.x + 0.5, y: b.y + 0.5, vx: (out + R.range(-6, 16)) * (kind === 2 ? 0.4 : 1), vy: kind === 2 ? R.range(-30, -8) : R.range(-46, -8),
            life, max: life, c: b.c, kind, lift: R.range(0.4, 1.4), cool: coolFor(b), own: R.chance(0.2), rest: false, seed: R.range(0, 100),
            floor: b.y + R.range(2, 9)
        });
    }

    return {
        update(dt) {
            t += dt;
            // the charge: light gathers into the body in streaks
            if (t < FLASH - 0.05 && R.chance(0.55)) {
                const a = R.range(0, TAU), D = R.range(22, 44) * K, T = R.range(0.16, 0.26), v = (D * 3) / (Math.exp(3 * T) - 1);
                const x = MID + Math.cos(a) * D, y = CORE_Y + Math.sin(a) * D * SY, l = Math.hypot(x - MID, y - CORE_Y) || 1;
                ps.spawn(P.STREAK, x, y, ((MID - x) / l) * v, ((CORE_Y - y) / l) * v, T, R.chance(0.5) ? C[6] : C[5]);
            }
            if (!flashed && t >= FLASH) {
                flashed = true;
                lights.add(MID, CORE_Y, 64, C[4], 0.85 * WASH, 0.6);
                lights.add(MID, CORE_Y, 30, WHITE, 0.8, 0.14);
                for (let i = 0; i < 14 * K; i++) {
                    const a = R.range(0, TAU), sp = R.range(50, 150);
                    ps.spawn(P.STAR, MID + R.range(-6, 6) * K, CORE_Y + R.range(-10, 10), Math.cos(a) * sp, Math.sin(a) * sp * SY - 25, R.range(0.35, 0.8), R.pick([WHITE, C[6], C[5]]), R.range(0.6, 1.8));
                }
            }
            // the peel front eats the body
            if (t >= P0) {
                const f = front(t);
                for (const b of body.list) if (!b.gone && b.key < f) letGo(b);
            }
            // the wind drops once the body is gone, and the last motes hang in the air
            const g = gust(t) * (1 - 0.55 * smooth(P0 + PEEL, P0 + PEEL + 1.2, t));
            for (let i = motes.length - 1; i >= 0; i--) {
                const m = motes[i];
                if ((m.life -= dt) <= 0) {
                    motes.splice(i, 1);
                    continue;
                }
                if (m.kind === 2) {
                    // heavier ash: drifts a little, falls, settles on the floor and glows out
                    if (m.rest) continue;
                    m.vx += (W * 30 * g - m.vx * 1.2) * dt;
                    m.vy += 260 * dt - m.vy * 1.2 * dt;
                    m.x += m.vx * dt;
                    const ny = m.y + m.vy * dt;
                    if (m.vy > 0 && ny >= m.floor) {
                        if (m.vy > 50) (m.vy *= -0.35), (m.vx *= 0.6), (m.y = m.floor - 0.1);
                        else (m.rest = true), (m.y = m.floor);
                    } else m.y = ny;
                    continue;
                }
                const age = m.max - m.life, k = Math.min(1, age / 0.15);
                const fx = W * (100 * g + 30 * noise2(m.x * 0.07, m.y * 0.07 - t * 0.8, 3)) * k;
                const fy = (-30 * m.lift + 42 * noise2(m.x * 0.06 + 40, m.y * 0.06 - t * 1.1, 5)) * k;
                const drag = m.kind === 1 ? 3 : 1.5;
                m.vx += (fx - m.vx * drag) * dt;
                m.vy += (fy - m.vy * drag) * dt;
                m.x += m.vx * dt;
                m.y += m.vy * dt;
            }
            ps.update(dt);
            lights.update(dt);
        },
        drawBack(p) {
            // a cold pool on the floor while the body burns away
            const pool = smooth(0.1, FLASH, t) * (1 - smooth(P0 + PEEL * 0.8, P0 + PEEL + 0.6, t));
            if (pool > 0) p.glow(MID, FLOOR - 1, 30 * K, C[4], 0.22 * WASH * pool);
        },
        draw(p) {
            const f = front(t);
            // charge: a crackling outline that thickens, the rim of the body catching light
            if (t < FLASH) {
                const k = t / FLASH, fr = Math.floor(t * 30);
                for (const c of rim) {
                    const h = rand(c.mx * 61 + c.my, fr, 7);
                    if (h < 0.12 + 0.62 * k * k) p.px(c.x, c.y, k > 0.72 && rand(c.mx, c.my, fr) < 0.5 ? WHITE : h < 0.2 ? C[6] : C[5]);
                }
                p.glow(MID, CORE_Y, 26 * K, C[4], 0.42 * WASH * k);
                p.glow(MID, CORE_Y, 12 * K, C[6], 0.25 * WASH * k * k);
            }
            // the body: drawn by us from the shudder on, flashing white, then charged, glowing hot at the front
            if (t >= BODY_AT) {
                const shake = t < FLASH ? (Math.floor(t * 60) % 2 ? 1 : -1) * 0.6 : 0, white = t >= FLASH && t < P0;
                for (const b of body.list) {
                    if (b.gone) continue;
                    let c;
                    if (white) c = b.edge ? C[6] : WHITE;
                    else if (t < FLASH) c = b.edge ? mix(b.c, C[6], 0.7) : mix(b.c, C[5], 0.25 * WASH);
                    else {
                        const d = b.key - f, above = !body.on(b.mx, b.my - 1) || body.cell(b.mx, b.my - 1).gone;
                        c = above && d < 0.06 ? WHITE : d < 0.03 ? mix(b.c, C[6], 0.7) : d < 0.1 ? mix(b.c, C[5], 0.4 * WASH) : b.edge ? mix(b.c, C[5], 0.5 * WASH) : mix(b.c, C[4], 0.16 * WASH);
                    }
                    p.px(b.x + shake, b.y, c);
                }
                if (white) {
                    p.glow(MID, CORE_Y, 34 * K, C[5], 0.7);
                    sparkle(p, MID, CORE_Y - 3, 9 * K, C[6], C[4], 0.5);
                }
            }
            // light rides the peel front down the body
            if (t >= P0 && f < 1.05) {
                const fy = top + clamp(f) * H, k = 1 - smooth(0.85, 1.05, f);
                p.glowLine(body.x, fy, body.x + body.w, fy, 8, C[5], 0.32 * WASH * k);
                p.glow(MID, fy, 22 * K, C[4], 0.2 * WASH * k);
            }
            // the motes: flare white, cool down the ramp, leave a short tail, dither out
            for (const m of motes) {
                const age = m.max - m.life, k2 = m.life / m.max, a = k2 < 0.35 ? k2 / 0.35 : 1;
                let c;
                if (age < 0.034) c = mix(m.c, WHITE, 0.55);
                else if (age < 0.06) c = WHITE;
                else if (age < 0.15) c = m.cool[0];
                else {
                    const u = (age - 0.15) / Math.max(0.05, m.max - 0.15), cc = m.cool[1 + Math.min(2, Math.floor(u * 3))];
                    c = m.own && u < 0.5 ? mix(m.c, cc, 0.55) : cc;
                    if (m.kind === 0 && Math.sin(t * 21 + m.seed) > 0.8) c = m.cool[0];
                }
                if (m.kind === 2) {
                    p.dot(m.x, m.y, c, a);
                    p.glow(m.x, m.y, 3, C[5], 0.3 * k2);
                    continue;
                }
                const sp = Math.hypot(m.vx, m.vy), ux = m.vx / (sp || 1), uy = m.vy / (sp || 1);
                if (sp > 30 && m.kind === 0) p.dot(m.x - ux * 1.2, m.y - uy * 1.2, scale(c, 0.6), a * 0.85);
                if (sp > 85 && m.kind === 0) p.dot(m.x - ux * 2.4, m.y - uy * 2.4, scale(c, 0.4), a * 0.6);
                p.dot(m.x, m.y, c, a);
                if (k2 > 0.15) p.glow(m.x, m.y, 2.5, c, (m.kind === 1 ? 0.16 : 0.11) * k2);
            }
            ps.draw(p);
            lights.draw(p);
        }
    };
}
