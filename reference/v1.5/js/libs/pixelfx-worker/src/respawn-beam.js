// The gallery draws a separate actor between the beam's back and front layers.
// Render that layer from the captured MZ frame so QJ bullets can carry the full animation.
import * as beam from "../vendor/src/fx/spawn/respawn-beam.js";
export const meta = beam.meta;
export function create(options) {
    const fx = beam.create(options);
    const actor = options.actor;
    return {
        update: fx.update,
        drawBack(p, t, opts, shaft) {
            fx.drawBack(p, shaft);
            if (!beam.actorAlpha(t)) return;
            for (let y = 0; y < actor.h; y++) for (let x = 0; x < actor.w; x++) {
                const color = actor.pixels[y * actor.w + x];
                if (color) p.px(actor.x + x, actor.y + y, color);
            }
        },
        draw: fx.draw
    };
}
