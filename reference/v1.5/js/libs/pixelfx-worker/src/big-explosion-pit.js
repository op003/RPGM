// The ground half of Big explosion, for the layer under the characters: the shock ring, the burn that cools to soot, the
// fires left burning, the rocks that have come to rest and the fireball's light on the floor. Its simulation is the
// blast's (see big-explosion.js), so play both at once with one seed. The ring needs the full rate only while it sweeps
// out; after that the pit is flames and slow cooling, so the rest is recorded at a low rate.
import { build, meta as blast } from "./big-explosion.js";

export const meta = { ...blast, name: "Big explosion pit", desc: "The burning pit a Big explosion leaves on the ground.", size: [360, 294], origin: [180, 170] };

export const SPLIT = 1;
export const PARTS = { in: { seconds: SPLIT }, out: { seconds: blast.duration - SPLIT } };
export const create = build(true, SPLIT);
