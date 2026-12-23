import { describe, expect, it } from "vitest";
import { GameEngine } from "./engine";
import { ACT1_EVENT_POOL, getEventDef } from "./events";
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

function killWithStrikes(engine: GameEngine, times = 3) {
  for (let i = 0; i < times; i++) {
    const run = engine.snapshot();
    if (run.phase !== "combat" || !run.combat) break;
    const strike = run.combat.hand.find((c) => c.defId === "strike");
    if (strike) engine.playCard(strike.uid, 0);
  }
}

function findEventSeed(eventId: string, startingGold = 99, startingRelics?: string[]): GameEngine {
  for (let seed = 1; seed <= 300; seed++) {
    const engine = new GameEngine({
      seed,
      startingGold,
      startingRelics,
      map: chainMap(["event"]),
    });
    engine.startRun();
    engine.enterNode("n0");
    if (engine.snapshot().currentEventId === eventId) return engine;
  }
  throw new Error(`No seed found for event ${eventId}`);
}

describe("商店最小闭环", () => {
  it("进入商店、购买卡牌、刷新一次、购买遗物并离开", () => {
    const engine = new GameEngine({
      seed: 21,
      startingGold: 1000,
      deckDefIds: Array(10).fill("strike"),
      map: chainMap(["shop", "event"]),
    });
    engine.startRun();
    engine.enterNode("n0");
    let run = engine.snapshot();
    expect(run.phase).toBe("shop");
    expect(run.shop!.cards).toHaveLength(5);
    expect(run.shop!.relics).toHaveLength(2);
    expect(run.rewardRelicId).toBeNull();

    const offer = run.shop!.cards[0];
    const goldBefore = run.gold;
    const deckBefore = run.deck.length;
    engine.buyShopCard(0);
    run = engine.snapshot();
    expect(run.gold).toBe(goldBefore - offer.price);
    expect(run.deck.length).toBe(deckBefore + 1);
    expect(run.deck[deckBefore].defId).toBe(offer.defId);
    expect(run.deck[deckBefore].upgraded).toBe(offer.upgraded);
    expect(run.shop!.cards[0].sold).toBe(true);
    expect(() => engine.buyShopCard(0)).toThrow();

    const goldBeforeRefresh = run.gold;
    engine.refreshShopCards();
    run = engine.snapshot();
    expect(run.gold).toBe(goldBeforeRefresh - 25);
    expect(run.shop!.refreshes).toBe(1);
    expect(run.shop!.cards).toHaveLength(5);
    expect(run.shop!.cards.every((c) => !c.sold)).toBe(true);
    expect(() => engine.refreshShopCards()).toThrow();

    const relicOffer = run.shop!.relics[0];
    const relicGold = run.gold;
    const relicCount = run.relics.length;
    engine.buyShopRelic(0);
    run = engine.snapshot();
    expect(run.gold).toBe(relicGold - relicOffer.price);
    expect(run.relics).toHaveLength(relicCount + 1);
    expect(run.relics).toContain(relicOffer.relicId);
    expect(() => engine.buyShopRelic(0)).toThrow();

    engine.leaveShop();
    run = engine.snapshot();
    expect(run.phase).toBe("map");
    expect(run.shop).toBeNull();
  });

  it("移除卡牌服务首店 75 金币，第二次进店 100 金币，且每店限用 1 次", () => {
    const engine = new GameEngine({
      seed: 22,
      startingGold: 1000,
      deckDefIds: Array(10).fill("strike"),
      map: chainMap(["shop", "shop"]),
    });
    engine.startRun();
    engine.enterNode("n0");
    let run = engine.snapshot();
    const firstUid = run.deck[0].uid;
    const goldBefore = run.gold;
    engine.buyShopRemove(firstUid);
    run = engine.snapshot();
    expect(run.gold).toBe(goldBefore - 75);
    expect(run.deck).toHaveLength(9);
    expect(run.removals).toBe(1);
    expect(run.shop!.removalUsed).toBe(true);
    expect(() => engine.buyShopRemove(run.deck[0].uid)).toThrow();
    engine.leaveShop();
    engine.enterNode("n1");
    run = engine.snapshot();
    expect(run.phase).toBe("shop");
    const secondUid = run.deck[0].uid;
    const secondGold = run.gold;
    engine.buyShopRemove(secondUid);
    run = engine.snapshot();
    expect(run.gold).toBe(secondGold - 100);
    expect(run.deck).toHaveLength(8);
    expect(run.removals).toBe(2);
  });

  it("金币不足时不能购买；跳过卡牌奖励 +5 金币", () => {
    const poorEngine = new GameEngine({
      seed: 23,
      startingGold: 10,
      map: chainMap(["shop"]),
    });
    poorEngine.startRun();
    poorEngine.enterNode("n0");
    expect(() => poorEngine.buyShopCard(0)).toThrow();
    expect(() => poorEngine.buyShopRelic(0)).toThrow();

    const rewardEngine = new GameEngine({
      seed: 24,
      startingGold: 100,
      encounterIds: ["trial-1", "trial-2"],
      deckDefIds: Array(10).fill("strike"),
    });
    rewardEngine.startRun();
    killWithStrikes(rewardEngine, 3);
    const before = rewardEngine.snapshot();
    expect(before.phase).toBe("reward");
    rewardEngine.chooseReward(null);
    expect(rewardEngine.snapshot().gold).toBe(before.gold + 5);
  });
});

describe("事件节点", () => {
  it("第一幕事件池全部不重复出现，耗尽后进入保底空事件；离开后返回地图", () => {
    const engine = new GameEngine({
      seed: 31,
      startingRelics: ["tattered-banner", "iron-amulet"],
      map: chainMap(["event", "event", "event", "event", "event", "event"]),
    });
    engine.startRun();
    const seen: string[] = [];
    for (let i = 0; i < ACT1_EVENT_POOL.length; i++) {
      engine.enterNode(`n${i}`);
      const run = engine.snapshot();
      expect(run.phase).toBe("event");
      expect(ACT1_EVENT_POOL).toContain(run.currentEventId);
      seen.push(run.currentEventId!);
      const event = getEventDef(run.currentEventId!);
      expect(event.options.some((o) => o.id === "leave")).toBe(true);
      engine.resolveEvent("leave");
      expect(engine.snapshot().phase).toBe("map");
    }
    expect(new Set(seen).size).toBe(ACT1_EVENT_POOL.length);
    engine.enterNode(`n${ACT1_EVENT_POOL.length}`);
    expect(engine.snapshot().currentEventId).toBe("quiet-corridor");
    engine.resolveEvent("leave");
    expect(engine.snapshot().phase).toBe("map");
  });

  it("熄灭的祭坛：献上 10 点生命获得随机罕见遗物；无药水时药水选项不可用", () => {
    const engine = findEventSeed("extinguished-altar");
    const before = engine.snapshot();
    expect(before.player.hp).toBe(75);
    engine.resolveEvent("offer-hp");
    const run = engine.snapshot();
    expect(run.player.hp).toBe(65);
    expect(run.relics).toHaveLength(2);
    expect(run.relics[1]).not.toBe("tattered-banner");
    expect(run.phase).toBe("map");
  });

  it("断剑墓碑：选择要移除的牌并回到地图", () => {
    const engine = findEventSeed("broken-sword-grave", 99, ["tattered-banner", "iron-amulet"]);
    const before = engine.snapshot();
    const uid = before.deck[0].uid;
    engine.resolveEvent("keep-watch", uid);
    const run = engine.snapshot();
    expect(run.deck).toHaveLength(before.deck.length - 1);
    expect(run.deck.some((c) => c.uid === uid)).toBe(false);
    expect(run.phase).toBe("map");
  });

  it("塔中赌徒：最多押注 2 次，可离开", () => {
    const engine = findEventSeed("tower-gambler", 100);
    engine.resolveEvent("bet");
    let run = engine.snapshot();
    expect(run.phase).toBe("event");
    expect(run.eventState.gambles).toBe(1);
    expect([80, 140]).toContain(run.gold);
    engine.resolveEvent("bet");
    run = engine.snapshot();
    expect(run.eventState.gambles).toBe(2);
    expect(() => engine.resolveEvent("bet")).toThrow();
    engine.resolveEvent("leave");
    expect(engine.snapshot().phase).toBe("map");
    expect(engine.snapshot().currentEventId).toBeNull();
  });
});
