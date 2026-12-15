// The ground half of Meteor impact, for the layer under the characters: the crater and its lip, the shock ring, the
// rock cooling in the crater, fires left burning, rocks at rest and the fireball's light on the floor. Its simulation is
// the blast's (see meteor-impact.js), so play both at once with one seed. The ring needs the full rate only while it
// sweeps out; after that the crater just cools, so the rest is recorded at a low rate.
import { build, meta as blast } from "./meteor-impact.js";

export const meta = { ...blast, name: "Meteor impact pit", desc: "The glowing crater a Meteor impact leaves on the ground.", size: [344, 240], origin: [172, 124] };

export const SPLIT = 1;
export const PARTS = { in: { seconds: SPLIT }, out: { seconds: blast.duration - SPLIT } };
export const create = build(true, SPLIT);
