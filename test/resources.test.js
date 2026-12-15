import test from "node:test";
import assert from "node:assert/strict";

import { createInitialState } from "../src/systems/save.js";
import {
  craftPotion,
  gatherResource,
  getResourceCooldownMs,
  resourceKey,
} from "../src/systems/resources.js";

const TEST_RESOURCE = {
  id: "glowcap-test",
  name: "เห็ดเรืองแสง",
  yields: { herbs: 2 },
  respawnMs: 18_000,
};

test("resource gathering records location-specific cooldowns and renewable yields", () => {
  const state = createInitialState();
  const firstHarvestAt = 1_800_000_000_000;
  const key = resourceKey("forest", TEST_RESOURCE.id);

  assert.equal(getResourceCooldownMs(state, "forest", TEST_RESOURCE, firstHarvestAt), 0);
  assert.deepEqual(gatherResource(state, "forest", TEST_RESOURCE, firstHarvestAt), {
    success: true,
    cooldownMs: 0,
    gathered: [{ material: "herbs", amount: 2, label: "สมุนไพร" }],
  });
  assert.equal(state.materials.herbs, 2);
  assert.equal(state.resourceHarvestedAt[key], firstHarvestAt);
  assert.equal(getResourceCooldownMs(state, "forest", TEST_RESOURCE, firstHarvestAt + 5_000), 13_000);

  const earlyAttempt = gatherResource(state, "forest", TEST_RESOURCE, firstHarvestAt + 5_000);
  assert.deepEqual(earlyAttempt, { success: false, cooldownMs: 13_000, gathered: [] });
  assert.equal(state.materials.herbs, 2, "a node cannot be farmed again during its cooldown");

  const regrown = gatherResource(state, "forest", TEST_RESOURCE, firstHarvestAt + TEST_RESOURCE.respawnMs);
  assert.equal(regrown.success, true);
  assert.equal(state.materials.herbs, 4, "the node becomes gatherable again after its cooldown");
});

test("campfire crafting consumes its recipe, preserves extras, and enforces potion capacity", () => {
  const state = createInitialState();
  state.materials = { herbs: 1, berries: 1, ore: 4 };
  assert.deepEqual(craftPotion(state), { success: false, reason: "ingredients" });
  assert.deepEqual(state.materials, { herbs: 1, berries: 1, ore: 4 });

  state.materials.herbs = 4;
  assert.deepEqual(craftPotion(state), { success: true, potionCount: 3 });
  assert.deepEqual(state.materials, { herbs: 2, berries: 0, ore: 4 });
  assert.equal(state.potions, 3);

  state.potions = 99;
  state.materials = { herbs: 2, berries: 1, ore: 4 };
  assert.deepEqual(craftPotion(state), { success: false, reason: "capacity" });
  assert.deepEqual(state.materials, { herbs: 2, berries: 1, ore: 4 });
});
