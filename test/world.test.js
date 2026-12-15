import test from "node:test";
import assert from "node:assert/strict";

import { forestGlade, isWalkable, startingVillage, worldAreas } from "../src/data/starting-village.js";
import { Player } from "../src/entities/player.js";
import { BattleSystem } from "../src/systems/battle.js";
import { QUEST_STAGES, QuestSystem } from "../src/systems/quest.js";
import { createInitialState, loadGameState, SAVE_KEY, saveGameState } from "../src/systems/save.js";

test("both adventure regions are rectangular and carry readable landmarks", () => {
  for (const world of Object.values(worldAreas)) {
    const width = world.tiles[0].length;
    assert.ok(width > 0);
    assert.ok(world.tiles.every((row) => row.length === width), `${world.name} should be rectangular`);
    assert.ok(world.exits.length > 0, `${world.name} should connect to another region`);
  }

  assert.equal(startingVillage.seeds.length, 2);
  assert.equal(forestGlade.seeds.length, 1);
  assert.equal(startingVillage.npcs[0].id, "mira");
  assert.ok(forestGlade.shrine);
  assert.ok(startingVillage.resources.length > 0);
  assert.ok(forestGlade.resources.length > 0);
});

test("seeds, gathering nodes, shrines, and exits are reachable in their regions", () => {
  const offsets = [[0, -1], [1, 0], [0, 1], [-1, 0]];

  for (const world of Object.values(worldAreas)) {
    const start = world.playerStart;
    const queue = [[start.x, start.y]];
    const visited = new Set([`${start.x},${start.y}`]);

    while (queue.length) {
      const [x, y] = queue.shift();
      for (const [dx, dy] of offsets) {
        const nextX = x + dx;
        const nextY = y + dy;
        const key = `${nextX},${nextY}`;
        if (!visited.has(key) && isWalkable(world, nextX, nextY)) {
          visited.add(key);
          queue.push([nextX, nextY]);
        }
      }
    }

    const landmarks = [...world.seeds, ...world.resources, ...world.exits];
    if (world.shrine) landmarks.push(world.shrine);
    for (const landmark of landmarks) {
      assert.equal(visited.has(`${landmark.x},${landmark.y}`), true, `${world.name}: ${landmark.id} should be reachable`);
    }
  }
});

test("movement is blocked by map edges, trees, water, houses, and NPCs", () => {
  assert.equal(isWalkable(startingVillage, -1, 1), false);
  assert.equal(isWalkable(startingVillage, 0, 1), false);
  assert.equal(isWalkable(startingVillage, 3, 5), false);
  assert.equal(isWalkable(startingVillage, 10, 7), false);
  assert.equal(isWalkable(startingVillage, 20, 6), false);
  assert.equal(isWalkable(startingVillage, 5, 10), false);
  assert.equal(isWalkable(startingVillage, 4, 10), true);
});

test("the player moves over clear ground and cannot walk through Mira", () => {
  const { x, y, facing } = startingVillage.playerStart;
  const player = new Player(x, y, facing);

  assert.equal(player.tryMove("right", startingVillage), false);
  assert.deepEqual([player.x, player.y], [4, 10]);
  assert.equal(player.facing, "right");
  assert.equal(player.tryMove("left", startingVillage), true);
  assert.deepEqual([player.x, player.y], [3, 10]);
});

test("the player rejects unknown directions without changing position", () => {
  const player = new Player(4, 10, "right");

  assert.equal(player.tryMove("northwest", startingVillage), false);
  assert.deepEqual([player.x, player.y], [4, 10]);
});

test("the first quest progresses from Mira, through the shrine, to completion", () => {
  const state = createInitialState();
  const quest = new QuestSystem(state);

  assert.equal(quest.start(), true);
  assert.equal(quest.start(), false);
  assert.equal(quest.collectSeed("seed-fern"), true);
  assert.equal(quest.collectSeed("seed-fern"), false);
  assert.equal(quest.collectSeed("seed-moon"), true);
  assert.equal(state.questStage, QUEST_STAGES.GATHER);
  assert.equal(quest.collectSeed("seed-dusk"), true);
  assert.equal(quest.seedCount, 3);
  assert.equal(state.questStage, QUEST_STAGES.LIGHT_SHRINE);
  assert.equal(quest.lightShrine(), true);
  assert.equal(state.shrineLit, true);
  assert.equal(state.questStage, QUEST_STAGES.REPORT);
  assert.equal(quest.complete(), true);
  assert.equal(state.questStage, QUEST_STAGES.COMPLETE);
});

test("turn-based battle resolves attacks, guard, and potions", () => {
  const battle = new BattleSystem({ hp: 24, potions: 2, rng: () => 0 });

  const attack = battle.act("attack");
  assert.equal(attack.enemyHp, 12);
  assert.equal(attack.playerHp, 21);
  assert.match(attack.message, /6/);

  const guard = battle.act("guard");
  assert.equal(guard.playerHp, 19);
  assert.match(guard.message, /ตั้งรับไว้/);

  const potion = battle.act("potion");
  assert.equal(potion.potions, 1);
  assert.equal(potion.playerHp, 21);
  assert.equal(potion.enemyHp, 12);
});

test("battle can be won or lost and rejects unavailable potions", () => {
  const winningBattle = new BattleSystem({ hp: 24, potions: 0, rng: () => 0.999 });
  assert.equal(winningBattle.act("attack").enemyHp, 8);
  assert.equal(winningBattle.act("attack").outcome, "victory");
  assert.equal(winningBattle.act("potion").outcome, "victory");

  const losingBattle = new BattleSystem({ hp: 3, potions: 0, rng: () => 0.999 });
  const result = losingBattle.act("attack");
  assert.equal(result.outcome, "defeat");
  assert.equal(result.playerHp, 0);

  const unavailable = new BattleSystem({ hp: 20, potions: 0, rng: () => 0 });
  assert.match(unavailable.act("potion").message, /ยาไม่เหลือ/);
  assert.equal(unavailable.act("unknown").playerHp, 20);
});

test("local save data round-trips and malformed saves fall back safely", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
  const state = {
    ...createInitialState(),
    started: true,
    questStage: "gather",
    seeds: ["seed-fern"],
    gold: 32,
    areaId: "forest",
    materials: { herbs: 3, berries: 5, ore: 1 },
    resourceHarvestedAt: { "forest:glowcap-test": 1_800_000_000_000 },
  };

  assert.equal(saveGameState(state, storage), true);
  assert.equal(values.has(SAVE_KEY), true);
  assert.deepEqual(loadGameState(storage), { ...state });

  values.set(SAVE_KEY, JSON.stringify({
    ...state,
    areaId: "unknown",
    materials: { herbs: "too many", berries: -2, ore: 1_000_000_000 },
    resourceHarvestedAt: { valid: 1_800_000_000_000, negative: -1, invalid: "later" },
  }));
  const recovered = loadGameState(storage);
  assert.equal(recovered.areaId, "village");
  assert.deepEqual(recovered.materials, { herbs: 0, berries: 0, ore: 999999 });
  assert.deepEqual(recovered.resourceHarvestedAt, { valid: 1_800_000_000_000 });

  values.set(SAVE_KEY, "{broken json");
  assert.deepEqual(loadGameState(storage), createInitialState());
});
