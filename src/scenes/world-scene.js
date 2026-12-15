import { Player } from "../entities/player.js";
import { startingVillage } from "../data/starting-village.js";
import { Input } from "../core/input.js";
import { Renderer } from "../rendering/renderer.js";

export class WorldScene {
  constructor(canvas) {
    this.world = startingVillage;
    this.player = new Player(10, 8);
    this.input = new Input();
    this.renderer = new Renderer(canvas);
    this.dialogue = null;
    this.previousTime = 0;
  }

  start() {
    requestAnimationFrame((time) => this.tick(time));
  }

  tick(time) {
    const deltaSeconds = Math.min((time - this.previousTime) / 1000, 0.05);
    this.previousTime = time;
    this.update(deltaSeconds);
    this.renderer.draw(this.world, this.player, this.dialogue);
    requestAnimationFrame((nextTime) => this.tick(nextTime));
  }

  update(deltaSeconds) {
    if (this.dialogue) {
      if (this.input.consumePress("Enter", " ", "Escape")) {
        this.dialogue = null;
      }
      this.input.endFrame();
      return;
    }

    if (this.input.consumePress("Enter", " ")) {
      this.interact();
    } else {
      this.player.update(
        deltaSeconds,
        this.input.movementDirection(),
        this.world,
      );
    }
    this.input.endFrame();
  }

  interact() {
    const offsets = {
      up: { x: 0, y: -1 },
      down: { x: 0, y: 1 },
      left: { x: -1, y: 0 },
      right: { x: 1, y: 0 },
    };
    const offset = offsets[this.player.facing];
    const npc = this.world.npcs.find(
      (character) =>
        character.x === this.player.x + offset.x &&
        character.y === this.player.y + offset.y,
    );

    if (npc) this.dialogue = npc;
  }
}
