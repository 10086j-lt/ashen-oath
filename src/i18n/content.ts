import { getCardDef } from "../engine/cards";
import { getRelicDef, type RelicDef } from "../engine/relics";
import { getPotionDef, type PotionDef } from "../engine/potions";
import { getInscriptionDef, type InscriptionDef } from "../engine/inscriptions";
import { getEnemyDef } from "../engine/enemies";
import { getEncounterDef, type EncounterDef } from "../engine/encounters";
import { eventOptionDisabledReason, getEventDef, type EventDef, type EventOptionDef } from "../engine/events";
import { CLASS_DEFS, type ClassDef, type PlayerClass } from "../engine/classes";
import { ACT_META, getActMeta, type ActMeta } from "../engine/acts";
import { getAscensionEffects, normalizeAscension } from "../engine/ascension";
import { computeAttackDamage, getIntentInfo } from "../engine/engine";
import type {
  CardDef,
  CardRarity,
  CardType,
  Ending,
  EnemyDef,
  EnemyMove,
  EnemyState,
  IntentInfo,
  NodeType,
  RunState,
} from "../engine/types";
import { getLanguage, type Language } from "./language";
import {
  ACT_EN,
  ASCENSION_EN,
  BOSS_EPITHET_EN,
  CARD_EN,
  CLASS_EN,
  ENCOUNTER_EN,
  ENEMY_EN,
  EVENT_EN,
  INSCRIPTION_EN,
  POTION_EN,
  RELIC_EN,
} from "./content.en";
import { t, tFor, type MessageKey } from "./ui";

/**
 * Localized views of engine content. Every helper returns a new object when
 * translating and falls back to the original Chinese data for unknown IDs, so
 * content added later never disappears from English mode.
 *
 * No rule values are changed: only name/text/subtitle fields are replaced.
 */

function asLanguage(language: Language | undefined): Language {
  return language ?? getLanguage();
}

/* -------------------------------------------------------------------------- */
/* Cards                                                                      */
/* -------------------------------------------------------------------------- */

export function localizeCardDef(def: CardDef, language: Language = getLanguage()): CardDef {
  if (language === "zh") return def;
  const tr = CARD_EN[def.id];
  if (!tr) return def;
  return {
    ...def,
    name: tr.name,
    base: { ...def.base, text: tr.base },
    upgraded: { ...def.upgraded, text: tr.upgraded },
  };
}

/** Accept either a CardDef or a card ID; returns a localized CardDef. */
export function getCardDefL(defOrId: CardDef | string, language: Language = getLanguage()): CardDef {
  const def = typeof defOrId === "string" ? getCardDef(defOrId) : defOrId;
  return localizeCardDef(def, language);
}

/**
 * Localize a card-level description stored in state (for example
 * `combat.powersPlayed[].text`), choosing base or upgraded using the original
 * Chinese text captured when the card was played.
 */
export function getCardLevelTextL(defId: string, originalText: string, language: Language = getLanguage()): string {
  const original = getCardDef(defId);
  const localized = getCardDefL(original, language);
  return originalText === original.upgraded.text ? localized.upgraded.text : localized.base.text;
}

/** Name only, without cloning a full CardDef (e.g. unlock toasts, logs). */
export function getCardNameL(defOrId: CardDef | string, language: Language = getLanguage()): string {
  return getCardDefL(defOrId, language).name;
}

/** Localized type name (Attack / Skill / Power / Curse). */
export function getCardTypeLabel(type: CardType): string {
  return t(`label.cardType.${type}` as MessageKey);
}

/** Localized rarity name used on cards. */
export function getCardRarityLabel(rarity: CardRarity): string {
  return t(`label.cardRarity.${rarity}` as MessageKey);
}

/** Localized rarity name used on relics (the "basic" rarity is called Starter there). */
export function getRelicRarityLabel(rarity: string): string {
  return t(`label.relicRarity.${rarity}` as MessageKey);
}

/* -------------------------------------------------------------------------- */
/* Relics / potions / inscriptions                                            */
/* -------------------------------------------------------------------------- */

export function localizeRelicDef(def: RelicDef, language: Language = getLanguage()): RelicDef {
  if (language === "zh") return def;
  const tr = RELIC_EN[def.id];
  return tr ? { ...def, name: tr.name, description: tr.description } : def;
}

export function getRelicDefL(defOrId: RelicDef | string, language: Language = getLanguage()): RelicDef {
  return localizeRelicDef(typeof defOrId === "string" ? getRelicDef(defOrId) : defOrId, language);
}

export function localizePotionDef(def: PotionDef, language: Language = getLanguage()): PotionDef {
  if (language === "zh") return def;
  const tr = POTION_EN[def.id];
  return tr ? { ...def, name: tr.name, description: tr.description } : def;
}

export function getPotionDefL(defOrId: PotionDef | string, language: Language = getLanguage()): PotionDef {
  return localizePotionDef(typeof defOrId === "string" ? getPotionDef(defOrId) : defOrId, language);
}

export function localizeInscriptionDef(def: InscriptionDef, language: Language = getLanguage()): InscriptionDef {
  if (language === "zh") return def;
  const tr = INSCRIPTION_EN[def.id];
  return tr ? { ...def, name: tr.name, description: tr.description } : def;
}

export function getInscriptionDefL(defOrId: InscriptionDef | string, language: Language = getLanguage()): InscriptionDef {
  return localizeInscriptionDef(typeof defOrId === "string" ? getInscriptionDef(defOrId) : defOrId, language);
}

/* -------------------------------------------------------------------------- */
/* Enemies, encounters and intents                                            */
/* -------------------------------------------------------------------------- */

function localizeMoves(moves: EnemyMove[], names: string[] | undefined): EnemyMove[] {
  if (!names) return moves;
  return moves.map((move, index) => (names[index] ? { ...move, name: names[index] } : move));
}

export function localizeEnemyDef(def: EnemyDef, language: Language = getLanguage()): EnemyDef {
  if (language === "zh") return def;
  const tr = ENEMY_EN[def.id];
  if (!tr) return def;
  return {
    ...def,
    name: tr.name,
    moves: localizeMoves(def.moves, tr.moves),
    ...(def.phase2Moves ? { phase2Moves: localizeMoves(def.phase2Moves, tr.phase2Moves) } : {}),
  };
}

export function getEnemyDefL(defOrId: EnemyDef | string, language: Language = getLanguage()): EnemyDef {
  return localizeEnemyDef(typeof defOrId === "string" ? getEnemyDef(defOrId) : defOrId, language);
}

export function localizeEncounterDef(def: EncounterDef, language: Language = getLanguage()): EncounterDef {
  if (language === "zh") return def;
  const tr = ENCOUNTER_EN[def.id];
  return tr ? { ...def, name: tr.name, subtitle: tr.subtitle } : def;
}

export function getEncounterDefL(defOrId: EncounterDef | string, language: Language = getLanguage()): EncounterDef {
  return localizeEncounterDef(
    typeof defOrId === "string" ? getEncounterDef(defOrId) : defOrId,
    language,
  );
}

function moveListForIntent(def: EnemyDef, enemy: EnemyState): { moves: EnemyMove[]; phase2: boolean } {
  const usePhase2 = Boolean(def.phase2Moves && enemy.phase === 2);
  return { moves: usePhase2 ? def.phase2Moves! : def.moves, phase2: usePhase2 };
}

/** Mirrors engine.ts's intent move selection, but uses the localized EnemyDef. */
function chooseIntentMove(def: EnemyDef, enemy: EnemyState, run: RunState): { move: EnemyMove; index: number } {
  // Corrupted Choir's special rotation (same rules as engine.ts).
  if (def.id === "corrupted-choir" && def.moves.length >= 2 && run.combat) {
    const choirs = run.combat.enemies.filter((e) => e.hp > 0 && e.defId === def.id);
    if (choirs.length > 0) {
      let useHarmony: boolean;
      if (choirs.length === 1) {
        useHarmony = true;
      } else {
        const harmonyPhase = (run.combat.enemyTurnsCompleted + 1) % 2 === 0;
        if (!harmonyPhase) {
          useHarmony = false;
        } else {
          const target = choirs.find((e) => !e.usedOnce.includes(1)) ?? choirs[0];
          useHarmony = target.uid === enemy.uid;
        }
      }
      const index = useHarmony ? 1 : 0;
      return { move: def.moves[index], index };
    }
  }

  const { moves } = moveListForIntent(def, enemy);
  const rawIndex = Math.min(Math.max(enemy.intentIndex, 0), moves.length - 1);
  const raw = moves[rawIndex];
  if (
    raw.requiresHpBelowPct !== undefined &&
    enemy.hp / enemy.maxHp > raw.requiresHpBelowPct &&
    raw.fallbackMove !== undefined &&
    moves[raw.fallbackMove]
  ) {
    return { move: moves[raw.fallbackMove], index: raw.fallbackMove };
  }
  const usedOnceSkip = (index: number): number => {
    if (!moves[index]?.once || !enemy.usedOnce.includes(index)) return index;
    for (let step = 1; step <= moves.length; step++) {
      const candidate = (index + step) % moves.length;
      if (!moves[candidate].once || !enemy.usedOnce.includes(candidate)) return candidate;
    }
    return index;
  };
  const index = usedOnceSkip(rawIndex);
  return { move: moves[index], index };
}

function englishIntentParts(
  move: EnemyMove,
  enemy: EnemyState,
  run: RunState,
  language: Language,
): { parts: string[]; details: string[] } {
  const playerStatuses = run.combat?.statuses ?? {
    strength: 0,
    dexterity: 0,
    thorns: 0,
    tempStrength: 0,
    vulnerable: 0,
    weak: 0,
    poison: 0,
    burn: 0,
  };
  const damage = move.damage ?? 0;
  const times = move.times ?? 1;
  const block = move.block ?? 0;
  const strength = move.strength ?? 0;
  const perHit =
    damage > 0
      ? computeAttackDamage(damage, enemy.statuses.strength, enemy.statuses.weak > 0, playerStatuses.vulnerable > 0)
      : 0;
  const parts: string[] = [];
  const details: string[] = [];

  if (damage > 0) {
    parts.push(`${perHit}${times > 1 ? `×${times}` : ""}`);
    details.push(
      times > 1
        ? `Deals ${perHit} damage ${times} times (${perHit * times} total).`
        : `Deals ${perHit} damage.`,
    );
  }
  if (block > 0) {
    parts.push(`Block ${block}`);
    details.push(`Gains ${block} Block.`);
  }
  if (strength > 0) {
    parts.push(`Strength +${strength}`);
    details.push(`Gains ${strength} Strength.`);
  }
  if (move.playerWeak) {
    parts.push(`Weak ${move.playerWeak} turns`);
    details.push(`Applies Weak for ${move.playerWeak} turns.`);
  }
  if (move.playerVulnerable) {
    parts.push(`Vulnerable ${move.playerVulnerable} turns`);
    details.push(`Applies Vulnerable for ${move.playerVulnerable} turns.`);
  }
  if (move.playerPoison) {
    parts.push(`Poison ${move.playerPoison}`);
    details.push(`Applies ${move.playerPoison} Poison.`);
  }
  if (move.playerBurn) {
    parts.push(`Burn ${move.playerBurn}`);
    details.push(`Applies ${move.playerBurn} Burn.`);
  }
  if (move.selfDamage) {
    parts.push(`Self-damage ${move.selfDamage}`);
    details.push(`Loses ${move.selfDamage} HP (ignores Block).`);
  }
  if (move.heal) {
    parts.push(`Heal ${move.heal}`);
    details.push(`Heals ${move.heal} HP.`);
  }
  if (move.allyStrength) {
    parts.push(`All allies +${move.allyStrength} Strength`);
    details.push(`All allies (including itself) gain ${move.allyStrength} Strength.`);
  }
  if (move.thorns) {
    parts.push(`Thorns ${move.thorns}`);
    details.push(`Gains ${move.thorns} Thorns.`);
  }
  if (move.stripPlayerBuffs) {
    parts.push("Steals Strength/Dexterity");
    details.push("Steals all of your Strength and Dexterity.");
  }
  if (move.halvePlayerResource) {
    parts.push("Class resource halved");
    details.push("Halves your current class resource (rounded down).");
  }
  for (const curse of move.addCursesToDiscard ?? []) {
    const curseName = getCardDefL(curse.defId, language).name;
    parts.push(`${curseName}×${curse.count}`);
    details.push(`Puts ${curse.count} ${curseName} into your discard pile.`);
  }
  if (move.stealGold) {
    parts.push(`Steal ${move.stealGold} Gold`);
    details.push(
      `If you have at least 5 Gold, steals ${move.stealGold} Gold (returned when this enemy is defeated).`,
    );
  }
  if (move.summon) {
    const summonedName = getEnemyDefL(move.summon.defId, language).name;
    const count = move.summon.count ?? 1;
    details.push(
      `Summons ${count} ${summonedName}${count === 1 ? "" : "s"} (max ${move.summon.maxCount} at once).` +
        (move.summon.fallbackDamage ? ` Deals ${move.summon.fallbackDamage} damage if it cannot summon.` : "") +
        (move.summon.fallbackBlock ? ` Gains ${move.summon.fallbackBlock} Block if it cannot summon.` : ""),
    );
  }
  return { parts, details };
}

function buildEnglishIntent(move: EnemyMove, enemy: EnemyState, run: RunState, language: Language): IntentInfo {
  const { parts, details } = englishIntentParts(move, enemy, run, language);
  const damage = move.damage ?? 0;
  const times = move.times ?? 1;
  const block = move.block ?? 0;
  const strength = move.strength ?? 0;
  const playerStatuses = run.combat?.statuses;
  const perHit =
    damage > 0
      ? computeAttackDamage(
          damage,
          enemy.statuses.strength,
          enemy.statuses.weak > 0,
          Boolean(playerStatuses?.vulnerable),
        )
      : 0;
  let summary: string;
  if (parts.length === 0) {
    summary = move.summon ? move.name : `${move.name}${damage > 0 ? ` ${perHit}` : ""}`;
  } else if (damage > 0 && block === 0 && strength === 0 && parts.length === 1) {
    summary = `${move.name} ${perHit}${times > 1 ? `×${times}` : ""}`;
  } else if (damage === 0 && block > 0 && strength === 0 && parts.length === 1) {
    summary = `${move.name} ${block}`;
  } else if (damage === 0 && block === 0 && strength > 0 && parts.length === 1) {
    summary = `${move.name} +${strength} Strength`;
  } else {
    summary = `${move.name} ${parts.join(" · ")}`;
  }
  return {
    moveIndex: 0,
    kind: move.kind,
    name: move.name,
    summary,
    detail: details.length > 0 ? details.join(" ") : `${move.name}.`,
  };
}

/**
 * Localized equivalent of engine.getIntentInfo(run, enemy). In Chinese mode it
 * delegates straight to the engine; in English mode it mirrors the same move
 * selection (including HP-threshold fallbacks, once-only moves, phase 2 and
 * the Corrupted Choir rotation) and formats the numbers in English.
 */
export function getIntentInfoL(run: RunState, enemy: EnemyState, language: Language = getLanguage()): IntentInfo {
  if (language === "zh") return getIntentInfo(run, enemy);
  const def = getEnemyDefL(enemy.defId, language);
  const { move, index } = chooseIntentMove(def, enemy, run);
  const info = buildEnglishIntent(move, enemy, run, language);
  return { ...info, moveIndex: index, name: move.name };
}

/* -------------------------------------------------------------------------- */
/* Events                                                                     */
/* -------------------------------------------------------------------------- */

export function localizeEventDef(def: EventDef, language: Language = getLanguage()): EventDef {
  if (language === "zh") return def;
  const tr = EVENT_EN[def.id];
  if (!tr) return def;
  return {
    ...def,
    title: tr.title,
    kicker: tr.kicker,
    text: tr.text,
    options: def.options.map((option) => {
      const o = tr.options[option.id];
      return o ? { ...option, label: o.label, detail: o.detail } : option;
    }),
  };
}

export function getEventDefL(defOrId: EventDef | string, language: Language = getLanguage()): EventDef {
  return localizeEventDef(typeof defOrId === "string" ? getEventDef(defOrId) : defOrId, language);
}

const EVENT_REASON_FIXED_EN: Record<string, string> = {
  没有可献上的药水: "event.disabled.noPotion",
  生命不足: "event.disabled.notEnoughHp",
  牌组为空: "event.disabled.emptyDeck",
  "没有可获得的对应稀有度卡牌": "event.disabled.noMatchingRarityCard",
  "金币不足，生命也不足以支付": "event.disabled.cannotPayGoldOrHp",
  没有可升级的牌: "event.disabled.nothingToUpgrade",
  牌组中没有诅咒牌: "event.disabled.noCurses",
  真名灰烬已集齐: "event.disabled.embersComplete",
  没有可复制的非诅咒牌: "event.disabled.nothingToCopy",
  没有可获得的遗物: "event.disabled.noRelic",
  "需要至少 1 件可交出的非初始遗物": "event.disabled.noSacrificeRelic",
};

/**
 * Translate the Chinese disabled-reason string produced by
 * engine.eventOptionDisabledReason without duplicating its rule checks.
 * Unknown strings fall back to Chinese so a new rule can never silently vanish.
 */
export function localizeEventDisabledReason(reason: string | null, language: Language = getLanguage()): string | null {
  if (!reason || language === "zh") return reason;
  const tf = (key: MessageKey, vars?: Record<string, string | number>) => tFor(language, key, vars);
  const fixedKey = EVENT_REASON_FIXED_EN[reason];
  if (fixedKey) return tf(fixedKey as MessageKey);

  let m = reason.match(/^本事件已押注 (\d+) 次$/);
  if (m) return tf("event.disabled.betsUsed", { count: m[1] });
  m = reason.match(/^金币不足（需要 (\d+)）$/);
  if (m) return tf("event.disabled.notEnoughGold", { amount: m[1] });
  m = reason.match(/^没有可获得的(普通|罕见|稀有)遗物$/);
  if (m) {
    const rarity = m[1] === "普通" ? "Common" : m[1] === "罕见" ? "Uncommon" : "Rare";
    return tf("event.disabled.noRelicOfRarity", { rarity });
  }
  m = reason.match(/^药水栏空位不足（需要 (\d+) 格）$/);
  if (m) return tf("event.disabled.noPotionSpace", { count: m[1] });
  m = reason.match(/^生命不足（需要大于 (\d+) 点生命）$/);
  if (m) return tf("event.disabled.notEnoughHpAbove", { amount: m[1] });
  m = reason.match(/^牌组中没有足够的牌（需要 (\d+) 张）$/);
  if (m) return tf("event.disabled.notEnoughCards", { count: m[1] });
  m = reason.match(/^药水不足（需要 (\d+) 瓶）$/);
  if (m) return tf("event.disabled.notEnoughPotions", { count: m[1] });
  m = reason.match(/^需要至少 (\d+) 件非初始遗物$/);
  if (m) return tf("event.disabled.needNonStarterRelics", { count: m[1] });
  m = reason.match(/^需要至少 (\d+) 枚真名灰烬$/);
  if (m) return tf("event.disabled.needTrueNameEmbers", { count: m[1] });
  return reason;
}

/** Localized disabled reason for an event option (null when the option is available). */
export function getEventOptionDisabledReason(
  option: EventOptionDef,
  run: RunState,
  language: Language = getLanguage(),
): string | null {
  return localizeEventDisabledReason(eventOptionDisabledReason(option, run), language);
}

/* -------------------------------------------------------------------------- */
/* Classes, acts, ascension, endings and map labels                           */
/* -------------------------------------------------------------------------- */

export function localizeClassDef(def: ClassDef, language: Language = getLanguage()): ClassDef {
  if (language === "zh") return def;
  const tr = CLASS_EN[def.id];
  return tr ? { ...def, ...tr } : def;
}

export function getClassDefL(defOrId: ClassDef | PlayerClass, language: Language = getLanguage()): ClassDef {
  const def = typeof defOrId === "string" ? CLASS_DEFS[defOrId] : defOrId;
  return localizeClassDef(def, language);
}

export function localizeActMeta(meta: ActMeta, language: Language = getLanguage()): ActMeta {
  if (language === "zh") return meta;
  const tr = ACT_EN[meta.act];
  return tr ? { ...meta, ...tr } : meta;
}

export function getActMetaL(act: number, language: Language = getLanguage()): ActMeta {
  return localizeActMeta(getActMeta(act), language);
}

/** Numbered ascension effects in the active language (0 → empty). */
export function getAscensionEffectsL(level: number, language: Language = getLanguage()): string[] {
  if (language === "zh") return getAscensionEffects(level);
  const max = normalizeAscension(level);
  const effects: string[] = [];
  for (let i = 1; i <= max; i++) effects.push(`${i}. ${ASCENSION_EN[i]}`);
  return effects;
}

export interface LocalizedEndingInfo {
  kicker: string;
  title: string;
  text: string;
  icon: string;
}

const ENDING_ICONS: Record<Ending, string> = {
  rekindle: "flame-claws",
  extinguish: "cursed-star",
  "new-oath": "knight-banner",
};

/** Localized {kicker,title,text,icon} for an ending (zh matches ResultScreen's ENDING_INFO). */
export function getEndingInfoL(ending: Ending, language: Language = getLanguage()): LocalizedEndingInfo {
  const key = (suffix: string) => tFor(language, `endingInfo.${ending}.${suffix}` as MessageKey);
  return { kicker: key("kicker"), title: key("title"), text: key("text"), icon: ENDING_ICONS[ending] };
}

export interface EndingChoiceId {
  id: Ending | "say-true-name";
  danger?: boolean;
}

/** Localized copy for an ending choice card. */
export function getEndingChoiceL(choice: EndingChoiceId, language: Language = getLanguage()): {
  label: string;
  detail: string;
  description: string;
} {
  return {
    label: tFor(language, `endingChoice.${choice.id}.label` as MessageKey),
    detail: tFor(language, `endingChoice.${choice.id}.detail` as MessageKey),
    description: tFor(language, `endingChoice.${choice.id}.description` as MessageKey),
  };
}

export function getNodeTypeLabel(type: NodeType): string {
  return t(`label.node.${type}` as MessageKey);
}

export function getNodeTypeLabels(): Record<NodeType, string> {
  return {
    battle: getNodeTypeLabel("battle"),
    event: getNodeTypeLabel("event"),
    elite: getNodeTypeLabel("elite"),
    shop: getNodeTypeLabel("shop"),
    rest: getNodeTypeLabel("rest"),
    treasure: getNodeTypeLabel("treasure"),
    boss: getNodeTypeLabel("boss"),
  };
}

/** Localized epithet for a boss portrait; falls back to the caller's Chinese text in zh mode. */
export function getBossEpithetL(defId: string, fallback: string, language: Language = getLanguage()): string {
  if (language === "zh") return fallback;
  return BOSS_EPITHET_EN[defId] ?? fallback;
}

/** Localized node type label for every node type (convenience for maps). */
export const NODE_TYPE_LABEL_I18N: Record<NodeType, MessageKey> = {
  battle: "label.node.battle",
  event: "label.node.event",
  elite: "label.node.elite",
  shop: "label.node.shop",
  rest: "label.node.rest",
  treasure: "label.node.treasure",
  boss: "label.node.boss",
};

// Re-exported so callers only need one import for content helpers.
export { ACT_META, CLASS_DEFS, getCardDef, getRelicDef, getPotionDef, getInscriptionDef, getEnemyDef, getEncounterDef, getEventDef };
