import { describe, expect, it } from "vitest";
import { GameEngine } from "./engine";
import type { ActMap, MapNode } from "./types";

function treasureMap(): ActMap {
  const node: MapNode = {
    id: "t0",
    row: 1,
    col: 1,
    type: "treasure",
    next: [],
  };
  return { rows: [["t0"]], nodes: { t0: node } };
}

type Outcome = "relic" | "gold" | "cursed";

function openTreasure(seed: number) {
  const engine = new GameEngine({
    seed,
    startingGold: 99,
    startingRelics: ["tattered-banner"],
    map: treasureMap(),
  });
  engine.startRun();
  engine.enterNode("t0");
  const run = engine.snapshot();
  const outcome: Outcome = run.treasureCursed ? "cursed" : run.treasureGold > 0 ? "gold" : "relic";
  return { engine, run, outcome };
}

describe("宝箱：10% 诅咒宝箱，否则 70% 遗物 / 30% 金币", () => {
  it("三种结果均可出现；诅咒宝箱可打开（遗物+贪婪）或放弃", () => {
    const found: Partial<Record<Outcome, ReturnType<typeof openTreasure>>> = {};
    for (let seed = 1; seed <= 600 && Object.keys(found).length < 3; seed++) {
      const result = openTreasure(seed);
      if (!found[result.outcome]) found[result.outcome] = result;
    }
    expect(found.relic).toBeTruthy();
    expect(found.gold).toBeTruthy();
    expect(found.cursed).toBeTruthy();

    // 普通遗物
    const relic = found.relic!;
    expect(relic.run.relics).toHaveLength(2);
    expect(relic.run.treasureRelicId).not.toBeNull();
    relic.engine.continueTreasure();
    expect(relic.engine.snapshot().phase).toBe("map");

    // 金币 30–60
    const gold = found.gold!;
    expect(gold.run.relics).toHaveLength(1);
    expect(gold.run.gold).toBeGreaterThanOrEqual(99 + 30);
    expect(gold.run.gold).toBeLessThanOrEqual(99 + 60);
    gold.engine.continueTreasure();
    expect(gold.engine.snapshot().phase).toBe("map");

    // 诅咒宝箱：未打开前不能直接继续
    const cursed = found.cursed!;
    expect(cursed.run.relics).toHaveLength(1);
    expect(cursed.run.treasureRelicId).not.toBeNull();
    expect(() => cursed.engine.continueTreasure()).toThrow();
    cursed.engine.openCursedTreasure();
    let run = cursed.engine.snapshot();
    expect(run.relics).toHaveLength(2);
    expect(run.deck.some((c) => c.defId === "greed")).toBe(true);
    expect(run.treasureOpened).toBe(true);
    cursed.engine.continueTreasure();
    expect(cursed.engine.snapshot().phase).toBe("map");

    // 放弃：不拿遗物与诅咒
    const abandoned = openTreasure(
      Array.from({ length: 600 }, (_, i) => i + 1).find((seed) => openTreasure(seed).outcome === "cursed")!,
    );
    abandoned.engine.abandonTreasure();
    run = abandoned.engine.snapshot();
    expect(run.relics).toHaveLength(1);
    expect(run.deck.some((c) => c.defId === "greed")).toBe(false);
    expect(run.phase).toBe("map");
  });
});
