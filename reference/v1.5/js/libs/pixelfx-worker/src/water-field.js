// A body of water as one distance field, kept on a grid the size of the canvas, for effects whose water has no fixed shape. Shapes
// join with a smooth union, so they neck and run together like liquid. Tubes are stamped as a run of round drops into a second grid and
// melted in at once, since melting drop by drop would swell them. Negative is inside. Only the pixels something reaches are touched.
import { WHITE } from "../vendor/src/core/index.js";

const FAR = 99;
const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

export class Field {
  /** w, h and the origin of the canvas; melt, how far apart two shapes start to run together. */
  constructor([w, h], [gx, gy], melt = 4) {
    Object.assign(this, { w, h, gx, gy, k: melt, field: new Float32Array(w * h), tube: new Float32Array(w * h) });
    this.clear();
  }
  clear() {
    this.field.fill(FAR);
    this.tube.fill(FAR);
    this.box = [1e9, 1e9, -1e9, -1e9];
    this.all = [1e9, 1e9, -1e9, -1e9];
  }
  grow(box, x0, y0, x1, y1) {
    if (x0 < box[0]) box[0] = x0;
    if (y0 < box[1]) box[1] = y0;
    if (x1 > box[2]) box[2] = x1;
    if (y1 > box[3]) box[3] = y1;
  }
  /** Clamps a local box to grid pixels with a margin for the gradient. */
  span(x0, y0, x1, y1) {
    return [Math.max(1, Math.floor(x0) + this.gx), Math.max(1, Math.floor(y0) + this.gy), Math.min(this.w - 2, Math.ceil(x1) + this.gx), Math.min(this.h - 2, Math.ceil(y1) + this.gy)];
  }
  /** Melts in a shape given by a distance function of local x, y over a local box. */
  add(x0, y0, x1, y1, fn) {
    const [X0, Y0, X1, Y1] = this.span(x0, y0, x1, y1), { w, gx, gy, field, k } = this;
    for (let y = Y0; y <= Y1; y++)
      for (let x = X0; x <= X1; x++) {
        const i = y * w + x, d = fn(x + 0.5 - gx, y + 0.5 - gy);
        field[i] = field[i] === FAR ? d : smin(field[i], d, k);
      }
    this.grow(this.all, X0, Y0, X1, Y1);
  }
  /** A round drop into the tube being built. */
  stamp(cx, cy, r) {
    const E = r + this.k + 1, [X0, Y0, X1, Y1] = this.span(cx - E, cy - E, cx + E, cy + E), { w, gx, gy, tube } = this;
    for (let y = Y0; y <= Y1; y++)
      for (let x = X0; x <= X1; x++) {
        const i = y * w + x, d = Math.hypot(x + 0.5 - gx - cx, y + 0.5 - gy - cy) - r;
        if (d < tube[i]) tube[i] = d;
      }
    this.grow(this.box, X0, Y0, X1, Y1);
  }
  /** Melts the tube into the water. */
  melt() {
    const { box, w, field, tube, k } = this;
    for (let y = box[1]; y <= box[3]; y++)
      for (let x = box[0]; x <= box[2]; x++) {
        const i = y * w + x;
        field[i] = smin(field[i], tube[i], k);
        tube[i] = FAR;
      }
    this.grow(this.all, box[0], box[1], box[2], box[3]);
    this.box = [1e9, 1e9, -1e9, -1e9];
  }
  /**
   * Paints the water: a rim lit from the upper left, and inside(x, y, sd, out) for the rest, which shades the pixel as p.shade does.
   * true distances give the rim's width straight off; level says the field is only a level set and is to be scaled by its slope.
   */
  paint(p, C, inside, { rim = 1.5, level = false, edge = null } = {}) {
    const { all, w, gx, gy, field } = this;
    if (all[2] < all[0]) return;
    p.shade(all[0] - gx, all[1] - gy, all[2] - gx + 1, all[3] - gy + 1, (x, y, out) => {
      const i = (Math.floor(y) + gy) * w + Math.floor(x) + gx;
      if (i < w || i >= field.length - w) return;
      const sd = field[i];
      if (sd >= 0) return;
      const dx = field[i + 1] - field[i - 1], dy = field[i + w] - field[i - w], g = Math.hypot(dx, dy) || 1, lit = (-dx - dy) / Math.SQRT2 / g, d = level ? sd / Math.max(0.25, g / 2) : sd;
      if (d > -rim) {
        out.c = edge ? edge(lit, x, y) : lit > 0.35 ? WHITE : lit > -0.2 ? C[5] : C[3];
        return;
      }
      inside(x, y, d, out);
    });
  }
}
