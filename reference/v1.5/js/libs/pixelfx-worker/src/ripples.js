// Adapted from patch-gg/pixelfx water/ripples (MIT). Keep its surface/ring artwork,
// replace the fixed loop with a live emitter so parameter edits preserve existing waves.
// Births fall every B whole 120 Hz steps with B dividing PERIOD_STEPS, ages count whole steps and wave looks
// repeat every PERIOD_STEPS / B births: with steady parameters the state after PERIOD_STEPS steps is identical,
// so a recorded loop of that length has no seam.
import { fit, smooth, ease, WHITE } from "../vendor/src/core/index.js";
import { WATER, ring } from "../vendor/src/fx/water/_lib.js";

export const meta = {name:'Ripples', duration:2, loop:true,
    options:{palette:WATER, seed:2, density:1, direction:0, wind:0}};
const SY = 0.26, LIFE = 2, PATCH = 64, HZ = 120;
export const PERIOD_STEPS = LIFE * HZ;
// Density d means 2d waves per second, 60 / d steps apart; only intervals dividing the period are used.
const INTERVALS = [240, 120, 80, 60, 48, 40, 30, 24, 20];
export function birthInterval(density) {
    if (!(density >= 0.125)) return 0;
    let best = INTERVALS[0];
    for (const b of INTERVALS) if (Math.abs(60 / b - density) < Math.abs(60 / best - density)) best = b;
    return best;
}
const radius = a => 2 + 58 * ease.outCubic(a / LIFE);
const power = a => Math.pow(Math.max(0, 1 - a / LIFE), 1.5) * Math.min(1, a / 0.08);

export function create(o) {
    const C = fit(o.palette, 8);
    let since = 0, nextId = 0;
    const waves = [];
    function surface(p) {
        const rs = waves.map(q => [q, radius(q.age), power(q.age), 3 + q.age * 2.2]);
        for (let Y = Math.floor(-PATCH * SY); Y < PATCH * SY; Y++) {
            for (let X = -PATCH; X < PATCH; X++) {
                const x = X + 0.5, y = Y + 0.5, z = y / SY, r = Math.hypot(x, z), e = r / PATCH;
                if (e > 1) continue;
                const edge = 1 - smooth(0.6, 1, e);
                p.blend(x, y, C[1], 0.55 * edge);
                let face = 0;
                for (const [q, R, k, w] of rs) {
                    const dx = x - q.x, dz = (y - q.y) / SY, rr = Math.hypot(dx, dz), d = rr - R;
                    if (Math.abs(d) > 2.2 * w) continue;
                    const slope = k * Math.exp(-((d / w) ** 2)) * -Math.sin(d * 1.15) * 1.15;
                    face += slope * (-(dx * -0.55 + dz * -0.84) / Math.max(1, rr));
                }
                if (face > 0.18) p.blend(x, y, face > 0.6 ? C[5] : C[4], Math.min(0.9, (face - 0.18) * 2.2) * edge);
                else if (face < -0.25) p.blend(x, y, C[0], Math.min(0.8, (-face - 0.25) * 2) * edge);
            }
        }
    }
    function rings(p, half) {
        for (const q of waves) {
            const a = q.age, k = power(a);
            ring(p, q.x, q.y, radius(a), SY, 0.85 * k, C,
                {n:2, gap:3 + a * 1.4, half, hot:a < 0.14,
                    glint:half > 0 && a > 0.1 ? k : 0, seed:q.id + o.seed, wob:0.4 + a * 1.1});
        }
    }
    const fx = {
        debug() { return {waves:waves.length, centers:waves.map(q => [q.x, q.y])}; },
        update(dt) {
            const a = o.direction * Math.PI / 180;
            for (let i = waves.length - 1; i >= 0; i--) {
                const q = waves[i];
                q.age = ++q.steps / HZ;
                q.x += Math.sin(a) * o.wind * dt;
                q.y -= Math.cos(a) * o.wind * dt * SY;
                if (q.steps >= PERIOD_STEPS) waves.splice(i, 1);
            }
            const b = birthInterval(o.density);
            if (b && ++since >= b) {
                since = 0;
                waves.push({age:0, steps:0, x:0, y:0, id:nextId++ % (PERIOD_STEPS / b)});
            }
        },
        drawBack(p) { surface(p); rings(p, -1); },
        draw(p) {
            rings(p, 1);
            for (const q of waves) {
                const a = q.age;
                if (a < 0.08) {
                    p.px(q.x, q.y, WHITE);
                    p.px(q.x - 1, q.y, C[6]); p.px(q.x + 1, q.y, C[6]);
                    p.glow(q.x, q.y, 8, C[5], 0.5 * (1 - a / 0.08));
                }
                const b = a - 0.04, h = 90 * b - 350 * b * b;
                if (b > 0 && h > 0) { p.px(q.x, q.y - h, WHITE); p.px(q.x, q.y - h + 1, C[5]); }
                const phase = Math.sin(a * 17 + q.id * 3.7), k = phase * power(a);
                if (k > 0.25) {
                    const ang = 0.4 + ((q.id * 1.7) % 2.3), R = radius(a);
                    const x = q.x + Math.cos(ang) * R, y = q.y + Math.sin(ang) * R * SY;
                    p.px(x, y, WHITE); p.glow(x, y, 5, C[5], 0.4 * k);
                }
            }
            p.glow(0, 0, 40, C[4], 0.14); p.glow(0, 0, 14, C[5], 0.12);
        }
    };
    // Settle into the steady state before the first frame, as the upstream loop starts populated.
    for (let i = 0; i < PERIOD_STEPS; i++) fx.update(1 / HZ);
    return fx;
}
