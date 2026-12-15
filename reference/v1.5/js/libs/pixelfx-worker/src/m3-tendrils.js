// 「不可名状的M³」远程攻击的后半段:玩家脚下冒出一滩影子,影子里伸出一圈触手往中间抽打玩家。
// Top-down adaptation of upstream Shadow tendrils (src/fx/shadow/shadow-tendrils.js, MIT, Copyright (c) 2026 Patch and
// Hugo Duprez): its tentacles' motion (lashing up past their length and settling, a wave writhing up them, hooked tips,
// whips, sliding back under) and its timing are kept; everything else is redone for the MZ map and for M3's look:
//   - the pool is an oval on the ground (depth squashed to SY) with a gently wandering edge; ripples and the ink drops
//     thrown off land on the ground (x, z) and are projected by SY;
//   - the tentacles stand in a ring round the pool's middle (the player's feet); each bends in the upright plane through
//     its root and the middle, projected onto the screen, so the far half of the ring is behind the player and the near
//     half in front; the shadow bulges where each is about to break out (the warning), then it lashes up;
//   - once up they draw back outward (the wind-up), lash in at the middle together at HIT, then writhe, sink, and the
//     pool closes;
//   - drawn like M3's sprite (docs/cateye-tentacle, user: "攻击动画要匹配「不可名状的M³」的颜色与毛茸茸的质感"): no glow
//     and no violet, but silhouettes in its five near-black purples with a dark outline, lit only along the edge from the
//     upper left (the blurred mask's slope), and fur tips growing off the thick parts' edge, reshuffled ten times a second.
// Two layers on one seed and one clock: m3-tendrils (the pool, the far half of the ring, what lies on the ground; under the
// characters) and m3-tendrils-front (the near half and the drops in the air; over them). The near tentacles' roots merge
// into the pool: where they touch it they are not outlined.
import { Rng, clamp, smooth, ease, TAU, hex } from "../vendor/src/core/index.js";

/** The ground's tilt: an oval on the floor is SY as deep as it is wide. Heights stay full size. */
export const SY = 0.5;
const RX = 34;
/** Seconds: the pool opens over OPEN; the tentacles break out from ERUPT (before that it is only the warning); they lash
 * in at HIT (the game's hit should land then); the pool starts closing at SHUT; END is the last frame. */
export const OPEN = 0.3, ERUPT = 0.62, HIT = 1.05, SHUT = 2.3, END = 3.2;
const SINK = 0.5, CLOSE = 0.45, GRAV = 760;
// M3's colours (draw.cjs C): outline, the dark, the body, the lit edge, the brightest edge
const M3 = { O: hex("#08070a"), S: hex("#0f0d12"), B: hex("#16131a"), M: hex("#201c26"), H: hex("#2e2936") };
const LIGHT = [-0.55 / Math.hypot(0.55, 0.83), -0.83 / Math.hypot(0.55, 0.83)];
// a fur tip on about one edge pixel in FUZZ, next to parts at least FUR_R thick; reshuffled FUR_HZ times a second (as M3's idle)
const FUZZ = 2, FUR_R = 1.5, FUR_HZ = 10; // denser than M3's body (3): long smooth tentacle sides read bald at 3

export const meta = {
  name: "M3 tendrils", duration: END, loop: false, fps: 30,
  size: [184, 140], origin: [92, 100],
  options: { seed: 3 },
};

// how hard a tentacle is lashing in right now (0..1): fast in, a short hold, then easing off to a lean
function strikeK(T, t) {
  const k = t - HIT - T.dl;
  if (k <= 0) return 0;
  return (k < 0.07 ? ease.outQuart(k / 0.07) : 1) * (0.42 + 0.58 * Math.exp(-Math.max(0, k - 0.12) / 0.25));
}
// lean from upright, in its own plane: + is toward the middle
function lean(T, t) {
  const pre = smooth(HIT - 0.2, HIT - 0.03, t) * (1 - smooth(HIT, HIT + 0.05, t)); // drawn back just before the blow
  let l = T.lean + 0.1 * Math.sin(t * 1.6 + T.ph) - 0.3 * pre + T.strike * strikeK(T, t);
  if (T.whip) l += T.whip.a * Math.exp(-(((t - T.whip.t) / 0.14) ** 2));
  return l;
}

// a tentacle's spine at t, worked out in its own upright plane (lx toward the middle, ly up negative, as upstream) and
// projected: points every 0.5 px with half-width w and ly (> 0 is still under the ground)
function spine(T, t) {
  const e = clamp((t - T.t0) / 0.2), s1 = clamp((t - T.t1) / SINK);
  if (e <= 0 || s1 >= 1) return null;
  const lift = 0.07 * Math.sin(Math.PI * clamp(s1 / 0.3)), down = ease.inOutCubic(clamp((s1 - 0.12) / 0.88));
  const rise = ease.outBack(e, 1.8) * (1 + lift) * (1 - down), hidden = (1 - rise) * T.L;
  const writhe = T.A * (0.25 + 0.75 * smooth(T.t0 + 0.08, T.t0 + 0.5, t)) * (1 - 0.6 * strikeK(T, t));
  const hook = (0.04 + T.H * ease.outBack(clamp((t - T.t0 - 0.1) / 0.32), 2.5)) * (1 + 0.5 * s1) * (1 + 0.18 * Math.sin(t * 2.3 + T.ph)) * (1 + 0.8 * strikeK(T, t));
  let th = -Math.PI / 2 + lean(T, t), lx = -Math.cos(th) * hidden, ly = -Math.sin(th) * hidden;
  const pts = [], n = Math.ceil(T.L / 0.5);
  for (let i = 0; i <= n; i++) {
    const s = i * 0.5, u = s / T.L;
    const lumpy = 1 + 0.16 * Math.sin(s * 0.9 + T.ph * 3) + 0.1 * Math.sin(s * 2.3 - t * 3 + T.ph); // a lumpy, uneven body, not a smooth tube
    pts.push({ x: T.sx + T.dx * lx, y: T.sy + T.dz * SY * lx + ly, ly, w: T.W * Math.pow(1 - u, 0.75) * lumpy + 0.45 });
    th += 0.5 * (writhe * Math.sin((s / T.lam) * TAU - T.om * t + T.ph) + T.curl * hook * smooth(0.58, 1, u));
    lx += Math.cos(th) * 0.5;
    ly += Math.sin(th) * 0.5;
  }
  return pts;
}

// ink drops on the map: ground position (x, z) and height h; they land on the ground and call onLand
class InkDrops {
  constructor(onLand) { this.list = []; this.onLand = onLand; }
  add(x, z, h, vx, vz, vh, size) { this.list.push({ x, z, h, vx, vz, vh, size }); }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const d = this.list[i];
      d.vh -= GRAV * dt;
      d.vx -= d.vx * 0.4 * dt;
      d.vz -= d.vz * 0.4 * dt;
      d.x += d.vx * dt; d.z += d.vz * dt; d.h += d.vh * dt;
      if (d.vh < 0 && d.h <= 0) { this.onLand(d.x, d.z, -d.vh, d.size); this.list.splice(i, 1); }
    }
  }
}

// ---- the raster: masks on the canvas grid, then M3's shading (as draw.cjs render)
const [W, H] = meta.size, [OX, OY] = meta.origin;
function disc(m, x, y, r, keep = null) {
  const x0 = Math.max(0, Math.floor(x - r + OX)), x1 = Math.min(W - 1, Math.floor(x + r + OX)), y0 = Math.max(0, Math.floor(y - r + OY)), y1 = Math.min(H - 1, Math.floor(y + r + OY)), rr = r * r;
  for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
    const dx = gx - OX + 0.5 - x, dy = gy - OY + 0.5 - y;
    if (dx * dx + dy * dy <= rr && (!keep || keep(gy - OY + 0.5))) m[gy * W + gx] = 1;
  }
}
function ellipse(m, x, y, rx, ry) {
  const x0 = Math.max(0, Math.floor(x - rx + OX)), x1 = Math.min(W - 1, Math.floor(x + rx + OX)), y0 = Math.max(0, Math.floor(y - ry + OY)), y1 = Math.min(H - 1, Math.floor(y + ry + OY));
  for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
    const dx = (gx - OX + 0.5 - x) / rx, dy = (gy - OY + 0.5 - y) / ry;
    if (dx * dx + dy * dy <= 1) m[gy * W + gx] = 1;
  }
}
// the tentacle as a chain of discs; only what is above the ground: under its root the pool hides it
function tentacleMask(m, T, pts) {
  for (const q of pts) {
    if (q.ly > 0) continue;
    disc(m, q.x, q.y, q.w, q.ly < -2.5 ? null : (y) => y <= T.sy + 0.5);
  }
}
// the pool: an oval with an edge that wanders a little (lobes drifting round)
function poolMask(m, rx, t, ph) {
  if (rx < 0.6) return;
  const ry = rx * SY;
  const edge = (g) => 1 + 0.06 * Math.sin(3 * g + ph + t * 0.7) + 0.035 * Math.sin(5 * g + ph * 2 - t * 1.1) + 0.02 * Math.sin(11 * g + ph * 3 + t * 1.6);
  const x0 = Math.max(0, Math.floor(-rx * 1.12 + OX)), x1 = Math.min(W - 1, Math.ceil(rx * 1.12 + OX)), y0 = Math.max(0, Math.floor(-ry * 1.12 + OY)), y1 = Math.min(H - 1, Math.ceil(ry * 1.12 + OY));
  for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
    const dx = (gx - OX + 0.5) / rx, dy = (gy - OY + 0.5) / ry, d = Math.sqrt(dx * dx + dy * dy);
    if (d <= edge(Math.atan2(dy, dx))) m[gy * W + gx] = 1;
  }
}
const hashOf = (x, y, s) => { let v = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) % FUZZ; };
// draw = which pixels to write (this layer); solid = what counts as inside for outlines, slopes and fur (draw plus the
// pool under the near tentacles, so their roots run into it). Returns the colours written, by grid index.
function shade(p, draw, solid, fur) {
  let bx0 = W, by0 = H, bx1 = -1, by1 = -1;
  for (let i = 0; i < W * H; i++) if (draw[i]) { const x = i % W, y = (i / W) | 0; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
  if (bx1 < 0) return null;
  const X0 = Math.max(1, bx0 - 6), X1 = Math.min(W - 2, bx1 + 6), Y0 = Math.max(1, by0 - 6), Y1 = Math.min(H - 2, by1 + 6);
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : solid[y * W + x];
  // fur: one pixel outside the edge, next to a part at least FUR_R thick (opening), on about one pixel in FUZZ
  const thick = new Uint8Array(W * H), er = new Uint8Array(W * H), R2 = FUR_R * FUR_R + 0.5, RI = Math.ceil(FUR_R);
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    let ok = 1;
    for (let dy = -RI; dy <= RI && ok; dy++) for (let dx = -RI; dx <= RI; dx++) if (dx * dx + dy * dy <= R2 && !at(x + dx, y + dy)) { ok = 0; break; }
    er[y * W + x] = ok;
  }
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    if (!er[y * W + x]) continue;
    for (let dy = -RI; dy <= RI; dy++) for (let dx = -RI; dx <= RI; dx++) if (dx * dx + dy * dy <= R2) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H) thick[yy * W + xx] = 1; }
  }
  const tips = [];
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    const i = y * W + x;
    if (solid[i]) continue;
    const k = at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1), d = at(x - 1, y - 1) + at(x + 1, y - 1) + at(x - 1, y + 1) + at(x + 1, y + 1);
    if (k !== 1 || d > 2 || hashOf(x, y, fur) !== 0) continue;
    const j = at(x - 1, y) ? i - 1 : at(x + 1, y) ? i + 1 : at(x, y - 1) ? i - W : i + W;
    if (!thick[j] || !draw[j]) continue;
    tips.push(i);
    // one in three grows a second pixel straight out (a longer hair), if that one is clear
    const o2 = i + (i - j);
    if (hashOf(y, x, fur + 17) === 0 && hashOf(x + 7, y, fur) === 0 && o2 >= 0 && o2 < W * H && !solid[o2]) tips.push(o2);
  }
  const m = Uint8Array.from(solid), dr = Uint8Array.from(draw);
  for (const i of tips) { m[i] = 1; dr[i] = 1; }
  const am = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : m[y * W + x];
  // the edge's slope from a gaussian-blurred mask (sigma 1.5, as M3), and how deep each pixel is (<= 4)
  const K = [0.0276, 0.0663, 0.1238, 0.1802, 0.2042, 0.1802, 0.1238, 0.0663, 0.0276], tmp = new Float32Array(W * H), bl = new Float32Array(W * H);
  for (let y = Y0 - 1; y <= Y1 + 1; y++) for (let x = X0 - 1; x <= X1 + 1; x++) { let v = 0; for (let i = -4; i <= 4; i++) v += am(x + i, y) * K[i + 4]; tmp[y * W + x] = v; }
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { let v = 0; for (let i = -4; i <= 4; i++) { const yy = y + i; if (yy >= 0 && yy < H) v += tmp[yy * W + x] * K[i + 4]; } bl[y * W + x] = v; }
  const B = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : bl[y * W + x];
  const out = new Int32Array(W * H);
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    const i = y * W + x;
    if (!dr[i]) continue;
    let c;
    if (!am(x - 1, y) || !am(x + 1, y) || !am(x, y - 1) || !am(x, y + 1)) c = M3.O;
    else {
      let dd = 99;
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!am(x + dx, y + dy)) dd = Math.min(dd, dx * dx + dy * dy);
      const dp = Math.sqrt(dd), gx = B(x + 1, y) - B(x - 1, y), gy = B(x, y + 1) - B(x, y - 1), g = Math.hypot(gx, gy);
      const f = g < 1e-4 ? 0 : (-gx * LIGHT[0] - gy * LIGHT[1]) / g;
      let tone = 1;
      if (dp <= 2.3) tone = f > 0.4 ? 3 : f < -0.35 ? 0 : 1;
      else if (dp <= 3.3) tone = f > 0.55 ? 2 : f < -0.7 ? 0 : 1;
      c = [M3.S, M3.B, M3.M, M3.H][tone];
    }
    out[i] = c;
  }
  // as M3: a lone light pixel walled in by outline goes dark, a lone tone among one other tone takes that tone
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    const i = y * W + x, c = out[i];
    if (!c || c === M3.O) continue;
    const n = [out[i - 1], out[i + 1], out[i - W], out[i + W]];
    if (n.every((v) => v === M3.O)) out[i] = M3.O;
    else if (n.every((v) => v === n[0]) && n[0] && n[0] !== M3.O && n[0] !== c) out[i] = n[0];
  }
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const c = out[y * W + x]; if (c) p.px(x - OX, y - OY, c); }
  return out;
}

/** front = the layer over the characters (m3-tendrils-front); both layers step the same simulation. */
export const build = (front) => function create(o) {
  const R = new Rng(o.seed), ph = (o.seed % 97) * 1.7;
  const ripples = [], splats = [];
  let t = 0;
  const rx = (tt) => RX * ease.outCubic(clamp(tt / OPEN)) * (1 - ease.inCubic(clamp((tt - SHUT) / CLOSE)));
  const inPool = (x, z, tt) => Math.hypot(x, z) < rx(tt) * 0.92;
  const drops = new InkDrops((x, z, v, s) => {
    if (inPool(x, z, t)) ripples.push({ x, z, t0: t, life: 0.5, w: 0.6 });
    else splats.push({ x, z, t0: t, s, life: 0.35 });
  });
  // eight round the middle, starting at the back; the far ones taller; hooks mostly curling in at the player
  const N = 8, order = [3, 0, 5, 2, 6, 1, 7, 4], last = [1, 5, 0, 6, 3, 2, 7, 4];
  const tents = [];
  for (let i = 0; i < N; i++) {
    const phi = -Math.PI / 2 + (i / N) * TAU + R.range(-0.22, 0.22), rho = RX * R.range(0.66, 0.86);
    const bx = Math.cos(phi) * rho, bz = Math.sin(phi) * rho, back = bz < 0;
    tents.push({
      bx, bz, sx: bx, sy: bz * SY, back, dx: -Math.cos(phi), dz: -Math.sin(phi),
      L: back ? R.range(52, 66) : R.range(30, 42), W: back ? R.range(3.2, 4) : R.range(3.4, 4.2),
      // the far half lashes down over the head, the near half only part way, so the player still shows between them
      lean: -(back ? R.range(0.1, 0.22) : R.range(0.18, 0.3)), curl: R.chance(0.8) ? 1 : -1,
      lam: R.range(36, 50), om: R.range(4.5, 7) * R.sign(), ph: R.range(0, TAU), A: R.range(0.06, 0.085), H: R.range(0.15, 0.32),
      strike: back ? R.range(0.8, 1.0) : R.range(0.45, 0.6), dl: R.range(0, 0.06),
      t0: ERUPT + order[i] * 0.045 + R.range(0, 0.03), t1: 1.6 + last[i] * 0.06 + R.range(0, 0.04),
      whip: R.chance(0.35) ? { t: R.range(1.45, 1.75), a: R.range(0.25, 0.4) * R.sign() } : null,
      up: false, down: false,
    });
  }
  tents.sort((a, b) => a.bz - b.bz);
  function splash(T, n, power) {
    for (let i = 0; i < n; i++) drops.add(T.bx + R.range(-2, 2), T.bz + R.range(-2, 2), 1, R.range(-60, 60) * power, R.range(-60, 60) * power, R.range(90, 230) * power, R.chance(0.4) ? 2 : 1);
    ripples.push({ x: T.bx, z: T.bz, t0: t, life: 0.7, w: 1 });
  }
  const mask = new Uint8Array(W * H), pool = new Uint8Array(W * H), solid = new Uint8Array(W * H);
  return {
    update(dt) {
      t += dt;
      for (const T of tents) {
        if (!T.up && t >= T.t0) { T.up = true; splash(T, 10, 1); }
        if (!T.down && t >= T.t1 + SINK * 0.8) { T.down = true; splash(T, 5, 0.5); }
      }
      // the pool stirs while it waits: rings running out over it
      const r = rx(t);
      if (r > 8 && t < SHUT - 0.4 && R.chance(dt * 4)) { const a = R.range(0, TAU), q = R.range(0, 0.7) * r; ripples.push({ x: Math.cos(a) * q, z: Math.sin(a) * q, t0: t, life: 0.6, w: 0.5 }); }
      for (const a of [ripples, splats]) for (let i = a.length - 1; i >= 0; i--) if (t - a[i].t0 > a[i].life) a.splice(i, 1);
      drops.update(dt);
    },
    draw(p) {
      const r = rx(t), fur = Math.floor(t * FUR_HZ + 1e-6) * 7 + o.seed * 131;
      mask.fill(0); pool.fill(0);
      poolMask(pool, r, t, ph);
      // where a tentacle is about to break out the shadow swells up into a mound (the last warning)
      for (const T of tents) {
        const k = clamp((t - (T.t0 - 0.16)) / 0.16);
        if (k > 0 && t < T.t0 + 0.06 && r > 4) ellipse(pool, T.sx, T.sy - 1.5 * k, 2 + 3.5 * k, 1.2 + 2.6 * k);
      }
      if (!front) {
        mask.set(pool);
        for (const T of tents) if (T.back) { const pts = spine(T, t); if (pts) tentacleMask(mask, T, pts); }
        for (const s of splats) { const a = 1 - (t - s.t0) / s.life; ellipse(mask, s.x, s.z * SY, 1 + s.s * 0.6 * a + 0.4, 0.7 + 0.4 * a); }
        const out = shade(p, mask, mask, fur);
        // ripples: thin lit rings on the pool's open surface (not on the tentacles, not at its edge)
        if (out) for (const rp of ripples) {
          const age = t - rp.t0, rr = age * 46 * rp.w + 1;
          for (let a = 0; a < TAU; a += 0.6 / Math.max(2, rr)) {
            const gx = Math.floor(rp.x + Math.cos(a) * rr + OX), gy = Math.floor((rp.z + Math.sin(a) * rr) * SY + OY);
            if (gx < 1 || gy < 1 || gx >= W - 1 || gy >= H - 1) continue;
            const i = gy * W + gx;
            if (out[i] === M3.B && pool[i] && pool[i - 1] && pool[i + 1] && pool[i - W] && pool[i + W]) p.px(gx - OX, gy - OY, age < rp.life * 0.5 ? M3.H : M3.M);
          }
        }
        return;
      }
      for (const T of tents) if (!T.back) { const pts = spine(T, t); if (pts) tentacleMask(mask, T, pts); }
      for (const d of drops.list) disc(mask, d.x, d.z * SY - d.h, d.size > 1.4 ? 1.2 : 0.8);
      for (let i = 0; i < W * H; i++) solid[i] = mask[i] | pool[i];
      shade(p, mask, solid, fur);
    },
  };
};
export const create = build(false);
