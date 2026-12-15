// Void orb (pixelfx 0.3.0, src/fx/shadow/void-orb.js, MIT) as a bullet: its black orb with a pale rim crawling round it, its
// vortex of dark dust and bright filaments winding in, its ring of bent light, swept back into a tail. Upstream's orb hangs
// over a floor on a 3.2 s loop; this one stays at the origin flying right, on a 1.2 s loop the game plays at twice the rate.
// The tail is local: a comet's body of violet dust with two bright strands twisting round it. Motes are shed along it and
// streaks are dragged in from ahead.
// It plays in two parts like Fireball and Ball lightning: `in` is local, on the loop's own clock so it joins the loop frame
// for frame: streaks race in to a point, a black star cuts across a flash, and the orb swells out of it as its tail draws out.
import { cycle, fit, clamp, smooth, ease, fbm, rng, TAU, WHITE } from "../vendor/src/core/index.js";
import { VOID, halo, unlight, blackStar } from "../vendor/src/fx/shadow/_lib.js";
import { behind } from "./fireball.js";

export const meta = {
  name: "Void bolt",
  desc: "A black orb flying right, a dark vortex winding into it and swept back into a twisting tail. It stays on the spot: the game moves it.",
  size: [176, 88],
  origin: [136, 44],
  duration: 1.2,
  loop: true,
  fps: 30,
  options: { palette: VOID, seed: 5 },
};

// the orb's radius, the vortex's reach ahead of it and how far it's swept back behind, where matter stops, the ring of bent
// light, the tail's length; the arms' count and winding, as upstream
const D = meta.duration, SPAWN = 0.4, A = TAU / D, R = 12, VR = 30, BACK = 0.58, GAP = R + 3.5, E = R + 2.5, TAIL = 104, ARMS = 3, K = 7;
export const PARTS = { in: { seconds: SPAWN }, hold: { loop: D } };

// tables round the orb, built once, on coordinates squeezed behind it so the vortex trails away
let TAB = null;
function tables() {
  if (TAB) return TAB;
  const w = Math.ceil(VR / BACK) + VR, h = VR * 2, N = w * h, r = new Float32Array(N), th = new Float32Array(N), ln = new Float32Array(N), nz = new Float32Array(N);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = i - (w - VR) + 0.5, y = j - VR + 0.5, X = x < 0 ? x * BACK : x, k = j * w + i, a = Math.atan2(y, X), d = Math.hypot(X, y), l = Math.log(Math.max(1, d));
      r[k] = d;
      th[k] = a;
      ln[k] = l;
      nz[k] = fbm(Math.cos(a) * 2.5 + l * 2.4, Math.sin(a) * 2.5 + l * 2.4, 17, 3);
    }
  return (TAB = { w, h, r, th, ln, nz });
}

// upstream's vortex: three arms of dark dust, a dithered veil threaded with thin bright filaments, a lit leading edge, all
// heating to pale violet near the rim
function vortex(p, C, t) {
  const T = tables(), { w, h } = T;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = j * w + i, r = T.r[k];
      if (r < GAP || r > VR) continue;
      const env = smooth(VR, VR * 0.42, r) * smooth(GAP, GAP + 3, r);
      const ph = ARMS * T.th[k] + K * T.ln[k] + 2 * A * t + T.nz[k] * 2.6, cs = Math.cos(ph), a = (0.5 + 0.5 * cs) * env;
      if (a < 0.16) continue;
      const x = i - (w - VR) + 0.5, y = j - VR + 0.5, hot = 1 - smooth(GAP, GAP + 10, r);
      const fil = Math.cos(12 * T.th[k] + 28 * T.ln[k] + 5 * A * t + T.nz[k] * 1.6);
      const dash = Math.cos(9 * T.ln[k] * 2.2 + 2.2 * T.th[k] + 4 * A * t);
      if (fil > 0.86 && a > 0.3 && dash > -0.55) {
        const c = hot > 0.6 ? C[7] : (hot > 0.25 || fil > 0.97) && dash > 0 ? C[6] : C[5];
        p.px(x, y, c);
        p.light(x, y, c, 0.1 + 0.2 * hot);
        continue;
      }
      if (a > 0.36 && a < 0.46 && Math.sin(ph) > 0) {
        p.px(x, y, hot > 0.4 ? C[6] : C[4]);
        continue;
      }
      p.blend(x, y, a > 0.6 ? C[3] : C[2], Math.min(0.75, (a - 0.16) * 1.4));
    }
}

// the tail: a comet's body of violet dust, narrowing and thinning away behind, and two bright strands twisting round it,
// seen only on the side turned to us. They run back about as fast as the bullet leaves them, so they seem to hang in the
// air behind it. All of it turns a whole number of times a loop.
function tail(p, C, t) {
  const ph = A * t;
  p.each(-TAIL, -R - 2, 2, R + 2, (x, y, sx, sy) => {
    const u = -x / TAIL;
    if (u <= 0 || u >= 1) return;
    const w = (R - 1) * Math.pow(1 - u, 0.9) * (1 + 0.1 * Math.sin(u * 10 + 3 * ph)) + 0.5, ay = Math.abs(y);
    if (ay > w + 0.6) return;
    for (let i = 0; i < 2; i++) {
      const q = 0.1 * x + 5 * ph + i * Math.PI;
      if (Math.cos(q) <= 0 || Math.abs(y - w * 0.85 * Math.sin(q)) > 0.6 + 0.4 * (1 - u)) continue;
      // strands break up as they go
      if (u > 0.35 && Math.cos(0.3 * x + 7 * ph + i * 2) < 0.9 * (u - 0.35) - 0.1) continue;
      const c = u < 0.25 ? C[7] : u < 0.55 ? C[6] : C[5];
      p.put(sx, sy, c, 1);
      p.add(sx, sy, c, 0.14);
      return;
    }
    const e = ay / w, dust = (1 - e * e * e) * Math.pow(1 - u, 0.9) * (0.72 + 0.28 * Math.cos(0.15 * x + 4 * ph + y * 0.3));
    if (dust < 0.1) return;
    p.blendPx(sx, sy, dust > 0.62 ? C[4] : dust > 0.34 ? C[3] : C[2], Math.min(0.88, 0.25 + dust));
  });
}

// the orb, as upstream: void black, a dull glint and a crescent inside, and a pale rim crawling round
function orb(p, C, t, r) {
  if (r < 0.5) return;
  p.shade(-r - 1, -r - 1, r + 1, r + 1, (x, y) => {
    const d = Math.sqrt(x * x + y * y);
    if (d > r + 0.5) return;
    const a = Math.atan2(y, x);
    if (d > r - 0.6) {
      const f = 0.5 * Math.cos(3 * a - 2 * A * t) + 0.3 * Math.cos(7 * a + 3 * A * t + 1) + 0.25 * Math.cos(13 * a - 5 * A * t + 2);
      return f > 0.5 ? WHITE : f > 0.05 ? C[6] : f > -0.4 ? C[5] : C[4];
    }
    if (r - d < 1.4 && Math.cos(a - 0.8) > 0.6) return C[2];
    if ((x + r * 0.42) ** 2 + (y + r * 0.45) ** 2 < 1.6) return C[3];
    return C[0];
  });
}

function bolt(p, t, o, r = R) {
  const C = fit(o.palette, 8), S = o.seed;
  p.glow(-8, 0, 46, C[4], 0.24);
  vortex(p, C, t);
  tail(p, C, t);
  // upstream's ring of bent light, faint round the rim
  for (let a = 0, st = 0.7 / E; a < TAU; a += st) {
    const f = 0.5 + 0.5 * Math.cos(5 * a - 2 * A * t);
    p.px((Math.cos(a) * E * r) / R, (Math.sin(a) * E * r) / R, f > 0.85 ? C[5] : f > 0.45 ? C[4] : C[3]);
  }
  // motes shed along the tail, left behind as it flies on: pale ones and black ones
  cycle(t, D, 30, S + 5, (g) => g.range(0.18, 0.4), (age, life, q) => {
    const k = 1 - age / life, x = -q.range(8, 30) - q.range(120, 220) * age, y = q.range(-9, 9) * (0.6 + k * 0.4), dark = q.chance(0.35);
    p.dot(x, y, dark ? C[0] : k > 0.6 ? C[7] : k > 0.3 ? C[6] : C[4], Math.min(1, k * 2.2));
    if (!dark) p.glow(x, y, 3, C[5], 0.28 * k);
  });
  // streaks dragged in from ahead, white at the head
  cycle(t, D, 10, S + 1, 0.24, (age, L, q) => {
    const th = q.range(-1.5, 1.5), r0 = q.range(30, 46), u = age / L, k = (Math.exp(3 * u) - 1) / (Math.exp(3) - 1), rr = r0 - (r0 - R - 1) * k, len = 2 + 8 * k, ca = Math.cos(th), sa = Math.sin(th);
    for (let d = 0; d <= len; d += 0.5) p.dot(ca * (rr + d), sa * (rr + d), d < 1 ? WHITE : d < len * 0.5 ? C[6] : C[4], d < len * 0.5 ? 1 : 1.2 - d / len);
  });
  orb(p, C, t, r);
  if (r > 1) {
    halo(p, 0, 0, r - 0.5, r + 5, C[6], 0.6);
    halo(p, 0, 0, r - 0.5, r + 22, C[4], 0.32);
    unlight(p, -r, -r, r, r, (x, y) => x * x + y * y < (r - 0.6) ** 2);
  }
}

export function create(o) {
  if (o.part !== "in") return { update() {}, draw: (p, t) => bolt(p, t, o) };
  const C = fit(o.palette, 8);
  return {
    update() {},
    draw(p, t) {
      const u = t / SPAWN, grow = ease.outBack(clamp((u - 0.26) / 0.74), 1.6);
      if (u > 0.2) behind(p, 8 + 150 * Math.pow(u, 1.4), () => bolt(p, D - SPAWN + t, o, R * grow));
      // streaks race in to a point and a ring falls in after them
      const q = clamp(u / 0.4);
      if (q < 1) {
        for (let i = 0; i < 10; i++) {
          const g = rng(o.seed, 9, i), a = g.range(0, TAU), far = g.range(22, 40), s = g.range(0, 0.4), w = clamp((q - s) / 0.6);
          if (w <= 0 || w >= 1) continue;
          const d0 = far * (1 - ease.inQuad(w)), d1 = far * (1 - ease.inQuad(Math.max(0, w - 0.25)));
          p.line(Math.cos(a) * d1, Math.sin(a) * d1, Math.cos(a) * d0, Math.sin(a) * d0, (e) => (e > 0.6 ? WHITE : C[6]), 0.9);
        }
        p.ring(0, 0, 26 * (1 - ease.inQuad(q)) + 2, 1, q > 0.5 ? C[7] : C[5], 0.4 + 0.6 * q);
        p.glow(0, 0, 10 + 16 * q, C[5], 0.25 + 0.4 * q);
      }
      // a small flash with a black star cut across it, as the blast it will end in
      const f = (u - 0.3) / 0.42;
      if (f >= 0 && f < 1) {
        const r = f < 0.5 ? 9 * (1 - 0.3 * f) : 0, star = blackStar(0, 17 * (1 - ease.inQuad(f)), 0.32 + f * 1.3, 0.5, 0.4);
        if (r) {
          p.circle(0, 0, r + 1, C[5]);
          p.circle(0, 0, r, f < 0.25 ? WHITE : C[6]);
        }
        star.draw(p, C[0], r ? C[5] : 0, (x, y) => x * x + y * y < r * r);
        star.unlight(p);
      }
    },
  };
}
