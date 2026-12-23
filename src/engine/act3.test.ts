import { describe, expect, it } from "vitest";
import { GameEngine, getIntentInfo } from "./engine";
import { ACT3_EVENT_POOL, eventOptionDisabledReason, getEventDef } from "./events";
import {
  ACT3_EARLY_PATROLS,
  ACT3_ELITE_ENCOUNTERS,
  ACT3_MID_PATROLS,
  BOSS3_ENCOUNTER,
  HIDDEN_BOSS_ENCOUNTER,
  getEncounterDef,
} from "./encounters";
import { getRelicDef } from "./relics";
import { getCardDef } from "./cards";
import type { ActMap, MapNode, NodeType, RunState } from "./types";

function chainMap(types: NodeType[], encounterId = "trial-1", bossEncounter = "boss-selwyn"): ActMap {
  const rows: string[][] = types.map((_, i) => [`n${i}`]);
  const nodes: Record<string, MapNode> = {};
  types.forEach((type, i) => {
    nodes[`n${i}`] = {
      id: `n${i}`,
      row: i + 1,
      col: 1,
      type,
      encounterId:
        type === "battle" || type === "elite" ? encounterId : type === "boss" ? bossEncounter : undefined,
      next: i < types.length - 1 ? [`n${i + 1}`] : [],
    };
  });
  return { rows, nodes };
}

function findAct3Event(
  eventId: string,
  options: {
    hp?: number;
    deck?: string[];
    relics?: string[];
    trueNameEmbers?: number;
    gold?: number;
  } = {},
) {
  for (let seed = 1; seed <= 900; seed++) {
    let engine = new GameEngine({
      seed,
      startingAct: 3,
      startingGold: options.gold ?? 0,
      startingHp: options.hp ?? 75,
      startingRelics: options.relics,
      deckDefIds: options.deck,
      map: chainMap(["event", "event"]),
    });
    engine.startRun();
    const snapshot = engine.snapshot();
    if (options.trueNameEmbers !== undefined) snapshot.trueNameEmbers = options.trueNameEmbers;
    engine = new GameEngine({ restore: snapshot });
    engine.enterNode("n0");
    if (engine.snapshot().currentEventId === eventId) return engine;
  }
  throw new Error(`No seed found for Act3 event ${eventId}`);
}

function restoreWith(engine: GameEngine, mutate: (snapshot: RunState) => void): GameEngine {
  const snapshot = engine.snapshot();
  mutate(snapshot);
  return new GameEngine({ restore: snapshot });
}

function startUsurper(options: { hp?: number; deck?: string[]; relics?: string[] } = {}) {
  const engine = new GameEngine({
    seed: 500,
    startingAct: 3,
    startingHp: options.hp ?? 200,
    startingGold: 99,
    startingRelics: options.relics,
    deckDefIds: options.deck ?? ["heavy-blow", ...Array(9).fill("defend")],
    map: chainMap(["boss"], "trial-1", BOSS3_ENCOUNTER),
  });
  engine.startRun();
  engine.enterNode("n0");
  return engine;
}

/** 把 Boss 压到 1 血，并把一张手牌换成重击，便于测试终局流程 */
function killBoss(engine: GameEngine): GameEngine {
  return restoreWith(engine, (snapshot) => {
    snapshot.combat!.enemies[0].hp = 1;
    snapshot.combat!.hand[0] = { uid: snapshot.combat!.hand[0].uid, defId: "heavy-blow", upgraded: false };
  });
}

describe("第三幕地图与遭遇", () => {
  it("第三幕地图：Boss 为伪王，普通/精英节点使用第三幕遭遇池", () => {
    const engine = new GameEngine({ seed: 303, startingAct: 3 });
    engine.startRun();
    const run = engine.snapshot();
    expect(run.act).toBe(3);
    const map = run.map!;
    const bossId = map.rows[map.rows.length - 1][0];
    expect(map.nodes[bossId].type).toBe("boss");
    expect(map.nodes[bossId].encounterId).toBe(BOSS3_ENCOUNTER);
    expect(getEncounterDef(BOSS3_ENCOUNTER).enemies[0].defId).toBe("usurper");
    for (const node of Object.values(map.nodes)) {
      if (node.type === "battle") {
        expect([...ACT3_EARLY_PATROLS, ...ACT3_MID_PATROLS]).toContain(node.encounterId);
        expect(getEncounterDef(node.encounterId!)).toBeTruthy();
      }
      if (node.type === "elite") expect(ACT3_ELITE_ENCOUNTERS).toContain(node.encounterId);
      expect(node.encounterId).not.toBe(HIDDEN_BOSS_ENCOUNTER);
    }
  });
});

describe("第三幕事件与第三枚真名灰烬", () => {
  it("守火者的石棺：持有 2 枚真名灰烬时下一次事件必为该事件；只取真名后达到 3/3", () => {
    const engine = findAct3Event("keepers-sarcophagus", { trueNameEmbers: 2 });
    engine.resolveEvent("only-true-name");
    const run = engine.snapshot();
    expect(run.trueNameEmbers).toBe(3);
    expect(run.phase).toBe("map");
    expect(run.gold).toBe(0);

    // 已出现过（即使未取）后不再触发保底
    const sees = new GameEngine({
      seed: 311,
      startingAct: 3,
      startingGold: 0,
      map: chainMap(["event", "event"]),
    });
    sees.startRun();
    let snap = sees.snapshot();
    snap.trueNameEmbers = 2;
    const renewed = new GameEngine({ restore: snap });
    renewed.enterNode("n0");
    expect(renewed.snapshot().currentEventId).toBe("keepers-sarcophagus");
    renewed.resolveEvent("leave");
    renewed.enterNode("n1");
    expect(renewed.snapshot().currentEventId).not.toBe("keepers-sarcophagus");
    expect(ACT3_EVENT_POOL).toContain(renewed.snapshot().currentEventId);
  });

  it("持有不足 2 枚真名灰烬时，守火者的石棺不进入第三幕随机事件池", () => {
    const engine = findAct3Event("forgotten-spring", { trueNameEmbers: 1 });
    const option = getEventDef("keepers-sarcophagus").options.find((o) => o.id === "only-true-name")!;
    expect(eventOptionDisabledReason(option, engine.snapshot())).not.toBeNull();
    for (let seed = 1; seed <= 80; seed++) {
      const snapshot = new GameEngine({ seed, startingAct: 3, map: chainMap(["event"]) });
      snapshot.startRun();
      let base = snapshot.snapshot();
      base.trueNameEmbers = 1;
      const probe = new GameEngine({ restore: base });
      probe.enterNode("n0");
      expect(probe.snapshot().currentEventId).not.toBe("keepers-sarcophagus");
    }
  });

  it("守火者的石棺 A：Boss 遗物已集齐时改为随机稀有遗物，并获得 2 张悔恨", () => {
    const engine = findAct3Event("keepers-sarcophagus", {
      trueNameEmbers: 2,
      relics: ["tattered-banner", "ember-crown", "eternal-wick", "ashbearer-crown"],
      deck: ["strike", "defend"],
    });
    const before = engine.snapshot();
    expect(before.relics).toHaveLength(4);
    engine.resolveEvent("relic");
    const run = engine.snapshot();
    expect(run.relics).toHaveLength(5);
    const newRelic = run.relics.find((id) => !before.relics.includes(id))!;
    expect(getRelicDef(newRelic).rarity).toBe("rare");
    expect(run.deck.filter((card) => card.defId === "remorse")).toHaveLength(2);
  });

  it("王座前的镜厅：复制非诅咒牌并保留升级状态；也可以移除牌", () => {
    const engine = findAct3Event("court-mirror-hall", { trueNameEmbers: 0, deck: ["strike", "greed"] });
    const prepared = restoreWith(engine, (snapshot) => {
      snapshot.deck[0].upgraded = true;
    });
    const uid = prepared.snapshot().deck[0].uid;
    prepared.resolveEvent("gaze", uid);
    const run = prepared.snapshot();
    expect(run.deck).toHaveLength(3);
    const copies = run.deck.filter((card) => card.defId === "strike");
    expect(copies).toHaveLength(2);
    expect(copies.every((card) => card.upgraded)).toBe(true);
    expect(run.deck.filter((card) => getCardDef(card.defId).type === "curse")).toHaveLength(1);
  });

  it("忘我之泉：饮下回复全部生命并获得迟滞；伸手移除 2 张牌并使最大生命 -5", () => {
    const drink = findAct3Event("forgotten-spring", { trueNameEmbers: 0, hp: 50 });
    const hurt = restoreWith(drink, (snapshot) => {
      snapshot.player.hp = 20;
    });
    hurt.resolveEvent("drink");
    let run = hurt.snapshot();
    expect(run.player.hp).toBe(run.player.maxHp);
    expect(run.deck.some((card) => card.defId === "sluggish")).toBe(true);

    const reach = findAct3Event("forgotten-spring", {
      trueNameEmbers: 0,
      hp: 60,
      deck: ["strike", "defend", "greed", "remorse"],
    });
    const uids = reach.snapshot().deck.slice(0, 2).map((card) => card.uid);
    reach.resolveEvent("reach", uids);
    run = reach.snapshot();
    expect(run.deck).toHaveLength(2);
    expect(run.player.maxHp).toBe(55);
    expect(run.player.hp).toBe(55);
  });
});

describe("第三幕敌人与 Boss 机制", () => {
  it("暗影刺客：每第三个行动轮使用致命一击", () => {
    const engine = new GameEngine({
      seed: 321,
      encounterIds: ["throne-assassin"],
      startingHp: 200,
      deckDefIds: Array(10).fill("defend"),
    });
    engine.startRun();
    const intentName = () => {
      const run = engine.snapshot();
      return getIntentInfo(run, run.combat!.enemies[0]).name;
    };
    expect(intentName()).toBe("匕首");
    engine.endTurn();
    expect(intentName()).toBe("匕首");
    engine.endTurn();
    expect(intentName()).toBe("致命一击");
  });

  it("被缚的火元素：燃烧护体获得格挡与 2 荆棘", () => {
    const engine = new GameEngine({
      seed: 322,
      encounterIds: ["throne-elemental"],
      startingHp: 200,
      deckDefIds: Array(10).fill("defend"),
    });
    engine.startRun();
    engine.endTurn();
    engine.endTurn();
    const run = engine.snapshot();
    expect(run.combat!.enemies[0].statuses.thorns).toBe(2);
  });

  it("失誓者：夺誓将玩家当前职业资源减半，并获得 1 力量", () => {
    const engine = new GameEngine({
      seed: 323,
      encounterIds: ["throne-oathbreaker"],
      startingHp: 200,
      deckDefIds: Array(10).fill("defend"),
    });
    engine.startRun();
    const prepared = restoreWith(engine, (snapshot) => {
      snapshot.combat!.enemies[0].intentIndex = 2;
      snapshot.combat!.oath = 3;
    });
    prepared.endTurn();
    const run = prepared.snapshot();
    // 夺誓将 3 减半为 1；随后骑士因上一敌方回合未失去生命，在下一回合开始获得 1 誓约（1 → 2）
    expect(run.combat!.oath).toBe(2);
    expect(run.combat!.enemies[0].statuses.strength).toBe(1);
  });

  it("伪王：篡夺清空玩家力量与敏捷，并给自己 2 力量", () => {
    const engine = startUsurper({ hp: 200, deck: ["heavy-blow", ...Array(9).fill("defend")] });
    const prepared = restoreWith(engine, (snapshot) => {
      snapshot.combat!.enemies[0].intentIndex = 1;
      snapshot.combat!.statuses.strength = 5;
      snapshot.combat!.statuses.dexterity = 3;
    });
    prepared.endTurn();
    const run = prepared.snapshot();
    expect(run.combat!.statuses.strength).toBe(0);
    expect(run.combat!.statuses.dexterity).toBe(0);
    expect(run.combat!.enemies[0].statuses.strength).toBe(2);
  });

  it("伪王：阶段 2 每回合开始获得 2 点格挡（不焚）", () => {
    const engine = startUsurper({ hp: 200 });
    const prepared = restoreWith(engine, (snapshot) => {
      snapshot.combat!.enemies[0].hp = 61;
      snapshot.combat!.hand[0] = { uid: snapshot.combat!.hand[0].uid, defId: "heavy-blow", upgraded: false };
    });
    const heavy = prepared.snapshot().combat!.hand[0];
    prepared.playCard(heavy.uid, 0);
    let run = prepared.snapshot();
    expect(run.combat!.enemies[0].phase).toBe(2);
    prepared.endTurn();
    run = prepared.snapshot();
    expect(run.phase).toBe("combat");
    expect(run.combat!.enemies[0].block).toBe(2);
  });
});

describe("第三幕终局与隐藏结局", () => {
  it("击败伪王：回复 25% 最大生命、不发放金币；可直接选择重燃结局", () => {
    const engine = startUsurper({ hp: 100 });
    const prepared = restoreWith(engine, (snapshot) => {
      snapshot.player.hp = 40;
      snapshot.combat!.enemies[0].hp = 1;
      snapshot.combat!.hand[0] = { uid: snapshot.combat!.hand[0].uid, defId: "heavy-blow", upgraded: false };
    });
    const card = prepared.snapshot().combat!.hand[0];
    prepared.playCard(card.uid, 0);
    let run = prepared.snapshot();
    expect(run.phase).toBe("ending");
    expect(run.hiddenBossDefeated).toBe(false);
    expect(run.ending).toBeNull();
    expect(run.gold).toBe(99);
    expect(run.player.hp).toBe(40 + Math.floor(100 * 0.25));
    expect(() => prepared.chooseEnding("new-oath")).toThrow();
    prepared.chooseEnding("rekindle");
    run = prepared.snapshot();
    expect(run.phase).toBe("victory");
    expect(run.ending).toBe("rekindle");
  });

  it("集齐 3 枚真名灰烬：说出真名回复全部生命并进入初誓之影战；获胜后可选择新誓", () => {
    const engine = startUsurper({ hp: 100 });
    const endingState = killBoss(engine);
    const card = endingState.snapshot().combat!.hand[0];
    endingState.playCard(card.uid, 0);
    let run = endingState.snapshot();
    expect(run.phase).toBe("ending");
    expect(run.trueNameEmbers).toBe(0);
    expect(() => endingState.sayTrueName()).toThrow();

    const withEmbers = restoreWith(endingState, (snapshot) => {
      snapshot.trueNameEmbers = 3;
      snapshot.player.hp = 30;
    });
    withEmbers.sayTrueName();
    run = withEmbers.snapshot();
    expect(run.phase).toBe("combat");
    expect(run.combat!.encounterId).toBe(HIDDEN_BOSS_ENCOUNTER);
    expect(run.combat!.enemies[0].defId).toBe("oathshade");
    expect(run.player.hp).toBe(run.player.maxHp);

    const hiddenPrepared = restoreWith(withEmbers, (snapshot) => {
      snapshot.combat!.enemies[0].hp = 1;
      snapshot.combat!.hand[0] = { uid: snapshot.combat!.hand[0].uid, defId: "heavy-blow", upgraded: false };
    });
    const hiddenCard = hiddenPrepared.snapshot().combat!.hand[0];
    hiddenPrepared.playCard(hiddenCard.uid, 0);
    run = hiddenPrepared.snapshot();
    expect(run.phase).toBe("ending");
    expect(run.hiddenBossDefeated).toBe(true);
    hiddenPrepared.chooseEnding("new-oath");
    run = hiddenPrepared.snapshot();
    expect(run.phase).toBe("victory");
    expect(run.ending).toBe("new-oath");
  });

  it("初誓之影：阶段 2 每回合开始获得 1 力量（不灭初誓）", () => {
    const engine = startUsurper({ hp: 100 });
    const endingState = killBoss(engine);
    const card = endingState.snapshot().combat!.hand[0];
    endingState.playCard(card.uid, 0);
    const withEmbers = restoreWith(endingState, (snapshot) => {
      snapshot.trueNameEmbers = 3;
    });
    withEmbers.sayTrueName();
    const prepared = restoreWith(withEmbers, (snapshot) => {
      snapshot.combat!.enemies[0].hp = 81;
      snapshot.combat!.hand[0] = { uid: snapshot.combat!.hand[0].uid, defId: "heavy-blow", upgraded: false };
    });
    const heavy = prepared.snapshot().combat!.hand[0];
    prepared.playCard(heavy.uid, 0); // 81 - 14 = 67，进入阶段 2
    let run = prepared.snapshot();
    expect(run.combat!.enemies[0].phase).toBe(2);
    prepared.endTurn();
    run = prepared.snapshot();
    expect(run.combat!.enemies[0].statuses.strength).toBeGreaterThanOrEqual(1);
  });
});
