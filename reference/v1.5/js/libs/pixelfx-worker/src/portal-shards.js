// Portal's three splinters of broken floor, hanging over the rim of the crack and bobbing, on a layer of their own so
// the game can put them above the characters. Same clock and seed as Portal, whose floor holds their shadows.
import { meta as floor, drawShards } from "./portal.js";

export const meta = { ...floor, name: "Portal shards", desc: "The splinters hanging over a Portal, for the layer above the characters.", tags: [...floor.tags, "shards"] };

export function create() {
    return { update() {}, draw: drawShards };
}
