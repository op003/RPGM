// Devourer hole: local work, a hostile cousin of Black hole (src/black-hole.js) for a demon's cannon shot. Where the player's
// hole is a ball with a tilted disc, this is a black sun seen face on: a violet corona, a whirlpool of dark arms winding the
// other way, and debris and rings dragged in from as far as its pull reaches. Its shape sets it apart, not its colour. Its vortex is Void orb's (pixelfx 0.3.0,
// src/fx/shadow/void-orb.js, MIT): arms of dark dust threaded with thin bright filaments.
// It plays in two parts: `in` tears a hole, swells the sun and winds the whirlpool out, on the loop's clock so it joins the
// loop frame for frame, and `hold` is the loop. The game ends it with a blast, so it has no ending of its own.
import { cycle, fit, clamp, smooth, ease, fbm, rng, hex, TAU, WHITE } from "../vendor/src/core/index.js";
import { VOID, halo, ringFast, unlight } from "../vendor/src/fx/shadow/_lib.js";

const ROCK = ["#2a2020", "#4a3a36", "#6e5a52"].map(hex);

export const meta = {
  name: "Devourer hole",
  desc: "A black sun with a violet corona, a whirlpool of dark arms winding into it, debris and rings dragged in.",
  size: [240, 240],
  origin: [120, 120],
  duration: 1.2,
  loop: true,
  fps: 30,
  options: { palette: VOID, seed: 7 },
};

const D = meta.duration, SPAWN = 0.8, TEAR = 0.16, A = TAU / D, R = 20, VR = 72, REACH = 114, GAP = R + 2, ARMS = 3, K = 8;
export const PARTS = { in: { seconds: SPAWN }, hold: { loop: D } };

// how the frame is drawn: r the sun's radius, reach how far out the whirlpool has wound, turn a twist on it, k how much of
// the corona, the debris and the rings shows
const REST = { r: R, reach: Infinity, turn: 0, k: 1 };

let TAB = null;
function tables() {
  if (TAB) return TAB;
  const n = VR * 2, N = n * n, r = new Float32Array(N), th = new Float32Array(N), ln = new Float32Array(N), nz = new Float32Array(N);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = i - VR + 0.5, y = j - VR + 0.5, k = j * n + i, a = Math.atan2(y, x), d = Math.hypot(x, y), l = Math.log(Math.max(1, d));
      r[k] = d;
      th[k] = a;
      ln[k] = l;
      nz[k] = fbm(Math.cos(a) * 2.5 + l * 2.4, Math.sin(a) * 2.5 + l * 2.4, 23, 3);
    }
  return (TAB = { n, r, th, ln, nz });
}

// the whirlpool: arms of dark dust winding in, a thin veil between them, bright filaments streaming in along them, a lit
// leading edge, heating to pale violet near the corona
function vortex(p, C, t, v) {
  const T = tables(), n = T.n;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i, r = T.r[k];
      if (r < GAP || r > VR || r > v.reach) continue;
      const env = smooth(VR, VR * 0.5, r) * smooth(GAP, GAP + 3, r);
      // a thin dark veil all the way round, so it reads as one whirlpool and not as separate blades
      const ph = ARMS * (T.th[k] + v.turn) + K * T.ln[k] + 2 * A * t + T.nz[k] * 2.6, cs = Math.cos(ph), a = (0.3 + 0.35 * (1 + cs)) * env;
      if (a < 0.1) continue;
      const x = i - VR + 0.5, y = j - VR + 0.5, hot = 1 - smooth(GAP, GAP + 18, r);
      const fil = Math.cos(14 * (T.th[k] + v.turn) + 26 * T.ln[k] + 5 * A * t + T.nz[k] * 1.6);
      const dash = Math.cos(20 * T.ln[k] + 2 * T.th[k] + 4 * A * t);
      if (fil > 0.84 && a > 0.26 && dash > -0.5) {
        const c = hot > 0.55 ? C[7] : (hot > 0.2 || fil > 0.97) && dash > 0 ? C[6] : C[5];
        p.px(x, y, c);
        p.light(x, y, c, 0.08 + 0.2 * hot);
        continue;
      }
      if (cs > 0.1 && cs < 0.3 && Math.sin(ph) > 0 && a > 0.3) {
        p.px(x, y, hot > 0.4 ? C[6] : C[4]);
        continue;
      }
      // the thin outer veil is near black: a translucent colour would turn to mud on a green floor
      p.blend(x, y, a > 0.66 ? C[2] : a > 0.46 ? C[3] : C[1], Math.min(0.9, 0.1 + a));
    }
}

// the sun: void black, a dull crescent, a white-hot rim and a corona of pointed flames all round, licking away from
// it and crawling round it a whole number of times a loop
function sun(p, C, t, v) {
  const r = v.r, heat = v.k, E = r + 26 * heat + 2;
  if (r < 0.5) return;
  p.shade(-E, -E, E, E, (x, y, out) => {
    const d = Math.sqrt(x * x + y * y);
    if (d > E) return;
    if (d < r - 0.5) {
      const e = r - d, ang = Math.atan2(y, x);
      if (e < 1.6 && Math.cos(ang + 2.2) > 0.5) return C[3];
      return C[0];
    }
    const e = d - (r - 0.5);
    if (e < 1) {
      out.c = Math.sin(Math.atan2(y, x) * 7 - 3 * A * t) > -0.6 ? WHITE : C[7];
      out.k = 0.4;
      return;
    }
    const ang = Math.atan2(y, x), a1 = 11 * ang + 3 * A * t, a2 = 17 * ang - 4 * A * t;
    const T1 = Math.pow(0.5 + 0.5 * Math.cos(a1), 3) * (0.6 + 0.4 * Math.cos(5 * ang - 2 * A * t));
    const T2 = Math.pow(0.5 + 0.5 * Math.cos(a2), 4) * (0.55 + 0.45 * Math.cos(3 * ang + 3 * A * t));
    const h = heat * (2.4 + 15 * Math.max(0, T1) + 8 * Math.max(0, T2));
    if (e > h + 1) return;
    const u = (e - 1) / h;
    out.c = u < 0.2 ? C[7] : u < 0.45 ? C[6] : u < 0.72 ? C[5] : C[4];
    out.a = u < 0.8 ? 1 : (1 - u) * 5;
    if (u < 0.6 && ((Math.floor(x) + Math.floor(y)) & 1) === 0) out.k = 0.22 * (1 - u);
  });
}

// what the pull reaches: chips of rock and motes of light dragged round and down, stretching as they fall, and thin rings closing in
function drawn(p, C, t, v, S) {
  if (v.k <= 0) return;
  cycle(t, D, 44, S + 3, (g) => g.range(0.75, 1.15), (age, L, q) => {
    const ph0 = q.range(0, TAU), r0 = q.range(58, REACH), ember = q.chance(0.4), size = q.range(0.8, 1.9);
    const at = (aa) => {
      const u = clamp(aa / L), rr = r0 - (r0 - R - 1) * Math.pow(u, 1.9), ph = ph0 - 2.4 * Math.pow(u, 1.5);
      return { x: Math.cos(ph) * rr, y: Math.sin(ph) * rr, rr };
    };
    const a = at(age), fade = Math.min(1, age * 6) * v.k;
    if (a.rr < R + 8) {
      const b = at(age - 0.05);
      p.line(b.x, b.y, a.x, a.y, (e) => (e > 0.6 ? C[7] : C[5]), fade);
    } else if (ember) {
      p.dot(a.x, a.y, C[6], fade);
      p.glow(a.x, a.y, 3, C[5], 0.3 * fade);
    } else {
      p.circle(a.x, a.y, size, ROCK[1], fade);
      p.dot(a.x - 0.5, a.y - 0.5, ROCK[2], fade);
    }
  });
  for (let i = 0; i < 2; i++) {
    const u = ((t / D + i / 2) % 1), rr = REACH - (REACH - VR * 0.6) * ease.inQuad(u);
    ringFast(p, 0, 0, rr, 1, u > 0.6 ? C[5] : C[4], 0.55 * Math.sin(Math.PI * u) * v.k);
  }
}

function frame(p, t, v, S) {
  const C = fit(meta.options.palette, 8);
  p.glow(0, 0, 92, C[4], 0.16);
  vortex(p, C, t, v);
  drawn(p, C, t, v, S);
  halo(p, 0, 0, v.r, v.r + 16, C[5], 0.5);
  sun(p, C, t, v);
  if (v.r > 1) unlight(p, -v.r, -v.r, v.r, v.r, (x, y) => x * x + y * y < (v.r - 0.6) ** 2);
}

// the tear: streaks racing to a point, a flash, a thin ring thrown off as the sun bursts out of it
function tear(p, C, t, S) {
  const q = t / TEAR;
  if (q < 1.15) {
    for (let i = 0; i < 18; i++) {
      const g = rng(S, 7, i), a = g.range(0, TAU), far = g.range(30, 72), s = g.range(0, 0.45), u = clamp((q - s) / 0.55);
      if (u <= 0 || u >= 1) continue;
      const d0 = far * (1 - ease.inQuad(u)), d1 = far * (1 - ease.inQuad(Math.max(0, u - 0.24)));
      p.line(Math.cos(a) * d1, Math.sin(a) * d1, Math.cos(a) * d0, Math.sin(a) * d0, (w) => (w > 0.6 ? C[7] : C[5]), 0.95);
    }
    p.glow(0, 0, 8 + 22 * q, C[5], 0.5 * Math.min(1, q));
    p.circle(0, 0, 0.6 + 1.4 * Math.min(1, q), q < 0.8 ? C[0] : WHITE);
  }
  const u = (t - TEAR) / 0.36;
  if (u >= 0 && u < 1) {
    const k = 1 - u;
    ringFast(p, 0, 0, 10 + 58 * ease.outQuad(u), Math.max(1, 2.4 * k), u < 0.3 ? C[7] : C[6], k);
    p.glow(0, 0, 40 * k + 8, C[5], 0.5 * k * k);
  }
}

export function create(o) {
  const S = o.seed ?? meta.options.seed;
  if (o.part !== "in") return { update() {}, draw: (p, t) => frame(p, t, REST, S) };
  const C = fit(meta.options.palette, 8);
  return {
    update() {},
    draw(p, t) {
      const b = clamp((t - TEAR) / 0.42), c = clamp((t - TEAR - 0.02) / (SPAWN - TEAR - 0.02));
      if (t >= TEAR) frame(p, D - SPAWN + t, { r: R * ease.outBack(b, 1.5), reach: GAP + (VR * 1.05 - GAP) * ease.outCubic(c), turn: 4 * (1 - c) ** 2, k: smooth(0, 1, c) }, S);
      tear(p, C, t, S);
    },
  };
}
