// A puddle gone bad: the same pool as Puddle for one seed, with bubbles and vapour. See puddle.js.
import { build, meta as puddle } from "./puddle.js";

export const meta = { ...puddle, name: "Toxic puddle" };
export const create = build({ toxic: true });
