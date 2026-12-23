export type PotionKind = "heal" | "combat" | "utility";

export interface PotionDef {
  id: string;
  name: string;
  icon: string;
  kind: PotionKind;
  target: "none" | "enemy";
  description: string;
}

export const POTION_DEFS: Record<string, PotionDef> = {
  heal: {
    id: "heal",
    name: "治疗药水",
    icon: "health-potion",
    kind: "heal",
    target: "none",
    description: "回复 15 点生命。可在战斗外使用。",
  },
  fire: {
    id: "fire",
    name: "火焰药水",
    icon: "fire-gem",
    kind: "combat",
    target: "enemy",
    description: "对 1 名敌人造成 12 点火焰伤害（状态伤害，不受力量/易伤影响）。",
  },
  iron: {
    id: "iron",
    name: "铁皮药水",
    icon: "cross-shield",
    kind: "combat",
    target: "none",
    description: "获得 12 点格挡。",
  },
  dexterity: {
    id: "dexterity",
    name: "敏捷药水",
    icon: "angel-wings",
    kind: "combat",
    target: "none",
    description: "获得 2 点敏捷（本场战斗）。",
  },
  strength: {
    id: "strength",
    name: "力量药水",
    icon: "muscle-up",
    kind: "combat",
    target: "none",
    description: "获得 2 点力量（本场战斗）。",
  },
  energy: {
    id: "energy",
    name: "能量药水",
    icon: "focused-lightning",
    kind: "utility",
    target: "none",
    description: "获得 2 点能量。",
  },
  insight: {
    id: "insight",
    name: "洞察药水",
    icon: "scroll-unfurled",
    kind: "utility",
    target: "none",
    description: "抽 3 张牌。",
  },
  poison: {
    id: "poison",
    name: "毒药水",
    icon: "poison-bottle",
    kind: "combat",
    target: "enemy",
    description: "对 1 名敌人施加 5 层中毒。",
  },
  ember: {
    id: "ember",
    name: "余烬药水",
    icon: "lantern-flame",
    kind: "utility",
    target: "none",
    description: "获得 2 点职业资源（誓约 / 奥能 / 连击点）。",
  },
  cleanse: {
    id: "cleanse",
    name: "净化药水",
    icon: "holy-water",
    kind: "utility",
    target: "none",
    description: "移除自身所有负面状态（易伤/虚弱/中毒/灼烧）。",
  },
};

export const POTION_IDS: string[] = Object.keys(POTION_DEFS);
/** 初始药水栏容量（药水腰带未实装，最多 2 格） */
export const POTION_SLOTS = 2;

export function getPotionDef(id: string): PotionDef {
  const def = POTION_DEFS[id];
  if (!def) throw new Error(`Unknown potion: ${id}`);
  return def;
}
