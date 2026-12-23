import { describe, expect, it } from "vitest";
import { GameEngine, getPotionCapacity } from "./engine";
import { BOSS_RELIC_POOL, TREASURE_RELIC_POOL } from "./relics";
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

function withRelics(
  relicIds: string[],
  extra: { deck?: string[]; encounter?: string[]; hp?: number; map?: ActMap; classId?: "knight" | "ranger" } = {},
) {
  const engine = new GameEngine({
    seed: 121,
    classId: extra.classId,
    startingRelics: ["tattered-banner", ...relicIds],
    startingHp: extra.hp,
    deckDefIds: extra.deck,
    encounterIds: extra.encounter ?? ["debug-dummy"],
    map: extra.map,
  });
  engine.startRun();
  return engine;
}

function playDef(engine: GameEngine, defId: string, targetIndex = 0) {
  const run = engine.snapshot();
  const card = run.combat!.hand.find((c) => c.defId === defId);
  if (!card) throw new Error(`Card not in hand: ${defId}`);
  engine.playCard(card.uid, targetIndex);
}

describe("完整遗物池", () => {
  it("遗物池数量：24 件可获取 + 3 件 Boss + 3 件初始", () => {
    expect(TREASURE_RELIC_POOL).toHaveLength(24);
    expect(BOSS_RELIC_POOL).toHaveLength(3);
  });

  it("磨损的硬币 +5 金币、贪婪之杯 +10 金币；贪婪之杯获得时最大生命 -8", () => {
    const baseline = withRelics([], { deck: Array(10).fill("strike"), encounter: ["trial-1"] });
    const coin = withRelics(["worn-coin"], { deck: Array(10).fill("strike"), encounter: ["trial-1"] });
    const chalice = withRelics(["greed-chalice"], { deck: Array(10).fill("strike"), encounter: ["trial-1"] });
    for (const engine of [baseline, coin, chalice]) {
      for (let i = 0; i < 3; i++) playDef(engine, "strike");
    }
    expect(coin.snapshot().gold).toBe(baseline.snapshot().gold + 5);
    expect(chalice.snapshot().gold).toBe(baseline.snapshot().gold + 10);
    expect(chalice.snapshot().player.maxHp).toBe(75 - 8);
    expect(baseline.snapshot().phase).toBe("victory");
  });

  it("祈祷念珠：每回合第一次技能牌 +2 格挡；苏醒的余烬：每回合第一次攻击牌 +2 格挡", () => {
    const beads = withRelics(["prayer-beads"], { deck: ["defend", "defend"] });
    playDef(beads, "defend");
    expect(beads.snapshot().combat!.block).toBe(7);
    playDef(beads, "defend");
    expect(beads.snapshot().combat!.block).toBe(12);

    const ember = withRelics(["awakened-ember"], { deck: ["strike", "strike"] });
    playDef(ember, "strike");
    expect(ember.snapshot().combat!.block).toBe(2);
    playDef(ember, "strike");
    expect(ember.snapshot().combat!.block).toBe(2);
  });

  it("磨刀石/决斗者护手：每回合第一张攻击牌第一次伤害 +2/+4", () => {
    const stone = withRelics(["sharpening-stone"], { deck: ["strike"] });
    playDef(stone, "strike");
    expect(stone.snapshot().combat!.enemies[0].hp).toBe(92);

    const gauntlet = withRelics(["duelist-gauntlet"], { deck: ["strike"] });
    playDef(gauntlet, "strike");
    expect(gauntlet.snapshot().combat!.enemies[0].hp).toBe(90);
  });

  it("牧羊人铃铛：每回合多抽 1、最大生命 -5；破旧怀表 / 双生沙漏首回合多抽 2", () => {
    const bell = withRelics(["shepherd-bell"], { deck: Array(10).fill("strike") });
    expect(bell.snapshot().player.maxHp).toBe(70);
    expect(bell.snapshot().combat!.hand).toHaveLength(6);

    const watch = withRelics(["pocket-watch"], { deck: Array(10).fill("strike") });
    expect(watch.snapshot().combat!.hand).toHaveLength(7);

    const twin = withRelics(["twin-hourglass"], { deck: Array(10).fill("strike") });
    expect(twin.snapshot().combat!.hand).toHaveLength(7);
    expect(twin.snapshot().combat!.energy).toBe(4);
  });

  it("星界沙漏 / 守夜人灯笼：首回合 +1 能量；血债账簿：攻击每段 +1、最大生命 -5", () => {
    const astral = withRelics(["astral-hourglass"], { deck: Array(10).fill("defend") });
    expect(astral.snapshot().combat!.energy).toBe(4);
    astral.endTurn();
    expect(astral.snapshot().combat!.energy).toBe(3);

    const lantern = withRelics(["night-lantern"], { deck: Array(10).fill("defend") });
    expect(lantern.snapshot().combat!.energy).toBe(4);

    const ledger = withRelics(["blood-ledger"], { deck: ["strike"] });
    expect(ledger.snapshot().player.maxHp).toBe(70);
    playDef(ledger, "strike");
    expect(ledger.snapshot().combat!.enemies[0].hp).toBe(93);
  });

  it("血誓圣杯：休息回复 50% 额外治疗；铁匠风箱：锻造回复 5；药水腰带：药水栏 3 格", () => {
    const base = withRelics(["blood-grail"], { map: chainMap(["rest"]), encounter: [] });
    base.enterNode("n0");
    let run = base.snapshot();
    run.player.hp = 20;
    let engine = new GameEngine({ restore: run });
    engine.restHeal();
    expect(engine.snapshot().player.hp).toBe(20 + 22 + 11);

    const bellows = withRelics(["bellows"], { map: chainMap(["rest"]), encounter: [], hp: 40 });
    bellows.enterNode("n0");
    run = bellows.snapshot();
    run.player.hp = 20;
    engine = new GameEngine({ restore: run });
    engine.restUpgrade("c0");
    expect(engine.snapshot().player.hp).toBe(25);

    const belt = withRelics(["potion-belt"], { map: chainMap(["rest"]), encounter: [] });
    expect(getPotionCapacity(belt.snapshot())).toBe(3);
  });

  it("蛇之牙与猎人徽记叠加：首次中毒额外 +2；净化香炉抵消第一次负面状态", () => {
    const poison = withRelics(["hunter-sigil", "snake-fang"], {
      classId: "ranger",
      deck: ["envenom"],
      encounter: ["debug-dummy"],
    });
    playDef(poison, "envenom");
    expect(poison.snapshot().combat!.enemies[0].statuses.poison).toBe(6); // 淬毒 4 + 猎人徽记 1 + 蛇之牙 1

    const censer = withRelics(["cleansing-censer"], {
      deck: Array(10).fill("defend"),
      encounter: ["patrol-cultist"],
    });
    censer.endTurn();
    expect(censer.snapshot().combat!.statuses.weak).toBe(0);
    expect(censer.snapshot().combat!.log.some((line) => line.includes("净化香炉"))).toBe(true);
  });

  it("不朽之心：每场战斗第一次致命伤害后回复 10 点生命", () => {
    const engine = withRelics(["immortal-heart"], { hp: 5, deck: Array(10).fill("defend") });
    engine.endTurn();
    let run = engine.snapshot();
    expect(run.phase).toBe("combat");
    expect(run.player.hp).toBe(5);
    expect(run.combat!.immortalHeartUsed).toBe(true);
    engine.endTurn();
    run = engine.snapshot();
    expect(run.phase).toBe("defeat");
  });
});
