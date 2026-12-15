// Crimson burst: a crimson flame going up when it is taken. The fire blows out from one point and at once climbs, drawing out
// into tongues, while sparks scatter and embers ride the heat away. It is drawn the way Crimson flame is (./crimson-flame.js): the same
// noisy density on a continuous ramp, the same puffs, Campfire's sparks and embers (src/fx/fire/campfire.js from pixelfx
// 0.3.0, MIT), and plain alpha. The sparks stay short however fast they fly: long white ones read as ice crystals.
import { fit, burst, tileFbm, clamp, TAU } from "../vendor/src/core/index.js";
import { ember, spark, drift } from "../vendor/src/fx/fire/_lib.js";
import { meta as flame, puff, colourOf } from "./crimson-flame.js";

export const meta = {
    name: "Crimson burst",
    desc: "A crimson fire exploding from a point: a white flash, a ball of flame swelling outward that climbs into tongues, sparks scattering, embers rising away.",
    tags: ["pickup", "fire", "red", "explosion", "once"],
    duration: 2.4, fps: 30,
    size: [392, 456], origin: [196, 306],  // the origin is where it goes off
    options: {palette: flame.options.palette, seed: 11}
};

const [W, H] = meta.size, [OX, OY] = meta.origin;
const UP = -Math.PI / 2;
const BLAST = 96, BLAST_T = 0.6;                   // how far the fire is blown, and how soon: quadratic, or it is over in a few frames
const RISE = 150, RISE_T = 1;                      // how much higher it then roars, and how soon
const TIPS = 44;                                   // how much further its tips climb as it burns out
const CORE = 26, HELD = 0.75;                      // the fire that stays on the point, and how long: past the icon's 40 frame fade
const FLASH_T = 0.2;
const out = (k) => 1 - (1 - clamp(k)) ** 2;
const smooth = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };

export function create(o) {
    const C = fit(o.palette, 8), S = o.seed, colour = colourOf(C);
    const SPARKS = [C[7], C[6], C[5], C[4]], EMBERS = [C[7], C[6], C[5], C[3]];

    // The fire: swelling out wide from the point, then roaring up in one great flame, narrowing to a tip. It does not fade or wipe
    // away: it burns out. Everything thin goes first, so the mass tears into tongues that pinch off and climb, the lowest soonest,
    // and what is left narrows and leaves the ground. The noise of Crimson flame's gust streams up it, but larger: this much
    // fire would break into blotches.
    function fire(x, y, t, wide, tall, under, burn) {
        const h = y < 0 ? -y / (tall || 1) : y / (under || 1);    // 0 at its waist, 1 at its tip or its foot
        if (h >= 1) return 0;
        const edge = tileFbm(y * 0.022 - t * 2.6, x < 0 ? 3.3 : 9.7, 0, 0, S + 7, 2);
        const half = wide * (y < 0 ? (1 - h) ** 0.55 : Math.sqrt(1 - h * h)) * (1 + 0.35 * edge), v = x / (half || 1);
        if (v * v >= 1) return 0;
        const n = tileFbm(-y * 0.03 - t * 3.6, x * 0.068 + 7, 0, 0, S, 2);
        const d = clamp(0.55 + n * 0.95 + 0.35 * (1 - Math.abs(v)) * (1 - h) ** 1.5 + 0.7 * (1 - clamp(t / 0.35))) * (1 - v * v) * (1 - h) ** (y < 0 ? 0.6 : 0.3);
        if (burn <= 0) return d;
        const low = clamp((y + tall) / (tall + under)), tear = tileFbm(x * 0.05 + 31, -y * 0.02 - t * 3.2, 0, 0, S + 11, 2);
        return d - burn * (0.5 + 1.35 * low) - Math.min(1, burn * 3) * 0.7 * tear;
    }

    function body(p, t) {
        if (t > 2.2) return;
        const cool = 0.76 + 0.24 * (1 - clamp(t / 0.4)), burn = smooth((t - 0.95) / 1.2);
        const grow = out(t / BLAST_T), wide = BLAST * grow * (1 - 0.55 * smooth((t - 0.8) / 1.3));
        const tall = BLAST * grow + RISE * smooth(t / RISE_T) + TIPS * burn, under = BLAST * 0.8 * grow * (1 - 0.8 * burn);
        const hold = 1 - smooth((t - HELD) / 0.3), reach = Math.ceil(wide * 1.36) + 1;
        const x0 = Math.max(-OX, -Math.max(reach, CORE)), x1 = Math.min(W - OX, Math.max(reach, CORE));
        const y0 = Math.max(-OY, -Math.ceil(Math.max(tall, CORE))), y1 = Math.min(H - OY, Math.ceil(Math.max(under, CORE)));
        for (let j = y0; j < y1; j++)
            for (let i = x0; i < x1; i++) {
                const x = i + 0.5, y = j + 0.5;
                // what covers the icon while it fades: the fire can tear open anywhere else, but not here
                const d = Math.max(fire(x, y, t, wide, tall, under, burn), hold * 0.75 * (1 - smooth((Math.hypot(x, y) - CORE * 0.6) / (CORE * 0.4))));
                if (d < 0.08) continue;
                const sx = p.cellX(i, j), sy = p.cellY(i, j);
                // the thick of it stays red once the first flash is past: there is far more density here than in the flame
                p.blendPx(sx, sy, colour(d * cool), Math.min(0.97, d * 2.3) * clamp((d - 0.08) / (0.24 + 0.34 * burn)));
                if (d > 0.3) p.add(sx, sy, C[4], 0.2 * d);    // red light: paler light would turn red to salmon
            }
    }

    return {
        update() {},
        draw(p, t) {
            if (t >= meta.duration) return;
            const f = 1 - smooth(t / 1.5);
            if (f > 0) p.glow(0, -20, 150, C[4], 0.3 * f);
            body(p, t);
            // puffs thrown out with the blast, big and soft
            burst(44, S + 1, (r, i) => {
                const delay = r.range(0, 0.3), life = r.range(0.6, 1.05), age = t - delay;
                if (age < 0 || age >= life) return;
                const a = r.range(0, TAU), v = r.range(120, 330) * (Math.sin(a) > 0 ? 0.6 : 1), kick = 1.9;
                const [x, y] = drift(0, 0, Math.cos(a) * v, Math.sin(a) * v, age, 0, -46, kick, kick), k = age / life;
                puff(p, C, x, y, 2 + 11 * Math.pow(k, 0.7), 0.85 * Math.pow(1 - k, 1.7) * Math.min(1, age / 0.08), k, i % 3 === 0);
            });
            // Campfire's sparks: thrown everywhere, braked hard, then lifted by the heat. Short, two pixels wide, with a red halo.
            burst(64, S + 2, (r) => {
                const delay = r.next() * r.next() * 0.55, life = r.range(1, 1.8), age = t - delay;
                if (age < 0 || age >= life) return;
                const a = r.range(0, TAU), v = (110 + 330 * r.next() ** 1.2) * (Math.sin(a) > 0 ? 0.6 : 1), sway = r.range(0, TAU), drag = r.range(1.5, 2.8), far = Math.min(v, 140 * drag);
                const [x0, y, vx, vy] = drift(0, 0, Math.cos(a) * far, Math.sin(a) * far, age, 0, -r.range(110, 220), drag, drag), x = x0 + 3 * Math.sin(age * 3 + sway) * Math.min(1, age * 2);
                const k = 1 - age / life, hot = Math.min(1, k * 1.6), s = Math.hypot(vx, vy) || 1, c = Math.min(1, 70 / s);
                spark(p, x, y, vx * c, vy * c, hot, SPARKS);
                if (k > 0.2) spark(p, x + 1, y, vx * c, vy * c, hot, SPARKS);
                p.glow(x, y, 5, C[4], 0.7 * hot);
            });
            // embers carried away on the heat after it has gone
            burst(36, S + 3, (r) => {
                const delay = r.range(0.2, 1), life = r.range(1, 1.4), age = t - delay;
                if (age < 0 || age >= life) return;
                const a = UP + r.range(-1, 1), v = r.range(30, 100), sway = r.range(0, TAU), bob = r.range(0, TAU);
                const [x, y] = drift(r.range(-40, 40), r.range(-60, 20), Math.cos(a) * v, Math.sin(a) * v, age, 0, -30, 1.6, 1.6);
                ember(p, x + 5 * Math.sin(age * 2.3 + sway), y + Math.sin(age * 3 + bob), 1 - age / life, r.chance(0.25) ? 2 : r.range(1, 1.6), EMBERS, age * 40 + sway);
            });
            // the flash it goes off in
            if (t < FLASH_T) {
                const k = t / FLASH_T, soft = (q) => (d) => q * (1 - d * d);
                p.disc(0, 0, 16 + 26 * k, C[5], soft(1 - k * k));
                p.disc(0, 0, 11 + 14 * k, C[7], soft(1 - k * k));
                p.glow(0, 0, 54, C[6], 0.7 * (1 - k));
            }
        },
    };
}
