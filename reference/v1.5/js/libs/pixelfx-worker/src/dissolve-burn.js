// Dissolve burn on an icon: src/fx/spawn/dissolve-burn.js from pixelfx 0.3.0 (MIT), whose flames that cool into smoke,
// embers and smouldering glow are adapted from Sprite Fusion's open-source fire (https://www.spritefusion.com/pixel-art-vfx/fire),
// MIT License, Copyright (c) 2026 Hugo Duprez. Upstream burns its 24 x 38 stock character; here it burns whatever icon the
// game sends (o.actor, the icon's own pixels, its lowest row on the floor line), so the tongues of flame, the seam's light
// and what flies off it follow the icon's own width on each row instead of a fixed figure. The icon stands untouched until
// IGNITE (upstream's seam is already alight on its first frame), so the game can swap its own icon for this one unseen.
// It has no act: nothing holds the icon.
import { Particles, Lights, P, PF, Rng, fit, clamp, smooth, ease, rand, noise, WHITE, hex, mix } from "../vendor/src/core/index.js";
import { bodyOf } from "../vendor/src/fx/spawn/_lib.js";

export const meta = {
    name: "Dissolve burn",
    desc: "An ember seam lights at the bottom of an icon and climbs it: above it the icon scorches and smoulders, at it flames lick up, below it there's only falling ash, embers and smoke.",
    tags: ["spawn", "death", "burn", "fire", "ash", "dissolve", "embers", "one-shot", "icon"],
    // upstream's 96 x 112 with room below the floor line: an icon in a slot has no floor to hide its light
    size: [112, 136],
    origin: [56, 100],
    duration: 3.6,
    loop: false,
    fps: 30,
    actor: 1,
    options: {
        palette: ["#2a0e08", "#5a1a0c", "#a8320f", "#e8601a", "#ff9a2e", "#ffd25a", "#fff3c0", "#ffffff"],
        ash: ["#2a2428", "#4a4248", "#6e6670"],
        seed: 16,
    },
};

/** Seconds into the effect before anything burns: until then it draws the icon exactly as it is. */
export const IGNITE = 0.15;
const BURN = 1.9, CHAR = [hex("#100908"), hex("#22130e"), hex("#3a2016")];
// how much of upstream's light it keeps: an icon is bright where upstream's figure is dark, and the full light
// washes the seam, the char and the flames over it all to one white bar
const WASH = 0.5;

export function create(o) {
    const C = fit(o.palette, 8), A = fit(o.ash, 3), R = new Rng(o.seed), floor = () => 0;
    const body = bodyOf(o.actor, C), H = body.h;
    // when each pixel catches: row by row from the bottom, a ragged, licking front; the rim a beat early
    for (const b of body.list) {
        b.key = (body.h - 1 - b.my) / H + 0.08 * (rand(b.mx, b.my, 3) - 0.5) + 0.06 * noise(b.mx * 0.35, 4) - (b.edge ? 0.02 : 0);
        b.gone = false;
    }
    // how far the icon reaches on each row, for the seam's light and what it throws off; an empty row borrows the nearest
    const spans = Array.from({length: H}, () => null);
    for (const b of body.list) {
        const s = spans[b.my] ||= [b.x, b.x];
        s[0] = Math.min(s[0], b.x);
        s[1] = Math.max(s[1], b.x);
    }
    for (let d = 1; spans.includes(null) && d < H; d++)
        for (let my = 0; my < H; my++) spans[my] ||= spans[my - d] || spans[my + d] || null;
    const spanAt = (y) => spans[clamp(Math.round(y - body.y), 0, H - 1)] || [body.x, body.x + body.w - 1];

    // nothing until IGNITE; then upstream's front, already a little way into the bottom row
    const front = (t) => (t < IGNITE ? -1 : -0.04 + 1.1 * ease.inOutSine(clamp((t - IGNITE) / BURN)));
    const ps = new Particles({rng: R, ground: floor, sparks: [C[6], C[5], C[4], C[3]]}), lights = new Lights();
    let t = 0;
    // a life that ends before the effect does
    const left = (a, b) => Math.max(0.05, Math.min(R.range(a, b), meta.duration - 0.1 - t));
    // tongues of flame along the seam, licking up the icon still standing: layered, flickering, swaying.
    // Upstream's six span its 24 px figure; an icon gets one about every four pixels of its width.
    const count = Math.max(3, Math.round(body.w / 4));
    const tongues = Array.from({length: count}, (_, i) => ({
        x: body.x + ((i + 0.5) * body.w) / count + (rand(i, 1) - 0.5) * 1.5, h: 6 + rand(i, 2) * 6, s: i * 13
    }));
    function tongue(p, x, y, h, n) {
        for (const [lw, lh, c] of [[1, 1, C[3]], [0.7, 0.8, C[4]], [0.45, 0.6, C[5]], [0.25, 0.35, C[6]]]) {
            const Hh = h * lh;
            for (let r = 0; r <= Hh; r++) {
                const u = r / Math.max(1, Hh), half = 1.8 * lw * Math.pow(1 - u, 0.9) + noise(t * 9 + r * 0.5, n) * 0.4;
                const cxr = x + noise(t * 4 + r * 0.25, n + 7) * u * 1.6;
                if (half < 0.3) continue;
                for (let px = Math.round(cxr - half); px <= Math.round(cxr + half); px++) p.px(px, Math.round(y - r), c);
            }
        }
    }

    return {
        update(dt) {
            t += dt;
            const f = front(t);
            for (const b of body.list) {
                if (b.gone || b.key >= f) continue;
                b.gone = true;
                // a burnt pixel goes to ash that sifts down, an ember that rises, or a lick of flame
                const r = R.next();
                if (r < 0.2) {
                    // ash: low down it drops and settles, higher up it sifts down slowly (and is gone before the floor)
                    if (b.y > -7) ps.spawn(P.GRIT, b.x, b.y, R.range(-12, 12), R.range(-20, 0), left(0.6, 1.2), R.pick(A), 1);
                    else ps.spawn(P.FLAKE, b.x, b.y, R.range(-10, 10), R.range(-8, 4), left(0.5, Math.min(1.5, -b.y / 18)), R.pick(A), R.chance(0.2) ? 1.4 : 1);
                } else if (r < 0.32) ps.spawn(P.EMBER, b.x, b.y, R.range(-12, 12), -R.range(15, 45), left(0.6, 1.4), C[5], R.range(1, 1.6));
                else if (r < 0.46) ps.spawn(P.FIRE, b.x, b.y, R.range(-6, 6), -R.range(14, 30), R.range(0.2, 0.42), 0, R.range(1.2, 2.2), 0, R.chance(0.5) ? PF.SMOKES : 0);
                else if (r < 0.5) ps.spawn(P.SMOKE, b.x, b.y - 2, R.range(-5, 5), -R.range(14, 26), left(1.2, 2), mix(A[1], C[1], 0.3), R.range(2, 3.4));
            }
            // the bottom catches with a spit of sparks and a puff of light
            if (t >= IGNITE && t - dt < IGNITE) {
                const [x0, x1] = spanAt(-1);
                lights.add((x0 + x1) / 2, -4, 26, C[4], 0.8, 0.4);
                for (let i = 0; i < 10; i++) ps.spawn(P.SPARK, R.range(x0 - 2, x1 + 2), -1, R.range(-80, 80), -R.range(40, 150), R.range(0.2, 0.5));
            }
            // while it burns: steady embers and smoke off the front
            if (f > 0 && f < 1.02) {
                const fy = body.y + (1 - clamp(f)) * H, [x0, x1] = spanAt(fy);
                if (R.chance(0.34)) ps.spawn(P.SMOKE, R.range(x0, x1 + 1), fy - 5, R.range(-6, 6), -R.range(16, 30), left(1.4, 2.4), mix(A[1], C[3], 0.35), R.range(2.6, 4.2));
                if (R.chance(0.5)) ps.spawn(P.FIRE, R.range(x0 - 1, x1 + 2), fy, R.range(-6, 6), -R.range(18, 34), R.range(0.18, 0.36), 0, R.range(1.2, 2.4), 0, R.chance(0.35) ? PF.SMOKES : 0);
                if (R.chance(0.15)) ps.spawn(P.EMBER, R.range(x0 - 1, x1 + 2), fy, R.range(-15, 15), -R.range(30, 70), left(0.8, 1.6), C[5], 1.4);
            }
            ps.update(dt);
            lights.update(dt);
        },
        drawBack(p, time, opts) {
            p.lightK = opts.light * WASH;
            // warm light round the bottom while the icon burns down to it
            const k = smooth(0, IGNITE + 0.2, t) * (1 - smooth(IGNITE + BURN * 0.6, IGNITE + BURN + 0.4, t));
            if (k > 0 && t >= IGNITE) p.glow(body.x + body.w / 2, -1, 24, C[4], 0.3 * k);
            ps.draw(p, "back");
        },
        draw(p) {
            const f = front(t), fr = Math.floor(t * 30);
            for (const b of body.list) {
                if (b.gone) continue;
                const d = b.key - f;
                let c;
                // the seam: white-hot at the very edge, flickering through yellow and orange
                if (d < 0.025) c = rand(b.mx, b.my, fr) < 0.35 ? WHITE : C[6];
                else if (d < 0.05) c = rand(b.mx, b.my, fr + 7) < 0.5 ? C[5] : C[4];
                // just above it the icon is charred, with live sparks in the char
                else if (d < 0.11) c = rand(b.mx, b.my, 13) < 0.15 && rand(b.mx, fr, 2) < 0.6 ? C[3] : CHAR[d < 0.075 ? 0 : 1];
                else if (d < 0.16) c = mix(b.c, CHAR[2], 0.6);
                // above that the heat browns it
                else if (d < 0.26) c = mix(b.c, C[2], 0.18);
                else c = b.c;
                p.px(b.x, b.y, c);
            }
            // light along the seam, and flames licking up from it while there's icon left to burn
            if (f > -0.02 && f < 1.05) {
                const fy = body.y + (1 - clamp(f)) * H, k = 1 - smooth(0.95, 1.05, f), [x0, x1] = spanAt(fy), mid = (x0 + x1) / 2;
                for (const g of tongues) {
                    const row = Math.round(fy - body.y), mx = Math.round(g.x - body.x);
                    if (!body.on(mx, Math.min(H - 1, Math.max(0, row)))) continue;
                    const h = g.h * k * (0.6 + 0.6 * (noise(t * 2.6 + g.s, g.s) * 0.5 + 0.5)) * smooth(-0.02, 0.06, f);
                    if (h >= 1) tongue(p, g.x, fy + 1, h, g.s);
                }
                const fl = 0.85 + 0.15 * noise(t * 11, 9);
                p.glowLine(x0 - 2, fy, x1 + 2, fy, 9, C[4], 0.45 * k);
                p.glow(mid, fy - 6, 30, C[4], 0.38 * k * fl);
                p.glow(mid, fy - 2, 18, C[5], 0.28 * k * fl);
            }
            ps.draw(p, "front");
            lights.draw(p);
        },
    };
}
