import test from "node:test";
import assert from "node:assert/strict";

import { startingVillage, worldAreas } from "../src/data/starting-village.js";
import { Player } from "../src/entities/player.js";
import { WorldScene } from "../src/scenes/world-scene.js";
import { createInitialState } from "../src/systems/save.js";

function createSceneHarness({ world = startingVillage, playerX = 4, playerY = 10, facing = "right" } = {}) {
  const scene = Object.create(WorldScene.prototype);
  scene.areas = worldAreas;
  scene.world = world;
  scene.state = { ...createInitialState(), started: true, areaId: world.id };
  scene.player = new Player(playerX, playerY, facing);
  scene.dialogue = null;
  scene.battle = null;
  scene.dialogueLog = [];
  scene.saved = 0;
  scene.showDialogue = (dialogue) => scene.dialogueLog.push(dialogue);
  scene.updateUi = () => {};
  scene.setJournal = () => {};
  scene.save = () => {
    scene.saved += 1;
    return true;
  };
  return scene;
}

test("interacting with a resource updates the satchel once and reports its respawn", () => {
  const scene = createSceneHarness({ playerX: 5, playerY: 3, facing: "up" });

  scene.interact();
  assert.equal(scene.state.materials.herbs, 1);
  assert.equal(scene.saved, 1);
  assert.match(scene.dialogueLog.at(-1).text, /ใบเฟิร์น/);

  scene.interact();
  assert.equal(scene.state.materials.herbs, 1, "the same node should not yield twice before respawning");
  assert.equal(scene.saved, 1, "a failed cooldown interaction should not rewrite the save");
  assert.match(scene.dialogueLog.at(-1).text, /งอกกลับมา/);
});

test("the campfire consumes gathered ingredients and grants a potion", () => {
  const scene = createSceneHarness({ playerX: 10, playerY: 10, facing: "right" });
  scene.state.materials = { herbs: 2, berries: 1, ore: 3 };

  scene.interact();

  assert.equal(scene.state.potions, 3);
  assert.deepEqual(scene.state.materials, { herbs: 0, berries: 0, ore: 3 });
  assert.equal(scene.saved, 1);
  assert.match(scene.dialogueLog.at(-1).text, /ปรุงยา/);
});

test("walking onto either exit changes regions and places the player at the linked spawn", () => {
  const scene = createSceneHarness({ playerX: 22, playerY: 10, facing: "right" });

  scene.handleAreaExit();
  assert.equal(scene.world.id, "forest");
  assert.equal(scene.state.areaId, "forest");
  assert.deepEqual([scene.player.x, scene.player.y, scene.player.facing], [2, 9, "right"]);
  assert.equal(scene.saved, 1);

  scene.player.x = 1;
  scene.player.y = 9;
  scene.handleAreaExit();
  assert.equal(scene.world.id, "village");
  assert.equal(scene.state.areaId, "village");
  assert.deepEqual([scene.player.x, scene.player.y, scene.player.facing], [21, 10, "left"]);
  assert.equal(scene.saved, 2);
});
