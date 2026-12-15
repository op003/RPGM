// Plush flame: the blue fire burning off the sister's left eye in her close-up (plush-sketch, Map036 event 6), played on
// top of the sketch. It is Frost breath (src/fx/ice/frost-breath.js from pixelfx 0.3.0, MIT; its soft puffs and its
// streaks with a hot head and a cool tail follow Sprite Fusion's pixel art VFX), at the user's asking ("参考 Frost breath
// 这个 pixelfx 动画的效果来绘制"), its recipe and its colours kept, with these changes:
//  - It burns off the whole eye, not out of one mouth ("原图实际上是整个左眼都燃烧起来了，所以需要把发射源扩大成整个
//    眼睛"): the jets stand along the eye as the user drew it in red (its upper lid and its iris, EYE), each a cone of the
//    template's, all blowing up and to the right the way the flame streams off her eye in the picture (ANGLE); the cones
//    are added up softly (Crimson flame's way) so they meet without a crease, and the puffs, motes, streaks and sparks
//    leave from anywhere along the eye. (One mouth, a white-hot slit or a point on the lid, was tried first.)
//  - It rises as it slows (fire, not cold air): no floor holds the puffs down.
//  - It burns at half the template's speed ("火焰燃烧速度太快了"): its 1.2 second loop is drawn over 2.4.
//  - Only the burning is kept ("把里面的冰晶粒子效果删掉，只需要燃烧效果"): the template's snow, its wind streaks, its
//    tumbling ice crystals and the flickering jets off its mouth are gone (the jets, short bright lines off the iris,
//    read as crystals in the pupil); the puffs leave from the upper lid only, a little way out of the eye; the lit caps
//    of the puffs are pale blue, not white (white read as a blot: "还有一团奇怪的白点").
//  - It rises like fire ("这里应该会受到热升流的效果，还有向上的升力"): each cone leaves the eye low (ANGLE) and bends
//    upwards as it goes (BEND), so its far end climbs almost straight up; the puffs are carried up (LIFT) as they slow.
//    (Straight cones streaming up and to the right were tried first.)
//  - Many cones over one eye add up: drawn with the template's colours their hearts made a white wall over the eye. The
//    gust here never goes white (pale blue at its densest), is a little more see-through, and thickens over the first
//    RAMP of each cone rather than the template's 0.08, so the eye shows through where the fire leaves it.
import { fit, cycle, fly, tileFbm, clamp, TAU, mix, rand } from "../vendor/src/core/index.js";

export const meta = {
  name: "Plush flame",
  desc: "Blue fire burning slowly off a whole eye, leaving it low and to the right and bending upwards as hot air does: its body churns, puffs billow out, swell and rise.",
  tags: ["fire", "eye", "blue", "cg", "directional", "loop"],
  // the cones off the eye, bending up, with room for their glow; the origin is the middle of the eye
  size: [300, 290],
  origin: [60, 250],
  duration: 2.4,
  loop: true,
  fps: 30,
  bg: "dark",
  // the template's colours; its cones opened a little (0.21 -> 0.3), as the flame fans off her eye in the picture
  options: { palette: ["#151a3d", "#212f6b", "#2c58aa", "#3a8bd8", "#62c8f4", "#a6ecff", "#dcfbff", "#ffffff"], spread: 0.3, power: 1, seed: 11 },
};

const [W, H] = meta.size, [OX, OY] = meta.origin;
// the template's loop, and how much slower than the template this one burns
const D = 1.2, SLOW = D / meta.duration;
// the way the fire leaves the eye: a little up and to the right (about 23 degrees); the bend then turns it upwards, to
// about 70 degrees at its far end, so on the whole it streams towards the bow over her eye as in the picture
const ANGLE = -0.4, UX = Math.cos(ANGLE), UY = Math.sin(ANGLE);
// how far the middle of a cone climbs off its straight line, as a share of its reach, by its far end (it goes as the
// square of the way along, so the cone keeps turning upwards)
const BEND = 0.55;
// the puffs are carried up as they slow (the template's cold air sank 9; this is hot air, buoyant)
const LIFT = -110;
// the puffs, a little denser than the template's (its cold air was faint over the grey sketch)
const BOOST = 1.15;
// how far along a cone it takes to thicken (the template's 0.08), and how strongly its heart shows (the template's 0.35)
const RAMP = 0.15, HEART = 0.2;
// The eye, as the user drew it in red over the game (docs/props/plush-hug-sketch/user_eye_redline.png): points along its
// upper lid and its iris, 7 screen pixels apart, in this effect's pixels (half a screen pixel's scale) from its middle.
// The sketch draws the eye itself; these are only where the fire leaves it.
const EYE = [[-19.5, -2.5], [-16, -3.5], [-12.5, -3.5], [-11.5, 0], [-10, 3.5], [-9, -4], [-7.5, 6], [-5.5, -4], [-4, 6.5],
  [-2, -4], [-0.5, 6.5], [1.5, -3.5], [3, 0], [3, 3.5], [5, -3.5], [8.5, -3.5], [12, -2.5], [15.5, -2], [19, -1.5]];
// how far a jet blows (the template's 170, a little shorter, as there are many), how wide its mouth is, how far it leans
const LEN = 125, BASE = 2.5, LEAN = 0.1;
// the puffs leave from the upper lid only (its points of EYE: y < -1), this far out along their way
const LID = 4;

// a puff of fire: a soft body, a denser core sitting low, a lit cap while it's young, a haze of light
function puff(p, C, x, y, r, a, k, front) {
  const body = front ? C[5] : C[4], cap = C[6], soft = (q) => (d) => q * (1 - d * d);
  p.disc(x, y, r, body, soft(Math.min(0.95, a * 0.6 * BOOST)));
  p.disc(x + r * 0.06, y + r * 0.12, r * 0.68, mix(body, C[3], 0.3), soft(Math.min(0.95, a * 0.5 * BOOST)));
  if (k < 0.55) p.disc(x - r * 0.25, y - r * 0.3, r * 0.5, cap, soft(a * 0.7 * (1 - k / 0.55)));
  p.glow(x, y, r * 1.7, C[4], 0.1 * a);
}

// the jets: one at each point of the eye, leaning a little their own way, reaching their own length
function jetsOf(S) {
  return EYE.map(([x, y], i) => {
    const th = ANGLE + (rand(S, i, 1) - 0.5) * 2 * LEAN, f = rand(S, i, 2);
    // the outer side of the eye (along the way the fire blows) reaches further
    const along = (x * UX + y * UY) / 20;
    return { x, y, ux: Math.cos(th), uy: Math.sin(th), reach: LEN * (0.85 + 0.15 * along) * (0.85 + 0.3 * f) };
  });
}

// The cones of all the jets, together, worked out once: how much gust a pixel can hold (its edge), and how much of a
// jet's heart it is. One cone is the template's: wide at the far end, nothing past it, densest down its middle near the
// mouth. The strongest cone wins, softly (a soft maximum), so that cones meet without a crease or a white-out.
function conesOf(jets, spread) {
  const edge = new Float32Array(W * H), heart = new Float32Array(W * H), sp = Math.tan(spread) * 1.08;
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const x = i - OX + 0.5, y = j - OY + 0.5;
      let sum = 0, hot = 0;
      for (const c of jets) {
        const dx = x - c.x, dy = y - c.y, along = dx * c.ux + dy * c.uy, u = along / c.reach;
        if (u <= 0 || u >= 1) continue;
        // the template's cone sagged a little (cold air); this one bends up, to the left of the way it blows, BEND of its
        // reach by its far end
        const across = dy * c.ux - dx * c.uy + BEND * c.reach * u * u, v = across / (BASE + along * sp);
        if (v * v >= 1) continue;
        sum += ((1 - v * v) * (u < RAMP ? u / RAMP : 1) * (1 - u) ** 0.8) ** 4;
        hot = Math.max(hot, (1 - Math.abs(v)) * (1 - u) ** 1.5);
      }
      edge[j * W + i] = sum ** 0.25;
      heart[j * W + i] = hot;
    }
  return [edge, heart];
}

export function create(o) {
  const C = fit(o.palette, 8), S = o.seed, sp = o.spread, jets = jetsOf(S), [edge, heart] = conesOf(jets, sp);
  // where along the eye a puff leaves (a point of the upper lid, LID out along its way), and which way: the template's
  // launch, from that jet
  const lid = jets.filter((j) => j.y < -1).map((j) => ({ ...j, x: j.x + LID * j.ux, y: j.y + LID * j.uy }));
  const from = (r) => lid[Math.floor(r.next() * lid.length)];
  const launch = (r, j, lo, hi, wide) => {
    const th = Math.atan2(j.uy, j.ux) + r.range(-wide, wide), v = r.range(lo, hi) * o.power;
    return [v * Math.cos(th), v * Math.sin(th)];
  };

  // the body of the fire, streaming off the eye. The noise runs along the way the fire blows and scrolls exactly one
  // tile per loop, so it never seams.
  function gust(p, t) {
    const ph = t / D;
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const e = edge[j * W + i];
        if (e <= 0) continue;
        // the noise flows along the bent way the fire goes
        const x = i - OX + 0.5, y = j - OY + 0.5, al = x * UX + y * UY, ac = y * UX - x * UY + BEND * Math.max(0, al) ** 2 / LEN;
        const n = tileFbm(al * 0.055 - ph * 10, ac * 0.15 + 7, 10, 0, S, 2);
        const d = clamp(0.5 + n * 1.3 + heart[j * W + i] * HEART) * e;
        if (d < 0.08) continue;
        const lx = i - OX, ly = j - OY;
        p.blendPx(p.cellX(lx, ly), p.cellY(lx, ly), d > 0.75 ? C[6] : d > 0.52 ? C[5] : d > 0.3 ? C[4] : C[3], Math.min(0.7, d * 0.85) * clamp((d - 0.08) / 0.3));
        if (d > 0.3) p.light(lx, ly, C[5], 0.15 * d);
      }
  }

  function back(p, t) {
    gust(p, t);
    // the big slow billows behind
    cycle(t, D, 14, S, (g) => g.range(1, 1.25), (age, life, r) => {
      const j = from(r), [vx, vy] = launch(r, j, 170, 230, sp), [x, y] = fly(j.x + r.range(-1, 1), j.y + r.range(-1, 1), vx, vy, age, LIFT, 1.4);
      // (born bigger and fading in more slowly than the template's: a newborn 2 pixel puff by the eye read as a speck)
      const k = age / life, rad = 3.5 + 10.5 * Math.pow(k, 0.75);
      puff(p, C, x, y, rad, 0.75 * Math.pow(1 - k, 1.2) * Math.min(1, age / 0.15), k, false);
    });
  }

  function front(p, t) {
    const ph = t / D, fl = 0.85 + 0.15 * Math.sin(ph * TAU * 3);
    // light up the bending fire, and the eye alight
    const at = (a) => { const c = BEND * a * a / LEN; return [a * UX + c * UY, a * UY - c * UX]; };
    const [ax, ay] = at(50), [bx, by] = at(100), [mx, my] = at(60);
    p.glowLine(0, 0, ax, ay, 22, C[4], 0.22);
    p.glowLine(ax, ay, bx, by, 26, C[4], 0.18);
    p.glowLine(0, 0, at(40)[0], at(40)[1], 9, C[6], 0.28);
    p.glow(mx, my, 44, C[3], 0.16);
    p.glow(0, 0, 16, C[5], 0.3 * fl);
    // brighter puffs in front, smaller and quicker
    cycle(t, D, 12, S + 1, (g) => g.range(0.7, 0.95), (age, life, r) => {
      const j = from(r), [vx, vy] = launch(r, j, 190, 260, sp * 0.8), [x, y] = fly(j.x + r.range(-1, 1), j.y + r.range(-1, 1), vx, vy, age, LIFT, 1.6);
      const k = age / life, rad = 3 + 6.5 * Math.pow(k, 0.7);
      puff(p, C, x, y, rad, 0.85 * Math.pow(1 - k, 1.3) * Math.min(1, age / 0.15), k, true);
    });
  }

  return {
    update() {},
    draw(p, time) {
      const t = (time * SLOW) % D;
      back(p, t);
      front(p, t);
    },
  };
}

// for previews: the whole fire at a time
export function draw(p, time, o) { create(o).draw(p, time); }
