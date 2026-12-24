import { create } from "zustand";
import { GameEngine } from "./engine/engine";
import type { PlayerClass } from "./engine/classes";
import type { Ending, RunState } from "./engine/types";
import { clearSave, loadSave, writeSave } from "./save";
import { applyRunProgress, loadMeta, saveMeta, type MetaProfile } from "./meta";
import { appendRunHistory, loadRunHistory, saveRunHistory } from "./run-history";
import { canStartDaily, getDailyInfo } from "./daily";

function urlSeed(): number | undefined {
  if (typeof window === "undefined") return undefined;
  const raw = new URLSearchParams(window.location.search).get("seed");
  if (!raw) return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n >>> 0 : undefined;
}

function freshSeed(): number {
  return ((Date.now() & 0xffffffff) ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}

function makeEngine(
  seed?: number,
  classId?: PlayerClass,
  startingInscriptionId?: string,
  thirdCardGroupUnlocked = true,
  ascension = 0,
): GameEngine {
  return new GameEngine({
    seed: seed ?? urlSeed() ?? freshSeed(),
    classId,
    startingInscriptions: startingInscriptionId ? [startingInscriptionId] : undefined,
    thirdCardGroupUnlocked,
    ascension,
  });
}

interface GameStore {
  engine: GameEngine;
  run: RunState;
  meta: MetaProfile;
  /** 新解锁提示（全局提示条；不写入持久化） */
  unlockNotice: string[];
  hasSave: boolean;
  dismissUnlockNotice: () => void;
  continueRun: () => void;
  startRun: (classId?: PlayerClass, inscriptionId?: string, ascension?: number) => void;
  startDailyRun: () => void;
  playCard: (cardUid: string, targetIndex?: number) => boolean;
  endTurn: () => void;
  chooseReward: (defId: string | null) => void;
  enterNode: (nodeId: string) => boolean;
  restHeal: () => void;
  restMeditate: () => void;
  restUpgrade: (cardUid: string) => boolean;
  restLeave: () => void;
  continueTreasure: () => void;
  openCursedTreasure: () => void;
  abandonTreasure: () => void;
  takeTreasureNeutralCard: () => boolean;
  leaveShop: () => void;
  refreshShopCards: () => boolean;
  buyShopCard: (index: number) => boolean;
  buyShopNeutralCard: (index: number) => boolean;
  buyShopRelic: (index: number) => boolean;
  buyShopPotion: (index: number) => boolean;
  buyShopRemove: (cardUid: string) => boolean;
  resolveEvent: (optionId: string, cardUid?: string | string[], relicId?: string) => boolean;
  usePotion: (index: number, targetIndex?: number) => boolean;
  chooseBossRewardCard: (defId: string) => boolean;
  chooseBossRewardRelic: (relicId: string) => boolean;
  chooseBossRewardInscription: (inscriptionId: string) => boolean;
  chooseEnding: (ending: Ending) => boolean;
  sayTrueName: () => boolean;
  backToTitle: () => void;
  abandonRun: () => void;
}

const initialMeta = loadMeta();
const initialEngine = makeEngine(undefined, "knight", undefined, initialMeta.thirdCardGroupUnlocked.knight);

export const useGame = create<GameStore>((set, get) => ({
  engine: initialEngine,
  run: initialEngine.snapshot(),
  meta: initialMeta,
  unlockNotice: [],
  hasSave: Boolean(loadSave()),
  dismissUnlockNotice: () => set({ unlockNotice: [] }),

  continueRun: () => {
    const saved = loadSave();
    if (!saved) {
      set({ hasSave: false });
      return;
    }
    const engine = new GameEngine({ restore: saved });
    set({ engine, run: engine.snapshot(), hasSave: true });
  },

  startRun: (classId, inscriptionId, ascensionRequested) => {
    const resolvedClass = classId ?? "knight";
    if (!get().meta.unlockedClasses[resolvedClass]) {
      console.warn(`Class is locked: ${resolvedClass}`);
      return;
    }
    const ascension = Math.min(
      get().meta.ascensionUnlocked[resolvedClass],
      Math.max(0, Math.floor(ascensionRequested ?? 0)),
    );
    const engine = makeEngine(
      undefined,
      resolvedClass,
      inscriptionId,
      get().meta.thirdCardGroupUnlocked[resolvedClass],
      ascension,
    );
    try {
      engine.startRun();
      set({ engine, run: engine.snapshot() });
    } catch (err) {
      console.error(err);
    }
  },

  startDailyRun: () => {
    const info = getDailyInfo();
    if (!canStartDaily(get().meta, info)) {
      console.warn("Daily run is locked: clear the game or unlock the daily class first");
      return;
    }
    // 每日试炼固定：日期种子、职业、开局铭文、进阶 0，并使用完整牌池以保证同一天相同起点与奖励序列
    const engine = new GameEngine({
      seed: info.seed,
      classId: info.classId,
      startingInscriptions: [info.inscriptionId],
      thirdCardGroupUnlocked: true,
      ascension: 0,
      dailyKey: info.key,
    });
    engine.startRun();
    set({ engine, run: engine.snapshot() });
  },

  playCard: (cardUid, targetIndex) => {
    const engine = get().engine;
    try {
      engine.playCard(cardUid, targetIndex);
      set({ run: engine.snapshot() });
      return true;
    } catch (err) {
      console.warn(err);
      return false;
    }
  },

  endTurn: () => {
    const engine = get().engine;
    try {
      engine.endTurn();
      set({ run: engine.snapshot() });
    } catch (err) {
      console.warn(err);
    }
  },

  chooseReward: (defId) => {
    const engine = get().engine;
    try {
      engine.chooseReward(defId);
      set({ run: engine.snapshot() });
    } catch (err) {
      console.error(err);
    }
  },

  enterNode: (nodeId) => {
    const engine = get().engine;
    try {
      engine.enterNode(nodeId);
      set({ run: engine.snapshot() });
      return true;
    } catch (err) {
      console.warn(err);
      return false;
    }
  },

  restHeal: () => {
    const engine = get().engine;
    try {
      engine.restHeal();
      set({ run: engine.snapshot() });
    } catch (err) {
      console.warn(err);
    }
  },

  restMeditate: () => {
    const engine = get().engine;
    try {
      engine.restMeditate();
      set({ run: engine.snapshot() });
    } catch (err) {
      console.warn(err);
    }
  },

  restUpgrade: (cardUid) => {
    const engine = get().engine;
    try {
      engine.restUpgrade(cardUid);
      set({ run: engine.snapshot() });
      return true;
    } catch (err) {
      console.warn(err);
      return false;
    }
  },

  restLeave: () => {
    const engine = get().engine;
    try {
      engine.restLeave();
      set({ run: engine.snapshot() });
    } catch (err) {
      console.warn(err);
    }
  },

  continueTreasure: () => {
    const engine = get().engine;
    try {
      engine.continueTreasure();
      set({ run: engine.snapshot() });
    } catch (err) {
      console.warn(err);
    }
  },

  openCursedTreasure: () => {
    const engine = get().engine;
    try {
      engine.openCursedTreasure();
      set({ run: engine.snapshot() });
    } catch (err) {
      console.warn(err);
    }
  },

  abandonTreasure: () => {
    const engine = get().engine;
    try {
      engine.abandonTreasure();
      set({ run: engine.snapshot() });
    } catch (err) {
      console.warn(err);
    }
  },

  takeTreasureNeutralCard: () => {
    const engine = get().engine;
    try {
      engine.takeTreasureNeutralCard();
      set({ run: engine.snapshot() });
      return true;
    } catch (err) {
      console.warn(err);
      return false;
    }
  },

  leaveShop: () => {
    const engine = get().engine;
    try {
      engine.leaveShop();
      set({ run: engine.snapshot() });
    } catch (err) {
      console.warn(err);
    }
  },

  refreshShopCards: () => {
    const engine = get().engine;
    try {
      engine.refreshShopCards();
      set({ run: engine.snapshot() });
      return true;
    } catch (err) {
      console.warn(err);
      return false;
    }
  },

  buyShopCard: (index) => {
    const engine = get().engine;
    try {
      engine.buyShopCard(index);
      set({ run: engine.snapshot() });
      return true;
    } catch (err) {
      console.warn(err);
      return false;
    }
  },

  buyShopNeutralCard: (index) => {
    const engine = get().engine;
    try {
      engine.buyShopNeutralCard(index);
      set({ run: engine.snapshot() });
      return true;
    } catch (err) {
      console.warn(err);
      return false;
    }
  },

  buyShopRelic: (index) => {
    const engine = get().engine;
    try {
      engine.buyShopRelic(index);
      set({ run: engine.snapshot() });
      return true;
    } catch (err) {
      console.warn(err);
      return false;
    }
  },

  buyShopPotion: (index) => {
    const engine = get().engine;
    try {
      engine.buyShopPotion(index);
      set({ run: engine.snapshot() });
      return true;
    } catch (err) {
      console.warn(err);
      return false;
    }
  },

  buyShopRemove: (cardUid) => {
    const engine = get().engine;
    try {
      engine.buyShopRemove(cardUid);
      set({ run: engine.snapshot() });
      return true;
    } catch (err) {
      console.warn(err);
      return false;
    }
  },

  resolveEvent: (optionId, cardUid, relicId) => {
    const engine = get().engine;
    try {
      engine.resolveEvent(optionId, cardUid, relicId);
      set({ run: engine.snapshot() });
      return true;
    } catch (err) {
      console.warn(err);
      return false;
    }
  },

  usePotion: (index, targetIndex) => {
    const engine = get().engine;
    try {
      engine.usePotion(index, targetIndex);
      set({ run: engine.snapshot() });
      return true;
    } catch (err) {
      console.warn(err);
      return false;
    }
  },

  chooseBossRewardCard: (defId) => {
    const engine = get().engine;
    try {
      engine.chooseBossRewardCard(defId);
      set({ run: engine.snapshot() });
      return true;
    } catch (err) {
      console.warn(err);
      return false;
    }
  },

  chooseBossRewardRelic: (relicId) => {
    const engine = get().engine;
    try {
      engine.chooseBossRewardRelic(relicId);
      set({ run: engine.snapshot() });
      return true;
    } catch (err) {
      console.warn(err);
      return false;
    }
  },

  chooseBossRewardInscription: (inscriptionId) => {
    const engine = get().engine;
    try {
      engine.chooseBossRewardInscription(inscriptionId);
      set({ run: engine.snapshot() });
      return true;
    } catch (err) {
      console.warn(err);
      return false;
    }
  },

  chooseEnding: (ending) => {
    const engine = get().engine;
    try {
      engine.chooseEnding(ending);
      set({ run: engine.snapshot() });
      return true;
    } catch (err) {
      console.warn(err);
      return false;
    }
  },

  sayTrueName: () => {
    const engine = get().engine;
    try {
      engine.sayTrueName();
      set({ run: engine.snapshot() });
      return true;
    } catch (err) {
      console.warn(err);
      return false;
    }
  },

  backToTitle: () => {
    const engine = makeEngine(undefined, "knight", undefined, get().meta.thirdCardGroupUnlocked.knight);
    set({ engine, run: engine.snapshot() });
  },

  abandonRun: () => {
    clearSave();
    const engine = makeEngine(undefined, "knight", undefined, get().meta.thirdCardGroupUnlocked.knight);
    set({ engine, run: engine.snapshot(), hasSave: false });
  },
}));

// 自动存档：任何对局状态变化都写入 localStorage；结束的局清除存档
useGame.subscribe((state, prev) => {
  if (state.run === prev.run) return;
  const run = state.run;
  const progress = applyRunProgress(state.meta, run);
  if (progress.changed) {
    saveMeta(progress.profile);
    useGame.setState({
      meta: progress.profile,
      unlockNotice: progress.unlocks.length ? [...progress.unlocks, ...state.unlockNotice] : state.unlockNotice,
    });
  }
  if (run.phase === "title") {
    useGame.setState({ hasSave: Boolean(loadSave()) });
    return;
  }
  if (run.phase === "victory" || run.phase === "defeat") {
    // S33：本地对局历史独立存储，不进入存档 v11 / 元进度；同局去重，失败/通关均记录。
    const appended = appendRunHistory(loadRunHistory(), run, Date.now());
    if (appended.changed) saveRunHistory(appended.history);
    clearSave();
    useGame.setState({ hasSave: false });
    return;
  }
  writeSave(run);
  if (!state.hasSave) useGame.setState({ hasSave: true });
});
