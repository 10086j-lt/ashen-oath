import { describe, expect, it } from "vitest";
import { REWARD_POOL, getCardCost, getCardDef } from "./cards";
import { GameEngine } from "./engine";

const DUMMY = ["debug-dummy"];

function startWith(
  deckDefIds: string[],
  options: { seed?: number; encounterIds?: string[]; startingHp?: number } = {},
): GameEngine {
  const engine = new GameEngine({
    seed: options.seed ?? 1,
    encounterIds: options.encounterIds ?? DUMMY,
    deckDefIds,
    startingHp: options.startingHp,
  });
  engine.startRun();
  return engine;
}

function findCard(engine: GameEngine, defId: string) {
  const card = engine.snapshot().combat?.hand.find((c) => c.defId === defId);
  if (!card) throw new Error(`Card not in hand: ${defId}`);
  return card;
}

function playDef(engine: GameEngine, defId: string, targetIndex = 0) {
  engine.playCard(findCard(engine, defId).uid, targetIndex);
}

describe("骑士新增 12 张牌", () => {
  it("血怒：失去 3 点生命，获得 2 点力量", () => {
    const engine = startWith(["blood-rage"]);
    playDef(engine, "blood-rage");
    const run = engine.snapshot();
    expect(run.player.hp).toBe(72);
    expect(run.combat!.statuses.strength).toBe(2);
    expect(run.combat!.energy).toBe(3);
  });

  it("铁甲冲锋：造成 8 点伤害并获得 5 点格挡", () => {
    const engine = startWith(["iron-charge"]);
    playDef(engine, "iron-charge");
    const run = engine.snapshot();
    expect(run.combat!.enemies[0].hp).toBe(92);
    expect(run.combat!.block).toBe(5);
    expect(run.combat!.energy).toBe(1);
  });

  it("坚韧：下一回合开始时获得 2 点格挡", () => {
    const engine = startWith(["toughness"]);
    playDef(engine, "toughness");
    engine.endTurn();
    const run = engine.snapshot();
    expect(run.phase).toBe("combat");
    expect(run.combat!.block).toBe(2);
  });

  it("复仇：保留，并在下一回合按上回合损失生命造成伤害", () => {
    const engine = startWith(["vengeance"]);
    engine.endTurn();
    let run = engine.snapshot();
    expect(run.combat!.hand.some((c) => c.defId === "vengeance")).toBe(true);
    expect(run.combat!.lastEnemyTurnDamage).toBe(5);
    playDef(engine, "vengeance");
    run = engine.snapshot();
    expect(run.combat!.enemies[0].hp).toBe(95);
  });

  it("处决：目标生命低于 30% 时伤害翻倍", () => {
    const engine = startWith(Array(10).fill("execute"));
    let sawDoubled = false;
    for (let turn = 0; turn < 8; turn++) {
      const run = engine.snapshot();
      if (run.phase !== "combat") break;
      const card = run.combat!.hand.find((c) => c.defId === "execute");
      if (card) {
        engine.playCard(card.uid, 0);
        const after = engine.snapshot();
        if (after.combat?.log.some((line) => line.includes("伤害翻倍"))) sawDoubled = true;
        if (after.phase !== "combat") break;
      }
      engine.endTurn();
    }
    const final = engine.snapshot();
    expect(sawDoubled).toBe(true);
    expect(final.phase).toBe("victory");
  });

  it("圣光：回复 5 点生命并消耗", () => {
    const engine = startWith(["holy-light"]);
    engine.endTurn();
    expect(engine.snapshot().player.hp).toBe(70);
    playDef(engine, "holy-light");
    const run = engine.snapshot();
    expect(run.player.hp).toBe(75);
    expect(run.combat!.exhaustPile.some((c) => c.defId === "holy-light")).toBe(true);
  });

  it("不屈：本场第一次生命降至 0 时回复 10 点生命", () => {
    const engine = startWith(["indomitable"], { startingHp: 10 });
    playDef(engine, "indomitable");
    engine.endTurn();
    expect(engine.snapshot().player.hp).toBe(5);
    engine.endTurn();
    const run = engine.snapshot();
    expect(run.phase).toBe("combat");
    expect(run.player.hp).toBe(10);
    expect(run.combat!.powers.indomitable).toBe(0);
    expect(run.combat!.log.some((line) => line.includes("不屈"))).toBe(true);
  });

  it("誓约斩：有誓约时消耗 1 层并额外造成 6 点伤害", () => {
    const engine = startWith(["oath-slash"]);
    playDef(engine, "oath-slash");
    const run = engine.snapshot();
    expect(run.combat!.enemies[0].hp).toBe(87);
    expect(run.combat!.oath).toBe(0);
  });

  it("势不可挡：获得 3 点力量，之后每回合开始失去 1 点力量", () => {
    const engine = startWith(["unstoppable"]);
    playDef(engine, "unstoppable");
    expect(engine.snapshot().combat!.statuses.strength).toBe(3);
    engine.endTurn();
    expect(engine.snapshot().combat!.statuses.strength).toBe(2);
    engine.endTurn();
    expect(engine.snapshot().combat!.statuses.strength).toBe(1);
  });

  it("誓约之盾：每层誓约使格挡获取 +1（且升级后费用为 1）", () => {
    const engine = startWith(["oath-shield", "defend"]);
    playDef(engine, "oath-shield");
    playDef(engine, "defend");
    const run = engine.snapshot();
    expect(run.combat!.oath).toBe(1);
    expect(run.combat!.block).toBe(6);
    expect(getCardCost({ uid: "x", defId: "oath-shield", upgraded: true })).toBe(1);
    expect(getCardCost({ uid: "x", defId: "oath-breaker", upgraded: true })).toBe(1);
  });

  it("弃誓一搏：弃掉所有手牌，每弃 1 张获得 1 能量并抽 1 张牌", () => {
    const engine = startWith(["oath-breaker", "strike", "strike", "strike", "strike"]);
    playDef(engine, "oath-breaker");
    const run = engine.snapshot();
    expect(run.combat!.energy).toBe(5);
    expect(run.combat!.hand).toHaveLength(4);
    expect(run.combat!.hand.every((c) => c.defId === "strike")).toBe(true);
    expect(run.combat!.discardPile.some((c) => c.defId === "oath-breaker")).toBe(true);
  });

  it("灰烬审判：对所有敌人造成 12+4×誓约 的伤害，且不消耗誓约", () => {
    const engine = startWith(["ashen-judgment"], { encounterIds: ["trial-2"] });
    playDef(engine, "ashen-judgment");
    const run = engine.snapshot();
    expect(run.phase).toBe("victory");
    expect(run.combat!.oath).toBe(1);
  });
});

describe("卡牌奖励稀有度权重", () => {
  it("奖励选项去重、可用，并且稀有度分布接近 60/32/8", () => {
    const counts: Record<string, number> = { common: 0, uncommon: 0, rare: 0 };
    let total = 0;
    for (let seed = 1; seed <= 600; seed++) {
      const engine = new GameEngine({
        seed,
        encounterIds: ["trial-1", "trial-2"],
        deckDefIds: Array(10).fill("strike"),
      });
      engine.startRun();
      for (let i = 0; i < 3; i++) {
        const run = engine.snapshot();
        const strike = run.combat!.hand.find((c) => c.defId === "strike")!;
        engine.playCard(strike.uid, 0);
      }
      const run = engine.snapshot();
      expect(run.phase).toBe("reward");
      expect(run.rewardOptions).toHaveLength(3);
      expect(new Set(run.rewardOptions).size).toBe(3);
      for (const id of run.rewardOptions!) {
        expect(REWARD_POOL).toContain(id);
        const rarity = getCardDef(id).rarity;
        expect(["common", "uncommon", "rare"]).toContain(rarity);
        if (rarity !== "basic") {
          counts[rarity] = (counts[rarity] ?? 0) + 1;
          total += 1;
        }
      }
    }
    const common = counts.common / total;
    const uncommon = counts.uncommon / total;
    const rare = counts.rare / total;
    // 期望 0.60 / 0.32 / 0.08；使用较宽的统计容差避免随机种子波动
    expect(common).toBeGreaterThan(0.52);
    expect(common).toBeLessThan(0.68);
    expect(uncommon).toBeGreaterThan(0.25);
    expect(uncommon).toBeLessThan(0.39);
    expect(rare).toBeGreaterThan(0.035);
    expect(rare).toBeLessThan(0.13);
    expect(total).toBe(1800);
  });
});
