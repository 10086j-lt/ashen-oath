import { describe, expect, it } from "vitest";
import { GameEngine, getIntentInfo } from "./engine";
import { ACT1_EVENT_POOL, getEventDef } from "./events";
import { NEUTRAL_CARD_IDS } from "./cards";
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

function makeEvent(
  eventId: string,
  options: { gold?: number; hp?: number; deck?: string[]; potions?: string[]; relics?: string[] } = {},
) {
  for (let seed = 1; seed <= 400; seed++) {
    const engine = new GameEngine({
      seed,
      startingGold: options.gold ?? 99,
      startingHp: options.hp ?? 75,
      startingPotions: options.potions ?? [],
      startingRelics: options.relics,
      deckDefIds: options.deck,
      map: chainMap(["event"]),
    });
    engine.startRun();
    engine.enterNode("n0");
    if (engine.snapshot().currentEventId === eventId) return engine;
  }
  throw new Error(`No seed found for event ${eventId}`);
}

describe("诅咒牌", () => {
  it("诅咒不可打出", () => {
    const engine = new GameEngine({ seed: 101, encounterIds: ["debug-dummy"], deckDefIds: ["greed"] });
    engine.startRun();
    const card = engine.snapshot().combat!.hand[0];
    expect(() => engine.playCard(card.uid)).toThrow();
  });

  it("贪婪：回合结束时若在手牌失去 2 金币", () => {
    const engine = new GameEngine({ seed: 102, startingGold: 99, encounterIds: ["debug-dummy"], deckDefIds: ["greed"] });
    engine.startRun();
    engine.endTurn();
    expect(engine.snapshot().gold).toBe(97);
    expect(engine.snapshot().phase).toBe("combat");
  });

  it("悔恨：回合结束时若在手牌失去 1 点生命", () => {
    const engine = new GameEngine({ seed: 103, startingHp: 10, encounterIds: ["debug-dummy"], deckDefIds: ["remorse"] });
    engine.startRun();
    engine.endTurn();
    // 悔恨 -1，训练木桩爪击 -5
    expect(engine.snapshot().player.hp).toBe(4);
  });

  it("重负：回合结束时若在手牌获得虚弱（2 回合），不会被同回合衰减成 1", () => {
    const engine = new GameEngine({ seed: 104, encounterIds: ["debug-dummy"], deckDefIds: ["burden"] });
    engine.startRun();
    engine.endTurn();
    expect(engine.snapshot().combat!.statuses.weak).toBe(2);
  });

  it("迟滞：回合结束时若在手牌，下回合少抽 1 张牌", () => {
    const engine = new GameEngine({
      seed: 105,
      encounterIds: ["debug-dummy"],
      deckDefIds: ["sluggish", "strike", "strike", "strike", "strike"],
    });
    engine.startRun();
    expect(engine.snapshot().combat!.hand).toHaveLength(5);
    engine.endTurn();
    expect(engine.snapshot().combat!.hand).toHaveLength(4);
    expect(engine.snapshot().combat!.drawPenaltyNextTurn).toBe(0);
  });

  it("商店移除服务可以移除诅咒牌", () => {
    const engine = new GameEngine({
      seed: 106,
      startingGold: 500,
      map: chainMap(["shop"]),
      deckDefIds: ["greed", "strike", "strike", "strike", "strike"],
    });
    engine.startRun();
    engine.enterNode("n0");
    const greed = engine.snapshot().deck.find((c) => c.defId === "greed")!;
    engine.buyShopRemove(greed.uid);
    expect(engine.snapshot().deck.some((c) => c.defId === "greed")).toBe(false);
  });
});

describe("第一幕剩余事件", () => {
  it("被缚的商人：50 金币换 2 瓶药水；药水栏空位不足时选项不可用", () => {
    const engine = makeEvent("bound-merchant", { gold: 100 });
    engine.resolveEvent("pay-gold");
    const run = engine.snapshot();
    expect(run.gold).toBe(50);
    expect(run.potions).toHaveLength(2);
    expect(run.phase).toBe("map");

    const full = makeEvent("bound-merchant", { gold: 100, potions: ["heal"] });
    expect(() => full.resolveEvent("pay-gold")).toThrow();
  });

  it("被缚的商人：夺走行囊获得普通遗物与贪婪", () => {
    const engine = makeEvent("bound-merchant", { gold: 10 });
    engine.resolveEvent("take-bag");
    const run = engine.snapshot();
    expect(run.relics).toHaveLength(2);
    expect(run.deck.some((c) => c.defId === "greed")).toBe(true);
    expect(run.phase).toBe("map");
  });

  it("被缚的商人：拿走小玩意获得 1 张随机中立牌", () => {
    const engine = makeEvent("bound-merchant", { gold: 10 });
    const before = engine.snapshot().deck.length;
    engine.resolveEvent("take-curio");
    const run = engine.snapshot();
    expect(run.deck).toHaveLength(before + 1);
    expect(NEUTRAL_CARD_IDS).toContain(run.deck[run.deck.length - 1].defId);
    expect(run.gold).toBe(10);
  });

  it("余烬试炼：付款离开损失当前生命的 30%", () => {
    const engine = makeEvent("ember-trial", { hp: 75 });
    engine.resolveEvent("pay-blood");
    const run = engine.snapshot();
    expect(run.player.hp).toBe(75 - Math.floor(75 * 0.3));
    expect(run.phase).toBe("map");
  });

  it("余烬试炼：接受后进入精英战，胜利按精英结算并给予遗物", () => {
    const engine = makeEvent("ember-trial", { hp: 300, deck: Array(10).fill("heavy-blow") });
    engine.resolveEvent("accept");
    let run = engine.snapshot();
    expect(run.phase).toBe("combat");
    expect(run.currentEventId).toBeNull();
    expect(run.combat!.encounterKind).toBe("elite");
    expect(["fallenKnight", "trollOverseer"]).toContain(run.combat!.enemies[0].defId);

    for (let turn = 0; turn < 30 && run.phase === "combat"; turn++) {
      const card = run.combat!.hand.find((c) => c.defId === "heavy-blow");
      if (card) {
        const targetIndex = run.combat!.enemies.findIndex((e) => e.hp > 0);
        engine.playCard(card.uid, targetIndex);
      }
      run = engine.snapshot();
      if (run.phase === "combat") engine.endTurn();
      run = engine.snapshot();
    }
    expect(run.phase).toBe("reward");
    expect(run.rewardRelicId).not.toBeNull();
    engine.chooseReward(null);
    expect(engine.snapshot().phase).toBe("map");
  });

  it("第一幕 5 个事件全部在事件池中", () => {
    expect(getEventDef("bound-merchant").options.map((o) => o.id)).toEqual([
      "pay-gold",
      "take-bag",
      "take-curio",
      "leave",
    ]);
    expect(getEventDef("ember-trial").options.map((o) => o.id)).toEqual(["accept", "pay-blood", "leave"]);
  });

  it("断剑墓碑：以余烬起誓交出非初始遗物，获得 1 枚真名灰烬", () => {
    const engine = makeEvent("broken-sword-grave", { relics: ["tattered-banner", "iron-amulet"] });
    engine.resolveEvent("oath", undefined, "iron-amulet");
    const run = engine.snapshot();
    expect(run.trueNameEmbers).toBe(1);
    expect(run.relics).toEqual(["tattered-banner"]);
    expect(run.phase).toBe("map");
  });

  it("真名灰烬优先规则：有非初始遗物且尚未获得时，下一次事件必为断剑墓碑", () => {
    const engine = new GameEngine({
      seed: 991,
      startingRelics: ["tattered-banner", "iron-amulet"],
      map: chainMap(["event", "event"]),
    });
    engine.startRun();
    engine.enterNode("n0");
    expect(engine.snapshot().currentEventId).toBe("broken-sword-grave");
    engine.resolveEvent("leave");
    engine.enterNode("n1");
    const next = engine.snapshot().currentEventId!;
    expect(next).not.toBe("broken-sword-grave");
    expect(ACT1_EVENT_POOL).toContain(next);
  });
});
