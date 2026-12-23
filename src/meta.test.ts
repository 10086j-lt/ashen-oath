import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  META_KEY,
  applyRunProgress,
  defaultMeta,
  loadMeta,
  normalizeMeta,
  saveMeta,
  type MetaProfile,
} from "./meta";
import { getRewardPool, THIRD_GROUP_CARD_IDS } from "./engine/cards";
import { GameEngine } from "./engine/engine";
import type { ActMap, MapNode, NodeType, RunState } from "./engine/types";

const memory = new Map<string, string>();

beforeAll(() => {
  (globalThis as unknown as { window: unknown }).window = {
    localStorage: {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => {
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

function fakeRun(overrides: Partial<RunState> = {}): RunState {
  return {
    classId: "knight",
    act: 1,
    phase: "map",
    ending: null,
    ascension: 0,
    startedAt: 1,
    ...overrides,
  } as RunState;
}

function chainMap(types: NodeType[]): ActMap {
  const rows: string[][] = types.map((_, i) => [`n${i}`]);
  const nodes: Record<string, MapNode> = {};
  types.forEach((type, i) => {
    nodes[`n${i}`] = { id: `n${i}`, row: i + 1, col: 1, type, next: i < types.length - 1 ? [`n${i + 1}`] : [] };
  });
  return { rows, nodes };
}

describe("元进度解锁", () => {
  it("默认只有骑士可用，三个职业的第三组牌都未解锁", () => {
    const meta = defaultMeta();
    expect(meta.unlockedClasses).toEqual({ knight: true, witch: false, ranger: false });
    expect(meta.thirdCardGroupUnlocked).toEqual({ knight: false, witch: false, ranger: false });
    expect(meta.completedRuns).toEqual({ knight: 0, witch: 0, ranger: 0 });
  });

  it("击败第一幕 Boss 解锁女巫；普通幕内状态不解锁", () => {
    const before = defaultMeta();
    const early = applyRunProgress(before, fakeRun({ act: 1, phase: "map" }));
    expect(early.changed).toBe(false);
    expect(early.profile.unlockedClasses.witch).toBe(false);
    const afterBoss = applyRunProgress(before, fakeRun({ act: 1, phase: "boss-reward" }));
    expect(afterBoss.changed).toBe(true);
    expect(afterBoss.profile.unlockedClasses.witch).toBe(true);
    expect(afterBoss.profile.unlockedClasses.ranger).toBe(false);
    const act2 = applyRunProgress(before, fakeRun({ act: 2, phase: "map" }));
    expect(act2.profile.unlockedClasses.witch).toBe(true);
  });

  it("首次通关任意结局解锁游侠；失败不会解锁游侠，但计入完成局数", () => {
    const meta = defaultMeta();
    expect(meta.unlockedClasses.ranger).toBe(false);
    const loss = applyRunProgress(meta, fakeRun({ act: 2, phase: "defeat", startedAt: 10, classId: "knight" }));
    expect(loss.profile.unlockedClasses.ranger).toBe(false);
    expect(loss.profile.completedRuns.knight).toBe(1);
    expect(loss.profile.losses).toBe(1);
    const win = applyRunProgress(loss.profile, fakeRun({ act: 3, phase: "victory", ending: "rekindle", startedAt: 20 }));
    expect(win.profile.unlockedClasses.ranger).toBe(true);
    expect(win.profile.wins).toBe(1);
    expect(win.profile.endingCounts.rekindle).toBe(1);
    expect(win.profile.completedRuns.knight).toBe(2);
    // 同一局重复上报不会重复计数
    const repeat = applyRunProgress(win.profile, fakeRun({ act: 3, phase: "victory", ending: "rekindle", startedAt: 20 }));
    expect(repeat.changed).toBe(false);
    expect(repeat.profile.completedRuns.knight).toBe(2);
  });

  it("全新档案解锁路径可达：仅骑士可开局 → 第一幕 Boss 解锁女巫 → 通关解锁游侠与进阶 1", () => {
    let meta = defaultMeta();
    expect(meta.unlockedClasses).toEqual({ knight: true, witch: false, ranger: false });
    expect(meta.ascensionUnlocked.knight).toBe(0);
    meta = applyRunProgress(meta, fakeRun({ classId: "knight", act: 1, phase: "boss-reward", startedAt: 50 })).profile;
    expect(meta.unlockedClasses.witch).toBe(true);
    expect(meta.unlockedClasses.ranger).toBe(false);
    expect(meta.ascensionUnlocked.knight).toBe(0);
    meta = applyRunProgress(
      meta,
      fakeRun({ classId: "knight", act: 3, phase: "victory", ending: "rekindle", startedAt: 51, ascension: 0 }),
    ).profile;
    expect(meta.unlockedClasses.ranger).toBe(true);
    expect(meta.ascensionUnlocked.knight).toBe(1);
  });

  it("同一职业完成 5 局后解锁该职业第三组牌", () => {
    let meta = defaultMeta();
    for (let i = 1; i <= 4; i++) {
      meta = applyRunProgress(meta, fakeRun({ act: 1, phase: "defeat", startedAt: 100 + i })).profile;
    }
    expect(meta.completedRuns.knight).toBe(4);
    expect(meta.thirdCardGroupUnlocked.knight).toBe(false);
    meta = applyRunProgress(meta, fakeRun({ act: 1, phase: "defeat", startedAt: 200 })).profile;
    expect(meta.completedRuns.knight).toBe(5);
    expect(meta.thirdCardGroupUnlocked.knight).toBe(true);
    expect(meta.thirdCardGroupUnlocked.witch).toBe(false);
  });

  it("进阶解锁：首次通关解锁进阶1；仅通关当前最高进阶解锁下一级；失败不解锁；最高20", () => {
    let meta = defaultMeta();
    meta = applyRunProgress(meta, fakeRun({ phase: "defeat", startedAt: 1 })).profile;
    expect(meta.ascensionUnlocked.knight).toBe(0);
    meta = applyRunProgress(meta, fakeRun({ phase: "victory", ending: "rekindle", startedAt: 2 })).profile;
    expect(meta.ascensionUnlocked.knight).toBe(1);
    // 0 级再通关不会继续解锁
    meta = applyRunProgress(meta, fakeRun({ phase: "victory", ending: "rekindle", startedAt: 3 })).profile;
    expect(meta.ascensionUnlocked.knight).toBe(1);
    // 通关当前最高（1）→ 解锁 2
    meta = applyRunProgress(meta, fakeRun({ phase: "victory", ending: "extinguish", startedAt: 4, ascension: 1 })).profile;
    expect(meta.ascensionUnlocked.knight).toBe(2);
    // 通关低于当前最高（1 < 2）不解锁
    meta = applyRunProgress(meta, fakeRun({ phase: "victory", ending: "rekindle", startedAt: 5, ascension: 1 })).profile;
    expect(meta.ascensionUnlocked.knight).toBe(2);
    // 通关当前最高（2）→ 3
    meta = applyRunProgress(meta, fakeRun({ phase: "victory", ending: "new-oath", startedAt: 6, ascension: 2 })).profile;
    expect(meta.ascensionUnlocked.knight).toBe(3);
    // 其他职业独立
    expect(meta.ascensionUnlocked.witch).toBe(0);
    // 达到 20 后不再增加
    meta.ascensionUnlocked.knight = 20;
    meta = applyRunProgress(meta, fakeRun({ phase: "victory", ending: "rekindle", startedAt: 7, ascension: 20 })).profile;
    expect(meta.ascensionUnlocked.knight).toBe(20);
  });

  it("读写元进度；损坏或缺失字段会被修复，骑士始终可用", () => {
    const saved = defaultMeta();
    saved.unlockedClasses.witch = true;
    saved.completedRuns.knight = 3;
    saveMeta(saved);
    expect(loadMeta()).toEqual(saved);

    memory.set(META_KEY, "{not-json");
    expect(loadMeta().unlockedClasses.knight).toBe(true);
    memory.set(META_KEY, JSON.stringify({ unlockedClasses: { knight: false }, completedRuns: { knight: 2 } }));
    const repaired = normalizeMeta(JSON.parse(memory.get(META_KEY)!));
    expect(repaired.unlockedClasses.knight).toBe(true);
    expect(repaired.completedRuns.knight).toBe(2);
    expect(repaired.unlockedClasses.witch).toBe(false);
  });

  it("每日试炼最佳成绩：失败按到达回合数取更远，通关覆盖失败；同类型取更好成绩", () => {
    let meta = defaultMeta();
    const run = (
      phase: "defeat" | "victory",
      turns: number,
      startedAt: number,
      ending: "rekindle" | "extinguish" | "new-oath" | null = null,
    ) =>
      fakeRun({
        phase,
        startedAt,
        ending,
        dailyKey: "2026-12-20",
        seed: 1234,
        stats: { fightsWon: 0, enemiesDefeated: 0, cardsPlayed: 0, damageDealt: 0, turns },
      });
    meta = applyRunProgress(meta, run("defeat", 10, 1), 5000).profile;
    expect(meta.dailyBest["2026-12-20"]).toMatchObject({ cleared: false, turns: 10, updatedAt: 5000 });
    meta = applyRunProgress(meta, run("defeat", 12, 2), 6000).profile;
    expect(meta.dailyBest["2026-12-20"].turns).toBe(12);
    meta = applyRunProgress(meta, run("defeat", 8, 3), 7000).profile;
    expect(meta.dailyBest["2026-12-20"].turns).toBe(12);
    meta = applyRunProgress(meta, run("victory", 20, 4, "rekindle"), 8000).profile;
    expect(meta.dailyBest["2026-12-20"]).toMatchObject({ cleared: true, turns: 20, ending: "rekindle" });
    meta = applyRunProgress(meta, run("victory", 25, 5, "rekindle"), 9000).profile;
    expect(meta.dailyBest["2026-12-20"].turns).toBe(20);
    meta = applyRunProgress(meta, run("victory", 18, 6, "new-oath"), 10000).profile;
    expect(meta.dailyBest["2026-12-20"]).toMatchObject({ cleared: true, turns: 18, ending: "new-oath" });
  });

  it("图鉴：首次在牌组/奖励/商店/战斗/事件中见到条目时解锁，并去重", () => {
    const engine = new GameEngine({ seed: 1, encounterIds: ["boss-selwyn"] });
    engine.startRun();
    const first = applyRunProgress(defaultMeta(), engine.snapshot());
    expect(first.profile.discoveredCards).toEqual(expect.arrayContaining(["strike", "defend", "shield-bash"]));
    expect(first.profile.discoveredRelics).toContain("tattered-banner");
    expect(first.profile.discoveredEnemies).toContain("gatewarden");
    const again = applyRunProgress(first.profile, engine.snapshot());
    expect(again.changed).toBe(false);
    expect(again.profile.discoveredEnemies.filter((id) => id === "gatewarden")).toHaveLength(1);

    const offers = fakeRun({
      rewardOptions: ["cleave"],
      shop: {
        cards: [{ defId: "heavy-blow", upgraded: false, price: 50, sold: false }],
        neutralCards: [{ defId: "torch", upgraded: false, price: 50, sold: false }],
        relics: [{ relicId: "sharpening-stone", price: 150, sold: false }],
        potions: [],
        removalUsed: false,
        refreshes: 0,
      },
      treasureNeutralCardId: "iron-shard",
      eventsSeen: ["broken-sword-grave"],
      currentEventId: "monastery-cellar",
    });
    const discovered = applyRunProgress(again.profile, offers).profile;
    expect(discovered.discoveredCards).toEqual(
      expect.arrayContaining(["cleave", "heavy-blow", "torch", "iron-shard"]),
    );
    expect(discovered.discoveredRelics).toContain("sharpening-stone");
    expect(discovered.discoveredEvents).toEqual(expect.arrayContaining(["broken-sword-grave", "monastery-cellar"]));
  });

  it("统计与解锁提示：记录最快通关、职业胜场、解锁文案；重复上报不再提示", () => {
    const start = defaultMeta();
    const bossDown = applyRunProgress(start, fakeRun({ act: 1, phase: "boss-reward", startedAt: 1000 }));
    expect(bossDown.unlocks).toContain("新职业解锁：女巫");
    expect(bossDown.profile.winsByClass.knight).toBe(0);
    const winRun = fakeRun({
      act: 3,
      phase: "victory",
      ending: "rekindle",
      startedAt: 1000,
      ascension: 0,
    });
    const win = applyRunProgress(bossDown.profile, winRun, 66_000);
    expect(win.profile.winsByClass.knight).toBe(1);
    expect(win.profile.fastestWinMs).toBe(65_000);
    expect(win.unlocks).toEqual(expect.arrayContaining(["新职业解锁：游侠", "骑士 进阶 1 已解锁"]));
    const repeat = applyRunProgress(win.profile, winRun, 99_000);
    expect(repeat.changed).toBe(false);
    expect(repeat.unlocks).toEqual([]);
    expect(repeat.profile.fastestWinMs).toBe(65_000);
    const faster = applyRunProgress(
      win.profile,
      fakeRun({ act: 3, phase: "victory", ending: "extinguish", startedAt: 2000, ascension: 1 }),
      52_000,
    );
    expect(faster.profile.fastestWinMs).toBe(50_000);
    expect(faster.profile.winsByClass.knight).toBe(2);
    expect(faster.unlocks).toContain("骑士 进阶 2 已解锁");
  });
});

describe("第三组牌卡池", () => {
  it("解锁前奖励池排除第三组牌，解锁后包含全部第三组牌", () => {
    const locked = new Set(getRewardPool(false));
    const unlocked = new Set(getRewardPool(true));
    for (const cls of ["knight", "witch", "ranger"] as const) {
      for (const id of THIRD_GROUP_CARD_IDS[cls]) {
        expect(locked.has(id)).toBe(false);
        expect(unlocked.has(id)).toBe(true);
      }
    }
    expect(locked.size).toBe(48); // 每职业 16 张 × 3
    expect(unlocked.size).toBe(72);
  });

  it("未解锁时商店不会出售第三组牌；解锁后可以出现", () => {
    const lockedIds = new Set(Object.values(THIRD_GROUP_CARD_IDS).flat());
    for (let seed = 1; seed <= 25; seed++) {
      const engine = new GameEngine({
        seed,
        startingGold: 1000,
        thirdCardGroupUnlocked: false,
        deckDefIds: Array(10).fill("strike"),
        map: chainMap(["shop"]),
      });
      engine.startRun();
      engine.enterNode("n0");
      for (const offer of engine.snapshot().shop!.cards) {
        expect(lockedIds.has(offer.defId)).toBe(false);
      }
    }
    // 解锁后的商店在多个种子下允许出现第三组牌（不要求每个种子都出现）
    let sawThirdGroup = false;
    for (let seed = 1; seed <= 80 && !sawThirdGroup; seed++) {
      const engine = new GameEngine({
        seed,
        startingGold: 1000,
        thirdCardGroupUnlocked: true,
        deckDefIds: Array(10).fill("strike"),
        map: chainMap(["shop"]),
      });
      engine.startRun();
      engine.enterNode("n0");
      sawThirdGroup = engine.snapshot().shop!.cards.some((offer) => lockedIds.has(offer.defId));
    }
    expect(sawThirdGroup).toBe(true);
  });
});
