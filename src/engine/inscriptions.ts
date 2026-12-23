export interface InscriptionDef {
  id: string;
  name: string;
  icon: string;
  description: string;
}

export const INSCRIPTIONS: Record<string, InscriptionDef> = {
  vigil: {
    id: "vigil",
    name: "守夜人之铭",
    icon: "lantern-flame",
    description: "每场战斗第一回合多抽 1 张牌。",
  },
  oathbreak: {
    id: "oathbreak",
    name: "破誓之铭",
    icon: "rune-sword",
    description: "每场战斗第一张攻击牌费用 -1。",
  },
  bulwark: {
    id: "bulwark",
    name: "坚壁之铭",
    icon: "cross-shield",
    description: "每场战斗开始时获得 5 点格挡。",
  },
  ascetic: {
    id: "ascetic",
    name: "苦修之铭",
    icon: "anvil",
    description: "最大生命 -8；休息点回复量 +40%。",
  },
  ashgreed: {
    id: "ashgreed",
    name: "贪灰之铭",
    icon: "gold-stack",
    description: "战斗胜利额外获得 10 金币；商店价格 +25%。",
  },
  ember: {
    id: "ember",
    name: "余烬之铭",
    icon: "flame-claws",
    description: "每局一次：生命降至 0 时，以 1 点生命存活并抽 1 张牌。",
  },
  hunter: {
    id: "hunter",
    name: "猎手之铭",
    icon: "wolf-head",
    description: "每场战斗开始时获得 1 点职业资源。",
  },
  resolve: {
    id: "resolve",
    name: "决意之铭",
    icon: "knight-banner",
    description: "每场战斗第一张能力牌费用 -1。",
  },
  bloodpact: {
    id: "bloodpact",
    name: "血契之铭",
    icon: "cursed-star",
    description: "最大生命 -15；所有攻击牌伤害 +2。",
  },
  focus: {
    id: "focus",
    name: "收束之铭",
    icon: "concentration-orb",
    description: "手牌上限 -1（变为 9）；每回合多抽 1 张牌。",
  },
  starfire: {
    id: "starfire",
    name: "星火之铭",
    icon: "fire-gem",
    description: "每场战斗开始时获得 1 点能量（首回合）。",
  },
  mist: {
    id: "mist",
    name: "迷雾之铭",
    icon: "ghost",
    description: "每场战斗的前 2 个敌方回合，敌人造成的伤害 -2。",
  },
};

export const INSCRIPTION_IDS: string[] = Object.keys(INSCRIPTIONS);

export function getInscriptionDef(id: string): InscriptionDef {
  const def = INSCRIPTIONS[id];
  if (!def) throw new Error(`Unknown inscription: ${id}`);
  return def;
}
