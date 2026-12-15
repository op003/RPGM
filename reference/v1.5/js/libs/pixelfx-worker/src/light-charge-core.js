// Light charge core: the solid orb of Light charge (light-charge.js) on its own, swelling at the crossing of the guard and
// blowing open into a white heart at the release, for a game to show under the character while the rest of it plays over them.
// It runs Light charge's own simulation on the same options, so the two keep in step.
import { build, meta as charge } from "./light-charge.js";

export const meta = { ...charge, name: "Light charge core", desc: "The swelling orb of Light charge alone, for the layer under the character." };
export const create = (o) => build(o, "core");
