// The ice left on a frozen puddle: Ice spikes' ground, timing and lighting with small, blunt crystals, so it reads as a
// patch that grips what touches it, not as a weapon. The game recolors it with the tint option.
import { build, PARTS, meta as spikes } from "./ice-spikes.js";

export { PARTS };
export const meta = { ...spikes, name: "Ice crust", options: { ...spikes.options, seed: 4 } };
export const create = build({ blades: [22, 30], tall: [3, 4], tallH: [0.2, 0.28], tallFoot: 0.36, restH: [0.09, 0.18], restFoot: 0.38, foot: [2.6, 8], light: 0.45, glint: 0.2, shaped: true });
