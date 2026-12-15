// Black hole's upper layer: what passes before characters. See src/black-hole.js.
import { build, meta as back, PARTS } from "./black-hole.js";

export const meta = { ...back, name: "Black hole front" };
export { PARTS };
export const create = build(true);
