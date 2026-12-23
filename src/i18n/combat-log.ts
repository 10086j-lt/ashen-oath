import { CARD_DEFS } from "../engine/cards";
import { ENEMY_DEFS } from "../engine/enemies";
import { ENCOUNTERS } from "../engine/encounters";
import { RELIC_DEFS } from "../engine/relics";
import { POTION_DEFS } from "../engine/potions";
import { INSCRIPTIONS } from "../engine/inscriptions";
import type { RunState } from "../engine/types";
import { getLanguage, type Language } from "./language";
import {
  CARD_EN,
  ENCOUNTER_EN,
  ENEMY_EN,
  INSCRIPTION_EN,
  POTION_EN,
  RELIC_EN,
} from "./content.en";

/**
 * Presentation-layer translation for the Chinese strings produced by
 * engine.ts's `pushLog`. The engine and its stored `combat.log` stay untouched:
 * BattleScreen can call `localizeCombatLogLines(combat.log.slice(...), run)`
 * and render English without changing rules, RNG or existing log assertions.
 *
 * Strategy:
 *  1. Exact sentences are in a small map.
 *  2. Parameterised sentences use ordered regular expressions. The ordered
 *     list is important: specific lines (poison damage, "被击败", enemy action)
 *     are matched before generic damage / gain lines.
 *  3. Names are resolved from the English content dictionaries by Chinese
 *     display name (which is what the engine puts in logs).
 *  4. If a name is unknown, a rule declines to render. If no rule matches (or
 *     rendering would still contain Chinese), the ORIGINAL Chinese line is
 *     returned. This makes gaps visible and never produces a half-translation.
 *
 * Add new engine log templates here and add a fixture to combat-log.test.ts.
 */

const HAN = /\p{Script=Han}/u;

function invertNames<Def extends { name: string }, Tr extends { name: string }>(
  defs: Record<string, Def>,
  translations: Record<string, Tr>,
): Map<string, string> {
  const map = new Map<string, string>();
  for (const [id, def] of Object.entries(defs)) {
    const en = translations[id]?.name;
    if (en) map.set(def.name, en);
  }
  return map;
}

const CARD_NAME_EN = invertNames(CARD_DEFS, CARD_EN);
const ENEMY_NAME_EN = invertNames(ENEMY_DEFS, ENEMY_EN);
const ENCOUNTER_NAME_EN = invertNames(ENCOUNTERS, ENCOUNTER_EN);
const RELIC_NAME_EN = invertNames(RELIC_DEFS, RELIC_EN);
const POTION_NAME_EN = invertNames(POTION_DEFS, POTION_EN);
const INSCRIPTION_NAME_EN = invertNames(INSCRIPTIONS, INSCRIPTION_EN);

/** Chinese move name → English move name. Duplicate Chinese names share the same English name. */
const MOVE_NAME_EN = (() => {
  const map = new Map<string, string>();
  for (const [id, def] of Object.entries(ENEMY_DEFS)) {
    const tr = ENEMY_EN[id];
    if (!tr) continue;
    def.moves.forEach((move, index) => {
      if (tr.moves[index]) map.set(move.name, tr.moves[index]);
    });
    (def.phase2Moves ?? []).forEach((move, index) => {
      if (tr.phase2Moves?.[index]) map.set(move.name, tr.phase2Moves[index]);
    });
  }
  return map;
})();

const cardName = (raw: string): string | null => {
  const plus = raw.endsWith("+");
  const base = plus ? raw.slice(0, -1) : raw;
  const en = CARD_NAME_EN.get(base);
  return en ? `${en}${plus ? "+" : ""}` : null;
};
const enemyName = (raw: string): string | null => ENEMY_NAME_EN.get(raw) ?? null;
const encounterName = (raw: string): string | null => ENCOUNTER_NAME_EN.get(raw) ?? null;
const moveName = (raw: string): string | null => MOVE_NAME_EN.get(raw) ?? null;
const relicOrInscription = (raw: string): string | null =>
  RELIC_NAME_EN.get(raw) ?? INSCRIPTION_NAME_EN.get(raw) ?? null;
const potionName = (raw: string): string | null => POTION_NAME_EN.get(raw) ?? null;

function pluralizeEnglish(name: string): string {
  if (name.endsWith("s")) return name;
  return `${name}s`;
}

function copies(count: string, name: string): string {
  return `${count} ${count === "1" ? "copy" : "copies"} of ${name}`;
}

/** Translate a Chinese status label used by the generic buff log. */
function buffLabel(raw: string): string | null {
  switch (raw) {
    case "力量":
      return "Strength";
    case "敏捷":
      return "Dexterity";
    case "荆棘":
      return "Thorns";
    case "临时力量":
      return "Temp Strength";
    default:
      return null;
  }
}

/* -------------------------------------------------------------------------- */
/* Exact messages                                                             */
/* -------------------------------------------------------------------------- */

const EXACT_EN: Record<string, string> = {
  "苏醒的余烬：本回合第一张攻击牌，获得 2 点格挡":
    "Awakened Ember: your first Attack this turn grants 2 Block.",
  "祈祷念珠：本回合第一张技能牌，获得 2 点格挡":
    "Prayer Beads: your first Skill this turn grants 2 Block.",
  结束回合: "End turn.",
  "永燃灯芯：失去 2 点生命": "Eternal Wick: lose 2 HP.",
  "进阶：精英战斗开始，敌方获得 2 点力量": "Ascension: Elite combat begins; enemies gain 2 Strength.",
  "坚壁之铭：获得 5 点格挡": "Bulwark Inscription: gain 5 Block.",
  "净化香炉：抵消了本场战斗第一次受到的负面状态":
    "Cleansing Censer: negates the first negative status you would have received this combat.",
  "追猎：消耗 1 点连击点，抽 1 张牌并获得格挡": "Tracker: spend 1 Combo Point, draw 1 card, and gain Block.",
  "重负：获得虚弱（2 回合）": "Burden: gain Weak for 2 turns.",
  "悔恨：失去 1 点生命": "Remorse: lose 1 HP.",
  "迟滞：下回合少抽 1 张牌": "Sluggish: draw 1 fewer card next turn.",
  "余烬之铭：以 1 点生命存活": "Ember Inscription: survive at 1 HP.",
  弃牌堆洗回抽牌堆: "The discard pile is shuffled into the draw pile.",
  "手牌已满，抽到的牌进入弃牌堆": "Your hand is full; drawn cards go to the discard pile.",
  "你倒在了灰烬之中。": "You fall among the ashes.",
  "战斗胜利。": "Victory.",
  "初誓之影消散了。王座前只剩最后一道选择。":
    "The Oathshade fades. Only the final choice remains before the throne.",
};

/* -------------------------------------------------------------------------- */
/* Parameterised helpers                                                      */
/* -------------------------------------------------------------------------- */

function relicLine(prefix: string, suffix: string): string | null {
  const name = relicOrInscription(prefix);
  if (!name) return null;
  const rendered = (() => {
    let m = suffix.match(/^回复 (\d+) 点生命$/);
    if (m) return `heal ${m[1]} HP`;
    m = suffix.match(/^获得 (\d+) 层誓约（(\d+)）$/);
    if (m) return `gain ${m[1]} Oath (now ${m[2]})`;
    m = suffix.match(/^获得 (\d+) 点奥能$/);
    if (m) return `gain ${m[1]} Arcane`;
    m = suffix.match(/^获得 (\d+) 点力量$/);
    if (m) return `gain ${m[1]} Strength`;
    m = suffix.match(/^获得 (\d+) 点敏捷$/);
    if (m) return `gain ${m[1]} Dexterity`;
    m = suffix.match(/^获得 (\d+) 点荆棘$/);
    if (m) return `gain ${m[1]} Thorns`;
    m = suffix.match(/^获得 (\d+) 点职业资源$/);
    if (m) return `gain ${m[1]} class resource`;
    m = suffix.match(/^额外获得 (\d+) 点格挡$/);
    if (m) return `gain ${m[1]} additional Block`;
    m = suffix.match(/^获得 (\d+) 点格挡$/);
    if (m) return `gain ${m[1]} Block`;
    return null;
  })();
  return rendered ? `${name}: ${rendered}.` : null;
}

/** Translate the optional tail of `<enemy> 使用「<move>」...`. */
function enemyActionTail(rest: string): string | null {
  if (rest === "") return "";
  let m = rest.match(/^，召唤了 (\d+) 只(.+)$/);
  if (m) {
    const summoned = enemyName(m[2]);
    return summoned ? `, summoning ${m[1]} ${pluralizeEnglish(summoned)}` : null;
  }
  m = rest.match(/^（场上有同类召唤物，改为获得 (\d+) 点格挡）$/);
  if (m) return `; a summon of its kind is already present, so it gains ${m[1]} Block instead`;
  if (rest === "（无法召唤，改为攻击）") return ", but it cannot summon and attacks instead";
  m = rest.match(/^，获得 (\d+) 点格挡$/);
  if (m) return ` and gains ${m[1]} Block`;
  m = rest.match(/^，获得 (\d+) 点力量$/);
  if (m) return ` and gains ${m[1]} Strength`;
  m = rest.match(/^，失去 (\d+) 点生命$/);
  if (m) return ` and loses ${m[1]} HP`;
  m = rest.match(/^，回复 (\d+) 点生命$/);
  if (m) return ` and heals ${m[1]} HP`;
  m = rest.match(/^，所有友方获得 (\d+) 点力量$/);
  if (m) return `; all allies gain ${m[1]} Strength`;
  m = rest.match(/^，获得 (\d+) 点荆棘$/);
  if (m) return ` and gains ${m[1]} Thorns`;
  if (rest === "，夺走了你全部力量与敏捷") return " and steals all of your Strength and Dexterity";
  m = rest.match(/^，你的誓约从 (\d+) 减半为 (\d+)$/);
  if (m) return `; your Oath is halved from ${m[1]} to ${m[2]}`;
  m = rest.match(/^，你的奥能从 (\d+) 减半为 (\d+)$/);
  if (m) return `; your Arcane is halved from ${m[1]} to ${m[2]}`;
  m = rest.match(/^，你的连击点从 (\d+) 减半为 (\d+)$/);
  if (m) return `; your Combo Points are halved from ${m[1]} to ${m[2]}`;
  m = rest.match(/^，施加虚弱（(\d+) 回合）$/);
  if (m) return ` and applies Weak for ${m[1]} turns`;
  m = rest.match(/^，施加易伤（(\d+) 回合）$/);
  if (m) return ` and applies Vulnerable for ${m[1]} turns`;
  m = rest.match(/^，施加 (\d+) 层中毒$/);
  if (m) return ` and applies ${m[1]} Poison`;
  m = rest.match(/^，施加 (\d+) 层灼烧$/);
  if (m) return ` and applies ${m[1]} Burn`;
  m = rest.match(/^，将 (\d+) 张「(.+?)」置入你的弃牌堆$/);
  if (m) {
    const curse = cardName(m[2]);
    return curse ? ` and puts ${copies(m[1], curse)} into your discard pile` : null;
  }
  return null;
}

/** Translate the optional tail of `使用药水「<potion>」...`. */
function potionTail(rest: string): string | null {
  if (rest === "") return "";
  let m = rest.match(/^，回复 (\d+) 点生命$/);
  if (m) return ` and heal ${m[1]} HP`;
  m = rest.match(/^，获得 (\d+) 点敏捷$/);
  if (m) return ` and gain ${m[1]} Dexterity`;
  m = rest.match(/^，获得 (\d+) 点力量$/);
  if (m) return ` and gain ${m[1]} Strength`;
  m = rest.match(/^，获得 (\d+) 点能量$/);
  if (m) return ` and gain ${m[1]} Energy`;
  m = rest.match(/^，抽 (\d+) 张牌$/);
  if (m) return ` and draw ${m[1]} cards`;
  m = rest.match(/^，获得 (\d+) 点职业资源（誓约 (\d+)）$/);
  if (m) return ` and gain ${m[1]} class resource (Oath: ${m[2]})`;
  m = rest.match(/^，获得 (\d+) 点职业资源（奥能 (\d+)）$/);
  if (m) return ` and gain ${m[1]} class resource (Arcane: ${m[2]})`;
  m = rest.match(/^，获得 (\d+) 点职业资源（连击点 (\d+)）$/);
  if (m) return ` and gain ${m[1]} class resource (Combo Points: ${m[2]})`;
  if (rest === "，移除所有负面状态") return " and remove all negative statuses";
  return null;
}

/* -------------------------------------------------------------------------- */
/* Ordered parameterised rules                                                */
/* -------------------------------------------------------------------------- */

interface LogRule {
  id: string;
  re: RegExp;
  render: (match: RegExpMatchArray) => string | null;
}

const RULES: LogRule[] = [
  {
    id: "turn-banner",
    re: /^—— 你的第 (\d+) 回合 ——$/,
    render: (m) => `— Your Turn ${m[1]} —`,
  },
  {
    id: "play-card",
    re: /^打出「(.+)」$/,
    render: (m) => {
      const name = cardName(m[1]);
      return name ? `You play ${name}.` : null;
    },
  },
  {
    id: "combo-point-gain",
    re: /^连击点 \+1（当前 (\d+)）$/,
    render: (m) => `Combo Points +1 (current ${m[1]}).`,
  },
  {
    id: "player-takes-damage",
    re: /^你受到 (\d+) 点伤害(?:（格挡抵消 (\d+)）)?(?:，生命 -(\d+))?$/,
    render: (m) =>
      `You take ${m[1]} damage${m[2] ? ` (Block absorbs ${m[2]})` : ""}${m[3] ? `, HP -${m[3]}` : ""}.`,
  },
  {
    id: "gain-block-current",
    re: /^获得 (\d+) 点格挡（当前 (\d+)）$/,
    render: (m) => `Gain ${m[1]} Block (current ${m[2]}).`,
  },
  {
    id: "gain-block",
    re: /^获得 (\d+) 点格挡$/,
    render: (m) => `Gain ${m[1]} Block.`,
  },
  {
    id: "lose-hp",
    re: /^失去 (\d+) 点生命$/,
    render: (m) => `Lose ${m[1]} HP.`,
  },
  {
    id: "heal-hp",
    re: /^回复 (\d+) 点生命$/,
    render: (m) => `Heal ${m[1]} HP.`,
  },
  {
    id: "gain-energy",
    re: /^获得 (\d+) 点能量$/,
    render: (m) => `Gain ${m[1]} Energy.`,
  },
  {
    id: "gain-buff",
    re: /^获得 (\d+) 点(力量|敏捷|荆棘|临时力量)$/,
    render: (m) => {
      const label = buffLabel(m[2]);
      return label ? `Gain ${m[1]} ${label}.` : null;
    },
  },
  {
    id: "gain-power",
    re: /^获得能力「(.+)」$/,
    render: (m) => {
      const name = cardName(m[1]);
      return name ? `You gain the Power ${name}.` : null;
    },
  },
  {
    id: "oath-resonance",
    re: /^誓约共鸣：额外获得 (\d+) 点格挡$/,
    render: (m) => `Oath Resonance: gain ${m[1]} additional Block.`,
  },
  {
    id: "gain-arcane-current",
    re: /^获得 (\d+) 点奥能（当前 (\d+)）$/,
    render: (m) => `Gain ${m[1]} Arcane (current ${m[2]}).`,
  },
  {
    id: "gain-combo-current",
    re: /^获得 (\d+) 点连击点（当前 (\d+)）$/,
    render: (m) => `Gain ${m[1]} Combo Points (current ${m[2]}).`,
  },
  {
    id: "arcane-cap",
    re: /^奥能上限 \+(\d+)（当前 (\d+)）$/,
    render: (m) => `Arcane cap +${m[1]} (current ${m[2]}).`,
  },
  {
    id: "combo-cap",
    re: /^连击点上限 \+(\d+)（当前 (\d+)）$/,
    render: (m) => `Combo Point cap +${m[1]} (current ${m[2]}).`,
  },
  {
    id: "next-attack-bonus",
    re: /^本回合下一张攻击牌额外造成 (\d+) 点伤害$/,
    render: (m) => `Your next Attack this turn deals ${m[1]} additional damage.`,
  },
  {
    id: "discard-hand-redraw",
    re: /^弃掉 (\d+) 张手牌，获得 (\d+) 点能量并抽 (\d+) 张牌$/,
    render: (m) => `Discard ${m[1]} cards, gain ${m[2]} Energy, and draw ${m[3]} cards.`,
  },
  {
    id: "spend-oath-bonus",
    re: /^消耗 1 层誓约，额外造成 (\d+) 点伤害（剩余誓约 (\d+)）$/,
    render: (m) => `Spend 1 Oath to deal ${m[1]} additional damage (Oath remaining: ${m[2]}).`,
  },
  {
    id: "vengeance",
    re: /^复仇：上一敌方回合失去 (\d+) 点生命，基础伤害 (\d+)$/,
    render: (m) => `Vengeance: you lost ${m[1]} HP during the last enemy turn; base damage ${m[2]}.`,
  },
  {
    id: "whetstone",
    re: /^磨刀：本张攻击牌的第一段伤害额外 \+(\d+)$/,
    render: (m) => `Whetstone: the first hit of this Attack deals +${m[1]} additional damage.`,
  },
  {
    id: "execute",
    re: /^处决：(.+?) 生命低于 (\d+)%，伤害翻倍$/,
    render: (m) => {
      const enemy = enemyName(m[1]);
      return enemy ? `Execute: ${enemy} is below ${m[2]}% HP; damage is doubled.` : null;
    },
  },
  {
    id: "poison-stacks-change",
    re: /^(.+?) 的中毒层数变为 (\d+)$/,
    render: (m) => {
      const enemy = enemyName(m[1]);
      return enemy ? `${enemy}'s Poison becomes ${m[2]}.` : null;
    },
  },
  {
    id: "first-poison-bonus",
    re: /^首毒加成：本场战斗第一次施加中毒额外 \+(\d+) 层$/,
    render: (m) => `First Poison bonus: your first Poison application this combat gets +${m[1]} Poison.`,
  },
  {
    id: "elemental-affinity",
    re: /^元素亲和：本回合首次获得奥能，抽 (\d+) 张牌$/,
    render: (m) => `Elemental Affinity: first Arcane gained this turn; draw ${m[1]} cards.`,
  },
  {
    id: "eternal-frost-prison",
    re: /^永恒霜狱：对所有敌人造成 (\d+) 点伤害并施加虚弱（(\d+) 回合）$/,
    render: (m) => `Eternal Frost Prison: deal ${m[1]} damage to all enemies and apply Weak for ${m[2]} turns.`,
  },
  {
    id: "arcane-shield",
    re: /^秘法护盾：消耗 (\d+) 点奥能，获得 (\d+) 点格挡$/,
    render: (m) => `Arcane Shield: spend ${m[1]} Arcane and gain ${m[2]} Block.`,
  },
  {
    id: "hunter-instinct",
    re: /^猎手本能：获得 (\d+) 点连击点，抽 (\d+) 张牌$/,
    render: (m) => `Hunter's Instinct: gain ${m[1]} Combo Point${m[1] === "1" ? "" : "s"} and draw ${m[2]} cards.`,
  },
  {
    id: "immortal-heart",
    re: /^不朽之心：以 (\d+) 点生命重新站起$/,
    render: (m) => `Immortal Heart: you rise again at ${m[1]} HP.`,
  },
  {
    id: "indomitable",
    re: /^不屈：以 (\d+) 点生命重新站起$/,
    render: (m) => `Indomitable: you rise again at ${m[1]} HP.`,
  },
  {
    id: "oath-gain",
    re: /^誓约：上一敌方回合未失去生命，获得 (\d+) 层誓约（(\d+)）$/,
    render: (m) => `Oath: you lost no HP during the last enemy turn, so you gain ${m[1]} Oath (now ${m[2]}).`,
  },
  {
    id: "unstoppable",
    re: /^势不可挡：失去 (\d+) 点力量$/,
    render: (m) => `Unstoppable: lose ${m[1]} Strength.`,
  },
  {
    id: "poison-triggers",
    re: /^中毒发作：失去 (\d+) 点生命$/,
    render: (m) => `Poison triggers: you lose ${m[1]} HP.`,
  },
  {
    id: "burn-triggers",
    re: /^灼烧发作：失去 (\d+) 点生命$/,
    render: (m) => `Burn triggers: you lose ${m[1]} HP.`,
  },
  {
    id: "return-stolen-gold",
    re: /^归还被偷走的 (\d+) 金币$/,
    render: (m) => `You recover ${m[1]} stolen Gold.`,
  },
  {
    id: "corrupt-blood",
    re: /^腐化之血：(.+?) 额外受到 (\d+) 点中毒伤害$/,
    render: (m) => {
      const enemy = enemyName(m[1]);
      return enemy ? `Corrupt Blood: ${enemy} takes ${m[2]} additional Poison damage.` : null;
    },
  },
  {
    id: "lingering-event-strength",
    re: /^上一场事件的影响：所有敌人获得 (\d+) 点力量$/,
    render: (m) => `Lingering event effect: all enemies gain ${m[1]} Strength.`,
  },
  {
    id: "combat-start",
    re: /^战斗开始：(.+)$/,
    render: (m) => {
      const encounter = encounterName(m[1]);
      return encounter ? `Combat begins: ${encounter}.` : null;
    },
  },
  {
    id: "enemy-phase-two",
    re: /^(.+?) 进入第二阶段！$/,
    render: (m) => {
      const enemy = enemyName(m[1]);
      return enemy ? `${enemy} enters its second phase!` : null;
    },
  },
  {
    id: "ascension-boss-strength",
    re: /^进阶 (\d+)：Boss 获得 (\d+) 点力量$/,
    render: (m) => `Ascension ${m[1]}: the Boss gains ${m[2]} Strength.`,
  },
  {
    id: "ascension-20-usurper",
    re: /^进阶 20：伪王获得 (\d+) 点力量$/,
    render: (m) => `Ascension 20: the Usurper gains ${m[1]} Strength.`,
  },
  {
    id: "usurper-defeated",
    re: /^伪王倒下。你回复了 (\d+) 点生命，走向王座前的选择。$/,
    render: (m) => `The Usurper falls. You heal ${m[1]} HP and approach the choice before the throne.`,
  },
  {
    id: "curse-greed",
    re: /^贪婪：失去 (\d+) 金币$/,
    render: (m) => `Greed: lose ${m[1]} Gold.`,
  },
  {
    id: "battle-will",
    re: /^战意：获得 (\d+) 点格挡$/,
    render: (m) => `Battle Will: gain ${m[1]} Block.`,
  },
  {
    id: "relic-or-inscription-start",
    re: /^(.+?)：(.+)$/,
    render: (m) => relicLine(m[1], m[2]),
  },
  {
    id: "your-thorns",
    re: /^你的荆棘反弹 (\d+) 点伤害$/,
    render: (m) => `Your Thorns reflect ${m[1]} damage.`,
  },
  {
    id: "enemy-action",
    re: /^(.+?) 使用「(.+?)」(.*)$/,
    render: (m) => {
      const enemy = enemyName(m[1]);
      const move = moveName(m[2]);
      if (!enemy || !move) return null;
      const tail = enemyActionTail(m[3]);
      return tail === null ? null : `${enemy} uses ${move}${tail}.`;
    },
  },
  {
    id: "enemy-passive-block",
    re: /^(.+?) 的被动生效：获得 (\d+) 点格挡$/,
    render: (m) => {
      const enemy = enemyName(m[1]);
      return enemy ? `${enemy}'s passive triggers: it gains ${m[2]} Block.` : null;
    },
  },
  {
    id: "enemy-passive-strength",
    re: /^(.+?) 的被动生效：获得 (\d+) 点力量$/,
    render: (m) => {
      const enemy = enemyName(m[1]);
      return enemy ? `${enemy}'s passive triggers: it gains ${m[2]} Strength.` : null;
    },
  },
  {
    id: "enemy-poison-damage",
    re: /^(.+?) 受到 (\d+) 点中毒伤害$/,
    render: (m) => {
      const enemy = enemyName(m[1]);
      return enemy ? `${enemy} takes ${m[2]} Poison damage.` : null;
    },
  },
  {
    id: "enemy-burn-damage",
    re: /^(.+?) 受到 (\d+) 点灼烧伤害$/,
    render: (m) => {
      const enemy = enemyName(m[1]);
      return enemy ? `${enemy} takes ${m[2]} Burn damage.` : null;
    },
  },
  {
    id: "enemy-defeated",
    re: /^(.+?) 被击败$/,
    render: (m) => {
      const enemy = enemyName(m[1]);
      return enemy ? `${enemy} is defeated.` : null;
    },
  },
  {
    id: "enemy-thorns",
    re: /^(.+?) 的荆棘反弹 (\d+) 点伤害$/,
    render: (m) => {
      const enemy = enemyName(m[1]);
      return enemy ? `${enemy}'s Thorns reflect ${m[2]} damage.` : null;
    },
  },
  {
    id: "deal-damage-to-enemy",
    re: /^对 (.+?) 造成 (\d+) 点伤害(?:（格挡抵消 (\d+)）)?(?:，生命 -(\d+))?$/,
    render: (m) => {
      const enemy = enemyName(m[1]);
      if (!enemy) return null;
      return `You deal ${m[2]} damage to ${enemy}${m[3] ? ` (Block absorbs ${m[3]})` : ""}${m[4] ? `, HP -${m[4]}` : ""}.`;
    },
  },
  {
    id: "enemy-takes-damage",
    re: /^(.+?) 受到 (\d+) 点伤害(?:（格挡抵消 (\d+)）)?(?:，生命 -(\d+))?$/,
    render: (m) => {
      const enemy = enemyName(m[1]);
      if (!enemy) return null;
      return `${enemy} takes ${m[2]} damage${m[3] ? ` (Block absorbs ${m[3]})` : ""}${m[4] ? `, HP -${m[4]}` : ""}.`;
    },
  },
  {
    id: "enemy-gains-burn",
    re: /^(.+?) 获得 灼烧（(\d+) 层）$/,
    render: (m) => {
      const enemy = enemyName(m[1]);
      return enemy ? `${enemy} gains ${m[2]} Burn.` : null;
    },
  },
  {
    id: "enemy-gains-vulnerable-or-weak",
    re: /^(.+?) 获得 (易伤|虚弱)（(\d+) 回合）$/,
    render: (m) => {
      const enemy = enemyName(m[1]);
      if (!enemy) return null;
      const status = m[2] === "易伤" ? "Vulnerable" : "Weak";
      return `${enemy} gains ${status} for ${m[3]} turns.`;
    },
  },
  {
    id: "enemy-gains-poison",
    re: /^(.+?) 获得 中毒（(\d+) 层）$/,
    render: (m) => {
      const enemy = enemyName(m[1]);
      return enemy ? `${enemy} gains ${m[2]} Poison.` : null;
    },
  },
  {
    id: "enemy-steals-gold",
    re: /^(.+?) 偷走了 (\d+) 金币（击败它可归还）$/,
    render: (m) => {
      const enemy = enemyName(m[1]);
      return enemy ? `${enemy} steals ${m[2]} Gold (returned when it is defeated).` : null;
    },
  },
  {
    id: "use-potion",
    re: /^使用药水「(.+?)」(.*)$/,
    render: (m) => {
      const potion = potionName(m[1]);
      if (!potion) return null;
      const tail = potionTail(m[2]);
      return tail === null ? null : `You use ${potion}${tail}.`;
    },
  },
];

/** Number of parameterised rules; each rule can handle several related engine callsites. */
export const COMBAT_LOG_PATTERN_COUNT = RULES.length;
/** Number of exact-sentence entries (constants such as "结束回合"). */
export const COMBAT_LOG_EXACT_COUNT = Object.keys(EXACT_EN).length;
/** Number of `pushLog` callsites in engine.ts at the time this layer was written. */
export const COMBAT_LOG_ENGINE_CALLSITES = 120;

export interface LocalizedCombatLog {
  text: string;
  matched: boolean;
  rule: string | null;
}

/**
 * Translate one engine log line, with diagnostics.
 * - zh mode and already-English/non-Chinese lines are returned unchanged.
 * - unmatched Chinese lines are returned unchanged with matched=false.
 */
export function localizeCombatLogDetailed(
  line: string,
  run?: RunState,
  language: Language = getLanguage(),
): LocalizedCombatLog {
  void run;
  if (language === "zh" || !line || !HAN.test(line)) return { text: line, matched: false, rule: null };
  const exact = EXACT_EN[line];
  if (exact) return { text: exact, matched: true, rule: "exact" };
  for (const rule of RULES) {
    const match = line.match(rule.re);
    if (!match) continue;
    const text = rule.render(match);
    if (text === null || HAN.test(text)) continue;
    return { text, matched: true, rule: rule.id };
  }
  return { text: line, matched: false, rule: null };
}

/**
 * Localize one `combat.log` line. `run` is accepted for future context-aware
 * names; current names resolve from stable ID dictionaries.
 * Unmatched / unknown-name Chinese lines fall back to the original unchanged.
 */
export function localizeCombatLog(
  line: string,
  run?: RunState,
  language: Language = getLanguage(),
): string {
  return localizeCombatLogDetailed(line, run, language).text;
}

/** Map a slice of `combat.log` without mutating the engine's stored array. */
export function localizeCombatLogLines(
  lines: readonly string[],
  run?: RunState,
  language: Language = getLanguage(),
): string[] {
  return lines.map((line) => localizeCombatLog(line, run, language));
}
