// Force wave ground: what a Force wave tears up as it goes, dust and clods and rocks and the slit it opens, on the blade's own clock.
// It has a bullet of its own that the game flies along with the blade's and fades out over water and lava, where there is nothing to
// tear up. It stands on the same origin as the blade, so the two can be started together and stay in step.
import { IN, LOOP, OUT, PARTS as BLADE, REST, groundFrame, inState, marksOf, meta as blade, outState } from "./force-wave.js";

export const meta = {
  name: "Force wave ground",
  desc: "The dust, clods and rocks a Force wave tears up and the slit it opens in the ground, drawn apart from the blade.",
  size: blade.size,
  origin: blade.origin,
  duration: LOOP / 30,
  loop: true,
  fps: 30,
  options: { seed: 7 },
};
export const PARTS = BLADE;

export function create(o) {
  const M = marksOf(o.seed);
  return {
    update() {},
    draw(p, t) {
      const F = Math.round(t * 30), [f, v] = o.part === "in" ? [F - IN + LOOP * 4, inState(F)] : o.part === "out" ? [F, outState(Math.min(F, OUT))] : [F, REST];
      groundFrame(p, f, v, M);
    },
  };
}
