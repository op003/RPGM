export const QUEST_SEED_COUNT = 3;

export const QUEST_STAGES = Object.freeze({
  INTRO: "intro",
  GATHER: "gather",
  LIGHT_SHRINE: "light-shrine",
  REPORT: "report",
  COMPLETE: "complete",
});

export class QuestSystem {
  constructor(state) {
    this.state = state;
    if (!Array.isArray(this.state.seeds)) this.state.seeds = [];
    if (!Object.values(QUEST_STAGES).includes(this.state.questStage)) {
      this.state.questStage = QUEST_STAGES.INTRO;
    }
  }

  get seedCount() {
    return this.state.seeds.length;
  }

  start() {
    if (this.state.questStage !== QUEST_STAGES.INTRO) return false;
    this.state.questStage = QUEST_STAGES.GATHER;
    return true;
  }

  collectSeed(seedId) {
    if (this.state.questStage !== QUEST_STAGES.GATHER) return false;
    if (this.state.seeds.includes(seedId)) return false;

    this.state.seeds.push(seedId);
    if (this.seedCount >= QUEST_SEED_COUNT) {
      this.state.questStage = QUEST_STAGES.LIGHT_SHRINE;
    }
    return true;
  }

  lightShrine() {
    if (this.state.questStage !== QUEST_STAGES.LIGHT_SHRINE) return false;
    this.state.shrineLit = true;
    this.state.questStage = QUEST_STAGES.REPORT;
    return true;
  }

  complete() {
    if (this.state.questStage !== QUEST_STAGES.REPORT) return false;
    this.state.questStage = QUEST_STAGES.COMPLETE;
    return true;
  }
}
