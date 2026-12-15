// The frost creeping over a puddle before it sets: Ice spikes' floor alone, no blades, nothing thrown off. It runs as one
// strip from bare ground to a full sheet, which the game plays only as far as the cold so far (the until option), so the
// frost grows with the cold and holds wherever it has got to. Its sheet is pixel for pixel the one under Ice crust.
import { build, meta as spikes } from "./ice-spikes.js";

export const SECONDS = 0.6;
export const meta = { ...spikes, name: "Ice frost", duration: SECONDS, options: { ...spikes.options, seed: 4 } };
export const create = build({ blades: [0, 0], tall: [0, 0], tallH: [0, 0], tallFoot: 0, restH: [0, 0], restFoot: 0, foot: [0, 0], light: 0.3, glint: 1, quiet: true, shaped: true });
