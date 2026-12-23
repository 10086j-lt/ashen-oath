import { describe, expect, it } from "vitest";
import { GameEngine } from "./engine";
import { CARD_DEFS, NEUTRAL_CARD_IDS, REWARD_POOL, getRewardPool } from "./cards";
import { THIRD_GROUP_CARD_IDS } from "./cards";
import type { ActMap, MapNode, NodeType } from "./types";

function chainMap(types: NodeType[]): ActMap {
  const rows: string[][] = types.map((_, i) => [`n${i}`]);
  const nodes: Record<string, MapNode> = {};
  types.forEach((type, i) => {
    nodes[`n${i}`] = { id: `n${i}`, row: i + 1, col: 1, type, next: i < types.length - 1 ? [`n${i + 1}`] : [] };
  });
  return { rows, nodes };
}

const treasureMap: ActMap = {
  rows: [["t0"]],
  nodes: { t0: { id: "t0", row: 1, col: 1, type: "treasure", next: [] } },
};

function enterTreasure(seed: number, deckDefIds?: string[]) {
  const engine = new GameEngine({
    seed,
    startingGold: 99,
    startingRelics: ["tattered-banner"],
    deckDefIds,
    map: treasureMap,
  });
  engine.startRun();
  engine.enterNode("t0");
  return { engine, run: engine.snapshot() };
}

describe("中立牌", () => {
  it("4 张中立牌定义：圣水 / 火把 / 投掷匕首 / 铁片", () => {
    const expected = {
      "holy-water": ["圣水", "skill", "none", "回复 3 点生命。消耗。", "回复 5 点生命。消耗。"],
      torch: ["火把", "skill", "allEnemies", "对所有敌人造成 3 点伤害。消耗。", "对所有敌人造成 5 点伤害。消耗。"],
      "throwing-dagger": ["投掷匕首", "attack", "enemy", "造成 4 点伤害。", "造成 6 点伤害。"],
      "iron-shard": ["铁片", "skill", "none", "获得 4 点格挡。", "获得 6 点格挡。"],
    } as const;
    expect(NEUTRAL_CARD_IDS).toHaveLength(4);
    for (const id of NEUTRAL_CARD_IDS) {
      const def = CARD_DEFS[id];
      expect(def.classId).toBe("neutral");
      expect(def.cost).toBe(0);
      expect(def.rarity).toBe("common");
      expect([def.name, def.type, def.target, def.base.text, def.upgraded.text]).toEqual(
        [...expected[id as keyof typeof expected]],
      );
    }
    expect(CARD_DEFS["holy-water"].exhaust).toBe(true);
    expect(CARD_DEFS.torch.exhaust).toBe(true);
    expect(CARD_DEFS["throwing-dagger"].exhaust).toBeUndefined();
  });

  it("中立牌不进入职业奖励池，也不属于任何职业第三组牌", () => {
    const reward = new Set(getRewardPool(true));
    const third = new Set(Object.values(THIRD_GROUP_CARD_IDS).flat());
    for (const id of NEUTRAL_CARD_IDS) {
      expect(REWARD_POOL).not.toContain(id);
      expect(reward.has(id)).toBe(false);
      expect(third.has(id)).toBe(false);
    }
  });

  it("商店有独立的中立牌货架，可单独购买；刷新时一并更换且不占职业 5 格", () => {
    const engine = new GameEngine({
      seed: 42,
      startingGold: 1000,
      deckDefIds: Array(10).fill("strike"),
      map: chainMap(["shop"]),
    });
    engine.startRun();
    engine.enterNode("n0");
    const before = engine.snapshot();
    const shop = before.shop!;
    expect(shop.cards).toHaveLength(5);
    expect(shop.neutralCards).toHaveLength(2);
    expect(shop.neutralCards!.every((offer) => NEUTRAL_CARD_IDS.includes(offer.defId))).toBe(true);
    const offer = shop.neutralCards![0];
    const deckBefore = before.deck.length;
    engine.buyShopNeutralCard(0);
    const bought = engine.snapshot();
    expect(bought.gold).toBe(before.gold - offer.price);
    expect(bought.deck).toHaveLength(deckBefore + 1);
    expect(bought.deck[bought.deck.length - 1].defId).toBe(offer.defId);
    expect(bought.shop!.neutralCards![0].sold).toBe(true);
    expect(bought.shop!.cards.every((card) => !card.sold)).toBe(true);
    const neutralKeyBefore = bought.shop!.neutralCards!.map((card) => `${card.defId}:${card.sold}`).join(",");
    // 刷新会重置并重新生成中立货架
    const refreshed = new GameEngine({
      restore: (() => {
        const snapshot = engine.snapshot();
        snapshot.gold += 100;
        return snapshot;
      })(),
    });
    refreshed.refreshShopCards();
    const afterRefresh = refreshed.snapshot();
    expect(afterRefresh.shop!.cards).toHaveLength(5);
    expect(afterRefresh.shop!.neutralCards).toHaveLength(2);
    expect(afterRefresh.shop!.neutralCards!.every((card) => !card.sold)).toBe(true);
    expect(afterRefresh.shop!.neutralCards!.map((card) => `${card.defId}:${card.sold}`).join(",")).not.toBe(neutralKeyBefore);
  });

  it("普通宝箱夹层提供 1 张可选中立牌；收下不消耗 RNG，继续或不领取则作废", () => {
    let found = enterTreasure(1);
    for (let seed = 1; seed <= 200 && (found.run.treasureCursed || !found.run.treasureNeutralCardId); seed++) {
      found = enterTreasure(seed);
    }
    expect(found.run.treasureCursed).toBe(false);
    expect(found.run.treasureNeutralTaken).toBe(false);
    expect(NEUTRAL_CARD_IDS).toContain(found.run.treasureNeutralCardId);
    const previewId = found.run.treasureNeutralCardId!;
    const before = found.run;

    // 只预览、尚未领取：牌组不变
    expect(before.deck.length).toBe(10);
    const rngBefore = before.rng;
    const uidBefore = before.nextUid;
    found.engine.takeTreasureNeutralCard();
    const after = found.engine.snapshot();
    expect(after.rng).toBe(rngBefore);
    expect(after.nextUid).toBe(uidBefore + 1);
    expect(after.deck).toHaveLength(11);
    expect(after.deck[after.deck.length - 1].defId).toBe(previewId);
    expect(after.treasureNeutralTaken).toBe(true);
    expect(() => found.engine.takeTreasureNeutralCard()).toThrow();

    found.engine.continueTreasure();
    const done = found.engine.snapshot();
    expect(done.phase).toBe("map");
    expect(done.treasureNeutralCardId).toBeNull();
    expect(done.treasureNeutralTaken).toBe(false);

    // 未领取直接继续：牌组不增加，夹层作废
    let skipped = enterTreasure(1);
    for (let seed = 1; seed <= 200 && (skipped.run.treasureCursed || !skipped.run.treasureNeutralCardId); seed++) {
      skipped = enterTreasure(seed);
    }
    const skippedDeck = skipped.run.deck.length;
    skipped.engine.continueTreasure();
    expect(skipped.engine.snapshot().deck).toHaveLength(skippedDeck);
    expect(skipped.engine.snapshot().treasureNeutralCardId).toBeNull();
  });

  it("宝箱夹层遵守同名 3 张上限：已满 3 张的中立牌不再出现在候选或牌组中", () => {
    const fullDeck = [
      ...Array(3).fill("holy-water"),
      ...Array(3).fill("torch"),
      ...Array(3).fill("throwing-dagger"),
    ];
    // 其余三张已满 3 张，普通宝箱只能提供未满的「铁片」
    let found = enterTreasure(1, fullDeck);
    for (let seed = 1; seed <= 200 && found.run.treasureCursed; seed++) {
      found = enterTreasure(seed, fullDeck);
    }
    expect(found.run.treasureCursed).toBe(false);
    expect(found.run.treasureNeutralCardId).toBe("iron-shard");
    found.engine.takeTreasureNeutralCard();
    const afterTake = found.engine.snapshot();
    expect(afterTake.deck.filter((card) => card.defId === "iron-shard")).toHaveLength(1);
    expect(afterTake.deck.filter((card) => card.defId === "holy-water")).toHaveLength(3);
    expect(afterTake.deck.filter((card) => card.defId === "torch")).toHaveLength(3);
    expect(afterTake.deck.filter((card) => card.defId === "throwing-dagger")).toHaveLength(3);

    // 四张中立牌都已满 3 张：宝箱没有夹层牌可取
    const allFull = [...fullDeck, ...Array(3).fill("iron-shard")];
    let empty = enterTreasure(1, allFull);
    for (let seed = 1; seed <= 200 && empty.run.treasureCursed; seed++) {
      empty = enterTreasure(seed, allFull);
    }
    expect(empty.run.treasureCursed).toBe(false);
    expect(empty.run.treasureNeutralCardId).toBeNull();
    expect(() => empty.engine.takeTreasureNeutralCard()).toThrow();
  });

  it("诅咒宝箱不提供夹层中立牌；打开或放弃后都不会误加中立牌", () => {
    let cursed = enterTreasure(1);
    for (let seed = 1; seed <= 600 && !cursed.run.treasureCursed; seed++) {
      cursed = enterTreasure(seed);
    }
    expect(cursed.run.treasureCursed).toBe(true);
    expect(cursed.run.treasureNeutralCardId).toBeNull();
    expect(() => cursed.engine.takeTreasureNeutralCard()).toThrow();
    cursed.engine.openCursedTreasure();
    const opened = cursed.engine.snapshot();
    expect(opened.treasureNeutralCardId).toBeNull();
    expect(opened.deck.some((card) => NEUTRAL_CARD_IDS.includes(card.defId))).toBe(false);
  });
});
