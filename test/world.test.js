import test from "node:test";
import assert from "node:assert/strict";

import { isWalkable, startingVillage } from "../src/data/starting-village.js";
import { Player } from "../src/entities/player.js";

test("the starting village is a rectangular map", () => {
  const width = startingVillage.tiles[0].length;

  assert.ok(width > 0);
  assert.ok(startingVillage.tiles.every((row) => row.length === width));
});

test("movement is blocked by map edges, walls, water, and NPCs", () => {
  assert.equal(isWalkable(startingVillage, -1, 1), false);
  assert.equal(isWalkable(startingVillage, 0, 1), false);
  assert.equal(isWalkable(startingVillage, 3, 5), false);
  assert.equal(isWalkable(startingVillage, 10, 7), false);
});

test("the player moves over clear ground and cannot walk through obstacles", () => {
  const player = new Player(10, 8);

  assert.equal(player.tryMove("up", startingVillage), false);
  assert.deepEqual([player.x, player.y], [10, 8]);
  assert.equal(player.tryMove("left", startingVillage), true);
  assert.deepEqual([player.x, player.y], [9, 8]);
});

test("the player rejects unknown directions", () => {
  const player = new Player(10, 8);

  assert.equal(player.tryMove("northwest", startingVillage), false);
  assert.deepEqual([player.x, player.y], [10, 8]);
});
