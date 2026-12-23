import { describe, expect, it } from "vitest";
import { getCardDef } from "./cards";
import { getCombatCardCost, getShopPrice, GameEngine } from "./engine";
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
      encounterId: type === "battle" || type === "elite" || type === "boss" ? encounterId : undefined,
      next: i < types.length - 1 ? [`n${i + 1}`] : [],
    };
  });
  return { rows, nodes };
}

function startWithInscription(
  inscriptionId: string,
  options: {
    deck?: string[];
    hp?: number;
    relics?: string[];
    encounterIds?: string[];
    map?: ActMap;
    classId?: "knight" | "witch" | "ranger";
  } = {},
) {
  const engine = new GameEngine({
    seed: 111,
    classId: options.classId,
    startingInscriptions: [inscriptionId],
    startingHp: options.hp,
    startingRelics: options.relics,
    encounterIds: options.encounterIds ?? ["debug-dummy"],
    deckDefIds: options.deck,
    map: options.map,
  });
  engine.startRun();
  return engine;
}

function cardInHand(engine: GameEngine, defId: string) {
  return engine.snapshot().combat!.hand.find((c) => c.defId === defId);
}

describe("余烬铭文效果", () => {
  it("守夜人：首回合多抽 1 张；坚壁：战斗开始 +5 格挡；星火：首回合 +1 能量", () => {
    const vigil = startWithInscription("vigil", { deck: Array(10).fill("strike") });
    expect(vigil.snapshot().combat!.hand).toHaveLength(6);

    const bulwark = startWithInscription("bulwark", { deck: Array(10).fill("defend") });
    expect(bulwark.snapshot().combat!.block).toBe(5);

    const starfire = startWithInscription("starfire", { deck: Array(10).fill("defend") });
    expect(starfire.snapshot().combat!.energy).toBe(4);
    starfire.endTurn();
    expect(starfire.snapshot().combat!.energy).toBe(3);
  });

  it("破誓：第一张攻击牌费用 -1；决意：第一张能力牌费用 -1", () => {
    const oath = startWithInscription("oathbreak", { deck: ["strike", "strike"] });
    let run = oath.snapshot();
    expect(getCombatCardCost(run, run.combat!, run.combat!.hand[0])).toBe(0);
    const first = cardInHand(oath, "strike")!;
    oath.playCard(first.uid, 0);
    run = oath.snapshot();
    expect(run.combat!.energy).toBe(3);
    const second = cardInHand(oath, "strike")!;
    expect(getCombatCardCost(run, run.combat!, second)).toBe(1);

    const resolve = startWithInscription("resolve", { deck: ["toughness", "toughness"] });
    run = resolve.snapshot();
    const firstPower = cardInHand(resolve, "toughness")!;
    expect(getCombatCardCost(run, run.combat!, firstPower)).toBe(0);
    resolve.playCard(firstPower.uid);
    const secondPower = cardInHand(resolve, "toughness")!;
    expect(getCombatCardCost(resolve.snapshot(), resolve.snapshot().combat!, secondPower)).toBe(1);
  });

  it("苦修：最大生命 -8，休息回复 +40%", () => {
    const engine = startWithInscription("ascetic", { map: chainMap(["rest"]), encounterIds: [] });
    let run = engine.snapshot();
    expect(run.player.maxHp).toBe(67);
    expect(run.player.hp).toBe(67);
    engine.enterNode("n0");
    run = engine.snapshot();
    run.player.hp = 20;
    const restored = new GameEngine({ restore: run });
    restored.restHeal();
    expect(restored.snapshot().player.hp).toBe(20 + Math.floor(67 * 0.3 * 1.4));
  });

  it("血契：最大生命 -15，攻击牌伤害 +2", () => {
    const engine = startWithInscription("bloodpact", { hp: 75, deck: ["strike"] });
    let run = engine.snapshot();
    expect(run.player.maxHp).toBe(60);
    const strike = cardInHand(engine, "strike")!;
    engine.playCard(strike.uid, 0);
    run = engine.snapshot();
    expect(run.combat!.enemies[0].hp).toBe(92); // 6 + 2
  });

  it("收束：手牌上限 -1，每回合多抽 1 张", () => {
    const engine = startWithInscription("focus", { deck: Array(12).fill("strike") });
    expect(engine.snapshot().combat!.hand).toHaveLength(6);
    engine.endTurn();
    expect(engine.snapshot().combat!.hand).toHaveLength(6);
  });

  it("猎手：战斗开始 +1 职业资源；余烬：每局一次免死并抽 1 张", () => {
    const hunter = startWithInscription("hunter", { deck: Array(10).fill("strike") });
    // 骑士：残破战旗 +1 誓约，猎手之铭再 +1
    expect(hunter.snapshot().combat!.oath).toBe(2);

    const ember = startWithInscription("ember", { hp: 5, deck: Array(10).fill("strike") });
    ember.endTurn();
    let run = ember.snapshot();
    expect(run.phase).toBe("combat");
    expect(run.player.hp).toBe(1);
    expect(run.emberInscriptionUsed).toBe(true);
    expect(run.combat!.hand.length).toBe(6); // 免死抽 1 + 下回合基础抽 5
    ember.endTurn();
    run = ember.snapshot();
    expect(run.phase).toBe("defeat");
  });

  it("迷雾：前两个敌方回合敌人伤害 -2；贪灰：商店价格 +25% 与胜利 +10 金币", () => {
    const mist = startWithInscription("mist", { hp: 75, deck: Array(10).fill("defend") });
    mist.endTurn();
    expect(mist.snapshot().player.hp).toBe(72); // 爪击 5 - 2
    mist.endTurn();
    expect(mist.snapshot().player.hp).toBe(69);

    const ashgreed = startWithInscription("ashgreed", {
      deck: Array(10).fill("strike"),
      encounterIds: ["trial-1"],
    });
    const plain = startWithInscription("vigil", {
      deck: Array(10).fill("strike"),
      encounterIds: ["trial-1"],
    });
    const ashgreedRun = ashgreed.snapshot();
    const plainRun = plain.snapshot();
    expect(getShopPrice(ashgreedRun, 100)).toBe(125);
    expect(getShopPrice(plainRun, 100)).toBe(100);

    for (const engine of [ashgreed, plain]) {
      for (let i = 0; i < 3; i++) {
        const run = engine.snapshot();
        const strike = run.combat!.hand.find((c) => c.defId === "strike");
        if (strike) engine.playCard(strike.uid, 0);
      }
    }
    // 两局使用相同种子与操作；贪灰之铭多给 10 金币
    expect(ashgreed.snapshot().gold).toBe(plain.snapshot().gold + 10);
  });
});

describe("首领奖励流程", () => {
  it("击败首领：回复 25%、进入 boss-reward，并依次选择稀有牌/Boss 遗物/铭文", () => {
    const engine = new GameEngine({
      seed: 112,
      startingHp: 50,
      deckDefIds: Array(10).fill("strike"),
      map: chainMap(["boss"], "trial-1"),
    });
    engine.startRun();
    engine.enterNode("n0");
    // 让劣魔打 4 回合，把生命压到 30，再击杀
    for (let i = 0; i < 4; i++) engine.endTurn();
    expect(engine.snapshot().player.hp).toBe(30);
    for (let i = 0; i < 3; i++) {
      const run = engine.snapshot();
      const strike = run.combat!.hand.find((c) => c.defId === "strike");
      if (strike) engine.playCard(strike.uid, 0);
    }
    let run = engine.snapshot();
    expect(run.phase).toBe("boss-reward");
    expect(run.player.hp).toBe(30 + Math.floor(50 * 0.25));
    const reward = run.bossReward!;
    expect(reward.cardOptions).toHaveLength(3);
    expect(reward.relicOptions).toHaveLength(3);
    expect(reward.inscriptionOptions).toHaveLength(3);
    for (const id of reward.cardOptions) expect(getCardDef(id).rarity).toBe("rare");
    expect(run.relics).toHaveLength(1);
    expect(run.inscriptions).toHaveLength(0);

    engine.chooseBossRewardCard(reward.cardOptions[0]);
    expect(engine.snapshot().phase).toBe("boss-reward");
    engine.chooseBossRewardRelic(reward.relicOptions[0]);
    expect(engine.snapshot().phase).toBe("boss-reward");
    engine.chooseBossRewardInscription(reward.inscriptionOptions[0]);
    run = engine.snapshot();
    expect(run.phase).toBe("map");
    expect(run.act).toBe(2);
    expect(run.bossReward).toBeNull();
    expect(run.relics).toHaveLength(2);
    expect(run.inscriptions).toHaveLength(1);
    expect(run.deck.some((c) => c.defId === reward.cardOptions[0])).toBe(true);
  });
});
