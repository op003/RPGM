// Priestess gate: what stands over the floor while Priestess sigil lies on it, on the same clock. Columns of light climb out of the circle
// with dust glittering in them, and the floor trembles, bursts, and the gate
// comes up out of it as Summon rise's brute does, in two heaves with a sag between: the roof and spires break through first, the earth
// sliding off them, and then the rest shoulders up and stops dead. It is lit from below in the circle's light the whole way. The
// gate is the game's own sprite (o.actor), pixel for pixel, so the game can swap in the real one the moment this stops drawing it.
// The dust, rubble and grit fly across the floor plane, each piece with its own row to land on. Up to the pop the circle is on the floor.
import { Particles, Lights, P, B, Rng, clamp, seg, smooth, ease, rand, TAU, WHITE, hex, red, green, blue, rgb, sparkle } from "../vendor/src/core/index.js";
import { GroundBits } from "./freeze.js";
import { SY, CY, RO, BREAK, HEAVE, ARRIVE, SHUT, POP, END, lookOf } from "./priestess-sigil.js";

// from here on the gate on screen is the real one
export const HANDOFF = POP + 0.3;

export const meta = {
  name: "Priestess gate",
  desc: "Columns of light climb out of a circle on the floor, which trembles and bursts, and a gate heaves up out of it in two pushes through dust and rubble, lit from below.",
  size: [400, 340],
  origin: [200, 296],
  duration: END,
  loop: false,
  fps: 30,
  options: { seed: 12, look: "fallen" },
};

const STONE = ["#17151a", "#2b282f", "#46424a", "#6b6670", "#969099"];
const DUST = hex("#8f8a96"), DUSTLIT = hex("#a3afc0");
// how much of the gate is out: two heaves with a sag between, and no overshoot, since it is a building
const rise = (t) => {
  if (t < BREAK) return 0;
  return ease.outCubic(seg(t, BREAK, BREAK + 0.4)) * 0.56 - 0.035 * Math.sin(Math.PI * seg(t, BREAK + 0.42, HEAVE + 0.06)) + ease.outCubic(seg(t, HEAVE, ARRIVE)) * 0.44;
};
// the light it comes up through: strongest at the burst, down as it stands, back for the pop and gone
const heat = (t) => smooth(BREAK - 0.1, BREAK, t) * (0.72 + 0.28 * Math.exp(-((t - BREAK) ** 2) / 0.02)) * (1 - 0.4 * smooth(ARRIVE - 0.2, ARRIVE + 0.1, t)) * (1 - smooth(POP + 0.02, HANDOFF - 0.04, t)) + 0.6 * Math.exp(-((t - POP) ** 2) / 0.006);
const STEPS = [0.14, 0.3, 0.5, 0.74];
// the columns of light: where each stands, half its width, height, strength, how late it starts, and its row on the floor
const RISE = 0.95;
const SHAFTS = [[-85, 20, 176, 0.34, 0.1, -7], [-43, 17, 221, 0.3, 0.2, -14], [3, 24, 248, 0.36, 0, -17], [48, 19, 209, 0.31, 0.25, -12], [88, 19, 162, 0.34, 0.15, -5]];

export function create(o) {
  const A = o.actor, L = lookOf(o), C = L.ramp, R = new Rng(o.seed), floor = () => Infinity;
  const ps = new Particles({ rng: R, ground: floor, sparks: [WHITE, C[6], C[5], C[4]] });
  const rocks = new GroundBits(), lights = new Lights(), done = {}, twinkles = [];
  let t = 0;
  const once = (k, at) => !done[k] && t >= at && (done[k] = true);
  // a life that ends before the effect does
  const left = (a, b) => Math.max(0.05, Math.min(R.range(a, b), END - 0.12 - t));
  // the topmost pixel of each column, to throw earth off as it rises
  const top = [];
  if (A) for (let x = 0; x < A.w; x++) for (let y = 0; y < A.h; y++) if (A.pixels[y * A.w + x]) { top.push([x, y]); break; }
  const rock = (x, row, spread, up, s0, s1) => rocks.add({ kind: B.CHUNK, x, y: row, floor: row, vx: R.range(-spread, spread), vz: R.range(-spread, spread) * SY, vy: -R.range(up * 0.55, up), g: 1, drag: 0.7, bounce: 0.3, life: left(1.2, 1.9), a: R.range(0, TAU), va: R.range(-14, 14), s: R.range(s0, s1), ramp: STONE });
  const grit = (x, row, spread, up) => rocks.add({ kind: B.SHARD, x, y: row, floor: row, vx: R.range(-spread, spread), vz: R.range(-spread, spread) * SY, vy: -R.range(up * 0.4, up), g: 1, drag: 0.8, bounce: 0, life: left(0.6, 1.2), a: R.range(0, TAU), va: R.range(-16, 16), s: R.range(1.2, 2.4), c: R.pick([STONE[2], STONE[3], STONE[3], STONE[4]]) });
  const dust = (x, row, vx, vz, life, size, delay = 0) => ps.spawn(P.DUST, x, row, vx, vz, Math.max(0.05, Math.min(life, END - 0.12 - t - delay)), R.chance(0.5) ? DUST : DUSTLIT, size * 1.2, delay);
  const roll = (n, sp, s0, s1, life) => {
    for (let i = 0; i < n; i++) {
      const a = R.range(0, TAU), ca = Math.cos(a), sa = Math.sin(a);
      dust(ca * R.range(60, 84), CY + sa * R.range(10, 34) * SY, ca * R.range(sp * 0.4, sp), sa * R.range(sp * 0.3, sp) * SY - R.range(2, 10), R.range(life * 0.7, life), R.range(s0, s1), R.range(0, 0.08));
    }
  };
  return {
    update(dt) {
      t += dt;
      // dust glitters up the columns of light, and now and then something in it catches
      const air = smooth(RISE, RISE + 0.4, t) * (1 - smooth(SHUT, POP, t));
      if (R.chance(dt * 90 * air)) {
        const a = R.range(0, TAU), d = Math.sqrt(R.next()) * RO * 0.9;
        ps.spawn(P.MOTE, Math.cos(a) * d, CY + Math.sin(a) * d * SY, R.range(-5, 5), -R.range(24, 80), left(0.8, 1.7), R.pick([C[7], C[6], C[6], C[5]]), R.range(0.5, 1));
      }
      if (R.chance(dt * 15 * air)) {
        const a = R.range(0, TAU), d = Math.sqrt(R.next()) * RO, s = { x: Math.cos(a) * d, y: CY + Math.sin(a) * d * SY - R.range(6, 150), t, life: R.range(0.3, 0.6), arm: R.int(3, 7) };
        twinkles.push(s);
      }
      for (let i = twinkles.length - 1; i >= 0; i--) if (t - twinkles[i].t > twinkles[i].life) twinkles.splice(i, 1);
      // the rumble: grit jumps on the floor and dust stirs
      if (t > BREAK - 0.45 && t < BREAK) {
        if (R.chance(dt * 34)) grit(R.range(-78, 78), CY + R.range(-20, 26) * SY, 16, 130);
        if (R.chance(dt * 7)) dust(R.range(-78, 78), CY + R.range(-16, 22) * SY, R.range(-10, 10), -R.range(3, 10), R.range(0.4, 0.7), R.range(2, 3));
      }
      if (once("break", BREAK)) {
        lights.add(0, -22, 96, C[5], 0.9, 0.5);
        lights.add(0, -6, 40, WHITE, 0.8, 0.14);
        for (let i = 0; i < 26; i++) rock(R.range(-72, 72), CY + R.range(-6, 10), 120, 340, 1.4, 3.6);
        for (let i = 0; i < 70; i++) grit(R.range(-74, 74), CY + R.range(-4, 12), 150, 300);
        roll(18, 110, 4, 7, 1.7);
        for (let i = 0; i < 30; i++) {
          const a = -Math.PI / 2 + R.range(-1.15, 1.15), sp = R.range(160, 380);
          ps.spawn(P.SPARK, R.range(-66, 66), -2, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.25, 0.6));
        }
      }
      // earth slides off it as it comes up, and dust rolls out round its feet
      const rv = rise(t) - rise(t - dt);
      if (A && t > BREAK && rv > 0) {
        if (R.chance(Math.min(0.9, rv * 150))) {
          const [x, y] = R.pick(top), ly = A.y + y + A.h * (1 - rise(t));
          if (ly < 0) rocks.add({ kind: B.SHARD, x: A.x + x, y: ly, floor: R.range(-3, 8), vx: R.range(-34, 34), vz: 0, vy: -R.range(10, 70), g: 1, drag: 0.8, bounce: 0, life: left(0.6, 1.1), a: R.range(0, TAU), va: R.range(-16, 16), s: R.range(1.2, 2.4), c: R.pick([STONE[2], STONE[3], STONE[4]]) });
        }
        if (R.chance(Math.min(0.8, rv * 60))) {
          const s = R.sign();
          dust(s * R.range(60, 80), CY + R.range(-8, 14), s * R.range(30, 80), R.range(-4, 12), R.range(1, 1.7), R.range(3.5, 6));
        }
      }
      if (once("heave", HEAVE)) {
        lights.add(0, -12, 84, C[5], 0.65, 0.4);
        for (let i = 0; i < 12; i++) rock(R.sign() * R.range(30, 74), CY + R.range(-4, 12), 90, 220, 1.2, 2.8);
        for (let i = 0; i < 26; i++) grit(R.range(-74, 74), CY + R.range(-2, 12), 110, 210);
        roll(10, 80, 3.5, 6, 1.4);
      }
      if (once("arrive", ARRIVE)) {
        lights.add(0, -8, 70, C[4], 0.5, 0.3);
        for (let i = 0; i < 16; i++) grit(R.range(-80, 80), CY + R.range(0, 14), 70, 110);
        roll(16, 96, 3, 5.5, 1.2);
      }
      // the pop as the circle goes out under the door
      if (once("pop", POP)) {
        lights.add(0, CY, 60, C[5], 0.95, 0.4);
        lights.add(0, CY, 28, WHITE, 0.9, 0.12);
        for (let i = 0; i < 26; i++) {
          const a = R.range(-Math.PI, 0), sp = R.range(90, 300);
          ps.spawn(P.SPARK, 0, CY, Math.cos(a) * sp, Math.sin(a) * sp * 0.8, R.range(0.25, 0.6));
        }
        for (let i = 0; i < 9; i++) {
          const a = R.range(0, TAU), sp = R.range(30, 110);
          ps.spawn(P.STAR, 0, CY, Math.cos(a) * sp, Math.sin(a) * sp * 0.5 - 20, R.range(0.35, 0.72), R.pick([WHITE, C[6]]), R.range(0.8, 1.8));
        }
      }
      rocks.update(dt);
      for (const b of rocks.list)
        if (b.rest && !b.dusted && b.kind === B.CHUNK) {
          b.dusted = true;
          ps.spawn(P.DUST, b.x + R.range(-1.5, 1.5), b.floor, R.sign() * R.range(6, 26), -R.range(2, 10), left(0.3, 0.6), DUST, R.range(1.2, 2.4));
        }
      ps.update(dt);
      lights.update(dt);
    },
    // the columns stand behind the gate and fade from the top down as the circle goes
    drawBack(p) {
      const fade = 1 - smooth(SHUT - 0.1, POP - 0.06, t);
      if (t < RISE || fade <= 0) return;
      const glow = L.glow, swell = 0.82 + 0.18 * Math.sin(t * 5) + 0.4 * Math.exp(-((t - BREAK) ** 2) / 0.03);
      // light goes on top of whatever is drawn, so what the gate stands in front of has to be left out by hand
      const out = A ? Math.round(A.h * (1 - rise(t))) : 0, gateUp = A && rise(t) > 0 && t < HANDOFF;
      const hidden = (px, py) => {
        const ix = Math.floor(px) - A.x, iy = Math.floor(py) - A.y - out;
        return py < 0 && ix >= 0 && iy >= 0 && ix < A.w && iy < A.h && A.pixels[iy * A.w + ix];
      };
      for (const [x, w, h, k, at, row] of SHAFTS) {
        const grow = ease.outCubic(seg(t, RISE + at, RISE + at + 0.5)), H = h * grow * (0.97 + 0.03 * Math.sin(t * 3 + x));
        if (H < 2) continue;
        p.shade(x - w, row - H, x + w, row + 3, (px, py, q) => {
          const d = (px - x) / w, across = (1 - d * d) ** 2, u = (row - py) / H;
          if (u < 0 || u > 1 || (gateUp && hidden(px, py))) return;
          q.l = glow;
          q.k = k * swell * fade * across * (1 - u) ** 1.5 * smooth(0, 0.05, u);
        });
      }
    },
    draw(p) {
      const up = rise(t);
      if (A && up > 0 && t < HANDOFF) {
        // it shudders as it moves, and stops dead
        const moving = t < ARRIVE, jx = moving ? Math.round((rand(Math.floor(t * 30), 3) - 0.5) * 2.4) : 0, off = Math.round(A.h * (1 - up)), k = heat(t), W = A.w;
        const lr = red(C[5]), lg = green(C[5]), lb = blue(C[5]);
        // a dark mass against the light under it, taking on its own colours as it stands
        const shade = Math.round((1 - 0.5 * (1 - smooth(HEAVE - 0.1, ARRIVE + 0.04, t))) * 16) / 16;
        for (let y = 0; y < A.h; y++) {
          const ly = A.y + y + off;
          if (ly >= 0) break;
          const L = k * Math.exp(ly / 38);
          for (let x = 0; x < W; x++) {
            const c = A.pixels[y * W + x];
            if (!c) continue;
            // cut into hard steps, the edges of each dithered, so the light stays pixel art
            const d = rand(x, y, 7) * 0.09, a = L + d, f = a < STEPS[0] ? 0 : a < STEPS[1] ? 0.1 : a < STEPS[2] ? 0.2 : a < STEPS[3] ? 0.34 : 0.5;
            if (!f && shade === 1) { p.px(A.x + x + jx, ly, c); continue; }
            const r = (c & 255) * shade, g = ((c >>> 8) & 255) * shade, b = ((c >>> 16) & 255) * shade, m = 0.3 + ((r + g + b) / 765) * 1.5;
            p.px(A.x + x + jx, ly, rgb(Math.min(255, r + lr * f * m), Math.min(255, g + lg * f * m), Math.min(255, b + lb * f * m)));
          }
        }
      }
      rocks.draw(p);
      ps.draw(p);
      for (const s of twinkles) {
        const u = (t - s.t) / s.life, k = Math.sin(Math.PI * u);
        sparkle(p, s.x, s.y, Math.round(s.arm * k), C[7], C[5], 0.5 * k);
      }
      const q = t - POP;
      if (q > -0.06 && q < 0.25) sparkle(p, 0, CY, Math.round((q < 0 ? 5 : 16) * (1 - clamp(q / 0.25))), WHITE, C[5], 0.7 * (1 - clamp(q / 0.25)));
      lights.draw(p);
    },
  };
}
