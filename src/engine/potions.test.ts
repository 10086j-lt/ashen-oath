import { describe, expect, it } from "vitest";
import { GameEngine } from "./engine";
import type { ActMap, MapNode, NodeType } from "./types";

function chainMap(types: NodeType[], encounterId = "trial-1"): ActMap {
  const rows: string[][] = types.map((_, i) => [`n${i}`]);
  const nodes: Record<string, MapNode> = {};
  types.forEach((type, i) => {
    nodes[`n${i}`] = {
      id: `n${i}`,
      row: i + 1,
      col: 1,
      type,
      encounterId: type === "battle" || type === "boss" || type === "elite" ? encounterId : undefined,
      next: i < types.length - 1 ? [`n${i + 1}`] : [],
    };
  });
  return { rows, nodes };
}

function battleEngine(startingPotions: string[], options: { startingHp?: number; deck?: string[]; relics?: string[] } = {}) {
  const engine = new GameEngine({
    seed: 71,
    startingHp: options.startingHp,
    startingRelics: options.relics,
    startingPotions,
    encounterIds: ["debug-dummy"],
    deckDefIds: options.deck ?? Array(10).fill("strike"),
  });
  engine.startRun();
  return engine;
}

describe("药水系统", () => {
  it("治疗药水可在战斗中使用（上限为最大生命），也可在战斗外使用", () => {
    const engine = battleEngine(["heal"], { startingHp: 75 });
    engine.endTurn(); // 训练木桩攻击 5
    expect(engine.snapshot().player.hp).toBe(70);
    engine.usePotion(0);
    let run = engine.snapshot();
    expect(run.player.hp).toBe(75);
    expect(run.potions).toHaveLength(0);

    const outsideBase = new GameEngine({
      seed: 72,
      startingHp: 40,
      startingPotions: ["heal"],
      map: chainMap(["rest"]),
    });
    outsideBase.startRun();
    const damaged = outsideBase.snapshot();
    damaged.player.hp = 25;
    const outside = new GameEngine({ restore: damaged });
    outside.usePotion(0);
    run = outside.snapshot();
    expect(run.player.hp).toBe(40);
    expect(run.potions).toHaveLength(0);
  });

  it("战斗外不能使用非治疗药水", () => {
    const engine = new GameEngine({ seed: 73, startingPotions: ["fire"], map: chainMap(["rest"]) });
    engine.startRun();
    expect(() => engine.usePotion(0)).toThrow();
  });

  it("火焰药水造成 12 点状态伤害，不受力量加成影响", () => {
    const engine = battleEngine(["fire"], { relics: ["tattered-banner", "iron-amulet"] });
    engine.usePotion(0, 0);
    const run = engine.snapshot();
    expect(run.combat!.enemies[0].hp).toBe(88);
    expect(run.combat!.energy).toBe(3);
    expect(run.potions).toHaveLength(0);
  });

  it("铁皮药水获得 12 点格挡", () => {
    const engine = battleEngine(["iron"]);
    engine.usePotion(0);
    expect(engine.snapshot().combat!.block).toBe(12);
  });

  it("力量/敏捷/能量/洞察/毒药/余烬药水效果", () => {
    const engine = battleEngine(
      ["strength", "dexterity", "energy", "insight", "poison", "ember"],
      { deck: Array(10).fill("strike") },
    );
    engine.usePotion(0);
    expect(engine.snapshot().combat!.statuses.strength).toBe(2);
    engine.usePotion(0);
    expect(engine.snapshot().combat!.statuses.dexterity).toBe(2);
    engine.usePotion(0);
    expect(engine.snapshot().combat!.energy).toBe(5);
    const beforeDraw = engine.snapshot().combat!.hand.length;
    engine.usePotion(0);
    expect(engine.snapshot().combat!.hand.length).toBe(beforeDraw + 3);
    engine.usePotion(0, 0);
    expect(engine.snapshot().combat!.enemies[0].statuses.poison).toBe(5);
    engine.usePotion(0);
    expect(engine.snapshot().combat!.oath).toBe(3);
  });

  it("净化药水移除易伤/虚弱/中毒/灼烧", () => {
    const engine = battleEngine(["cleanse"]);
    const snapshot = engine.snapshot();
    snapshot.combat!.statuses.vulnerable = 2;
    snapshot.combat!.statuses.weak = 2;
    snapshot.combat!.statuses.poison = 3;
    snapshot.combat!.statuses.burn = 2;
    const restored = new GameEngine({ restore: snapshot });
    restored.usePotion(0);
    const run = restored.snapshot();
    expect(run.combat!.statuses.vulnerable).toBe(0);
    expect(run.combat!.statuses.weak).toBe(0);
    expect(run.combat!.statuses.poison).toBe(0);
    expect(run.combat!.statuses.burn).toBe(0);
  });

  it("商店出售 3 瓶不重复药水；药水栏已满时不能购买", () => {
    const engine = new GameEngine({
      seed: 74,
      startingGold: 500,
      map: chainMap(["shop"]),
    });
    engine.startRun();
    engine.enterNode("n0");
    let run = engine.snapshot();
    expect(run.shop!.potions).toHaveLength(3);
    expect(new Set(run.shop!.potions.map((p) => p.potionId)).size).toBe(3);
    const first = run.shop!.potions[0];
    const goldBefore = run.gold;
    engine.buyShopPotion(0);
    run = engine.snapshot();
    expect(run.gold).toBe(goldBefore - first.price);
    expect(run.potions).toHaveLength(1);
    expect(run.shop!.potions[0].sold).toBe(true);
    engine.buyShopPotion(1);
    expect(engine.snapshot().potions).toHaveLength(2);
    expect(() => engine.buyShopPotion(2)).toThrow();
  });

  it("战斗胜利有概率掉落药水（普通战斗 15%）", () => {
    let drops = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const engine = new GameEngine({
        seed,
        encounterIds: ["trial-1", "trial-2"],
        deckDefIds: Array(10).fill("strike"),
      });
      engine.startRun();
      for (let i = 0; i < 3; i++) {
        const run = engine.snapshot();
        const strike = run.combat!.hand.find((c) => c.defId === "strike");
        if (strike) engine.playCard(strike.uid, 0);
      }
      drops += engine.snapshot().potions.length;
    }
    expect(drops).toBeGreaterThan(0);
    expect(drops).toBeLessThan(60);
  });
});
