import type { PlayerClass } from "./engine/classes";
import { INSCRIPTION_IDS } from "./engine/inscriptions";
import type { MetaProfile } from "./meta";

const DAILY_CLASSES: PlayerClass[] = ["knight", "witch", "ranger"];

export interface DailyInfo {
  /** 本地日期 YYYY-MM-DD */
  key: string;
  /** 今日所有玩家共用的种子 */
  seed: number;
  /** 今日固定职业 */
  classId: PlayerClass;
  /** 今日固定开局铭文（保证同一起点） */
  inscriptionId: string;
}

/** 仅使用本地年月日生成日期键，避免时区/服务器时间差异 */
export function getDailyKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** FNV-1a 32-bit 哈希；结果稳定且不依赖运行环境 */
export function hashDaily(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** 由日期得到固定的种子、职业与开局铭文 */
export function getDailyInfo(date = new Date()): DailyInfo {
  const key = getDailyKey(date);
  const seed = hashDaily(`ashen-oath:daily:seed:${key}`);
  const classId = DAILY_CLASSES[hashDaily(`ashen-oath:daily:class:${key}`) % DAILY_CLASSES.length];
  const inscriptionId =
    INSCRIPTION_IDS[hashDaily(`ashen-oath:daily:inscription:${key}`) % INSCRIPTION_IDS.length];
  return { key, seed, classId, inscriptionId };
}

/** 每日试炼解锁：首次通关任意结局后（meta.wins > 0） */
export function isDailyUnlocked(meta: Pick<MetaProfile, "wins">): boolean {
  return meta.wins > 0;
}

/** 今日是否可开始（已解锁且固定职业可用） */
export function canStartDaily(meta: MetaProfile, info = getDailyInfo()): boolean {
  return isDailyUnlocked(meta) && meta.unlockedClasses[info.classId];
}

export function getDailyBest(meta: Pick<MetaProfile, "dailyBest">, key = getDailyKey()): MetaProfile["dailyBest"][string] | undefined {
  return meta.dailyBest[key];
}
