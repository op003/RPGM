// A fireball going off where it hits: Explosion burst cut down to size, since it goes off with every basic attack. One beat
// and no shell, with a smaller dome and flare, sparks that stay close and fire that burns out sooner. Fireball has no blast
// of its own; this one shares the palette of the game's other explosions and is scaled up by the game, whose fireballs are
// small bullets.
import { build, meta as burst } from "./explosion-burst.js";

export const meta = {
  ...burst,
  name: "Fireball burst",
  desc: "A fireball bursting on impact: a quick white dome, a ball of fire, a few sparks and embers, gone in under a second.",
  size: [176, 164],
  origin: [88, 92],
  duration: 21 / 30,
};

export const create = build({
  meta,
  life: 0.76,
  domeR: 20,
  flareL: 24,
  shell: false,
  spray: 0.55,
  blasts: [{ t: 0, x: 0, y: 2, rad: 18, power: 0.72, main: true }],
});
