// M3 tendrils' upper layer: the near half of the ring and what flies in the air, over the characters. See src/m3-tendrils.js.
import { build, meta as back } from "./m3-tendrils.js";

export { SY, OPEN, ERUPT, HIT, SHUT, END } from "./m3-tendrils.js";
export const meta = { ...back, name: "M3 tendrils front" };
export const create = build(true);
