// The flight of Meteor (pixelfx 0.3.0, src/fx/fire/meteor.js, MIT). Upstream's rock crosses its own canvas on a fixed
// clock; a game decides where a meteor falls and how long that takes, so here the rock stays at the origin, falling
// straight down the canvas, and the game carries it and turns it. Everything it sheds streams up the canvas, in closed
// form so the loop is seamless. Upstream's rock is a dozen pixels across; a game shows this one alone against the whole
// map, so it is a boulder in its own right (see makeBoulder), worn down at the head by the air.
import { fit, noise2, rand, rng, smooth, TAU, WHITE, hex, mix, clamp } from "../vendor/src/core/index.js";
import { noiseFor, looped, drift, hotFirst, flameBlade, firePuff, smokePuff, spark, ember, LAYERS, BACK_LAYERS } from "../vendor/src/fx/fire/_lib.js";

export const meta = {
  name: "Meteor flight",
  desc: "A boulder of cracked, molten crust worn narrow and blunt by its fall, its nose melting white, sheathed in one body of fire that streams away into a comet's tail. It stays on the spot: the game moves it.",
  size: [260, 440],
  origin: [130, 318],
  duration: 0.8,
  loop: true,
  fps: 30,
  options: {
    palette: ["#4a1712", "#8a1f17", "#c9281f", "#f2561d", "#ff8a2a", "#ffc23d", "#ffe26b", "#fff3a6", "#ffffff"],
    rock: ["#140d0c", "#2b1a16", "#4a2c22", "#6e4230", "#96603f"],
    seed: 9,
  },
};

const D = meta.duration, NL = noiseFor(D), OUTLINE = hex("#1a1012"), SMOKE = hex("#8c847c"), R0 = 22, CAP = 46;
const SKY = [-0.55, -0.6, 0.58]; // what light is not the rock's own fire comes from the upper left
// The outline in units of r: broad and broken at the back, narrowing to a blunt, rounded nose where the air has worn it.
const HULL = [[0.14, 1.46], [0.36, 1.42], [0.56, 1.28], [0.72, 1], [0.96, 0.34], [0.96, 0.34], [1.04, -0.22], [0.86, -0.66], [0.62, -0.98], [0.18, -1.06], [-0.26, -0.96], [-0.64, -1.08], [-0.98, -0.6], [-1.06, -0.04], [-0.86, 0.46], [-0.56, 0.98], [-0.32, 1.26], [-0.1, 1.42]];
// flames streaming off the back, drawing together into a tail: [length, half width, offset across the fall, sweep of the tip]
const BLADES = [[172, 19, 0, 0], [134, 16, -15, 15], [134, 16, 15, -15], [84, 22, 0, 0]];

// How far (x, y) lies inside the outline pts (negative outside), and the outward normal of the nearest side.
function inHull(x, y, pts) {
  let best = Infinity, inside = false, nx = 0, ny = 1;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[j], [bx, by] = pts[i], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay, h = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey));
    const dx = wx - ex * h, dy = wy - ey * h, d = dx * dx + dy * dy, l = Math.hypot(ex, ey);
    if (d < best) {
      best = d;
      nx = ey / l;
      ny = -ex / l;
      if (nx * (ax + bx) + ny * (ay + by) < 0) (nx = -nx), (ny = -ny);
    }
    if (ay > y !== by > y && x < ax + ((y - ay) * ex) / ey) inside = !inside;
  }
  return { depth: (inside ? 1 : -1) * Math.sqrt(best), nx, ny };
}

/**
 * A burning boulder of radius r, worked out once and only relit each frame, so all its detail costs one pass when the
 * effect starts. Its sides are planes, each lit its own way; on them plates of crust (a Voronoi pattern, warped and
 * drawn out along the fall towards the head) carry grit, pits and the flutes the air cuts. The seams between plates are
 * cracks of molten rock, or dark where the crust has fused. bury: leave out everything below this depth (in r), for a
 * rock with its head in the ground. Returns draw(p, x, y, cool, alpha, t): cool 0 is fresh from the sky, the head
 * melting white; 1 is cold. rate: crack pulses per second. draw.rows maps each row to its [left, right] extent.
 */
export function makeBoulder(r, S, H, RK, rate = 2, bury = Infinity) {
  const R = rng(S, 41), top = RK.length - 1, pts = HULL.map(([x, y]) => [(x + R.range(-0.05, 0.05)) * r, (y + R.range(-0.05, 0.05)) * r]);
  const sites = Array.from({ length: Math.max(10, Math.round(r * r * 0.17)) }, () => ({
    x: R.range(-1.6, 1.6) * r, y: R.range(-1.6, 1.8) * r, nx: R.range(-0.5, 0.5), ny: R.range(-0.5, 0.5), lift: R.range(-0.13, 0.13), ph: R.range(0, TAU),
  }));
  const pits = Array.from({ length: 4 + Math.round(r / 4) }, () => ({ x: R.range(-0.9, 0.9) * r, y: R.range(-1, 0.8) * r, r: R.range(1.3, 1.7 + r * 0.09) }));
  const cells = [], rows = new Map(), X = Math.ceil(r * 1.3), Y0 = -Math.ceil(r * 1.35), Y1 = Math.ceil(r * 2.25);
  for (let py = Y0; py <= Y1; py++)
    for (let px = -X; px <= X; px++) {
      const qx = px + 1.5 * noise2(px * 0.2, py * 0.2, S), qy = py + 1.5 * noise2(px * 0.2 + 9, py * 0.2, S + 1), { depth, nx: ex, ny: ey } = inHull(qx, qy, pts);
      const fall = py / r;
      if (depth < -1 || fall > bury + 0.12 * noise2(px * 0.3, 2, S + 9)) continue;
      const row = rows.get(py) ?? [px, px];
      row[0] = Math.min(row[0], px);
      row[1] = Math.max(row[1], px);
      rows.set(py, row);
      if (depth < 0) {
        cells.push({ px, py, rim: true, face: ey, fall });
        continue;
      }
      const wx = px + 2.4 * noise2(px * 0.17, py * 0.17, S + 4), wy = (py + 2.4 * noise2(px * 0.17 + 5, py * 0.17, S + 5)) * (1 - 0.5 * smooth(0, 1.5, fall));
      let f1 = Infinity, f2 = Infinity, q = sites[0];
      for (const t of sites) {
        const e = Math.hypot(wx - t.x, wy - t.y);
        if (e < f1) (f2 = f1), (f1 = e), (q = t);
        else if (e < f2) f2 = e;
      }
      const wide = 0.75 + 0.55 * (noise2(px * 0.24, py * 0.24, S + 6) + 1), seam = f2 - f1 < wide;
      const fused = seam && noise2(px * 0.08 + 2, py * 0.08, S + 7) < -0.38;
      const k = clamp(depth / (r * 0.62)), nx = ex * (1 - k) * 1.15 + q.nx * 0.5, ny = ey * (1 - k) * 1.15 + q.ny * 0.5, nz = 0.3 + k * 0.8, l = Math.hypot(nx, ny, nz);
      let lit = 0.1 + 0.66 * Math.max(0, (nx * SKY[0] + ny * SKY[1] + nz * SKY[2]) / l) + q.lift + (rand(px, py, S + 3) - 0.5) * 0.17;
      if (fall > 0) lit += noise2(px * 0.55, py * 0.085, S + 8) * 0.17 * Math.min(1, fall);
      for (const h of pits) {
        const e = Math.hypot(px - h.x, py - h.y) / h.r;
        if (e < 1) lit -= 0.7;
        else if (e < 1.5 && py > h.y) lit += 0.2; // the lip of a pit catches the light
      }
      cells.push({ px, py, face: ey, edge: 1 - clamp(depth / (r * 0.5)), fall, lit: fused ? lit * 0.4 : lit, crack: seam && !fused, ph: q.ph });
    }
  // heat runs back from the nose: fall is depth along the fall, -1 at the back to 1.5 at the nose
  const heatAt = (fall, hot) => hot * clamp((fall + 0.05) / 1.6) ** 1.7;
  const melt = [[0.8, 1], [0.7, 2], [0.61, 3], [0.53, 4], [0.47, 5], [0.41, 6]], warm = [[0.72, 5], [0.5, 6], [0.34, 7]];
  const glow = [[0.86, 1], [0.72, 2], [0.58, 3], [0.46, 4], [0.34, 5], [0.24, 6], [0.15, 7]];
  const pick = (ramp, k) => {
    for (const [at, i] of ramp) if (k > at) return H[i];
    return 0;
  };
  const draw = (p, x, y, cool, alpha, t) => {
    const hot = 1 - cool;
    for (const e of cells) {
      if (e.rim) {
        p.dot(x + e.px, y + e.py, pick(glow, hot * (0.34 + 0.34 * e.face) + heatAt(e.fall, hot)) || OUTLINE, alpha);
        continue;
      }
      const heat = heatAt(e.fall, hot), rim = hot * (e.edge - 0.8) * 4.2 * (0.72 + 0.28 * e.face); // the fire round it lights its edge
      // where the crust is melting the cracks turn darker than it, so the plates still read
      const crack = heat > 0.6 ? H[heat > 0.8 ? 3 : 4] : pick(glow, heat * 0.9 + 0.46 * (1 - cool * 0.7) + 0.11 * Math.sin(t * TAU * rate + e.ph) * hot);
      const c0 = e.crack ? crack : pick(melt, heat + (e.lit - 0.34) * 0.3) || pick(warm, rim + (e.lit - 0.34) * 0.4);
      p.dot(x + e.px, y + e.py, c0 || RK[Math.round(clamp(e.lit + heat * 0.32) * top)], alpha);
    }
  };
  draw.rows = rows;
  return draw;
}

export function create(o) {
  const H = hotFirst(fit(o.palette, 9)), RK = fit(o.rock, 5), S = o.seed * 11, GLOW = mix(mix(H[3], H[4], 0.5), WHITE, 0.25);
  const EMB = [H[1], H[2], H[4], H[6]], SP = [H[1], H[2], H[4], H[5]], boulder = makeBoulder(R0, S, H, RK, 2 / D);
  // The rock's outline, widened row by row from the tip back so the fire never narrows round a lump of it.
  const ys = [...boulder.rows.keys()].sort((a, b) => b - a), TIP = ys[0], BACK = ys[ys.length - 1], hull = new Map();
  let wl = Infinity, wr = -Infinity;
  for (const y of ys) {
    const [l, r] = boulder.rows.get(y);
    hull.set(y, [(wl = Math.min(wl, l)), (wr = Math.max(wr, r))]);
  }
  // The outer edge of the fire: thin at the nose, as wide as the flames' own root by the back of the rock, then thinning
  // away beside them. Blurred along the rows, so the flanks run into the flames with no shoulder.
  const STRIP = 24, edge = new Map(), raw = [];
  for (let y = TIP; y >= BACK - STRIP; y--) {
    const [l, r] = hull.get(Math.max(y, BACK)), u = (TIP - Math.max(y, BACK)) / (TIP - BACK), e = (0.8 + 6.7 * u * u) * (1 - clamp((BACK - y) / STRIP));
    raw.push([y, l, r, e]);
  }
  raw.forEach(([y, l, r, e], i) => {
    let sum = 0, n = 0;
    for (let j = Math.max(0, i - 9); j <= Math.min(raw.length - 1, i + 9); j++) (sum += raw[j][3] + l - raw[j][1] + 0), n++;
    const u = (TIP - y) / (TIP - BACK);
    edge.set(y, [l, r, e + (Math.max(0, sum / n) - e) * smooth(0.15, 0.6, u)]);
  });
  // A sheath of fire drawn behind the rock along that edge. Over the back the inner layers close in a hot cap; the outer
  // two only run on as strips down the sides, since a whole cap of them would draw a dark seam across the flames.
  const sheath = (p, N) => {
    const n = S * 13, [l0, r0] = hull.get(BACK), mid = (l0 + r0) / 2, half = (r0 - l0) / 2;
    BACK_LAYERS.forEach(([lw, lh, ri]) => {
      const c = H[ri], strip = lw > 0.6, cap = strip ? STRIP : CAP * lh;
      for (let y = TIP; y >= BACK - cap; y--) {
        const jl = N(24, n + 1, y * 0.12), jr = N(24, n + 2, y * 0.12);
        let x0, x1, a = 0, b = -1;
        if (y >= BACK || strip) {
          const [l, r, e] = edge.get(y), w = e * lw;
          x0 = l - w * (1 + 0.3 * jl);
          x1 = r + w * (1 + 0.3 * jr);
          if (y < BACK) {
            const t = ((y - BACK + STRIP) / STRIP) * 6 * lw;
            a = x0 + t;
            b = x1 - t;
          }
        } else {
          const k = (BACK - y) / cap, w = (half * (1 - smooth(0, 0.3, k) * (1 - lw)) + 10 * lw) * Math.pow(1 - k, 0.8);
          x0 = mid - w - lw * 3 * jl;
          x1 = mid + w + lw * 3 * jr;
        }
        for (let x = Math.round(x0), e = Math.round(x1); x <= e; x++) if (b < a || x < a || x > b) p.px(x, y, c);
      }
    });
  };
  return {
    update() {},
    drawBack(p, t) {
      const N = (rate, seed = 0, off = 0) => NL(t, rate, seed, off);
      // the blade's own noise runs towards its root; this one runs off the tips, fast, as the air strips the fire away
      const swept = (rate, seed = 0, off = 0) => NL(t, rate * 2, seed, -off);
      looped(t, D, 26, S + 300, (r) => ({ x: r.range(-14, 14), y: BACK - r.range(90, 150), vx: r.range(-22, 22), vy: -r.range(210, 300), life: r.range(0.36, 0.62), s: r.range(8, 14) }), (q, age) => {
        const [x, y] = drift(q.x, q.y, q.vx, q.vy, age, 0, 0, 1.2, 1.1);
        smokePuff(p, x, y, 1 - age / q.life, q.s * (1 + age * 0.9), SMOKE, true, 0.9);
      });
      BLADES.forEach(([L, w, off, sweep], i) => {
        const n = (S + i) * 13;
        flameBlade(p, off, BACK + 6, 0, -1, L * (0.85 + 0.25 * N(5, n)), w, sweep + N(3, n + 3) * 7, swept, n, H, LAYERS, 0.8, 3.6);
      });
      sheath(p, N);
      looped(t, D, 26, S + 200, (r) => ({ x: r.range(-20, 20), y: BACK - r.range(4, 50), vx: r.range(-30, 30), vy: -r.range(170, 300), life: r.range(0.1, 0.22), s: r.range(3, 6), f: r.next() }), (q, age) => {
        const [x, y] = drift(q.x, q.y, q.vx, q.vy, age, 0, 0, 2, 1.2);
        firePuff(p, x, y, 1 - (age / q.life) * 0.5, q.s, q.f, H);
      });
    },
    draw(p, t) {
      boulder(p, 0, 0, 0, 1, t);
      looped(t, D, 34, S + 400, (r) => ({ vx: r.range(-220, 220), vy: -r.range(170, 520), life: r.range(0.16, 0.4), side: r.range(-18, 18) }), (q, age) => {
        const [x, y, vx, vy] = drift(q.side, -4, q.vx, q.vy, age, 0, 0, 2.2, 1.6);
        spark(p, x, y, vx, vy, 1 - age / q.life, SP);
      });
      looped(t, D, 16, S + 500, (r) => ({ x: r.range(-24, 24), vx: r.range(-70, 70), vy: -r.range(200, 400), life: r.range(0.4, 0.75), s: r.chance(0.3) ? 2 : 1, a: r.range(0, TAU) }), (q, age) => {
        const [x, y] = drift(q.x, -8, q.vx, q.vy, age, 0, 0, 1.6, 1.2);
        ember(p, x, y, 1 - age / q.life, q.s, EMB, age * 40 + q.a);
      });
      p.glow(0, 6, 70, GLOW, 0.3);
      p.glow(0, TIP - 6, 24, H[1], 0.36);
    },
  };
}
