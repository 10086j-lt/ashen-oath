import { describe, expect, it } from "vitest";
import { autoBotIncomingDamage, autoRunTactical } from "./auto-bot";
import { GameEngine } from "./engine";
import { getDailyInfo } from "../daily";

describe("S18 战术自动代理（autoRunTactical）", () => {
  it("确定性：同种子/职业/进阶重复运行结果一致", () => {
    const a = autoRunTactical(3, "knight", 5);
    const b = autoRunTactical(3, "knight", 5);
    expect(a).toEqual(b);
    expect(a.ended).toBe(true);
    expect(a.steps).toBeLessThan(6000);
  });

  it("全新档案对账：骑士 / 种子 9 / 坚壁铭文仍可完整通关（未解锁第三组牌）", () => {
    const r = autoRunTactical(9, "knight", 0, {
      startingInscriptions: ["bulwark"],
      thirdCardGroupUnlocked: false,
    });
    expect(r.ended).toBe(true);
    expect(r.phase).toBe("victory");
    expect(r.won).toBe(true);
  });

  it("每日固定测试日期 2027-01-06 可通关（与旧机器人断言一致）", () => {
    const info = getDailyInfo(new Date(2027, 0, 6, 12, 0, 0));
    expect(info.key).toBe("2027-01-06");
    const r = autoRunTactical(info.seed, info.classId, 0, {
      startingInscriptions: [info.inscriptionId],
      thirdCardGroupUnlocked: true,
      dailyKey: info.key,
    });
    expect(r.ended).toBe(true);
    expect(r.phase).toBe("victory");
  });

  it("三职业冒烟：若干种子均能结束三幕（不崩溃、不超 6000 步）且都有胜场", () => {
    const seeds = [1, 2, 3, 4, 5, 6];
    for (const classId of ["knight", "witch", "ranger"] as const) {
      const results = seeds.map((seed) => autoRunTactical(seed, classId, 0));
      expect(results.every((r) => r.ended)).toBe(true);
      expect(results.every((r) => r.steps < 6000)).toBe(true);
      expect(results.filter((r) => r.won).length).toBeGreaterThan(0);
    }
  }, 90_000);

  it("进阶冒烟：进阶 5 与 10 在骑士 1–8 种子上都有通关种子", () => {
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
    for (const ascension of [5, 10]) {
      const results = seeds.map((seed) => autoRunTactical(seed, "knight", ascension));
      expect(results.every((r) => r.ended)).toBe(true);
      expect(results.filter((r) => r.won).length).toBeGreaterThan(0);
    }
  }, 30_000);

  it("意图伤害预判：与实际进入敌方回合后失去的生命一致（无格挡、无遗物修正的普通战）", () => {
    // 干净的普通战斗：debug-dummy 的 imp 100 血、首回合意图必为攻击 5。
    const engine = new GameEngine({
      seed: 1,
      classId: "knight",
      ascension: 0,
      encounterIds: ["debug-dummy"],
      startingRelics: [],
      startingInscriptions: [],
    });
    engine.startRun();
    const before = engine.snapshot();
    expect(before.phase).toBe("combat");
    const expected = autoBotIncomingDamage(before);
    expect(expected).toBe(5);
    engine.endTurn();
    const after = engine.snapshot();
    expect(before.player.hp - after.player.hp).toBe(expected);
  });

  it("整回合规划（女巫/游侠）：A20 已知种子可复现通关，且确定性、正常结束、不超 6000 步", () => {
    // S21 七列分支地图下重新抽样得到的 A20 可复现通关种子。
    for (const [seed, classId] of [
      [11, "witch"],
      [5, "ranger"],
    ] as const) {
      const a = autoRunTactical(seed, classId, 20);
      const b = autoRunTactical(seed, classId, 20);
      expect(a).toEqual(b);
      expect(a.ended).toBe(true);
      expect(a.steps).toBeLessThan(6000);
      expect(a.won).toBe(true);
    }
  }, 60_000);

  it("整回合规划只作用于女巫/游侠：骑士 A20 在新地图上仍有通关种子（种子 3）", () => {
    for (const seed of [3]) {
      const r = autoRunTactical(seed, "knight", 20);
      expect(r.ended).toBe(true);
      expect(r.steps).toBeLessThan(6000);
      expect(r.won).toBe(true);
    }
  }, 30_000);

  it("S32 诊断开关：骑士可选整回合规划，A19/A20 种子 2 可复现通关且默认路径不变", () => {
    for (const ascension of [19, 20] as const) {
      const a = autoRunTactical(2, "knight", ascension, { plannerAllClasses: true });
      const b = autoRunTactical(2, "knight", ascension, { plannerAllClasses: true });
      expect(a).toEqual(b);
      expect(a.ended).toBe(true);
      expect(a.steps).toBeLessThan(6000);
      expect(a.won).toBe(true);
    }
    // 不传 flag 时默认路径不变：骑士 A20 种子 3 仍按单步代理通关（S21 已知种子）
    const defaultKnight = autoRunTactical(3, "knight", 20);
    expect(defaultKnight.won).toBe(true);
  }, 45_000);
});
