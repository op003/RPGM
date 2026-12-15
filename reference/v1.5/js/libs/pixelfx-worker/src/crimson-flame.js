// Crimson flame: Frost breath (src/fx/ice/frost-breath.js from pixelfx 0.3.0, MIT; its soft puffs and its streaks with a hot
// head and a cool tail follow Sprite Fusion's pixel art VFX), changed in four ways and otherwise the same recipe: it is red,
// it blows up, it blows from the whole outline of an icon instead of one mouth, and Campfire's sparks and embers
// (src/fx/fire/campfire.js) take the place of its ice crystals and snow. The cone of the gust is worked out for each jet
// once, so a frame still costs one noise a pixel. Its colour runs on a continuous ramp, not in steps. The default look
// stands behind the icon; the look "front" goes over its edge; the look "sparks" is only what flies off it. The looks "shed0" to
// "shed3" are what a moving flame leaves behind: the sparks and embers in the air at one of four moments of the loop, and no new
// ones, dwindling and going out (see SHED_HOLD).
import { fit, cycle, fly, flyV, loopNoise, tileFbm, clamp, mix, TAU } from "../vendor/src/core/index.js";
import { ember, spark, drift, sparkAt } from "../vendor/src/fx/fire/_lib.js";

export const meta = {
    name: "Crimson flame",
    desc: "Frost breath turned to red fire, blowing up off the whole outline of an icon: puffs billow, streaks race through, sparks and embers fly.",
    tags: ["pickup", "fire", "red", "legendary", "loop"],
    duration: 1.8, loop: true, fps: 30,
    size: [128, 196], origin: [64, 164],  // what burns stands on the floor line: an icon, or a sword twice as tall
    actor: 1,
    options: {palette: ["#3a0812", "#6e0c1a", "#b01020", "#e0142a", "#ff1e2e", "#ff3c34", "#ff8a58", "#fff0dc"], spread: 0.21, power: 1, seed: 11}
};

// The canvas: the meta's, or, with the option contain, as much bigger as a body wider or taller than it needs (a demon lunging
// with its arms flung out is 202 pixels across). Contained fire never leaves the body's box, so that is all of it; below the
// floor it keeps the meta's room, for the glow under the feet.
export function canvasOf(o) {
    const [w0, h0] = meta.size, [ox0, oy0] = meta.origin, A = o.actor;
    if (!Number.isFinite(o.contain) || !A) return {width: w0, height: h0, origin: [ox0, oy0]};
    const m = Math.max(0, o.contain) + 2;
    const left = Math.max(ox0, -A.x + m), right = Math.max(w0 - ox0, A.x + A.w + m), top = Math.max(oy0, -A.y + m);
    return {width: left + right, height: top + h0 - oy0, origin: [left, top]};
}
const D = 1.2, SLOW = D / meta.duration;  // the template's loop, and how much slower than the template this one burns
const Q = 0.3;                            // the template's distances, for a 32 pixel icon
const GRAIN = 0.6;                        // and the size of its noise: this far down, pixels would break it into blotches
const LEN = 170 * Q, STEP = 5;            // how far a jet blows; how far apart the jets stand along the outline
const LEAN = 0.12;                        // how far a jet leans out with the edge it leaves
const DROP = 1;                           // the fire starts this much lower than the outline
const BASE = 3;                           // how wide a jet is at its mouth: close enough to the next that they form one bed of fire
const UP = -Math.PI / 2;
// What is shed keeps its size for SHED_HOLD seconds, then dwindles to nothing over SHED_FADE: sparks go from two pixels wide to one and
// shorten, embers shrink and drop out, their light closes in. The game fades the bullet over the same time (dingk.Loot.crimsonMotion
// hold and fade, in frames), so the two must agree.
const SHED_HOLD = 16 / 60, SHED_FADE = 36 / 60, SHED_PHASES = 4;
const CONTAIN_SOFT = 6;                   // option contain: how many pixels inside the edge of the body's box the fire thins out
const CONTAIN_MOUTH = 0.3;                // and over what share of its reach each jet eases in (0.08 otherwise)

// The sources of the fire: pixels of the icon with an empty neighbour, moved down a little, each with the way out of the icon.
function outlineOf(A) {
    const has = (x, y) => x >= 0 && y >= 0 && x < A.w && y < A.h && A.mask.data[y * A.w + x];
    const pts = [];
    for (let y = 0; y < A.h; y++)
        for (let x = 0; x < A.w; x++) {
            if (!has(x, y) || (has(x - 1, y) && has(x + 1, y) && has(x, y - 1) && has(x, y + 1))) continue;
            let nx = 0, ny = 0;
            for (let j = -3; j <= 3; j++)
                for (let i = -3; i <= 3; i++)
                    if (has(x + i, y + j)) { nx -= i; ny -= j; }
            const len = Math.hypot(nx, ny) || 1;
            nx /= len;
            ny /= len;
            pts.push({x: x + A.x, y: y + A.y + DROP, nx, ny});
        }
    return pts;
}

// the jets: points of the outline at least STEP apart, each with its own direction and reach (R: the option density)
function jetsOf(pts, S, R = 1) {
    const jets = [];
    for (const b of pts) {
        if (jets.some((j) => Math.hypot(j.x - b.x, j.y - b.y) < STEP)) continue;
        jets.push(b);
    }
    // the middle of the shape reaches highest, so the fire has a tip
    let lo = Infinity, hi = -Infinity;
    for (const j of jets) { lo = Math.min(lo, j.x); hi = Math.max(hi, j.x); }
    const mid = (lo + hi) / 2, half = (hi - lo) / 2 || 1;
    jets.forEach((j, i) => {
        const th = UP + j.nx * LEAN, f = (i * 0.618 + S * 0.1) % 1;
        j.ux = Math.cos(th);
        j.uy = Math.sin(th);
        j.reach = LEN * R * (1 - 0.45 * Math.abs(j.x - mid) / half) * (0.85 + 0.3 * f);
    });
    return jets;
}

// The cones of all the jets, together: how much gust a pixel can hold, and how much of a jet's heart it is.
// One cone is the template's: wide at the far end, nothing past it, densest down its middle near the mouth.
function conesOf(jets, spread, mouth, {W, H, OX, OY}) {
    const N = W * H, edge = new Float32Array(N), heart = new Float32Array(N), sp = Math.tan(spread) * 1.08;
    for (let j = 0; j < H; j++)
        for (let i = 0; i < W; i++) {
            const x = i - OX + 0.5, y = j - OY + 0.5;
            let sum = 0, hot = 0;
            for (const c of jets) {
                const dx = x - c.x, dy = y - c.y, along = dx * c.ux + dy * c.uy, u = along / c.reach;
                if (u <= 0 || u >= 1) continue;
                const v = (dy * c.ux - dx * c.uy) / (BASE + along * sp);
                if (v * v >= 1) continue;
                sum += ((1 - v * v) * (u < mouth ? u / mouth : 1) * (1 - u) ** 0.8) ** 4;
                hot = Math.max(hot, (1 - Math.abs(v)) * (1 - u) ** 1.5);
            }
            edge[j * W + i] = sum ** 0.25;    // the strongest cone, softly, so that cones meet without a crease
            heart[j * W + i] = hot;
        }
    return [edge, heart];
}

// a puff: a soft body, a denser core sitting low, a lit cap while it's young, a haze of light
export function puff(p, C, x, y, r, a, k, front) {
    const body = front ? C[5] : C[4], cap = front ? C[7] : C[6], soft = (q) => (d) => q * (1 - d * d);
    p.disc(x, y, r, body, soft(a * 0.85));
    p.disc(x + r * 0.06, y + r * 0.12, r * 0.68, mix(body, C[3], 0.3), soft(a * 0.7));
    if (k < 0.55) p.disc(x - r * 0.25, y - r * 0.3, r * 0.5, cap, soft(a * 0.7 * (1 - k / 0.55)));
    p.glow(x, y, r * 1.7, C[4], 0.1 * a);
}

// the colour of a density of fire: continuous, or the fire goes solid
export function colourOf(C) {
    const STOPS = [[0, C[4]], [0.6, C[5]], [0.82, C[6]], [1, C[7]]];
    const ramp = new Int32Array(256);
    for (let i = 0; i < 256; i++) {
        const d = i / 255;
        let s = 0;
        while (s < STOPS.length - 2 && d > STOPS[s + 1][0]) s++;
        const [a, ca] = STOPS[s], [b, cb] = STOPS[s + 1];
        ramp[i] = mix(ca, cb, clamp((d - a) / (b - a)));
    }
    return (d) => ramp[Math.round(clamp(d) * 255)];
}

export function create(o) {
    const C = fit(o.palette, 8), S = o.seed, sp = o.spread, front = o.look === "front";
    // density: how much fire. Below 1 the jets are shorter, everything thrown off goes less far and less of it rises: a fire
    // that smoulders. At 1 (the default) it is the fire as it always was, frame for frame.
    const R = Math.min(3, Math.max(0.1, o.density ?? 1)), many = (n) => Math.max(1, Math.round(n * R));
    const contained = Number.isFinite(o.contain);
    const {width: W, height: H, origin: [OX, OY]} = canvasOf(o), geo = {W, H, OX, OY};
    const pts = outlineOf(o.actor), jets = jetsOf(pts, S, R), [edge, heart] = conesOf(jets, sp, contained ? CONTAIN_MOUTH : 0.08, geo);
    // contain: fire wrapped round a big body from behind. It stays inside the box of the body (o.contain pixels beyond its top
    // and sides, never below its floor) and thins out over the last CONTAIN_SOFT pixels before that edge, so it fades rather
    // than being cut straight: what shows is the fire between its limbs and round its head, no higher. Behind, nothing is drawn
    // inside the outline (nor the row under it, where the jets start): the body hides it, and when the body on screen strikes
    // another pose (a walk with its legs apart, a run that lifts it) that fire would show through as a bright patch with a
    // straight bottom, the row of jets along the feet. Each jet eases in over CONTAIN_MOUTH of its reach for the same reason.
    const box = contained ? {l: o.actor.x - o.contain, r: o.actor.x + o.actor.w + o.contain, t: o.actor.y - o.contain} : null;
    const A = o.actor, inside = (x, y) => {
        const ax = x - A.x, ay = y - A.y;
        return ax >= 0 && ay >= 0 && ax < A.w && ay < A.h && A.mask.data[ay * A.w + ax] === 1;
    };
    // only the sides and the top burn over the icon: from below a jet would cross its whole face
    const rims = pts.filter((b) => b.ny < 0.4), top = rims.length ? rims : pts, under = pts.filter((b) => b.ny >= 0.4);
    const pick = (r, from) => from[Math.floor(r.next() * from.length)];
    const launch = (r, b, lo, hi, wide) => {
        const th = UP + b.nx * LEAN + r.range(-wide, wide), v = r.range(lo, hi) * Q * o.power * R;
        return [v * Math.cos(th), v * Math.sin(th)];
    };
    const colour = colourOf(C);
    const SPARKS = [mix(C[7], C[6], 0.15), C[6], C[5], C[4]], EMBERS = [C[7], C[6], C[5], C[3]];

    // the body of the gust, streaming up. The noise scrolls exactly one tile per loop, so it never seams.
    function gust(p, t) {
        const ph = t / D;
        for (let j = 0; j < H; j++)
            for (let i = 0; i < W; i++) {
                const e = edge[j * W + i];
                if (e <= 0) continue;
                const n = tileFbm((OY - j) * 0.055 / GRAIN - ph * 10, (i - OX) * 0.15 / GRAIN + 7, 10, 0, S, 2);
                const d = clamp(0.5 + n * 1.3 + heart[j * W + i] * 0.35) * e;
                if (d < 0.08) continue;
                const sx = p.cellX(i - OX, j - OY), sy = p.cellY(i - OX, j - OY);
                p.blendPx(sx, sy, colour(d), Math.min(0.94, d * 1.7) * clamp((d - 0.08) / 0.3));
                if (d > 0.3) p.add(sx, sy, C[4], 0.2 * d);    // red light: paler light would turn red to salmon
            }
    }

    // What flies off it: the look "sparks" is this and nothing else, for an icon that should sparkle without burning.
    // shed: what was in the air `gone` seconds ago (loop time) and nothing born since, all of it `f` of its size.
    function flying(p, t, gone = 0, f = 1) {
        // Campfire's embers carried up by the heat, wandering and cooling, where the snow was
        cycle(t, D, many(18), S + 2, (g) => g.range(0.9, 1.2), (age, life, r) => {
            if (age < gone) return;
            const b = pick(r, pts), [vx, vy] = launch(r, b, 90, 170, sp * 1.1), [x, y] = drift(b.x, b.y, vx, vy, age, 0, -30 * Q, 1.6, 1.6);
            const a = r.range(0, TAU), c = r.range(0, TAU), size = (r.chance(0.15) ? 2 : r.range(1, 1.6)) * f;
            if (size < 0.5) return;   // the smaller ones go first
            ember(p, x + 3 * (Math.sin(age * 2.3 + a) - Math.sin(a)), y + (Math.sin(age * 3 + c) - Math.sin(c)), 1 - age / life, size, EMBERS, age * 40 + a);
        });
        // Campfire's sparks thrown up, where the ice crystals were
        // Few, slow and short, or they read as ice crystals. Two pixels wide with a red halo, or they are lost against a bright floor.
        // Next to nothing pulls them down: at this speed Campfire's gravity would drop them back on the icon.
        // They stay hot for most of their life: a slow spark would otherwise cool before it leaves the fire.
        cycle(t, D, many(12), S + 4, (g) => g.range(0.8, 1.2), (age, life, r) => {
            if (age < gone) return;
            const b = pick(r, top), a = UP + r.range(-0.55, 0.55), v = r.range(60, 100) * R;
            const [x, y, vx, vy] = sparkAt(b.x, b.y, Math.cos(a) * v, Math.sin(a) * v, age, 1e4, 30, 1.6), k = 1 - age / life, hot = Math.min(1, k * 1.6);
            if (f < 0.25) return;
            // shrinking: a shorter streak (the length follows the speed handed in), one pixel wide past halfway, a smaller light
            spark(p, x, y, vx * f, vy * f, hot, SPARKS);
            if (k > 0.2 && f > 0.55) spark(p, x + 1, y, vx * f, vy * f, hot, SPARKS);
            p.glow(x, y, 7 * f, C[4], 0.9 * hot * f);
        });
    }
    // the looks shed0 to shed3: time runs from the moment it was let go
    function shed(p, time, i) {
        const f = 1 - Math.max(0, time - SHED_HOLD) / SHED_FADE;
        if (f <= 0) return;
        flying(p, (i * D) / SHED_PHASES + time * SLOW, time * SLOW, f);
    }

    function behind(p, t) {
        gust(p, t);
        // the big slow billows behind
        cycle(t, D, many(16), S, (g) => g.range(1, 1.25), (age, life, r) => {
            const b = pick(r, pts), [vx, vy] = launch(r, b, 170, 230, sp), [x, y] = fly(b.x, b.y, vx, vy, age, 0, 1.4);
            const k = age / life, rad = 1 + 5.5 * Math.pow(k, 0.75);
            puff(p, C, x, y, rad, 0.75 * Math.pow(1 - k, 1.2) * Math.min(1, age / 0.08), k, false);
        });
        // the light of the fire under the icon
        const fl = 0.85 + 0.15 * Math.sin((t / D) * TAU * 3);
        for (const c of jets) if (c.ny >= 0.4) p.glow(c.x, c.y, 8, C[4], 0.3 * fl);
    }

    function over(p, t) {
        const ph = t / D;
        // light down the fire, from every jet
        const glow = 0.5 / Math.sqrt(jets.length);
        for (const c of jets) p.glowLine(c.x, c.y, c.x + c.ux * c.reach * 0.6, c.y + c.uy * c.reach * 0.6, 8, C[4], 0.26 * glow);
        // brighter puffs in front, smaller and quicker
        cycle(t, D, many(14), S + 1, (g) => g.range(0.7, 0.95), (age, life, r) => {
            const b = pick(r, top), [vx, vy] = launch(r, b, 190, 260, sp * 0.8), [x, y] = fly(b.x, b.y, vx, vy, age, 0, 1.6);
            const k = age / life, rad = 0.8 + 3.8 * Math.pow(k, 0.7);
            puff(p, C, x, y, rad, 0.85 * Math.pow(1 - k, 1.3) * Math.min(1, age / 0.06), k, true);
        });
        // short licks over the icon's lower edge: they die before they cross its face
        if (under.length) cycle(t, D, many(12), S + 5, (g) => g.range(0.3, 0.45), (age, life, r) => {
            const b = pick(r, under), [vx, vy] = launch(r, b, 100, 150, sp), [x, y] = fly(b.x, b.y, vx, vy, age, 0, 1.6);
            const k = age / life, rad = 0.8 + 2.6 * Math.pow(k, 0.7);
            puff(p, C, x, y, rad, 0.85 * Math.pow(1 - k, 1.3) * Math.min(1, age / 0.06), k, true);
        });
        // wind streaks: a white head, a pale body, a cool tail
        cycle(t, D, many(14), S + 3, (g) => g.range(0.22, 0.36), (age, life, r) => {
            const b = pick(r, top), [v0x, v0y] = launch(r, b, 280, 380, sp * 0.9), [x, y] = fly(b.x, b.y, v0x, v0y, age, 0, 0.9);
            const [vx, vy] = flyV(v0x, v0y, age, 0, 0.9), s = Math.hypot(vx, vy), L = 2 + s * 0.03, ux = vx / s, uy = vy / s, k = age / life;
            p.line(x - ux * L, y - uy * L, x, y, (u) => (u > 0.8 ? C[7] : u > 0.4 ? C[6] : C[4]), (u) => (u > 0.35 ? 1 : u / 0.35) * (k < 0.75 ? 1 : (1 - k) / 0.25));
            p.glow(x, y, 3, C[4], 0.3 * (1 - k));
        });
        flying(p, t);
        // the mouths: a flickering jet off every part of the edge
        const fl = 0.85 + 0.15 * Math.sin(ph * TAU * 3);
        jets.forEach((c, i) => {
            if (c.ny >= 0.4) return;
            const L = (9 + 6 * loopNoise(ph, 1.2, S + i * 7)) * Q * R;
            p.line(c.x, c.y, c.x + c.ux * L, c.y + c.uy * L, (u) => (u < 0.5 ? C[6] : C[5]), (u) => (u < 0.6 ? 0.6 : 0.6 * (1 - (u - 0.6) / 0.4)));
            p.glow(c.x, c.y, 8, C[4], 0.3 * fl);
        });
    }

    return {
        update() {},
        draw(p, time) {
            const lost = /^shed(\d)$/.exec(o.look || "");
            if (lost) return shed(p, time, Number(lost[1]) % SHED_PHASES);
            const draw = () => (o.look === "sparks" ? flying : front ? over : behind)(p, (time * SLOW) % D);
            if (!box) return draw();
            // every primitive writes through put, add and blendPx: weaken each write by how close it is to the edge
            const x0 = p.cellX(0, 0), y0 = p.cellY(0, 0), {put, add, blendPx} = p;
            const k = (sx, sy) => {
                const x = sx - x0, y = sy - y0;
                if (!front && (inside(x, y) || inside(x, y - 1))) return 0;
                return clamp((y - box.t) / CONTAIN_SOFT) * clamp((x - box.l) / CONTAIN_SOFT) * clamp((box.r - x) / CONTAIN_SOFT);
            };
            p.put = function (sx, sy, c, a = 1) { const f = k(sx, sy); if (f > 0) put.call(this, sx, sy, c, a * f); };
            p.add = function (sx, sy, c, a = 1) { const f = k(sx, sy); if (f > 0) add.call(this, sx, sy, c, a * f); };
            p.blendPx = function (sx, sy, c, a) { const f = k(sx, sy); if (f > 0) blendPx.call(this, sx, sy, c, a * f); };
            try { draw(); } finally { delete p.put; delete p.add; delete p.blendPx; }
        },
    };
}
