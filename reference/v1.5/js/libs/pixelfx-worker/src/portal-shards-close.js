// Portal's splinters drawn into the rift as it seals, on the layer above the characters: Portal close's clock and
// look, so they fall in step with the floor that holds their shadows.
import { meta as held, SHARDS_CLOSE, drawShardsClose } from "./portal.js";

export const meta = { ...held, name: "Portal shards close", desc: "The splinters over a Portal swing round with its swirl and are drawn in as it seals.", duration: SHARDS_CLOSE, loop: false, tags: [...held.tags, "shards", "close"] };

export function create() {
    return { update() {}, draw: drawShardsClose };
}
