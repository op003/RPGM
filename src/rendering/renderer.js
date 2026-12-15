import { getResourceCooldownMs } from "../systems/resources.js";

const TILE_SIZE = 32;

const PALETTE = {
  grass: "#496a45",
  grassLight: "#5b7c4f",
  grassDark: "#3d5c3d",
  tallGrass: "#3f6244",
  path: "#8e7650",
  pathLight: "#a38a5d",
  water: "#315d5e",
  waterLight: "#5f8a79",
  bark: "#584838",
  canopy: "#233a2c",
  canopyLight: "#34533a",
  gold: "#f0c76f",
};

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    if (!this.context) throw new Error("A 2D canvas context is required to render Mossfire.");
    this.context.imageSmoothingEnabled = false;
  }

  draw(world, player, state) {
    const ctx = this.context;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    world.tiles.forEach((row, y) => {
      [...row].forEach((tile, x) => this.drawTile(tile, x, y));
    });

    if (world.shrine) this.drawShrine(world.shrine, Boolean(state.shrineLit));
    world.seeds.forEach((seed) => {
      if (!state.seeds.includes(seed.id)) this.drawSeed(seed);
    });
    (world.resources ?? []).forEach((resource) => {
      const ready = getResourceCooldownMs(state, world.id, resource) === 0;
      this.drawResourceNode(resource, ready);
    });
    if (world.campfire) this.drawCampfire(world.campfire);
    (world.exits ?? []).forEach((exit) => this.drawExit(exit));
    if (world.wisp && !state.enemyDefeated) this.drawWisp(world.wisp);
    (world.npcs ?? []).forEach((npc) => this.drawCharacter(npc.x, npc.y, npc.color, npc.id));
    this.drawCharacter(player.x, player.y, "#678cab", "player", player.facing, player.step);
  }

  drawTile(tile, x, y) {
    const ctx = this.context;
    const px = x * TILE_SIZE;
    const py = y * TILE_SIZE;
    const variation = (x * 13 + y * 7) % 5;

    if (tile === "=") {
      ctx.fillStyle = variation % 2 ? PALETTE.path : "#85704d";
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.fillStyle = "#b3996b";
      ctx.fillRect(px + ((x * 7 + y * 5) % 22) + 4, py + 8 + ((x + y) % 13), 4, 2);
      ctx.fillStyle = "#6e5d43";
      ctx.fillRect(px + ((x * 11 + y * 3) % 21) + 5, py + 23 - ((x * y) % 7), 2, 2);
      ctx.fillStyle = "#927c55";
      ctx.fillRect(px, py, TILE_SIZE, 1);
      return;
    }

    if (tile === "~") {
      ctx.fillStyle = PALETTE.water;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.fillStyle = "#3f7370";
      ctx.fillRect(px + 2, py + 3, 28, 2);
      ctx.fillStyle = PALETTE.waterLight;
      ctx.fillRect(px + ((x * 9 + y * 4) % 12) + 4, py + 10 + ((y * 3) % 9), 10, 2);
      ctx.fillStyle = "#477a75";
      ctx.fillRect(px + ((x * 5 + y * 8) % 13) + 13, py + 24 - ((x + y) % 6), 8, 2);
      return;
    }

    if (tile === "#") {
      ctx.fillStyle = "#354b35";
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.fillStyle = PALETTE.bark;
      ctx.fillRect(px + 13, py + 17, 7, 14);
      ctx.fillStyle = "#684f39";
      ctx.fillRect(px + 15, py + 19, 3, 10);
      ctx.fillStyle = PALETTE.canopy;
      ctx.fillRect(px + 3, py + 8, 26, 14);
      ctx.fillRect(px + 7, py + 3, 18, 20);
      ctx.fillStyle = PALETTE.canopyLight;
      ctx.fillRect(px + 6, py + 9, 11, 7);
      ctx.fillRect(px + 18, py + 6, 8, 8);
      ctx.fillStyle = "#496444";
      ctx.fillRect(px + 10, py + 5, 5, 4);
      return;
    }

    if (tile === "H") {
      ctx.fillStyle = "#4b583e";
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.fillStyle = "#6c503d";
      ctx.fillRect(px + 1, py + 3, 30, 27);
      ctx.fillStyle = "#855d45";
      ctx.fillRect(px + 4, py + 6, 24, 18);
      ctx.fillStyle = "#ae7950";
      ctx.fillRect(px + 4, py + 5, 24, 3);
      ctx.fillStyle = "#d9ac67";
      ctx.fillRect(px + 7, py + 10, 5, 5);
      ctx.fillRect(px + 21, py + 10, 5, 5);
      ctx.fillStyle = "#4b3d31";
      ctx.fillRect(px + 7, py + 10, 1, 5);
      ctx.fillRect(px + 23, py + 10, 1, 5);
      return;
    }

    if (tile === "h") {
      ctx.fillStyle = "#62513b";
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.fillStyle = "#9b7150";
      ctx.fillRect(px + 2, py + 2, 28, 28);
      ctx.fillStyle = "#b98658";
      ctx.fillRect(px + 2, py + 2, 28, 4);
      ctx.fillStyle = "#7a5b42";
      ctx.fillRect(px + 7, py + 10, 5, 7);
      ctx.fillRect(px + 21, py + 10, 5, 7);
      return;
    }

    if (tile === "D") {
      ctx.fillStyle = PALETTE.path;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.fillStyle = "#4a382b";
      ctx.fillRect(px + 8, py + 2, 17, 29);
      ctx.fillStyle = "#986b47";
      ctx.fillRect(px + 10, py + 5, 13, 26);
      ctx.fillStyle = "#e2bb70";
      ctx.fillRect(px + 19, py + 18, 2, 2);
      return;
    }

    ctx.fillStyle = variation === 0 ? PALETTE.grassDark : PALETTE.grass;
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = PALETTE.grassLight;
    ctx.fillRect(px + ((x * 7 + y * 3) % 24) + 3, py + 21 + ((x + y) % 5), 2, 3);
    ctx.fillRect(px + ((x * 11 + y * 5) % 22) + 4, py + 8 + ((x * 3 + y) % 9), 2, 2);
    if ((x * 3 + y * 5) % 7 === 0) {
      ctx.fillStyle = "#c6b87b";
      ctx.fillRect(px + 23, py + 5 + ((y * 2) % 12), 2, 2);
    }

    if (tile === ",") {
      ctx.fillStyle = PALETTE.tallGrass;
      ctx.fillRect(px + 5, py + 9, 2, 18);
      ctx.fillRect(px + 10, py + 5, 2, 21);
      ctx.fillRect(px + 17, py + 11, 2, 16);
      ctx.fillRect(px + 24, py + 7, 2, 18);
      ctx.fillStyle = "#78905b";
      ctx.fillRect(px + 4, py + 9, 5, 2);
      ctx.fillRect(px + 10, py + 7, 5, 2);
      ctx.fillRect(px + 16, py + 12, 5, 2);
      ctx.fillRect(px + 22, py + 8, 5, 2);
    }
  }

  drawCharacter(x, y, color, kind, facing = "down", step = 0) {
    const ctx = this.context;
    const px = x * TILE_SIZE;
    const py = y * TILE_SIZE;
    const bob = step ? 1 : 0;

    ctx.fillStyle = "#1a2a20a8";
    ctx.beginPath();
    ctx.ellipse(px + 16, py + 28, 9, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    if (kind === "player") {
      ctx.fillStyle = "#334b62";
      ctx.fillRect(px + 9, py + 17 + bob, 14, 11);
      ctx.fillStyle = color;
      ctx.fillRect(px + 8, py + 18 + bob, 16, 8);
      ctx.fillStyle = "#adcfcc";
      ctx.fillRect(px + 10, py + 17 + bob, 3, 6);
      ctx.fillRect(px + 20, py + 17 + bob, 3, 6);
      ctx.fillStyle = "#e8c99b";
      ctx.fillRect(px + 11, py + 5, 11, 13);
      ctx.fillStyle = "#5f493a";
      ctx.fillRect(px + 10, py + 5, 13, 5);
      ctx.fillRect(px + 9, py + 8, 3, 6);
      ctx.fillStyle = "#f0e4c7";
      if (facing !== "up") {
        const eyeX = facing === "left" ? px + 12 : facing === "right" ? px + 19 : px + 14;
        ctx.fillRect(eyeX, py + 12, 2, 2);
        if (facing === "down") ctx.fillRect(px + 18, py + 12, 2, 2);
      }
      ctx.fillStyle = "#493d34";
      ctx.fillRect(px + 10, py + 27 + bob, 5, 3);
      ctx.fillRect(px + 18, py + 27 + bob, 5, 3);
      return;
    }

    ctx.fillStyle = "#e8c99b";
    ctx.fillRect(px + 11, py + 5, 11, 12);
    ctx.fillStyle = "#594536";
    ctx.fillRect(px + 10, py + 4, 13, 5);
    ctx.fillRect(px + 9, py + 7, 3, 6);
    ctx.fillStyle = color;
    ctx.fillRect(px + 8, py + 17, 17, 11);
    ctx.fillStyle = "#f0e4c7";
    ctx.fillRect(px + 14, py + 11, 2, 2);
    ctx.fillRect(px + 18, py + 11, 2, 2);
    ctx.fillStyle = "#4a3a2d";
    ctx.fillRect(px + 9, py + 27, 5, 3);
    ctx.fillRect(px + 19, py + 27, 5, 3);
    if (kind === "mira") {
      ctx.fillStyle = "#eacb71";
      ctx.fillRect(px + 9, py + 19, 15, 2);
    }
  }

  drawSeed(seed) {
    const ctx = this.context;
    const centerX = seed.x * TILE_SIZE + 16;
    const centerY = seed.y * TILE_SIZE + 18;

    ctx.fillStyle = "#e9c76a24";
    ctx.beginPath();
    ctx.ellipse(centerX, centerY + 3, 12, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e8c36d";
    ctx.beginPath();
    ctx.moveTo(centerX, centerY - 8);
    ctx.quadraticCurveTo(centerX + 9, centerY, centerX, centerY + 5);
    ctx.quadraticCurveTo(centerX - 9, centerY, centerX, centerY - 8);
    ctx.fill();
    ctx.fillStyle = "#fff0b0";
    ctx.fillRect(centerX - 1, centerY - 5, 2, 6);
    ctx.fillStyle = "#e9c66e";
    ctx.fillRect(centerX - 1, centerY + 5, 2, 5);
  }

  drawResourceNode(resource, ready) {
    const ctx = this.context;
    const px = resource.x * TILE_SIZE;
    const py = resource.y * TILE_SIZE;
    const centerX = px + 16;
    const centerY = py + 18;

    if (!ready) {
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = "#26362b";
      ctx.fillRect(px + 9, py + 21, 14, 7);
      ctx.fillStyle = "#71806a";
      ctx.fillRect(px + 12, py + 18, 2, 6);
      ctx.fillRect(px + 17, py + 20, 2, 4);
      ctx.globalAlpha = 1;
      return;
    }

    if (resource.kind === "herb") {
      ctx.fillStyle = "#2b4331";
      ctx.fillRect(px + 8, py + 23, 17, 5);
      ctx.fillStyle = "#8ea96a";
      ctx.fillRect(centerX - 1, centerY - 5, 2, 12);
      ctx.fillRect(centerX - 7, centerY - 5, 7, 3);
      ctx.fillRect(centerX + 1, centerY - 1, 7, 3);
      ctx.fillRect(centerX - 6, centerY + 3, 5, 2);
      ctx.fillStyle = "#c6d28d";
      ctx.fillRect(centerX - 8, centerY - 6, 3, 2);
      ctx.fillRect(centerX + 6, centerY - 2, 3, 2);
      return;
    }

    if (resource.kind === "berry") {
      ctx.fillStyle = "#35533a";
      ctx.fillRect(px + 6, py + 16, 20, 12);
      ctx.fillRect(px + 9, py + 11, 14, 11);
      ctx.fillStyle = "#5f834d";
      ctx.fillRect(px + 8, py + 15, 7, 5);
      ctx.fillRect(px + 17, py + 12, 6, 5);
      ctx.fillStyle = "#bf6b67";
      ctx.fillRect(px + 11, py + 17, 4, 4);
      ctx.fillRect(px + 20, py + 20, 4, 4);
      ctx.fillStyle = "#efb785";
      ctx.fillRect(px + 12, py + 17, 1, 1);
      ctx.fillRect(px + 21, py + 20, 1, 1);
      return;
    }

    ctx.fillStyle = "#38443d";
    ctx.fillRect(px + 7, py + 17, 19, 11);
    ctx.fillStyle = "#677267";
    ctx.fillRect(px + 10, py + 13, 12, 9);
    ctx.fillRect(px + 13, py + 10, 7, 6);
    ctx.fillStyle = "#c77d4f";
    ctx.fillRect(px + 13, py + 15, 3, 3);
    ctx.fillRect(px + 19, py + 20, 3, 3);
    ctx.fillStyle = "#f0c278";
    ctx.fillRect(px + 14, py + 15, 1, 1);
  }

  drawCampfire(campfire) {
    const ctx = this.context;
    const px = campfire.x * TILE_SIZE;
    const py = campfire.y * TILE_SIZE;

    ctx.fillStyle = "#171f19a8";
    ctx.beginPath();
    ctx.ellipse(px + 16, py + 24, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#82745a";
    ctx.fillRect(px + 6, py + 22, 6, 4);
    ctx.fillRect(px + 20, py + 22, 6, 4);
    ctx.fillRect(px + 10, py + 25, 12, 3);
    ctx.fillStyle = "#765239";
    ctx.fillRect(px + 10, py + 20, 12, 3);
    ctx.fillStyle = "#df9154";
    ctx.fillRect(px + 13, py + 14, 7, 8);
    ctx.fillStyle = "#f5d27a";
    ctx.fillRect(px + 15, py + 11, 3, 8);
    ctx.fillStyle = "#fff0a8";
    ctx.fillRect(px + 16, py + 13, 1, 4);
  }

  drawExit(exit) {
    const ctx = this.context;
    const px = exit.x * TILE_SIZE;
    const py = exit.y * TILE_SIZE;

    ctx.fillStyle = "#785b38";
    ctx.fillRect(px + 5, py + 8, 3, 20);
    ctx.fillRect(px + 24, py + 8, 3, 20);
    ctx.fillRect(px + 5, py + 7, 22, 3);
    ctx.fillStyle = "#e5c16e";
    ctx.fillRect(px + 13, py + 12, 5, 3);
    ctx.fillRect(px + 16, py + 15, 3, 3);
    ctx.fillRect(px + 13, py + 18, 5, 3);
    ctx.fillStyle = "#fff0ac";
    ctx.fillRect(px + 14, py + 15, 2, 3);
  }

  drawWisp(wisp) {
    const ctx = this.context;
    const centerX = wisp.x * TILE_SIZE + 16;
    const centerY = wisp.y * TILE_SIZE + 16;

    ctx.fillStyle = "#d17b6540";
    ctx.beginPath();
    ctx.ellipse(centerX, centerY + 2, 13, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d59475";
    ctx.beginPath();
    ctx.moveTo(centerX, centerY - 11);
    ctx.quadraticCurveTo(centerX + 12, centerY - 8, centerX + 9, centerY + 5);
    ctx.lineTo(centerX + 4, centerY + 11);
    ctx.lineTo(centerX, centerY + 7);
    ctx.lineTo(centerX - 5, centerY + 12);
    ctx.lineTo(centerX - 9, centerY + 5);
    ctx.quadraticCurveTo(centerX - 12, centerY - 8, centerX, centerY - 11);
    ctx.fill();
    ctx.fillStyle = "#ffe0a3";
    ctx.fillRect(centerX - 5, centerY - 2, 3, 2);
    ctx.fillRect(centerX + 3, centerY - 2, 3, 2);
  }

  drawShrine(shrine, lit) {
    const ctx = this.context;
    const px = shrine.x * TILE_SIZE;
    const py = shrine.y * TILE_SIZE;
    const centerX = px + 16;

    if (lit) {
      ctx.fillStyle = "#f1c66332";
      ctx.beginPath();
      ctx.ellipse(centerX, py + 23, 23, 13, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "#665e4b";
    ctx.fillRect(px + 4, py + 22, 24, 7);
    ctx.fillStyle = "#82765c";
    ctx.fillRect(px + 7, py + 8, 18, 16);
    ctx.fillStyle = "#a29672";
    ctx.fillRect(px + 10, py + 5, 12, 5);
    ctx.fillStyle = "#574d3d";
    ctx.fillRect(px + 11, py + 11, 10, 10);
    if (lit) {
      ctx.fillStyle = PALETTE.gold;
      ctx.fillRect(px + 14, py + 11, 4, 7);
      ctx.fillStyle = "#fff0ae";
      ctx.fillRect(px + 15, py + 9, 2, 3);
    } else {
      ctx.fillStyle = "#637158";
      ctx.fillRect(px + 14, py + 14, 4, 4);
    }
    ctx.fillStyle = "#c0ae7d";
    ctx.fillRect(px + 9, py + 10, 2, 2);
    ctx.fillRect(px + 21, py + 10, 2, 2);
  }
}
