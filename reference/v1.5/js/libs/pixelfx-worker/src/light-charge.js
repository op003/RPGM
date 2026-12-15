// Light charge: the light sword of Cliu's Light (weapon 35) gathering itself as the barrier that hides its blade comes off.
// Streams of light home in from all round onto the line of the blade-to-be and settle there as specks, filling it from the guard
// towards the point, and others into the crossing of its guard, where a core swells with a pulse that quickens. Then it all lets
// go at once: a white flash down the whole length of the blade, a flare and a white heart at the crossing, rays and a ring
// bursting out, a spray of sparks, motes and stars. The flash covers the moment the game swaps the hidden weapon for Light sword.
// After Charge up (src/fx/lightning/charge-up.js, pixelfx 0.3.0; its charge and release follow Sprite Fusion's MIT energy charge),
// in Sunburst's gold, its arcs and bolts traded for streams of light that home in the way Resurrection's do
// (src/fx/holy/resurrection.js, pixelfx 0.3.0, MIT). Seen from above: nothing lands on a floor line.
// The origin is the crossing of the guard, as Light sword's; direction and look 'L<n>' are Light sword's, so the two line up.
// The solid orb at the crossing (and the white heart it blows open into) is a layer of its own, Light charge core
// (light-charge-core.js): the game shows it under the character, where the sword's crossing is, and the rest over them.
// Both run this one simulation on the same options, so they keep in step.
import { Particles, Lights, P, Rng, flare, sparkle, clamp, ease, rng, TAU, WHITE } from "../vendor/src/core/index.js";
import { GOLD, ramp } from "./sealing-swords.js";
import { swordOf } from "./light-sword.js";

// the charge, and how long the release goes on after it; the game swaps the weapon at REL
export const REL = 1.6, AFTER = 0.85, R0 = 112;
export const meta = {
  name: "Light charge",
  desc: "Streams of gold light home in onto the line of a sword-to-be and into the crossing of its guard, a core swells and pulses faster, then a white flash runs down the blade and it bursts: rays, a ring, sparks and stars.",
  size: [R0 * 2, R0 * 2],
  origin: [R0, R0],
  duration: REL + AFTER,
  loop: false,
  fps: 30,
  options: { palette: GOLD, seed: 4, direction: -45, look: "" },
};

export const create = (o) => build(o, "front");

/** The effect's simulation; part "front" draws everything but the orb, "core" only the orb. */
export function build(o, part) {
  const core = part === "core";
  const C = ramp(o), R = new Rng(o.seed), S = swordOf(o), ca = Math.cos(S.a), sa = Math.sin(S.a);
  const ps = new Particles({ rng: R, sparks: [WHITE, C[6], C[5], C[3]] }), lights = new Lights();
  // a point on the blade-to-be: u along it (0 crossing, 1 point), v across it
  const at = (u, v = 0) => [ca * u * S.L - sa * v, sa * u * S.L + ca * v];
  // the release's rays, struck instead of Charge up's bolts
  const rays = Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * TAU + R.range(-0.25, 0.25), L: R.range(30, 56), t0: REL + R.range(0, 0.05) }));
  const specks = [];
  let t = 0, released = false, phase = 0, beats = [];
  const level = () => clamp(t / REL);

  // a streak of light that sets off from d away and lands on (tx, ty) after T seconds: it speeds up as it goes (Resurrection's)
  function home(tx, ty, d, T, c) {
    const g = R.range(0, TAU), x = tx + Math.cos(g) * d, y = ty + Math.sin(g) * d * 0.8, l = Math.hypot(tx - x, ty - y) || 1;
    const v = (l * 3) / (Math.exp(3 * T) - 1);
    ps.spawn(P.STREAK, x, y, ((tx - x) / l) * v, ((ty - y) / l) * v, T, c);
  }

  return {
    update(dt) {
      t += dt;
      const k = level(), e = k * k;
      if (t < REL) {
        // streams of light onto the blade-to-be, the far end filling last; where they land they stay as specks
        for (let acc = (40 + 260 * e) * dt; acc > 0; acc--) {
          if (acc < 1 && !R.chance(acc)) break;
          const reach = 0.3 + 0.7 * Math.min(1, k * 1.15), u = R.range(0.18, reach), w = (S.WB * (1 - u) ** 0.6 + 0.3) * 0.7;
          const v = R.range(-w, w), [tx, ty] = at(u, v), T = R.range(0.22, 0.4), c = R.pick([WHITE, C[6], C[5]]);
          home(tx, ty, R.range(26, 60) * (1 - 0.3 * k), T, c);
          specks.push({ x: tx, y: ty, t0: t + T, u, ph: R.range(0, TAU), f: R.range(9, 17), c });
        }
        // and into the crossing, spiralling as Charge up's sparks do
        for (let acc = (20 + 140 * e) * dt; acc > 0; acc--) {
          if (acc < 1 && !R.chance(acc)) break;
          const a = R.range(0, TAU), d = R.range(28, 64) * (1 - 0.35 * k), life = R.range(0.18, 0.3), sp = (d / life) * 0.95;
          ps.spawn(P.MOTE, Math.cos(a) * d, Math.sin(a) * d, -Math.cos(a) * sp - Math.sin(a) * sp * 0.4, -Math.sin(a) * sp + Math.cos(a) * sp * 0.4, life, R.pick([C[7], C[6], C[5]]), 1);
        }
        // the pulse quickens
        phase += (1.5 + 11 * e) * dt;
        if (phase >= 1) (phase -= 1), beats.push(t);
        if (R.chance(5 * e * dt)) {
          const [x, y] = at(R.range(0.25, 0.3 + 0.7 * k), R.range(-3, 3));
          ps.spawn(P.STAR, x, y, 0, 0, R.range(0.2, 0.35), C[6], R.range(1, 2));
        }
      } else if (!released) {
        released = true;
        lights.add(0, 0, 60, C[4], 0.6, 0.4);
        lights.add(0, 0, 24, WHITE, 0.7, 0.1);
        // the spray: from the crossing every way, and off the length of the blade
        for (let i = 0; i < 46; i++) {
          const a = R.range(0, TAU), sp = R.range(80, 190);
          ps.spawn(R.chance(0.4) ? P.MOTE : P.SPARK, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.25, 0.5), R.pick([C[7], C[6], C[5]]), R.range(0.8, 1.3));
        }
        for (let i = 0; i < 26; i++) {
          // out of either edge, leaning on towards the point
          const u = R.range(0.2, 1), side = R.chance(0.5) ? 1 : -1, [x, y] = at(u, side * 2), sp = R.range(40, 110), b = R.range(0.2, 0.7);
          const nx = -sa * side, ny = ca * side, vx = (nx * Math.cos(b) + ca * Math.sin(b)) * sp, vy = (ny * Math.cos(b) + sa * Math.sin(b)) * sp;
          ps.spawn(P.MOTE, x, y, vx, vy, R.range(0.25, 0.45), R.pick([WHITE, C[6]]), R.range(0.7, 1.1));
        }
        for (let i = 0; i < 12; i++) {
          const a = R.range(0, TAU), sp = R.range(40, 120), [x, y] = at(R.range(0, 0.8));
          ps.spawn(P.STAR, x, y, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.4, 0.8), R.chance(0.5) ? C[6] : C[5], R.range(1.2, 2.4));
        }
      }
      beats = beats.filter((b) => t - b < 0.22);
      ps.update(dt);
      lights.update(dt);
    },
    drawBack(p) {
      if (!core) ps.draw(p, "back");
    },
    draw(p) {
      const k = level(), e = k * k, f = Math.floor(t * 30 + 1e-4);
      if (t < REL) {
        const jit = k > 0.85 ? (f % 2 ? 1 : -1) * ((k - 0.85) / 0.15) : 0, x = jit, y = 0, pr = 0.5 + 0.5 * Math.sin(phase * TAU);
        const r = 1.2 + 6 * e + pr * (0.5 + 1.2 * k);
        if (core) {
          // the core: swelling, layered, with light racing round its skin
          p.circle(x, y, r + 1.3, C[3]);
          p.circle(x, y, r, C[5]);
          p.circle(x - r * 0.12, y - r * 0.12, r * 0.7, C[6]);
          p.circle(x, y, r * 0.4, WHITE);
          if (r > 3)
            for (const s of [0, Math.PI])
              for (let a = 0; a < 1.3; a += 0.12) {
                const ang = t * 10 + s + a, rr = r * (0.62 + 0.1 * Math.sin(a * 3));
                p.dot(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr, a < 0.5 ? WHITE : C[6]);
              }
          // kept small: over a bright floor the glow turns into a white film over the character
          p.glow(x, y, 8 + 12 * k, C[4], 0.22 + 0.25 * k);
          p.glow(x, y, 5 + 4 * k, C[6], 0.2 + 0.25 * k);
          return;
        }
        // the blade-to-be: a haze of light along it, and the specks that have landed, twinkling
        const [fx, fy] = at(0.3 + 0.7 * Math.min(1, k * 1.15));
        p.glowLine(0, 0, fx, fy, 7, C[4], 0.3 * e);
        for (const s of specks) {
          if (s.t0 > t) continue;
          const tw = 0.5 + 0.5 * Math.sin((t - s.t0) * s.f + s.ph), fresh = t - s.t0 < 0.08;
          p.dot(s.x, s.y, fresh || tw > 0.85 ? WHITE : tw > 0.4 ? s.c : C[4], fresh ? 1 : 0.45 + 0.55 * tw);
          if (fresh) p.light(s.x, s.y, C[6], 0.6);
        }
        // rings fall inward to the core on every beat
        for (const b of beats) {
          const q = (t - b) / 0.22;
          // as light only: a ring of pixels at partial alpha would dither into a dotted line
          p.glowRing(x, y, 4 + 20 * (1 - ease.inQuad(q)) * (0.5 + k), 2, q > 0.6 ? C[6] : C[4], 0.25 + 0.45 * q);
        }
        // glints spit off the core instead of Charge up's crackles
        if (k > 0.35) {
          const q = rng(o.seed, 5, f), a = q.range(0, TAU), l = r + q.range(2, 5) * (0.5 + k);
          sparkle(p, x + Math.cos(a) * l, y + Math.sin(a) * l, 1 + 2 * k * q.next(), WHITE, C[5], 0.25);
        }
      } else {
        const a = t - REL;
        if (core) {
          // the orb blown open into a white heart, gone in a few frames
          if (a < 0.22 * 0.35) p.circle(0, 0, 11 * (1 - (a / 0.22) * 2.5) + 1.5, WHITE);
          return;
        }
        // the blade comes into being: a solid white flash down its whole length that thins from its edges inward, so the sword
        // the game has just swapped in under it shows from the outside in
        if (a < 0.2) {
          const q = a / 0.2, [tx, ty] = at(1.04), w = (S.WB + 2) * (1 - ease.inQuad(q));
          p.shade(Math.min(0, tx) - w - 1, Math.min(0, ty) - w - 1, Math.max(0, tx) + w + 1, Math.max(0, ty) + w + 1, (X, Y, out) => {
            const al = X * ca + Y * sa, u = al / (S.L * 1.04);
            if (u < -0.05 || u > 1) return;
            const ac = Math.abs(Y * ca - X * sa), ww = w * (1 - clamp(u) ** 1.4) + 0.6;
            if (ac > ww) return;
            out.c = ac < ww * 0.55 ? WHITE : C[6];
          });
          p.glowLine(0, 0, tx, ty, 12, C[6], 0.7 * (1 - q));
        }
        // a flare and a white heart blown open at the crossing
        if (a < 0.22) {
          const q = a / 0.22;
          flare(p, 0, 0, 40 * Math.pow(1 - q, 1.4), 1 - q, C);
        }
        // rays struck every way and gone, instead of bolts
        for (const ry of rays) {
          const b = t - ry.t0;
          if (b < 0 || b > 0.16) continue;
          const q = b / 0.16, L = ry.L * (0.6 + 0.4 * ease.outCubic(q * 2)), c = Math.cos(ry.a), s = Math.sin(ry.a);
          p.line(c * 3, s * 3, c * L, s * L, (u) => (u < 0.3 ? WHITE : u < 0.65 ? C[6] : C[5]), (u) => (1 - q) * (1.15 - u));
          p.glowLine(0, 0, c * L * 0.7, s * L * 0.7, 4, C[5], 0.3 * (1 - q));
        }
        // a ring bursting out, with a fainter echo inside it
        const q = a / 0.45;
        if (q < 1) {
          const r = 8 + 70 * ease.outCubic(q);
          if (q < 0.3) p.ring(0, 0, r, Math.max(1, 3 * (1 - q)), q < 0.15 ? WHITE : C[6]);
          p.glowRing(0, 0, r, 3, q < 0.25 ? WHITE : C[5], 0.7 * (1 - q));
          const r2 = 6 + 50 * ease.outCubic(Math.min(1, q * 1.3));
          p.glowRing(0, 0, r2, 2, C[4], 0.45 * (1 - q));
          p.glow(0, 0, Math.min(r * 0.9, 36), C[3], 0.3 * (1 - q) * (1 - q));
        }
        // the last of the charge twinkles off the crossing
        if (a > 0.15 && a < 0.5) {
          const qq = rng(o.seed, 8, f), ang = qq.range(0, TAU), l = qq.range(3, 9);
          sparkle(p, Math.cos(ang) * l, Math.sin(ang) * l, 1 + 2 * (1 - (a - 0.15) / 0.35), WHITE, C[5], 0.3);
        }
      }
      ps.draw(p, "front");
      lights.draw(p);
    },
  };
}
