import type { PlayerClass } from "./engine/classes";
import type { Ending, RunState } from "./engine/types";

/**
 * S33 本地对局历史。
 *
 * 设计约束：
 * - 独立 localStorage key，不写入/读取存档 v11（ashen-oath-save-*）与元进度（ashen-oath-meta-v1），
 *   所以历史损坏/配额不足不会影响继续游戏或解锁。
 * - 只记录已结束（victory/defeat）的对局；按 recordedAt 倒序保留最近 RUN_HISTORY_LIMIT 局。
 * - 同一次结束（id = startedAt-seed）只记一次；旧记录可被 normalizeRunHistory 修复/丢弃。
 */
export const RUN_HISTORY_KEY = "ashen-oath-run-history-v1";
export const RUN_HISTORY_LIMIT = 20;
export const RUN_HISTORY_SCHEMA_VERSION = 1;

export type RunHistoryResult = "win" | "loss";

export interface RunHistoryEntry {
  id: string;
  startedAt: number;
  recordedAt: number;
  classId: PlayerClass;
  ascension: number;
  dailyKey: string | null;
  seed: number;
  result: RunHistoryResult;
  ending: Ending | null;
  /** 失败/通关时所处幕（1–3） */
  actReached: number;
  turns: number;
  durationMs: number;
  deckSize: number;
  fightsWon: number;
}

const CLASSES: PlayerClass[] = ["knight", "witch", "ranger"];
const ENDINGS: Ending[] = ["rekindle", "extinguish", "new-oath"];

function toInt(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

function asClass(value: unknown): PlayerClass {
  return value === "witch" || value === "ranger" ? value : "knight";
}

function asEnding(value: unknown): Ending | null {
  return ENDINGS.includes(value as Ending) ? (value as Ending) : null;
}

/** 容错读取：损坏条目丢弃，字段越界截断，按时间倒序去重，最多 20 条 */
export function normalizeRunHistory(raw: unknown): RunHistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, RunHistoryEntry>();
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const data = item as Partial<RunHistoryEntry>;
    if (typeof data.startedAt !== "number" || !Number.isFinite(data.startedAt) || data.startedAt < 0) continue;
    if (typeof data.recordedAt !== "number" || !Number.isFinite(data.recordedAt) || data.recordedAt < 0) continue;
    if (data.result !== "win" && data.result !== "loss") continue;
    if (typeof data.seed !== "number" || !Number.isFinite(data.seed)) continue;
    const startedAt = Math.floor(data.startedAt);
    const recordedAt = Math.max(startedAt, Math.floor(data.recordedAt));
    const seed = data.seed >>> 0;
    const id = typeof data.id === "string" && data.id ? data.id : `${startedAt}-${seed}`;
    const entry: RunHistoryEntry = {
      id,
      startedAt,
      recordedAt,
      classId: asClass(data.classId),
      ascension: toInt(data.ascension, 0, 0, 20),
      dailyKey: typeof data.dailyKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(data.dailyKey) ? data.dailyKey : null,
      seed,
      result: data.result,
      ending: data.result === "win" ? asEnding(data.ending) : null,
      actReached: toInt(data.actReached, 1, 1, 3),
      turns: toInt(data.turns, 0, 0, 1_000_000),
      durationMs: toInt(data.durationMs, 0, 0, 30 * 24 * 60 * 60 * 1000),
      deckSize: toInt(data.deckSize, 0, 0, 10_000),
      fightsWon: toInt(data.fightsWon, 0, 0, 1_000_000),
    };
    const prev = byId.get(id);
    if (!prev || entry.recordedAt > prev.recordedAt) byId.set(id, entry);
  }
  return [...byId.values()].sort((a, b) => b.recordedAt - a.recordedAt || b.startedAt - a.startedAt).slice(0, RUN_HISTORY_LIMIT);
}

/** 只从已结束对局生成记录；未结束返回 null */
export function buildRunHistoryEntry(run: RunState, now = Date.now()): RunHistoryEntry | null {
  if (run.phase !== "victory" && run.phase !== "defeat") return null;
  if (typeof run.startedAt !== "number" || !Number.isFinite(run.startedAt) || run.startedAt < 0) return null;
  if (typeof run.seed !== "number" || !Number.isFinite(run.seed)) return null;
  const startedAt = Math.floor(run.startedAt);
  const recordedAt = Math.max(startedAt, Math.floor(Number.isFinite(now) ? now :Date.now()));
  const result: RunHistoryResult = run.phase === "victory" ? "win" : "loss";
  const seed = run.seed >>> 0;
  return {
    id: `${startedAt}-${seed}`,
    startedAt,
    recordedAt,
    classId: asClass(run.classId),
    ascension: toInt(run.ascension, 0, 0, 20),
    dailyKey: typeof run.dailyKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(run.dailyKey) ? run.dailyKey : null,
    seed,
    result,
    ending: result === "win" ? asEnding(run.ending) : null,
    actReached: toInt(run.act, 1, 1, 3),
    turns: toInt(run.stats?.turns, 0, 0, 1_000_000),
    durationMs: Math.max(0, recordedAt - startedAt),
    deckSize: Array.isArray(run.deck) ? run.deck.length : 0,
    fightsWon: toInt(run.stats?.fightsWon, 0, 0, 1_000_000),
  };
}

/** 追加一条记录：同一局只记一次；超出 20 条时丢弃最旧记录 */
export function appendRunHistory(
  history: readonly RunHistoryEntry[],
  run: RunState,
  now = Date.now(),
): { history: RunHistoryEntry[]; entry: RunHistoryEntry | null; changed: boolean } {
  const base = normalizeRunHistory(history);
  const entry = buildRunHistoryEntry(run, now);
  if (!entry) return { history: base, entry: null, changed: false };
  if (base.some((item) => item.id === entry.id)) return { history: base, entry: null, changed: false };
  return {
    history: [entry, ...base].sort((a, b) => b.recordedAt - a.recordedAt).slice(0, RUN_HISTORY_LIMIT),
    entry,
    changed: true,
  };
}

export function loadRunHistory(): RunHistoryEntry[] {
  try {
    if (typeof window === "undefined" || !window.localStorage) return [];
    const raw = window.localStorage.getItem(RUN_HISTORY_KEY);
    if (!raw) return [];
    return normalizeRunHistory(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveRunHistory(history: readonly RunHistoryEntry[]): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(RUN_HISTORY_KEY, JSON.stringify(normalizeRunHistory(history)));
  } catch {
    // 隐私模式/配额不足：静默失败，不影响本局
  }
}

export function clearRunHistory(): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.removeItem(RUN_HISTORY_KEY);
  } catch {
    // 忽略
  }
}

/** 导出为可附在试玩反馈里的 JSON 字符串（纯数据，不含任何元进度/存档内容） */
export function serializeRunHistory(history: readonly RunHistoryEntry[], now = Date.now()): string {
  return JSON.stringify(
    {
      schemaVersion: RUN_HISTORY_SCHEMA_VERSION,
      source: "Ashen Oath / 灰烬誓约",
      exportedAt: new Date(now).toISOString(),
      entries: normalizeRunHistory(history),
    },
    null,
    2,
  );
}
