import type { EnemyDef } from "./types";

export const ENEMY_DEFS: Record<string, EnemyDef> = {
  imp: {
    id: "imp",
    name: "劣魔",
    icon: "goblin",
    maxHp: 14,
    select: "cycle",
    moves: [
      { name: "爪击", kind: "attack", damage: 5 },
      { name: "爪击", kind: "attack", damage: 5 },
      { name: "蓄力", kind: "buff", strength: 1 },
      { name: "猛击", kind: "attack", damage: 9 },
    ],
  },
  goblin: {
    id: "goblin",
    name: "哥布林斥候",
    icon: "goblin-head",
    maxHp: 16,
    select: "random",
    moves: [
      { name: "投石", kind: "attack", damage: 4, minAct: 1 },
      { name: "背刺", kind: "attack", damage: 7, minAct: 2 },
    ],
  },
  skeleton: {
    id: "skeleton",
    name: "骷髅兵",
    icon: "skeleton-inside",
    maxHp: 20,
    select: "cycle",
    moves: [
      { name: "骨剑", kind: "attack", damage: 6 },
      { name: "举盾", kind: "block", block: 5 },
    ],
  },
  skeletonArcher: {
    id: "skeletonArcher",
    name: "骷髅弓手",
    icon: "archer",
    maxHp: 15,
    select: "cycle",
    moves: [
      { name: "骨箭", kind: "attack", damage: 5, times: 2 },
      { name: "上弦", kind: "block", block: 3 },
    ],
  },
  wolf: {
    id: "wolf",
    name: "食腐狼",
    icon: "wolf-head",
    maxHp: 22,
    select: "cycle",
    moves: [
      { name: "嚎叫", kind: "buff", strength: 2, once: true },
      { name: "撕咬", kind: "attack", damage: 7 },
    ],
  },
  slime: {
    id: "slime",
    name: "沼泽史莱姆",
    icon: "slime",
    maxHp: 28,
    select: "cycle",
    moves: [
      { name: "撞击", kind: "attack", damage: 6 },
      {
        name: "分裂",
        kind: "summon",
        once: true,
        requiresHpBelowPct: 0.5,
        fallbackMove: 0,
        summon: { defId: "smallSlime", count: 2, maxCount: 2, fallbackDamage: 6 },
      },
    ],
  },
  smallSlime: {
    id: "smallSlime",
    name: "小史莱姆",
    icon: "slime",
    maxHp: 8,
    select: "cycle",
    moves: [{ name: "撞击", kind: "attack", damage: 3 }],
  },
  gargoyle: {
    id: "gargoyle",
    name: "石像鬼",
    icon: "gargoyle",
    maxHp: 26,
    select: "cycle",
    moves: [
      { name: "石爪", kind: "attack", damage: 8 },
      { name: "硬化", kind: "block", block: 8 },
      { name: "石爪", kind: "attack", damage: 8 },
      { name: "石爪", kind: "attack", damage: 8 },
    ],
  },
  bandit: {
    id: "bandit",
    name: "强盗",
    icon: "cloak-dagger",
    maxHp: 24,
    select: "cycle",
    moves: [
      { name: "抢掠", kind: "attack", damage: 6, stealGold: 5 },
      { name: "挥砍", kind: "attack", damage: 8 },
      { name: "挥砍", kind: "attack", damage: 8 },
    ],
  },
  cultist: {
    id: "cultist",
    name: "邪教徒",
    icon: "witch-face",
    maxHp: 19,
    select: "cycle",
    moves: [
      { name: "低语", kind: "debuff", playerWeak: 2 },
      { name: "暗言", kind: "attack", damage: 5 },
      { name: "暗言", kind: "attack", damage: 5 },
    ],
  },
  trollOverseer: {
    id: "trollOverseer",
    name: "巨魔监工",
    icon: "troll",
    maxHp: 58,
    select: "cycle",
    moves: [
      {
        name: "召集",
        kind: "summon",
        summon: { defId: "imp", count: 1, maxCount: 1, fallbackDamage: 6 },
      },
      { name: "鞭笞", kind: "attack", damage: 9 },
      { name: "狂暴", kind: "buff", strength: 2 },
      { name: "鞭笞", kind: "attack", damage: 9 },
    ],
  },
  fallenKnight: {
    id: "fallenKnight",
    name: "堕落骑士",
    icon: "black-knight-helm",
    maxHp: 62,
    select: "cycle",
    moves: [
      { name: "挥砍", kind: "attack", damage: 11 },
      { name: "盾撞", kind: "attack", damage: 7, block: 8 },
      { name: "挥砍", kind: "attack", damage: 11 },
      { name: "处决", kind: "attack", damage: 16, requiresHpBelowPct: 0.5, fallbackMove: 1 },
    ],
  },
  gatewarden: {
    id: "gatewarden",
    name: "石像骑士 瑟温",
    icon: "rock-golem",
    maxHp: 90,
    select: "cycle",
    phaseThreshold: 0.5,
    moves: [
      { name: "石拳", kind: "attack", damage: 12 },
      { name: "铸盾", kind: "buff", block: 12, strength: 2 },
      { name: "践踏", kind: "attack", damage: 7, times: 2 },
    ],
    phase2Moves: [
      { name: "石拳", kind: "attack", damage: 14 },
      { name: "铸盾", kind: "buff", block: 12, strength: 2 },
      { name: "践踏", kind: "attack", damage: 8, times: 2 },
    ],
  },

  // ---------------------------------------------------------------------------
  // 第二幕 · 沉没修道院
  // ---------------------------------------------------------------------------
  "abbey-ghost": {
    id: "abbey-ghost",
    name: "修道院幽灵",
    icon: "ghost",
    maxHp: 28,
    select: "cycle",
    moves: [
      { name: "冰冷触碰", kind: "attack", damage: 6, playerWeak: 2 },
      { name: "哀嚎", kind: "attack", damage: 4, times: 2 },
    ],
  },
  flagellant: {
    id: "flagellant",
    name: "苦修者",
    icon: "resting-vampire",
    maxHp: 32,
    select: "cycle",
    moves: [
      { name: "自鞭", kind: "buff", selfDamage: 3, strength: 2 },
      { name: "鞭笞", kind: "attack", damage: 8 },
      { name: "鞭笞", kind: "attack", damage: 8 },
    ],
  },
  "crypt-spider": {
    id: "crypt-spider",
    name: "墓穴蜘蛛",
    icon: "rat",
    maxHp: 24,
    select: "cycle",
    moves: [
      { name: "毒牙", kind: "attack", damage: 5, playerPoison: 2 },
      { name: "结网", kind: "debuff", playerWeak: 2 },
    ],
  },
  "blasphemous-priest": {
    id: "blasphemous-priest",
    name: "亵渎祭司",
    icon: "wizard-face",
    maxHp: 30,
    select: "cycle",
    moves: [
      { name: "暗影箭", kind: "attack", damage: 7 },
      { name: "渎神", kind: "debuff", addCursesToDiscard: [{ defId: "remorse", count: 1 }] },
      { name: "暗影箭", kind: "attack", damage: 7 },
    ],
  },
  "corrupted-choir": {
    id: "corrupted-choir",
    name: "腐化的圣歌队",
    icon: "resting-vampire",
    maxHp: 20,
    select: "cycle",
    moves: [
      { name: "音波", kind: "attack", damage: 3, times: 2 },
      { name: "和声", kind: "buff", allyStrength: 1 },
    ],
  },
  "bone-knight": {
    id: "bone-knight",
    name: "骸骨骑士",
    icon: "black-knight-helm",
    maxHp: 36,
    select: "cycle",
    moves: [
      { name: "骨枪", kind: "attack", damage: 10 },
      { name: "骨盾", kind: "block", block: 10 },
    ],
  },
  drowned: {
    id: "drowned",
    name: "溺亡者",
    icon: "shambling-zombie",
    maxHp: 26,
    select: "cycle",
    moves: [
      { name: "拖拽", kind: "attack", damage: 7, playerWeak: 2 },
      { name: "沉没", kind: "block", block: 6 },
      { name: "拖拽", kind: "attack", damage: 7, playerWeak: 2 },
    ],
  },
  "penitent-nun": {
    id: "penitent-nun",
    name: "忏悔修女",
    icon: "witch-face",
    maxHp: 26,
    select: "cycle",
    moves: [
      { name: "惩戒", kind: "attack", damage: 6 },
      { name: "祷告", kind: "block", block: 6 },
    ],
  },
  inquisitor: {
    id: "inquisitor",
    name: "审判官",
    icon: "swordman",
    maxHp: 81,
    select: "cycle",
    moves: [
      { name: "定罪", kind: "debuff", playerVulnerable: 2 },
      { name: "火刑", kind: "attack", damage: 12 },
      { name: "审判", kind: "attack", damage: 6, times: 2 },
      { name: "火刑", kind: "attack", damage: 12 },
    ],
  },
  wraith: {
    id: "wraith",
    name: "怨灵",
    icon: "vampire-dracula",
    maxHp: 73,
    select: "cycle",
    moves: [
      { name: "哀嚎", kind: "attack", damage: 10 },
      { name: "摄取", kind: "attack", damage: 6, heal: 6 },
      { name: "尖啸", kind: "buff", allyStrength: 1 },
    ],
  },
  morga: {
    id: "morga",
    name: "修道院长 莫尔甘",
    icon: "vampire-dracula",
    maxHp: 100,
    select: "cycle",
    phaseThreshold: 0.5,
    moves: [
      { name: "静默祷言", kind: "debuff", addCursesToDiscard: [{ defId: "burden", count: 2 }] },
      { name: "忏悔之鞭", kind: "attack", damage: 14 },
      { name: "潮汐", kind: "attack", damage: 6, times: 2 },
    ],
    phase2Moves: [
      {
        name: "沉没圣歌",
        kind: "attack",
        damage: 8,
        playerWeak: 2,
        summon: { defId: "abbey-ghost", count: 1, maxCount: 1, fallbackBlock: 6 },
      },
      { name: "忏悔之鞭", kind: "attack", damage: 16 },
      { name: "潮汐", kind: "attack", damage: 7, times: 3 },
    ],
  },

  // ---------------------------------------------------------------------------
  // 第三幕 · 余烬王座
  // ---------------------------------------------------------------------------
  "royal-guard": {
    id: "royal-guard",
    name: "王庭卫兵",
    icon: "swordman",
    maxHp: 36,
    select: "cycle",
    moves: [
      { name: "戟击", kind: "attack", damage: 11 },
      { name: "列阵", kind: "block", block: 10 },
    ],
  },
  "ash-mage": {
    id: "ash-mage",
    name: "灰烬法师",
    icon: "wizard-face",
    maxHp: 32,
    select: "cycle",
    moves: [
      { name: "灰烬箭", kind: "attack", damage: 8 },
      { name: "余烬护盾", kind: "block", block: 8 },
      { name: "灼烧", kind: "debuff", playerBurn: 2 },
    ],
  },
  "weary-griffin": {
    id: "weary-griffin",
    name: "倦怠的狮鹫",
    icon: "angel-wings",
    maxHp: 40,
    select: "cycle",
    moves: [
      { name: "扑击", kind: "attack", damage: 12 },
      { name: "振翅", kind: "attack", damage: 6, strength: 2 },
    ],
  },
  "shadow-assassin": {
    id: "shadow-assassin",
    name: "暗影刺客",
    icon: "rogue",
    maxHp: 30,
    select: "cycle",
    moves: [
      { name: "匕首", kind: "attack", damage: 4, times: 2 },
      { name: "匕首", kind: "attack", damage: 4, times: 2 },
      { name: "致命一击", kind: "attack", damage: 14 },
    ],
  },
  "bound-fire-elemental": {
    id: "bound-fire-elemental",
    name: "被缚的火元素",
    icon: "fire-spell-cast",
    maxHp: 42,
    select: "cycle",
    moves: [
      { name: "火焰喷射", kind: "attack", damage: 7, times: 2 },
      { name: "燃烧护体", kind: "buff", block: 6, thorns: 2 },
    ],
  },
  "oathless-knight": {
    id: "oathless-knight",
    name: "失誓骑士",
    icon: "black-knight-helm",
    maxHp: 36,
    select: "cycle",
    moves: [
      { name: "断誓斩", kind: "attack", damage: 13 },
      { name: "灰烬护盾", kind: "block", block: 8 },
    ],
  },
  "court-scribe": {
    id: "court-scribe",
    name: "王庭书记官",
    icon: "witch-face",
    maxHp: 32,
    select: "cycle",
    moves: [
      { name: "墨刃", kind: "attack", damage: 7 },
      { name: "篡写", kind: "debuff", addCursesToDiscard: [{ defId: "remorse", count: 1 }], strength: 1 },
    ],
  },
  "ash-hound": {
    id: "ash-hound",
    name: "灰烬猎犬",
    icon: "wolf-head",
    maxHp: 34,
    select: "cycle",
    moves: [
      { name: "扑咬", kind: "attack", damage: 9 },
      { name: "灼热吐息", kind: "attack", damage: 5, playerBurn: 1 },
    ],
  },
  oathbreaker: {
    id: "oathbreaker",
    name: "失誓者",
    icon: "black-knight-helm",
    maxHp: 92,
    select: "cycle",
    moves: [
      { name: "断誓", kind: "attack", damage: 14 },
      { name: "灰烬风暴", kind: "attack", damage: 6, times: 3 },
      { name: "夺誓", kind: "debuff", halvePlayerResource: true, strength: 1 },
    ],
  },
  "dragon-warden": {
    id: "dragon-warden",
    name: "龙裔卫士",
    icon: "spiked-dragon-head",
    maxHp: 93,
    select: "cycle",
    moves: [
      { name: "龙爪", kind: "attack", damage: 6, times: 2 },
      { name: "龙息", kind: "attack", damage: 16 },
      { name: "龙鳞", kind: "block", block: 12, thorns: 2 },
    ],
  },
  usurper: {
    id: "usurper",
    name: "伪王 埃德里克",
    icon: "crown-coin",
    maxHp: 120,
    select: "cycle",
    phaseThreshold: 0.5,
    phase2TurnStartBlock: 2,
    moves: [
      { name: "王权之刃", kind: "attack", damage: 16 },
      { name: "篡夺", kind: "debuff", stripPlayerBuffs: true, strength: 2 },
      { name: "余烬护盾", kind: "attack", damage: 8, block: 15 },
    ],
    phase2Moves: [
      { name: "长夜降临", kind: "attack", damage: 8, times: 2, playerWeak: 2, playerVulnerable: 2 },
      { name: "王权之刃", kind: "attack", damage: 18 },
      { name: "篡夺", kind: "debuff", stripPlayerBuffs: true, strength: 2 },
    ],
  },
  oathshade: {
    id: "oathshade",
    name: "初誓之影",
    icon: "cursed-star",
    maxHp: 160,
    select: "cycle",
    phaseThreshold: 0.5,
    phase2TurnStartStrength: { amount: 1, max: 5 },
    moves: [
      { name: "初誓之刃", kind: "attack", damage: 18 },
      {
        name: "灰烬回响",
        kind: "debuff",
        addCursesToDiscard: [
          { defId: "remorse", count: 1 },
          { defId: "burden", count: 1 },
        ],
      },
      { name: "誓火", kind: "attack", damage: 6, times: 3 },
    ],
    phase2Moves: [
      { name: "初誓之刃", kind: "attack", damage: 20 },
      {
        name: "灰烬回响",
        kind: "debuff",
        addCursesToDiscard: [
          { defId: "remorse", count: 1 },
          { defId: "burden", count: 1 },
        ],
      },
      { name: "誓火", kind: "attack", damage: 7, times: 3 },
    ],
  },
};

export function getEnemyDef(defId: string): EnemyDef {
  const def = ENEMY_DEFS[defId];
  if (!def) throw new Error(`Unknown enemy def: ${defId}`);
  return def;
}
