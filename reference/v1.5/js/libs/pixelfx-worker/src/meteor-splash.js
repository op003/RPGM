// Splash (pixelfx 0.3.0, src/fx/water/splash.js, MIT; its droplets after Sprite Fusion's open-source blood by Hugo Duprez,
// MIT) for a meteor, seen from above. A pebble's splash at K times the size: lengths, speeds and gravity all grow by K, so
// the crown rises and falls on upstream's beats. The water plane tilts to SY like the game's other floors, so the crown
// is a cup with its far wall showing and the rings are open ovals. The stone's fall is dropped (the game's meteor is the
// stone): it starts at the hit. Upstream's bright crests stay; the colours are the game's own water tiles.
// It plays in two parts so the rings and foam that are left cost half the frames.
import { Particles, Lights, P, Rng, fit, sparkle, clamp, smooth, ease, rand, noise, TAU, WHITE } from "../vendor/src/core/index.js";
import { Drops, Ripples, Mist, bead, lace } from "../vendor/src/fx/water/_lib.js";

export const meta = {
  name: "Meteor splash",
  desc: "A meteor plunges into water, seen from above: a white hit, a tall crown that tears into droplets arcing out to plink down with rings, a jet that bounces back, foam and rolling mist.",
  size: [340, 290],
  origin: [170, 176],
  duration: 2.5,
  loop: false,
  fps: 30,
  // the game's water, sampled off its tiles: moss green in the shadows through grey-green to a pale mint crest
  options: { palette: ["#2f4437", "#405537", "#5e7d63", "#7b9c88", "#9dc2b2", "#b8dbcc", "#d4f6eb", "#ffffff"], seed: 3 },
};

export const SPLIT = 0.9;
export const PARTS = { in: { seconds: SPLIT }, out: { seconds: meta.duration - SPLIT } };

const STEP = 1 / 120, K = 2.6, SY = 0.6, G = 820 * K, FINGERS = 22, JET = 0.3, TEAR = 0.11, RING = 128;

/**
 * The crown of a splash K times upstream's size on a plane tilted to SY: spikes its fingers, at() the time since the hit. height, foot
 * and lip give its shape at a time u, scallop the height of its lip round it, and draw(p, back) one wall of it: the far or the near.
 */
export function crownOf({ K, SY, C, phi, spikes, seed, at }) {
  // the crown over time u after the hit: it leaps up in a few frames, flares out, then falls back
  const height = (u) => 19 * K * ease.outCubic(clamp(u / 0.09)) * (1 - ease.inQuad(clamp((u - 0.12) / 0.3)));
  const foot = (u) => K * (3 + 7.5 * ease.outCubic(clamp(u / 0.45)));
  const lip = (u) => foot(u) + height(u) * 0.42 + 3 * K * ease.outCubic(clamp(u / 0.25));
  // the lip isn't level: it rises and dips round the crown
  const scallop = (a, h) => h * (0.86 + 0.14 * noise(Math.cos(a) * 2.2 + Math.sin(a) * 1.3 + phi * 3, seed));

  // the crown: a thin sheet from its foot to a rolled lip. The far wall's shadowed inside shows over the near
  // lip; the near wall is see-through between bright streaks, white down its lit edge; fingers rise off the lip
  function crown(p, back) {
    const u = at(), h = height(u);
    if (h < 0.7) return;
    const r0 = foot(u), rt = lip(u), white = u < 0.045;
    const cells = new Map();
    const put = (x, y, c, a, rank) => {
      const X = Math.floor(x), Y = Math.floor(y), key = (Y + 4096) * 8192 + X + 4096, cur = cells.get(key);
      if (!cur || rank > cur.r) cells.set(key, { x: X, y: Y, c, a, r: rank });
    };
    const n = Math.ceil(rt * TAU * 1.6);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, s = Math.sin(a), c = Math.cos(a);
      if (s < 0 !== back) continue;
      const lane = Math.floor(((a + phi) * rt) / 3.6), streak = rand(lane, 31) < 0.3, H = scallop(a, h);
      // as it falls, each lane of the sheet gives way from the top at its own moment
      const keep = 1 - clamp((u - 0.13 - 0.14 * rand(lane, 7)) / 0.1), steps = Math.ceil(H * 1.4) + 2;
      for (let k = 0; k <= steps * keep; k++) {
        const v = k / steps, r = r0 + (rt - r0) * Math.pow(v, 2.2), x = c * r, y = s * r * SY - H * v;
        if (white) put(x, y, WHITE, 1, 3);
        else if (back) put(x, y, v > 0.72 ? (streak ? C[5] : C[4]) : streak ? C[3] : C[2], 1, 1);
        else if (Math.abs(c) > 0.9) put(x, y, c < 0 ? (Math.abs(c) > 0.97 ? WHITE : C[6]) : C[4], 1, 2);
        else if (v < 0.1) put(x, y, v < 0.05 ? WHITE : C[6], 1, 2);
        else if (streak) put(x, y, c < -0.2 ? C[6] : C[5], 1, 1);
        else put(x, y, c < 0 ? C[5] : C[4], 0.22, 0);
      }
      // the rolled lip: a hard white line on the near side, softer on the far, gone where the lane broke
      if (!white && keep >= 1) {
        const x = c * rt, y = s * rt * SY - H;
        put(x, y, back ? C[5] : c < 0.45 ? WHITE : C[6], 1, 3);
        put(x, y + 1, back ? C[4] : C[6], 1, 2);
      }
    }
    for (const q of cells.values()) {
      if (q.r === 0) p.blend(q.x, q.y, q.c, q.a);
      else p.px(q.x, q.y, q.c);
    }
    // fingers: spikes running on up and out from the lip, a bead on each until it tears off
    const reach = 1 - smooth(TEAR, TEAR + 0.1, u);
    for (const f of spikes) {
      if (Math.sin(f.a) < 0 !== back || reach <= 0) continue;
      const H = scallop(f.a, h), L = h * f.L * reach, x0 = Math.cos(f.a) * rt, y0 = Math.sin(f.a) * rt * SY - H, x1 = x0 + Math.cos(f.a) * L * 0.45, y1 = y0 - L;
      if (L >= 1) p.line(x0, y0, x1, y1, white ? WHITE : back ? C[4] : C[6]);
      if (u > 0.04 && u < TEAR) bead(p, x1 - (back ? 0 : 0.5), y1 - 1, 0, -1, back ? 2 : 3, C);
      if (!back && Math.sin(f.a) > 0.3) p.glow(x0, y0, 9, C[5], 0.22 * reach);
    }
  }

  return { height, foot, lip, scallop, draw: crown };
}

// the jet that bounces back up the middle once the crown has fallen
const jetH = (u) => 26 * K * (ease.outCubic(clamp(u / 0.12)) - ease.inQuad(clamp((u - 0.15) / 0.28)));

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), phi = R.range(0, TAU);
  const ps = new Particles({ rng: R }), mist = new Mist(), lights = new Lights(), rings = new Ripples({ sy: SY });
  const plinks = [], bubbles = [], spikes = Array.from({ length: FINGERS }, (_, k) => ({ a: ((k * TAU) / FINGERS + phi) % TAU, L: R.range(0.2, 0.36) }));
  const { height, lip, foot, scallop, draw: crown } = crownOf({ K, SY, C, phi, spikes, seed: o.seed, at: () => t });
  const drops = new Drops({
    sy: SY,
    g: G,
    onLand: (d) => {
      // every drop that comes down plinks: a white fleck, a ring, and the bigger ones throw up a tiny crown
      rings.add(d.x, d.z, 0.6, 3 + d.s * 2.4, 0.34 + d.s * 0.1, { n: 1, k: 0.95, hot: 0.06 });
      plinks.push({ x: d.x, y: d.z * SY, s: d.s, age: 0 });
      if (d.s > 1 && !d.small)
        for (let i = 0; i < d.s; i++) {
          const a = R.range(0, TAU), v = R.range(10, 34) * K;
          drops.add({ x: d.x, z: d.z, h: 0.5, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: R.range(55, 110) * K, s: 1, small: true, life: 1 });
        }
    },
  });
  let t = 0;
  const done = new Set(), once = (key, at) => !done.has(key) && t >= at && done.add(key);
  function jet(p) {
    const u = t - JET, h = jetH(u), W = K * 0.75;
    if (u < 0 || h < 0.8) return;
    const top = -h;
    // a mound of water heaves up under it
    p.ellipse(0, 0, 5 * K, 5 * K * SY, (d, a) => (Math.sin(a) > 0 ? null : d < 0.5 ? WHITE : Math.cos(a) < 0 ? C[6] : C[5]));
    p.shade(-3 * W, top - 2, 3 * W, 0, (x, y, out) => {
      const v = clamp((y - top) / h), w = (1.15 + 1.5 * v * v * v) * W, q = x / w;
      if (Math.abs(q) > 1) return;
      out.c = q < -0.5 ? C[6] : q < 0.3 ? WHITE : q < 0.72 ? C[5] : C[4];
    });
    if (u < 0.12) {
      // the bulb at its tip, about to pinch off
      p.circle(0, top - 1, 1.7 * W, C[5]);
      p.circle(-0.3, top - 1.3, 1.1 * W, C[6]);
      p.px(-1, top - 2, WHITE);
    }
    p.glowLine(0, -1, 0, top, 10, C[5], 0.3);
  }

  const update = (dt) => {
    t += dt;
    if (once("hit", 0)) {
      lights.add(0, -8, 84, C[5], 0.6, 0.45);
      lights.add(0, -6, 36, WHITE, 0.5, 0.08);
      rings.add(0, 0, 8 * K, RING, 2.0, { n: 2, gap: 6, k: 1.35, hot: 0.16, glint: 1 });
      rings.add(0, 0, 5 * K, RING * 0.68, 1.7, { n: 1, k: 0.9, delay: 0.14 });
      // the first sheet of spray, thrown up fast and fine
      for (let i = 0; i < 40; i++) {
        const a = R.range(0, TAU), v = R.range(50, 125) * K;
        drops.add({ x: Math.cos(a) * 3 * K, z: Math.sin(a) * 3 * K, h: R.range(1, 6) * K, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: R.range(160, 270) * K * 0.72, s: R.chance(0.35) ? 2 : 1, delay: R.range(0, 0.04) });
      }
      // mist rolls out low along the water, all round
      for (let i = 0; i < 14; i++) {
        const a = R.range(0, TAU), c = Math.cos(a), s = Math.sin(a) * SY, d = R.range(4, 12) * K, v = R.range(25, 70) * K;
        mist.add(c * d, s * d - R.range(1, 7), c * v, s * v - R.range(4, 16), R.range(6, 10), R.range(16, 26), R.range(0.9, 1.5), R.chance(0.5) ? C[6] : C[5], R.range(0.3, 0.42), R.range(0, 0.1));
      }
    }
    if (once("spray", 0.04)) {
      for (let i = 0; i < 30; i++) {
        const a = R.range(0, TAU);
        ps.spawn(P.FLAKE, Math.cos(a) * 9 * K, Math.sin(a) * 9 * K * SY - R.range(6, 15) * K, Math.cos(a) * R.range(25, 90) * K, -R.range(30, 100) * K, R.range(0.7, 1.3), R.chance(0.5) ? WHITE : C[6], R.range(0.8, 1.8));
      }
      for (let i = 0; i < 7; i++) ps.spawn(P.STAR, R.range(-13, 13) * K, -R.range(6, 20) * K, 0, -4, R.range(0.25, 0.55), C[6], R.range(1.4, 3), R.range(0, 0.15));
    }
    if (once("tear", TEAR)) {
      // the beads on the finger tips tear off and arc away
      const h = height(TEAR), rt = lip(TEAR);
      for (const f of spikes) {
        const a = f.a + R.range(-0.08, 0.08), v = R.range(32, 88) * K, L = h * f.L;
        drops.add({ x: Math.cos(f.a) * (rt + L * 0.45), z: Math.sin(f.a) * rt, h: h + L + 1, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: R.range(90, 190) * K * 0.8, s: R.chance(0.3) ? 3 : 2 });
      }
    }
    // as the crown gives way its lip comes apart into drops
    if (t > 0.13 && t < 0.3 && R.chance(0.3)) {
      const a = R.range(0, TAU), rt = lip(t), v = R.range(15, 45) * K;
      drops.add({ x: Math.cos(a) * rt, z: Math.sin(a) * rt, h: scallop(a, height(t)) * R.range(0.6, 1), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: R.range(-10, 45) * K, s: R.chance(0.3) ? 2 : 1 });
    }
    if (once("fall", 0.3)) {
      // the crown falls back, shedding a few heavy drops close in
      for (let i = 0; i < 14; i++) {
        const a = R.range(0, TAU), r = lip(0.3), v = R.range(15, 40) * K;
        drops.add({ x: Math.cos(a) * r, z: Math.sin(a) * r, h: R.range(3, 7) * K, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: R.range(30, 80) * K, s: R.chance(0.4) ? 2 : 1 });
      }
    }
    if (once("bead", JET + 0.12)) {
      // the jet's tip pinches off into a bead that hangs, then drops back
      drops.add({ x: 0, z: 0.2, h: jetH(0.12) + 1, vx: R.range(-6, 6), vz: 0, vh: 55 * K, s: 3 });
      for (let i = 0; i < 4; i++) mist.add(R.range(-3, 3) * K, -jetH(0.12) + R.range(2, 8) * K, R.range(-14, 14) * K, -R.range(4, 12), 5, R.range(10, 15), R.range(0.6, 1), C[6], 0.3);
    }
    if (once("slump", JET + 0.38)) {
      rings.add(0, 0, 3 * K, RING * 0.55, 1.5, { n: 2, gap: 5, k: 0.9 });
      for (let i = 0; i < 6; i++) mist.add(R.range(-6, 6) * K, -R.range(1, 4) * K, R.range(-30, 30) * K, -R.range(3, 10), 6, R.range(14, 22), R.range(0.8, 1.2), C[5], 0.28);
    }
    // the rock sinks and lets go of its air: a few bubbles come up and pop
    for (const [i, at] of [[0, 0.95], [1, 1.2], [2, 1.5]])
      if (once("glug" + i, at)) bubbles.push({ x: R.range(-5, 5) * K, z: R.range(-6, 6) * K, t0: t, r: R.range(2.2, 3.6), popped: false });
    for (const b of bubbles)
      if (!b.popped && t - b.t0 > 0.2) {
        b.popped = true;
        rings.add(b.x, b.z, 1, 12, 0.6, { n: 1, k: 0.9 });
        plinks.push({ x: b.x, y: b.z * SY, s: 1, age: 0 });
        for (let i = 0; i < 2; i++) drops.add({ x: b.x, z: b.z, h: 1, vx: R.range(-20, 20) * K, vz: R.range(-10, 10) * K, vh: R.range(50, 90) * K, s: 1, small: true, life: 1 });
      }
    for (let i = plinks.length - 1; i >= 0; i--) if ((plinks[i].age += dt) > 0.14) plinks.splice(i, 1);
    drops.update(dt);
    rings.update(dt);
    mist.update(dt);
    ps.update(dt);
    lights.update(dt);
  };

  // The last part starts where the first ended: simulating there draws nothing, so it matches frame for frame.
  if (o.part === "out") for (let i = 0, n = Math.round(SPLIT / STEP); i < n; i++) update(STEP);

  return {
    update,
    drawBack(p) {
      // the cavity the rock punches, dark inside the foot of the crown
      if (t < 0.26) {
        const r = foot(t) * 0.85 * (1 - smooth(0.12, 0.26, t));
        if (r > 0.6) p.ellipse(0, 0, r, r * SY + 0.6, (d, a) => (Math.sin(a) < 0 ? C[1] : C[2]));
      }
      rings.draw(p, C, -1);
      crown(p, true);
      drops.draw(p, C, "back");
    },
    draw(p) {
      rings.draw(p, C, 1);
      if (t > 0.2) {
        const rx = K * (4 + 11 * ease.outCubic(clamp((t - 0.2) / 0.7))), k = smooth(0.2, 0.32, t) * (1 - smooth(0.5, 2.0, t)) * 0.9;
        lace(p, 0, 0, rx, rx * SY + 0.5, k, C, t, o.seed);
      }
      crown(p, false);
      jet(p);
      for (const b of bubbles) {
        const g = (t - b.t0) / 0.2;
        if (g > 1) continue;
        const r = b.r * ease.outBack(g), x = b.x, y = b.z * SY;
        for (let a = Math.PI; a <= TAU + 0.01; a += 0.5 / Math.max(1, r)) p.dot(x + Math.cos(a) * r, y + Math.sin(a) * r, C[6]);
        p.px(x - r * 0.4, y - r * 0.6, WHITE);
        p.glow(x, y - 1, 5, C[5], 0.25);
      }
      for (const q of plinks) {
        const k = q.age / 0.14;
        if (k < 0.5) p.px(q.x, q.y, WHITE);
        if (q.s > 1) p.line(q.x, q.y - 1, q.x, q.y - 1 - 4 * (1 - k), k < 0.4 ? WHITE : C[6]);
        p.glow(q.x, q.y, 4, C[5], 0.3 * (1 - k));
      }
      drops.draw(p, C, "front");
      // the hit: a flat white flash on the surface for two frames
      if (t < 0.07) {
        p.ellipse(0, 0, 10 * K, 10 * K * SY, (d) => (d < 0.6 ? WHITE : C[6]));
        sparkle(p, 0, -3 * K, 5 * K * (1 - t / 0.07), C[6], C[5], 0.5);
      }
      mist.draw(p, C[5]);
      ps.draw(p);
      lights.draw(p);
      // the disturbed water keeps a cool light on it while it settles
      p.glow(0, -2, 52, C[4], 0.2 * (1 - smooth(0, 1.6, t)));
    },
  };
}
