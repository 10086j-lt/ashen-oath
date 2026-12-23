import { CLASS_DEFS, type PlayerClass } from "./engine/classes";
import type { Ending, RunState } from "./engine/types";
import { CARD_DEFS } from "./engine/cards";
import { RELIC_DEFS } from "./engine/relics";
import { ENEMY_DEFS } from "./engine/enemies";
import { EVENTS } from "./engine/events";
import { getClassDefL, t } from "./i18n";

export const META_KEY = "ashen-oath-meta-v1";
export const META_VERSION = 1;

export interface MetaProfile {
  version: number;
  /** 职业解锁：骑士初始可用，女巫首次击败第一幕 Boss，游侠首次通关任意结局 */
  unlockedClasses: Record<PlayerClass, boolean>;
  /** 每职业已完成的局数（胜利或失败均计） */
  completedRuns: Record<PlayerClass, number>;
  /** 每职业第 3 组牌是否已解锁（该职业完成 5 局后解锁） */
  thirdCardGroupUnlocked: Record<PlayerClass, boolean>;
  /** 每职业已解锁的最高进阶等级（0–20；通关当前最高进阶解锁下一级） */
  ascensionUnlocked: Record<PlayerClass, number>;
  totalRuns: number;
  wins: number;
  losses: number;
  winsByClass: Record<PlayerClass, number>;
  /** 最快通关用时（毫秒）；尚未通关为 null */
  fastestWinMs: number | null;
  endingCounts: Record<Ending, number>;
  /** 图鉴：首次在牌组/奖励/商店/事件结果中见到卡牌时解锁 */
  discoveredCards: string[];
  /** 图鉴：首次拥有或在奖励/商店/宝箱中见到遗物时解锁 */
  discoveredRelics: string[];
  /** 图鉴：首次在战斗中遇到敌人时解锁 */
  discoveredEnemies: string[];
  /** 图鉴：首次进入/遇到事件时解锁 */
  discoveredEvents: string[];
  /** 每日试炼本地最佳成绩：key 为 YYYY-MM-DD */
  dailyBest: Record<string, DailyBest>;
  /** 已计入统计的最近一局 startedAt，避免同一局被重复计数 */
  lastRecordedRunStartedAt: number | null;
}

export interface DailyBest {
  classId: PlayerClass;
  seed: number;
  cleared: boolean;
  ending: Ending | null;
  turns: number;
  updatedAt: number;
}

const CLASSES: PlayerClass[] = ["knight", "witch", "ranger"];

export function defaultMeta(): MetaProfile {
  return {
    version: META_VERSION,
    unlockedClasses: { knight: true, witch: false, ranger: false },
    completedRuns: { knight: 0, witch: 0, ranger: 0 },
    thirdCardGroupUnlocked: { knight: false, witch: false, ranger: false },
    ascensionUnlocked: { knight: 0, witch: 0, ranger: 0 },
    totalRuns: 0,
    wins: 0,
    losses: 0,
    winsByClass: { knight: 0, witch: 0, ranger: 0 },
    fastestWinMs: null,
    endingCounts: { rekindle: 0, extinguish: 0, "new-oath": 0 },
    discoveredCards: [],
    discoveredRelics: [],
    discoveredEnemies: [],
    discoveredEvents: [],
    dailyBest: {},
    lastRecordedRunStartedAt: null,
  };
}

/** 兼容旧版/缺字段/损坏的元进度：能读出的字段保留，其余用默认值补齐 */
export function normalizeMeta(raw: unknown): MetaProfile {
  const base = defaultMeta();
  if (!raw || typeof raw !== "object") return base;
  const data = raw as Partial<MetaProfile>;
  for (const cls of CLASSES) {
    if (typeof data.unlockedClasses?.[cls] === "boolean") base.unlockedClasses[cls] = data.unlockedClasses[cls]!;
    if (typeof data.completedRuns?.[cls] === "number") {
      base.completedRuns[cls] = Math.max(0, Math.floor(data.completedRuns[cls]!));
    }
    if (typeof data.thirdCardGroupUnlocked?.[cls] === "boolean") {
      base.thirdCardGroupUnlocked[cls] = data.thirdCardGroupUnlocked[cls]!;
    }
    if (typeof data.ascensionUnlocked?.[cls] === "number") {
      base.ascensionUnlocked[cls] = Math.min(20, Math.max(0, Math.floor(data.ascensionUnlocked[cls]!)));
    }
  }
  if (typeof data.totalRuns === "number") base.totalRuns = Math.max(0, Math.floor(data.totalRuns));
  if (typeof data.wins === "number") base.wins = Math.max(0, Math.floor(data.wins));
  if (typeof data.losses === "number") base.losses = Math.max(0, Math.floor(data.losses));
  for (const cls of CLASSES) {
    if (typeof data.winsByClass?.[cls] === "number") {
      base.winsByClass[cls] = Math.max(0, Math.floor(data.winsByClass[cls]!));
    }
  }
  if (typeof data.fastestWinMs === "number" && data.fastestWinMs >= 0) {
    base.fastestWinMs = Math.floor(data.fastestWinMs);
  }
  if (data.endingCounts && typeof data.endingCounts === "object") {
    for (const ending of ["rekindle", "extinguish", "new-oath"] as Ending[]) {
      if (typeof data.endingCounts[ending] === "number") {
        base.endingCounts[ending] = Math.max(0, Math.floor(data.endingCounts[ending]!));
      }
    }
  }
  if (typeof data.lastRecordedRunStartedAt === "number") base.lastRecordedRunStartedAt = data.lastRecordedRunStartedAt;
  if (Array.isArray(data.discoveredCards)) {
    base.discoveredCards = [...new Set(data.discoveredCards.filter((id): id is string => typeof id === "string"))];
  }
  if (Array.isArray(data.discoveredRelics)) {
    base.discoveredRelics = [...new Set(data.discoveredRelics.filter((id): id is string => typeof id === "string"))];
  }
  if (Array.isArray(data.discoveredEnemies)) {
    base.discoveredEnemies = [...new Set(data.discoveredEnemies.filter((id): id is string => typeof id === "string"))];
  }
  if (Array.isArray(data.discoveredEvents)) {
    base.discoveredEvents = [...new Set(data.discoveredEvents.filter((id): id is string => typeof id === "string"))];
  }
  if (data.dailyBest && typeof data.dailyBest === "object") {
    for (const [key, rawBest] of Object.entries(data.dailyBest)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !rawBest || typeof rawBest !== "object") continue;
      const best = rawBest as Partial<DailyBest>;
      const classId = CLASSES.includes(best.classId as PlayerClass) ? (best.classId as PlayerClass) : "knight";
      const ending =
        best.ending === "rekindle" || best.ending === "extinguish" || best.ending === "new-oath"
          ? best.ending
          : null;
      base.dailyBest[key] = {
        classId,
        seed: typeof best.seed === "number" ? best.seed >>> 0 : 0,
        cleared: best.cleared === true,
        ending,
        turns: typeof best.turns === "number" ? Math.max(0, Math.floor(best.turns)) : 0,
        updatedAt: typeof best.updatedAt === "number" ? Math.max(0, Math.floor(best.updatedAt)) : 0,
      };
    }
  }
  // 骑士永远可用（避免坏档把游戏锁死）
  base.unlockedClasses.knight = true;
  return base;
}

export function loadMeta(): MetaProfile {
  try {
    if (typeof window === "undefined" || !window.localStorage) return defaultMeta();
    const raw = window.localStorage.getItem(META_KEY);
    if (!raw) return defaultMeta();
    return normalizeMeta(JSON.parse(raw));
  } catch {
    return defaultMeta();
  }
}

export function saveMeta(profile: MetaProfile): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(META_KEY, JSON.stringify(profile));
  } catch {
    // 隐私模式/配额不足：静默失败，不影响本局
  }
}

function classOf(run: RunState): PlayerClass {
  return run.classId === "witch" || run.classId === "ranger" ? run.classId : "knight";
}

const KNOWN_CARDS = new Set(Object.keys(CARD_DEFS));
const KNOWN_RELICS = new Set(Object.keys(RELIC_DEFS));
const KNOWN_ENEMIES = new Set(Object.keys(ENEMY_DEFS));
const KNOWN_EVENTS = new Set(Object.keys(EVENTS));

function mergeDiscovered(
  current: string[],
  candidates: Iterable<string>,
  valid: Set<string>,
): { next: string[]; changed: boolean } {
  const next = [...current];
  const seen = new Set(current);
  let changed = false;
  for (const id of candidates) {
    if (typeof id === "string" && valid.has(id) && !seen.has(id)) {
      seen.add(id);
      next.push(id);
      changed = true;
    }
  }
  return { next, changed };
}

export interface MetaProgressResult {
  profile: MetaProfile;
  changed: boolean;
  /** 本次新解锁的提示文案（用于全局提示条） */
  unlocks: string[];
}

/** 根据当前局状态更新元进度（幂等：同一局结束只计一次；同时更新图鉴与统计） */
export function applyRunProgress(profile: MetaProfile, run: RunState, now = Date.now()): MetaProgressResult {
  const next: MetaProfile = {
    ...profile,
    unlockedClasses: { ...profile.unlockedClasses },
    completedRuns: { ...profile.completedRuns },
    thirdCardGroupUnlocked: { ...profile.thirdCardGroupUnlocked },
    ascensionUnlocked: { ...profile.ascensionUnlocked },
    endingCounts: { ...profile.endingCounts },
    winsByClass: { ...profile.winsByClass },
    discoveredCards: [...profile.discoveredCards],
    discoveredRelics: [...profile.discoveredRelics],
    discoveredEnemies: [...profile.discoveredEnemies],
    discoveredEvents: [...profile.discoveredEvents],
    dailyBest: { ...profile.dailyBest },
  };
  const unlocks: string[] = [];
  let changed = false;
  const classId = classOf(run);
  const className = getClassDefL(CLASS_DEFS[classId]).name;

  // 首次击败第一幕 Boss（任意职业）→ 解锁女巫
  if (
    !next.unlockedClasses.witch &&
    (run.act >= 2 || (run.act === 1 && run.phase === "boss-reward"))
  ) {
    next.unlockedClasses.witch = true;
    unlocks.push(t("unlock.newClassWitch"));
    changed = true;
  }
  // 首次通关任意结局 → 解锁游侠
  if (!next.unlockedClasses.ranger && run.phase === "victory") {
    next.unlockedClasses.ranger = true;
    unlocks.push(t("unlock.newClassRanger"));
    changed = true;
  }

  const finished = run.phase === "victory" || run.phase === "defeat";
  if (finished && next.lastRecordedRunStartedAt !== run.startedAt) {
    next.lastRecordedRunStartedAt = run.startedAt;
    next.completedRuns[classId] += 1;
    next.totalRuns += 1;
    if (run.phase === "victory") {
      next.wins += 1;
      next.winsByClass[classId] += 1;
      if (run.ending) next.endingCounts[run.ending] += 1;
      const elapsed = Math.max(0, now - run.startedAt);
      if (next.fastestWinMs === null || elapsed < next.fastestWinMs) next.fastestWinMs = elapsed;
    } else {
      next.losses += 1;
    }
    if (next.completedRuns[classId] >= 5 && !next.thirdCardGroupUnlocked[classId]) {
      next.thirdCardGroupUnlocked[classId] = true;
      unlocks.push(t("unlock.thirdGroup", { className }));
    }
    if (run.dailyKey) {
      const candidate: DailyBest = {
        classId,
        seed: run.seed >>> 0,
        cleared: run.phase === "victory",
        ending: run.ending,
        turns: run.stats?.turns ?? 0,
        updatedAt: now,
      };
      const previous = next.dailyBest[run.dailyKey];
      const better =
        !previous ||
        (!previous.cleared && candidate.cleared) ||
        (previous.cleared === candidate.cleared &&
          (candidate.cleared ? candidate.turns < previous.turns : candidate.turns > previous.turns));
      if (better) next.dailyBest[run.dailyKey] = candidate;
    }
    changed = true;
  }

  // 通关该职业当前最高进阶 → 解锁下一级（首次通关 = 0 级 → 解锁进阶 1；最高 20）
  if (
    run.phase === "victory" &&
    run.ascension === next.ascensionUnlocked[classId] &&
    next.ascensionUnlocked[classId] < 20
  ) {
    next.ascensionUnlocked[classId] += 1;
    unlocks.push(t("unlock.ascension", { className, level: next.ascensionUnlocked[classId] }));
    changed = true;
  }

  // 图鉴：首次遇到即记录
  const cardCandidates = [
    ...(run.deck ?? []).map((card) => card.defId),
    ...(run.rewardOptions ?? []),
    ...(run.shop?.cards ?? []).map((offer) => offer.defId),
    ...(run.shop?.neutralCards ?? []).map((offer) => offer.defId),
    ...(run.treasureNeutralCardId ? [run.treasureNeutralCardId] : []),
    ...(run.bossReward?.cardOptions ?? []),
  ];
  const mergedCards = mergeDiscovered(next.discoveredCards, cardCandidates, KNOWN_CARDS);
  if (mergedCards.changed) {
    next.discoveredCards = mergedCards.next;
    changed = true;
  }

  const relicCandidates = [
    ...(run.relics ?? []),
    ...(run.rewardRelicId ? [run.rewardRelicId] : []),
    ...(run.treasureRelicId ? [run.treasureRelicId] : []),
    ...(run.shop?.relics ?? []).map((offer) => offer.relicId),
    ...(run.bossReward?.relicOptions ?? []),
  ];
  const mergedRelics = mergeDiscovered(next.discoveredRelics, relicCandidates, KNOWN_RELICS);
  if (mergedRelics.changed) {
    next.discoveredRelics = mergedRelics.next;
    changed = true;
  }

  const mergedEnemies = mergeDiscovered(
    next.discoveredEnemies,
    (run.combat?.enemies ?? []).map((enemy) => enemy.defId),
    KNOWN_ENEMIES,
  );
  if (mergedEnemies.changed) {
    next.discoveredEnemies = mergedEnemies.next;
    changed = true;
  }

  const mergedEvents = mergeDiscovered(
    next.discoveredEvents,
    [...(run.eventsSeen ?? []), ...(run.currentEventId ? [run.currentEventId] : [])],
    KNOWN_EVENTS,
  );
  if (mergedEvents.changed) {
    next.discoveredEvents = mergedEvents.next;
    changed = true;
  }

  return { profile: changed ? next : profile, changed, unlocks };
}
