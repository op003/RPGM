// Elixir Rubrum (红髓液, Map051 event 2's reward): Potion (pixelfx 0.3.0, src/fx/pickups/potion.js, MIT; its bubbles follow
// Sprite Fusion's open-source bubbles, MIT, Hugo Duprez) made the game's icon 532. The bottle is the icon's own pixels: the
// cork, the milky glass and its outline, read nearest-neighbour as the bottle rocks, and outlined again so the outline
// stays whole. The red marrow inside is drawn: its surface stays level in the world and lags behind the rock, waves run on
// it, a band of light under the skin as the icon has it, deeper reds below, bubbles rising and popping, light through
// the glass, wisps curling off the cork. It hangs at the origin (the middle of the bottle), no floor under it. A 2.4 s loop.
import { fit, clamp, cycle, lerp, mix, TAU, WHITE, hex } from "../vendor/src/core/index.js";
import { Layer, glint } from "../vendor/src/fx/pickups/_lib.js";

// icon 532, rows 1 to 29 (outline 0, cork 6 8 b, glass 7 a c d, the liquid 1 2 3 4 5 9)
const ICON = [
  "..............0000..............",
  ".............0bbb80.............",
  "............0bbbbb80............",
  "............068bb860............",
  "...........0066666600...........",
  "...........0dca777ac0...........",
  "...........0dddddddc0...........",
  "...........0acddddca0...........",
  "............07aaa770............",
  "............0dcccca0............",
  "............0dcccca0............",
  "............0dcccca0............",
  "...........0dcccca770...........",
  "..........0dccaa77ac70..........",
  ".........0ddddddccccca0.........",
  "........0dcdddddddcccca0........",
  ".......0dcc4359995334cca0.......",
  "......0ac43599534444334c70......",
  "......0c4595344444433334a0......",
  "......0c2359534443359532a0......",
  "......0a2243599999953422a0......",
  "......07122222222222222170......",
  ".......0a22222222222222a0.......",
  ".......071222222222222170.......",
  "........0a221111111122a0........",
  "........0721111111111270........",
  ".........0a2111111112a0.........",
  "..........07acdddcca70..........",
  "...........0000000000...........",
];
const ROW0 = 1, AXIS = 16, PIVOT = 20; // the icon's first row here, its middle column line, the row it rocks about
const GLASS = { 6: "#c47337", 7: "#bc8488", 8: "#fb9242", a: "#cab6b1", b: "#ffb35c", c: "#e5d9cf", d: "#fffff3" };
const GL = Object.fromEntries(Object.entries(GLASS).map(([k, v]) => [k, hex(v)]));
const INK = hex("#2d0b35"), LIQ = "123459";
// icon 532's red marrow, dark to bright: its 1 2 3 5 9 under a shadow step and over a near-white
export const RUBRUM = ["#2d0b35", "#5e0020", "#9a0032", "#d0002e", "#ff0018", "#ff5246", "#ff8a71", "#fff0e6"];

export const meta = {
  name: "Elixir Rubrum",
  desc: "The game's red marrow potion (icon 532) rocks in the air: the liquid sloshes level behind the rock, waves run on it, bubbles rise and pop, light glows through the glass, red wisps curl off the cork.",
  size: [56, 84],
  origin: [28, 52],
  duration: 2.4,
  loop: true,
  fps: 30,
  options: { palette: RUBRUM, seed: 5 },
};

const D = meta.duration, L = new Layer(40, 44);
// the icon's code at a column and row of it ('.' outside)
const code = (col, row) => (ICON[row - ROW0] ?? "")[col] ?? ".";
// the inside of the bulb, where the liquid can be: the icon's liquid, and the two glass rows over it it can slosh up to
const cavity = (col, row) => LIQ.includes(code(col, row)) || ((row === 15 || row === 16) && Math.abs(col + 0.5 - AXIS) < row - 10.5);
// low in the bulb the icon shades the liquid by the glass a step apart: beyond these distances from the axis, by row
const WALL = { 22: 7, 24: 6, 25: 4, 26: 5, 27: 4 };
// the level of the liquid's surface, as a row of the upright icon: where its skin sits
const LEVEL = 17;

const pose = (ph) => ({ y: -1.4 * Math.sin(ph * TAU), tilt: 0.085 * Math.sin(ph * TAU + 0.4) });
// the surface, px below the level at x (from the bottle's axis, world): it lags behind the rock, waves run along it
const surface = (x, ph) => 0.16 * Math.sin(ph * TAU - 0.9) * x + 0.4 * Math.sin(x * 0.8 + ph * TAU * 3);
// the top of the glass (the mouth, row 6) and the rows of the cork above it; where the surface is, filled to level (0..1)
export const MOUTH = 6 - PIVOT;
export const levelAt = (level, cy) => cy + (lerp(28.4, LEVEL, level) - PIVOT);
const CORK_ROWS = 5;

/**
 * The bottle at clock t. ctl changes it from the full, corked, rocking potion (none given: Elixir Elixir Rubrum itself) to
 * the empty bottle being filled (Elixir bottle): level (how full, 0..1), slosh (how much its surface waves), chop (extra
 * choppy waves while liquid pours in), stone (the ramp of what has not turned yet) and front (a world height: below it the
 * liquid is red marrow, above it stone, a bright band at it), cork (false: none) and corkDy (px above its seat), pour
 * ({ x, w, y1, solid }: a stream down the neck to y1; solid: the neck packed full), boil (0..1, more bubbles), bubbles (0..1 of the usual ones), scale and flash
 * (the bottle popping into sight: its size, how white).
 */
function bottle(p, C, t, ph, cy, tilt, ctl = {}) {
  const ct = Math.cos(tilt), st = Math.sin(tilt), y0 = Math.floor(cy) - 22 - Math.ceil(ctl.corkDy ? -ctl.corkDy : 0), y1 = Math.floor(cy) + 14;
  const level = ctl.level ?? 1, slosh = ctl.slosh ?? 1, chop = ctl.chop ?? 0, CS = ctl.stone, front = ctl.front, sc = ctl.scale ?? 1, flash = ctl.flash ?? 0;
  const corked = ctl.cork ?? true, corkDy = ctl.corkDy ?? 0, pour = ctl.pour, empty = ctl.level !== undefined && ctl.level < 1;
  // the world height of the level (the liquid keeps its volume as the bottle turns about the pivot)
  const lev = levelAt(level, cy);
  const wave = (x) => surface(x, ph) * slosh + chop * (0.9 * Math.sin(x * 1.7 + t * 23) + 0.6 * Math.sin(x * 2.9 - t * 31));
  L.begin(-20, y0);
  L.fill(-20, y0, 19, y1, (px, py) => {
    // into the upright icon: turn back about the pivot
    const wx = px, wy = py - cy, fx = (wx * ct + wy * st) / sc, fy = (-wx * st + wy * ct) / sc, col = Math.floor(fx + AXIS), row = Math.floor(fy + PIVOT);
    let k = row > CORK_ROWS ? code(col, row) : ".";
    if (k === "." || k === "0") {
      // the cork, seated or dropping in
      if (!corked) return 0;
      const rc = Math.floor(fy - corkDy + PIVOT), kc = rc <= CORK_ROWS ? code(col, rc) : ".";
      return kc === "." || kc === "0" ? 0 : lit(GL[kc]);
    }
    // a stream poured down the neck and through the empty glass to the surface
    // (pour.solid: the neck jammed full of it, dense, lit down its left, dark down its right)
    const sd = pour ? wx - pour.x : 0, S = CS ?? C;
    const stream = pour && Math.abs(sd) < pour.w && py < pour.y1 ? (pour.solid ? S[sd < 1.2 - pour.w ? 5 : sd > pour.w - 1.2 ? 2 : 3] : S[Math.abs(sd) < pour.w * 0.45 ? 5 : 4]) : 0;
    if (!cavity(col, row) || level <= 0) return stream ? lit(stream) : empty && cavity(col, row) ? see(emptyGlass(col, row)) : lit(GL[k]);
    // in the bulb: liquid below the sloshing surface, glass above it
    const depth = py - lev - wave(wx);
    if (depth < 0) return stream ? lit(stream) : empty ? see(emptyGlass(col, row)) : lit(LIQ.includes(k) ? (fx < -3 ? GL.d : GL.c) : GL[k]);
    // still stone above the front, red marrow below it, and where it turns a bright seam
    const R = CS && py < front ? CS : C;
    if (CS && Math.abs(py - front) < 0.7) return lit(R[6]);
    const wall = Math.abs(fx) > (WALL[row] ?? 99);
    if (depth < 1) return lit(Math.abs(wx + 0.5) < 1.6 ? R[6] : Math.abs(wx + 0.5) < 3.2 ? R[5] : R[4]);
    if (depth < 4.8) {
      // the band of light under the skin, a wave of brighter red running through it
      const w = 3.4 + 0.7 * Math.sin(wx * 0.7 - ph * TAU * 2);
      if (Math.abs(depth - w) < 0.45) return lit(Math.abs(wx) < 3 ? R[6] : R[5]);
      return lit(depth < 2 && wx < -2 && wx > -6 ? R[5] : R[4]);
    }
    if (depth < 7.8) return lit(wall ? R[2] : R[3]);
    return lit(wall ? R[3] : R[2]);
  });
  L.outline(flash > 0 ? mix(INK, WHITE, flash * 0.6) : INK);
  // the stream runs in through the mouth: no outline across it
  if (pour) for (let x = Math.floor(pour.x - pour.w); x <= pour.x + pour.w; x++) for (let y = Math.floor(cy + MOUTH) - 2; y < cy + MOUTH; y++) if (L.get(x, y) >>> 0 === INK >>> 0) L.set(x, y, 0);
  const clear = [];
  if (empty) {
    const f = L.f;
    for (let i = 0; i < f.color.length; i++) if (f.color[i] >>> 0 === SEE >>> 0) (f.color[i] = 0), clear.push([(i % f.w) + f.ox, Math.floor(i / f.w) + f.oy]);
  }
  L.draw(p);
  // milky, half see-through glass: a streak of light down it, the bottom of the bulb a shade darker
  for (const [x, y] of clear) {
    const fx = x / sc, fy = (y - cy) / sc, streak = Math.abs(fx + 2.3) < 0.6 && fy < 3, low = fy > 4.5;
    p.blend(x, y, mix(streak ? GL.d : low ? GL.a : GL.c, WHITE, flash), (streak ? 0.85 : low ? 0.6 : 0.5) + 0.5 * flash);
  }
  function lit(c) {
    return flash > 0 ? mix(c, WHITE, flash) : c;
  }
  function see(c) {
    return c === SEE ? SEE : lit(c);
  }
  if (level <= 0) return;
  // bubbles rising through the liquid and popping at its surface; boiling, many more of them, faster
  const bubbles = ctl.bubbles ?? 1, boil = ctl.boil ?? 0;
  const bubble = (age, life, r, i, n, speed) => {
    if (i >= n) return;
    const x0 = r.range(-5, 5), r0 = r.range(0.6, 1.7), vy = r.range(6, 10) * speed;
    const x = x0 + Math.sin(age * r.range(5, 9) + r.range(0, TAU)) * 0.7, y = cy + 6.5 - vy * age, ph2 = (t + age) / D;
    const top = lev + surface(x, ph2) * slosh, R = CS && y < front ? CS : C;
    if (y > top + 0.8) {
      const rr = r0 * (0.7 + 0.5 * (age / life));
      if (Math.hypot(x, y - cy - 1.5) > 7) return;
      if (rr < 0.95) p.px(x, y, R[6]);
      else {
        p.px(x, y, R[3]), p.px(x + 1, y, R[6]), p.px(x, y - 1, WHITE), p.px(x + 1, y - 1, R[6]);
        if (rr > 1.4) p.px(x - 1, y, R[5]), p.px(x, y + 1, R[4]);
      }
      p.glow(x + 0.5, y, 3, R[6], 0.1);
    } else {
      // the pop: a little arc of light and two flecks thrown up
      const k = clamp((top + 0.8 - y) / 3);
      if (k >= 1) return;
      for (let a = Math.PI; a < TAU; a += 0.6) p.dot(x + Math.cos(a) * (1 + k * 2), top - 0.5 + Math.sin(a) * (1 + k * 2) * 0.5, k < 0.5 ? WHITE : R[6], 1.2 - k);
      p.dot(x - 1, top - 1.5 - k * 3, R[6], 1 - k), p.dot(x + 1.5, top - 2 - k * 4, WHITE, 1 - k);
    }
  };
  cycle(t, D, 9, 17, (g) => g.range(0.7, 1.2), (age, life, r, i) => bubble(age, life, r, i, Math.round(9 * bubbles), 1));
  if (boil > 0) cycle(t, D / 3, 12, 29, (g) => g.range(0.3, 0.55), (age, life, r, i) => bubble(age, life, r, i, Math.round(12 * boil), 1.9));
}
// the bulb with nothing in it: milky glass half see-through, a lit edge down its left and a streak beside it, a shade on its
// right and low down (SEE marks it in the layer; it is laid on after the outline is drawn round the whole bottle)
const SEE = hex("#010203");
/** Whether (x, y) (the bottle upright, its middle at height cy) is the clear inside of its empty bulb, not its glass. */
export const clearAt = (x, y, cy = 0) => {
  const col = Math.floor(x + AXIS), row = Math.floor(y - cy + PIVOT);
  return cavity(col, row) && emptyGlass(col, row) === SEE;
};
const emptyGlass = (col, row) => (!cavity(col - 1, row) || !cavity(col - 2, row) ? GL.d : !cavity(col + 1, row) || !cavity(col, row + 1) ? GL.a : SEE);

export function drawBack(p, t, o, ctl = {}) {
  const C = fit(o.palette, 8), ph = t / D, y = pose(ph).y * (ctl.rock ?? 1) + (ctl.dy ?? 0), cork = y - PIVOT + ROW0 - 0.5, wisps = ctl.wisps ?? 1;
  if (wisps <= 0) return;
  // wisps curling up off the cork: thin trails of light that sway wider as they rise and fade
  cycle(t, D, 6, o.seed + 1, (g) => g.range(1.2, 1.8), (age, life, r) => {
    const side = r.sign(), f = r.range(3, 4.5), ph0 = r.range(0, TAU), vy = r.range(10, 14), x0 = r.range(-1, 1);
    const at = (a) => [x0 + Math.sin(a * f + ph0) * (0.8 + a * 3) * side, cork - 1 - a * vy];
    for (let i = 0; i < 9; i++) {
      const a = age - i * 0.04;
      if (a < 0) break;
      const [x, yy] = at(a), k = (1 - a / life) * Math.min(1, a / 0.15) * (1 - i / 9) * wisps;
      p.dot(x, yy, i === 0 ? C[7] : i < 3 ? C[6] : C[5], k * 1.3);
      if (i === 0) p.glow(x, yy, 4, C[5], 0.3 * k);
    }
  });
}

/** The potion at clock t; ctl as for bottle, plus rock (how much it rocks), dy (px it is pushed down), glow (its light) and glint (0: none). */
export function draw(p, t, o, ctl = {}) {
  const C = fit(o.palette, 8), ph = t / D, at = pose(ph), rock = ctl.rock ?? 1, y = at.y * rock + (ctl.dy ?? 0), tilt = at.tilt * rock, glow = ctl.glow ?? 1;
  // the marrow glows through the glass
  p.glow(0, y + 1, 26, C[4], 0.1 * glow);
  bottle(p, C, t, ph, y, tilt, ctl);
  p.glow(0, y - 1, 8, C[5], (0.1 + 0.05 * Math.sin(ph * TAU * 2)) * glow);
  // a glint on the glass now and then
  const g = ((ph + 0.2) % 0.5) / 0.5;
  if (g < 0.16 && (ctl.glint ?? 1) > 0) glint(p, -6, y - 2, 2.6 * Math.sin((g / 0.16) * Math.PI), WHITE, 0.4);
}

// a pure function of time: nothing to step; the clock on whole frames of the loop
const N = Math.round(D * meta.fps), clock = (t) => (Math.round(t * meta.fps) % N) / meta.fps;
export function create() {
  return { update() {}, drawBack: (p, t, o) => drawBack(p, clock(t), o), draw: (p, t, o) => draw(p, clock(t), o) };
}
