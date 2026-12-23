export type PlayerClass = "knight" | "witch" | "ranger";

export interface ClassDef {
  id: PlayerClass;
  name: string;
  title: string;
  hp: number;
  resourceName: string;
  resourceCap: number;
  resourceCapMax: number;
  resourceIcon: string;
  starterRelicId: string;
  deckDefIds: string[];
  icon: string;
  tagline: string;
  description: string;
}

export const CLASS_DEFS: Record<PlayerClass, ClassDef> = {
  knight: {
    id: "knight",
    name: "骑士",
    title: "塞德里克",
    hp: 75,
    resourceName: "誓约",
    resourceCap: 3,
    resourceCapMax: 3,
    resourceIcon: "knight-banner",
    starterRelicId: "tattered-banner",
    deckDefIds: [
      "strike",
      "strike",
      "strike",
      "strike",
      "strike",
      "defend",
      "defend",
      "defend",
      "defend",
      "shield-bash",
    ],
    icon: "black-knight-helm",
    tagline: "防守反击 · 力量爆发",
    description: "未失去生命的回合会积累誓约；盾击与誓约牌在有誓约时更强。",
  },
  witch: {
    id: "witch",
    name: "女巫",
    title: "莫伊拉",
    hp: 65,
    resourceName: "奥能",
    resourceCap: 5,
    resourceCapMax: 7,
    resourceIcon: "concentration-orb",
    starterRelicId: "cracked-orb",
    deckDefIds: [
      "arcane-arrow",
      "arcane-arrow",
      "arcane-arrow",
      "arcane-arrow",
      "frost-shield",
      "frost-shield",
      "frost-shield",
      "frost-shield",
      "channel",
      "channel",
    ],
    icon: "wizard-face",
    tagline: "资源循环 · 火焰与霜冻",
    description: "弃能换取额外效果；奥能上限 5（元素化身可提高到 7）。",
  },
  ranger: {
    id: "ranger",
    name: "游侠",
    title: "罗文",
    hp: 70,
    resourceName: "连击点",
    resourceCap: 3,
    resourceCapMax: 5,
    resourceIcon: "wolf-head",
    starterRelicId: "hunter-sigil",
    deckDefIds: [
      "dagger",
      "dagger",
      "dagger",
      "dagger",
      "dodge",
      "dodge",
      "dodge",
      "dodge",
      "envenom",
      "finisher",
    ],
    icon: "rogue",
    tagline: "中毒 · 连击终结",
    description: "每打出一张攻击牌积累连击计数，满 3 获得 1 点连击点；终结牌消耗连击点。",
  },
};

export const CLASS_LIST: ClassDef[] = [CLASS_DEFS.knight, CLASS_DEFS.witch, CLASS_DEFS.ranger];
