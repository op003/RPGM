// Blink sink: upstream Blink out (src/fx/arcane/blink-out.js, pixelfx 0.3.0, MIT; its crackling outline, white flash
// and squeeze into a line adapted from Sprite Fusion's open-source blink, https://www.spritefusion.com/pixel-art-vfx/movement,
// MIT License, Copyright (c) 2026 Hugo Duprez), turned into a character being pulled down into a rift under its feet,
// seen top-down. The light it gathers rises out of the floor round its feet; after the flash and the squeeze the line is
// not popped away in the air but dragged down into the floor from the head, a ring over the floor closing in on it,
// and at SWALLOW (Portal close's, so the rift flares as it goes under) a flash on the floor and the last motes spiral
// in after it. Two parts for the game: "in" while the body still shows, "out" from the flash, with the body hidden.
// A pure function of time.
import { PAL, fit, clamp, ease, rand, flare, band, TAU, WHITE } from "../vendor/src/core/index.js";
import { shades, squeezed, mote, streak } from "../vendor/src/fx/arcane/_lib.js";
import { SWALLOW } from "./portal.js";

const SY = 0.6;
const OUT = 0.32, SQUEEZE = 0.12, SINK = OUT + SQUEEZE, END = 1.1;

/** The stand-in character of a preview is hidden from the flash on: the effect draws it from then (the game hides its own). */
export const actorAlpha = (t) => (t < OUT ? 1 : 0);

/** Where each part starts on the effect's clock, and how long it lasts. */
export const PARTS = { in: { start: 0, seconds: OUT }, out: { start: OUT, seconds: END - OUT } };

export const meta = {
    name: "Blink sink",
    desc: "The character crackles with light rising out of the floor, flashes white, squeezes into a line and is dragged down into the floor after a closing ring.",
    tags: ["arcane", "blink", "teleport", "vanish", "portal", "top-down", "one-shot"],
    size: [136, 104],
    origin: [68, 76],
    duration: END,
    loop: false,
    fps: 30,
    bg: "ground",
    actor: 2,
    options: { palette: PAL.arcane, seed: 11, part: "in" },
};

/** Room for the body, the light round it and the ring and motes over the floor at its feet. */
export function canvasOf(o) {
    const A = o.actor, left = Math.ceil(Math.max(50, -A.x + 36)), right = Math.ceil(Math.max(50, A.x + A.w + 36)), top = Math.ceil(Math.max(64, -A.y + 26));
    return { width: left + right, height: top + 30, origin: [left, top] };
}

// what is drawn in from round the feet: light rising into the chest while it gathers, motes spiralling in after the
// swallow; each its own fixed numbers, so any frame can be drawn alone
const WISPS = Array.from({ length: 18 }, (_, i) => ({ a: rand(i, 1) * TAU, r: 14 + 18 * rand(i, 2), born: rand(i, 3) * (OUT - 0.16), life: 0.12 + 0.06 * rand(i, 4), c: rand(i, 5) }));
const MOTES = Array.from({ length: 22 }, (_, i) => ({ a: rand(i, 11) * TAU, r: 8 + 20 * rand(i, 12), born: SWALLOW - 0.08 + 0.18 * rand(i, 13), life: 0.22 + 0.14 * rand(i, 14), turn: 1.6 + 1.4 * rand(i, 15), c: rand(i, 16), size: 0.7 + 0.6 * rand(i, 17) }));

export function create(o) {
    const part = PARTS[o.part] ? o.part : "in", start = PARTS[part].start;
    const C = fit(o.palette, 8), A = o.actor, sh = shades(A);
    const mx = A.x + A.w / 2, my = A.y + A.h * 0.55;
    const inside = (x, y) => x >= 0 && y >= 0 && x < A.w && y < A.h && A.mask.data[y * A.w + x];
    // a point at angle a, r over the floor round the feet
    const floor = (a, r) => [mx + Math.cos(a) * r, Math.sin(a) * r * SY];

    function gather(p, t) {
        // the body brightens and an outline of light crackles round it, thicker as it gathers
        const k = t / OUT, f = Math.floor(t * 30);
        for (let y = 0; y < A.h; y++)
            for (let x = 0; x < A.w; x++) {
                if (inside(x, y)) p.light(A.x + x, A.y + y, C[6], k * k * (sh[y * A.w + x] === 1 ? 0.3 : 0.75));
                else if ((inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1)) && rand(x, y, f) < 0.25 + 0.65 * k)
                    p.px(A.x + x, A.y + y, k > 0.6 && rand(x, y, 7) < 0.5 ? WHITE : C[6]);
            }
        p.glow(mx, my, 30, C[5], 0.5 * k);
        // the rift's light rises out of the floor round the feet and rushes into the chest
        for (const w of WISPS) {
            const q = (t - w.born) / w.life;
            if (q < 0 || q > 1) continue;
            const [x0, y0] = floor(w.a, w.r), e = ease.outCubic(q), x = x0 + (mx - x0) * e, y = y0 + (my - y0) * e;
            const d = 3 * (1 - q) ** 2 / w.life;
            streak(p, x, y, (mx - x0) * d, (my - y0) * d, w.c < 0.5 ? C[6] : C[5], Math.min(1, q * 5));
        }
    }

    function sink(p, t) {
        if (t < OUT + 0.05) {
            // the flash
            squeezed(p, A, sh, 1, WHITE, C[6]);
            p.glow(mx, my, 40, C[5], 0.8);
        } else if (t < SINK) {
            // squeezed into a line
            const q = ease.inCubic((t - OUT - 0.05) / (SQUEEZE - 0.05));
            squeezed(p, A, sh, 1 - q, WHITE, C[6]);
            p.glow(mx, my, 34, C[5], 0.8);
        } else if (t < SWALLOW) {
            // the line is dragged down into the floor from the head, faster and faster, light streaming off its top
            const q = ease.inQuad((t - SINK) / (SWALLOW - SINK)), top = A.y * (1 - q);
            for (let y = top - 2; y <= 0; y++) p.dot(mx, y, y < top ? C[6] : WHITE, y < top ? 0.7 : 1);
            if (-top > 6) for (let y = top * 0.8; y <= 0; y++) (p.dot(mx - 1, y, C[5], 0.6), p.dot(mx + 1, y, C[5], 0.6));
            for (let i = 1; i <= 3; i++) {
                const y = top - 3 - i * (2 + 6 * q);
                if (y > A.y - 8) p.dot(mx + (i % 2 ? -1 : 1) * (i > 1 ? 2 : 0), y, C[5], 0.8 - i * 0.2);
            }
            p.glow(mx, top / 2, 24 + 6 * (1 - q), C[5], 0.85);
            p.glow(mx, 0, 10, WHITE, 0.3 + 0.4 * q);
        }
        // a ring over the floor closes in on the feet as it goes down
        if (t >= SINK - 0.04 && t < SWALLOW + 0.02) {
            const q = clamp((t - SINK + 0.04) / (SWALLOW + 0.02 - SINK + 0.04));
            band(p, mx, 0, 3 + 25 * (1 - ease.inQuad(q)), SY, Math.max(1, 2.5 * (1 - q) + 0.5), 0.6 + 0.6 * q, [C[3], C[5], C[6], WHITE], () => true, q > 0.75);
        }
        // swallowed: a flash on the floor where it went
        if (t >= SWALLOW && t < SWALLOW + 0.2) {
            const q = (t - SWALLOW) / 0.2;
            flare(p, mx, 0, 16 * Math.pow(1 - q, 1.5) + 2, 1 - q, C);
            if (q < 0.3) p.circle(mx, 0, 3 * (1 - q / 0.3) + 1, WHITE);
            p.glow(mx, 0, 30, C[5], 0.8 * (1 - q));
        }
        // and the last motes of it spiral in after it
        for (const m of MOTES) {
            const q = (t - m.born) / m.life;
            if (q < 0 || q > 1) continue;
            const at = (qq) => { const e = ease.inQuad(qq); return floor(m.a + m.turn * e, m.r * (1 - e)); };
            const [x, y] = at(q), [x2, y2] = at(Math.min(1, q + 0.03)), v = 0.03 * m.life;
            mote(p, x, y, (x2 - x) / v, (y2 - y) / v, m.c < 0.3 ? WHITE : m.c < 0.7 ? C[6] : C[5], m.size * (1 - 0.6 * q), Math.min(1, q * 5) * (1 - q * q), 0.35);
        }
    }

    return {
        update() {},
        draw(p, tt) {
            const t = start + tt;
            if (t < OUT) gather(p, t);
            else sink(p, t);
        },
    };
}
