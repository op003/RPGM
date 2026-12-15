// Devourer burst: a smaller Dark explosion, from its `build`, for when the demon's shot hits something. It plays in two parts
// at twice the rate they are recorded at, as Dark explosion does.
import { VOID } from "../vendor/src/fx/shadow/_lib.js";
import { build } from "./dark-explosion.js";

export const meta = {
  name: "Devourer burst",
  desc: "A black star cuts across a violet flash, a burning black sphere, shards and smoke, then a last collapse.",
  size: [260, 260],
  origin: [130, 130],
  duration: 2.2,
  loop: false,
  fps: 30,
  options: { palette: VOID, seed: 4 },
};

export const SPLIT = 1.2;
export const PARTS = { in: { seconds: SPLIT }, out: { seconds: meta.duration - SPLIT } };
export const create = build({ size: 0.82, count: 0.7, smoke: 0.62, soot: 0.4, shove: 0.3, burn: 0.72, pop: 0.88, star: 54, flash: 34, split: SPLIT });
