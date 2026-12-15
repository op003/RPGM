// Lightning strike short enough to fall from a storm cloud hovering over its target, in upstream's blue. It starts in a
// bloom of light so its upper end reads as coming out of the cloud; a game scales it to the distance and plays it behind
// the cloud. HEIGHT is its height at scale 1.
import { build, meta as strike } from "./lightning-strike.js";
import { VOLT, PLASMA } from "../vendor/src/fx/lightning/_lib.js";

export const HEIGHT = 180;
export const meta = { ...strike, name: "Cloud strike", size: [200, 280], origin: [100, 232], options: { palette: VOLT, sparks: PLASMA, seed: 5 } };
export const create = build({ top: -HEIGHT, leg: 70, wander: 14, stray: 36, x0: [4, 14], fork: [24, 50, 34, 64], W: 100, hero: [-70, 70], bloom: 30 });
