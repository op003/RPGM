// A failed respawn: the nurse rescue (common event 325) where there is no room, or the player died in water or lava.
// Until FAIL_FRAME it is the respawn beam, drawn by the same code as vendor/src/fx/spawn/respawn-beam.js (its beam after
// Sprite Fusion's holy-light, MIT, Hugo Duprez) but a little slower: the slam comes later and the scan climbs at about
// two thirds of the speed, so the whole cutscene lasts as long as the Teleport sound the game plays with it. Then the
// beam turns red and the scan bar jams halfway up. The half-written body breaks up the way pixelfx's scifi/glitch does
// (MIT, revision a84159688: RGB split, rows torn sideways and smeared, interlace, roll, posterising, junk blocks, dead
// pixels). A character with a reaction (o.actor.react, baked in by js/tools/build-nurse-respawn.cjs) is then forced
// through whole, shaky above the jam, so her face reads; the scan bar tries once more and is knocked back. Beam and
// body tear apart, blink, fold to a line and are gone.
import { Particles, Lights, P, Rng, fit, band, clamp, smooth, ease, rand, WHITE, mix, luma, ramp } from "../vendor/src/core/index.js";
import { bodyOf } from "../vendor/src/fx/spawn/_lib.js";
import { meta as beamMeta } from "../vendor/src/fx/spawn/respawn-beam.js";

// 30 fps frames. FAIL_FRAME is the first red frame (the scan halfway up); the rest count from it: the half-made body
// glitches until SWAP, when the reaction is forced through; RETRY is the scan bar's last try; COLLAPSE starts the end,
// GONE is the last of the picture, END the last dead pixel. The game times its sounds by FAIL_FRAME and COLLAPSE
// (build-nurse-respawn.cjs writes them into the baked takes). One export per line: the worker bundler sees only the first.
export const FAIL_FRAME = 36;
export const COLLAPSE = 67;
const SWAP = 15, RETRY = 52, GONE = COLLAPSE + 12, END = GONE + 10;
const FPS = 30, FAIL = FAIL_FRAME / FPS, EPS = 1e-6;
// the failure's bursts: [first frame, last frame, how hard]; calm stretches of 8 to 10 frames between them
const BURSTS = [[0, 4, 0.75], [SWAP, SWAP + 2, 0.8], [27, 31, 0.85], [40, 43, 0.8], [RETRY, RETRY + 4, 0.9], [COLLAPSE, GONE, 1]];
// the collapse blinks: frames the beam, or the body, is not there at all
const BEAM_OFF = new Set([COLLAPSE + 2, COLLAPSE + 5, COLLAPSE + 8, GONE - 2]), BODY_OFF = new Set([COLLAPSE + 3, COLLAPSE + 6, COLLAPSE + 9]);
// the beam's ramp, step for step, gone red; and the glitch's own split colors
const RED = ramp(["#1a030a", "#3d0714", "#6e0d1e", "#a3142a", "#d81e34", "#ff4d4d", "#ffc2b8"]);
const SPLIT = ramp(["#ff2e63", "#2ef2ff"]), JUNK = [RED[6], SPLIT[0], SPLIT[1], RED[5], RED[3]];

export const meta = {
  ...beamMeta,
  name: "Respawn beam (failed)",
  desc: "The respawn beam starts writing the character in, then jams halfway: the beam turns red, the half-made body glitches, the whole figure is forced through for a moment, and beam and body tear apart and blink out.",
  tags: ["spawn", "respawn", "beam", "glitch", "fail", "error", "one-shot"],
  duration: (FAIL_FRAME + END) / FPS,
};

// respawn-beam's slam is at 0.32 s and its scan takes 0.95 s; FAIL is the scan's halfway point (WRITE0 + WRITE / 2)
const SLAM = 0.42, WRITE0 = SLAM + 0.08, WRITE = 1.4, DONE = WRITE0 + WRITE, LIFT = DONE + 0.12, DROP = 0.07, TOPY = -136;
const burstOf = (g) => BURSTS.find(([a, b]) => g >= a && g <= b);
const foldOf = (g) => clamp((g - COLLAPSE) / (GONE - COLLAPSE));

// The pixels of a body grouped by row (local y), each row sorted left to right.
function rowsOf(list) {
  const rows = new Map();
  for (const b of list) {
    let row = rows.get(b.y);
    if (!row) rows.set(b.y, (row = []));
    row.push(b);
  }
  for (const row of rows.values()) row.sort((a, b) => a.x - b.x);
  return rows;
}

export function create(o) {
  const C = fit(o.palette, 7), R = new Rng(o.seed), floor = () => 0, BW = o.width, S = o.seed;
  const body = bodyOf(o.actor, C), H = body.h;
  const ps = new Particles({ rng: R, ground: floor, sparks: [WHITE, C[5], C[4], C[3]] }), lights = new Lights();
  const strands = Array.from({ length: 6 }, (_, i) => ({ o: rand(i, 1) * 1.6 - 0.8, f: 1 + rand(i, 2) * 3, w: rand(i, 3) }));
  const scanY = (t) => -ease.inOutSine(clamp((t - WRITE0) / WRITE)) * (H + 2);
  const rowT = (my) => WRITE0 + (WRITE * Math.acos(1 - 2 * clamp((H - my) / (H + 2)))) / Math.PI;
  let t = 0, slammed = false, jammed = false, collapsed = false;
  // the beam never lifts here: it stands until it fails
  const width = (t) => (t < SLAM - DROP ? 0 : t < SLAM ? BW * 0.6 : BW * (1 + 0.4 * Math.exp(-(t - SLAM) * 10)) * (0.92 + 0.08 * Math.sin(t * 40)));

  // ---- the failure
  const failing = () => t >= FAIL - EPS;
  const frameOf = () => Math.floor((t - FAIL) * FPS + 1e-4);
  const jamY = Math.round(scanY(FAIL));
  const written = body.list.filter((b) => rowT(b.my) <= FAIL + EPS);
  const cut = written.length ? Math.min(...written.map((b) => b.y)) : 0;
  const react = o.actor.react ? bodyOf(o.actor.react, C) : null;
  const halfRows = rowsOf(written), reactRows = react && rowsOf(react.list);
  const figureAt = (g) => (react && g >= SWAP ? react : body);
  // how red the beam's own colors are: it snaps red, flickers back once, then stays
  const redK = (g) => (g === 1 ? 0.35 : 1);
  const lum = C.map(luma), tints = new Map();
  const redOf = (c) => {
    let v = tints.get(c);
    if (v !== undefined) return v;
    const i = C.indexOf(c);
    if (i >= 0) v = RED[i];
    else {
      // a mixed color (a strand over the fill, a cooling glow): the red step at its brightness
      const l = luma(c);
      let j = 0;
      while (j < 5 && l > lum[j + 1]) j++;
      v = mix(RED[j], RED[j + 1], clamp((l - lum[j]) / Math.max(EPS, lum[j + 1] - lum[j])));
    }
    tints.set(c, v);
    return v;
  };
  const redden = (c, k) => (k >= 1 ? redOf(c) : mix(c, redOf(c), k));
  // Every write of one pass goes through here: recolored toward red by k, its row (local y) torn sideways by tear(ly),
  // dropped where off(ly). The painter is never flipped or rotated here, so its row is the local row.
  function corrupt(p, k, tear = null, off = null) {
    const base = Object.getPrototypeOf(p), ty = p.ty;
    const wrap = (fn) => (sx, sy, c, a) => {
      if (!c) return;
      const ly = sy - ty;
      if (off && off(ly)) return;
      fn.call(p, sx + (tear ? tear(ly) : 0), sy, k ? redden(c, k) : c, a);
    };
    p.put = wrap(base.put);
    p.add = wrap(base.add);
    p.blendPx = wrap(base.blendPx);
    return () => {
      delete p.put;
      delete p.add;
      delete p.blendPx;
    };
  }
  // the beam's tears: a few bands of rows knocked sideways in a burst, more as it collapses
  function beamTear(g) {
    const B = burstOf(g);
    if (!B) return null;
    const k = B[2], fold = foldOf(g), bands = [];
    for (let i = 0; i < 1 + Math.floor(rand(S, g, 51) * (3 * k + 4 * fold)); i++)
      bands.push([TOPY + Math.floor(rand(S, g, 52, i) * -TOPY), 3 + Math.floor(rand(S, g, 53, i) * 14), Math.round((rand(S, g, 54, i) - 0.5) * (12 * k + 14 * fold))]);
    return (ly) => {
      for (const [y, h, dx] of bands) if (ly >= y && ly < y + h) return dx;
      return 0;
    };
  }
  const beamOff = (g) => (foldOf(g) > 0.3 && rand(S, g, 57) < 0.5 ? (ly) => ly & 1 : null);
  function failWidth(g) {
    const B = burstOf(g);
    let w = width(t);
    if (g === 0) w *= 1.3;
    if (B) w *= 1 + (rand(S, g, 61) - 0.5) * 0.5 * B[2];
    return w * (1 - 0.85 * ease.inCubic(foldOf(g)));
  }

  // ---- the beam (back layer) and the floor under it, as respawn-beam draws them
  function beamBack(p, shaft, w, writing) {
    if (t < SLAM) {
      const k = smooth(0, SLAM * 0.7, t) * (1 - smooth(SLAM - DROP, SLAM, t) * 0.5);
      for (let y = TOPY; y < -1; y += 2) shaft.dot(0, y + ((t * 60) | 0) % 2, C[5], k * (0.35 + 0.65 * ((y - TOPY) / -TOPY)));
      band(p, 0, 0, 10 - 4 * k, 0.2, 1, k, C, (g) => Math.sin(g) < 0);
      p.glow(0, -2, 16, C[4], 0.4 * k);
    }
    if (w <= 0.2) return;
    const yEnd = t < SLAM ? TOPY + (-1 - TOPY) * ease.inCubic(clamp((t - SLAM + DROP) / DROP)) : -1;
    const fill = 0.2 - 0.1 * writing;
    for (let y = TOPY; y <= yEnd; y++) {
      for (let x = Math.floor(-w); x <= Math.ceil(w); x++) {
        const q = Math.abs((x + 0.5) / w);
        if (q > 1) continue;
        if (q > 0.86) {
          shaft.dot(x, y, q > 0.94 && rand(x, y, (t * 30) | 0) < 0.7 ? WHITE : C[5], 1);
          continue;
        }
        const core = 1 - smooth(SLAM + 0.06, WRITE0 + 0.08, t);
        if (q < 0.7 * core) {
          let hot = q < 0.35 * core;
          for (const s of strands) if (Math.abs((x + 0.5) / w - s.o * 0.6 - 0.05 * Math.sin(t * s.f * 3 + y * 0.05)) < 0.04) hot = false;
          shaft.px(x, y, hot ? WHITE : q < 0.5 * core ? C[6] : C[5]);
          continue;
        }
        let a = fill * (1.2 - q), c = C[4];
        for (const s of strands) if (Math.abs((x + 0.5) / w - s.o - 0.06 * Math.sin(t * s.f + s.o * 7)) < 0.045 + 0.03 * s.w) (a = 0.55 - 0.25 * writing), (c = C[5]);
        shaft.blend(x, y, c, a);
      }
    }
    if (yEnd > TOPY + 24) for (const s of [-1, 1]) shaft.glowLine(s * w, TOPY + 24, s * w, yEnd, 6, C[4], 0.3);
    p.glow(0, -5, w * 1.5 + 6, C[5], 0.45);
  }
  // the slam's flash and rings on the floor
  function floorRings(p, w) {
    const sk = (t - SLAM) / 0.45;
    if (sk > 0 && sk < 1) {
      const rx = 14 + 18 * ease.outCubic(sk), ry = 3 + 1.5 * sk;
      p.ellipse(0, 0.5, rx, ry, (d) => (d < 0.4 ? WHITE : d < 0.7 ? C[6] : C[5]), (d) => (1 - sk) * 1.4 * (1 - d * d));
      p.glow(0, -2, rx * 1.3, C[5], 0.5 * (1 - sk));
    }
    for (let i = 0; i < 2; i++) {
      const k = (t - SLAM - 0.08 * i) / 0.5;
      if (k > 0 && k < 1) band(p, 0, 0, 8 + (i ? 22 : 34) * ease.outCubic(k), 0.2, Math.max(1, 3 * (1 - k)), 1.15 - k, C, () => true, k < 0.15);
    }
    if (w > 0.2 && t >= SLAM && t - SLAM < 0.1) p.glow(0, -30, 56, WHITE, 0.6 * (1 - (t - SLAM) / 0.1));
  }

  // ---- the body, glitching
  // a written pixel still cooling from the scan: white, then the beam's light (red now), then its own color
  const cooled = (b) => {
    const age = t - rowT(b.my);
    return b.edge && age < 0.3 ? RED[6] : age < 0.05 ? RED[6] : age < 0.14 ? RED[5] : age < 0.3 ? mix(b.c, RED[5], 0.5 * (1 - (age - 0.14) / 0.16)) : b.c;
  };
  function drawFigure(p, g) {
    const fig = figureAt(g), rows = fig === body ? halfRows : reactRows;
    const y0 = fig === body ? cut : fig.y, h = Math.max(1, -y0), cx = fig.x + fig.w / 2, my = Math.round(y0 / 2);
    // the end: the picture folds to a bright line and a dot, like a screen switched off
    if (g >= GONE - 2) {
      if (g > GONE) return;
      if (g === GONE) {
        p.px(cx, my, RED[6]);
        p.glow(cx, my, 8, RED[5], 0.4);
        return;
      }
      const hw = fig.w * (g === GONE - 2 ? 0.6 : 0.25);
      p.line(cx - hw, my, cx + hw, my, (u) => (Math.abs(u - 0.5) < 0.3 ? RED[6] : RED[5]));
      if (g === GONE - 2) p.line(cx - hw * 0.7, my + 1, cx + hw * 0.7, my + 1, RED[3]);
      p.glowLine(cx - hw, my, cx + hw, my, 5, RED[5], 0.5);
      return;
    }
    if (BODY_OFF.has(g)) return;
    const B = burstOf(g), k = B ? B[2] : 0, fold = foldOf(g), r = (...n) => rand(S, g, 7, ...n);
    // the reaction arrives rolled and split hard
    const arriving = fig !== body && g < SWAP + 2;
    const split = arriving ? 3 * (g & 1 ? -1 : 1) : B ? Math.round(1 + r(1) * 3 * k + 2 * fold) * (r(2) < 0.5 ? -1 : 1) : 0;
    const tears = [];
    if (B) for (let i = 0; i < 1 + Math.floor(r(3) * (4 * k + 4 * fold)); i++) tears.push([y0 + Math.floor(r(4, i) * h), 1 + Math.floor(r(5, i) * (5 + 4 * fold)), Math.round((r(6, i) - 0.5) * (16 * k + 24 * fold)), r(7, i)]);
    // between bursts a lone row still slips now and then
    if (!B && r(8) < 0.25) tears.push([y0 + Math.floor(r(9) * h), 1, r(10) < 0.5 ? -2 : 2, 1]);
    const tearAt = (y) => {
      for (const [ty, th, dx, tint] of tears) if (y >= ty && y < ty + th) return [dx, tint];
      return null;
    };
    // (the reaction is interlaced less often, so her face reads)
    const interlace = B && !arriving && r(11) < (fig === body ? 0.3 : 0.15) + 0.45 * fold;
    const roll = arriving ? -2 : B && r(12) < 0.15 ? -2 - Math.floor(r(13) * 2) : 0;
    const poster = B && r(14) < 0.12 * k;
    // above the jam the reaction was never written: it shimmers in the split colors and runs red
    const shaky = (y) => fig !== body && y < cut;
    const redness = (y) => (shaky(y) ? (g < SWAP + 4 ? 0.45 - 0.07 * (g - SWAP) : 0.16) : 0.06);
    const gone = (y) => fold > 0 && rand(S, y, g, 41) < Math.pow(fold, 1.3);
    const bar = y0 + ((g / 12) * (h + 12)) % (h + 12) - 6;
    const shown = (y) => !gone(y) && !(interlace && y & 1);
    // the split: red and cyan ghosts first, either side
    for (const [y, row] of rows) {
      if (!shown(y)) continue;
      const ghost = split || (shaky(y) ? (g & 1 ? 1 : -1) : 0);
      if (!ghost) continue;
      const tr = tearAt(y), dx = tr ? tr[0] : 0;
      for (const b of row) {
        p.px(b.x + dx - ghost, y + roll, SPLIT[0]);
        p.px(b.x + dx + ghost, y + roll, SPLIT[1]);
      }
    }
    // the body row by row: torn, interlaced, rolled, posterised, tinted where torn or where the bar passes
    for (const [y, row] of rows) {
      if (!shown(y)) continue;
      const tr = tearAt(y), dx = tr ? tr[0] : 0, yy = y + roll, near = Math.abs(y - bar);
      const tint = tr && tr[1] < 0.35 ? (tr[1] < 0.18 ? SPLIT[0] : SPLIT[1]) : 0;
      for (const b of row) {
        let c = fig === body ? cooled(b) : b.c;
        if (poster) c = luma(c) > 0.32 ? RED[5] : RED[1];
        else if (tint) c = mix(c, tint, 0.6);
        else if (!B && near < 1) c = mix(c, RED[5], 0.35);
        else c = mix(c, RED[4], redness(y));
        p.px(b.x + dx, yy, c);
      }
      // a torn row smears its edge pixel out sideways, fading
      if (tr && Math.abs(dx) > 2 && rand(S, g, y, 3) < 0.6) {
        const right = dx > 0, b = right ? row[row.length - 1] : row[0], L = 4 + Math.floor(rand(S, g, y, 1) * 10);
        for (let i = 1; i <= L; i++) p.dot(b.x + dx + (right ? i : -i), yy, b.c, 1 - i / (L + 1));
      }
    }
    // a roll leaves the top slice repeated at the bottom
    if (roll)
      for (let y = y0; y < y0 - roll; y++)
        for (const b of rows.get(y) || []) if ((b.x + y) & 1) p.px(b.x, y + h + roll, mix(b.c, RED[1], 0.5));
    // junk blocks round the body
    if (B)
      for (let i = 0; i < 2 + Math.floor(r(20) * (5 * k + 6 * fold)); i++) {
        const w = 2 + Math.floor(r(21, i) * 9), bh = 1 + Math.floor(r(22, i) * 3), x = fig.x - 6 + Math.floor(r(23, i) * (fig.w + 12)), y = y0 + Math.floor(r(24, i) * h);
        const c = JUNK[Math.floor(r(25, i) * JUNK.length)];
        if (r(26, i) < 0.4) for (let yy = 0; yy < bh; yy++) for (let xx = 0; xx < w; xx++) p.px(x + xx, y + yy, (xx + yy) & 1 ? c : RED[0]);
        else p.rect(x, y, w, bh, c);
      }
    // light: a flicker in the bursts, the split's colors glowing either side
    if (B) {
      if (g === B[0]) p.glow(cx, my, 26, RED[5], 0.4);
      p.glow(cx - split * 4, my, 18, SPLIT[0], 0.18 * k);
      p.glow(cx + split * 4, my, 18, SPLIT[1], 0.18 * k);
    }
  }
  // dead pixels thrown off by each burst, drifting and blinking out; the collapse throws the most
  function deadPixels(p, g) {
    for (const [a, b, kk] of BURSTS) {
      const age = g - a;
      if (age < 0 || age > b - a + 10) continue;
      const fig = figureAt(a), y0 = fig === body ? cut : fig.y;
      for (let i = 0; i < 10 * kk + (a === COLLAPSE ? 10 : 0); i++) {
        const life = 4 + Math.floor(rand(S, a, i) * 6), at = Math.floor(rand(S, a, i, 1) * (b - a + 1)), q = age - at;
        if (q < 0 || q > life || (q > life / 2 && q & 1)) continue;
        const x0 = fig.x + rand(S, a, i, 2) * fig.w, y = y0 + rand(S, a, i, 3) * -y0, side = rand(S, a, i, 4) < 0.5 ? -1 : 1;
        p.px(x0 + side * q * (1 + rand(S, a, i, 5) * 2), y - q * 0.5, [RED[6], SPLIT[0], SPLIT[1]][i % 3]);
      }
    }
  }
  // the scan bar, stuck: it twitches up a pixel and drops back, and flickers out in the bursts
  // At RETRY it climbs a few rows as if to go on, and the burst knocks it back.
  function jamBar(p, g, w) {
    const retry = g >= RETRY && g < RETRY + 4 ? 3 * (g - RETRY + 1) : 0;
    if (g >= COLLAPSE || (!retry && (g % 4 === 3 || (burstOf(g) && rand(S, g, 71) < 0.3)))) return;
    const y = jamY - retry - (g % 3 === 1 ? 1 : 0);
    p.line(-w - 2, y, w + 2, y, (u) => (Math.abs(u - 0.5) < 0.35 ? WHITE : C[5]));
    p.line(-w, y + 1, w, y + 1, C[4], 0.6);
    p.glowLine(-w, y, w, y, 6, C[5], 0.6);
  }

  return {
    update(dt) {
      t += dt;
      // the guide: motes drawn in to the spot along the floor
      if (t < SLAM && R.chance(0.5)) {
        const s = R.sign(), D = R.range(18, 40), T = R.range(0.15, 0.25), v = (D * 3) / (Math.exp(3 * T) - 1);
        ps.spawn(P.STREAK, s * D, -R.range(0, 3), -s * v, 0, T, R.chance(0.5) ? C[5] : C[4]);
      }
      if (!slammed && t >= SLAM) {
        slammed = true;
        lights.add(0, -28, 64, C[4], 1, 0.5);
        lights.add(0, -52, 80, C[5], 1.1, 0.4);
        lights.add(0, -9, 24, WHITE, 0.9, 0.12);
        for (let i = 0; i < 40; i++) {
          const s = R.sign(), sp = R.range(60, 135);
          ps.spawn(P.SPARK, s * R.range(0, 6), -1, s * sp, -R.range(20, 140), R.range(0.25, 0.7));
        }
        for (let i = 0; i < 12; i++) ps.spawn(P.STAR, R.range(-BW, BW), -R.range(2, 40), R.range(-20, 20), -R.range(20, 70), R.range(0.5, 1), R.pick([WHITE, C[5]]), R.range(0.8, 1.8));
        for (let i = 0; i < 8; i++) {
          const s = R.sign();
          ps.spawn(P.DUST, s * R.range(4, 10), -1, s * R.range(30, 80), -R.range(3, 10), R.range(0.4, 0.7), C[2], R.range(1.5, 3));
        }
      }
      if (!failing()) {
        // the scan bar spits sparks sideways as it climbs
        if (t > WRITE0 && t < DONE && R.chance(0.45)) {
          const y = scanY(t), s = R.sign();
          ps.spawn(P.SPARK, s * R.range(6, 11), y, s * R.range(40, 140), R.range(-60, 10), R.range(0.15, 0.35));
        }
        // motes rise inside the beam while it stands
        if (t > SLAM && t < LIFT + 0.2 && R.chance(0.6)) ps.spawn(P.STAR, R.range(-1.3, 1.3) * BW, -R.range(0, 90), R.range(-6, 6), -R.range(30, 90), R.range(0.4, 0.9), R.pick([WHITE, C[5], C[5], C[4]]), R.chance(0.3) ? R.range(1, 1.8) : 0.6);
      } else {
        const g = frameOf(), B = burstOf(g);
        if (!jammed) {
          // the jam: a flash and sparks thrown off both ends of the stuck bar
          jammed = true;
          lights.add(0, jamY, 48, C[5], 1.2, 0.35);
          for (let i = 0; i < 26; i++) {
            const s = R.sign();
            ps.spawn(P.SPARK, s * R.range(8, 14), jamY, s * R.range(60, 170), R.range(-90, 20), R.range(0.2, 0.45));
          }
          for (let i = 0; i < 6; i++) ps.spawn(P.STAR, R.range(-BW, BW), jamY - R.range(0, 6), R.range(-30, 30), -R.range(10, 50), R.range(0.3, 0.6), R.pick([WHITE, C[5]]), R.range(0.8, 1.6));
        }
        if (g < COLLAPSE) {
          if (R.chance(0.25 + (B ? 0.5 * B[2] : 0))) {
            const s = R.sign();
            ps.spawn(P.SPARK, s * R.range(8, 13), jamY, s * R.range(40, 140), R.range(-70, 10), R.range(0.12, 0.3));
          }
          if (R.chance(0.45)) ps.spawn(P.STAR, R.range(-1.2, 1.2) * BW, -R.range(0, 90), R.range(-6, 6), -R.range(30, 90), R.range(0.3, 0.7), R.pick([WHITE, C[5], C[4]]), 0.6);
        } else if (!collapsed) {
          // the collapse: the body's pixels thrown sideways, one last flash
          collapsed = true;
          const fig = figureAt(g), y0 = fig === body ? cut : fig.y;
          lights.add(0, y0 / 2, 52, C[5], 1, 0.3);
          for (let i = 0; i < 30; i++) {
            const s = R.sign();
            ps.spawn(P.SPARK, fig.x + R.range(0, fig.w), R.range(y0, 0), s * R.range(60, 160), R.range(-40, 20), R.range(0.15, 0.4));
          }
        }
      }
      ps.update(dt);
      lights.update(dt);
    },
    // the runtime calls drawBack(p, t, o, shaft): t and o are the effect's own here
    drawBack(p, _t, _o, shaft = p) {
      if (!failing()) return beamBack(p, shaft, width(t), smooth(WRITE0 - 0.05, WRITE0 + 0.1, t) * (1 - smooth(DONE, LIFT, t)));
      const g = frameOf();
      if (g >= GONE || BEAM_OFF.has(g)) return;
      const undo = [corrupt(p, redK(g)), corrupt(shaft, redK(g), beamTear(g), beamOff(g))];
      // folded to a thread just before it goes
      if (g >= GONE - 3) {
        shaft.line(0, TOPY, 0, -1, C[5]);
        p.glow(0, -5, 8, C[5], 0.4);
      } else beamBack(p, shaft, failWidth(g), 1);
      for (const f of undo) f();
    },
    draw(p) {
      const w = width(t);
      if (!failing()) {
        floorRings(p, w);
        // the character, written in from the feet: each row lands white, then cools to its own colors
        if (t >= WRITE0) {
          const sy = scanY(t), fr = Math.floor(t * 30);
          for (const b of body.list) {
            const t0 = rowT(b.my), age = t - t0;
            if (age < 0) continue;
            const glitch = age < 0.12 && rand(b.my, fr, 9) < 0.3 ? (rand(b.my, fr, 4) < 0.5 ? -2 : 2) : 0;
            const c = age < 0.05 ? WHITE : age < 0.14 ? C[5] : age < 0.3 ? mix(b.c, C[5], 0.5 * (1 - (age - 0.14) / 0.16)) : b.c;
            p.px(b.x + glitch, b.y, b.edge && age < 0.3 ? C[6] : c);
          }
          p.line(-w - 2, sy, w + 2, sy, (u) => (Math.abs(u - 0.5) < 0.35 ? WHITE : C[5]));
          p.line(-w, sy + 1, w, sy + 1, C[4], 0.6);
          p.glowLine(-w, sy, w, sy, 6, C[5], 0.6);
        }
        ps.draw(p);
        lights.draw(p);
        return;
      }
      const g = frameOf();
      let undo = corrupt(p, redK(g));
      floorRings(p, w);
      undo();
      drawFigure(p, g);
      deadPixels(p, g);
      undo = corrupt(p, redK(g));
      if (!BEAM_OFF.has(g)) jamBar(p, g, failWidth(g));
      ps.draw(p);
      lights.draw(p);
      undo();
    },
  };
}
