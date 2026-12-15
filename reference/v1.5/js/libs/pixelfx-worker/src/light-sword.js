// Light sword: one of Sealing swords' swords on its own, for a weapon to hold: a sword-shaped soul fire of gold plasma burning out of
// the crossing of its guard (drawn by sealing-swords.js, after Necro skulls' flame from pixelfx 0.3.0, MIT), in Sunburst's holy gold.
// The crossing is the origin, so a game puts it on the guard of the weapon in the hand. direction is the heading of the blade in
// degrees (0 right, 90 down, -45 up and to the right); look 'L<n>' is the blade's length (default 88), and the guard, pommel and
// widths grow with it. (Both ride on options the game's runtime already passes through.)
// A seamless loop.
import { LOOP, GOLD, ramp, sword, flash } from "./sealing-swords.js";

const D = Math.PI / 180;
// the largest blade it has room for: the canvas holds it turned any way, tongues and specks included
export const MAX = 96, R = MAX + 16;
export const meta = {
  name: "Light sword",
  desc: "One sword of gold plasma fire burning out of the crossing of its guard, for a weapon to hold; any heading, any length up to 96.",
  size: [R * 2, R * 2],
  origin: [R, R],
  duration: LOOP,
  loop: true,
  fps: 30,
  options: { palette: GOLD, seed: 7, direction: -45, look: "" },
};

/** The sword for options o: the shape of Sealing swords' side swords, grown to its length. */
export function swordOf(o) {
  const m = /^L(\d+(?:\.\d+)?)$/.exec(o.look || ""), L = Math.min(MAX, m ? +m[1] : 88), k = (L / 64) ** 0.7;
  return { x: 0, y: 0, a: (o.direction ?? -45) * D, L, G: L * 0.36, P: L * 0.31, WB: 5 * k, WG: 2.5 * k, WP: 3.6 * k, sweep: 6 * D, ph: 0 };
}

export function draw(p, t, o) {
  const C = ramp(o), S = swordOf(o);
  sword(p, C, S, t, 0, o);
  flash(p, C, S, t);
}

// the game's runtime builds every effect through create()
export const create = () => ({ update() {}, draw });
