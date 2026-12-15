// Blood laser: the bow lets go of the blood it has drunk as one high-pressure jet. The choreography (a white hero
// frame, a beam that thins to a thread, light shed off its sides) follows holy/smite turned on its side.
import { Rng, fit, sparkle, clamp, smooth, seg, lerp, ease, TAU, WHITE, rand } from "../vendor/src/core/index.js";
import { ringFast } from "../vendor/src/fx/shadow/_lib.js";

export const meta = {
  name: "Blood laser",
  desc: "Drunk blood let go as one high-pressure jet: a white-hot flash, a twisting crimson column, spray torn off its sides, then it pinches off at the bow and breaks into beads.",
  tags: ["shadow", "blood", "laser", "beam", "jet", "directional", "one-shot"],
  size: [664, 72],
  origin: [24, 36],
  duration: 0.5,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#14040a", "#3a0a14", "#6a101c", "#a01824", "#d42a30", "#ff5a50", "#ff9a8a", "#ffe6de"], seed: 3, length: 620, look: "lv10" },
};

// the hero frame; when the jet stops feeding from the bow and its tail races off; how fast the tail runs
const HERO = 0.025, CUT = 0.2, TAIL = 3400;
// look "lv1".."lv10": how much blood the bow drank (blood-orb's size), so how thick the jet is; lv10 is the full jet
const levelOf = (o) => clamp(Math.round(Number(String(o.look ?? "").replace(/\D/g, "")) || 10), 1, 10);

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), L = o.length, k = levelOf(o) / 10, sz = 0.45 + 0.55 * k;
  // spray and beads: blood, so no gravity (the jet is turned to any angle), drag only
  const drops = [], beads = [];
  for (let x = 16; x < L - 6; x += R.range(8, 15)) beads.push({ x, y: R.range(-1.2, 1.2) * sz, r: R.range(1.1, 2.3) * sz, vx: R.range(120, 380), vy: R.range(-34, 34), life: R.range(0.1, 0.22) });
  const drop = (x, y, vx, vy, life, r) => drops.push({ x, y, vx, vy, life, max: life, r });
  let t = 0, fired = false;
  // the jet's half-width along it at time t: fat at the hero frame, settling to a hard column, pressure bulges running out
  const half = (x) => {
    const base = t < HERO ? 2.5 + 5.5 * k : lerp(1.6 + 4.6 * k, 1.2 + 3 * k, ease.outCubic(seg(t, HERO, CUT + 0.1)));
    const bulge = Math.pow(Math.max(0, Math.sin((x - t * 1500) / 30 * TAU / 2)), 4);
    const ripple = 1 + 0.22 * bulge + 0.07 * Math.sin(x / 2.9 + t * 37);
    const taper = smooth(-2, 14, x) * (1 - smooth(L - 50, L, x) * 0.75);
    return base * ripple * (0.5 + 0.5 * taper);
  };
  const tail = () => (t < CUT ? 0 : (t - CUT) * TAIL);

  function column(p) {
    const tx = tail(), x0 = Math.max(0, tx), fade = t < CUT ? 1 : 1 - seg(t, CUT, CUT + 0.16);
    if (x0 >= L || fade <= 0) return;
    const hero = t < HERO;
    p.shade(x0, -3 - 8 * k, L, 3 + 8 * k, (x, y, out) => {
      let w = half(x);
      // pinching: just behind the running tail the column necks into beads before it is gone
      if (t >= CUT) {
        const behind = clamp((x - tx) / 110), neck = 0.55 + 0.45 * Math.sin(x / 3.6 + rand(Math.floor(x / 24), 4) * 6);
        w *= lerp(neck * 0.85, 1, behind) * lerp(0.65, 1, fade);
      }
      const d = Math.abs(y) / w;
      if (d > 1) return;
      // the twist: a lit strand winding round the column, the far side in shadow
      const h = Math.sin(x / 8 - t * 55) * 0.42, v = (y / w - h * 0.6);
      const knot = x < 90 && t < CUT + 0.05 ? Math.pow(Math.max(0, Math.cos((x - t * 220) / 6)), 8) * (1 - x / 90) : 0;
      if (hero) return d < 0.42 ? WHITE : d < 0.66 ? C[7] : d < 0.86 ? C[6] : C[4];
      if (d > 0.84 && w > 2.2) return C[2];
      if (knot > 0.4 && d < 0.5) return C[7];
      if (Math.abs(v + 0.18) < 0.13 + knot * 0.3) return C[7];
      if (v < -0.05 && v > -0.55) return C[6];
      if (v < 0.35) return C[5];
      return C[4];
    });
    // light along it: wide and soft, tight and hot at the core
    const g = hero ? 1.2 : fade * (1 - 0.45 * seg(t, HERO, CUT));
    p.glowLine(x0 + 4, 0, L - 10, 0, 7 + 11 * k, C[4], 0.3 * g * sz);
    p.glowLine(x0 + 4, 0, L - 10, 0, 3 + 4 * k, C[6], 0.3 * g * sz);
  }

  function muzzle(p) {
    if (t > 0.3) return;
    const m = seg(t, 0, 0.1);
    if (m < 1) ringFast(p, 1, 0, (5 + 10 * ease.outCubic(m)) * sz, Math.max(1, 4 * (1 - m) * sz), m < 0.34 ? C[7] : m < 0.67 ? C[5] : C[3]);
    p.glow(2, 0, 24 * sz * (1 - t), C[5], 0.75 * (1 - seg(t, 0, 0.3)));
    if (t < HERO + 0.03) {
      sparkle(p, 3, 0, 16 * sz * (1 - t / (HERO + 0.03)), WHITE, C[6], 0.9);
      p.circle(3, 0, 7.5 * sz, WHITE);
      p.ring(3, 0, 10 * sz, 2, C[6], 0.7);
    }
  }

  function bead(p, x, y, r, vx, vy, k) {
    const sp = Math.hypot(vx, vy) || 1, lx = (vx / sp) * Math.min(5, sp * 0.02), ly = (vy / sp) * Math.min(5, sp * 0.02);
    p.beam(x - lx, y - ly, x, y, r * 2 + 0.6, (u, v) => (v > 0.7 ? C[2] : u > 0.6 && v < 0.45 ? (k < 0.35 ? C[7] : C[6]) : C[4]));
  }

  function scatter(p) {
    if (t < CUT) return;
    const tx = tail();
    for (const b of beads) {
      const age = t - CUT - Math.max(0, (b.x - 110) / TAIL);
      if (b.x > tx + 110 || age < 0) continue;
      const k = age / b.life;
      if (k >= 1) continue;
      const drag = (1 - Math.exp(-age * 5)) / 5;
      bead(p, b.x + b.vx * drag, b.y + b.vy * drag, b.r * (1 - k * 0.55), b.vx, b.vy, k);
      if (k < 0.3) p.glow(b.x, b.y, 4, C[5], 0.25);
    }
    // a red haze hangs where the jet ran, thinning out
    for (let x = 24; x < L - 20; x += 9 + rand(x, 1) * 9) {
      const m = (t - CUT - x / TAIL) / 0.16;
      if (m <= 0 || m >= 1) continue;
      p.disc(x + rand(x, 2) * 6 + m * 10, (rand(x, 3) - 0.5) * 4 * sz, (2 + 3 * m) * sz, C[3], 0.3 * (1 - m) * (1 - m));
    }
  }

  return {
    update(dt) {
      t += dt;
      if (!fired) {
        fired = true;
        // blood thrown back off the bow as it kicks
        for (let i = 0, n = Math.round(5 + 11 * k); i < n; i++) {
          const a = Math.PI + R.range(-1.3, 1.3), sp = R.range(70, 200) * sz;
          drop(4, R.range(-2, 2) * sz, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.15, 0.32), R.range(0.6, 1.4) * Math.max(0.7, sz));
        }
      }
      // spray torn off the column's sides while it feeds, raked forward by the stream
      if (t < CUT + 0.03) {
        for (let i = 0, n = 1 + Math.round(2 * k); i < n; i++) {
          const x = R.range(12, L - 24), s = R.sign();
          drop(x, s * R.range(0.6, 1.1) * (1.2 + 3 * k), R.range(160, 460), s * R.range(25, 110) * sz, R.range(0.1, 0.24), R.range(0.5, 1.2) * Math.max(0.7, sz));
        }
      }
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.life -= dt;
        if (d.life <= 0) { drops.splice(i, 1); continue; }
        d.vx -= d.vx * 7 * dt; d.vy -= d.vy * 5 * dt;
        d.x += d.vx * dt; d.y += d.vy * dt;
      }
    },
    draw(p) {
      column(p);
      scatter(p);
      for (const d of drops) {
        const k = d.life / d.max;
        if (d.r > 1 && k > 0.4) bead(p, d.x, d.y, d.r * 0.8, d.vx, d.vy, 1 - k);
        else p.line(d.x - d.vx * 0.016, d.y - d.vy * 0.016, d.x, d.y, (u) => (u > 0.7 && k > 0.5 ? C[6] : u > 0.35 ? C[4] : C[3]), (u) => (0.3 + 0.7 * u) * Math.min(1, k * 2.5));
      }
      muzzle(p);
    },
  };
}
