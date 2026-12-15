// Blood splash: where the blood laser goes through something, or stops at a wall. Spray goes right (flip for back).
import { Rng, fit, sparkle, clamp, seg, ease, TAU, WHITE } from "../vendor/src/core/index.js";

export const meta = {
  name: "Blood splash",
  desc: "Where a jet of blood punches through: a white-pink splat, a crown thrown open, beads raked out the far side while the jet feeds it, a red mist that thins.",
  tags: ["shadow", "blood", "impact", "splash", "directional", "one-shot"],
  size: [96, 72],
  origin: [30, 36],
  duration: 0.5,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#14040a", "#3a0a14", "#6a101c", "#a01824", "#d42a30", "#ff5a50", "#ff9a8a", "#ffe6de"], seed: 5, look: "lv10" },
};

// look "lv1".."lv10": as thick as the jet that made it (blood-laser's look)
const levelOf = (o) => clamp(Math.round(Number(String(o.look ?? "").replace(/\D/g, "")) || 10), 1, 10);

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), sz = 0.5 + 0.05 * levelOf(o);
  const drops = [], mist = [];
  for (let i = 0, n = Math.round(22 * sz); i < n; i++) {
    const a = R.range(-0.9, 0.9) * (R.chance(0.75) ? 0.6 : 1), sp = R.range(90, 300) * sz;
    drops.push({ x: R.range(-1, 2), y: R.range(-1.5, 1.5), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: R.range(0.12, 0.34), r: R.chance(0.3 * sz) ? R.range(1.2, 2.1) : R.range(0.5, 1), age: 0 });
  }
  // a few thrown back the way the jet came
  for (let i = 0; i < 5; i++) {
    const a = Math.PI + R.range(-0.8, 0.8), sp = R.range(50, 130);
    drops.push({ x: 0, y: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: R.range(0.1, 0.22), r: R.range(0.5, 1), age: 0 });
  }
  for (let i = 0; i < 4; i++) mist.push({ x: R.range(2, 12) * sz, y: R.range(-4, 4) * sz, vx: R.range(20, 60) * sz, vy: R.range(-10, 10), r: R.range(3, 5) * sz });
  // as long as the jet feeds it (blood-laser's CUT), the splat churns and keeps spraying
  const FEED = 0.2;
  let t = 0;
  const bead = (p, d, k) => {
    const sp = Math.hypot(d.vx, d.vy) || 1, s = Math.min(6, sp * 0.022), lx = (d.vx / sp) * s, ly = (d.vy / sp) * s;
    if (d.r > 1.1) p.beam(d.x - lx, d.y - ly, d.x, d.y, d.r * 2 + 0.5, (u, v) => (v > 0.72 ? C[2] : u > 0.6 && v < 0.45 ? (k < 0.35 ? C[7] : C[6]) : C[4]));
    else p.line(d.x - lx, d.y - ly, d.x, d.y, (u) => (u > 0.7 && k < 0.5 ? C[6] : u > 0.35 ? C[4] : C[3]), (u) => (0.35 + 0.65 * u) * Math.min(1, (1 - k) * 2.5));
  };
  return {
    update(dt) {
      t += dt;
      if (t < FEED) for (let i = 0; i < 2; i++) {
        if (i && !R.chance(sz)) continue;
        const a = R.range(-1, 1) * (R.chance(0.7) ? 0.55 : 1), sp = R.range(110, 280) * sz;
        drops.push({ x: R.range(0, 3), y: R.range(-2, 2), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: R.range(0.08, 0.22), r: R.chance(0.25) ? R.range(1.1, 1.8) : R.range(0.5, 1), age: 0 });
      }
      for (const d of drops) {
        d.age += dt;
        d.vx -= d.vx * 6 * dt; d.vy -= d.vy * 6 * dt;
        d.x += d.vx * dt; d.y += d.vy * dt;
      }
      for (const m of mist) { m.x += m.vx * dt; m.y += m.vy * dt; m.vx -= m.vx * 3 * dt; }
    },
    draw(p) {
      // the mist hangs where it burst, swelling and thinning
      const mk = seg(t, 0.02, 0.42);
      if (mk < 1) for (const m of mist) p.disc(m.x, m.y, m.r * (1 + 1.2 * mk), C[3], 0.32 * (1 - mk) * (1 - mk));
      // the crown: thrown open in the jet's path
      const ck = seg(t, 0, 0.14);
      if (ck < 1) {
        const r = (3 + 10 * ease.outCubic(ck)) * sz;
        p.arc(0, 0, r, Math.max(1, 3 * (1 - ck)), -1.1, 1.1, (u, v) => (ck < 0.3 ? C[7] : v > 0.5 ? C[5] : C[4]), 1.15 - ck);
      }
      for (const d of drops) {
        const k = d.age / d.life;
        if (k < 1) bead(p, d, k);
      }
      // the splat itself, where the jet is torn open: a churning knot over the jet's cut end
      if (t < FEED + 0.06) {
        const k = Math.max(0, (t - FEED) / 0.06), r = (4.5 + Math.sin(t * 90) * 0.8) * sz * (1 - k * 0.7);
        p.shade(-r - 2, -r - 2, r + 2, r + 2, (x, y) => {
          const a = Math.atan2(y, x), d = Math.hypot(x * 1.25, y) / (r * (1 + 0.22 * Math.sin(a * 5 + t * 70)));
          if (d > 1) return;
          return d > 0.8 ? C[2] : d < 0.35 && x < 1 ? C[7] : y < -d * 2 ? C[6] : C[4];
        });
      }
      if (t < 0.07) {
        p.circle(1, 0, 4.5 * sz * (1 - t / 0.1), WHITE);
        p.circle(1, 0, 6 * sz * (1 - t / 0.1), C[6], 0.6);
        sparkle(p, 1, 0, 9 * sz * (1 - t / 0.07), WHITE, C[6], 0.8);
      }
      p.glow(2, 0, 18 * sz, C[4], 0.55 * (1 - clamp((t - FEED) / 0.14)));
      p.glow(1, 0, 6, C[7], 0.6 * (1 - clamp(t / 0.12)));
    },
  };
}
