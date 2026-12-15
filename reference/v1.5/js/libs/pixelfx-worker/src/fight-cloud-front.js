// Fight cloud's front layer: its two lower rows of puffs and the puffs kicked out of it, for the layer over whatever
// the game shows inside the cloud (the sisters' heads rise from behind these rows). Same parts, clock and seed as
// Fight cloud (fight-cloud.js), which draws the whole cloud under them.
import { build, meta as cloud, PARTS } from "./fight-cloud.js";

export const meta = { ...cloud, name: "Fight cloud front", desc: "The front of a Fight cloud: its lower puffs and the puffs kicked out of it.", tags: [...cloud.tags, "front"] };
export { PARTS };
export const create = build(true);
