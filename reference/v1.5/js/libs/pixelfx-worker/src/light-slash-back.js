// Light slash back: the part of Light slash (light-slash.js) above the crossing of the guard on screen, the arc behind the
// character, for a game to show under them while the rest plays over them. The same drawing on the same options, so the two
// keep in step and meet along the line through the crossing.
import { build, meta as slash } from "./light-slash.js";

export const meta = { ...slash, name: "Light slash back", desc: "The arc of Light slash behind the character alone, for the layer under them." };
export const create = (o) => build(o, "back");
