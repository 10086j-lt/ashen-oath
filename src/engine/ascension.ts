import type { CardRarity } from "./types";

export const MAX_ASCENSION = 20;

/** 进阶 1–20 的效果文案（与设计文档 §13 对应） */
export const ASCENSION_EFFECTS: Record<number, string> = {
  1: "精英出现率提高（节点权重 12% → 18%）",
  2: "普通敌人造成的伤害 +10%",
  3: "精英的生命 +15%",
  4: "Boss 的生命 +10%",
  5: "休息点回复量减半",
  6: "起始金币 -25",
  7: "普通敌人的生命 +10%",
  8: "精英造成的伤害 +10%",
  9: "Boss 造成的伤害 +10%",
  10: "进入每一幕（含第一幕）时，将 1 张随机诅咒置入牌组",
  11: "药水掉落概率减半",
  12: "卡牌奖励中罕见与稀有的出现率降低 20%",
  13: "Boss 在生命首次低于 50% 时获得 2 点力量",
  14: "最大生命 -10%",
  15: "商店价格 +25%",
  16: "精英出现率进一步提高（节点权重 18% → 24%）",
  17: "每场战斗第一回合少抽 1 张牌",
  18: "精英战斗开始时获得 2 点力量",
  19: "Boss 的生命额外 +5%",
  20: "伪王·埃德里克生命首次低于 50% 时立即获得 1 点力量",
};

export function normalizeAscension(level: number): number {
  if (!Number.isFinite(level)) return 0;
  return Math.min(MAX_ASCENSION, Math.max(0, Math.floor(level)));
}

export function getAscensionEffects(level: number): string[] {
  const max = normalizeAscension(level);
  const effects: string[] = [];
  for (let i = 1; i <= max; i++) effects.push(`${i}. ${ASCENSION_EFFECTS[i]}`);
  return effects;
}

/** 精英节点权重：基础 12，进阶 1 → 18，进阶 16 → 24 */
export function getEliteWeight(ascension: number): number {
  const level = normalizeAscension(ascension);
  if (level >= 16) return 24;
  if (level >= 1) return 18;
  return 12;
}

/** 卡牌奖励稀有度：进阶 12 起，罕见与稀有出现率相对降低 20%（转为更常见普通） */
export function rollRewardRarity(roll: number, ascension: number): CardRarity {
  const level = normalizeAscension(ascension);
  if (level >= 12) {
    if (roll < 0.68) return "common";
    if (roll < 0.936) return "uncommon";
    return "rare";
  }
  if (roll < 0.6) return "common";
  if (roll < 0.92) return "uncommon";
  return "rare";
}

/** 药水掉落概率：进阶 11 起减半（不改变后续的 15%/25% 基数判断顺序） */
export function getPotionDropChance(baseChance: number, ascension: number): number {
  return normalizeAscension(ascension) >= 11 ? baseChance * 0.5 : baseChance;
}
