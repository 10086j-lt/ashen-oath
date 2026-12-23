import { describe, expect, it } from "vitest";
import { GameEngine, computeAttackDamage, getIntentInfo } from "./engine";

function makeEngine(overrides: {
  deckDefIds?: string[];
  encounterIds?: string[];
  startingHp?: number;
  seed?: number;
} = {}) {
  const engine = new GameEngine({
    seed: overrides.seed ?? 7,
    startingHp: overrides.startingHp ?? 75,
    deckDefIds: overrides.deckDefIds,
    encounterIds: overrides.encounterIds ?? ["trial-1"],
  });
  engine.startRun();
  return engine;
}

describe("伤害公式", () => {
  it("基础伤害与力量、虚弱、易伤", () => {
    expect(computeAttackDamage(6, 0, false, false)).toBe(6);
    expect(computeAttackDamage(6, 2, false, false)).toBe(8);
    expect(computeAttackDamage(6, 0, true, false)).toBe(4); // 4.5 → 4
    expect(computeAttackDamage(6, 0, false, true)).toBe(9);
    expect(computeAttackDamage(6, 2, true, true)).toBe(9); // 8 × .75 × 1.5 = 9
    expect(computeAttackDamage(0, -5, false, false)).toBe(0);
  });
});

describe("开局与基础战斗", () => {
  it("自定义同名牌组：抽 5 张、能量 3、誓约 1、劣魔意图为爪击 5", () => {
    const engine = makeEngine({ deckDefIds: Array(10).fill("defend") });
    const run = engine.snapshot();
    expect(run.phase).toBe("combat");
    expect(run.combat?.hand).toHaveLength(5);
    expect(run.combat?.energy).toBe(3);
    expect(run.combat?.oath).toBe(1);
    expect(run.combat?.enemies[0].name).toBe("劣魔");
    expect(getIntentInfo(run, run.combat!.enemies[0]).summary).toBe("爪击 5");
  });

  it("盾击：造成伤害、获得格挡，誓约使格挡 +3", () => {
    const engine = makeEngine({ deckDefIds: Array(10).fill("shield-bash") });
    let run = engine.snapshot();
    const card = run.combat!.hand[0];
    engine.playCard(card.uid, 0);
    run = engine.snapshot();
    expect(run.combat!.enemies[0].hp).toBe(9); // 14 - 5
    expect(run.combat!.block).toBe(6); // 3 + 3（誓约）
    expect(run.combat!.energy).toBe(2);
    expect(run.combat!.hand).toHaveLength(4);
    expect(run.combat!.discardPile).toHaveLength(1);
  });

  it("防御与格挡：两费 10 格挡挡下 5 点爪击，下一回合获得 1 层誓约、格挡清零", () => {
    const engine = makeEngine({ deckDefIds: Array(10).fill("defend") });
    let run = engine.snapshot();
    engine.playCard(run.combat!.hand[0].uid);
    run = engine.snapshot();
    engine.playCard(run.combat!.hand[0].uid);
    run = engine.snapshot();
    expect(run.combat!.block).toBe(10);
    engine.endTurn();
    run = engine.snapshot();
    expect(run.player.hp).toBe(75);
    expect(run.combat!.turn).toBe(2);
    expect(run.combat!.oath).toBe(2);
    expect(run.combat!.block).toBe(0);
    expect(run.combat!.enemies[0].intentIndex).toBe(1); // 第二次爪击
  });

  it("虚弱会降低敌人伤害，并在敌人回合结束时递减", () => {
    const engine = makeEngine({ deckDefIds: Array(10).fill("war-cry") });
    let run = engine.snapshot();
    engine.playCard(run.combat!.hand[0].uid);
    run = engine.snapshot();
    expect(run.combat!.enemies[0].statuses.weak).toBe(2);
    expect(getIntentInfo(run, run.combat!.enemies[0]).summary).toBe("爪击 3");
    engine.endTurn();
    run = engine.snapshot();
    expect(run.player.hp).toBe(72); // 5 × 0.75 = 3
    expect(run.combat!.enemies[0].statuses.weak).toBe(1);
    expect(run.combat!.oath).toBe(1); // 本回合失去过生命，不增长
  });

  it("易伤使伤害 ×1.5，并随回合衰减", () => {
    const engine = makeEngine({ deckDefIds: Array(10).fill("armor-break") });
    let run = engine.snapshot();
    engine.playCard(run.combat!.hand[0].uid, 0);
    run = engine.snapshot();
    expect(run.combat!.enemies[0].hp).toBe(4);
    expect(run.combat!.enemies[0].statuses.vulnerable).toBe(2);
    engine.endTurn();
    run = engine.snapshot();
    // 敌方回合结束后易伤 2 → 1
    expect(run.combat!.enemies[0].statuses.vulnerable).toBe(1);
  });

  it("蓄势的临时力量在回合结束时消失", () => {
    const engine = makeEngine({ deckDefIds: Array(10).fill("brace") });
    let run = engine.snapshot();
    engine.playCard(run.combat!.hand[0].uid);
    run = engine.snapshot();
    expect(run.combat!.statuses.tempStrength).toBe(2);
    engine.endTurn();
    run = engine.snapshot();
    expect(run.combat!.statuses.tempStrength).toBe(0);
  });

  it("迅捷防御消耗并抽牌", () => {
    const engine = makeEngine({ deckDefIds: Array(10).fill("quick-defense") });
    let run = engine.snapshot();
    engine.playCard(run.combat!.hand[0].uid);
    run = engine.snapshot();
    expect(run.combat!.exhaustPile).toHaveLength(1);
    expect(run.combat!.hand).toHaveLength(5); // 4 + 抽 1
    expect(run.combat!.block).toBe(3);
  });

  it("荆棘/战意：能力牌持续生效，攻击牌触发战意格挡", () => {
    // 9 张打击 + 1 张战意，寻找一个起手包含战意的种子
    const deck = ["strike", "strike", "strike", "strike", "strike", "strike", "strike", "strike", "strike", "battle-will"];
    let chosen: GameEngine | null = null;
    for (let seed = 1; seed < 80; seed++) {
      const engine = makeEngine({ deckDefIds: deck, seed });
      const run = engine.snapshot();
      if (run.combat!.hand.some((c) => c.defId === "battle-will")) {
        chosen = engine;
        break;
      }
    }
    expect(chosen).not.toBeNull();
    const engine = chosen!;
    let run = engine.snapshot();
    const power = run.combat!.hand.find((c) => c.defId === "battle-will")!;
    engine.playCard(power.uid);
    run = engine.snapshot();
    const strike = run.combat!.hand.find((c) => c.defId === "strike")!;
    engine.playCard(strike.uid, 0);
    run = engine.snapshot();
    expect(run.combat!.block).toBe(1);
    expect(run.combat!.enemies[0].hp).toBe(8); // 14 - 6
  });

  it("荆棘之甲获得荆棘，敌人攻击时反弹状态伤害", () => {
    const engine = makeEngine({ deckDefIds: Array(10).fill("thorn-armor") });
    let run = engine.snapshot();
    engine.playCard(run.combat!.hand[0].uid);
    run = engine.snapshot();
    expect(run.combat!.statuses.thorns).toBe(3);
    engine.endTurn();
    run = engine.snapshot();
    // 劣魔爪击 5：玩家无格挡 → 失 5；敌方受 3 点荆棘（不受易伤/力量影响）
    expect(run.player.hp).toBe(70);
    expect(run.combat!.enemies[0].hp).toBe(11);
  });

  it("被击败后进入失败阶段", () => {
    const engine = makeEngine({ deckDefIds: Array(10).fill("defend"), startingHp: 5 });
    engine.endTurn();
    const run = engine.snapshot();
    expect(run.phase).toBe("defeat");
    expect(run.player.hp).toBe(0);
  });

  it("战斗胜利后进入奖励阶段，选牌后进入下一场", () => {
    const engine = makeEngine({ deckDefIds: Array(10).fill("strike"), encounterIds: ["trial-1", "trial-2"] });
    let run = engine.snapshot();
    for (let i = 0; i < 3; i++) {
      const card = run.combat!.hand.find((c) => c.defId === "strike")!;
      engine.playCard(card.uid, 0);
      run = engine.snapshot();
    }
    expect(run.phase).toBe("reward");
    expect(run.rewardOptions).toHaveLength(3);
    const chosen = run.rewardOptions![0];
    const deckSize = run.deck.length;
    engine.chooseReward(chosen);
    run = engine.snapshot();
    expect(run.phase).toBe("combat");
    expect(run.encounterIndex).toBe(1);
    expect(run.deck).toHaveLength(deckSize + 1);
    expect(run.deck.some((c) => c.defId === chosen)).toBe(true);
    expect(run.combat!.enemies.map((e) => e.name)).toEqual(["哥布林斥候", "劣魔"]);
  });

  it("最后一场胜利进入胜利结算", () => {
    const engine = makeEngine({ deckDefIds: Array(10).fill("strike"), encounterIds: ["trial-1"] });
    let run = engine.snapshot();
    for (let i = 0; i < 3; i++) {
      const card = run.combat!.hand.find((c) => c.defId === "strike")!;
      engine.playCard(card.uid, 0);
      run = engine.snapshot();
    }
    expect(run.phase).toBe("victory");
    expect(run.stats.fightsWon).toBe(1);
  });

  it("同种子同操作结果完全可复现", () => {
    const runOnce = () => {
      const engine = makeEngine({ seed: 12345 });
      let run = engine.snapshot();
      const card = run.combat!.hand[0];
      if (card.defId === "strike") engine.playCard(card.uid, 0);
      engine.endTurn();
      return engine.snapshot();
    };
    // startedAt 是现实时间元数据，不属于随机结果的一部分
    expect({ ...runOnce(), startedAt: 0 }).toEqual({ ...runOnce(), startedAt: 0 });
  });
});
