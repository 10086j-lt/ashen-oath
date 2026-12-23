import { BOSS_RELIC_POOL, TREASURE_RELIC_POOL, getRelicDef } from "./relics";
import { POTION_SLOTS } from "./potions";
import { NEUTRAL_CARD_IDS, getCardDef, getRewardPool } from "./cards";
import type { CardRarity, RunState } from "./types";

export type EventEffect =
  | { kind: "leave" }
  | { kind: "loseHp"; amount: number }
  | { kind: "healPct"; pct: number }
  | { kind: "gainGold"; amount: number }
  | { kind: "loseGold"; amount: number }
  | { kind: "gainRelic"; rarity?: "common" | "uncommon" | "rare" }
  | { kind: "removeCard" }
  | { kind: "gainCard"; defId: string }
  | { kind: "gainMaxHp"; amount: number }
  | { kind: "gamble"; bet: number; win: number; maxUses: number }
  | { kind: "potionToGold"; gold: number }
  | { kind: "trueNameEmber" }
  | { kind: "gainPotions"; count: number }
  | { kind: "loseHpPct"; pct: number }
  | { kind: "startEliteBattle" }
  | { kind: "gainRandomCard"; rarity: "common" | "uncommon" | "rare" }
  | { kind: "loseGoldOrHp"; gold: number; hp: number }
  | { kind: "upgradeCard" }
  | { kind: "nextBattleEnemyStrength"; amount: number }
  | { kind: "gainTrueNameEmber" }
  | { kind: "removeAllCurses"; hpPerCurse: number }
  | { kind: "copyCard" }
  | { kind: "removeCards"; count: number }
  | { kind: "gainBossRelic" }
  | { kind: "gainNeutralCard" };

export interface EventRequires {
  gold?: number;
  /** 必须严格大于该生命值（支付生命后不能 ≤0） */
  hpAbove?: number;
  potions?: number;
  nonStarterRelics?: number;
  /** 至少持有这么多枚真名灰烬（守火者的石棺 B） */
  trueNameEmbers?: number;
}

export interface EventOptionDef {
  id: string;
  label: string;
  detail: string;
  requires?: EventRequires;
  effects: EventEffect[];
  /** 结算后留在事件界面（如可重复押注） */
  stayInEvent?: boolean;
}

export interface EventDef {
  id: string;
  title: string;
  kicker: string;
  icon: string;
  text: string;
  options: EventOptionDef[];
}

export const EVENTS: Record<string, EventDef> = {
  "extinguished-altar": {
    id: "extinguished-altar",
    title: "熄灭的祭坛",
    kicker: "第一幕 · 路边的祭坛",
    icon: "fire-gem",
    text: "祭坛上的余烬早已冷透，只有凹槽里还残留着某种可以交换的东西。",
    options: [
      {
        id: "offer-hp",
        label: "献上 10 点生命",
        detail: "获得 1 件随机罕见遗物",
        requires: { hpAbove: 10 },
        effects: [
          { kind: "loseHp", amount: 10 },
          { kind: "gainRelic", rarity: "uncommon" },
        ],
      },
      {
        id: "offer-potion",
        label: "献上 1 瓶药水",
        detail: "获得 40 金币",
        requires: { potions: 1 },
        effects: [{ kind: "potionToGold", gold: 40 }],
      },
      { id: "leave", label: "离开", detail: "什么也不做", effects: [{ kind: "leave" }] },
    ],
  },
  "broken-sword-grave": {
    id: "broken-sword-grave",
    title: "断剑墓碑",
    kicker: "第一幕 · 无名的坟",
    icon: "broadsword",
    text: "断剑插在碑前，剑柄上缠着褪色的誓约布条。它似乎在等一个愿意守夜的人。",
    options: [
      {
        id: "keep-watch",
        label: "拾起断剑守一夜",
        detail: "移除牌组中 1 张牌",
        effects: [{ kind: "removeCard" }],
      },
      {
        id: "sit",
        label: "静坐",
        detail: "回复 15% 最大生命",
        effects: [{ kind: "healPct", pct: 0.15 }],
      },
      {
        id: "oath",
        label: "以余烬起誓",
        detail: "交出 1 件非初始遗物，获得真名灰烬（1/3）",
        requires: { nonStarterRelics: 1 },
        effects: [{ kind: "trueNameEmber" }],
      },
      { id: "leave", label: "离开", detail: "什么也不做", effects: [{ kind: "leave" }] },
    ],
  },
  "bound-merchant": {
    id: "bound-merchant",
    title: "被缚的商人",
    kicker: "第一幕 · 绳索与货袋",
    icon: "gold-stack",
    text: "一个商人被自己的货绳捆在断柱上。他压低声音：“解开我，或者拿走点什么——我都不亏。”",
    options: [
      {
        id: "pay-gold",
        label: "支付 50 金币",
        detail: "获得 2 瓶随机药水",
        requires: { gold: 50 },
        effects: [
          { kind: "loseGold", amount: 50 },
          { kind: "gainPotions", count: 2 },
        ],
      },
      {
        id: "take-bag",
        label: "夺走行囊",
        detail: "获得 1 件随机普通遗物与 1 张「贪婪」",
        effects: [
          { kind: "gainRelic", rarity: "common" },
          { kind: "gainCard", defId: "greed" },
        ],
      },
      {
        id: "take-curio",
        label: "拿走一件小玩意",
        detail: "获得 1 张随机中立牌",
        effects: [{ kind: "gainNeutralCard" }],
      },
      { id: "leave", label: "离开", detail: "什么也不做", effects: [{ kind: "leave" }] },
    ],
  },
  "ember-trial": {
    id: "ember-trial",
    title: "余烬试炼",
    kicker: "第一幕 · 试炼之火",
    icon: "flame-claws",
    text: "余烬在石台上画出一个未闭合的环。一个声音说：“证明你配得上继续往上走。”",
    options: [
      {
        id: "accept",
        label: "接受试炼",
        detail: "与当前幕 1 名精英战斗（胜利后按精英战斗结算奖励；失败则本局结束）",
        effects: [{ kind: "startEliteBattle" }],
      },
      {
        id: "pay-blood",
        label: "支付当前生命的 30% 离开",
        detail: "支付后直接返回地图",
        effects: [{ kind: "loseHpPct", pct: 0.3 }],
      },
      { id: "leave", label: "离开", detail: "不接受试炼", effects: [{ kind: "leave" }] },
    ],
  },
  "tower-gambler": {
    id: "tower-gambler",
    title: "塔中赌徒",
    kicker: "第一幕 · 阴影里的骰子",
    icon: "gold-stack",
    text: "他把两枚磨损的骰子扣在掌下，冲你笑了笑：“押二十，赢了拿四十。”",
    options: [
      {
        id: "bet",
        label: "押 20 金币",
        detail: "50% 获得 40 金币，50% 失去押金；最多押注 2 次",
        requires: { gold: 20 },
        effects: [{ kind: "gamble", bet: 20, win: 40, maxUses: 2 }],
        stayInEvent: true,
      },
      { id: "leave", label: "离开", detail: "收好钱袋", effects: [{ kind: "leave" }] },
    ],
  },
  "whispering-mist": {
    id: "whispering-mist",
    title: "迷雾中的低语",
    kicker: "第二幕 · 雾中的低语",
    icon: "ghost",
    text: "浓雾贴着地面流过长廊。雾里有许多声音在同时说话，其中一个正在念你的名字。",
    options: [
      {
        id: "listen",
        label: "聆听",
        detail: "获得 1 张随机稀有牌与 1 张「重负」",
        effects: [
          { kind: "gainRandomCard", rarity: "rare" },
          { kind: "gainCard", defId: "burden" },
        ],
      },
      {
        id: "cover-ears",
        label: "捂住耳朵",
        detail: "失去 20 金币；金币不足时改为失去 5 点生命",
        effects: [{ kind: "loseGoldOrHp", gold: 20, hp: 5 }],
      },
      { id: "leave", label: "离开", detail: "什么也不听", effects: [{ kind: "leave" }] },
    ],
  },
  "monastery-cellar": {
    id: "monastery-cellar",
    title: "修道院地窖",
    kicker: "第二幕 · 地窖",
    icon: "scroll-unfurled",
    text: "地窖的石壁上刻着一位无名修士的真名。潮气没有磨掉它，反而让每一笔都更清楚。",
    options: [
      {
        id: "tidy",
        label: "整理旧稿",
        detail: "升级 1 张牌",
        effects: [{ kind: "upgradeCard" }],
      },
      {
        id: "carry",
        label: "搬走书箱",
        detail: "获得 60 金币；下一场战斗开始时所有敌人获得 2 点力量",
        effects: [
          { kind: "gainGold", amount: 60 },
          { kind: "nextBattleEnemyStrength", amount: 2 },
        ],
      },
      {
        id: "rubbing",
        label: "拓印碑文",
        detail: "支付 30 金币，获得真名灰烬（2/3）",
        requires: { gold: 30 },
        effects: [{ kind: "loseGold", amount: 30 }, { kind: "gainTrueNameEmber" }],
      },
      { id: "leave", label: "离开", detail: "让真名留在地下", effects: [{ kind: "leave" }] },
    ],
  },
  "broken-icon": {
    id: "broken-icon",
    title: "破损的圣像",
    kicker: "第二幕 · 圣像",
    icon: "holy-grail",
    text: "圣像的面容被潮水泡得面目全非，只剩下底座上一圈快要熄灭的烛火。",
    options: [
      {
        id: "mend",
        label: "修补",
        detail: "最大生命 +5（不回复当前生命）",
        effects: [{ kind: "gainMaxHp", amount: 5 }],
      },
      {
        id: "candle",
        label: "取下烛台",
        detail: "获得 1 张「圣光」",
        effects: [{ kind: "gainCard", defId: "holy-light" }],
      },
      {
        id: "clean",
        label: "清理底座",
        detail: "移除牌组中 1 张牌",
        effects: [{ kind: "removeCard" }],
      },
      { id: "leave", label: "离开", detail: "什么也不做", effects: [{ kind: "leave" }] },
    ],
  },
  "nameless-requiem": {
    id: "nameless-requiem",
    title: "无名的安魂曲",
    kicker: "第二幕 · 无名的安魂曲",
    icon: "ringing-bell",
    text: "没有人为死者唱诗，于是风自己学会了旋律。它绕着你的牌组打转，像在寻找哪些名字需要被送走。",
    options: [
      {
        id: "sing",
        label: "加入吟唱",
        detail: "移除牌组中所有诅咒牌，每移除 1 张失去 5 点生命",
        effects: [{ kind: "removeAllCurses", hpPerCurse: 5 }],
      },
      {
        id: "listen",
        label: "静静听完",
        detail: "获得 1 张随机稀有牌",
        effects: [{ kind: "gainRandomCard", rarity: "rare" }],
      },
      { id: "leave", label: "离开", detail: "让风自己唱完", effects: [{ kind: "leave" }] },
    ],
  },
  "court-mirror-hall": {
    id: "court-mirror-hall",
    title: "王座前的镜厅",
    kicker: "第三幕 · 镜厅",
    icon: "gem-pendant",
    text: "长廊两侧的镜子照不出你的脸，只照出你一路上失去的东西。最后一面镜子里，站着一个完整的你。",
    options: [
      {
        id: "gaze",
        label: "注视镜中自己",
        detail: "复制牌组中 1 张非诅咒牌（保留升级状态）加入牌组",
        effects: [{ kind: "copyCard" }],
      },
      {
        id: "smash",
        label: "打碎镜子",
        detail: "移除牌组中 1 张牌",
        effects: [{ kind: "removeCard" }],
      },
      {
        id: "gem",
        label: "拿走镜框上的宝石",
        detail: "获得 1 张「悔恨」与 1 件随机稀有遗物",
        effects: [
          { kind: "gainCard", defId: "remorse" },
          { kind: "gainRelic", rarity: "rare" },
        ],
      },
      { id: "leave", label: "离开", detail: "不去看镜中的自己", effects: [{ kind: "leave" }] },
    ],
  },
  "forgotten-spring": {
    id: "forgotten-spring",
    title: "忘我之泉",
    kicker: "第三幕 · 泉",
    icon: "holy-water",
    text: "石盆里的水没有倒影。你俯身时，听见它用你的声音说：“喝下去，就什么都不用记住了。”",
    options: [
      {
        id: "drink",
        label: "饮下泉水",
        detail: "回复全部生命，获得 1 张「迟滞」",
        effects: [
          { kind: "healPct", pct: 1 },
          { kind: "gainCard", defId: "sluggish" },
        ],
      },
      {
        id: "reach",
        label: "将手伸入泉中",
        detail: "移除牌组中 2 张牌，最大生命 -5",
        effects: [
          { kind: "removeCards", count: 2 },
          { kind: "gainMaxHp", amount: -5 },
        ],
      },
      { id: "leave", label: "离开", detail: "不喝，也不伸手", effects: [{ kind: "leave" }] },
    ],
  },
  "keepers-sarcophagus": {
    id: "keepers-sarcophagus",
    title: "守火者的石棺",
    kicker: "第三幕 · 石棺",
    icon: "cursed-star",
    text: "石棺里没有尸骨，只有一枚早已冷却的余烬和许多被刻在石壁上的名字。最上面的那个名字，正等着被念出来。",
    options: [
      {
        id: "relic",
        label: "取走陪葬遗物",
        detail: "获得 1 件未拥有的随机 Boss 遗物与 2 张「悔恨」（Boss 遗物已集齐时改为随机稀有遗物）",
        effects: [
          { kind: "gainBossRelic" },
          { kind: "gainCard", defId: "remorse" },
          { kind: "gainCard", defId: "remorse" },
        ],
      },
      {
        id: "only-true-name",
        label: "只取真名",
        detail: "不获得遗物，获得真名灰烬（3/3）",
        requires: { trueNameEmbers: 2 },
        effects: [{ kind: "gainTrueNameEmber" }],
      },
      { id: "leave", label: "离开", detail: "让名字继续留在石壁上", effects: [{ kind: "leave" }] },
    ],
  },
  "quiet-corridor": {
    id: "quiet-corridor",
    title: "寂静的回廊",
    kicker: "第一幕 · 空无一物",
    icon: "scroll-unfurled",
    text: "回廊里没有商人，也没有亡者。只有灰从箭孔里缓慢落下。",
    options: [{ id: "leave", label: "离开", detail: "继续往上走", effects: [{ kind: "leave" }] }],
  },
};

/** 第一幕随机事件池；一局内同一事件只出现一次 */
export const ACT1_EVENT_POOL = [
  "extinguished-altar",
  "bound-merchant",
  "broken-sword-grave",
  "tower-gambler",
  "ember-trial",
];
/** 第二幕随机事件池（1/2/4/7 与第一幕共用，一局内同一事件只出现一次） */
export const ACT2_EVENT_POOL = [
  "extinguished-altar",
  "bound-merchant",
  "tower-gambler",
  "ember-trial",
  "whispering-mist",
  "monastery-cellar",
  "broken-icon",
  "nameless-requiem",
];
/** 第三幕随机事件池；守火者的石棺仅在已持有 2 枚真名灰烬时进入随机池 */
export const ACT3_EVENT_POOL = [
  "bound-merchant",
  "tower-gambler",
  "whispering-mist",
  "ember-trial",
  "court-mirror-hall",
  "forgotten-spring",
  "keepers-sarcophagus",
  "nameless-requiem",
];
export const EVENT_POOLS: Record<number, string[]> = {
  1: ACT1_EVENT_POOL,
  2: ACT2_EVENT_POOL,
  3: ACT3_EVENT_POOL,
};
export const EVENT_FALLBACK_ID = "quiet-corridor";

const STARTER_RELIC_IDS = ["tattered-banner", "cracked-orb", "hunter-sigil"];

/** 真名灰烬事件的前置条件：不满足时该事件不进入随机池，也不触发保底 */
export function isEventAvailable(eventId: string, run: RunState): boolean {
  if (eventId === "broken-sword-grave") {
    return run.relics.some((id) => !STARTER_RELIC_IDS.includes(id));
  }
  if (eventId === "monastery-cellar") return run.gold >= 30;
  if (eventId === "keepers-sarcophagus") return run.trueNameEmbers >= 2;
  return true;
}

export function getEventDef(id: string): EventDef {
  const def = EVENTS[id];
  if (!def) throw new Error(`Unknown event: ${id}`);
  return def;
}

export function eventOptionDisabledReason(option: EventOptionDef, run: RunState): string | null {
  for (const effect of option.effects) {
    if (effect.kind === "trueNameEmber") {
      // 条件由 option.requires.nonStarterRelics 校验；这里只检查是否存在可交出的非初始遗物
      const sacrificeable = run.relics.filter(
        (id) => id !== "tattered-banner" && id !== "cracked-orb" && id !== "hunter-sigil",
      );
      if (sacrificeable.length === 0) return "需要至少 1 件可交出的非初始遗物";
    }
    if (effect.kind === "potionToGold" && run.potions.length < 1) return "没有可献上的药水";
    if (effect.kind === "gamble") {
      const used = run.eventState.gambles ?? 0;
      if (used >= effect.maxUses) return `本事件已押注 ${effect.maxUses} 次`;
      if (run.gold < effect.bet) return `金币不足（需要 ${effect.bet}）`;
    }
    if (effect.kind === "gainRelic") {
      const candidates = TREASURE_RELIC_POOL.filter(
        (id) => !run.relics.includes(id) && (effect.rarity === undefined || getRelicDef(id).rarity === effect.rarity),
      );
      if (candidates.length === 0) {
        return effect.rarity
          ? `没有可获得的${effect.rarity === "common" ? "普通" : effect.rarity === "uncommon" ? "罕见" : "稀有"}遗物`
          : "没有可获得的遗物";
      }
    }
    if (
      effect.kind === "gainPotions" &&
      run.potions.length + effect.count > POTION_SLOTS + (run.relics.includes("potion-belt") ? 1 : 0)
    ) {
      return `药水栏空位不足（需要 ${effect.count} 格）`;
    }
    if (effect.kind === "loseHpPct") {
      const cost = Math.floor(run.player.hp * effect.pct);
      if (run.player.hp - cost <= 0) return "生命不足";
    }
    if (effect.kind === "removeCard" && run.deck.length === 0) return "牌组为空";
    if (effect.kind === "gainRandomCard") {
      const counts = new Map<string, number>();
      for (const card of run.deck) counts.set(card.defId, (counts.get(card.defId) ?? 0) + 1);
      const candidates = getRewardPool(run.thirdCardGroupUnlocked).filter(
        (id) =>
          getCardDef(id).classId === run.classId &&
          getCardDef(id).rarity === effect.rarity &&
          (counts.get(id) ?? 0) < 3,
      );
      if (candidates.length === 0) return "没有可获得的对应稀有度卡牌";
    }
    if (effect.kind === "loseGoldOrHp") {
      if (run.gold < effect.gold && run.player.hp <= effect.hp) return "金币不足，生命也不足以支付";
    }
    if (effect.kind === "upgradeCard" && run.deck.every((card) => card.upgraded)) {
      return "没有可升级的牌";
    }
    if (effect.kind === "removeAllCurses") {
      const curses = run.deck.filter((card) => getCardDef(card.defId).type === "curse").length;
      if (curses === 0) return "牌组中没有诅咒牌";
      if (run.player.hp <= curses * effect.hpPerCurse) {
        return `生命不足（需要大于 ${curses * effect.hpPerCurse} 点生命）`;
      }
    }
    if (effect.kind === "gainTrueNameEmber" && run.trueNameEmbers >= 3) return "真名灰烬已集齐";
    if (effect.kind === "copyCard") {
      const copies = run.deck.filter((card) => getCardDef(card.defId).type !== "curse");
      if (copies.length === 0) return "没有可复制的非诅咒牌";
    }
    if (effect.kind === "removeCards" && run.deck.length < effect.count) {
      return `牌组中没有足够的牌（需要 ${effect.count} 张）`;
    }
    if (effect.kind === "gainBossRelic") {
      const bossCandidates = BOSS_RELIC_POOL.filter((id) => !run.relics.includes(id));
      if (bossCandidates.length === 0) {
        const rareCandidates = TREASURE_RELIC_POOL.filter(
          (id) => !run.relics.includes(id) && getRelicDef(id).rarity === "rare",
        );
        if (rareCandidates.length === 0) return "没有可获得的遗物";
      }
    }
    if (effect.kind === "gainNeutralCard") {
      const counts = new Map<string, number>();
      for (const card of run.deck) counts.set(card.defId, (counts.get(card.defId) ?? 0) + 1);
      if (NEUTRAL_CARD_IDS.every((id) => (counts.get(id) ?? 0) >= 3)) return "中立牌已集齐";
    }
  }
  if (option.requires?.gold !== undefined && run.gold < option.requires.gold) {
    return `金币不足（需要 ${option.requires.gold}）`;
  }
  if (option.requires?.hpAbove !== undefined && run.player.hp <= option.requires.hpAbove) {
    return `生命不足（需要大于 ${option.requires.hpAbove} 点生命）`;
  }
  if (option.requires?.potions !== undefined && run.potions.length < option.requires.potions) {
    return `药水不足（需要 ${option.requires.potions} 瓶）`;
  }
  if (option.requires?.nonStarterRelics !== undefined) {
    const count = run.relics.filter(
      (id) => id !== "tattered-banner" && id !== "cracked-orb" && id !== "hunter-sigil",
    ).length;
    if (count < option.requires.nonStarterRelics) {
      return `需要至少 ${option.requires.nonStarterRelics} 件非初始遗物`;
    }
  }
  if (option.requires?.trueNameEmbers !== undefined && run.trueNameEmbers < option.requires.trueNameEmbers) {
    return `需要至少 ${option.requires.trueNameEmbers} 枚真名灰烬`;
  }
  return null;
}
