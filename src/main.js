import { WorldScene } from "./scenes/world-scene.js";

const canvas = document.querySelector("#game-canvas");

if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error("The Mossfire game canvas could not be found.");
}

new WorldScene(canvas).start();
