import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GameEngine } from "./engine/engine";
import { SAVE_KEY, SAVE_VERSION, clearSave, loadSave, writeSave } from "./save";
import type { ActMap, MapNode, NodeType } from "./engine/types";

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

function chainMap(types: NodeType[]): ActMap {
  const rows: string[][] = types.map((_, i) => [`n${i}`]);
  const nodes: Record<string, MapNode> = {};
  types.forEach((type, i) => {
    nodes[`n${i}`] = {
      id: `n${i}`,
      row: i + 1,
      col: 1,
      type,
      encounterId: type === "battle" || type === "boss" ? "trial-1" : undefined,
      next: i < types.length - 1 ? [`n${i + 1}`] : [],
    };
  });
  return { rows, nodes };
}

describe("localStorage 存档", () => {
  it("写入快照后可读回同一状态，清除后为空", () => {
    const engine = new GameEngine({ seed: 51 });
    engine.startRun();
    const run = engine.snapshot();
    writeSave(run);
    const loaded = loadSave();
    expect(loaded).toEqual(run);
    clearSave();
    expect(loadSave()).toBeNull();
  });

  it("损坏的 JSON、错误版本与已结束的局会被拒绝", () => {
    memory.set(SAVE_KEY, "{not-json");
    expect(loadSave()).toBeNull();

    memory.set(SAVE_KEY, JSON.stringify({ version: 999, run: { phase: "map" } }));
    expect(loadSave()).toBeNull();

    const engine = new GameEngine({ seed: 52 });
    engine.startRun();
    const finished = { ...engine.snapshot(), phase: "victory" as const };
    memory.set(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, savedAt: new Date().toISOString(), run: finished }));
    expect(loadSave()).toBeNull();
  });

  it("读档后继续操作与未中断引擎的同一操作结果一致", () => {
    const original = new GameEngine({ seed: 53 });
    original.startRun();
    const node = original.snapshot().map!.rows[0][0];
    original.enterNode(node);
    const saved = original.snapshot();

    const restored = new GameEngine({ restore: saved });
    expect(restored.snapshot()).toEqual(saved);

    const strikeOriginal = saved.combat!.hand.find((c) => c.defId === "strike");
    const strikeRestored = restored.snapshot().combat!.hand.find((c) => c.defId === "strike");
    expect(strikeOriginal).toBeTruthy();
    expect(strikeRestored).toBeTruthy();
    original.playCard(strikeOriginal!.uid, 0);
    restored.playCard(strikeRestored!.uid, 0);
    expect(restored.snapshot()).toEqual(original.snapshot());
  });

  it("首领奖励阶段可存读档并继续选择", () => {
    const engine = new GameEngine({
      seed: 54,
      deckDefIds: Array(10).fill("strike"),
      map: chainMap(["boss"]),
    });
    engine.startRun();
    engine.enterNode("n0");
    for (let i = 0; i < 4; i++) engine.endTurn();
    for (let i = 0; i < 3; i++) engine.playCard(engine.snapshot().combat!.hand.find((c) => c.defId === "strike")!.uid, 0);
    const run = engine.snapshot();
    expect(run.phase).toBe("boss-reward");
    writeSave(run);
    const loaded = loadSave();
    expect(loaded).toEqual(run);
    const restored = new GameEngine({ restore: loaded! });
    let current = restored.snapshot();
    const reward = current.bossReward!;
    restored.chooseBossRewardCard(reward.cardOptions[0]);
    current = restored.snapshot();
    if (reward.relicOptions.length > 0) restored.chooseBossRewardRelic(reward.relicOptions[0]);
    current = restored.snapshot();
    if (reward.inscriptionOptions.length > 0) restored.chooseBossRewardInscription(reward.inscriptionOptions[0]);
    let finalRun = restored.snapshot();
    expect(finalRun.phase).toBe("map");
    expect(finalRun.act).toBe(2);
    clearSave();
  });

  it("宝箱阶段（含未开启诅咒宝箱）可存读档并继续", () => {
    let found: GameEngine | null = null;
    for (let seed = 1; seed <= 600 && !found; seed++) {
      const engine = new GameEngine({
        seed,
        startingRelics: ["tattered-banner"],
        map: chainMap(["treasure"]),
      });
      engine.startRun();
      engine.enterNode("n0");
      if (engine.snapshot().treasureCursed && !engine.snapshot().treasureOpened) found = engine;
    }
    expect(found).toBeTruthy();
    const run = found!.snapshot();
    writeSave(run);
    const loaded = loadSave();
    expect(loaded).toEqual(run);
    const restored = new GameEngine({ restore: loaded! });
    restored.openCursedTreasure();
    expect(restored.snapshot().relics).toHaveLength(2);
    expect(restored.snapshot().deck.some((c) => c.defId === "greed")).toBe(true);
    restored.continueTreasure();
    expect(restored.snapshot().phase).toBe("map");
    clearSave();
  });

  it("普通宝箱的夹层中立牌预览与领取状态可存读档并继续", () => {
    let found: GameEngine | null = null;
    for (let seed = 1; seed <= 200 && !found; seed++) {
      const engine = new GameEngine({
        seed,
        startingGold: 99,
        startingRelics: ["tattered-banner"],
        map: chainMap(["treasure"]),
      });
      engine.startRun();
      engine.enterNode("n0");
      const run = engine.snapshot();
      if (!run.treasureCursed && run.treasureNeutralCardId) found = engine;
    }
    expect(found).toBeTruthy();
    const run = found!.snapshot();
    writeSave(run);
    const loaded = loadSave();
    expect(loaded).toEqual(run);
    const restored = new GameEngine({ restore: loaded! });
    expect(restored.snapshot().treasureNeutralTaken).toBe(false);
    restored.takeTreasureNeutralCard();
    writeSave(restored.snapshot());
    const reloaded = loadSave();
    expect(reloaded?.treasureNeutralTaken).toBe(true);
    const resumed = new GameEngine({ restore: reloaded! });
    expect(resumed.snapshot().deck.some((card) => card.defId === run.treasureNeutralCardId)).toBe(true);
    expect(() => resumed.takeTreasureNeutralCard()).toThrow();
    resumed.continueTreasure();
    expect(resumed.snapshot().phase).toBe("map");
    expect(resumed.snapshot().treasureNeutralCardId).toBeNull();
    clearSave();
  });
});
