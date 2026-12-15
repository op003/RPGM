import { isWalkable } from "../data/starting-village.js";

export const DIRECTIONS = Object.freeze({
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
});

export class Player {
  constructor(x, y, facing = "down") {
    this.x = x;
    this.y = y;
    this.facing = DIRECTIONS[facing] ? facing : "down";
    this.moveCooldown = 0;
    this.step = 0;
  }

  update(deltaSeconds, direction, world) {
    this.moveCooldown = Math.max(0, this.moveCooldown - deltaSeconds);
    if (direction && this.moveCooldown === 0) {
      this.tryMove(direction, world);
    }
  }

  tryMove(direction, world) {
    const offset = DIRECTIONS[direction];
    if (!offset) return false;

    this.facing = direction;
    const nextX = this.x + offset.x;
    const nextY = this.y + offset.y;
    this.moveCooldown = 0.14;

    if (!isWalkable(world, nextX, nextY)) return false;

    this.x = nextX;
    this.y = nextY;
    this.step = (this.step + 1) % 2;
    return true;
  }
}
