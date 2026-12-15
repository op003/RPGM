const WIDTH = 24;
const HEIGHT = 15;

function createGrid() {
  return Array.from({ length: HEIGHT }, (_, y) =>
    Array.from({ length: WIDTH }, (_, x) =>
      x === 0 || y === 0 || x === WIDTH - 1 || y === HEIGHT - 1 ? "#" : ".",
    ),
  );
}

function paintRect(tiles, x, y, width, height, tile) {
  for (let row = y; row < y + height; row += 1) {
    for (let column = x; column < x + width; column += 1) {
      if (column > 0 && column < WIDTH - 1 && row > 0 && row < HEIGHT - 1) {
        tiles[row][column] = tile;
      }
    }
  }
}

function paint(tiles, x, y, tile) {
  if (x > 0 && x < WIDTH - 1 && y > 0 && y < HEIGHT - 1) {
    tiles[y][x] = tile;
  }
}

function createVillageMap() {
  const tiles = createGrid();

  // Walkways wind from the village hearth toward the eastern forest gate.
  paintRect(tiles, 2, 10, 21, 1, "=");
  paintRect(tiles, 6, 5, 11, 1, "=");
  paintRect(tiles, 6, 5, 1, 6, "=");
  paintRect(tiles, 9, 9, 1, 2, "=");

  // A small cottage and shady pockets give the meadow a lived-in edge.
  paintRect(tiles, 8, 6, 4, 2, "H");
  paintRect(tiles, 8, 8, 4, 1, "h");
  paint(tiles, 9, 9, "D");
  paintRect(tiles, 3, 2, 3, 2, ",");
  paintRect(tiles, 13, 2, 3, 2, ",");
  paintRect(tiles, 17, 5, 2, 3, ",");
  paintRect(tiles, 4, 12, 3, 1, ",");

  // Water and tree clusters frame the path without closing the route.
  paintRect(tiles, 20, 5, 3, 4, "~");
  for (const [x, y] of [
    [2, 5], [3, 5], [2, 6], [3, 6],
    [13, 7], [14, 7], [13, 8], [14, 8],
    [21, 2], [22, 2], [21, 3], [22, 3],
    [2, 8], [3, 8], [2, 9],
  ]) {
    paint(tiles, x, y, "#");
  }

  // Re-open the gate after painting scenery so the passage stays clear.
  paintRect(tiles, 17, 10, 6, 1, "=");
  return tiles.map((row) => row.join(""));
}

function createForestMap() {
  const tiles = createGrid();

  // An old trail crosses the glade, with a narrow creek and a stone bridge.
  paintRect(tiles, 1, 9, 13, 1, "=");
  paintRect(tiles, 12, 9, 1, 4, "=");
  paintRect(tiles, 12, 12, 10, 1, "=");
  paintRect(tiles, 5, 5, 14, 1, "=");
  paintRect(tiles, 18, 5, 1, 5, "=");
  paintRect(tiles, 8, 2, 3, 4, "~");
  paintRect(tiles, 8, 5, 3, 1, "=");

  paintRect(tiles, 3, 2, 3, 2, ",");
  paintRect(tiles, 3, 11, 4, 2, ",");
  paintRect(tiles, 15, 7, 2, 2, ",");
  paintRect(tiles, 20, 3, 2, 2, ",");

  for (const [x, y] of [
    [2, 3], [2, 4], [3, 4],
    [13, 2], [14, 2], [13, 3], [14, 3],
    [21, 6], [22, 6], [21, 7], [22, 7],
    [3, 6], [3, 7], [4, 7],
    [21, 10], [22, 10], [21, 11],
  ]) {
    paint(tiles, x, y, "#");
  }

  // The west trail is the return gate; the shrine path remains open to the south-east.
  paint(tiles, 1, 9, "=");
  paintRect(tiles, 12, 12, 10, 1, "=");
  return tiles.map((row) => row.join(""));
}

export const startingVillage = {
  id: "village",
  name: "Mosslight Hollow",
  regionLabel: "มอสไลต์โฮลโลว์",
  regionSubtitle: "ชุมชนชายป่า",
  tiles: createVillageMap(),
  playerStart: { x: 4, y: 10, facing: "right" },
  npcs: [
    {
      id: "mira",
      name: "มีรา",
      role: "ผู้ดูแลแสง",
      initials: "M",
      x: 5,
      y: 10,
      color: "#ba8155",
    },
  ],
  seeds: [
    { id: "seed-fern", name: "เมล็ดเพลิง", x: 4, y: 3 },
    { id: "seed-moon", name: "เมล็ดเพลิง", x: 15, y: 4 },
  ],
  resources: [
    { id: "village-herb", kind: "herb", name: "ใบเฟิร์น", yields: { herbs: 1 }, x: 5, y: 2, respawnMs: 18000 },
    { id: "village-berry", kind: "berry", name: "เบอร์รี่ป่ามอส", yields: { berries: 2 }, x: 13, y: 11, respawnMs: 22000 },
    { id: "village-ore", kind: "ore", name: "เศษแร่ทองแดง", yields: { ore: 1 }, x: 3, y: 12, respawnMs: 30000 },
  ],
  campfire: { id: "village-campfire", x: 11, y: 10 },
  exits: [
    { x: 22, y: 10, target: "forest", spawn: { x: 2, y: 9 }, facing: "right", label: "ทางสู่ป่าเฟิร์น" },
  ],
};

export const forestGlade = {
  id: "forest",
  name: "Elderfern Glade",
  regionLabel: "ป่าเฟิร์นโบราณ",
  regionSubtitle: "เส้นทางในพงไพร",
  tiles: createForestMap(),
  playerStart: { x: 2, y: 9, facing: "right" },
  npcs: [],
  seeds: [
    { id: "seed-dusk", name: "เมล็ดเพลิง", x: 18, y: 4 },
  ],
  resources: [
    { id: "forest-glowcap", kind: "herb", name: "เห็ดเรืองแสง", yields: { herbs: 2 }, x: 5, y: 3, respawnMs: 22000 },
    { id: "forest-berries", kind: "berry", name: "เบอร์รี่จันทร์", yields: { berries: 2 }, x: 6, y: 11, respawnMs: 20000 },
    { id: "forest-copper", kind: "ore", name: "แร่ทองแดง", yields: { ore: 1 }, x: 20, y: 9, respawnMs: 32000 },
  ],
  wisp: { id: "lost-wisp", name: "ภูตหลงทาง", x: 15, y: 9 },
  shrine: { id: "old-shrine", name: "ศาลเจ้าเก่า", x: 20, y: 12 },
  exits: [
    { x: 1, y: 9, target: "village", spawn: { x: 21, y: 10 }, facing: "left", label: "กลับสู่หมู่บ้าน" },
  ],
};

export const worldAreas = Object.freeze({
  [startingVillage.id]: startingVillage,
  [forestGlade.id]: forestGlade,
});

const BLOCKED_TILES = new Set(["#", "~", "H", "h"]);

export function isWalkable(world, x, y) {
  if (!Number.isInteger(x) || !Number.isInteger(y)) return false;
  if (y < 0 || y >= world.tiles.length) return false;

  const row = world.tiles[y];
  if (x < 0 || x >= row.length || BLOCKED_TILES.has(row[x])) return false;

  return !(world.npcs ?? []).some((npc) => npc.x === x && npc.y === y);
}
