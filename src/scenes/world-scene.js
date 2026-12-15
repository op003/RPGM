import { Input } from "../core/input.js";
import { isWalkable, startingVillage, worldAreas } from "../data/starting-village.js";
import { DIRECTIONS, Player } from "../entities/player.js";
import { Renderer } from "../rendering/renderer.js";
import { BattleSystem, PLAYER_MAX_HP } from "../systems/battle.js";
import { QuestSystem, QUEST_SEED_COUNT, QUEST_STAGES } from "../systems/quest.js";
import { createInitialState, loadGameState, saveGameState } from "../systems/save.js";
import { craftPotion, gatherResource } from "../systems/resources.js";

const KEY_ACTIONS = new Map([
  ["1", "attack"],
  ["2", "guard"],
  ["3", "potion"],
]);

export class WorldScene {
  constructor(canvas, { storage } = {}) {
    this.areas = worldAreas;
    this.storage = storage;
    this.state = loadGameState(storage);
    this.world = this.areas[this.state.areaId] ?? startingVillage;
    this.state.areaId = this.world.id;
    this.quest = new QuestSystem(this.state);
    this.player = this.createPlayerFromSave();
    this.input = new Input();
    this.renderer = new Renderer(canvas);
    this.dialogue = null;
    this.battle = null;
    this.touchDirection = null;
    this.previousTime = 0;
    this.ui = this.getUi();

    this.bindUi();
    this.updateUi();
    if (this.state.started) this.hideTitleScreen();
    this.renderer.draw(this.world, this.player, this.state);
  }

  start() {
    requestAnimationFrame((time) => this.tick(time));
  }

  tick(time) {
    const deltaSeconds = Math.min((time - this.previousTime) / 1000, 0.05);
    this.previousTime = time;
    this.update(deltaSeconds);
    this.renderer.draw(this.world, this.player, this.state);
    requestAnimationFrame((nextTime) => this.tick(nextTime));
  }

  update(deltaSeconds) {
    if (!this.state.started) {
      this.input.endFrame();
      return;
    }

    if (this.battle) {
      const key = [...KEY_ACTIONS.keys()].find((candidate) => this.input.consumePress(candidate));
      if (key) this.performBattleAction(KEY_ACTIONS.get(key));
      this.input.endFrame();
      return;
    }

    if (this.dialogue) {
      if (this.input.consumePress("Enter", " ", "Escape")) this.closeDialogue();
      this.input.endFrame();
      return;
    }

    if (this.input.consumePress("Enter", " ")) {
      this.interact();
    } else {
      const previousX = this.player.x;
      const previousY = this.player.y;
      this.player.update(deltaSeconds, this.input.movementDirection(this.touchDirection), this.world);
      if (previousX !== this.player.x || previousY !== this.player.y) {
        this.ui.locationLabel.textContent = this.getLocationName();
      }
      this.handleAreaExit();
    }
    this.input.endFrame();
  }

  beginAdventure() {
    if (this.state.started) return;
    this.state.started = true;
    this.hideTitleScreen();
    this.updateUi();
    this.save(true);
  }

  interact() {
    if (!this.state.started || this.battle || this.dialogue) return;
    const offset = DIRECTIONS[this.player.facing];
    if (!offset) return;
    const target = { x: this.player.x + offset.x, y: this.player.y + offset.y };

    const npc = (this.world.npcs ?? []).find((character) => isAt(character, target));
    if (npc) return this.interactWithNpc(npc);

    const seed = (this.world.seeds ?? []).find(
      (item) => !this.state.seeds.includes(item.id) && (isAt(item, target) || isAt(item, this.player)),
    );
    if (seed) return this.interactWithSeed(seed);

    const resource = (this.world.resources ?? []).find(
      (item) => isAt(item, target) || isAt(item, this.player),
    );
    if (resource) return this.interactWithResource(resource);

    if (this.world.campfire && (isAt(this.world.campfire, target) || isAt(this.world.campfire, this.player))) {
      return this.interactWithCampfire();
    }

    if (this.world.shrine && (isAt(this.world.shrine, target) || isAt(this.world.shrine, this.player))) {
      return this.interactWithShrine();
    }

    if (this.world.wisp && !this.state.enemyDefeated && (isAt(this.world.wisp, target) || isAt(this.world.wisp, this.player))) {
      return this.beginBattle();
    }

    this.showDialogue({
      speaker: "บันทึกการเดินทาง",
      role: "",
      initials: "✦",
      text: "มีเพียงเสียงใบไม้ไหวตอบกลับมา ลองหันหน้าเข้าหาคนหรือสิ่งของใกล้ ๆ แล้วกดโต้ตอบ",
    });
  }

  interactWithResource(resource) {
    const result = gatherResource(this.state, this.world.id, resource);
    if (!result.success) {
      this.showDialogue({
        speaker: "บันทึกการเดินทาง",
        role: "",
        initials: "✦",
        text: `${resource.name} เพิ่งถูกเก็บไป จะงอกกลับมาในอีก ${Math.ceil(result.cooldownMs / 1000)} วินาที`,
      });
      return;
    }

    const gathered = result.gathered.map(({ label, amount }) => `${label} ×${amount}`);
    this.showDialogue({
      speaker: "บันทึกการเดินทาง",
      role: "",
      initials: "✦",
      text: `เก็บ${resource.name}ได้แล้ว ${gathered.join(" และ ")} เก็บของจากจุดนี้ได้อีกเมื่อมันงอกกลับมา`,
    });
    this.updateUi();
    this.setJournal(`คุณเก็บ${resource.name}ได้ ${gathered.join(" และ ")} จุดเก็บของในแผนที่จะฟื้นตัวตามเวลา`);
    this.save(true);
  }

  interactWithCampfire() {
    const result = craftPotion(this.state);
    if (!result.success) {
      const message = result.reason === "capacity"
        ? "พกยาได้สูงสุด 99 ขวดแล้ว ใช้ยาบางส่วนก่อนค่อยมาปรุงเพิ่ม"
        : "กองไฟยังอุ่นอยู่ ถ้ามีสมุนไพร 2 ใบกับเบอร์รี่ 1 ผล จะปรุงยาเพิ่มได้ ออกไปเก็บของแล้วกลับมาลองอีกครั้ง";
      this.showDialogue({ speaker: "บันทึกการเดินทาง", role: "", initials: "✦", text: message });
      return;
    }

    this.showDialogue({
      speaker: "บันทึกการเดินทาง",
      role: "",
      initials: "✦",
      text: "คุณปรุงยาฟื้นพลังเพิ่มได้หนึ่งขวด ใช้สมุนไพร 2 ใบกับเบอร์รี่ 1 ผล",
    });
    this.updateUi();
    this.save(true);
  }

  handleAreaExit() {
    const exit = (this.world.exits ?? []).find((gate) => isAt(gate, this.player));
    const nextWorld = exit && this.areas[exit.target];
    if (!exit || !nextWorld) return;

    this.world = nextWorld;
    this.state.areaId = nextWorld.id;
    this.player.x = exit.spawn.x;
    this.player.y = exit.spawn.y;
    this.player.facing = exit.facing ?? (nextWorld.id === "village" ? "left" : "right");
    this.player.moveCooldown = 0.2;
    this.showDialogue({
      speaker: "บันทึกการเดินทาง",
      role: "",
      initials: "✦",
      text: `คุณเดินทางมาถึง${nextWorld.regionLabel} สำรวจเส้นทาง เก็บวัตถุดิบ และมองหาแสงอำพันที่ซ่อนอยู่`,
    });
    this.updateUi();
    this.save(true);
  }

  interactWithNpc(npc) {
    if (npc.id !== "mira") return;

    switch (this.state.questStage) {
      case QUEST_STAGES.INTRO:
        this.quest.start();
        this.showDialogue({
          speaker: npc.name,
          role: npc.role,
          initials: npc.initials,
          text: "คุณมาทันพอดี แสงของศาลเจ้าเก่ากำลังจะดับ ช่วยตามหาเมล็ดเพลิงสามเมล็ด แล้วนำไปจุดศาลเจ้าทางตะวันออกได้ไหม?",
        });
        this.setJournal("มีราขอให้คุณตามหาเมล็ดเพลิงสามเมล็ด เพื่อจุดศาลเจ้าเก่าทางตะวันออก");
        this.updateUi();
        this.save(true);
        return;
      case QUEST_STAGES.GATHER:
        this.showDialogue({
          speaker: npc.name,
          role: npc.role,
          initials: npc.initials,
          text: `คุณพบเมล็ดเพลิงแล้ว ${this.quest.seedCount} จาก ${QUEST_SEED_COUNT} เมล็ด ลองสำรวจทุ่งหญ้าและชายป่าดูนะ`,
        });
        return;
      case QUEST_STAGES.LIGHT_SHRINE:
        this.showDialogue({
          speaker: npc.name,
          role: npc.role,
          initials: npc.initials,
          text: "เมล็ดเพลิงครบแล้ว! ศาลเจ้าเก่าอยู่ทางตะวันออก เดินตามทางหินไปแล้วจุดมันให้ทีนะ",
        });
        return;
      case QUEST_STAGES.REPORT:
        this.quest.complete();
        this.state.gold += 20;
        this.showDialogue({
          speaker: npc.name,
          role: npc.role,
          initials: npc.initials,
          text: "แสงกลับมาแล้วจริง ๆ! หุบเขาจะไม่ต้องมืดมนอีกต่อไป รับเหรียญนี่ไว้ ขอบคุณที่ช่วยพวกเรานะ",
        });
        this.setJournal("ศาลเจ้าเก่ากลับมาส่องแสง มีรามอบรางวัลให้ และหมู่บ้านก็มีความหวังอีกครั้ง");
        this.updateUi();
        this.save(true);
        return;
      default:
        this.showDialogue({
          speaker: npc.name,
          role: npc.role,
          initials: npc.initials,
          text: "แสงดวงแรกกลับมาแล้ว ขอบคุณนะนักเดินทาง บางทีในป่าอาจยังมีเรื่องรอให้คุณค้นพบอีก",
        });
    }
  }

  interactWithSeed(seed) {
    if (this.state.questStage === QUEST_STAGES.INTRO) {
      this.showDialogue({
        speaker: "บันทึกการเดินทาง",
        role: "",
        initials: "✦",
        text: "เมล็ดสีอำพันส่องแสงแผ่วเบา ควรคุยกับมีราก่อนว่าจะนำมันไปทำอะไร",
      });
      return;
    }

    if (!this.quest.collectSeed(seed.id)) return;
    const count = this.quest.seedCount;
    const message = count === QUEST_SEED_COUNT
      ? "คุณเก็บเมล็ดเพลิงเมล็ดสุดท้ายได้ครบแล้ว ศาลเจ้าเก่ารออยู่ทางตะวันออก"
      : `คุณเก็บเมล็ดเพลิงได้ ${count} จาก ${QUEST_SEED_COUNT} เมล็ด แสงอุ่น ๆ ส่องผ่านฝ่ามือ`;
    this.showDialogue({ speaker: "บันทึกการเดินทาง", role: "", initials: "✦", text: message });
    this.setJournal(count === QUEST_SEED_COUNT
      ? "คุณรวบรวมเมล็ดเพลิงครบแล้ว เหลือเพียงนำไปจุดศาลเจ้าเก่า"
      : `คุณพบเมล็ดเพลิง ${count} จาก ${QUEST_SEED_COUNT} เมล็ด ยังมีแสงอีกส่วนหนึ่งซ่อนอยู่ในป่า`);
    this.updateUi();
    this.save(true);
  }

  interactWithShrine() {
    if (this.quest.lightShrine()) {
      this.showDialogue({
        speaker: "บันทึกการเดินทาง",
        role: "",
        initials: "✦",
        text: "เมล็ดเพลิงลอยขึ้นเหนือแท่นหิน เปลวไฟสีทองค่อย ๆ ลุกโชน ศาลเจ้าเก่าตื่นขึ้นแล้ว! กลับไปบอกมีราเถอะ",
      });
      this.setJournal("ศาลเจ้าเก่าติดไฟอีกครั้ง แสงสีทองทอดยาวไปทั่วชายป่า");
      this.updateUi();
      this.save(true);
      return;
    }

    const message = this.state.shrineLit
      ? "เปลวไฟบนศาลเจ้าส่องสว่างนิ่งสงบ กลับไปบอกมีราได้แล้ว"
      : this.quest.seedCount < QUEST_SEED_COUNT
        ? "ศาลเจ้าเก่ามืดสนิท ต้องใช้เมล็ดเพลิงสามเมล็ดเพื่อปลุกมันให้ตื่น"
        : "ศาลเจ้ารอเมล็ดเพลิงอยู่ ลองยืนตรงหน้าแท่นหินแล้วกดโต้ตอบอีกครั้ง";
    this.showDialogue({ speaker: "บันทึกการเดินทาง", role: "", initials: "✦", text: message });
  }

  beginBattle() {
    this.battle = new BattleSystem({ hp: this.state.hp, potions: this.state.potions });
    this.dialogue = null;
    this.ui.dialoguePanel.hidden = true;
    this.ui.battleOverlay.hidden = false;
    this.updateBattleUi(this.battle.snapshot());
  }

  performBattleAction(action) {
    if (!this.battle) return;
    const result = this.battle.act(action);
    this.state.hp = result.playerHp;
    this.state.potions = result.potions;

    if (result.outcome === "victory") {
      this.state.enemyDefeated = true;
      this.state.gold += 8;
      this.battle = null;
      this.ui.battleOverlay.hidden = true;
      this.showDialogue({
        speaker: "บันทึกการเดินทาง",
        role: "",
        initials: "✦",
        text: "ภูตหลงทางสลายไปแล้ว เหลือเพียงแสงอำพันดวงเล็ก ๆ และเหรียญ 8 เหรียญที่ตกอยู่บนทาง",
      });
      this.setJournal("คุณช่วยภูตหลงทางให้พ้นจากเงามืด และพบว่ามันไม่ได้เป็นศัตรูโดยแท้จริง");
      this.updateUi();
      this.save(true);
      return;
    }

    if (result.outcome === "defeat") {
      this.battle = null;
      this.state.hp = PLAYER_MAX_HP;
      this.player.x = this.world.playerStart.x;
      this.player.y = this.world.playerStart.y;
      this.player.facing = this.world.playerStart.facing;
      this.ui.battleOverlay.hidden = true;
      this.showDialogue({
        speaker: "บันทึกการเดินทาง",
        role: "",
        initials: "✦",
        text: "แสงจากหมู่บ้านช่วยพาคุณกลับมาอย่างปลอดภัย พักฟื้นจนเต็มแล้ว ลองเตรียมยาให้พร้อมก่อนเผชิญหน้ากับภูตอีกครั้ง",
      });
      this.updateUi();
      this.save(true);
      return;
    }

    this.updateBattleUi(result);
    this.updateUi();
  }

  showDialogue({ speaker, role = "", initials = "✦", text }) {
    this.dialogue = { speaker, role, initials, text };
    this.ui.dialogueSpeaker.textContent = speaker;
    this.ui.dialogueRole.textContent = role;
    this.ui.dialoguePortrait.textContent = initials;
    this.ui.dialogueText.textContent = text;
    this.ui.dialoguePanel.hidden = false;
  }

  closeDialogue() {
    if (!this.dialogue) return;
    this.dialogue = null;
    this.ui.dialoguePanel.hidden = true;
  }

  updateBattleUi(battle) {
    this.ui.battleLog.textContent = battle.message;
    this.ui.enemyHpText.textContent = `${battle.enemyHp} / ${battle.enemyMaxHp}`;
    this.ui.enemyHpBar.style.width = `${(battle.enemyHp / battle.enemyMaxHp) * 100}%`;
    this.ui.battleActions.forEach((button) => {
      if (button.dataset.battleAction === "potion") {
        button.disabled = battle.potions <= 0 || battle.playerHp >= battle.maxHp;
        const hint = button.querySelector("small");
        if (hint) hint.textContent = `เหลือ ${battle.potions} ขวด`;
      }
    });
  }

  updateUi() {
    const hp = Math.max(0, Math.min(PLAYER_MAX_HP, this.state.hp));
    this.ui.hpText.innerHTML = `${hp} <small>/ ${PLAYER_MAX_HP}</small>`;
    this.ui.hpBar.style.width = `${(hp / PLAYER_MAX_HP) * 100}%`;
    this.ui.potionCount.textContent = String(this.state.potions);
    this.ui.goldCount.textContent = String(this.state.gold);
    this.ui.saveButton.disabled = !this.state.started;

    const seedCount = this.quest.seedCount;
    const descriptions = {
      [QUEST_STAGES.INTRO]: {
        state: "ยังไม่เริ่ม",
        description: "ตามหามีราที่ทางเดินของหมู่บ้าน เพื่อฟังเรื่องศาลเจ้าเก่า",
      },
      [QUEST_STAGES.GATHER]: {
        state: "กำลังดำเนินการ",
        description: "สำรวจทุ่งและชายป่า เก็บเมล็ดเพลิงให้ครบสามเมล็ด",
      },
      [QUEST_STAGES.LIGHT_SHRINE]: {
        state: "ครบแล้ว",
        description: "นำเมล็ดเพลิงทั้งสามไปจุดศาลเจ้าเก่าทางตะวันออก",
      },
      [QUEST_STAGES.REPORT]: {
        state: "รอรายงาน",
        description: "ศาลเจ้าส่องแสงแล้ว กลับไปเล่าให้มีราฟัง",
      },
      [QUEST_STAGES.COMPLETE]: {
        state: "สำเร็จ",
        description: "แสงดวงแรกกลับคืนสู่หุบเขาแล้ว ยังมีเรื่องราวอีกมากรออยู่ในป่า",
      },
    };
    const questView = descriptions[this.state.questStage] ?? descriptions[QUEST_STAGES.INTRO];
    this.ui.questState.textContent = questView.state;
    this.ui.questDescription.textContent = questView.description;
    this.ui.questProgress.hidden = this.state.questStage === QUEST_STAGES.INTRO || this.state.questStage === QUEST_STAGES.COMPLETE;
    this.ui.questProgressLabel.textContent = this.state.questStage === QUEST_STAGES.REPORT ? "ศาลเจ้าเก่า" : "เมล็ดเพลิงที่พบ";
    this.ui.questProgressCount.textContent = this.state.questStage === QUEST_STAGES.REPORT ? "จุดแล้ว" : `${seedCount} / ${QUEST_SEED_COUNT}`;
    this.ui.questProgressBar.style.width = `${this.state.questStage === QUEST_STAGES.REPORT ? 100 : (seedCount / QUEST_SEED_COUNT) * 100}%`;
    this.ui.locationLabel.textContent = this.getLocationName();
    this.ui.worldName.textContent = this.world.regionLabel;
    this.ui.worldSubtitle.textContent = this.world.regionSubtitle;
    this.ui.areaCaption.textContent = this.world.regionLabel;
    this.ui.herbCount.textContent = String(this.state.materials.herbs);
    this.ui.berryCount.textContent = String(this.state.materials.berries);
    this.ui.oreCount.textContent = String(this.state.materials.ore);

    const journal = this.getJournalText();
    this.ui.journalEntry.textContent = journal;
    this.ui.saveStatus.textContent = this.state.started ? "ความคืบหน้าพร้อมบันทึก" : "ยังไม่มีเซฟ";
  }

  getJournalText() {
    if (this.state.enemyDefeated) return "คุณช่วยภูตหลงทางให้พ้นจากเงามืด และพบว่ามันไม่ได้เป็นศัตรูโดยแท้จริง";
    if (this.state.questStage === QUEST_STAGES.COMPLETE) return "แสงดวงแรกกลับคืนสู่หมู่บ้าน มีรามอบรางวัลให้ และทุกคนเริ่มมีความหวังอีกครั้ง";
    if (this.state.questStage === QUEST_STAGES.REPORT) return "ศาลเจ้าเก่าติดไฟอีกครั้ง เหลือเพียงกลับไปบอกมีราให้รู้ข่าว";
    if (this.state.questStage === QUEST_STAGES.LIGHT_SHRINE) return "คุณรวบรวมเมล็ดเพลิงครบแล้ว ศาลเจ้าเก่าอยู่ทางตะวันออกของป่า";
    if (this.state.questStage === QUEST_STAGES.GATHER) return "มีราขอให้คุณช่วยตามหาเมล็ดเพลิงสามเมล็ด เพื่อจุดศาลเจ้าเก่า";
    return "ชาวบ้านเล่าว่าแสงเล็ก ๆ ในป่าจะปรากฏขึ้น เมื่อมีใครสักคนต้องการความช่วยเหลือ";
  }

  getLocationName() {
    if (this.world.id === "forest") {
      if (this.player.x >= 17 && this.player.y >= 10) return this.state.shrineLit ? "ศาลเจ้าที่ตื่นแล้ว" : "ทางไปศาลเจ้าเก่า";
      if (this.player.x >= 14) return "ลานหินกลางป่า";
      if (this.player.x <= 7 && this.player.y <= 5) return "พงเห็ดเรืองแสง";
      return "ทางเดินป่าเฟิร์น";
    }
    if (this.player.x >= 17 && this.player.y >= 10) return "ประตูสู่ป่าเฟิร์น";
    if (this.player.x >= 12) return "ชายป่าทางตะวันออก";
    if (this.player.x <= 7 && this.player.y <= 5) return "ทุ่งเมล็ดเฟิร์น";
    return "ทางเดินหมู่บ้าน";
  }

  setJournal(text) {
    this.ui.journalEntry.textContent = text;
  }

  save(quiet = false) {
    const snapshot = {
      ...this.state,
      playerX: this.player.x,
      playerY: this.player.y,
      playerFacing: this.player.facing,
    };
    const saved = saveGameState(snapshot, this.storage);
    this.ui.saveStatus.textContent = saved ? "บันทึกแล้ว" : "บันทึกไม่ได้ในเบราว์เซอร์นี้";
    if (!quiet) this.showDialogue({ speaker: "บันทึกการเดินทาง", role: "", initials: "✦", text: saved ? "บันทึกความคืบหน้าไว้ในอุปกรณ์นี้แล้ว" : "เบราว์เซอร์นี้ไม่อนุญาตให้บันทึกข้อมูล" });
    return saved;
  }

  resetAdventure() {
    const shouldReset = typeof globalThis.confirm !== "function"
      || globalThis.confirm("เริ่มการผจญภัยใหม่ใช่ไหม? ความคืบหน้าที่บันทึกไว้จะถูกลบ");
    if (!shouldReset) return;

    try {
      this.storage?.removeItem("mossfire-save-v1");
      if (!this.storage && globalThis.localStorage) globalThis.localStorage.removeItem("mossfire-save-v1");
    } catch {
      // Starting a fresh in-memory adventure is still possible when storage is blocked.
    }
    this.state = createInitialState();
    this.world = startingVillage;
    this.quest = new QuestSystem(this.state);
    this.player = new Player(this.world.playerStart.x, this.world.playerStart.y, this.world.playerStart.facing);
    this.battle = null;
    this.dialogue = null;
    this.ui.dialoguePanel.hidden = true;
    this.ui.battleOverlay.hidden = true;
    this.ui.titleScreen.classList.remove("is-hidden");
    this.updateUi();
    this.renderer.draw(this.world, this.player, this.state);
  }

  bindUi() {
    this.ui.beginButton.addEventListener("click", () => this.beginAdventure());
    this.ui.saveButton.addEventListener("click", () => this.save());
    this.ui.resetButton.addEventListener("click", () => this.resetAdventure());
    this.ui.dialogueContinue.addEventListener("click", () => this.closeDialogue());
    this.ui.touchInteract.addEventListener("click", () => this.interact());

    this.ui.battleActions.forEach((button) => {
      button.addEventListener("click", () => this.performBattleAction(button.dataset.battleAction));
    });

    this.ui.touchKeys.forEach((button) => {
      const release = () => {
        if (this.touchDirection === button.dataset.direction) this.touchDirection = null;
      };
      button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        this.touchDirection = button.dataset.direction;
        button.setPointerCapture?.(event.pointerId);
      });
      button.addEventListener("pointerup", release);
      button.addEventListener("pointercancel", release);
      button.addEventListener("lostpointercapture", release);
    });
  }

  getUi() {
    const byId = (id) => {
      const element = document.getElementById(id);
      if (!element) throw new Error(`Missing game interface element: #${id}`);
      return element;
    };
    return {
      titleScreen: byId("title-screen"),
      beginButton: byId("begin-button"),
      saveButton: byId("save-button"),
      resetButton: byId("reset-button"),
      saveStatus: byId("save-status"),
      dialoguePanel: byId("dialogue-panel"),
      dialogueSpeaker: byId("dialogue-speaker"),
      dialogueRole: byId("dialogue-role"),
      dialoguePortrait: byId("dialogue-portrait"),
      dialogueText: byId("dialogue-text"),
      dialogueContinue: byId("dialogue-continue"),
      battleOverlay: byId("battle-overlay"),
      battleLog: byId("battle-log"),
      enemyHpText: byId("enemy-hp-text"),
      enemyHpBar: byId("enemy-hp-bar"),
      battleActions: [...document.querySelectorAll("[data-battle-action]")],
      touchKeys: [...document.querySelectorAll("[data-direction]")],
      touchInteract: byId("touch-interact"),
      hpText: byId("hp-text"),
      hpBar: byId("hp-bar"),
      potionCount: byId("potion-count"),
      goldCount: byId("gold-count"),
      herbCount: byId("herb-count"),
      berryCount: byId("berry-count"),
      oreCount: byId("ore-count"),
      worldName: byId("world-name"),
      worldSubtitle: byId("world-subtitle"),
      areaCaption: byId("area-caption"),
      questState: byId("quest-state"),
      questTitle: byId("quest-title"),
      questDescription: byId("quest-description"),
      questProgress: byId("quest-progress"),
      questProgressLabel: byId("quest-progress-label"),
      questProgressCount: byId("quest-progress-count"),
      questProgressBar: byId("quest-progress-bar"),
      journalEntry: byId("journal-text"),
      locationLabel: byId("location-label"),
    };
  }

  createPlayerFromSave() {
    const start = this.world.playerStart;
    const savedX = Number.isInteger(this.state.playerX) ? this.state.playerX : start.x;
    const savedY = Number.isInteger(this.state.playerY) ? this.state.playerY : start.y;
    const player = new Player(savedX, savedY, this.state.playerFacing);
    if (!this.state.started || !isValidPlayerPosition(this.world, savedX, savedY)) {
      player.x = start.x;
      player.y = start.y;
      player.facing = start.facing;
    }
    return player;
  }

  hideTitleScreen() {
    this.ui.titleScreen.classList.add("is-hidden");
  }
}

function isAt(first, second) {
  return first.x === second.x && first.y === second.y;
}

function isValidPlayerPosition(world, x, y) {
  const tile = world.tiles[y]?.[x];
  return Boolean(tile) && !["#", "~", "H", "h"].includes(tile)
    && !world.npcs.some((npc) => isAt(npc, { x, y }));
}
