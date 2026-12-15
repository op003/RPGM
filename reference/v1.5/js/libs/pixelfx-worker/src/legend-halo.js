// Legend halo: the white heart of Legend flare, shaped to the icon it belongs to. It sits behind the icon, white at the edge
// and gold further out, a distance field from the icon's silhouette. It is one still frame: the game breathes it by the
// host bullet's opacity, so an icon costs one small recording and no drawing afterwards. rimOf gives its counterpart over
// the icon, light eating in from the outline and the icon's own colours lifting, which Legend shine plays.
import { smooth } from "../vendor/src/core/index.js";

export const meta = {
    name: "Legend halo",
    desc: "A soft white and gold glow hugging the outline of an icon from behind, a still frame for a bullet to breathe.",
    tags: ["pickup", "glow", "outline", "gold", "legendary"],
    duration: 0.1, loop: true, fps: 10,
    size: [68, 68], origin: [34, 50],    // a 32 px icon stood on the floor line, and REACH clear round it
    actor: 1, options: {}
};

const [W, H] = meta.size, [OX, OY] = meta.origin;
const REACH = 15, WHITE_REACH = 5;       // behind: how far the glow carries, and how far it stays white
const RIM = 3.5, BLOOM = 5, OWN = 0.2;   // over: how far light eats in, spills out, and how much the icon lifts itself
const DIAGONAL = Math.SQRT2;

// The silhouette on our canvas, with the icon's own colours.
function place(A) {
    const mask = new Uint8Array(W * H), colour = new Uint32Array(W * H);
    for (let y = 0; y < A.h; y++)
        for (let x = 0; x < A.w; x++) {
            const sx = x + A.x + OX, sy = y + A.y + OY, n = y * A.w + x;
            if (!A.mask.data[n] || sx < 0 || sy < 0 || sx >= W || sy >= H) continue;
            mask[sy * W + sx] = 1;
            colour[sy * W + sx] = A.pixels[n];
        }
    return {mask, colour};
}

// Distance in pixels to the nearest seeded pixel, by two sweeps of a chamfer.
function distances(seeded) {
    const d = new Float32Array(W * H);
    for (let i = 0; i < d.length; i++) d[i] = seeded(i) ? 0 : Infinity;
    const step = (i, j, cost) => { if (d[j] + cost < d[i]) d[i] = d[j] + cost; };
    for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
            const i = y * W + x;
            if (x > 0) step(i, i - 1, 1);
            if (y > 0) {
                step(i, i - W, 1);
                if (x > 0) step(i, i - W - 1, DIAGONAL);
                if (x < W - 1) step(i, i - W + 1, DIAGONAL);
            }
        }
    for (let y = H - 1; y >= 0; y--)
        for (let x = W - 1; x >= 0; x--) {
            const i = y * W + x;
            if (x < W - 1) step(i, i + 1, 1);
            if (y < H - 1) {
                step(i, i + W, 1);
                if (x < W - 1) step(i, i + W + 1, DIAGONAL);
                if (x > 0) step(i, i + W - 1, DIAGONAL);
            }
        }
    return d;
}

// Each returns the red, green and blue of pixel i.
const behind = (outside) => (i) => {
    const k = smooth(REACH, 0, outside[i]), white = Math.max(0, 1 - outside[i] / WHITE_REACH);
    return [255 * k, (214 + 40 * white) * k, (70 + 170 * white * white) * k];
};
const over = (mask, colour, outside, inside) => (i) => {
    if (!mask[i]) {
        const k = smooth(BLOOM, 0, outside[i]) * 0.7;
        return [255 * k, 226 * k, 120 * k];
    }
    const edge = smooth(RIM, 1, inside[i]), c = colour[i];
    return [255 * edge + (c & 255) * OWN, 224 * edge + ((c >>> 8) & 255) * OWN, 128 * edge + ((c >>> 16) & 255) * OWN];
};

// a paint as light, pixel by pixel
function bake(paint) {
    const glow = new Uint32Array(W * H);
    for (let i = 0; i < glow.length; i++) {
        const [r, g, b] = paint(i).map((v) => Math.min(255, v) | 0);
        if (r + g + b) glow[i] = (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
    }
    return glow;
}

// The light over the icon, on a canvas of this effect's size and origin.
export function rimOf(actor) {
    const {mask, colour} = place(actor);
    return bake(over(mask, colour, distances((i) => mask[i]), distances((i) => !mask[i])));
}

export function create(o) {
    const {mask} = place(o.actor), glow = bake(behind(distances((i) => mask[i])));
    return {
        update() {},
        draw(p) {
            p.shade(-OX, -OY, W - OX, H - OY, (x, y, out) => {
                const c = glow[(Math.floor(y) + OY) * W + Math.floor(x) + OX];
                if (!c) return;
                out.l = c;
                out.k = 1;
            });
        },
    };
}
