const TILE_SIZE = 32;

const TILE_COLORS = {
  ".": "#73945b",
  ",": "#547d4a",
  "=": "#b99b63",
  "~": "#4c8f9b",
  "#": "#344e3a",
};

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    this.context.imageSmoothingEnabled = false;
  }

  draw(world, player, dialogue) {
    const { context: ctx } = this;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    world.tiles.forEach((row, y) => {
      [...row].forEach((tile, x) => {
        this.drawTile(tile, x, y);
      });
    });

    world.npcs.forEach((npc) => this.drawCharacter(npc.x, npc.y, "#d18b4d"));
    this.drawCharacter(player.x, player.y, "#6b8fc1");
    if (dialogue) this.drawDialogue(dialogue);
  }

  drawTile(tile, x, y) {
    const { context: ctx } = this;
    const px = x * TILE_SIZE;
    const py = y * TILE_SIZE;
    ctx.fillStyle = TILE_COLORS[tile] ?? TILE_COLORS["."];
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

    if (tile === ".") {
      ctx.fillStyle = "#8baa68";
      ctx.fillRect(px + ((x * 7 + y * 3) % 23) + 4, py + 22, 2, 2);
    } else if (tile === ",") {
      ctx.fillStyle = "#719052";
      ctx.fillRect(px + 7, py + 8, 3, 10);
      ctx.fillRect(px + 19, py + 15, 3, 9);
    } else if (tile === "=") {
      ctx.fillStyle = "#cfb77c";
      ctx.fillRect(px + 4, py + 8, 7, 2);
      ctx.fillRect(px + 20, py + 23, 6, 2);
    } else if (tile === "~") {
      ctx.fillStyle = "#78b2b1";
      ctx.fillRect(px + 5, py + 9 + ((x + y) % 4), 12, 2);
    } else if (tile === "#") {
      ctx.fillStyle = "#456247";
      ctx.fillRect(px + 5, py + 5, 22, 22);
      ctx.fillStyle = "#587650";
      ctx.fillRect(px + 10, py + 10, 12, 12);
    }
  }

  drawCharacter(x, y, color) {
    const { context: ctx } = this;
    const px = x * TILE_SIZE;
    const py = y * TILE_SIZE;
    ctx.fillStyle = "#2d382c";
    ctx.fillRect(px + 8, py + 25, 17, 4);
    ctx.fillStyle = "#e8c99a";
    ctx.fillRect(px + 11, py + 5, 12, 12);
    ctx.fillStyle = color;
    ctx.fillRect(px + 8, py + 16, 18, 12);
    ctx.fillStyle = "#f4edda";
    ctx.fillRect(px + 14, py + 10, 2, 2);
    ctx.fillRect(px + 19, py + 10, 2, 2);
  }

  drawDialogue(character) {
    const { context: ctx } = this;
    const boxX = 16;
    const boxY = this.canvas.height - 98;
    const boxWidth = this.canvas.width - 32;

    ctx.fillStyle = "#15221fee";
    ctx.fillRect(boxX, boxY, boxWidth, 82);
    ctx.strokeStyle = "#d6c38d";
    ctx.lineWidth = 2;
    ctx.strokeRect(boxX + 1, boxY + 1, boxWidth - 2, 80);

    ctx.fillStyle = "#f0c86c";
    ctx.font = "bold 14px ui-monospace, monospace";
    ctx.fillText(character.name, boxX + 14, boxY + 23);
    ctx.fillStyle = "#f4edda";
    ctx.font = "14px ui-monospace, monospace";
    this.drawWrappedText(character.dialogue, boxX + 14, boxY + 46, boxWidth - 28);

    ctx.fillStyle = "#a9bf91";
    ctx.font = "10px ui-monospace, monospace";
    ctx.textAlign = "right";
    ctx.fillText("Enter to close", boxX + boxWidth - 12, boxY + 70);
    ctx.textAlign = "left";
  }

  drawWrappedText(text, x, y, maxWidth) {
    const { context: ctx } = this;
    const words = text.split(/\s+/);
    let line = "";
    let lineY = y;

    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (ctx.measureText(candidate).width > maxWidth && line) {
        ctx.fillText(line, x, lineY);
        line = word;
        lineY += 17;
      } else {
        line = candidate;
      }
    }

    if (line) ctx.fillText(line, x, lineY);
  }
}
