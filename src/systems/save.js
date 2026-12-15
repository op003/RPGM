export const SAVE_KEY = "mossfire-save-v1";
export const SAVE_VERSION = 1;

export function createInitialState() {
  return {
    version: SAVE_VERSION,
    started: false,
    questStage: "intro",
    seeds: [],
    shrineLit: false,
    enemyDefeated: false,
    hp: 24,
    potions: 2,
    gold: 12,
    playerX: 4,
    playerY: 10,
    playerFacing: "right",
  };
}

export function loadGameState(storage = getStorage()) {
  const initial = createInitialState();
  if (!storage) return initial;

  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return initial;
    const saved = JSON.parse(raw);
    if (!saved || saved.version !== SAVE_VERSION || typeof saved !== "object") {
      return initial;
    }

    return {
      ...initial,
      started: Boolean(saved.started),
      questStage: ["intro", "gather", "light-shrine", "report", "complete"].includes(saved.questStage)
        ? saved.questStage
        : initial.questStage,
      seeds: Array.isArray(saved.seeds) ? saved.seeds.filter((id) => typeof id === "string") : [],
      shrineLit: Boolean(saved.shrineLit),
      enemyDefeated: Boolean(saved.enemyDefeated),
      hp: clamp(saved.hp, 0, 24),
      potions: clamp(saved.potions, 0, 99),
      gold: clamp(saved.gold, 0, 999999),
      playerX: clamp(saved.playerX, 1, 22),
      playerY: clamp(saved.playerY, 1, 13),
      playerFacing: ["up", "down", "left", "right"].includes(saved.playerFacing)
        ? saved.playerFacing
        : initial.playerFacing,
    };
  } catch {
    return initial;
  }
}

export function saveGameState(state, storage = getStorage()) {
  if (!storage) return false;

  try {
    storage.setItem(SAVE_KEY, JSON.stringify({ ...state, version: SAVE_VERSION }));
    return true;
  } catch {
    return false;
  }
}

function getStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function clamp(value, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return min;
  return Math.min(max, Math.max(min, Math.floor(number)));
}
