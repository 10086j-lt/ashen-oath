import { describe, expect, it } from "vitest";
import { CARD_DEFS, getCardDef } from "./cards";
import { CLASS_DEFS, type PlayerClass } from "./classes";
import { GameEngine } from "./engine";

function startClass(classId: PlayerClass, extra: { deck?: string[]; relics?: string[]; potions?: string[] } = {}) {
  const engine = new GameEngine({
    seed: 91,
    classId,
    encounterIds: ["debug-dummy"],
    deckDefIds: extra.deck,
    startingRelics: extra.relics,
    startingPotions: extra.potions,
  });
  engine.startRun();
  return engine;
}

function play(engine: GameEngine, defId: string, targetIndex = 0) {
  const run = engine.snapshot();
  const card = run.combat!.hand.find((c) => c.defId === defId);
  if (!card) throw new Error(`Card not in hand: ${defId}`);
  const def = getCardDef(defId);
  if (def.target === "enemy") engine.playCard(card.uid, targetIndex);
  else engine.playCard(card.uid);
}

describe("三职业初始状态", () => {
  it("骑士 / 女巫 / 游侠的生命、牌组、遗物和资源", () => {
    const knight = startClass("knight");
    let run = knight.snapshot();
    expect(run.player.maxHp).toBe(75);
    expect(run.relics).toEqual(["tattered-banner"]);
    expect(run.deck).toHaveLength(10);
    expect(run.combat!.oath).toBe(1);

    const witch = startClass("witch");
    run = witch.snapshot();
    expect(run.player.maxHp).toBe(65);
    expect(run.relics).toEqual(["cracked-orb"]);
    expect(run.deck).toHaveLength(10);
    expect(run.deck.filter((c) => c.defId === "arcane-arrow")).toHaveLength(4);
    expect(run.deck.filter((c) => c.defId === "frost-shield")).toHaveLength(4);
    expect(run.deck.filter((c) => c.defId === "channel")).toHaveLength(2);
    expect(run.combat!.arcane).toBe(1);
    expect(run.combat!.maxArcane).toBe(5);
    expect(run.combat!.hand).toHaveLength(5);

    const ranger = startClass("ranger");
    run = ranger.snapshot();
    expect(run.player.maxHp).toBe(70);
    expect(run.relics).toEqual(["hunter-sigil"]);
    expect(run.deck).toHaveLength(10);
    expect(run.deck.filter((c) => c.defId === "dagger")).toHaveLength(4);
    expect(run.deck.filter((c) => c.defId === "dodge")).toHaveLength(4);
    expect(run.deck.filter((c) => c.defId === "envenom")).toHaveLength(1);
    expect(run.deck.filter((c) => c.defId === "finisher")).toHaveLength(1);
    expect(run.combat!.comboPoints).toBe(0);
    expect(run.combat!.maxComboPoints).toBe(3);
    expect(run.combat!.comboCount).toBe(0);
    expect(run.combat!.hand).toHaveLength(5);

    expect(CLASS_DEFS.witch.resourceCapMax).toBe(7);
    expect(CLASS_DEFS.ranger.resourceCapMax).toBe(5);
  });
});

describe("女巫：奥能", () => {
  it("奥术箭有奥能时消耗 1 点并额外造成 3 点伤害", () => {
    const engine = startClass("witch", { deck: ["arcane-arrow"] });
    play(engine, "arcane-arrow");
    const run = engine.snapshot();
    expect(run.combat!.arcane).toBe(0);
    expect(run.combat!.enemies[0].hp).toBe(91);
  });

  it("秘法护盾按消耗的奥能点数提供格挡", () => {
    const engine = startClass("witch", { deck: ["arcane-shield", "frost-ring"] });
    play(engine, "arcane-shield");
    expect(engine.snapshot().combat!.powers.arcaneWard).toBe(3);
    play(engine, "frost-ring");
    const run = engine.snapshot();
    expect(run.combat!.arcane).toBe(0);
    expect(run.combat!.block).toBe(8); // 霜环 5 + 秘法护盾 3
    expect(run.combat!.enemies[0].hp).toBe(96); // 霜环消耗奥能造成 4 点伤害
  });

  it("引火在没有奥能时不可打出；元素化身将奥能上限提高到 7", () => {
    const locked = startClass("witch", { deck: ["kindle"], relics: [] });
    const card = locked.snapshot().combat!.hand[0];
    expect(() => locked.playCard(card.uid)).toThrow();

    const engine = startClass("witch", { deck: ["elemental-incarnation"], relics: [] });
    play(engine, "elemental-incarnation");
    const run = engine.snapshot();
    expect(run.combat!.arcane).toBe(2);
    expect(run.combat!.maxArcane).toBe(7);
  });

  it("元素亲和：一回合第一次获得奥能时抽牌", () => {
    const engine = startClass("witch", { deck: ["elemental-affinity", "channel"] });
    play(engine, "elemental-affinity");
    play(engine, "channel");
    const run = engine.snapshot();
    expect(run.combat!.arcane).toBe(2);
    expect(run.combat!.log.some((line) => line.includes("元素亲和"))).toBe(true);
  });

  it("获得的奖励与商店卡牌只来自女巫牌池", () => {
    const engine = new GameEngine({
      seed: 92,
      classId: "witch",
      encounterIds: ["trial-1", "trial-2"],
      deckDefIds: Array(10).fill("strike"),
    });
    engine.startRun();
    for (let i = 0; i < 3; i++) {
      const run = engine.snapshot();
      const strike = run.combat!.hand.find((c) => c.defId === "strike");
      if (strike) engine.playCard(strike.uid, 0);
    }
    const run = engine.snapshot();
    expect(run.phase).toBe("reward");
    for (const id of run.rewardOptions!) expect(getCardDef(id).classId).toBe("witch");
  });
});

describe("游侠：连击点与中毒", () => {
  it("每张攻击牌结算后累计连击计数，满 3 获得 1 点连击点；终结刺消耗连击点", () => {
    const engine = startClass("ranger", {
      deck: ["dagger", "dagger", "dagger", "finisher"],
      potions: ["energy"],
    });
    play(engine, "dagger");
    play(engine, "dagger");
    play(engine, "dagger");
    let run = engine.snapshot();
    expect(run.combat!.energy).toBe(0);
    expect(run.combat!.comboPoints).toBe(1);
    expect(run.combat!.comboCount).toBe(0);
    expect(run.combat!.enemies[0].hp).toBe(82); // 3 × 6
    engine.usePotion(0);
    expect(engine.snapshot().combat!.energy).toBe(2);
    play(engine, "finisher");
    run = engine.snapshot();
    expect(run.combat!.comboPoints).toBe(0);
    expect(run.combat!.enemies[0].hp).toBe(72); // 6 + 消耗连击点额外 4
  });

  it("猎人徽记：每场战斗第一次施加中毒额外 +1 层", () => {
    const engine = startClass("ranger", { deck: ["envenom", "envenom"] });
    play(engine, "envenom");
    expect(engine.snapshot().combat!.enemies[0].statuses.poison).toBe(5);
    play(engine, "envenom");
    expect(engine.snapshot().combat!.enemies[0].statuses.poison).toBe(9);
  });

  it("磨刀让本回合下一张攻击牌的第一段伤害 +3", () => {
    const engine = startClass("ranger", { deck: ["whetstone", "dagger", "dagger"] });
    play(engine, "whetstone");
    play(engine, "dagger");
    const run = engine.snapshot();
    expect(run.combat!.enemies[0].hp).toBe(91); // 6 + 3
  });

  it("猎手本能：获得连击点时抽 1 张牌", () => {
    const engine = startClass("ranger", {
      deck: ["hunter-instinct", "dagger", "dagger", "dagger"],
      potions: ["energy"],
    });
    play(engine, "hunter-instinct");
    play(engine, "dagger");
    play(engine, "dagger");
    engine.usePotion(0);
    play(engine, "dagger");
    const run = engine.snapshot();
    expect(run.combat!.comboPoints).toBe(1);
    expect(run.combat!.log.some((line) => line.includes("猎手本能"))).toBe(true);
  });

  it("腐化之血：敌人在回合结束时额外结算 1 次中毒", () => {
    const engine = startClass("ranger", {
      deck: ["corrupt-blood", "envenom"],
      potions: ["energy"],
    });
    play(engine, "corrupt-blood");
    engine.usePotion(0);
    play(engine, "envenom");
    expect(engine.snapshot().combat!.enemies[0].statuses.poison).toBe(5);
    engine.endTurn();
    const run = engine.snapshot();
    // 回合开始时先结算 5 点中毒（层数变 4），回合结束时腐化之血再结算 4 点
    expect(run.combat!.enemies[0].hp).toBe(91);
    expect(run.combat!.log.some((line) => line.includes("腐化之血"))).toBe(true);
  });
});

describe("三职业全部卡牌可打出（基础与升级）", () => {
  it("CARD_DEFS 中每张牌都能在对应职业下打出且不抛异常", () => {
    const all = Object.values(CARD_DEFS);
    expect(all.length).toBeGreaterThanOrEqual(80);
    let checked = 0;
    for (const def of all) {
      if (def.classId === "neutral") continue;
      for (const upgraded of [false, true]) {
        let engine = new GameEngine({
          seed: 93,
          classId: def.classId,
          encounterIds: ["debug-dummy"],
          deckDefIds: [def.id],
          startingHp: 500,
        });
        engine.startRun();
        if (upgraded) {
          const snap = engine.snapshot();
          for (const zone of [
            snap.deck,
            snap.combat!.hand,
            snap.combat!.drawPile,
            snap.combat!.discardPile,
            snap.combat!.exhaustPile,
          ]) {
            for (const c of zone) if (c.defId === def.id) c.upgraded = true;
          }
          engine = new GameEngine({ restore: snap });
        }
        const card = engine.snapshot().combat!.hand.find((c) => c.defId === def.id);
        expect(card, `${def.id} should be in hand`).toBeTruthy();
        expect(card!.upgraded).toBe(upgraded);
        expect(() => {
          if (def.target === "enemy") engine.playCard(card!.uid, 0);
          else engine.playCard(card!.uid);
        }).not.toThrow();
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThanOrEqual(160);
  });
});
