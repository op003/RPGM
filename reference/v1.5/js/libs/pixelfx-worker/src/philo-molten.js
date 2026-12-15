// Philosopher molten (贤者之石液态锥体, Map051 event 2): the philosopher's stone already molten, before it splits: a liquid only
// just keeping the crystal's long double point, swaying, its lower point a drop that sags and is drawn up again. A loop on
// Philosopher shard's canvas. Philosopher liquid's `in` (philo-liquid.js, where it is drawn) starts from its frame 0, so
// the game starts that on the frame this loop comes round.
import * as liquid from "./philo-liquid.js";

export const meta = {
  ...liquid.meta,
  name: "Philosopher molten",
  desc: "The philosopher's stone molten but still holding the crystal's shape: a red liquid double point that sways and heaves, with a drop sagging from its lower end.",
  duration: liquid.MOLTEN / 30,
};

export function create(o) {
  return liquid.molten(o);
}
