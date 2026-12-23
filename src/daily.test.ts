import { describe, expect, it } from "vitest";
import { canStartDaily, getDailyInfo, getDailyKey, hashDaily, isDailyUnlocked } from "./daily";
import { defaultMeta } from "./meta";

describe("每日试炼", () => {
  it("日期键使用本地年月日并补零", () => {
    expect(getDailyKey(new Date(2026, 11, 20, 23, 59))).toBe("2026-12-20");
    expect(getDailyKey(new Date(2027, 0, 3, 0, 1))).toBe("2027-01-03");
  });

  it("同一天得到固定种子/职业/开局铭文；不同日期会变化", () => {
    const morning = getDailyInfo(new Date(2026, 11, 20, 8, 0));
    const evening = getDailyInfo(new Date(2026, 11, 20, 22, 0));
    expect(morning).toEqual(evening);
    expect(morning.key).toBe("2026-12-20");
    expect(morning.seed).toBe(hashDaily("ashen-oath:daily:seed:2026-12-20"));
    expect(morning.seed).toBeGreaterThanOrEqual(0);
    expect(morning.seed).toBeLessThanOrEqual(0xffffffff);
    expect(["knight", "witch", "ranger"]).toContain(morning.classId);
    expect(morning.inscriptionId.length).toBeGreaterThan(0);
    const nextDay = getDailyInfo(new Date(2026, 11, 21, 8, 0));
    expect(nextDay.key).toBe("2026-12-21");
    expect(nextDay.seed).not.toBe(morning.seed);
  });

  it("每日解锁：首次通关前不可用，通关后可开始（固定职业需已解锁）", () => {
    const info = getDailyInfo(new Date(2026, 11, 20));
    const locked = defaultMeta();
    expect(isDailyUnlocked(locked)).toBe(false);
    expect(canStartDaily(locked, info)).toBe(false);
    const unlocked = defaultMeta();
    unlocked.wins = 1;
    unlocked.unlockedClasses = { knight: true, witch: true, ranger: true };
    expect(isDailyUnlocked(unlocked)).toBe(true);
    expect(canStartDaily(unlocked, info)).toBe(true);
    unlocked.unlockedClasses[info.classId] = false;
    expect(canStartDaily(unlocked, info)).toBe(false);
  });
});
