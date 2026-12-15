const DIRECTION_KEYS = [
  ["ArrowUp", "w", "W", "up"],
  ["ArrowDown", "s", "S", "down"],
  ["ArrowLeft", "a", "A", "left"],
  ["ArrowRight", "d", "D", "right"],
];

const PREVENT_DEFAULT_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  " ",
]);

export class Input {
  constructor(target = globalThis.window) {
    this.down = new Set();
    this.pressed = new Set();
    if (!target?.addEventListener) return;

    target.addEventListener("keydown", (event) => {
      if (PREVENT_DEFAULT_KEYS.has(event.key)) event.preventDefault();
      if (!this.down.has(event.key)) this.pressed.add(event.key);
      this.down.add(event.key);
    });

    target.addEventListener("keyup", (event) => {
      this.down.delete(event.key);
    });

    target.addEventListener("blur", () => {
      this.down.clear();
      this.pressed.clear();
    });
  }

  movementDirection(touchDirection = null) {
    if (touchDirection) return touchDirection;

    for (const [arrow, lower, upper, direction] of DIRECTION_KEYS) {
      if (this.pressed.has(arrow) || this.pressed.has(lower) || this.pressed.has(upper)) {
        return direction;
      }
    }

    for (const [arrow, lower, upper, direction] of DIRECTION_KEYS) {
      if (this.down.has(arrow) || this.down.has(lower) || this.down.has(upper)) {
        return direction;
      }
    }

    return null;
  }

  consumePress(...keys) {
    const key = keys.find((candidate) => this.pressed.has(candidate));
    if (!key) return false;
    this.pressed.delete(key);
    return true;
  }

  endFrame() {
    this.pressed.clear();
  }
}
