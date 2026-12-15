// Sword wave end: a Sword wave coming apart, for when it hits something or runs out. It tears as Scythe reap's blade does
// (pixelfx 0.3.0, src/fx/melee/scythe-reap.js, MIT, after Sprite Fusion's open-source slash, ice and poison by Hugo Duprez),
// though from the crown out to the horns, since that is what hits first: chunks go with a lit edge, its liquid sprays out in
// drops, shards tumble off and threads curl away as its tail dies. A rim flash covers the join: the game starts this on the
// frame the wave ends, wherever its loop had got to. The game carries it on at the wave's speed, slowing down, so it breaks up
// in flight, and what it throws off is flung on ahead of it. It plays at twice the rate of the simulation, in two parts that
// join frame for frame, since a one-shot's rate is its recording's.
import { fit, clamp, ease, rng, sparkle, TAU } from "../vendor/src/core/index.js";
import { ember, soft } from "../vendor/src/fx/fire/_lib.js";
import { shard, ringFast } from "../vendor/src/fx/shadow/_lib.js";
import { meta as wave, crescent, tail, marksOf, blade, lookOf } from "./sword-wave.js";

export const meta = {
  name: "Sword wave end",
  desc: "A torn crescent bursting apart from the crown out: chunks, a spray of drops, tumbling shards, curling threads.",
  size: [196, 236],
  origin: [98, 144],
  duration: 0.6,
  loop: false,
  fps: 30,
  options: wave.options,
};

const CY = -7, CROWN = -59, BREAK = 0.42, DROPS = 44, SHARDS = 13, THREADS = 9, SPLIT = 8 / 30;
export const PARTS = { in: { seconds: SPLIT }, out: { seconds: meta.duration - SPLIT } };

// a point on the blade, given its own rng: where a piece of it sets out from, and which way is out
function from(g) {
  const th = g.range(-1.7, 2), b = blade(th);
  if (!b) return null;
  const r = b.ro - b.w * g.range(0, 0.9);
  return { th, s: b.s, x: Math.sin(th) * r, y: CY - Math.cos(th) * r, ox: Math.sin(th), oy: -Math.cos(th) };
}

// a spot of what the blade was: a drop by default, an ember, a chip of ice or a puff of mist
function piece(p, kind, C, x, y, k, size, g) {
  if (kind === "ember") return ember(p, x, y, k, size + 0.6, [C[7], C[6], C[5], C[3]], k * 30);
  if (kind === "puff") return soft(p, x, y, size * 2.4 * (1.5 - k), C[4], 0.7 * Math.min(1, k * 2));
  if (kind === "chip") {
    const a = g.range(0, TAU), L = size + 1.5;
    return p.line(x - Math.cos(a) * L, y - Math.sin(a) * L, x + Math.cos(a) * L, y + Math.sin(a) * L, k > 0.5 ? C[7] : C[6], Math.min(1, k * 3));
  }
  p.circle(x, y, size + 0.6, C[2], Math.min(1, k * 3));
  p.circle(x, y, size, C[4], Math.min(1, k * 3));
  if (k > 0.45) p.dot(x - 0.5, y - 0.5, C[6], 1);
}

export function create(o) {
  const look = lookOf(o), C = fit(look.palette, 8), marks = marksOf(o.seed), S = o.seed, from0 = o.part === "out" ? SPLIT : 0;
  return {
    update() {},
    draw(p, t0) {
      const t = t0 + from0, u = clamp(t / BREAK), gone = ease.inQuad(u) * 1.1 + 0.05 * u, flash = Math.max(0, 1 - t / 0.08);
      // the tail dies at once, the blade after it, on the wave's fast clock
      const after = { span: 1, w: 1, heat: 0, tail: 1, fade: Math.max(0, 1 - t / 0.2) };
      if (!look.noTail) tail(p, C, t * 2, after);
      look.behind?.(p, C, t * 2, after, S);
      // what it throws off goes out from where it was, each piece setting off as the break reaches it
      for (let i = 0; i < DROPS; i++) {
        const g = rng(S, 41, i), at = from(g);
        if (!at) continue;
        const start = 0.6 * at.s * BREAK, a = t - start, L = g.range(0.2, 0.36);
        if (a < 0 || a > L) continue;
        const k = 1 - a / L, sp = g.range(60, 210), e = 1 - Math.pow(k, 1.6), x = at.x + at.ox * sp * e * 0.26 + g.range(-22, 22) * e, y = at.y + at.oy * sp * e * 0.26 - g.range(18, 70) * e, size = g.range(0.7, 2.4) * (0.45 + 0.55 * k);
        piece(p, look.piece, C, x, y, k, size, g);
      }
      for (let i = 0; i < (look.body ? 0 : SHARDS); i++) {
        const g = rng(S, 43, i), at = from(g);
        if (!at) continue;
        const start = 0.6 * at.s * BREAK, a = t - start, L = g.range(0.24, 0.36);
        if (a < 0 || a > L) continue;
        const k = 1 - a / L, sp = g.range(50, 130), e = 1 - k * k;
        shard(p, { life: k * 0.5, a: g.range(0, TAU) + g.range(-16, 16) * a, s: g.range(4, 9), x: at.x + at.ox * sp * e * 0.3 + g.range(-14, 14) * e, y: at.y + at.oy * sp * e * 0.3 - g.range(24, 80) * e }, C, 0, CY, 0.6);
      }
      for (let i = 0; i < (look.noShed ? 0 : THREADS); i++) {
        const g = rng(S, 47, i), at = from(g);
        if (!at) continue;
        const start = 0.6 * at.s * BREAK, a = t - start, L = g.range(0.2, 0.3);
        if (a < 0 || a > L) continue;
        const k = 1 - a / L, len = 34 * (1 - k * k), sway = g.range(4, 9), ph = g.range(0, TAU);
        let px = at.x, py = at.y;
        for (let j = 1; j <= 8; j++) {
          const w = j / 8, x = at.x + at.ox * len * 0.5 * w + Math.sin(w * 6 + ph + a * 8) * sway * w, y = at.y + at.oy * len * 0.5 * w + len * 0.15 * w;
          p.line(px, py, x, y, j < 4 ? C[6] : C[5], k);
          px = x;
          py = y;
        }
      }
      (look.body ?? crescent)(p, C, t * 2, { span: 1, w: 1, heat: flash * 0.6, tail: 1, gone, age: t }, marks, look);
      look.over?.(p, C, t * 2, after, S);
      // the flash at the crown, and a thin ring thrown off it
      if (flash > 0) {
        sparkle(p, 0, CROWN, 14 * flash, C[6], C[5], 0.8);
        p.glow(0, CROWN, 30 * flash + 8, C[6], 0.55 * flash);
      }
      const q = t / 0.24;
      if (q < 1) ringFast(p, 0, CROWN + 6, 8 + 40 * ease.outQuad(q), Math.max(1, 2.4 * (1 - q)), q < 0.4 ? C[6] : C[5], 1 - q);
    },
  };
}
