// Spin smear: the light behind a blade that keeps turning round the character (a whirlwind slash). It is Melee smear's crescent for a
// sweep that keeps the hilt where it is and ends on the blade, held as it is on its second frame, its speed lines trailing: drawn with
// the blade pointing up and the light trailing anticlockwise, so the game turns one still picture with the blade. How far round it
// reaches is the game's (`smear`, as Melee smear's: [hilt x, y, angle, reach] where it trails off, then the blade's), from how fast the
// blade is turning; the colors are the ramp the game takes from the weapon's own picture (`palette`, dark to bright).
import * as meleeSmear from "./melee-smear.js";

export const meta = {
  name: "Spin smear",
  desc: "Melee smear's crescent held still behind a blade pointing up, trailing anticlockwise, for a game to turn with a spinning blade.",
  size: meleeSmear.meta.size,
  origin: meleeSmear.meta.origin,
  duration: 0.1,
  loop: true,
  fps: 10,
  options: { ...meleeSmear.meta.options, smear: [0, 0, -90, 60, 0, 0, 0, 60] },
};

export const canvasFor = meleeSmear.canvasFor;

export function create(o) {
  const smear = meleeSmear.create(o);
  // its second frame: whole, nothing yet run after the blade
  return { update() {}, draw(p) { smear.draw(p, 1 / 60); } };
}
