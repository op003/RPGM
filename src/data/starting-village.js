const WIDTH = 24;
const HEIGHT = 15;

function createVillageMap() {
  const tiles = Array.from({ length: HEIGHT }, (_, y) =>
    Array.from({ length: WIDTH }, (_, x) =>
      x === 0 || y === 0 || x === WIDTH - 1 || y === HEIGHT - 1 ? "#" : ".",
    ),
  );

  const paint = (x, y, tile) => {
    if (x > 0 && x < WIDTH - 1 && y > 0 && y < HEIGHT - 1) {
      tiles[y][x] = tile;
    }
  };
  const paintRect = (x, y, width, height, tile) => {
    for (let row = y; row < y + height; row += 1) {
      for (let column = x; column < x + width; column += 1) {
        paint(column, row, tile);
      }
    }
  };

  // Walkways wind from the village hearth to the old shrine.
  paintRect(2, 10, 16, 1, "=");
  paintRect(6, 5, 11, 1, "=");
  paintRect(6, 5, 1, 6, "=");
  paintRect(16, 9, 1, 4, "=");
  paintRect(16, 12, 6, 1, "=");
  paintRect(9, 9, 1, 2, "=");

  // A small cottage and a few shady pockets give the meadow a lived-in edge.
  paintRect(8, 6, 4, 2, "H");
  paintRect(8, 8, 4, 1, "h");
  paint(9, 9, "D");
  paintRect(3, 2, 3, 2, ",");
  paintRect(13, 2, 3, 2, ",");
  paintRect(17, 5, 2, 3, ",");
  paintRect(4, 12, 3, 1, ",");
  paintRect(18, 9, 2, 1, ",");

  // Water and tree clusters frame the path without making the grove a maze.
  paintRect(20, 5, 3, 4, "~");
  for (const [x, y] of [
    [2, 5], [3, 5], [2, 6], [3, 6],
    [13, 7], [14, 7], [13, 8], [14, 8],
    [21, 2], [22, 2], [21, 3], [22, 3],
    [2, 8], [3, 8], [2, 9], [21, 10], [22, 10],
  ]) {
    paint(x, y, "#");
  }

  return tiles.map((row) => row.join(""));
}

export const startingVillage = {
  name: "Mosslight Hollow",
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
    { id: "seed-dusk", name: "เมล็ดเพลิง", x: 19, y: 9 },
  ],
  wisp: { id: "lost-wisp", name: "ภูตหลงทาง", x: 18, y: 10 },
  shrine: { id: "old-shrine", name: "ศาลเจ้าเก่า", x: 20, y: 12 },
};

const BLOCKED_TILES = new Set(["#", "~", "H", "h"]);

export function isWalkable(world, x, y) {
  if (!Number.isInteger(x) || !Number.isInteger(y)) return false;
  if (y < 0 || y >= world.tiles.length) return false;

  const row = world.tiles[y];
  if (x < 0 || x >= row.length || BLOCKED_TILES.has(row[x])) return false;

  return !world.npcs.some((npc) => npc.x === x && npc.y === y);
}
