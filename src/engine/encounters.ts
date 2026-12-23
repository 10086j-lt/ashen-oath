export interface EncounterEnemySpec {
  defId: string;
  hp?: number;
}

export interface EncounterDef {
  id: string;
  name: string;
  subtitle: string;
  enemies: EncounterEnemySpec[];
}

export const ENCOUNTERS: Record<string, EncounterDef> = {
  // 测试/调试遭遇：不进入地图或奖励池
  "debug-dummy": {
    id: "debug-dummy",
    name: "训练木桩",
    subtitle: "测试/调试用遭遇。",
    enemies: [{ defId: "imp", hp: 100 }],
  },
  // 直通模式（早期测试 / 开发调试）
  "trial-1": {
    id: "trial-1",
    name: "第一道试炼 · 塔门之前",
    subtitle: "一只劣魔挡在阶前。它还没学会害怕。",
    enemies: [{ defId: "imp", hp: 14 }],
  },
  "trial-2": {
    id: "trial-2",
    name: "第二道试炼 · 荒誓走廊",
    subtitle: "哥布林斥候带着一只劣魔，从断柱后扑了出来。",
    enemies: [
      { defId: "goblin", hp: 16 },
      { defId: "imp", hp: 12 },
    ],
  },
  "trial-3": {
    id: "trial-3",
    name: "第三道试炼 · 沉睡的守卫",
    subtitle: "骷髅兵与弓手仍在履行三百年前的命令。",
    enemies: [
      { defId: "skeleton", hp: 20 },
      { defId: "skeletonArcher", hp: 14 },
    ],
  },

  // 第一幕地图 · 普通遭遇
  "patrol-imp": {
    id: "patrol-imp",
    name: "塔门之前",
    subtitle: "一只劣魔在灰雪里翻找着什么。",
    enemies: [{ defId: "imp", hp: 14 }],
  },
  "patrol-goblin": {
    id: "patrol-goblin",
    name: "荒誓走廊",
    subtitle: "哥布林斥候举着生锈的投石索。",
    enemies: [{ defId: "goblin", hp: 16 }],
  },
  "patrol-skeleton": {
    id: "patrol-skeleton",
    name: "沉睡的哨兵",
    subtitle: "它还在等一道不会到来的换岗命令。",
    enemies: [{ defId: "skeleton", hp: 20 }],
  },
  "patrol-archer": {
    id: "patrol-archer",
    name: "高处冷箭",
    subtitle: "箭孔里传出一声干涩的弦响。",
    enemies: [{ defId: "skeletonArcher", hp: 14 }],
  },
  "patrol-goblin-imp": {
    id: "patrol-goblin-imp",
    name: "断柱后的低语",
    subtitle: "哥布林斥候与一只劣魔一同扑出。",
    enemies: [
      { defId: "goblin", hp: 16 },
      { defId: "imp", hp: 12 },
    ],
  },
  "patrol-skeleton-archer": {
    id: "patrol-skeleton-archer",
    name: "未熄的哨位",
    subtitle: "骷髅兵护着身后的弓手。",
    enemies: [
      { defId: "skeleton", hp: 20 },
      { defId: "skeletonArcher", hp: 14 },
    ],
  },
  "patrol-imp-imp": {
    id: "patrol-imp-imp",
    name: "双生劣魔",
    subtitle: "两只劣魔争抢着同一块残甲。",
    enemies: [
      { defId: "imp", hp: 14 },
      { defId: "imp", hp: 12 },
    ],
  },
  "patrol-skeleton-goblin": {
    id: "patrol-skeleton-goblin",
    name: "破誓者小队",
    subtitle: "逃兵与亡灵并肩守在残破的垛口后。",
    enemies: [
      { defId: "skeleton", hp: 20 },
      { defId: "goblin", hp: 14 },
    ],
  },
  "patrol-wolf": {
    id: "patrol-wolf",
    name: "荒原上的低嚎",
    subtitle: "食腐狼从灰雪里抬起头，嘴角还挂着未干的血。",
    enemies: [{ defId: "wolf", hp: 22 }],
  },
  "patrol-slime": {
    id: "patrol-slime",
    name: "泥沼中的呼吸",
    subtitle: "沼泽史莱姆缓缓鼓起，像一团会呼吸的泥。",
    enemies: [{ defId: "slime", hp: 28 }],
  },
  "patrol-gargoyle": {
    id: "patrol-gargoyle",
    name: "石像之眼",
    subtitle: "石像鬼的眼缝里亮起一点暗红。",
    enemies: [{ defId: "gargoyle", hp: 26 }],
  },
  "patrol-bandit": {
    id: "patrol-bandit",
    name: "路边的刀光",
    subtitle: "“把金币留下，命可以带走。”",
    enemies: [{ defId: "bandit", hp: 24 }],
  },
  "patrol-cultist": {
    id: "patrol-cultist",
    name: "灰烬低语",
    subtitle: "邪教徒在断墙下低声念着什么。",
    enemies: [{ defId: "cultist", hp: 19 }],
  },
  "patrol-wolf-goblin": {
    id: "patrol-wolf-goblin",
    name: "荒原上的合围",
    subtitle: "食腐狼与哥布林斥候配合着逼近。",
    enemies: [
      { defId: "wolf", hp: 22 },
      { defId: "goblin", hp: 14 },
    ],
  },
  "patrol-cultist-skeleton": {
    id: "patrol-cultist-skeleton",
    name: "低语与骨剑",
    subtitle: "邪教徒躲在骷髅兵身后继续念诵。",
    enemies: [
      { defId: "cultist", hp: 19 },
      { defId: "skeleton", hp: 20 },
    ],
  },
  "patrol-bandit-archer": {
    id: "patrol-bandit-archer",
    name: "冷箭与刀光",
    subtitle: "强盗与骷髅弓手堵住了去路。",
    enemies: [
      { defId: "bandit", hp: 24 },
      { defId: "skeletonArcher", hp: 14 },
    ],
  },

  // 第一幕地图 · 精英与 Boss
  "elite-knight": {
    id: "elite-knight",
    name: "堕落骑士",
    subtitle: "他的誓约早已烧尽，只剩下挥剑的本能。",
    enemies: [{ defId: "fallenKnight", hp: 62 }],
  },
  "elite-overseer": {
    id: "elite-overseer",
    name: "巨魔监工",
    subtitle: "“起来干活，劣魔！先把那个拿剑的撕了！”",
    enemies: [{ defId: "trollOverseer", hp: 58 }],
  },
  "boss-selwyn": {
    id: "boss-selwyn",
    name: "塔门守卫 · 石像骑士",
    subtitle: "“站住。回答我：谁下的令？”",
    enemies: [{ defId: "gatewarden", hp: 90 }],
  },

  // ---------------------------------------------------------------------------
  // 第二幕地图 · 沉没修道院
  // ---------------------------------------------------------------------------
  "monastery-ghost": {
    id: "monastery-ghost",
    name: "湿冷的回廊",
    subtitle: "水汽顺着石柱往下淌，一团不完整的影子在尽头轻声念着祷词。",
    enemies: [{ defId: "abbey-ghost" }],
  },
  "monastery-spider": {
    id: "monastery-spider",
    name: "织网者",
    subtitle: "告解室的门框上垂着发黑的蛛丝，网中央有什么东西正慢慢收紧。",
    enemies: [{ defId: "crypt-spider" }],
  },
  "monastery-priest": {
    id: "monastery-priest",
    name: "破戒的祭司",
    subtitle: "他把祷词念成了渎神的话，却仍然不肯放下手中的烛火。",
    enemies: [{ defId: "blasphemous-priest" }],
  },
  "monastery-nun": {
    id: "monastery-nun",
    name: "迟祷的修女",
    subtitle: "她跪在积水的长椅之间，直到你踩碎一块地砖才抬起头。",
    enemies: [{ defId: "penitent-nun" }],
  },
  "monastery-ghost-spider": {
    id: "monastery-ghost-spider",
    name: "冷触与蛛网",
    subtitle: "幽灵贴着墙壁飘来，脚下的蛛网却先一步缠住了你的脚踝。",
    enemies: [{ defId: "abbey-ghost" }, { defId: "crypt-spider" }],
  },
  "monastery-drowned": {
    id: "monastery-drowned",
    name: "潮水里的手",
    subtitle: "积水里伸出一只苍白的手，拽住了你的衣角。",
    enemies: [{ defId: "drowned" }],
  },
  "monastery-flagellant": {
    id: "monastery-flagellant",
    name: "苦修者的鞭",
    subtitle: "鞭梢破开潮湿的空气，也破开他自己的脊背。",
    enemies: [{ defId: "flagellant" }],
  },
  "monastery-bone-knight": {
    id: "monastery-bone-knight",
    name: "骸骨守卫",
    subtitle: "白骨骑士从水底站起，骨枪上还挂着早已腐烂的誓约布条。",
    enemies: [{ defId: "bone-knight" }],
  },
  "monastery-choir": {
    id: "monastery-choir",
    name: "走调的圣歌",
    subtitle: "三张湿漉漉的嘴无休止地张合，歌声让骨头缝里都发出低鸣。",
    enemies: [
      { defId: "corrupted-choir" },
      { defId: "corrupted-choir" },
      { defId: "corrupted-choir" },
    ],
  },
  "monastery-priest-drowned": {
    id: "monastery-priest-drowned",
    name: "沉没的告解",
    subtitle: "祭司仍在听人告解，听者却是从水里爬出来的东西。",
    enemies: [{ defId: "blasphemous-priest" }, { defId: "drowned" }],
  },
  "monastery-bone-nun": {
    id: "monastery-bone-nun",
    name: "骸骨与祷告",
    subtitle: "修女一边祷告，一边替身后的骸骨骑士擦亮盾牌。",
    enemies: [{ defId: "bone-knight" }, { defId: "penitent-nun" }],
  },
  "monastery-spider-flagellant": {
    id: "monastery-spider-flagellant",
    name: "苦修与毒牙",
    subtitle: "蛛网在梁上轻颤，苦修者却只顾着抽打自己。",
    enemies: [{ defId: "crypt-spider" }, { defId: "flagellant" }],
  },
  "monastery-ghost-choir": {
    id: "monastery-ghost-choir",
    name: "幽灵合唱",
    subtitle: "幽灵的哀嚎与圣歌队的和声缠在一起，像无数根湿冷的线。",
    enemies: [
      { defId: "abbey-ghost" },
      { defId: "corrupted-choir" },
      { defId: "corrupted-choir" },
    ],
  },
  "monastery-choir-pair": {
    id: "monastery-choir-pair",
    name: "双声圣歌",
    subtitle: "两个声音互相应和，一个高，一个更高。",
    enemies: [
      { defId: "corrupted-choir" },
      { defId: "corrupted-choir" },
    ],
  },
  "monastery-flagellant-nun": {
    id: "monastery-flagellant-nun",
    name: "鞭笞与祷告",
    subtitle: "修女低声祷告，苦修者的鞭子便落得更重了。",
    enemies: [{ defId: "flagellant" }, { defId: "penitent-nun" }],
  },
  "monastery-inquisitor": {
    id: "monastery-inquisitor",
    name: "血的审判",
    subtitle: "“以熄灭的圣火之名。”审判官把火把举过了头。",
    enemies: [{ defId: "inquisitor", hp: 81 }],
  },
  "monastery-wraith": {
    id: "monastery-wraith",
    name: "未散的怨念",
    subtitle: "它曾是一位修士，如今只剩下饥饿和尖啸。",
    enemies: [{ defId: "wraith", hp: 73 }],
  },
  "boss-morga": {
    id: "boss-morga",
    name: "修道院长 · 莫尔甘",
    subtitle: "“你们都以为潮水是惩罚。不，潮水是收留。”",
    enemies: [{ defId: "morga", hp: 100 }],
  },

  // ---------------------------------------------------------------------------
  // 第三幕地图 · 余烬王座
  // ---------------------------------------------------------------------------
  "throne-guard": {
    id: "throne-guard",
    name: "失誓的殿堂",
    subtitle: "王庭卫兵仍然守着早已空了一年的王座，戟尖滴着灰。",
    enemies: [{ defId: "royal-guard" }],
  },
  "throne-mage": {
    id: "throne-mage",
    name: "灰烬中的施法者",
    subtitle: "灰烬法师在烧尽的王旗前画出一个不完整的环。",
    enemies: [{ defId: "ash-mage" }],
  },
  "throne-assassin": {
    id: "throne-assassin",
    name: "梁上的倒影",
    subtitle: "你的影子先动了一下，然后才是刺客的匕首。",
    enemies: [{ defId: "shadow-assassin" }],
  },
  "throne-griffin": {
    id: "throne-griffin",
    name: "倦怠的守望者",
    subtitle: "狮鹫伏在坍塌的拱顶上，翅膀上覆着厚厚的灰。",
    enemies: [{ defId: "weary-griffin" }],
  },
  "throne-hound": {
    id: "throne-hound",
    name: "灰烬中的猎犬",
    subtitle: "猎犬从王座后绕出，喉咙里亮着暗红的余烬。",
    enemies: [{ defId: "ash-hound" }],
  },
  "throne-guard-mage": {
    id: "throne-guard-mage",
    name: "卫兵与灰烬",
    subtitle: "卫兵挡在前方，法师在后方慢慢抬起手。",
    enemies: [{ defId: "royal-guard" }, { defId: "ash-mage" }],
  },
  "throne-oathless": {
    id: "throne-oathless",
    name: "断誓的长廊",
    subtitle: "失誓骑士的甲胄上刻满了被划去的誓约。",
    enemies: [{ defId: "oathless-knight" }],
  },
  "throne-elemental": {
    id: "throne-elemental",
    name: "被缚的火",
    subtitle: "火元素被锁在王庭的锁链里，链环已经被烧得发白。",
    enemies: [{ defId: "bound-fire-elemental" }],
  },
  "throne-scribe": {
    id: "throne-scribe",
    name: "改写名字的人",
    subtitle: "书记官的笔尖沾着墨，也沾着某种更黑的东西。",
    enemies: [{ defId: "court-scribe" }],
  },
  "throne-assassin-hound": {
    id: "throne-assassin-hound",
    name: "暗影与猎犬",
    subtitle: "一道影子贴着地面掠过，猎犬紧跟着扑了上来。",
    enemies: [{ defId: "shadow-assassin" }, { defId: "ash-hound" }],
  },
  "throne-guard-assassin": {
    id: "throne-guard-assassin",
    name: "戟与匕首",
    subtitle: "卫兵从正面压来，刺客藏在王座投下的阴影里。",
    enemies: [{ defId: "royal-guard" }, { defId: "shadow-assassin" }],
  },
  "throne-mage-scribe": {
    id: "throne-mage-scribe",
    name: "灰烬与改写",
    subtitle: "法师烧掉名字，书记官再把它们写成别的样子。",
    enemies: [{ defId: "ash-mage" }, { defId: "court-scribe" }],
  },
  "throne-oathless-elemental": {
    id: "throne-oathless-elemental",
    name: "失誓的火焰",
    subtitle: "失誓骑士拖着锁链，而锁链另一端的东西正在燃烧。",
    enemies: [{ defId: "oathless-knight" }, { defId: "bound-fire-elemental" }],
  },
  "throne-griffin-assassin": {
    id: "throne-griffin-assassin",
    name: "空中的阴影",
    subtitle: "狮鹫振翅扬起灰雪，刺客借势从高处落下。",
    enemies: [{ defId: "weary-griffin" }, { defId: "shadow-assassin" }],
  },
  "throne-oathbreaker": {
    id: "throne-oathbreaker",
    name: "失誓者的审判",
    subtitle: "“誓言已经碎了。你还要替谁守下去？”",
    enemies: [{ defId: "oathbreaker", hp: 92 }],
  },
  "throne-dragon-warden": {
    id: "throne-dragon-warden",
    name: "龙裔的残影",
    subtitle: "龙裔卫士的鳞片在王座的火光里一片片亮起。",
    enemies: [{ defId: "dragon-warden", hp: 93 }],
  },
  "boss-usurper": {
    id: "boss-usurper",
    name: "伪王 · 埃德里克",
    subtitle: "“你们说新誓？新誓也要有人付账。”",
    enemies: [{ defId: "usurper", hp: 120 }],
  },
  "boss-oathshade": {
    id: "boss-oathshade",
    name: "初誓之影",
    subtitle: "初誓从未离开王座。它只是等一个肯念出真名的人。",
    enemies: [{ defId: "oathshade", hp: 160 }],
  },
};

export const DEFAULT_ENCOUNTER_IDS = ["trial-1", "trial-2", "trial-3"];

/** 第一幕地图遭遇池 */
export const EARLY_PATROLS = [
  "patrol-imp",
  "patrol-goblin",
  "patrol-skeleton",
  "patrol-archer",
  "patrol-wolf",
  "patrol-gargoyle",
];
export const MID_PATROLS = [
  "patrol-goblin-imp",
  "patrol-skeleton-archer",
  "patrol-imp-imp",
  "patrol-skeleton-goblin",
  "patrol-slime",
  "patrol-bandit",
  "patrol-cultist",
  "patrol-wolf-goblin",
  "patrol-cultist-skeleton",
  "patrol-bandit-archer",
];
export const ELITE_ENCOUNTERS = ["elite-knight", "elite-overseer"];
export const BOSS_ENCOUNTER = "boss-selwyn";

/** 第二幕地图遭遇池 */
export const ACT2_EARLY_PATROLS = [
  "monastery-ghost",
  "monastery-spider",
  "monastery-priest",
  "monastery-nun",
  "monastery-drowned",
  "monastery-ghost-spider",
];
export const ACT2_MID_PATROLS = [
  "monastery-flagellant",
  "monastery-bone-knight",
  "monastery-choir",
  "monastery-priest-drowned",
  "monastery-bone-nun",
  "monastery-spider-flagellant",
  "monastery-ghost-choir",
  "monastery-choir-pair",
  "monastery-flagellant-nun",
];
export const ACT2_ELITE_ENCOUNTERS = ["monastery-inquisitor", "monastery-wraith"];
export const BOSS2_ENCOUNTER = "boss-morga";

/** 第三幕地图遭遇池 */
export const ACT3_EARLY_PATROLS = [
  "throne-guard",
  "throne-mage",
  "throne-assassin",
  "throne-griffin",
  "throne-hound",
  "throne-guard-mage",
];
export const ACT3_MID_PATROLS = [
  "throne-oathless",
  "throne-elemental",
  "throne-scribe",
  "throne-assassin-hound",
  "throne-guard-assassin",
  "throne-mage-scribe",
  "throne-oathless-elemental",
  "throne-griffin-assassin",
];
export const ACT3_ELITE_ENCOUNTERS = ["throne-oathbreaker", "throne-dragon-warden"];
export const BOSS3_ENCOUNTER = "boss-usurper";
export const HIDDEN_BOSS_ENCOUNTER = "boss-oathshade";

export function getEncounterDef(id: string): EncounterDef {
  const def = ENCOUNTERS[id];
  if (!def) throw new Error(`Unknown encounter: ${id}`);
  return def;
}
