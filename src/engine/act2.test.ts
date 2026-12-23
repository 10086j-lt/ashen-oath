import { describe, expect, it } from "vitest";
import { GameEngine } from "./engine";
import { ACT2_EVENT_POOL, eventOptionDisabledReason, getEventDef } from "./events";
import {
  ACT2_EARLY_PATROLS,
  ACT2_ELITE_ENCOUNTERS,
  ACT2_MID_PATROLS,
  BOSS2_ENCOUNTER,
  getEncounterDef,
} from "./encounters";
import { getCardDef } from "./cards";
import type { ActMap, MapNode, NodeType } from "./types";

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
        type === "battle" || type === "elite"
          ? encounterId
          : type === "boss"
            ? bossEncounter
            : undefined,
      next: i < types.length - 1 ? [`n${i + 1}`] : [],
    };
  });
  return { rows, nodes };
}

function findAct2Event(
  eventId: string,
  options: {
    gold?: number;
    hp?: number;
    deck?: string[];
    relics?: string[];
    extraMap?: NodeType[];
    trueNameEmbers?: number;
  } = {},
) {
  for (let seed = 1; seed <= 800; seed++) {
    let engine = new GameEngine({
      seed,
      startingAct: 2,
      startingGold: options.gold ?? 0,
      startingHp: options.hp ?? 75,
      startingRelics: options.relics,
      deckDefIds: options.deck,
      map: chainMap(["event"]),
    });
    engine.startRun();
    if (options.trueNameEmbers !== undefined) {
      const snapshot = engine.snapshot();
      snapshot.trueNameEmbers = options.trueNameEmbers;
      engine = new GameEngine({ restore: snapshot });
    }
    engine.enterNode("n0");
    if (engine.snapshot().currentEventId === eventId) return engine;
  }
  throw new Error(`No seed found for Act2 event ${eventId}`);
}

describe("第二幕地图与遭遇", () => {
  it("第二幕地图：Boss 为莫尔甘，普通/精英节点使用第二幕遭遇池", () => {
    const engine = new GameEngine({ seed: 202, startingAct: 2 });
    engine.startRun();
    const run = engine.snapshot();
    expect(run.act).toBe(2);
    const map = run.map!;
    const bossId = map.rows[map.rows.length - 1][0];
    expect(map.nodes[bossId].type).toBe("boss");
    expect(map.nodes[bossId].encounterId).toBe(BOSS2_ENCOUNTER);
    expect(getEncounterDef(BOSS2_ENCOUNTER).enemies[0].defId).toBe("morga");
    for (const node of Object.values(map.nodes)) {
      if (node.type === "battle") {
        expect([...ACT2_EARLY_PATROLS, ...ACT2_MID_PATROLS]).toContain(node.encounterId);
        expect(getEncounterDef(node.encounterId!)).toBeTruthy();
      }
      if (node.type === "elite") {
        expect(ACT2_ELITE_ENCOUNTERS).toContain(node.encounterId);
      }
    }
  });
});

describe("第二幕事件与真名灰烬", () => {
  it("修道院地窖：金币≥30 时下一次事件必为该事件；拓印获得第二枚真名灰烬", () => {
    const engine = new GameEngine({
      seed: 212,
      startingAct: 2,
      startingGold: 30,
      startingRelics: ["tattered-banner"],
      map: chainMap(["event", "event"]),
    });
    engine.startRun();
    let snapshot = engine.snapshot();
    // 模拟第一幕已完成、已有 1 枚真名灰烬
    snapshot.trueNameEmbers = 1;
    const restored = new GameEngine({ restore: snapshot });
    restored.enterNode("n0");
    expect(restored.snapshot().currentEventId).toBe("monastery-cellar");
    restored.resolveEvent("rubbing");
    snapshot = restored.snapshot();
    expect(snapshot.trueNameEmbers).toBe(2);
    expect(snapshot.gold).toBe(0);
    expect(snapshot.phase).toBe("map");
    // 事件已出现过，离开后不再触发保障；下一事件属于第二幕事件池
    restored.enterNode("n1");
    const nextEvent = restored.snapshot().currentEventId!;
    expect(nextEvent).not.toBe("monastery-cellar");
    expect(ACT2_EVENT_POOL).toContain(nextEvent);
  });

  it("金币不足 30 时地窖的拓印不可选", () => {
    const engine = new GameEngine({
      seed: 301,
      startingAct: 2,
      startingGold: 20,
      map: chainMap(["event"]),
    });
    engine.startRun();
    const option = getEventDef("monastery-cellar").options.find((o) => o.id === "rubbing")!;
    expect(eventOptionDisabledReason(option, engine.snapshot())).not.toBeNull();
    // 前置条件不满足时，修道院地窖不进入第二幕随机事件池
    for (let seed = 1; seed <= 80; seed++) {
      const probe = new GameEngine({
        seed,
        startingAct: 2,
        startingGold: 20,
        map: chainMap(["event"]),
      });
      probe.startRun();
      probe.enterNode("n0");
      expect(probe.snapshot().currentEventId).not.toBe("monastery-cellar");
    }
  });

  it("修道院地窖：整理旧稿可升级一张牌；搬走书箱使下一场战斗敌人 +2 力量", () => {
    const upgradeEngine = new GameEngine({
      seed: 213,
      startingAct: 2,
      startingGold: 30,
      deckDefIds: Array(10).fill("strike"),
      map: chainMap(["event"]),
    });
    upgradeEngine.startRun();
    upgradeEngine.enterNode("n0");
    const card = upgradeEngine.snapshot().deck[0];
    upgradeEngine.resolveEvent("tidy", card.uid);
    expect(upgradeEngine.snapshot().deck[0].upgraded).toBe(true);

    const carryEngine = new GameEngine({
      seed: 214,
      startingAct: 2,
      startingGold: 30,
      deckDefIds: Array(10).fill("defend"),
      map: chainMap(["event", "battle"]),
    });
    carryEngine.startRun();
    carryEngine.enterNode("n0");
    carryEngine.resolveEvent("carry");
    let run = carryEngine.snapshot();
    expect(run.gold).toBe(90);
    expect(run.nextBattleEnemyStrength).toBe(2);
    carryEngine.enterNode("n1");
    run = carryEngine.snapshot();
    expect(run.phase).toBe("combat");
    expect(run.combat!.enemies[0].statuses.strength).toBe(2);
    expect(run.nextBattleEnemyStrength).toBe(0);
  });

  it("迷雾中的低语：聆听获得随机稀有牌与重负；捂住耳朵在金币不足时失去 5 生命", () => {
    const listen = findAct2Event("whispering-mist", { gold: 0, deck: Array(10).fill("strike") });
    const before = listen.snapshot().deck.length;
    listen.resolveEvent("listen");
    const after = listen.snapshot().deck;
    expect(after.length).toBe(before + 2);
    expect(after.some((card) => card.defId === "burden")).toBe(true);
    // 事件先给予随机稀有牌，再给予「重负」
    expect(getCardDef(after[after.length - 2].defId).rarity).toBe("rare");
    expect(after[after.length - 1].defId).toBe("burden");

    const cover = findAct2Event("whispering-mist", { gold: 0, hp: 30 });
    cover.resolveEvent("cover-ears");
    expect(cover.snapshot().player.hp).toBe(25);
    expect(cover.snapshot().gold).toBe(0);
  });

  it("破损的圣像：修补最大生命 +5；取下烛台获得圣光", () => {
    const mend = findAct2Event("broken-icon", { gold: 0, hp: 50 });
    mend.resolveEvent("mend");
    expect(mend.snapshot().player.maxHp).toBe(55);
    expect(mend.snapshot().player.hp).toBe(50);

    const candle = findAct2Event("broken-icon", { gold: 0, deck: Array(10).fill("strike") });
    candle.resolveEvent("candle");
    expect(candle.snapshot().deck.some((card) => card.defId === "holy-light")).toBe(true);
  });

  it("无名的安魂曲：移除所有诅咒并按每张 5 生命结算；无诅咒时该选项不可选", () => {
    const curses = findAct2Event("nameless-requiem", {
      gold: 0,
      hp: 20,
      deck: ["strike", "defend", "greed", "remorse", "burden"],
    });
    const option = getEventDef("nameless-requiem").options.find((o) => o.id === "sing")!;
    expect(eventOptionDisabledReason(option, curses.snapshot())).toBeNull();
    curses.resolveEvent("sing");
    const run = curses.snapshot();
    expect(run.deck.some((card) => getCardDef(card.defId).type === "curse")).toBe(false);
    expect(run.player.hp).toBe(5);

    const clean = findAct2Event("nameless-requiem", { gold: 0, deck: Array(10).fill("strike") });
    expect(eventOptionDisabledReason(option, clean.snapshot())).not.toBeNull();
  });

  it("余烬试炼在第二幕使用第二幕精英（审判官/怨灵）", () => {
    const engine = findAct2Event("ember-trial", { gold: 0, hp: 75 });
    engine.resolveEvent("accept");
    const run = engine.snapshot();
    expect(run.phase).toBe("combat");
    expect(["inquisitor", "wraith"]).toContain(run.combat!.enemies[0].defId);
  });
});

describe("第二幕敌人机制", () => {
  it("苦修者：自鞭失去 3 生命并获得 2 力量", () => {
    const engine = new GameEngine({
      seed: 222,
      encounterIds: ["monastery-flagellant"],
      startingHp: 100,
      deckDefIds: Array(10).fill("defend"),
    });
    engine.startRun();
    engine.endTurn();
    const run = engine.snapshot();
    const enemy = run.combat!.enemies[0];
    expect(enemy.hp).toBe(29);
    expect(enemy.statuses.strength).toBe(2);
    expect(run.player.hp).toBe(100);
  });

  it("墓穴蜘蛛：攻击并施加中毒，玩家下回合开始受到中毒伤害", () => {
    const engine = new GameEngine({
      seed: 223,
      encounterIds: ["monastery-spider"],
      startingHp: 50,
      deckDefIds: Array(10).fill("defend"),
    });
    engine.startRun();
    engine.endTurn();
    const run = engine.snapshot();
    expect(run.player.hp).toBe(43); // 毒牙 5 + 下回合开始中毒 2，随后中毒减为 1
    expect(run.combat!.statuses.poison).toBe(1);
  });

  it("亵渎祭司：战斗中途将「悔恨」置入玩家弃牌堆", () => {
    const engine = new GameEngine({
      seed: 224,
      encounterIds: ["monastery-priest"],
      startingHp: 100,
      deckDefIds: Array(10).fill("defend"),
    });
    engine.startRun();
    engine.endTurn();
    engine.endTurn();
    const run = engine.snapshot();
    const allCards = [...run.combat!.hand, ...run.combat!.drawPile, ...run.combat!.discardPile];
    expect(allCards.some((card) => card.defId === "remorse")).toBe(true);
  });

  it("腐化的圣歌队：多只时每两个敌方回合由一只使用和声，其余使用音波", () => {
    const engine = new GameEngine({
      seed: 225,
      encounterIds: ["monastery-choir"],
      startingHp: 300,
      deckDefIds: Array(10).fill("defend"),
    });
    engine.startRun();
    engine.endTurn();
    let run = engine.snapshot();
    expect(run.combat!.enemies.every((enemy) => enemy.statuses.strength === 0)).toBe(true);
    engine.endTurn();
    run = engine.snapshot();
    expect(run.combat!.enemies.every((enemy) => enemy.statuses.strength === 1)).toBe(true);
    expect(run.combat!.enemies.filter((enemy) => enemy.usedOnce.includes(1))).toHaveLength(1);
  });

  it("Boss 莫尔甘：阶段 2 的沉没圣歌召唤修道院幽灵", () => {
    const engine = new GameEngine({
      seed: 226,
      startingAct: 2,
      map: chainMap(["boss"], "trial-1", "boss-morga"),
      startingHp: 500,
      deckDefIds: Array(10).fill("heavy-blow"),
    });
    engine.startRun();
    engine.enterNode("n0");
    const snapshot = engine.snapshot();
    snapshot.combat!.enemies[0].hp = 51;
    const restored = new GameEngine({ restore: snapshot });
    const heavy = restored.snapshot().combat!.hand.find((card) => card.defId === "heavy-blow")!;
    restored.playCard(heavy.uid, 0);
    let run = restored.snapshot();
    expect(run.combat!.enemies[0].phase).toBe(2);
    restored.endTurn();
    run = restored.snapshot();
    expect(run.combat!.enemies.some((enemy) => enemy.defId === "abbey-ghost")).toBe(true);
    expect(run.combat!.statuses.weak).toBe(2);
    // 场上有幽灵时，沉没圣歌改为获得格挡
    const secondPhase = restored.snapshot();
    secondPhase.combat!.enemies[0].intentIndex = 0;
    const fallback = new GameEngine({ restore: secondPhase });
    fallback.endTurn();
    const afterFallback = fallback.snapshot();
    expect(afterFallback.combat!.enemies.find((enemy) => enemy.defId === "morga")!.block).toBe(6);
  });

  it("第二幕 Boss 奖励完成后进入第三幕（第三幕地图）", () => {
    const engine = new GameEngine({
      seed: 227,
      startingAct: 2,
      map: chainMap(["boss"], "trial-1", "boss-morga"),
      startingHp: 500,
      deckDefIds: Array(10).fill("heavy-blow"),
    });
    engine.startRun();
    engine.enterNode("n0");
    for (let turn = 0; turn < 30; turn++) {
      let run = engine.snapshot();
      if (run.phase !== "combat") break;
      const alive = run.combat!.enemies.map((enemy, index) => ({ enemy, index })).filter(({ enemy }) => enemy.hp > 0);
      if (alive.length === 0) break;
      const card = run.combat!.hand.find((c) => c.defId === "heavy-blow");
      if (card) {
        // 优先攻击 Boss，Boss 倒下后再处理幽灵
        const boss = alive.find(({ enemy }) => enemy.defId === "morga");
        engine.playCard(card.uid, (boss ?? alive[0]).index);
      }
      run = engine.snapshot();
      if (run.phase === "combat") engine.endTurn();
    }
    let run = engine.snapshot();
    expect(run.phase).toBe("boss-reward");
    const reward = run.bossReward!;
    engine.chooseBossRewardCard(reward.cardOptions[0]);
    engine.chooseBossRewardRelic(reward.relicOptions[0]);
    engine.chooseBossRewardInscription(reward.inscriptionOptions[0]);
    run = engine.snapshot();
    expect(run.phase).toBe("map");
    expect(run.act).toBe(3);
  });
});
