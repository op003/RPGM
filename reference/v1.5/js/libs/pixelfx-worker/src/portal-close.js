// Portal sealing itself: it takes over from the frame of Portal's loop that look ("k<frame>") names, drinks in what
// stands on it, waits a moment and heals shut. Its splinters are Portal shards close, on the layer above.
import { meta as held, CLOSE, drawCloseBack, drawClose } from "./portal.js";

export const meta = { ...held, name: "Portal close", desc: "Portal swallows what stands on it and flares, stays open a moment, then its cracks and torn edges knit back until the seam shuts.", duration: CLOSE, loop: false, tags: [...held.tags, "close"] };

export function create() {
    return { update() {}, drawBack: drawCloseBack, draw: drawClose };
}
