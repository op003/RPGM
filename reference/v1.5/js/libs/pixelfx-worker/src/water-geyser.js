// Water geyser: the blast of Geyser (pixelfx 0.3.0, src/fx/water/geyser.js, MIT; its column and slam after Sprite Fusion's open-source
// holy-light by Hugo Duprez, MIT) for something going off under the water, so its build-up is gone and it blows at once. Its column,
// strands in jet time and foam head are upstream's, thicker and shorter, with a narrower white core and foam lit from the top of the ramp,
// so it takes on the colours of any water it's given, dark water too. The water's plane tilts to 0.6 as the game's floors do: drops land
// all round on their own rows, rings and foam are open ovals, and there's no pool, since it stands in the game's own water.
import { Particles, Lights, P, Rng, fit, clamp, smooth, ease, noise, noise2, rand, TAU, WHITE } from "../vendor/src/core/index.js";
import { WATER, Drops, Ripples, Mist, ring, lace, billow } from "../vendor/src/fx/water/_lib.js";

export const meta = {
  name: "Water geyser",
  desc: "Water blows straight up in a white column with a churning foam head, stands a moment, then falls apart in a heavy rain, leaving rings and foam on the surface.",
  size: [260, 220],
  origin: [130, 160],
  duration: 1.7,
  loop: false,
  fps: 30,
  options: { palette: WATER, height: 84, seed: 4 },
};

// A bullet shows its first frame two ticks late, so the clock starts that far on. It stands from RISE to FALL, gone by GONE
const STEP = 1 / 120, LAG = 2 / 60, SY = 0.6, G = 1000, RISE = 0.22, FALL = 0.5, GONE = 0.84, FAT = 1.75;

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), HMAX = o.height, S = o.seed, FOAM = [C[0], C[1], C[2], C[3], C[5], C[5], C[5], C[6]];
  const ps = new Particles({ rng: R }), mist = new Mist(), lights = new Lights(), rings = new Ripples({ sy: SY }), plinks = [];
  const V0 = Math.sqrt(2 * G * HMAX);
  let t = 0;
  const drops = new Drops({
    sy: SY,
    g: G,
    onLand: (d) => {
      rings.add(d.x, d.z, 0.6, 2.5 + d.s * 1.8, 0.3 + d.s * 0.1, { n: 1, k: 0.9, hot: 0.05 });
      plinks.push({ x: d.x, y: d.z * SY, s: d.s, age: 0 });
      if (d.s > 1 && !d.small)
        for (let i = 0; i < 2; i++) {
          const a = R.range(0, TAU), v = R.range(8, 28);
          drops.add({ x: d.x, z: d.z, h: 0.5, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: R.range(45, 95), s: 1, small: true, life: 1 });
        }
    },
  });
  // how tall the column stands: a fast blast, surging while it holds, slumping when the pressure goes
  const top = (tt) => {
    if (tt > GONE) return 0;
    return HMAX * ease.outCubic(clamp(tt / RISE)) * (0.93 + 0.07 * noise(tt * 2.2, S)) * (1 - ease.inQuad(clamp((tt - FALL) / (GONE - FALL))));
  };
  const head = (tt) => smooth(0.05, 0.24, tt) * (1 - smooth(FALL + 0.06, FALL + 0.3, tt));
  const done = new Set(), once = (key, at) => !done.has(key) && t >= at && done.add(key);
  const emit = (rate, dt) => R.chance(Math.min(1, rate * dt));

  // the column: a white core banded out to blue edges, shadowed on the right; 1 px strands whose streaks run up in jet time (fast and
  // long low down, bunching where the water slows near the top); it spreads as it rises, its sides ragged and running, a sway through it
  function column(p, H, thin) {
    if (H < 1) return;
    const tau = (h) => (V0 - Math.sqrt(Math.max(0, V0 * V0 - 2 * G * Math.min(h, HMAX * 0.96)))) / G;
    p.shade(-30, -H - 2, 30, 0, (x, y, out) => {
      const h = -y, v = h / H, sway = noise(t * 1.6 + h * 0.025, S + 5) * 2.5 * v;
      const rag = noise2(h * 0.2 - t * 11, x < sway ? 3 : 7, S + 6) * (0.5 + 1.8 * v);
      const dome = v > 0.86 ? Math.sqrt(Math.max(0, 1 - ((v - 0.86) / 0.14) ** 2)) : 1, w = ((3.6 + 7.5 * Math.pow(v, 1.8)) * FAT * thin + rag) * dome, q = (x - sway) / Math.max(1, w), aq = Math.abs(q);
      if (aq > 1) return;
      const X = Math.floor(x), streak = noise2(X * 1.618 + 0.3, (tau(h) - t) * 14, S), body = noise2(Math.floor((x + 40) / 2) * 2.3, (tau(h) - t) * 5, S + 1);
      // a narrower white core than upstream's, so the colour of the water shows
      let lvl = aq < 0.2 ? 0 : aq < 0.5 ? 1 : aq < 0.82 ? 2 : 3;
      if (q > 0.38) lvl++;
      if (streak > 0.28) lvl--;
      if (body < -0.4) lvl++;
      out.c = [WHITE, C[6], C[5], C[5], C[4]][clamp(lvl, 0, 4)];
    });
    p.glowLine(0, 0, 0, -H, 22 * thin, C[5], 0.14 * thin);
  }

  // the head: water boiling over at the top and falling back round the column in an umbrella of streaks, foam billows churning in it,
  // shadowed underneath, lit on top
  function foamHead(p, H, k, back) {
    if (k <= 0.01 || H < 4) return;
    const wide = 1.9;
    if (back)
      for (let i = 0; i < 16; i++) {
        const side = i % 2 ? 1 : -1, x0 = side * (5 + 9 * rand(i, S + 20)) * k * wide, len = (14 + 26 * rand(i, S + 21)) * k, speed = 70 + 50 * rand(i, S + 22);
        for (let j = 0; j < 3; j++) {
          const f = (t * speed / len + j / 3 + rand(i, S + 23)) % 1, y0 = -H + 2 + f * len, x = x0 + side * f * f * 6, L = 1 + 4 * f * (1 - f) * 2;
          if (f < 0.85) p.line(x, y0, x + side * 0.6, y0 + L, f < 0.4 ? C[6] : f < 0.7 ? C[5] : C[4]);
        }
      }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU + t * (i % 2 ? 1.3 : -1.1), z = Math.sin(a);
      if (z < 0 !== back) continue;
      const rho = (3 + 7 * rand(i, S)) * k * wide, x = Math.cos(a) * rho * 1.25 + noise(t * 3 + i, S + 8) * 2.5;
      const y = -H + z * rho * 0.45 + (rho / 10) * 4 - 4 * (1 - rho / (10 * k * wide)) + noise(t * 3 + i + 50, S + 9) * 2.5, r = (2 + 2.6 * rand(i, S + 2) + 0.7 * Math.sin(t * 7 + i)) * k * 1.7;
      // foam is lit whatever the water: its shadows come from the top of the ramp, or dark water would give it black balls
      if (back) billow(p, x, y, r, FOAM);
      else {
        p.circle(x + r * 0.15, y + r * 0.25, r, C[5]);
        p.circle(x, y, r * 0.82, C[6]);
        p.circle(x - r * 0.25, y - r * 0.3, r * 0.5, WHITE);
      }
    }
    if (!back) p.glow(0, -H - 2, 38, C[5], 0.3 * k);
  }

  const update = (dt) => {
    t += dt;
    const H = top(t), hk = head(t);
    if (once("erupt", 0)) {
      // the blast: light, a ring thrown across the water, water flung high, mist rolling out all round
      lights.add(0, -30, 70, C[5], 0.8, 0.5);
      lights.add(0, -4, 30, WHITE, 0.7, 0.1);
      rings.add(0, 0, 8, 52, 1.1, { n: 2, gap: 4, k: 1.2, hot: 0.12, glint: 1 });
      for (let i = 0; i < 44; i++) {
        const a = R.range(0, TAU), v = R.range(30, 110);
        drops.add({ x: Math.cos(a) * 5, z: Math.sin(a) * 5, h: R.range(2, 10), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: R.range(170, 370), s: R.chance(0.15) ? 3 : R.chance(0.35) ? 2 : 1, delay: R.range(0, 0.12) });
      }
      for (let i = 0; i < 12; i++) {
        const a = R.range(0, TAU), c = Math.cos(a), s = Math.sin(a) * SY, v = R.range(30, 80);
        mist.add(c * R.range(3, 9), s * R.range(3, 9) - R.range(1, 6), c * v, s * v - R.range(4, 18), 3, R.range(9, 14), R.range(0.7, 1.1), R.chance(0.5) ? C[6] : WHITE, 0.3, R.range(0, 0.1));
      }
      for (let i = 0; i < 12; i++) ps.spawn(P.STAR, R.range(-16, 16), -R.range(8, 70), R.range(-10, 10), -6, R.range(0.3, 0.6), R.chance(0.5) ? WHITE : C[6], R.range(1, 2.6), R.range(0.05, 0.3));
    }
    // holding: the head sheds drops that rain back down, spray hangs off the column, mist pours off the top
    if (hk > 0) {
      if (emit(60 * hk, dt)) {
        const a = R.range(0, TAU), v = R.range(10, 60);
        drops.add({ x: R.range(-13, 13), z: R.range(-6, 6), h: H + R.range(-8, 3), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: R.range(-40, 60), s: R.chance(0.08) ? 3 : R.chance(0.3) ? 2 : 1 });
      }
      if (emit(9 * hk, dt)) mist.add(R.range(-10, 10), -H + R.range(-6, 2), R.range(-34, 34), -R.range(14, 34), 3, R.range(8, 13), R.range(0.6, 1), R.chance(0.6) ? C[6] : WHITE, 0.2);
      if (emit(40 * hk, dt)) {
        const s = R.sign(), hh = R.range(8, H * 0.95);
        ps.spawn(P.FLAKE, s * (3 + 6 * Math.pow(hh / H, 1.8)) * FAT, -hh, s * R.range(10, 45), R.range(-20, 10), R.range(0.5, 0.9), R.chance(0.5) ? WHITE : C[6], R.range(0.6, 1.3));
      }
      if (emit(4 * hk, dt)) rings.add(R.range(-2, 2), R.range(-2, 2), 6, R.range(24, 36), 0.7, { n: 1, k: 0.8 });
    }
    if (once("collapse", FALL + 0.1)) {
      // the head falls apart: a heavy rain of drops all at once
      for (let i = 0; i < 40; i++) {
        const a = R.range(0, TAU), v = R.range(15, 80);
        drops.add({ x: R.range(-9, 9), z: R.range(-4, 4), h: top(t) + R.range(-8, 4), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: R.range(-40, 60), s: R.chance(0.12) ? 3 : R.chance(0.35) ? 2 : 1, delay: R.range(0, 0.2) });
      }
      for (let i = 0; i < 6; i++) mist.add(R.range(-8, 8), -top(t) + R.range(-6, 6), R.range(-34, 34), -R.range(10, 26), 4, R.range(9, 13), R.range(0.5, 0.8), C[6], 0.18);
    }
    for (let i = plinks.length - 1; i >= 0; i--) if ((plinks[i].age += dt) > 0.14) plinks.splice(i, 1);
    drops.update(dt);
    rings.update(dt);
    mist.update(dt);
    ps.update(dt);
    lights.update(dt);
  };

  for (let i = 0, n = Math.round(LAG / STEP); i < n; i++) update(STEP);

  return {
    update,
    drawBack(p) {
      rings.draw(p, C, -1);
      const u = t / 0.4;
      if (u < 1) ring(p, 0, 0.5, 8 + 44 * ease.outCubic(u), SY, 1.4 * (1 - u), C, { n: 3, gap: 1.6 + 2 * u, half: -1, hot: u < 0.3, seed: 9 });
      foamHead(p, top(t), head(t), true);
      drops.draw(p, C, "back");
    },
    draw(p) {
      const H = top(t), hk = head(t), thin = smooth(0, 0.1, t) * (1 - 0.55 * smooth(FALL, GONE, t));
      rings.draw(p, C, 1);
      const u = t / 0.4;
      if (u < 1) ring(p, 0, 0.5, 8 + 44 * ease.outCubic(u), SY, 1.4 * (1 - u), C, { n: 3, gap: 1.6 + 2 * u, half: 1, hot: u < 0.3, seed: 9 });
      // foam rides the water round the foot of the column
      const fk = smooth(0.14, 0.42, t) * (1 - smooth(GONE - 0.2, 1.5, t)) * 0.74;
      if (fk > 0) lace(p, 0, 0, 16 + 18 * fk, (16 + 18 * fk) * SY + 0.5, fk, C, t, S);
      column(p, H, thin);
      // the foot: billows boil out round it
      if (hk > 0 || (H > 1 && t < GONE))
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU + t * 2.1, r = 8 + 3 * Math.sin(t * 5 + i * 1.7), x = Math.cos(a) * r * 1.3, y = Math.sin(a) * r * SY - 2;
          billow(p, x, y, (2.2 + 1.8 * rand(i, S + 4)) * Math.max(hk, thin * 0.6), FOAM);
        }
      foamHead(p, H, hk, false);
      for (const q of plinks) {
        const k = q.age / 0.14;
        if (k < 0.5) p.px(q.x, q.y, WHITE);
        if (q.s > 1) p.line(q.x, q.y - 1, q.x, q.y - 1 - 4 * (1 - k), k < 0.4 ? WHITE : C[6]);
        p.glow(q.x, q.y, 4, C[5], 0.3 * (1 - k));
      }
      drops.draw(p, C, "front");
      mist.draw(p, C[5]);
      ps.draw(p);
      lights.draw(p);
      p.glow(0, -2, 40, C[4], 0.2 * (1 - smooth(0, 1.2, t)));
    },
  };
}
