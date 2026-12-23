import type { RunState } from "./engine/types";

export const SAVE_KEY = "ashen-oath-save-v11";
export const SAVE_VERSION = 11;

interface SaveFile {
  version: number;
  savedAt: string;
  run: RunState;
}

const VALID_PHASES = new Set([
  "map",
  "combat",
  "reward",
  "rest",
  "treasure",
  "shop",
  "event",
  "boss-reward",
  "ending",
  "victory",
  "defeat",
]);

function storage(): Storage | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

/** 简单结构校验：防住损坏或旧版本存档导致读档后立刻崩溃 */
function isValidRun(run: unknown): run is RunState {
  if (!run || typeof run !== "object") return false;
  const r = run as Partial<RunState>;
  if (typeof r.seed !== "number" || typeof r.rng !== "number") return false;
  if (typeof r.startedAt !== "number") return false;
  if (r.classId !== "knight" && r.classId !== "witch" && r.classId !== "ranger") return false;
  if (r.act !== 1 && r.act !== 2 && r.act !== 3) return false;
  if (typeof r.nextBattleEnemyStrength !== "number") return false;
  if (typeof r.thirdCardGroupUnlocked !== "boolean") return false;
  if (typeof r.ascension !== "number" || r.ascension < 0 || r.ascension > 20) return false;
  if (r.dailyKey !== null && typeof r.dailyKey !== "string") return false;
  if (r.ending !== null && r.ending !== "rekindle" && r.ending !== "extinguish" && r.ending !== "new-oath") {
    return false;
  }
  if (typeof r.hiddenBossDefeated !== "boolean") return false;
  if (typeof r.phase !== "string" || !VALID_PHASES.has(r.phase)) return false;
  if (!r.player || typeof r.player.hp !== "number" || typeof r.player.maxHp !== "number") return false;
  if (typeof r.gold !== "number" || !Array.isArray(r.potions)) return false;
  if (!Array.isArray(r.inscriptions)) return false;
  if (typeof r.trueNameEmbers !== "number") return false;
  if (typeof r.treasureGold !== "number" || typeof r.treasureCursed !== "boolean") return false;
  if (!Array.isArray(r.deck) || !Array.isArray(r.relics)) return false;
  if (!r.map || typeof r.map !== "object" || !Array.isArray(r.map.rows) || typeof r.map.nodes !== "object") return false;
  if (typeof r.currentNodeId !== "string" && r.currentNodeId !== null) return false;
  return true;
}

export function loadSave(): RunState | null {
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveFile;
    if (!parsed || parsed.version !== SAVE_VERSION) return null;
    if (!isValidRun(parsed.run)) return null;
    // 已结束的局不应继续
    if (parsed.run.phase === "victory" || parsed.run.phase === "defeat") return null;
    return parsed.run;
  } catch {
    return null;
  }
}

export function writeSave(run: RunState): void {
  const store = storage();
  if (!store) return;
  try {
    const payload: SaveFile = { version: SAVE_VERSION, savedAt: new Date().toISOString(), run };
    store.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch {
    // 存储空间不足或隐私模式：静默失败，不影响当前对局
  }
}

export function clearSave(): void {
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(SAVE_KEY);
  } catch {
    // 忽略
  }
}
