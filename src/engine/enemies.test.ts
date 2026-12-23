import { describe, expect, it } from "vitest";
import { GameEngine, getIntentInfo } from "./engine";

function make(encounterId: string, options: { hp?: number; gold?: number; deck?: string[] } = {}) {
  const engine = new GameEngine({
    seed: 81,
    startingHp: options.hp ?? 200,
    startingGold: options.gold ?? 99,
    encounterIds: [encounterId],
    deckDefIds: options.deck ?? Array(10).fill("defend"),
  });
  engine.startRun();
  return engine;
}

function strikeOnce(engine: GameEngine) {
  const run = engine.snapshot();
  if (run.phase !== "combat") return;
  const strike = run.combat!.hand.find((c) => c.defId === "strike");
  if (strike) engine.playCard(strike.uid, 0);
}

describe("第一幕新增敌人", () => {
  it("食腐狼：第一回合嚎叫，之后只撕咬（一次性招式不会重复）", () => {
    const engine = make("patrol-wolf");
    let run = engine.snapshot();
    expect(getIntentInfo(run, run.combat!.enemies[0]).name).toBe("嚎叫");
    engine.endTurn();
    run = engine.snapshot();
    expect(run.combat!.enemies[0].statuses.strength).toBe(2);
    expect(getIntentInfo(run, run.combat!.enemies[0]).name).toBe("撕咬");
    engine.endTurn();
    run = engine.snapshot();
    expect(getIntentInfo(run, run.combat!.enemies[0]).name).toBe("撕咬");
    expect(getIntentInfo(run, run.combat!.enemies[0]).summary).toBe("撕咬 9");
    expect(run.combat!.enemies[0].statuses.strength).toBe(2);
  });

  it("邪教徒：低语施加虚弱（2 回合），之后使用暗言", () => {
    const engine = make("patrol-cultist");
    let run = engine.snapshot();
    expect(getIntentInfo(run, run.combat!.enemies[0]).kind).toBe("debuff");
    engine.endTurn();
    run = engine.snapshot();
    expect(run.combat!.statuses.weak).toBe(2);
    expect(getIntentInfo(run, run.combat!.enemies[0]).name).toBe("暗言");
  });

  it("强盗：抢掠偷取 5 金币，击败后归还", () => {
    const engine = make("patrol-bandit", { hp: 200, gold: 99, deck: Array(10).fill("strike") });
    let run = engine.snapshot();
    expect(getIntentInfo(run, run.combat!.enemies[0]).name).toBe("抢掠");
    expect(getIntentInfo(run, run.combat!.enemies[0]).summary).toContain("偷取 5 金币");
    engine.endTurn();
    run = engine.snapshot();
    expect(run.gold).toBe(94);
    expect(run.combat!.enemies[0].stolenGold).toBe(5);

    strikeOnce(engine);
    strikeOnce(engine);
    strikeOnce(engine);
    engine.endTurn();
    strikeOnce(engine);
    strikeOnce(engine);
    strikeOnce(engine);
    run = engine.snapshot();
    expect(run.phase).toBe("victory");
    expect(run.combat!.log.some((line) => line.includes("归还被偷走的 5 金币"))).toBe(true);
    expect(run.gold).toBeGreaterThanOrEqual(109);
    expect(run.gold).toBeLessThanOrEqual(119);
  });

  it("沼泽史莱姆：生命首次低于 50% 后分裂召唤 2 只小史莱姆（仅一次）", () => {
    const engine = make("patrol-slime", { hp: 200, deck: Array(10).fill("strike") });
    strikeOnce(engine);
    strikeOnce(engine);
    strikeOnce(engine);
    let run = engine.snapshot();
    expect(run.combat!.enemies[0].hp).toBe(10);
    engine.endTurn();
    run = engine.snapshot();
    expect(getIntentInfo(run, run.combat!.enemies[0]).name).toBe("分裂");
    engine.endTurn();
    run = engine.snapshot();
    expect(run.combat!.enemies).toHaveLength(3);
    expect(run.combat!.enemies.filter((e) => e.defId === "smallSlime")).toHaveLength(2);
    expect(run.combat!.log.some((line) => line.includes("召唤了 2 只小史莱姆"))).toBe(true);
    engine.endTurn();
    run = engine.snapshot();
    expect(run.combat!.enemies).toHaveLength(3);
    expect(run.combat!.enemies.filter((e) => e.defId === "smallSlime")).toHaveLength(2);
    expect(run.combat!.enemies[0].usedOnce).toContain(1);
  });

  it("巨魔监工：召集劣魔，已有劣魔时改为造成 6 点伤害", () => {
    const engine = make("elite-overseer", { hp: 300, deck: Array(10).fill("defend") });
    let run = engine.snapshot();
    expect(getIntentInfo(run, run.combat!.enemies[0]).kind).toBe("summon");
    engine.endTurn(); // 召集劣魔
    run = engine.snapshot();
    expect(run.combat!.enemies).toHaveLength(2);
    expect(run.combat!.enemies[1].defId).toBe("imp");
    for (let i = 0; i < 4; i++) engine.endTurn();
    run = engine.snapshot();
    expect(run.combat!.enemies).toHaveLength(2);
    expect(run.combat!.log.some((line) => line.includes("无法召唤，改为攻击"))).toBe(true);
    expect(run.combat!.log.some((line) => line.includes("偷走"))).toBe(false);
  });

  it("石像鬼按石爪→硬化→石爪→石爪循环", () => {
    const engine = make("patrol-gargoyle");
    let run = engine.snapshot();
    const names: string[] = [getIntentInfo(run, run.combat!.enemies[0]).name];
    for (let i = 0; i < 3; i++) {
      engine.endTurn();
      run = engine.snapshot();
      names.push(getIntentInfo(run, run.combat!.enemies[0]).name);
    }
    expect(names).toEqual(["石爪", "硬化", "石爪", "石爪"]);
  });
});
