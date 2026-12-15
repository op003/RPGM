export const startingVillage = {
  name: "Meadow's Edge",
  tiles: [
    "####################",
    "#..................#",
    "#....,,............#",
    "#....,,............#",
    "#..............,,..#",
    "#..~~~~..====......#",
    "#..~~~~..====......#",
    "#........====......#",
    "#....,,..====......#",
    "#....,,............#",
    "#..................#",
    "####################",
  ],
  npcs: [
    {
      id: "mira",
      name: "Mira",
      x: 10,
      y: 7,
      dialogue: "The old road leads east. Keep an eye out for the little shrine!",
    },
  ],
};

export function isWalkable(world, x, y) {
  if (!Number.isInteger(x) || !Number.isInteger(y)) return false;
  if (y < 0 || y >= world.tiles.length) return false;

  const row = world.tiles[y];
  if (x < 0 || x >= row.length || row[x] === "#" || row[x] === "~") {
    return false;
  }

  return !world.npcs.some((npc) => npc.x === x && npc.y === y);
}
