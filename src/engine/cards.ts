import type { CardDef, CardInstance, CardLevel } from "./types";
import { RANGER_CARDS, RANGER_REWARD_IDS } from "./cards-ranger";
import { WITCH_CARDS, WITCH_REWARD_IDS } from "./cards-witch";
import { CURSE_CARDS } from "./cards-curses";

export const CARD_DEFS: Record<string, CardDef> = {
  strike: {
    id: "strike",
    name: "打击",
    classId: "knight",
    type: "attack",
    rarity: "basic",
    icon: "broadsword",
    cost: 1,
    target: "enemy",
    base: { text: "造成 6 点伤害。", effects: [{ op: "damage", amount: 6 }] },
    upgraded: { text: "造成 9 点伤害。", effects: [{ op: "damage", amount: 9 }] },
  },
  defend: {
    id: "defend",
    name: "防御",
    classId: "knight",
    type: "skill",
    rarity: "basic",
    icon: "cross-shield",
    cost: 1,
    target: "none",
    base: { text: "获得 5 点格挡。", effects: [{ op: "block", amount: 5 }] },
    upgraded: { text: "获得 8 点格挡。", effects: [{ op: "block", amount: 8 }] },
  },
  "shield-bash": {
    id: "shield-bash",
    name: "盾击",
    classId: "knight",
    type: "attack",
    rarity: "basic",
    icon: "shield-bash",
    cost: 1,
    target: "enemy",
    base: {
      text: "造成 5 点伤害，获得 3 点格挡；若你有誓约，额外获得 3 点格挡。",
      effects: [
        { op: "damage", amount: 5 },
        { op: "block", amount: 3 },
        { op: "blockIfOath", amount: 3 },
      ],
    },
    upgraded: {
      text: "造成 7 点伤害，获得 5 点格挡；若你有誓约，额外获得 3 点格挡。",
      effects: [
        { op: "damage", amount: 7 },
        { op: "block", amount: 5 },
        { op: "blockIfOath", amount: 3 },
      ],
    },
  },
  cleave: {
    id: "cleave",
    name: "顺劈",
    classId: "knight",
    type: "attack",
    rarity: "common",
    icon: "crossed-swords",
    cost: 1,
    target: "allEnemies",
    base: {
      text: "对所有敌人造成 5 点伤害。",
      effects: [{ op: "damage", amount: 5, target: "allEnemies" }],
    },
    upgraded: {
      text: "对所有敌人造成 8 点伤害。",
      effects: [{ op: "damage", amount: 8, target: "allEnemies" }],
    },
  },
  "iron-wall": {
    id: "iron-wall",
    name: "铁壁",
    classId: "knight",
    type: "skill",
    rarity: "common",
    icon: "healing-shield",
    cost: 1,
    target: "none",
    base: { text: "获得 8 点格挡。", effects: [{ op: "block", amount: 8 }] },
    upgraded: { text: "获得 11 点格挡。", effects: [{ op: "block", amount: 11 }] },
  },
  "battle-cry": {
    id: "battle-cry",
    name: "战吼",
    classId: "knight",
    type: "skill",
    rarity: "common",
    icon: "tattered-banner",
    cost: 0,
    target: "none",
    base: { text: "抽 1 张牌。", effects: [{ op: "draw", amount: 1 }] },
    upgraded: { text: "抽 2 张牌。", effects: [{ op: "draw", amount: 2 }] },
  },
  "armor-break": {
    id: "armor-break",
    name: "破甲斩",
    classId: "knight",
    type: "attack",
    rarity: "common",
    icon: "rune-sword",
    cost: 2,
    target: "enemy",
    base: {
      text: "造成 10 点伤害，施加易伤（2 回合）。",
      effects: [
        { op: "damage", amount: 10 },
        { op: "applyDebuff", debuff: "vulnerable", turns: 2, target: "target" },
      ],
    },
    upgraded: {
      text: "造成 14 点伤害，施加易伤（3 回合）。",
      effects: [
        { op: "damage", amount: 14 },
        { op: "applyDebuff", debuff: "vulnerable", turns: 3, target: "target" },
      ],
    },
  },
  "double-slash": {
    id: "double-slash",
    name: "连续斩",
    classId: "knight",
    type: "attack",
    rarity: "common",
    icon: "broad-dagger",
    cost: 1,
    target: "enemy",
    base: {
      text: "造成 4 点伤害 2 次。",
      effects: [{ op: "damage", amount: 4, times: 2 }],
    },
    upgraded: {
      text: "造成 4 点伤害 3 次。",
      effects: [{ op: "damage", amount: 4, times: 3 }],
    },
  },
  "shield-wall": {
    id: "shield-wall",
    name: "盾墙",
    classId: "knight",
    type: "skill",
    rarity: "common",
    icon: "knight-banner",
    cost: 2,
    target: "none",
    base: { text: "获得 12 点格挡。", effects: [{ op: "block", amount: 12 }] },
    upgraded: { text: "获得 16 点格挡。", effects: [{ op: "block", amount: 16 }] },
  },
  "quick-defense": {
    id: "quick-defense",
    name: "迅捷防御",
    classId: "knight",
    type: "skill",
    rarity: "common",
    icon: "angel-wings",
    cost: 0,
    target: "none",
    exhaust: true,
    base: {
      text: "获得 3 点格挡，抽 1 张牌。消耗。",
      effects: [
        { op: "block", amount: 3 },
        { op: "draw", amount: 1 },
      ],
    },
    upgraded: {
      text: "获得 5 点格挡，抽 1 张牌。消耗。",
      effects: [
        { op: "block", amount: 5 },
        { op: "draw", amount: 1 },
      ],
    },
  },
  "heavy-blow": {
    id: "heavy-blow",
    name: "重击",
    classId: "knight",
    type: "attack",
    rarity: "common",
    icon: "bone-mace",
    cost: 2,
    target: "enemy",
    base: { text: "造成 14 点伤害。", effects: [{ op: "damage", amount: 14 }] },
    upgraded: { text: "造成 19 点伤害。", effects: [{ op: "damage", amount: 19 }] },
  },
  "war-cry": {
    id: "war-cry",
    name: "怒吼",
    classId: "knight",
    type: "skill",
    rarity: "common",
    icon: "ringing-bell",
    cost: 1,
    target: "allEnemies",
    base: {
      text: "对所有敌人施加虚弱（2 回合）。",
      effects: [{ op: "applyDebuff", debuff: "weak", turns: 2, target: "allEnemies" }],
    },
    upgraded: {
      text: "对所有敌人施加虚弱（3 回合）。",
      effects: [{ op: "applyDebuff", debuff: "weak", turns: 3, target: "allEnemies" }],
    },
  },
  brace: {
    id: "brace",
    name: "蓄势",
    classId: "knight",
    type: "skill",
    rarity: "common",
    icon: "muscle-up",
    cost: 0,
    target: "none",
    base: {
      text: "获得 2 点力量，直到回合结束。",
      effects: [{ op: "buff", buff: "tempStrength", amount: 2 }],
    },
    upgraded: {
      text: "获得 3 点力量，直到回合结束。",
      effects: [{ op: "buff", buff: "tempStrength", amount: 3 }],
    },
  },
  "thorn-armor": {
    id: "thorn-armor",
    name: "荆棘之甲",
    classId: "knight",
    type: "power",
    rarity: "common",
    icon: "thorn-helix",
    cost: 1,
    target: "none",
    base: {
      text: "获得 3 点荆棘。",
      effects: [{ op: "buff", buff: "thorns", amount: 3 }],
    },
    upgraded: {
      text: "获得 5 点荆棘。",
      effects: [{ op: "buff", buff: "thorns", amount: 5 }],
    },
  },
  "battle-will": {
    id: "battle-will",
    name: "战意",
    classId: "knight",
    type: "power",
    rarity: "common",
    icon: "rune-stone",
    cost: 1,
    target: "none",
    base: {
      text: "每当你打出一张攻击牌，获得 1 点格挡。",
      effects: [{ op: "power", power: "warSpirit", amount: 1 }],
    },
    upgraded: {
      text: "每当你打出一张攻击牌，获得 2 点格挡。",
      effects: [{ op: "power", power: "warSpirit", amount: 2 }],
    },
  },
  "blood-rage": {
    id: "blood-rage",
    name: "血怒",
    classId: "knight",
    type: "skill",
    rarity: "uncommon",
    icon: "flame-claws",
    cost: 0,
    target: "none",
    base: {
      text: "失去 3 点生命，获得 2 点力量。",
      effects: [
        { op: "loseHp", amount: 3 },
        { op: "buff", buff: "strength", amount: 2 },
      ],
    },
    upgraded: {
      text: "失去 3 点生命，获得 3 点力量。",
      effects: [
        { op: "loseHp", amount: 3 },
        { op: "buff", buff: "strength", amount: 3 },
      ],
    },
  },
  "iron-charge": {
    id: "iron-charge",
    name: "铁甲冲锋",
    classId: "knight",
    type: "attack",
    rarity: "uncommon",
    icon: "swordman",
    cost: 2,
    target: "enemy",
    base: {
      text: "造成 8 点伤害，获得 5 点格挡。",
      effects: [
        { op: "damage", amount: 8 },
        { op: "block", amount: 5 },
      ],
    },
    upgraded: {
      text: "造成 12 点伤害，获得 8 点格挡。",
      effects: [
        { op: "damage", amount: 12 },
        { op: "block", amount: 8 },
      ],
    },
  },
  toughness: {
    id: "toughness",
    name: "坚韧",
    classId: "knight",
    type: "power",
    rarity: "uncommon",
    icon: "regeneration",
    cost: 1,
    target: "none",
    base: {
      text: "回合开始时获得 2 点格挡。",
      effects: [{ op: "power", power: "toughness", amount: 2 }],
    },
    upgraded: {
      text: "回合开始时获得 3 点格挡。",
      effects: [{ op: "power", power: "toughness", amount: 3 }],
    },
  },
  vengeance: {
    id: "vengeance",
    name: "复仇",
    classId: "knight",
    type: "attack",
    rarity: "uncommon",
    icon: "cursed-star",
    cost: 1,
    target: "enemy",
    retain: true,
    base: {
      text: "保留。造成等同于你上一敌方回合失去生命值的伤害（最多 20）。",
      effects: [{ op: "damageLastLoss", cap: 20 }],
    },
    upgraded: {
      text: "保留。造成等同于你上一敌方回合失去生命值的伤害（最多 30）。",
      effects: [{ op: "damageLastLoss", cap: 30 }],
    },
  },
  execute: {
    id: "execute",
    name: "处决",
    classId: "knight",
    type: "attack",
    rarity: "uncommon",
    icon: "anvil-impact",
    cost: 3,
    target: "enemy",
    base: {
      text: "造成 20 点伤害；若目标生命低于 30%，伤害翻倍。",
      effects: [{ op: "execute", amount: 20, threshold: 0.3 }],
    },
    upgraded: {
      text: "造成 26 点伤害；若目标生命低于 30%，伤害翻倍。",
      effects: [{ op: "execute", amount: 26, threshold: 0.3 }],
    },
  },
  "holy-light": {
    id: "holy-light",
    name: "圣光",
    classId: "knight",
    type: "skill",
    rarity: "uncommon",
    icon: "holy-grail",
    cost: 1,
    target: "none",
    exhaust: true,
    base: {
      text: "回复 5 点生命。消耗。",
      effects: [{ op: "heal", amount: 5 }],
    },
    upgraded: {
      text: "回复 8 点生命。消耗。",
      effects: [{ op: "heal", amount: 8 }],
    },
  },
  indomitable: {
    id: "indomitable",
    name: "不屈",
    classId: "knight",
    type: "power",
    rarity: "uncommon",
    icon: "knight-banner",
    cost: 1,
    target: "none",
    base: {
      text: "本场战斗第一次生命降至 0 时，回复 10 点生命。",
      effects: [{ op: "power", power: "indomitable", amount: 10 }],
    },
    upgraded: {
      text: "本场战斗第一次生命降至 0 时，回复 15 点生命。",
      effects: [{ op: "power", power: "indomitable", amount: 15 }],
    },
  },
  "oath-slash": {
    id: "oath-slash",
    name: "誓约斩",
    classId: "knight",
    type: "attack",
    rarity: "uncommon",
    icon: "rune-sword",
    cost: 1,
    target: "enemy",
    base: {
      text: "造成 7 点伤害；若你有誓约，消耗 1 层誓约，额外造成 6 点伤害。",
      effects: [{ op: "oathSlash", amount: 7, bonus: 6 }],
    },
    upgraded: {
      text: "造成 10 点伤害；若你有誓约，消耗 1 层誓约，额外造成 8 点伤害。",
      effects: [{ op: "oathSlash", amount: 10, bonus: 8 }],
    },
  },
  unstoppable: {
    id: "unstoppable",
    name: "势不可挡",
    classId: "knight",
    type: "power",
    rarity: "rare",
    icon: "mailed-fist",
    cost: 2,
    target: "none",
    base: {
      text: "获得 3 点力量；每回合开始时失去 1 点力量（力量最低降至 0）。",
      effects: [
        { op: "buff", buff: "strength", amount: 3 },
        { op: "power", power: "strengthDecay", amount: 1 },
      ],
    },
    upgraded: {
      text: "获得 4 点力量；每回合开始时失去 1 点力量（力量最低降至 0）。",
      effects: [
        { op: "buff", buff: "strength", amount: 4 },
        { op: "power", power: "strengthDecay", amount: 1 },
      ],
    },
  },
  "oath-shield": {
    id: "oath-shield",
    name: "誓约之盾",
    classId: "knight",
    type: "power",
    rarity: "rare",
    icon: "cross-shield",
    cost: 2,
    upgradedCost: 1,
    target: "none",
    base: {
      text: "每层誓约使你的格挡获取 +1。",
      effects: [{ op: "power", power: "oathShield", amount: 1 }],
    },
    upgraded: {
      text: "每层誓约使你的格挡获取 +1。",
      effects: [{ op: "power", power: "oathShield", amount: 1 }],
    },
  },
  "oath-breaker": {
    id: "oath-breaker",
    name: "弃誓一搏",
    classId: "knight",
    type: "skill",
    rarity: "rare",
    icon: "tattered-banner",
    cost: 2,
    upgradedCost: 1,
    target: "none",
    base: {
      text: "弃掉所有手牌，每弃 1 张获得 1 点能量并抽 1 张牌。",
      effects: [{ op: "discardHandDrawEnergy" }],
    },
    upgraded: {
      text: "弃掉所有手牌，每弃 1 张获得 1 点能量并抽 1 张牌。",
      effects: [{ op: "discardHandDrawEnergy" }],
    },
  },
  "ashen-judgment": {
    id: "ashen-judgment",
    name: "灰烬审判",
    classId: "knight",
    type: "attack",
    rarity: "rare",
    icon: "fire-spell-cast",
    cost: 3,
    target: "allEnemies",
    base: {
      text: "对所有敌人造成 12 点伤害，每有 1 层誓约额外 +4。",
      effects: [{ op: "oathScaledDamageAll", amount: 12, perOath: 4 }],
    },
    upgraded: {
      text: "对所有敌人造成 12 点伤害，每有 1 层誓约额外 +6。",
      effects: [{ op: "oathScaledDamageAll", amount: 12, perOath: 6 }],
    },
  },
  // 中立牌：不绑定职业，由事件/商店/宝箱获得
  "holy-water": {
    id: "holy-water",
    name: "圣水",
    classId: "neutral",
    type: "skill",
    rarity: "common",
    icon: "holy-water",
    cost: 0,
    target: "none",
    exhaust: true,
    base: {
      text: "回复 3 点生命。消耗。",
      effects: [{ op: "heal", amount: 3 }],
    },
    upgraded: {
      text: "回复 5 点生命。消耗。",
      effects: [{ op: "heal", amount: 5 }],
    },
  },
  torch: {
    id: "torch",
    name: "火把",
    classId: "neutral",
    type: "skill",
    rarity: "common",
    icon: "fire-spell-cast",
    cost: 0,
    target: "allEnemies",
    exhaust: true,
    base: {
      text: "对所有敌人造成 3 点伤害。消耗。",
      effects: [{ op: "damage", amount: 3, target: "allEnemies" }],
    },
    upgraded: {
      text: "对所有敌人造成 5 点伤害。消耗。",
      effects: [{ op: "damage", amount: 5, target: "allEnemies" }],
    },
  },
  "throwing-dagger": {
    id: "throwing-dagger",
    name: "投掷匕首",
    classId: "neutral",
    type: "attack",
    rarity: "common",
    icon: "broad-dagger",
    cost: 0,
    target: "enemy",
    base: {
      text: "造成 4 点伤害。",
      effects: [{ op: "damage", amount: 4 }],
    },
    upgraded: {
      text: "造成 6 点伤害。",
      effects: [{ op: "damage", amount: 6 }],
    },
  },
  "iron-shard": {
    id: "iron-shard",
    name: "铁片",
    classId: "neutral",
    type: "skill",
    rarity: "common",
    icon: "cross-shield",
    cost: 0,
    target: "none",
    base: {
      text: "获得 4 点格挡。",
      effects: [{ op: "block", amount: 4 }],
    },
    upgraded: {
      text: "获得 6 点格挡。",
      effects: [{ op: "block", amount: 6 }],
    },
  },
  ...WITCH_CARDS,
  ...RANGER_CARDS,
  ...CURSE_CARDS,
};

export const REWARD_POOL: string[] = [
  "cleave",
  "iron-wall",
  "battle-cry",
  "armor-break",
  "double-slash",
  "shield-wall",
  "quick-defense",
  "heavy-blow",
  "war-cry",
  "brace",
  "thorn-armor",
  "battle-will",
  "blood-rage",
  "iron-charge",
  "toughness",
  "vengeance",
  "execute",
  "holy-light",
  "indomitable",
  "oath-slash",
  "unstoppable",
  "oath-shield",
  "oath-breaker",
  "ashen-judgment",
  ...WITCH_REWARD_IDS,
  ...RANGER_REWARD_IDS,
];

/** 中立牌（4 张，不再进入职业奖励池；事件/商店/宝箱获得） */
export const NEUTRAL_CARD_IDS = ["holy-water", "torch", "throwing-dagger", "iron-shard"];

/** 第 3 组牌：完成 5 局后解锁（4 普通 + 4 罕见 / 职业） */
export const THIRD_GROUP_CARD_IDS: Record<"knight" | "witch" | "ranger", string[]> = {
  knight: ["double-slash", "war-cry", "thorn-armor", "battle-will", "blood-rage", "vengeance", "execute", "oath-slash"],
  witch: ["arcane-pulse", "starfire", "frost-nova", "fireball", "pyroblast", "frostfire", "chaos-spark", "frostbite"],
  ranger: ["cut-throat", "arrow-rain", "smoke-screen", "whetstone", "hunter-instinct", "shadowstrike", "poison-mist", "poison-vial"],
};

const THIRD_GROUP_SET = new Set(Object.values(THIRD_GROUP_CARD_IDS).flat());

/** 奖励/商店可用牌池（按第三组牌是否解锁过滤） */
export function getRewardPool(thirdGroupUnlocked: boolean): string[] {
  if (thirdGroupUnlocked) return REWARD_POOL;
  return REWARD_POOL.filter((id) => !THIRD_GROUP_SET.has(id));
}

export function getCardDef(defId: string): CardDef {
  const def = CARD_DEFS[defId];
  if (!def) throw new Error(`Unknown card def: ${defId}`);
  return def;
}

export function getCardLevel(defId: string, upgraded: boolean): CardLevel {
  const def = getCardDef(defId);
  return upgraded ? def.upgraded : def.base;
}

export function getCardCost(instance: CardInstance): number {
  const def = getCardDef(instance.defId);
  return instance.upgraded && def.upgradedCost !== undefined ? def.upgradedCost : def.cost;
}

export function cardDisplayName(instance: CardInstance): string {
  return `${getCardDef(instance.defId).name}${instance.upgraded ? "+" : ""}`;
}
