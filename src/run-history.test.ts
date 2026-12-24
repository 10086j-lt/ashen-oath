import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  RUN_HISTORY_KEY,
  RUN_HISTORY_LIMIT,
  appendRunHistory,
  buildRunHistoryEntry,
  clearRunHistory,
  loadRunHistory,
  normalizeRunHistory,
  saveRunHistory,
  serializeRunHistory,
  type RunHistoryEntry,
} from "./run-history";
import type { RunState } from "./engine/types";

const memory = new Map<string, string>();
let failWrites = false;

beforeAll(() => {
  (globalThis as unknown as { window: unknown }).window = {
    localStorage: {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (failWrites) throw new Error("QuotaExceededError");
        memory.set(key, value);
      },
      removeItem: (key: string) => {
        memory.delete(key);
      },
    },
  };
});

afterAll(() => {
  delete (globalThis as unknown as { window?: unknown }).window;
});

beforeEach(() => {
  memory.clear();
  failWrites = false;
});

function fakeRun(overrides: Partial<RunState> = {}): RunState {
  return {
    classId: "knight",
    act: 2,
    phase: "victory",
    ending: "rekindle",
    ascension: 19,
    startedAt: 1_000,
    seed: 123456,
    dailyKey: null,
    deck: [{}, {}, {} as never],
    stats: { turns: 42, fightsWon: 9 },
    ...overrides,
  } as unknown as RunState;
}

describe("S33 本地对局历史（独立存储）", () => {
  it("只为已结束对局生成记录，包含职业/进阶/结果/到达幕/回合/种子/时间等字段", () => {
    expect(buildRunHistoryEntry(fakeRun({ phase: "map" }), 5_000)).toBeNull();
    const win = buildRunHistoryEntry(fakeRun(), 61_000);
    expect(win).not.toBeNull();
    expect(win).toMatchObject({
      id: "1000-123456",
      startedAt: 1_000,
      recordedAt: 61_000,
      classId: "knight",
      ascension: 19,
      seed: 123456,
      result: "win",
      ending: "rekindle",
      actReached: 2,
      turns: 42,
      durationMs: 60_000,
      deckSize: 3,
      fightsWon: 9,
      dailyKey: null,
    });
    const loss = buildRunHistoryEntry(fakeRun({ phase: "defeat", ending: "new-oath", act: 3, classId: "witch", ascension: 20 }), 2_000);
    expect(loss).toMatchObject({ result: "loss", ending: null, actReached: 3, classId: "witch", ascension: 20, durationMs: 1_000 });
  });

  it("同一局（startedAt-seed）只记一次；未结束的局不入历史", () => {
    const first = appendRunHistory([], fakeRun(), 5_000);
    expect(first.changed).toBe(true);
    expect(first.history).toHaveLength(1);
    const duplicate = appendRunHistory(first.history, fakeRun(), 9_000);
    expect(duplicate.changed).toBe(false);
    expect(duplicate.entry).toBeNull();
    expect(duplicate.history).toHaveLength(1);
    const running = appendRunHistory(first.history, fakeRun({ phase: "combat", startedAt: 2_000 }), 9_000);
    expect(running.changed).toBe(false);
    expect(running.history).toHaveLength(1);
  });

  it("最多保留最近 20 局，按记录时间倒序，最旧被丢弃", () => {
    let history: RunHistoryEntry[] = [];
    for (let i = 0; i < 25; i++) {
      const next = appendRunHistory(
        history,
        fakeRun({ startedAt: 1_000 + i * 10_000, seed: 100 + i, phase: i % 2 === 0 ? "victory" : "defeat", act: ((i % 3) + 1) as 1 | 2 | 3 }),
        2_000 + i * 10_000,
      );
      expect(next.changed).toBe(true);
      history = next.history;
    }
    expect(history).toHaveLength(RUN_HISTORY_LIMIT);
    expect(history[0].seed).toBe(124);
    expect(history[history.length - 1].seed).toBe(105);
    expect(history.every((entry, index) => index === 0 || history[index - 1].recordedAt >= entry.recordedAt)).toBe(true);
    expect(history.some((entry) => entry.seed < 105)).toBe(false);
  });

  it("normalizeRunHistory 容错：丢弃损坏条目、截断越界字段、按 id 去重并排序", () => {
    const raw = [
      null,
      "oops",
      { id: "bad", startedAt: "x", recordedAt: 1, result: "win", seed: 1 },
      { id: "bad2", startedAt: 1, recordedAt: 2, result: "paused", seed: 1 },
      {
        id: "ok-old",
        startedAt: 100,
        recordedAt: 500,
        classId: "unknown-class",
        ascension: 99,
        seed: -1,
        result: "win",
        ending: "bogus",
        actReached: 9,
        turns: -5,
        durationMs: -1,
        deckSize: 99999,
        fightsWon: -3,
        dailyKey: "not-a-date",
      },
      {
        id: "ok-new",
        startedAt: 200,
        recordedAt: 900,
        classId: "ranger",
        ascension: 7,
        seed: 42,
        result: "loss",
        ending: "rekindle",
        actReached: 3,
        turns: 12,
        durationMs: 700,
        deckSize: 18,
        fightsWon: 5,
        dailyKey: "2026-12-24",
      },
      { id: "ok-new", startedAt: 200, recordedAt: 800, classId: "knight", seed: 42, result: "loss" },
    ];
    const normalized = normalizeRunHistory(raw);
    expect(normalized).toHaveLength(2);
    expect(normalized[0]).toMatchObject({
      id: "ok-new",
      classId: "ranger",
      ascension: 7,
      result: "loss",
      ending: null,
      actReached: 3,
      turns: 12,
      dailyKey: "2026-12-24",
    });
    expect(normalized[1]).toMatchObject({
      id: "ok-old",
      classId: "knight",
      ascension: 20,
      seed: 4294967295,
      ending: null,
      actReached: 3,
      turns: 0,
      durationMs: 0,
      deckSize: 10000,
      fightsWon: 0,
      dailyKey: null,
    });
    expect(normalizeRunHistory({ not: "array" })).toEqual([]);
  });

  it("load/save/clear 使用独立 key，不触碰元进度；坏 JSON 与配额失败都不抛错", () => {
    memory.set("ashen-oath-meta-v1", JSON.stringify({ totalRuns: 7 }));
    const entry = buildRunHistoryEntry(fakeRun(), 5_000)!;
    saveRunHistory([entry]);
    expect(memory.has(RUN_HISTORY_KEY)).toBe(true);
    expect(memory.has("ashen-oath-save-v1")).toBe(false);
    expect(JSON.parse(memory.get("ashen-oath-meta-v1")!).totalRuns).toBe(7);
    expect(loadRunHistory()).toHaveLength(1);

    memory.set(RUN_HISTORY_KEY, "{not-json");
    expect(loadRunHistory()).toEqual([]);

    failWrites = true;
    expect(() => saveRunHistory([entry])).not.toThrow();
    expect(JSON.parse(memory.get("ashen-oath-meta-v1")!).totalRuns).toBe(7);
    failWrites = false;

    clearRunHistory();
    expect(memory.has(RUN_HISTORY_KEY)).toBe(false);
    expect(memory.has("ashen-oath-meta-v1")).toBe(true);
  });

  it("导出 JSON 为可附在试玩反馈里的纯历史数据", () => {
    const history = appendRunHistory([], fakeRun(), 5_000).history;
    const parsed = JSON.parse(serializeRunHistory(history, 12_345)) as {
      schemaVersion: number;
      source: string;
      exportedAt: string;
      entries: RunHistoryEntry[];
    };
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.source).toContain("Ashen Oath");
    expect(parsed.exportedAt).toBe(new Date(12_345).toISOString());
    expect(parsed.entries).toHaveLength(1);
    expect(parsed.entries[0]).toMatchObject({ seed: 123456, classId: "knight", result: "win", turns: 42 });
    expect(JSON.stringify(parsed)).not.toContain("totalRuns");
  });
});
