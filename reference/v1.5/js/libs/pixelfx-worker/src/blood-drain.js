// Blood drain: the drawn bow drinks from its archer. After shadow/soul-drain (a funnel of streaks into a vessel that
// flares as each one lands) and shadow/life-steal (orbs torn loose that hang, then whip home as comet streaks).
import { Rng, fit, sparkle, clamp, smooth, seg, lerp, ease, TAU, WHITE } from "../vendor/src/core/index.js";
import { ringFast } from "../vendor/src/fx/shadow/_lib.js";

export const meta = {
  name: "Blood drain",
  desc: "The drawn bow drinks from its archer: beads of blood torn off the body hang, then whip into the blood held before the bow as comet streaks, a flare as each lands.",
  tags: ["shadow", "blood", "drain", "life-steal", "charge", "directional", "one-shot"],
  size: [112, 96],
  origin: [50, 48],
  duration: 0.8,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#14040a", "#3a0a14", "#6a101c", "#a01824", "#d42a30", "#ff5a50", "#ff9a8a", "#ffe6de"], seed: 4 },
};

// where the blood is gathered (the game's blood-orb, in front of the bow); how many wounds open; when the pull starts
const FX = 32, FY = 0, WOUNDS = 4, PULL = 0.15;

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed);
  const wounds = [], orbs = [], flashes = [], sparks = [];
  for (let i = 0; i < WOUNDS; i++) {
    // round the body, kept off the bow's side
    const a = Math.PI + (i - (WOUNDS - 1) / 2) * 0.95 + R.range(-0.25, 0.25), d = R.range(4, 9);
    const w = { x: Math.cos(a) * d - 2, y: Math.sin(a) * d * 1.2, t0: i ? R.range(0, 0.06) : 0, a };
    wounds.push(w);
    for (let j = 0, n = R.int(2, 3); j < n; j++) {
      const b = a + R.range(-0.7, 0.7), sp = R.range(80, 150);
      orbs.push({ x: w.x, y: w.y, vx: Math.cos(b) * sp, vy: Math.sin(b) * sp, t0: w.t0, home: 0, go: R.range(0.15, 0.21), size: R.range(1.2, 2), trail: [], done: false, at: 0, hx: 0, hy: 0 });
    }
  }
  // they let go one after another, in no particular order round the body
  orbs.map((b) => [b, R.next()]).sort((a, b) => a[1] - b[1]).forEach(([b], k) => (b.home = PULL + k * 0.02 + R.range(0, 0.015)));
  let t = 0, flare = 0;
  const land = (b) => {
    b.done = true; b.at = t;
    flare = Math.min(1, flare + 0.32);
    flashes.push({ t0: t });
    for (let i = 0; i < 3; i++) {
      const a = R.range(0, TAU), sp = R.range(40, 90);
      sparks.push({ x: FX, y: FY, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: R.range(0.1, 0.2), max: 0.2 });
    }
  };

  return {
    update(dt) {
      t += dt;
      flare = Math.max(0, flare - dt * 4.5);
      for (const b of orbs) {
        if (b.done || t < b.t0) continue;
        if (t < b.home) {
          // torn loose: flung off the body, held back by drag until it hangs
          b.vx -= b.vx * 7 * dt; b.vy -= b.vy * 7 * dt;
          b.x += b.vx * dt; b.y += b.vy * dt;
          b.hx = b.x; b.hy = b.y;
        } else {
          // the pull: along a curve that swings round the same way for every bead, faster and faster into the bow
          const u = ease.inCubic(clamp((t - b.home) / b.go)), dx = FX - b.hx, dy = FY - b.hy;
          const cx = b.hx + dx * 0.5 - dy * 0.55, cy = b.hy + dy * 0.5 + dx * 0.55, v = 1 - u;
          const nx = v * v * b.hx + 2 * v * u * cx + u * u * FX, ny = v * v * b.hy + 2 * v * u * cy + u * u * FY;
          b.vx = (nx - b.x) / dt; b.vy = (ny - b.y) / dt; b.x = nx; b.y = ny;
          if (u >= 1) { land(b); continue; }
        }
        b.trail.push([b.x, b.y]);
        if (b.trail.length > 22) b.trail.shift();
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life -= dt;
        if (s.life <= 0) { sparks.splice(i, 1); continue; }
        s.vx -= s.vx * 6 * dt; s.vy -= s.vy * 6 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      }
    },
    draw(p) {
      // the wounds: a red glint and a splash ring where the blood is torn out
      for (const w of wounds) {
        const age = t - w.t0;
        if (age < 0 || age > 0.3) continue;
        const k = age / 0.3;
        if (k < 0.6) for (let j = -1; j <= 1; j++) {
          const a = w.a + j * 0.6, r0 = 1 + 5 * ease.outCubic(k / 0.6), r1 = r0 * 0.45;
          p.line(w.x + Math.cos(a) * r1, w.y + Math.sin(a) * r1, w.x + Math.cos(a) * r0, w.y + Math.sin(a) * r0, (u) => (u > 0.6 ? C[6] : C[4]));
        }
        p.px(w.x, w.y, k < 0.3 ? WHITE : C[6]);
        p.glow(w.x, w.y, 7, C[5], 0.5 * (1 - k));
      }
      // the orbs: a comet tail thinning to deep red, a lit head
      for (const b of orbs) {
        if (t < b.t0) continue;
        const tr = b.trail, n = tr.length;
        if (b.done) {
          // the tail still runs in after the head has landed
          const left = Math.max(0, n - Math.floor((t - b.at) * 120));
          for (let i = Math.max(1, n - left); i < n; i++) p.line(tr[i - 1][0], tr[i - 1][1], tr[i][0], tr[i][1], C[4], (i - (n - left)) / left);
          continue;
        }
        const pulled = t > b.home;
        for (let i = Math.max(1, n - (pulled ? 22 : 6)); i < n; i++) {
          const u = i / n;
          p.line(tr[i - 1][0], tr[i - 1][1], tr[i][0], tr[i][1], u > 0.85 ? C[6] : u > 0.55 ? C[4] : C[3], u);
        }
        const sp = Math.hypot(b.vx, b.vy), r = b.size * (pulled ? 1 - clamp(sp / 900) * 0.4 : 1);
        p.circle(b.x, b.y, r + 0.7, C[3]);
        p.circle(b.x, b.y, r, C[5]);
        p.px(b.x - 0.5, b.y - 0.5, pulled ? WHITE : C[7]);
        p.glow(b.x, b.y, 6, C[5], 0.4);
      }
      if (flare > 0.05) p.glow(FX, FY, 8 + 6 * flare, C[5], 0.35 * flare);
      for (const f of flashes) {
        const k = (t - f.t0) / 0.14;
        if (k >= 1) continue;
        ringFast(p, FX, FY, 3 + 6 * ease.outCubic(k), 1, k < 0.35 ? C[6] : k < 0.7 ? C[5] : C[3]);
        if (k < 0.3) sparkle(p, FX, FY, 5 * (1 - k / 0.3), C[7], C[5], 0.6);
      }
      for (const s of sparks) p.line(s.x - s.vx * 0.02, s.y - s.vy * 0.02, s.x, s.y, (u) => (u > 0.6 ? C[7] : C[4]), s.life / s.max);
    },
  };
}
