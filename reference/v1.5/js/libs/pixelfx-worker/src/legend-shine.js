// Legend shine: a legendary drop catching the light, after upstream Coin spin (src/fx/pickups/coin-spin.js): the item is
// the show, so a hard-edged flash crosses exactly its own pixels, and a star pops where the flash leaves it. Small stars
// wink one after another off the points of its outline. Its glints follow Sprite Fusion's open-source pickup
// (https://www.spritefusion.com/pixel-art-vfx/pickup), MIT License, Copyright (c) 2026 Hugo Duprez. As the flash passes, the
// icon's outline lights up too (Legend halo's rimOf), in the recording: it is the whole of the gilding, on a drop or on an
// equipment slot, and an equipment slot's bullets have their opacity set from outside.
import { rand, sparkle, smooth, hex, TAU, WHITE } from "../vendor/src/core/index.js";
import { rimOf } from "./legend-halo.js";

export const meta = {
    name: "Legend shine",
    desc: "A hard flash sweeps across an icon's own pixels and a star pops where it leaves, while little stars wink off the points of its outline.",
    tags: ["pickup", "shine", "sparkle", "gold", "legendary", "loop"],
    duration: 2, loop: true, fps: 30,
    size: [68, 68], origin: [34, 50],    // as Legend halo, so the two line up on an icon
    actor: 1, options: {seed: 7}
};

const SWEEP_AT = 0.5, SWEEP = 0.34;
const RIM_REST = 0.1, RIM_PEAK = 0.85, RIM_UP = 0.133, RIM_DOWN = 0.267;   // the outline's light: at rest, and as the flash passes
const CORE = 2.2, SHOULDER = 5.5, BEND = 2;   // half widths of the flash's white and pale bands, and how far it bows
const STAR_LIFE = 0.42, TWINKLES = 6, TWINKLE_LIFE = 0.4, DRIFT = 8;
const STAR_ARM = 7, BIG_ARM = 4.5, SMALL_ARM = 3;   // Coin spin's arms, scaled from its 7 px coin to an icon of about 16
const PALE = hex("#fff6c4"), GOLD = hex("#ffe066"), SHOULDER_COLOUR = hex("#ffe9a0");
const [W, H] = meta.size, [OX, OY] = meta.origin;

function rimLight(t) {
    const s = t - SWEEP_AT;
    if (s <= 0 || s >= RIM_UP + RIM_DOWN) return RIM_REST;
    return s < RIM_UP ? RIM_REST + (RIM_PEAK - RIM_REST) * s / RIM_UP : RIM_PEAK + (RIM_REST - RIM_PEAK) * (s - RIM_UP) / RIM_DOWN;
}

// Where the outline comes to a point: the furthest pixel each way from its middle, none too near another.
function points(cells) {
    const mx = cells.reduce((s, c) => s + c.x, 0) / cells.length, my = cells.reduce((s, c) => s + c.y, 0) / cells.length;
    const found = [];
    for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU, dx = Math.cos(a), dy = Math.sin(a);
        let best = cells[0], far = -Infinity;
        for (const c of cells) {
            const d = (c.x - mx) * dx + (c.y - my) * dy;
            if (d > far) { far = d; best = c; }
        }
        // a little clear of the outline
        const spot = {x: best.x + dx * 3, y: best.y + dy * 3};
        if (found.every((f) => Math.hypot(f.x - spot.x, f.y - spot.y) >= 8)) found.push(spot);
    }
    return found;
}

export function create(o) {
    const A = o.actor, cells = [], rim = rimOf(A);
    for (let y = 0; y < A.h; y++)
        for (let x = 0; x < A.w; x++) {
            if (!A.mask.data[y * A.w + x]) continue;
            const cx = x + A.x, cy = y + A.y;
            // u runs towards the upper left, where the light is; v across it
            cells.push({x: cx, y: cy, u: -(cx + cy) * Math.SQRT1_2, v: (cx - cy) * Math.SQRT1_2});
        }
    const us = cells.map((c) => c.u), vs = cells.map((c) => c.v), U0 = Math.min(...us), U1 = Math.max(...us);
    const V = (Math.min(...vs) + Math.max(...vs)) / 2, VR = Math.max(1, (Math.max(...vs) - Math.min(...vs)) / 2);
    const exit = cells.find((c) => c.u === U1), spots = points(cells);
    for (const c of cells) c.u -= BEND * ((c.v - V) / VR) ** 2;

    const twinkles = Array.from({length: TWINKLES}, (_, i) => ({
        spot: spots[Math.floor(rand(i, o.seed, 1) * spots.length)],
        at: (i / TWINKLES) * meta.duration + rand(i, o.seed, 3) * 0.1, big: i % 2 === 0,
    }));

    return {
        update() {},
        draw(p, time) {
            const t = time % meta.duration, s = (t - SWEEP_AT) / SWEEP, lit = rimLight(t);
            p.shade(-OX, -OY, W - OX, H - OY, (x, y, out) => {
                const c = rim[(Math.floor(y) + OY) * W + Math.floor(x) + OX];
                if (!c) return;
                out.l = c;
                out.k = lit;
            });
            if (s > 0 && s < 1) {
                const front = U0 - SHOULDER + (U1 - U0 + 2 * SHOULDER + BEND) * smooth(0, 1, s);
                for (const c of cells) {
                    const d = Math.abs(c.u - front);
                    if (d < CORE) p.light(c.x, c.y, WHITE, 1);
                    else if (d < SHOULDER) p.light(c.x, c.y, SHOULDER_COLOUR, 0.6);
                }
            }
            const star = (t - SWEEP_AT - SWEEP * 0.8) / STAR_LIFE;
            if (star > 0 && star < 1) {
                const k = Math.sin(star * Math.PI);
                sparkle(p, exit.x, exit.y, 1 + (STAR_ARM - 1) * k, PALE, GOLD, 0.6 * k);
            }
            for (const w of twinkles) {
                const age = ((t - w.at) % meta.duration + meta.duration) % meta.duration;
                if (age > TWINKLE_LIFE) continue;
                const k = Math.sin((age / TWINKLE_LIFE) * Math.PI);
                sparkle(p, w.spot.x, w.spot.y - age * DRIFT, (w.big ? BIG_ARM : SMALL_ARM) * k, w.big ? WHITE : PALE, GOLD, 0.4 * k);
            }
        },
    };
}
