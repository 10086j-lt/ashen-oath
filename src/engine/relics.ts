export interface RelicCombatStart {
  oath?: number;
  arcane?: number;
  strength?: number;
  dexterity?: number;
  thorns?: number;
  block?: number;
  heal?: number;
  firstTurnDraw?: number;
  /** 战斗开始时获得若干当前职业资源 */
  resource?: number;
}

export interface RelicDef {
  id: string;
  name: string;
  icon: string;
  rarity: "starter" | "common" | "uncommon" | "rare" | "boss";
  description: string;
  combatStart?: RelicCombatStart;
  /** 获得时最大生命变化（不回复当前生命；当前生命超过上限时降至新上限） */
  maxHpOnAcquire?: number;
}

export const RELIC_RARITY_PRICE: Record<string, [number, number]> = {
  common: [140, 160],
  uncommon: [180, 210],
  rare: [240, 280],
};

export const RELIC_DEFS: Record<string, RelicDef> = {
  "tattered-banner": {
    id: "tattered-banner",
    name: "残破战旗",
    icon: "tattered-banner",
    rarity: "starter",
    description: "战斗开始时获得 1 层誓约。",
    combatStart: { oath: 1 },
  },
  "iron-amulet": {
    id: "iron-amulet",
    name: "铁誓护符",
    icon: "muscle-up",
    rarity: "common",
    description: "战斗开始时获得 1 点力量。",
    combatStart: { strength: 1 },
  },
  "ash-pendant": {
    id: "ash-pendant",
    name: "灰烬吊坠",
    icon: "health-potion",
    rarity: "common",
    description: "战斗开始时回复 2 点生命。",
    combatStart: { heal: 2 },
  },
  "thorn-brooch": {
    id: "thorn-brooch",
    name: "荆棘胸针",
    icon: "thorn-helix",
    rarity: "uncommon",
    description: "战斗开始时获得 2 点荆棘。",
    combatStart: { thorns: 2 },
  },
  "stamina-bracer": {
    id: "stamina-bracer",
    name: "耐力护腕",
    icon: "cross-shield",
    rarity: "common",
    description: "战斗开始时获得 3 点格挡。",
    combatStart: { block: 3 },
  },
  "wolf-whistle": {
    id: "wolf-whistle",
    name: "猎狼哨",
    icon: "wolf-head",
    rarity: "uncommon",
    description: "每场战斗第一回合额外抽 1 张牌。",
    combatStart: { firstTurnDraw: 1 },
  },
  "traveler-cloak": {
    id: "traveler-cloak",
    name: "旅者披风",
    icon: "angel-wings",
    rarity: "rare",
    description: "战斗开始时获得 1 点敏捷。",
    combatStart: { dexterity: 1 },
  },
  "cracked-orb": {
    id: "cracked-orb",
    name: "裂纹法球",
    icon: "concentration-orb",
    rarity: "starter",
    description: "战斗开始时获得 1 点奥能。",
    combatStart: { arcane: 1 },
  },
  "hunter-sigil": {
    id: "hunter-sigil",
    name: "猎人徽记",
    icon: "wolf-head",
    rarity: "starter",
    description: "每场战斗第一次施加中毒时，额外施加 1 层中毒。",
  },
  "ember-crown": {
    id: "ember-crown",
    name: "余烬之冠",
    icon: "crown-coin",
    rarity: "boss",
    description: "你的职业资源每有 1 点，攻击牌每次造成伤害 +1。",
  },
  "eternal-wick": {
    id: "eternal-wick",
    name: "永燃灯芯",
    icon: "lantern-flame",
    rarity: "boss",
    description: "每回合额外获得 1 点能量；你的回合结束时失去 2 点生命。",
  },
  "ashbearer-crown": {
    id: "ashbearer-crown",
    name: "拾烬者之冠",
    icon: "jeweled-chalice",
    rarity: "boss",
    description: "每场战斗开始时获得 2 点职业资源；获得时最大生命 +5。",
    combatStart: { resource: 2 },
    maxHpOnAcquire: 5,
  },
  "worn-coin": {
    id: "worn-coin",
    name: "磨损的硬币",
    icon: "gold-stack",
    rarity: "common",
    description: "战斗胜利额外获得 5 金币。",
  },
  "prayer-beads": {
    id: "prayer-beads",
    name: "祈祷念珠",
    icon: "ringing-bell",
    rarity: "common",
    description: "每回合第一次打出技能牌时，获得 2 点格挡。",
  },
  "sharpening-stone": {
    id: "sharpening-stone",
    name: "磨刀石",
    icon: "anvil",
    rarity: "common",
    description: "每回合第一张攻击牌，其第一次伤害 +2 点。",
  },
  "shepherd-bell": {
    id: "shepherd-bell",
    name: "牧羊人铃铛",
    icon: "ringing-bell",
    rarity: "uncommon",
    description: "每回合多抽 1 张牌；获得时最大生命 -5。",
    maxHpOnAcquire: -5,
  },
  "astral-hourglass": {
    id: "astral-hourglass",
    name: "星界沙漏",
    icon: "focused-lightning",
    rarity: "uncommon",
    description: "每场战斗第一回合获得 1 点额外能量。",
  },
  "blood-grail": {
    id: "blood-grail",
    name: "血誓圣杯",
    icon: "jeweled-chalice",
    rarity: "uncommon",
    description: "你回复生命时，额外回复其 50%。",
  },
  "potion-belt": {
    id: "potion-belt",
    name: "药水腰带",
    icon: "round-potion",
    rarity: "uncommon",
    description: "药水栏 +1（最多 3 格）。",
  },
  "bellows": {
    id: "bellows",
    name: "铁匠风箱",
    icon: "anvil-impact",
    rarity: "uncommon",
    description: "在休息点锻造后，回复 5 点生命。",
  },
  "snake-fang": {
    id: "snake-fang",
    name: "蛇之牙",
    icon: "poison",
    rarity: "uncommon",
    description: "每场战斗第一次施加中毒时，额外施加 1 层中毒。",
  },
  "night-lantern": {
    id: "night-lantern",
    name: "守夜人灯笼",
    icon: "lantern-flame",
    rarity: "uncommon",
    description: "每场战斗第一回合获得 1 点额外能量。",
  },
  "cleansing-censer": {
    id: "cleansing-censer",
    name: "净化香炉",
    icon: "holy-water",
    rarity: "uncommon",
    description: "每场战斗第一次受到负面状态（易伤/虚弱/中毒/灼烧）时，将其抵消。",
  },
  "pocket-watch": {
    id: "pocket-watch",
    name: "破旧怀表",
    icon: "tied-scroll",
    rarity: "uncommon",
    description: "每场战斗第一回合多抽 2 张牌。",
  },
  "blood-ledger": {
    id: "blood-ledger",
    name: "血债账簿",
    icon: "scroll-unfurled",
    rarity: "uncommon",
    description: "你的攻击牌每次造成伤害 +1；获得时最大生命 -5。",
    maxHpOnAcquire: -5,
  },
  "awakened-ember": {
    id: "awakened-ember",
    name: "苏醒的余烬",
    icon: "fire-gem",
    rarity: "rare",
    description: "每回合第一次打出攻击牌时，获得 2 点格挡。",
  },
  "greed-chalice": {
    id: "greed-chalice",
    name: "贪婪之杯",
    icon: "jeweled-chalice",
    rarity: "rare",
    description: "每场战斗胜利额外获得 10 金币；获得时最大生命 -8。",
    maxHpOnAcquire: -8,
  },
  "twin-hourglass": {
    id: "twin-hourglass",
    name: "双生沙漏",
    icon: "focused-lightning",
    rarity: "rare",
    description: "每场战斗第一回合获得 1 点额外能量并多抽 2 张牌。",
  },
  "immortal-heart": {
    id: "immortal-heart",
    name: "不朽之心",
    icon: "regeneration",
    rarity: "rare",
    description: "每场战斗第一次生命降至 0 时，回复 10 点生命。",
  },
  "duelist-gauntlet": {
    id: "duelist-gauntlet",
    name: "决斗者护手",
    icon: "mailed-fist",
    rarity: "rare",
    description: "每回合你打出的第一张攻击牌，其第一次伤害 +4 点。",
  },
};

export const TREASURE_RELIC_POOL: string[] = [
  "iron-amulet",
  "ash-pendant",
  "thorn-brooch",
  "stamina-bracer",
  "wolf-whistle",
  "traveler-cloak",
  "worn-coin",
  "prayer-beads",
  "sharpening-stone",
  "shepherd-bell",
  "astral-hourglass",
  "blood-grail",
  "potion-belt",
  "bellows",
  "snake-fang",
  "night-lantern",
  "cleansing-censer",
  "pocket-watch",
  "blood-ledger",
  "awakened-ember",
  "greed-chalice",
  "twin-hourglass",
  "immortal-heart",
  "duelist-gauntlet",
];

export const BOSS_RELIC_POOL: string[] = ["ember-crown", "eternal-wick", "ashbearer-crown"];

export function getRelicDef(id: string): RelicDef {
  const def = RELIC_DEFS[id];
  if (!def) throw new Error(`Unknown relic: ${id}`);
  return def;
}
