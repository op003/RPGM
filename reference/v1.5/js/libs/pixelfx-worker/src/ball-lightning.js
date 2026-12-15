// Ball lightning (pixelfx 0.3.0, src/fx/lightning/ball-lightning.js, MIT; its layered ball and tapering wake after Sprite
// Fusion's open-source energy orb by Hugo Duprez, MIT) as a bullet. Upstream's ball wanders a path on its own canvas and
// zaps a floor; a game carries this one, so it stays at the origin flying right with its wake and motes streaming back,
// and the zap is gone. Drawn K times upstream's size, so a game needs less scale and its arcs stay fine. All its motion
// repeats over the loop, and arcs are struck every other frame, since the game plays it at twice the rate.
// It plays in two parts like Fireball: `in` is local, arcs whipping in to a point that swells into the ball while the wake
// draws out behind it, on the loop's own clock so it joins the loop frame for frame.
import { fit, clamp, rng, cycle, ease, TAU, WHITE } from "../vendor/src/core/index.js";
import { VOLT, PLASMA, zigzag, crackle } from "../vendor/src/fx/lightning/_lib.js";
import { behind } from "./fireball.js";

export const meta = {
  name: "Ball lightning",
  desc: "A crackling ball of plasma flying right, spitting arcs off its skin and leaving a wake of fading motes. It stays on the spot: the game moves it.",
  size: [188, 96],
  origin: [144, 48],
  duration: 1.2,
  loop: true,
  fps: 30,
  options: { palette: VOLT, sparks: PLASMA, seed: 9 },
};

const D = meta.duration, FPS = 30, N = Math.round(D * FPS), SPAWN = 0.4, K = 1.9, GAP = 3.4, BEADS = 26, WHIPS = 6;
export const PARTS = { in: { seconds: SPAWN }, hold: { loop: D } };

// grow: the ball's size, 1 once it has taken shape
function ball(p, t, o, grow = 1) {
  const C = fit(o.palette, 8), f = Math.floor(t * FPS + 1e-6) % N, r = rng(o.seed, 1, f >> 1), ph = (t / D) * TAU;
  // the wake: where it has been, shrinking and cooling, swaying a little
  for (let i = BEADS; i >= 1; i--) {
    const u = i / BEADS, wx = -i * GAP, wy = Math.sin(ph * 2 - i * 0.3) * i * 0.11, rr = (3 * (1 - u) + 0.3) * K;
    if (u > 0.6 && (i + f) % 2) continue;
    p.circle(wx, wy, rr + 0.8, u < 0.35 ? C[3] : C[2]);
    p.circle(wx, wy, rr, u < 0.35 ? C[6] : u < 0.7 ? C[5] : C[4]);
    p.glow(wx, wy, 11 * (1 - u) + 3, C[4], 0.25 * (1 - u));
  }
  // motes shed along it, left behind as the ball flies on
  cycle(t, D, 34, o.seed + 5, (g) => g.range(0.2, 0.4), (age, life, q) => {
    const k = 1 - age / life, x = -q.range(4, 30) - q.range(170, 300) * age, y = q.range(-8, 8) + q.range(-22, 22) * age;
    if (k > 0.25 || f % 2) p.px(x, y, k > 0.6 ? C[6] : k > 0.3 ? C[4] : C[3]);
    p.glow(x, y, 3, C[4], 0.3 * k);
  });
  // the ball: a churning skin with hot spots rolling round it, a white heart, corona bristling off it
  const R0 = K * grow * (5.2 + 0.6 * Math.sin(ph * 2) + 0.4 * r.range(-1, 1));
  p.circle(0, 0, R0 + 1.3, C[2]);
  p.circle(0, 0, R0, C[4]);
  p.circle(-0.7, -0.7, R0 * 0.72, C[5]);
  for (let i = 0; i < 3; i++) {
    const a = ph * (i ? 2 : 1) + i * 2.1, d = R0 * 0.6;
    p.circle(Math.cos(a) * d, Math.sin(a) * d * 0.8, 2.2 * grow, i ? C[6] : WHITE);
  }
  p.circle(-1.1, -1.1, R0 * 0.32, WHITE);
  for (let i = 0; i < 8; i++) {
    if (r.next() < 0.35) continue;
    const a = (i / 8) * TAU + ph + r.range(-0.2, 0.2), l = r.range(1.5, 4) * K, c = Math.cos(a), s = Math.sin(a);
    p.line(c * (R0 + 1), s * (R0 + 1), c * (R0 + 1 + l), s * (R0 + 1 + l), i % 2 ? C[5] : C[4]);
  }
  p.glow(0, 0, 44, C[4], 0.3);
  p.glow(0, 0, 16, C[6], 0.1);
  // arcs spat off its skin
  for (let i = 0; i < 2 + (r.next() < 0.4 ? 1 : 0); i++) {
    const a = r.range(0, TAU), l = r.range(5, 11) * K, x0 = Math.cos(a) * (R0 + 1), y0 = Math.sin(a) * (R0 + 1), b = a + r.range(-0.7, 0.7);
    crackle(p, zigzag(r, x0, y0, x0 + Math.cos(b) * l, y0 + Math.sin(b) * l, 0.4, 0.3), r.range(0.4, 0.7), C, 0.25);
  }
}

export function create(o) {
  if (o.part !== "in") return { update() {}, draw: (p, t) => ball(p, t, o) };
  const C = fit(o.palette, 8);
  return {
    update() {},
    draw(p, t) {
      const u = t / SPAWN, q = clamp(u / 0.65), f = Math.floor(t * FPS + 1e-6);
      behind(p, 8 + (BEADS * GAP + 24) * Math.pow(u, 1.5), () => ball(p, D - SPAWN + t, o, 0.15 + 0.85 * ease.outBack(u)));
      if (q >= 1) return;
      // arcs whip in from all round and a ring falls in after them
      for (let i = 0; i < WHIPS; i++) {
        const g = rng(o.seed, 9, i), a = (i / WHIPS) * TAU + g.range(-0.4, 0.4), d = g.range(24, 36) * (1 - ease.inQuad(q));
        if (d > 2) crackle(p, zigzag(rng(o.seed, 9, i, f >> 1), Math.cos(a) * d, Math.sin(a) * d, 0, 0, 0.35, 0.3), 1 - q * 0.6, C, 0.3);
      }
      p.ring(0, 0, 28 * (1 - ease.inQuad(q)) + 2, 1, q > 0.5 ? WHITE : C[5], 0.4 + 0.6 * q);
      p.glow(0, 0, 14 + 22 * q, C[5], 0.3 + 0.4 * q);
    },
  };
}
