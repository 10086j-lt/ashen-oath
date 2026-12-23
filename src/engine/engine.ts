import { CARD_DEFS, NEUTRAL_CARD_IDS, getRewardPool, getCardCost, getCardDef, getCardLevel } from "./cards";
import { CLASS_DEFS, type PlayerClass } from "./classes";
import { ACT2_ELITE_ENCOUNTERS, ACT3_ELITE_ENCOUNTERS, ELITE_ENCOUNTERS, getEncounterDef } from "./encounters";
import { getEnemyDef } from "./enemies";
import { EVENT_FALLBACK_ID, EVENT_POOLS, eventOptionDisabledReason, getEventDef, isEventAvailable } from "./events";
import { INSCRIPTION_IDS, getInscriptionDef } from "./inscriptions";
import { getPathNodeIds, getSelectableNodeIds, generateActMap } from "./map";
import { POTION_IDS, POTION_SLOTS, getPotionDef, type PotionDef } from "./potions";
import { BOSS_RELIC_POOL, RELIC_DEFS, RELIC_RARITY_PRICE, TREASURE_RELIC_POOL, getRelicDef } from "./relics";
import { nextRandom, seedToRng, shuffleInPlace } from "./rng";
import {
  emptyStatuses,
  type ActMap,
  type BossRewardState,
  type CardClass,
  type CardDef,
  type CardInstance,
  type CardLevel,
  type CardRarity,
  type CombatState,
  type Effect,
  type EnemyDef,
  type EnemyMove,
  type EnemyState,
  type Ending,
  type IntentInfo,
  type PlayedPower,
  type RunState,
  type ShopCardOffer,
  type ShopPotionOffer,
  type ShopRelicOffer,
  type ShopState,
} from "./types";
import {
  getPotionDropChance,
  normalizeAscension,
  rollRewardRarity,
} from "./ascension";

export const PLAYER_MAX_HP = 75;
export const STARTING_ENERGY = 3;
export const HAND_LIMIT = 10;
export const BASE_DRAW = 5;
export const OATH_CAP = 3;
export const STARTER_RELIC = "tattered-banner";

const STARTER_DECK_DEF_IDS = [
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
];

export interface EngineOptions {
  seed?: number;
  startingHp?: number;
  /** 直通模式（测试/调试）：按顺序直接进入这些遭遇；省略则使用第一幕地图模式 */
  encounterIds?: string[];
  /** 测试/调试用：直接指定初始牌组；省略则使用骑士初始牌组 */
  deckDefIds?: string[];
  startingRelics?: string[];
  startingGold?: number;
  startingPotions?: string[];
  startingInscriptions?: string[];
  classId?: PlayerClass;
  /** 测试/调试用：从指定幕开始（默认第一幕） */
  startingAct?: 1 | 2 | 3;
  /** 是否已解锁第 3 组牌；默认 true（测试/旧调用），实际游戏由元进度决定 */
  thirdCardGroupUnlocked?: boolean;
  /** 进阶难度 0–20（默认 0；效果叠加） */
  ascension?: number;
  /** 每日试炼日期键（普通局省略） */
  dailyKey?: string | null;
  /** 测试/调试用：指定地图（省略则由种子生成当前幕地图） */
  map?: ActMap;
  /** 从存档快照恢复（会直接替换内部状态） */
  restore?: RunState;
}

/** 伤害公式：floor((base + 力量) × 虚弱 0.75 × 易伤 1.5) */
export function computeAttackDamage(base: number, strength: number, weak: boolean, vulnerable: boolean): number {
  const raw = Math.max(0, base + strength);
  const withWeak = weak ? raw * 0.75 : raw;
  const withVulnerable = vulnerable ? withWeak * 1.5 : withWeak;
  return Math.max(0, Math.floor(withVulnerable));
}

/** 手牌在当前战斗中的实际费用（含破誓之铭/决意之铭） */
export function getCombatCardCost(run: RunState, combat: CombatState, card: CardInstance): number {
  let cost = getCardCost(card);
  const def = getCardDef(card.defId);
  if (
    def.type === "attack" &&
    run.inscriptions.includes("oathbreak") &&
    !combat.inscriptionAttackDiscountUsed
  ) {
    cost = Math.max(0, cost - 1);
  }
  if (
    def.type === "power" &&
    run.inscriptions.includes("resolve") &&
    !combat.inscriptionPowerDiscountUsed
  ) {
    cost = Math.max(0, cost - 1);
  }
  return cost;
}

/** 商店价格倍率（目前仅贪灰之铭 +25%；向下取整） */
export function getShopPriceMultiplier(run: RunState): number {
  let multiplier = 1;
  if (run.inscriptions.includes("ashgreed")) multiplier += 0.25;
  if (run.ascension >= 15) multiplier += 0.25;
  return multiplier;
}

export function getShopPrice(run: RunState, base: number): number {
  return Math.floor(base * getShopPriceMultiplier(run));
}

export function getPotionCapacity(run: RunState): number {
  return POTION_SLOTS + (run.relics.includes("potion-belt") ? 1 : 0);
}

function movesForEnemy(def: EnemyDef, enemy: EnemyState): EnemyMove[] {
  if (def.phase2Moves && enemy.phase === 2) return def.phase2Moves;
  return def.moves;
}

/** 处理生命阈值条件招式（如堕落骑士的处决：生命≥50% 时改用盾撞） */
function resolvedMoveForEnemy(
  def: EnemyDef,
  enemy: EnemyState,
): { move: EnemyMove; index: number; rawIndex: number; isFallback: boolean } {
  const moves = movesForEnemy(def, enemy);
  const rawIndex = Math.min(Math.max(enemy.intentIndex, 0), moves.length - 1);
  const raw = moves[rawIndex];
  // 已使用过的一次性招式，跳过到下一个可用招式
  const usedOnceSkip = (index: number): number => {
    if (!moves[index]?.once || !enemy.usedOnce.includes(index)) return index;
    for (let step = 1; step <= moves.length; step++) {
      const candidate = (index + step) % moves.length;
      if (!moves[candidate].once || !enemy.usedOnce.includes(candidate)) return candidate;
    }
    return index;
  };
  if (
    raw.requiresHpBelowPct !== undefined &&
    enemy.hp / enemy.maxHp > raw.requiresHpBelowPct &&
    raw.fallbackMove !== undefined &&
    moves[raw.fallbackMove]
  ) {
    return { move: moves[raw.fallbackMove], index: raw.fallbackMove, rawIndex, isFallback: true };
  }
  const safeIndex = usedOnceSkip(rawIndex);
  return { move: moves[safeIndex], index: safeIndex, rawIndex, isFallback: safeIndex !== rawIndex };
}

/**
 * 腐化的圣歌队特殊选招：
 * - 只剩 1 只时，每回合使用「和声」；
 * - 多只时，每 2 个敌方回合由 1 只（优先尚未使用过和声的）使用「和声」，其余使用「音波」。
 */
function choirMoveFor(
  def: EnemyDef,
  enemy: EnemyState,
  combat: CombatState | null | undefined,
): { move: EnemyMove; index: number; rawIndex: number; isFallback: boolean } | null {
  if (def.id !== "corrupted-choir" || def.moves.length < 2 || !combat) return null;
  const choirs = combat.enemies.filter((e) => e.hp > 0 && e.defId === def.id);
  if (choirs.length === 0) return null;
  let useHarmony: boolean;
  if (choirs.length === 1) {
    useHarmony = true;
  } else {
    const harmonyPhase = (combat.enemyTurnsCompleted + 1) % 2 === 0;
    if (!harmonyPhase) {
      useHarmony = false;
    } else {
      const target = choirs.find((e) => !e.usedOnce.includes(1)) ?? choirs[0];
      useHarmony = target.uid === enemy.uid;
    }
  }
  const index = useHarmony ? 1 : 0;
  return { move: def.moves[index], index, rawIndex: index, isFallback: false };
}

/** 根据当前局面计算敌人意图的展示信息（含力量/虚弱/易伤修正） */
export function getIntentInfo(run: RunState, enemy: EnemyState): IntentInfo {
  const def = getEnemyDef(enemy.defId);
  const { move, index } = choirMoveFor(def, enemy, run.combat) ?? resolvedMoveForEnemy(def, enemy);
  const playerStatuses = run.combat?.statuses ?? emptyStatuses();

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
    details.push(`将造成 ${perHit} 点伤害${times > 1 ? `，共 ${times} 次（合计 ${perHit * times}）` : ""}`);
  }
  if (block > 0) {
    parts.push(`格挡 ${block}`);
    details.push(`将获得 ${block} 点格挡`);
  }
  if (strength > 0) {
    parts.push(`力量+${strength}`);
    details.push(`将获得 ${strength} 点力量`);
  }
  if (move.playerWeak) {
    parts.push(`虚弱 ${move.playerWeak} 回合`);
    details.push(`将施加虚弱（${move.playerWeak} 回合）`);
  }
  if (move.playerVulnerable) {
    parts.push(`易伤 ${move.playerVulnerable} 回合`);
    details.push(`将施加易伤（${move.playerVulnerable} 回合）`);
  }
  if (move.playerPoison) {
    parts.push(`中毒 ${move.playerPoison} 层`);
    details.push(`将施加 ${move.playerPoison} 层中毒`);
  }
  if (move.playerBurn) {
    parts.push(`灼烧 ${move.playerBurn} 层`);
    details.push(`将施加 ${move.playerBurn} 层灼烧`);
  }
  if (move.selfDamage) {
    parts.push(`自损 ${move.selfDamage}`);
    details.push(`自身将失去 ${move.selfDamage} 点生命（无视格挡）`);
  }
  if (move.heal) {
    parts.push(`回复 ${move.heal}`);
    details.push(`自身将回复 ${move.heal} 点生命`);
  }
  if (move.allyStrength) {
    parts.push(`全体力量+${move.allyStrength}`);
    details.push(`所有友方（含自身）将获得 ${move.allyStrength} 点力量`);
  }
  if (move.thorns) {
    parts.push(`荆棘 ${move.thorns}`);
    details.push(`自身将获得 ${move.thorns} 点荆棘`);
  }
  if (move.stripPlayerBuffs) {
    parts.push("夺走力量/敏捷");
    details.push("将夺走你全部力量与敏捷");
  }
  if (move.halvePlayerResource) {
    parts.push("职业资源减半");
    details.push("将把你当前的职业资源减半（向下取整）");
  }
  for (const curse of move.addCursesToDiscard ?? []) {
    const curseName = getCardDef(curse.defId).name;
    parts.push(`${curseName}×${curse.count}`);
    details.push(`将 ${curse.count} 张「${curseName}」置入你的弃牌堆`);
  }
  if (move.stealGold) {
    parts.push(`偷取 ${move.stealGold} 金币`);
    details.push(`若你有至少 5 金币，将偷取 ${move.stealGold} 金币（击败该敌人后归还）`);
  }
  if (move.summon) {
    const summonedName = getEnemyDef(move.summon.defId).name;
    const count = move.summon.count ?? 1;
    details.push(
      `召唤 ${count} 只${summonedName}（同种最多 ${move.summon.maxCount} 只）${
        move.summon.fallbackDamage ? `；无法召唤时造成 ${move.summon.fallbackDamage} 点伤害` : ""
      }${move.summon.fallbackBlock ? `；无法召唤时获得 ${move.summon.fallbackBlock} 点格挡` : ""}`,
    );
  }

  let summary: string;
  const noParts = parts.length === 0;
  if (noParts) summary = move.summon ? move.name : `${move.name}${damage > 0 ? ` ${perHit}` : ""}`;
  else if (damage > 0 && block === 0 && strength === 0 && parts.length === 1) {
    summary = `${move.name} ${perHit}${times > 1 ? `×${times}` : ""}`;
  } else if (damage === 0 && block > 0 && strength === 0 && parts.length === 1) summary = `${move.name} ${block}`;
  else if (damage === 0 && block === 0 && strength > 0 && parts.length === 1) summary = `${move.name} +${strength}力量`;
  else summary = `${move.name} ${parts.join(" · ")}`;

  return {
    moveIndex: index,
    kind: move.kind,
    name: move.name,
    summary,
    detail: details.length > 0 ? `${details.join("；")}。` : `${move.name}。`,
  };
}

export class GameEngine {
  private run: RunState;
  private mapOverride?: ActMap;

  constructor(options: EngineOptions = {}) {
    const seed = options.seed ?? Date.now() >>> 0;
    const classId = options.classId ?? "knight";
    const startingAct = options.startingAct ?? 1;
    const ascension = normalizeAscension(options.ascension ?? 0);
    const classDef = CLASS_DEFS[classId];
    const deckDefIds = options.deckDefIds ?? classDef.deckDefIds;
    const startingHp = options.startingHp ?? classDef.hp;
    const legacyEncounterIds = options.encounterIds ? [...options.encounterIds] : null;
    this.mapOverride = options.map ? structuredClone(options.map) : undefined;

    let uid = 0;
    const deck: CardInstance[] = deckDefIds.map((defId) => {
      if (!CARD_DEFS[defId]) throw new Error(`Unknown card def in deck: ${defId}`);
      return { uid: `c${uid++}`, defId, upgraded: false };
    });

    const startingRelics = options.startingRelics ?? [classDef.starterRelicId];
    for (const relicId of startingRelics) getRelicDef(relicId);
    const startingGold = options.startingGold ?? 99;
    const startingPotions = options.startingPotions ?? [];
    for (const potionId of startingPotions) getPotionDef(potionId);
    const startingInscriptions = options.startingInscriptions ?? [];
    for (const inscriptionId of startingInscriptions) getInscriptionDef(inscriptionId);
    if (new Set(startingInscriptions).size !== startingInscriptions.length) {
      throw new Error("Duplicate starting inscription");
    }
    let initialMaxHp = startingHp;
    for (const inscriptionId of startingInscriptions) {
      if (inscriptionId === "ascetic") initialMaxHp -= 8;
      if (inscriptionId === "bloodpact") initialMaxHp -= 15;
    }
    for (const relicId of startingRelics) {
      initialMaxHp += getRelicDef(relicId).maxHpOnAcquire ?? 0;
    }
    if (ascension >= 14) initialMaxHp = Math.floor(initialMaxHp * 0.9);
    initialMaxHp = Math.max(1, initialMaxHp);

    this.run = {
      seed,
      startedAt: Date.now(),
      rng: seedToRng(seed),
      nextUid: uid,
      phase: "title",
      classId,
      act: startingAct,
      thirdCardGroupUnlocked: options.thirdCardGroupUnlocked ?? true,
      ascension,
      dailyKey: options.dailyKey ?? null,
      encounterIndex: 0,
      encounterIds: legacyEncounterIds ?? [],
      map: null,
      currentNodeId: null,
      pathNodeIds: [],
      player: { hp: Math.min(startingHp, initialMaxHp), maxHp: initialMaxHp },
      gold: ascension >= 6 ? Math.max(0, startingGold - 25) : startingGold,
      potions: [...startingPotions],
      inscriptions: [...startingInscriptions],
      trueNameEmbers: 0,
      emberInscriptionUsed: false,
      removals: 0,
      deck,
      relics: [...startingRelics],
      combat: null,
      rewardOptions: null,
      rewardRelicId: null,
      treasureRelicId: null,
      treasureGold: 0,
      treasureCursed: false,
      treasureOpened: true,
      treasureNeutralCardId: null,
      treasureNeutralTaken: false,
      shop: null,
      currentEventId: null,
      eventsSeen: [],
      eventState: {},
      nextBattleEnemyStrength: 0,
      ending: null,
      hiddenBossDefeated: false,
      bossReward: null,
      stats: { fightsWon: 0, enemiesDefeated: 0, cardsPlayed: 0, damageDealt: 0, turns: 0 },
    };
    if (options.restore) {
      this.run = structuredClone(options.restore);
    }
  }

  snapshot(): RunState {
    return structuredClone(this.run);
  }

  startRun(): void {
    if (this.run.phase !== "title") throw new Error("Run already started");
    if (this.run.encounterIds.length > 0) {
      this.beginLegacyEncounter(0);
      return;
    }
    this.run.map = this.mapOverride
      ? structuredClone(this.mapOverride)
      : generateActMap(this.run, this.run.act, this.run.ascension);
    this.run.currentNodeId = null;
    this.run.pathNodeIds = [];
    if (this.run.ascension >= 10) this.addActCurse();
    this.run.phase = "map";
  }

  /** 进阶 10：进入新的一幕时向牌组加入 1 张随机诅咒 */
  private addActCurse(): void {
    const curseIds = ["greed", "burden", "remorse", "sluggish"];
    const defId = curseIds[Math.floor(nextRandom(this.run) * curseIds.length)];
    this.run.deck.push({ uid: `c${this.run.nextUid++}`, defId, upgraded: false });
  }

  /** 地图模式：进入一个可到达的节点 */
  enterNode(nodeId: string): void {
    if (this.run.phase !== "map" || !this.run.map) throw new Error("Not on map");
    const selectable = getSelectableNodeIds(this.run);
    if (!selectable.includes(nodeId)) throw new Error(`Node not reachable: ${nodeId}`);
    const node = this.run.map.nodes[nodeId];
    if (!node) throw new Error(`Unknown node: ${nodeId}`);
    // 旧存档没有 pathNodeIds：先按当前节点回溯出既有路径，再追加新节点（不触碰 RNG）。
    if (!Array.isArray(this.run.pathNodeIds)) {
      this.run.pathNodeIds = getPathNodeIds(this.run);
    }
    if (!this.run.pathNodeIds.includes(nodeId)) {
      this.run.pathNodeIds.push(nodeId);
    }
    this.run.currentNodeId = nodeId;

    if (node.type === "battle" || node.type === "elite" || node.type === "boss") {
      if (!node.encounterId) throw new Error(`Node has no encounter: ${nodeId}`);
      this.beginCombat(node.encounterId, nodeId, 0, node.type);
      return;
    }
    if (node.type === "rest") {
      this.run.phase = "rest";
      return;
    }
    if (node.type === "event") {
      this.beginEvent();
      return;
    }
    if (node.type === "shop") {
      this.beginShop();
      return;
    }
    // 宝箱：先判定 10% 诅咒宝箱；否则 70% 遗物 / 30% 金币（30–60）
    this.run.treasureRelicId = null;
    this.run.treasureGold = 0;
    this.run.treasureCursed = false;
    this.run.treasureOpened = true;
    this.run.treasureNeutralCardId = null;
    this.run.treasureNeutralTaken = false;
    const candidates = TREASURE_RELIC_POOL.filter((id) => !this.run.relics.includes(id));
    const roll = nextRandom(this.run);
    if (roll < 0.1 && candidates.length > 0) {
      this.run.treasureRelicId = candidates[Math.floor(nextRandom(this.run) * candidates.length)];
      this.run.treasureCursed = true;
      this.run.treasureOpened = false;
    } else {
      const kindRoll = nextRandom(this.run);
      if (kindRoll < 0.7 && candidates.length > 0) {
        this.run.treasureRelicId = this.grantRandomRelic();
      } else {
        this.run.treasureGold = this.randomInt(30, 60);
        this.run.gold += this.run.treasureGold;
      }
      // 普通宝箱的夹层另有一张可选中立牌；确定性选择不消耗本局 RNG
      this.run.treasureNeutralCardId = this.rollTreasureNeutralCard();
    }
    this.run.phase = "treasure";
  }

  /** 打开诅咒宝箱：获得预览中的遗物与一张「贪婪」 */
  openCursedTreasure(): void {
    if (this.run.phase !== "treasure") throw new Error("Not at a treasure");
    if (!this.run.treasureCursed || this.run.treasureOpened) throw new Error("No unopened cursed chest");
    const relicId = this.run.treasureRelicId;
    if (relicId && !this.run.relics.includes(relicId)) {
      this.run.relics.push(relicId);
      this.applyRelicAcquisition(relicId);
    }
    this.run.deck.push({ uid: `c${this.run.nextUid++}`, defId: "greed", upgraded: false });
    this.run.treasureOpened = true;
  }

  /** 收下普通宝箱夹层中的中立牌；不领取则随继续/放弃一并作废 */
  takeTreasureNeutralCard(): void {
    if (this.run.phase !== "treasure") throw new Error("Not at a treasure");
    const defId = this.run.treasureNeutralCardId;
    if (!defId || this.run.treasureNeutralTaken) throw new Error("No neutral treasure card to take");
    if (getCardDef(defId).classId !== "neutral") throw new Error(`Not a neutral card: ${defId}`);
    const owned = this.run.deck.filter((card) => card.defId === defId).length;
    if (owned >= 3) throw new Error("Cannot own more than 3 copies");
    this.run.deck.push({ uid: `c${this.run.nextUid++}`, defId, upgraded: false });
    this.run.treasureNeutralTaken = true;
  }

  /** 放弃诅咒宝箱（不获得遗物/诅咒） */
  abandonTreasure(): void {
    if (this.run.phase !== "treasure") throw new Error("Not at a treasure");
    this.run.treasureRelicId = null;
    this.run.treasureGold = 0;
    this.run.treasureCursed = false;
    this.run.treasureOpened = true;
    this.run.treasureNeutralCardId = null;
    this.run.treasureNeutralTaken = false;
    this.run.phase = "map";
  }

  restHeal(): void {
    if (this.run.phase !== "rest") throw new Error("Not at a rest site");
    const healMultiplier =
      (this.run.inscriptions.includes("ascetic") ? 1.4 : 1) * (this.run.ascension >= 5 ? 0.5 : 1);
    const heal = Math.floor(this.run.player.maxHp * 0.3 * healMultiplier);
    this.healPlayerAmount(heal);
    this.run.phase = "map";
  }

  restMeditate(): void {
    if (this.run.phase !== "rest") throw new Error("Not at a rest site");
    this.run.player.maxHp += 5;
    this.run.phase = "map";
  }

  restLeave(): void {
    if (this.run.phase !== "rest") throw new Error("Not at a rest site");
    this.run.phase = "map";
  }

  restUpgrade(cardUid: string): void {
    if (this.run.phase !== "rest") throw new Error("Not at a rest site");
    const card = this.run.deck.find((c) => c.uid === cardUid);
    if (!card) throw new Error(`Card not in deck: ${cardUid}`);
    if (card.upgraded) throw new Error("Card already upgraded");
    card.upgraded = true;
    if (this.run.relics.includes("bellows")) this.healPlayerAmount(5);
    this.run.phase = "map";
  }

  continueTreasure(): void {
    if (this.run.phase !== "treasure") throw new Error("Not at a treasure");
    if (this.run.treasureCursed && !this.run.treasureOpened) {
      throw new Error("Cursed chest must be opened or abandoned first");
    }
    this.run.treasureRelicId = null;
    this.run.treasureGold = 0;
    this.run.treasureCursed = false;
    this.run.treasureOpened = true;
    this.run.treasureNeutralCardId = null;
    this.run.treasureNeutralTaken = false;
    this.run.phase = "map";
  }

  leaveShop(): void {
    if (this.run.phase !== "shop") throw new Error("Not in shop");
    this.run.shop = null;
    this.run.phase = "map";
  }

  refreshShopCards(): void {
    if (this.run.phase !== "shop" || !this.run.shop) throw new Error("Not in shop");
    if (this.run.shop.refreshes >= 1) throw new Error("Shop cards can only be refreshed once");
    const refreshPrice = getShopPrice(this.run, 25);
    if (this.run.gold < refreshPrice) throw new Error("Not enough gold to refresh");
    this.run.gold -= refreshPrice;
    this.run.shop.cards = this.generateShopCards();
    this.run.shop.neutralCards = this.generateShopNeutralCards();
    this.run.shop.refreshes += 1;
  }

  buyShopCard(index: number): void {
    if (this.run.phase !== "shop" || !this.run.shop) throw new Error("Not in shop");
    const offer = this.run.shop.cards[index];
    if (!offer) throw new Error(`No shop card at index ${index}`);
    if (offer.sold) throw new Error("Card already sold");
    if (this.run.gold < offer.price) throw new Error("Not enough gold");
    const owned = this.run.deck.filter((c) => c.defId === offer.defId).length;
    if (owned >= 3) throw new Error("Cannot own more than 3 copies");
    this.run.gold -= offer.price;
    this.run.deck.push({ uid: `c${this.run.nextUid++}`, defId: offer.defId, upgraded: offer.upgraded });
    offer.sold = true;
  }

  buyShopNeutralCard(index: number): void {
    if (this.run.phase !== "shop" || !this.run.shop) throw new Error("Not in shop");
    const offers = this.run.shop.neutralCards ?? [];
    const offer = offers[index];
    if (!offer) throw new Error(`No neutral shop card at index: ${index}`);
    if (offer.sold) throw new Error("Card already sold");
    if (this.run.gold < offer.price) throw new Error("Not enough gold");
    const owned = this.run.deck.filter((c) => c.defId === offer.defId).length;
    if (owned >= 3) throw new Error("Cannot own more than 3 copies");
    this.run.gold -= offer.price;
    this.run.deck.push({ uid: `c${this.run.nextUid++}`, defId: offer.defId, upgraded: offer.upgraded });
    offer.sold = true;
  }

  buyShopRelic(index: number): void {
    if (this.run.phase !== "shop" || !this.run.shop) throw new Error("Not in shop");
    const offer = this.run.shop.relics[index];
    if (!offer) throw new Error(`No shop relic at index ${index}`);
    if (offer.sold) throw new Error("Relic already sold");
    if (this.run.gold < offer.price) throw new Error("Not enough gold");
    if (this.run.relics.includes(offer.relicId)) throw new Error("Relic already owned");
    this.run.gold -= offer.price;
    this.run.relics.push(offer.relicId);
    this.applyRelicAcquisition(offer.relicId);
    offer.sold = true;
  }

  buyShopPotion(index: number): void {
    if (this.run.phase !== "shop" || !this.run.shop) throw new Error("Not in shop");
    const offer = this.run.shop.potions[index];
    if (!offer) throw new Error(`No shop potion at index ${index}`);
    if (offer.sold) throw new Error("Potion already sold");
    if (this.run.gold < offer.price) throw new Error("Not enough gold");
    if (this.run.potions.length >= getPotionCapacity(this.run)) throw new Error("药水栏已满");
    this.run.gold -= offer.price;
    this.run.potions.push(offer.potionId);
    offer.sold = true;
  }

  buyShopRemove(cardUid: string): void {
    if (this.run.phase !== "shop" || !this.run.shop) throw new Error("Not in shop");
    if (this.run.shop.removalUsed) throw new Error("Removal service already used");
    const price = getShopPrice(this.run, 75 + 25 * this.run.removals);
    if (this.run.gold < price) throw new Error("Not enough gold");
    const index = this.run.deck.findIndex((c) => c.uid === cardUid);
    if (index < 0) throw new Error(`Card not in deck: ${cardUid}`);
    this.run.gold -= price;
    this.run.deck.splice(index, 1);
    this.run.removals += 1;
    this.run.shop.removalUsed = true;
  }

  /** 使用药水：不消耗能量；战斗外只能使用治疗药水 */
  usePotion(index: number, targetIndex?: number): void {
    const potionId = this.run.potions[index];
    if (!potionId) throw new Error("No potion in that slot");
    const def = getPotionDef(potionId);

    if (this.run.phase !== "combat") {
      if (def.kind !== "heal") throw new Error("战斗外只能使用治疗药水");
      this.healPlayerAmount(15);
      this.run.potions.splice(index, 1);
      return;
    }

    const combat = this.requireCombat();
    if (combat.outcome !== "ongoing") throw new Error("Combat is already over");
    const target = def.target === "enemy" ? this.getTargetEnemy(combat, targetIndex) : undefined;
    if (def.target === "enemy" && !target) throw new Error("This potion needs a living enemy target");
    this.applyPotionEffect(combat, def, target);
    this.run.potions.splice(index, 1);
    this.finishCombatIfNeeded(combat);
  }

  /** 事件选项结算；部分选项（移除牌）需要 cardUid */
  resolveEvent(optionId: string, cardUid?: string | string[], relicId?: string): void {
    if (this.run.phase !== "event" || !this.run.currentEventId) throw new Error("Not in event");
    const def = getEventDef(this.run.currentEventId);
    const option = def.options.find((o) => o.id === optionId);
    if (!option) throw new Error(`Unknown event option: ${optionId}`);
    const reason = eventOptionDisabledReason(option, this.run);
    if (reason) throw new Error(reason);
    const selectedCardUids = Array.isArray(cardUid) ? cardUid : cardUid ? [cardUid] : [];

    let leave = false;
    for (const effect of option.effects) {
      switch (effect.kind) {
        case "leave":
          leave = true;
          break;
        case "loseHp":
          this.run.player.hp -= effect.amount;
          break;
        case "healPct": {
          const heal = Math.floor(this.run.player.maxHp * effect.pct);
          this.healPlayerAmount(heal);
          break;
        }
        case "gainGold":
          this.run.gold += effect.amount;
          break;
        case "loseGold":
          this.run.gold = Math.max(0, this.run.gold - effect.amount);
          break;
        case "gainRelic":
          this.grantRandomRelic(effect.rarity);
          break;
        case "removeCard": {
          const uid = selectedCardUids[0];
          if (!uid) throw new Error("需要选择一张要移除的牌");
          const index = this.run.deck.findIndex((c) => c.uid === uid);
          if (index < 0) throw new Error(`Card not in deck: ${uid}`);
          this.run.deck.splice(index, 1);
          break;
        }
        case "gainCard":
          this.run.deck.push({ uid: `c${this.run.nextUid++}`, defId: effect.defId, upgraded: false });
          break;
        case "gainMaxHp":
          this.run.player.maxHp = Math.max(1, this.run.player.maxHp + effect.amount);
          this.run.player.hp = Math.min(this.run.player.hp, this.run.player.maxHp);
          break;
        case "gamble": {
          const roll = nextRandom(this.run);
          const used = this.run.eventState.gambles ?? 0;
          if (roll < 0.5) this.run.gold += effect.win;
          else this.run.gold -= effect.bet;
          this.run.eventState.gambles = used + 1;
          break;
        }
        case "potionToGold":
          if (this.run.potions.length < 1) throw new Error("没有可献上的药水");
          this.run.potions.shift();
          this.run.gold += effect.gold;
          break;
        case "gainPotions": {
          for (let i = 0; i < effect.count && this.run.potions.length < getPotionCapacity(this.run); i++) {
            this.run.potions.push(POTION_IDS[Math.floor(nextRandom(this.run) * POTION_IDS.length)]);
          }
          break;
        }
        case "loseHpPct": {
          const cost = Math.floor(this.run.player.hp * effect.pct);
          if (this.run.player.hp - cost <= 0) throw new Error("生命不足");
          this.run.player.hp -= cost;
          break;
        }
        case "startEliteBattle": {
          const elitePool =
            this.run.act === 3
              ? ACT3_ELITE_ENCOUNTERS
              : this.run.act === 2
                ? ACT2_ELITE_ENCOUNTERS
                : ELITE_ENCOUNTERS;
          const eliteId = elitePool[Math.floor(nextRandom(this.run) * elitePool.length)];
          this.run.currentEventId = null;
          this.run.eventState = {};
          this.beginCombat(eliteId, this.run.currentNodeId, 0, "elite");
          return;
        }
        case "trueNameEmber":
          if (!relicId) throw new Error("需要选择一件非初始遗物交出");
          if (relicId === "tattered-banner" || relicId === "cracked-orb" || relicId === "hunter-sigil") {
            throw new Error("初始遗物不能交出");
          }
          if (!this.run.relics.includes(relicId)) throw new Error(`Relic not owned: ${relicId}`);
          this.run.relics = this.run.relics.filter((id) => id !== relicId);
          this.run.trueNameEmbers = Math.min(3, this.run.trueNameEmbers + 1);
          break;
        case "gainRandomCard": {
          const counts = new Map<string, number>();
          for (const card of this.run.deck) counts.set(card.defId, (counts.get(card.defId) ?? 0) + 1);
          const candidates = getRewardPool(this.run.thirdCardGroupUnlocked).filter(
            (id) =>
              getCardDef(id).classId === this.run.classId &&
              getCardDef(id).rarity === effect.rarity &&
              (counts.get(id) ?? 0) < 3,
          );
          if (candidates.length === 0) throw new Error("没有可获得的对应稀有度卡牌");
          const defId = candidates[Math.floor(nextRandom(this.run) * candidates.length)];
          this.run.deck.push({ uid: `c${this.run.nextUid++}`, defId, upgraded: false });
          break;
        }
        case "loseGoldOrHp":
          if (this.run.gold >= effect.gold) this.run.gold -= effect.gold;
          else this.run.player.hp -= effect.hp;
          break;
        case "upgradeCard": {
          const uid = selectedCardUids[0];
          if (!uid) throw new Error("需要选择一张要升级的牌");
          const card = this.run.deck.find((c) => c.uid === uid);
          if (!card) throw new Error(`Card not in deck: ${uid}`);
          if (card.upgraded) throw new Error("Card already upgraded");
          card.upgraded = true;
          break;
        }
        case "copyCard": {
          const uid = selectedCardUids[0];
          if (!uid) throw new Error("需要选择一张要复制的牌");
          const card = this.run.deck.find((c) => c.uid === uid);
          if (!card) throw new Error(`Card not in deck: ${uid}`);
          if (getCardDef(card.defId).type === "curse") throw new Error("不能复制诅咒牌");
          this.run.deck.push({ uid: `c${this.run.nextUid++}`, defId: card.defId, upgraded: card.upgraded });
          break;
        }
        case "removeCards": {
          const count = effect.count;
          if (selectedCardUids.length !== count) {
            throw new Error(`需要选择 ${count} 张要移除的牌`);
          }
          const unique = new Set(selectedCardUids);
          if (unique.size !== count) throw new Error("不能重复选择同一张牌");
          const indices = selectedCardUids.map((uid) => this.run.deck.findIndex((card) => card.uid === uid));
          if (indices.some((index) => index < 0)) throw new Error("选择的牌不在牌组中");
          for (const index of indices.sort((a, b) => b - a)) this.run.deck.splice(index, 1);
          break;
        }
        case "gainBossRelic": {
          const candidates = BOSS_RELIC_POOL.filter((id) => !this.run.relics.includes(id));
          if (candidates.length > 0) {
            const relicId = candidates[Math.floor(nextRandom(this.run) * candidates.length)];
            this.run.relics.push(relicId);
            this.applyRelicAcquisition(relicId);
          } else {
            this.grantRandomRelic("rare");
          }
          break;
        }
        case "gainNeutralCard": {
          const counts = new Map<string, number>();
          for (const card of this.run.deck) counts.set(card.defId, (counts.get(card.defId) ?? 0) + 1);
          const candidates = NEUTRAL_CARD_IDS.filter((id) => (counts.get(id) ?? 0) < 3);
          if (candidates.length === 0) throw new Error("没有可获得的中立牌");
          const defId = candidates[Math.floor(nextRandom(this.run) * candidates.length)];
          this.run.deck.push({ uid: `c${this.run.nextUid++}`, defId, upgraded: false });
          break;
        }
        case "nextBattleEnemyStrength":
          this.run.nextBattleEnemyStrength += effect.amount;
          break;
        case "gainTrueNameEmber":
          this.run.trueNameEmbers = Math.min(3, this.run.trueNameEmbers + 1);
          break;
        case "removeAllCurses": {
          const curses = this.run.deck.filter((card) => getCardDef(card.defId).type === "curse");
          if (curses.length === 0) throw new Error("牌组中没有诅咒牌");
          if (this.run.player.hp <= curses.length * effect.hpPerCurse) throw new Error("生命不足");
          this.run.deck = this.run.deck.filter((card) => getCardDef(card.defId).type !== "curse");
          this.run.player.hp -= curses.length * effect.hpPerCurse;
          break;
        }
      }
    }
    if (!option.stayInEvent || leave) {
      this.run.currentEventId = null;
      this.run.eventState = {};
      this.run.phase = "map";
    }
  }

  playCard(cardUid: string, targetIndex?: number): void {
    const combat = this.requireCombat();
    if (combat.outcome !== "ongoing") throw new Error("Combat is already over");

    const handIndex = combat.hand.findIndex((c) => c.uid === cardUid);
    if (handIndex < 0) throw new Error(`Card not in hand: ${cardUid}`);
    const card = combat.hand[handIndex];
    const def = getCardDef(card.defId);
    const level = getCardLevel(card.defId, card.upgraded);
    const cost = getCombatCardCost(this.run, combat, card);

    if (def.unplayable) throw new Error("This card cannot be played");
    if (combat.energy < cost) throw new Error("Not enough energy");
    if (def.minResource !== undefined) {
      const current =
        this.run.classId === "knight"
          ? combat.oath
          : this.run.classId === "witch"
            ? combat.arcane
            : combat.comboPoints;
      if (current < def.minResource) throw new Error("Not enough class resource");
    }
    if (def.target === "enemy") {
      const target = this.getTargetEnemy(combat, targetIndex);
      if (!target) throw new Error("This card needs a living enemy target");
    }

    // 支付费用、离手
    combat.energy -= cost;
    combat.hand.splice(handIndex, 1);
    if (def.type === "attack" && this.run.inscriptions.includes("oathbreak") && !combat.inscriptionAttackDiscountUsed) {
      combat.inscriptionAttackDiscountUsed = true;
    }
    if (def.type === "power" && this.run.inscriptions.includes("resolve") && !combat.inscriptionPowerDiscountUsed) {
      combat.inscriptionPowerDiscountUsed = true;
    }
    this.run.stats.cardsPlayed += 1;
    this.pushLog(combat, `打出「${def.name}${card.upgraded ? "+" : ""}」`);

    if (def.type === "attack" && combat.attacksPlayedThisTurn === 0 && this.run.relics.includes("awakened-ember")) {
      this.pushLog(combat, "苏醒的余烬：本回合第一张攻击牌，获得 2 点格挡");
      this.gainPlayerBlock(combat, 2);
    }
    if (def.type === "skill" && combat.skillsPlayedThisTurn === 0 && this.run.relics.includes("prayer-beads")) {
      this.pushLog(combat, "祈祷念珠：本回合第一张技能牌，获得 2 点格挡");
      this.gainPlayerBlock(combat, 2);
    }

    if (def.type === "attack") {
      combat.nextAttackBonusForCard = combat.nextAttackBonus;
      combat.nextAttackBonus = 0;
      combat.nextAttackBonusApplied = false;
    }

    // 按牌面顺序结算效果
    for (const effect of level.effects) {
      this.resolveEffect(combat, def, level, effect, targetIndex);
      if (this.run.player.hp <= 0 || combat.enemies.every((e) => e.hp <= 0)) break;
    }

    // 攻击牌与「战意」
    if (def.type === "attack" && combat.powers.warSpirit > 0) {
      this.gainPlayerBlock(combat, combat.powers.warSpirit);
      this.pushLog(combat, `战意：获得 ${combat.powers.warSpirit} 点格挡`);
    }

    if (def.type === "attack") {
      combat.attacksPlayedThisTurn += 1;
      if (
        this.run.classId === "ranger" &&
        this.run.player.hp > 0 &&
        combat.enemies.some((e) => e.hp > 0)
      ) {
        combat.comboCount += 1;
        if (combat.comboCount >= 3) {
          combat.comboCount = 0;
          const gained = this.gainComboPoints(combat, 1);
          if (gained > 0) this.pushLog(combat, `连击点 +1（当前 ${combat.comboPoints}）`);
        }
      }
      combat.nextAttackBonusForCard = 0;
      combat.nextAttackBonusApplied = true;
    }
    if (def.type === "skill") combat.skillsPlayedThisTurn += 1;

    // 去向
    if (def.type !== "power") {
      if (def.exhaust) combat.exhaustPile.push(card);
      else combat.discardPile.push(card);
    }

    this.finishCombatIfNeeded(combat);
  }

  endTurn(): void {
    const combat = this.requireCombat();
    if (combat.outcome !== "ongoing") throw new Error("Combat is already over");

    this.pushLog(combat, "结束回合");

    const endTurnCurses = combat.hand.filter((card) => getCardDef(card.defId).type === "curse");

    // 1. 弃置手牌（带“保留”关键字的牌留在手中）
    const retained = combat.hand.filter((card) => getCardDef(card.defId).retain);
    for (const card of combat.hand) {
      if (!getCardDef(card.defId).retain) combat.discardPile.push(card);
    }
    combat.hand = retained;

    // 2. 玩家灼烧
    if (combat.statuses.burn > 0) {
      const burn = combat.statuses.burn;
      this.pushLog(combat, `灼烧发作：失去 ${burn} 点生命`);
      this.losePlayerHp(combat, burn);
      combat.statuses.burn -= 1;
      if (this.run.player.hp <= 0) {
        this.finishCombatIfNeeded(combat);
        return;
      }
    }

    // 3. 玩家减益持续时间 -1
    if (combat.statuses.vulnerable > 0) combat.statuses.vulnerable -= 1;
    if (combat.statuses.weak > 0) combat.statuses.weak -= 1;

    // 4. 临时力量在回合结束时消失
    combat.statuses.tempStrength = 0;

    // 4b. 回合结束效果：仍在手牌中的诅咒（在灼烧与减益衰减后结算）
    if (this.triggerEndTurnCurses(combat, endTurnCurses)) {
      this.finishCombatIfNeeded(combat);
      return;
    }
    if (this.run.relics.includes("eternal-wick")) {
      this.pushLog(combat, "永燃灯芯：失去 2 点生命");
      this.losePlayerHp(combat, 2);
      if (this.run.player.hp <= 0) {
        this.finishCombatIfNeeded(combat);
        return;
      }
    }

    // 5. 敌方回合
    combat.damageTakenThisEnemyPhase = 0;
    const choirHarmonyUsers: EnemyState[] = [];
    const actingEnemies = [...combat.enemies];
    for (const enemy of actingEnemies) {
      if (this.run.player.hp <= 0) break;
      if (enemy.hp <= 0) continue;

      enemy.block = 0;

      // 敌人中毒（在行动前结算）
      if (enemy.statuses.poison > 0) {
        const poison = enemy.statuses.poison;
        enemy.hp = Math.max(0, enemy.hp - poison);
        enemy.statuses.poison -= 1;
        this.pushLog(combat, `${enemy.name} 受到 ${poison} 点中毒伤害`);
        if (enemy.hp <= 0) {
          this.pushLog(combat, `${enemy.name} 被击败`);
          this.handleEnemyDefeated(combat, enemy);
          continue;
        }
        this.maybeAdvanceEnemyPhase(combat, enemy);
      }

      const def = getEnemyDef(enemy.defId);
      // 阶段 2 被动（如伪王的「不焚」、初誓之影的「不灭初誓」）
      if (enemy.phase === 2) {
        if ((def.phase2TurnStartBlock ?? 0) > 0) {
          enemy.block += def.phase2TurnStartBlock ?? 0;
          this.pushLog(combat, `${enemy.name} 的被动生效：获得 ${def.phase2TurnStartBlock} 点格挡`);
        }
        const passiveStrength = def.phase2TurnStartStrength;
        if (passiveStrength) {
          if (enemy.statuses.strength < passiveStrength.max) {
            const gain = Math.min(passiveStrength.amount, passiveStrength.max - enemy.statuses.strength);
            enemy.statuses.strength += gain;
            this.pushLog(combat, `${enemy.name} 的被动生效：获得 ${gain} 点力量`);
          }
        }
      }
      const { move, index: moveIndex, rawIndex, isFallback } =
        choirMoveFor(def, enemy, combat) ?? resolvedMoveForEnemy(def, enemy);

      // 召唤（无法召唤时改为 fallbackDamage 攻击）
      if (move.summon) {
        const summoned = this.summonEnemies(combat, move.summon);
        if (summoned > 0) {
          this.pushLog(
            combat,
            `${enemy.name} 使用「${move.name}」，召唤了 ${summoned} 只${getEnemyDef(move.summon.defId).name}`,
          );
        } else if ((move.summon.fallbackBlock ?? 0) > 0) {
          enemy.block += move.summon.fallbackBlock ?? 0;
          this.pushLog(
            combat,
            `${enemy.name} 使用「${move.name}」（场上有同类召唤物，改为获得 ${move.summon.fallbackBlock} 点格挡）`,
          );
        } else if ((move.summon.fallbackDamage ?? 0) > 0) {
          this.pushLog(combat, `${enemy.name} 使用「${move.name}」（无法召唤，改为攻击）`);
          const dmg = this.enemyDamageAfterInscriptions(
            combat,
            computeAttackDamage(
              move.summon.fallbackDamage ?? 0,
              enemy.statuses.strength,
              enemy.statuses.weak > 0,
              combat.statuses.vulnerable > 0,
            ),
          );
          this.damagePlayerFromEnemy(combat, dmg);
          if (this.run.player.hp > 0 && enemy.hp > 0 && combat.statuses.thorns > 0) {
            this.pushLog(combat, `你的荆棘反弹 ${combat.statuses.thorns} 点伤害`);
            this.damageEnemyRaw(combat, enemy, combat.statuses.thorns);
          }
        }
      }

      // 攻击
      if ((move.damage ?? 0) > 0) {
        const times = move.times ?? 1;
        for (let hit = 0; hit < times; hit++) {
          if (this.run.player.hp <= 0 || enemy.hp <= 0) break;
          const dmg = this.enemyDamageAfterInscriptions(
            combat,
            computeAttackDamage(
              move.damage ?? 0,
              enemy.statuses.strength,
              enemy.statuses.weak > 0,
              combat.statuses.vulnerable > 0,
            ),
          );
          this.pushLog(combat, `${enemy.name} 使用「${move.name}」`);
          this.damagePlayerFromEnemy(combat, dmg);
          // 玩家荆棘：每段攻击伤害结算后反弹（玩家被击败则不触发）
          if (this.run.player.hp > 0 && enemy.hp > 0 && combat.statuses.thorns > 0) {
            const thorns = combat.statuses.thorns;
            this.pushLog(combat, `你的荆棘反弹 ${thorns} 点伤害`);
            this.damageEnemyRaw(combat, enemy, thorns);
          }
        }
      }
      if (this.run.player.hp <= 0) break;
      if (enemy.hp <= 0) continue;

      // 格挡
      if ((move.block ?? 0) > 0) {
        enemy.block += move.block ?? 0;
        this.pushLog(combat, `${enemy.name} 使用「${move.name}」，获得 ${move.block} 点格挡`);
      }

      // 强化
      if ((move.strength ?? 0) > 0) {
        enemy.statuses.strength += move.strength ?? 0;
        this.pushLog(combat, `${enemy.name} 使用「${move.name}」，获得 ${move.strength} 点力量`);
      }

      // 自身失去生命（自鞭等，无视格挡）
      if ((move.selfDamage ?? 0) > 0) {
        enemy.hp = Math.max(0, enemy.hp - (move.selfDamage ?? 0));
        this.pushLog(combat, `${enemy.name} 使用「${move.name}」，失去 ${move.selfDamage} 点生命`);
        if (enemy.hp <= 0) {
          this.pushLog(combat, `${enemy.name} 被击败`);
          this.handleEnemyDefeated(combat, enemy);
          continue;
        }
      }

      // 自身回复生命
      if ((move.heal ?? 0) > 0 && enemy.hp > 0) {
        const healed = Math.min(enemy.maxHp, enemy.hp + (move.heal ?? 0)) - enemy.hp;
        if (healed > 0) {
          enemy.hp += healed;
          this.pushLog(combat, `${enemy.name} 使用「${move.name}」，回复 ${healed} 点生命`);
        }
      }

      // 所有友方（含自身）获得力量
      if ((move.allyStrength ?? 0) > 0) {
        for (const ally of combat.enemies) {
          if (ally.hp > 0) ally.statuses.strength += move.allyStrength ?? 0;
        }
        this.pushLog(combat, `${enemy.name} 使用「${move.name}」，所有友方获得 ${move.allyStrength} 点力量`);
      }

      // 自身获得荆棘
      if ((move.thorns ?? 0) > 0) {
        enemy.statuses.thorns += move.thorns ?? 0;
        this.pushLog(combat, `${enemy.name} 使用「${move.name}」，获得 ${move.thorns} 点荆棘`);
      }

      // 玩家失去所有力量与敏捷（篡夺）
      if (move.stripPlayerBuffs) {
        combat.statuses.strength = 0;
        combat.statuses.dexterity = 0;
        combat.statuses.tempStrength = 0;
        this.pushLog(combat, `${enemy.name} 使用「${move.name}」，夺走了你全部力量与敏捷`);
      }

      // 玩家职业资源减半（夺誓）
      if (move.halvePlayerResource) {
        if (this.run.classId === "knight") {
          const before = combat.oath;
          combat.oath = Math.floor(combat.oath / 2);
          this.pushLog(combat, `${enemy.name} 使用「${move.name}」，你的誓约从 ${before} 减半为 ${combat.oath}`);
        } else if (this.run.classId === "witch") {
          const before = combat.arcane;
          combat.arcane = Math.floor(combat.arcane / 2);
          this.pushLog(combat, `${enemy.name} 使用「${move.name}」，你的奥能从 ${before} 减半为 ${combat.arcane}`);
        } else {
          const before = combat.comboPoints;
          combat.comboPoints = Math.floor(combat.comboPoints / 2);
          this.pushLog(combat, `${enemy.name} 使用「${move.name}」，你的连击点从 ${before} 减半为 ${combat.comboPoints}`);
        }
      }

      // 施加负面状态
      if ((move.playerWeak ?? 0) > 0) {
        const applied = this.addPlayerDebuff(combat, "weak", move.playerWeak ?? 0);
        if (applied) this.pushLog(combat, `${enemy.name} 使用「${move.name}」，施加虚弱（${move.playerWeak} 回合）`);
      }
      if ((move.playerVulnerable ?? 0) > 0) {
        const applied = this.addPlayerDebuff(combat, "vulnerable", move.playerVulnerable ?? 0);
        if (applied) this.pushLog(combat, `${enemy.name} 使用「${move.name}」，施加易伤（${move.playerVulnerable} 回合）`);
      }
      if ((move.playerPoison ?? 0) > 0) {
        const applied = this.addPlayerDebuff(combat, "poison", move.playerPoison ?? 0);
        if (applied) this.pushLog(combat, `${enemy.name} 使用「${move.name}」，施加 ${move.playerPoison} 层中毒`);
      }
      if ((move.playerBurn ?? 0) > 0) {
        const applied = this.addPlayerDebuff(combat, "burn", move.playerBurn ?? 0);
        if (applied) this.pushLog(combat, `${enemy.name} 使用「${move.name}」，施加 ${move.playerBurn} 层灼烧`);
      }

      // 将诅咒牌置入玩家弃牌堆
      for (const curse of move.addCursesToDiscard ?? []) {
        for (let i = 0; i < curse.count; i++) {
          combat.discardPile.push({ uid: `c${this.run.nextUid++}`, defId: curse.defId, upgraded: false });
        }
        this.pushLog(
          combat,
          `${enemy.name} 使用「${move.name}」，将 ${curse.count} 张「${getCardDef(curse.defId).name}」置入你的弃牌堆`,
        );
      }

      // 偷取金币（玩家金币不少于 5 时偷取，敌人死亡时归还）
      if ((move.stealGold ?? 0) > 0 && this.run.player.hp > 0 && this.run.gold >= 5) {
        const amount = Math.min(move.stealGold ?? 0, this.run.gold);
        this.run.gold -= amount;
        enemy.stolenGold += amount;
        this.pushLog(combat, `${enemy.name} 偷走了 ${amount} 金币（击败它可归还）`);
      }

      enemy.acts += 1;
      if (def.id === "corrupted-choir" && moveIndex === 1) choirHarmonyUsers.push(enemy);
      if (move.once && !isFallback) {
        if (!enemy.usedOnce.includes(rawIndex)) enemy.usedOnce.push(rawIndex);
      }

      if (enemy.hp > 0) {
        // 敌方回合结束：灼烧、减益衰减、选择下一意图
        if (enemy.statuses.burn > 0) {
          const burn = enemy.statuses.burn;
          enemy.hp = Math.max(0, enemy.hp - burn);
          enemy.statuses.burn -= 1;
          this.pushLog(combat, `${enemy.name} 受到 ${burn} 点灼烧伤害`);
          if (enemy.hp <= 0) {
            this.pushLog(combat, `${enemy.name} 被击败`);
            this.handleEnemyDefeated(combat, enemy);
          } else this.maybeAdvanceEnemyPhase(combat, enemy);
        }
        if (enemy.hp > 0 && combat.powers.corruptBlood > 0 && enemy.statuses.poison > 0) {
          const extra = enemy.statuses.poison;
          enemy.hp = Math.max(0, enemy.hp - extra);
          this.pushLog(combat, `腐化之血：${enemy.name} 额外受到 ${extra} 点中毒伤害`);
          if (enemy.hp <= 0) {
            this.pushLog(combat, `${enemy.name} 被击败`);
            this.handleEnemyDefeated(combat, enemy);
          }
        }
        if (enemy.hp > 0) {
          if (enemy.statuses.vulnerable > 0) enemy.statuses.vulnerable -= 1;
          if (enemy.statuses.weak > 0) enemy.statuses.weak -= 1;
          enemy.intentIndex = this.advanceEnemyIntent(enemy, def);
        }
      }
    }

    if (this.run.player.hp <= 0) {
      this.finishCombatIfNeeded(combat);
      return;
    }
    if (combat.enemies.every((e) => e.hp <= 0)) {
      this.finishCombatIfNeeded(combat);
      return;
    }

    // 和声使用者在本轮敌方行动全部结束后再标记，避免同一轮多只圣歌队连续选到和声
    for (const choir of choirHarmonyUsers) {
      if (choir.hp > 0 && !choir.usedOnce.includes(1)) choir.usedOnce.push(1);
    }
    combat.lastEnemyTurnDamage = combat.damageTakenThisEnemyPhase;
    combat.enemyTurnsCompleted += 1;
    combat.damageTakenThisEnemyPhase = 0;
    this.startPlayerTurn(false);
  }

  chooseReward(defId: string | null): void {
    if (this.run.phase !== "reward") throw new Error("Not in reward phase");
    if (defId !== null) {
      if (!this.run.rewardOptions || !this.run.rewardOptions.includes(defId)) {
        throw new Error(`Reward not offered: ${defId}`);
      }
      this.run.deck.push({ uid: `c${this.run.nextUid++}`, defId, upgraded: false });
    } else {
      // 跳过卡牌奖励：+5 金币（终版设计 §2.7）
      this.run.gold += 5;
    }
    this.run.rewardOptions = null;
    this.run.rewardRelicId = null;

    if (this.run.encounterIds.length > 0) {
      this.beginLegacyEncounter(this.run.encounterIndex + 1);
    } else {
      this.run.phase = "map";
    }
  }

  chooseBossRewardCard(defId: string): void {
    if (this.run.phase !== "boss-reward" || !this.run.bossReward) throw new Error("Not in boss reward");
    const reward = this.run.bossReward;
    if (reward.cardChosen !== null) throw new Error("Boss card already chosen");
    if (!reward.cardOptions.includes(defId)) throw new Error(`Boss card not offered: ${defId}`);
    const owned = this.run.deck.filter((c) => c.defId === defId).length;
    if (owned >= 3) throw new Error("Cannot own more than 3 copies");
    this.run.deck.push({ uid: `c${this.run.nextUid++}`, defId, upgraded: false });
    reward.cardChosen = defId;
    this.checkBossRewardCompletion();
  }

  chooseBossRewardRelic(relicId: string): void {
    if (this.run.phase !== "boss-reward" || !this.run.bossReward) throw new Error("Not in boss reward");
    const reward = this.run.bossReward;
    if (reward.relicChosen !== null) throw new Error("Boss relic already chosen");
    if (!reward.relicOptions.includes(relicId)) throw new Error(`Boss relic not offered: ${relicId}`);
    if (this.run.relics.includes(relicId)) throw new Error("Relic already owned");
    this.run.relics.push(relicId);
    this.applyRelicAcquisition(relicId);
    reward.relicChosen = relicId;
    this.checkBossRewardCompletion();
  }

  chooseBossRewardInscription(inscriptionId: string): void {
    if (this.run.phase !== "boss-reward" || !this.run.bossReward) throw new Error("Not in boss reward");
    const reward = this.run.bossReward;
    if (reward.inscriptionChosen !== null) throw new Error("Inscription already chosen");
    if (!reward.inscriptionOptions.includes(inscriptionId)) {
      throw new Error(`Inscription not offered: ${inscriptionId}`);
    }
    if (this.run.inscriptions.includes(inscriptionId)) throw new Error("Inscription already owned");
    this.run.inscriptions.push(inscriptionId);
    this.applyInscriptionAcquisition(inscriptionId);
    reward.inscriptionChosen = inscriptionId;
    this.checkBossRewardCompletion();
  }

  /** 结局选择页：选择重燃/熄灭；击败隐藏 Boss 后才可选择新誓 */
  chooseEnding(ending: Ending): void {
    if (this.run.phase !== "ending") throw new Error("Not at ending choice");
    if (ending === "new-oath" && !this.run.hiddenBossDefeated) {
      throw new Error("新誓需要在击败初誓之影后选择");
    }
    if (ending !== "rekindle" && ending !== "extinguish" && ending !== "new-oath") {
      throw new Error(`Unknown ending: ${ending}`);
    }
    this.run.ending = ending;
    this.run.phase = "victory";
  }

  /** 结局选择页：持有 3 枚真名灰烬时说出真名——回复全部生命并进入隐藏终局战 */
  sayTrueName(): void {
    if (this.run.phase !== "ending") throw new Error("Not at ending choice");
    if (this.run.hiddenBossDefeated) throw new Error("初誓之影已被击败");
    if (this.run.trueNameEmbers < 3) throw new Error("需要集齐 3 枚真名灰烬");
    this.run.ending = null;
    this.run.hiddenBossDefeated = false;
    this.healPlayerAmount(this.run.player.maxHp);
    this.beginCombat("boss-oathshade", null, 0, "boss");
  }

  // ---------------------------------------------------------------------------
  // 内部流程
  // ---------------------------------------------------------------------------

  private requireCombat(): CombatState {
    if (!this.run.combat || this.run.phase !== "combat") throw new Error("Not in combat");
    return this.run.combat;
  }

  private createEnemy(defId: string, hp?: number): EnemyState {
    const def = getEnemyDef(defId);
    const maxHp = hp ?? def.maxHp;
    const enemy: EnemyState = {
      uid: `e${this.run.nextUid++}`,
      defId: def.id,
      name: def.name,
      icon: def.icon,
      hp: maxHp,
      maxHp,
      block: 0,
      statuses: emptyStatuses(),
      intentIndex: 0,
      acts: 0,
      lastMoves: [],
      phase: 1,
      usedOnce: [],
      stolenGold: 0,
    };
    enemy.intentIndex = this.chooseInitialIntent(enemy, def);
    return enemy;
  }

  private beginLegacyEncounter(index: number): void {
    const encounterId = this.run.encounterIds[index];
    if (!encounterId) throw new Error(`No encounter at index ${index}`);
    this.beginCombat(encounterId, null, index, "battle");
    this.run.encounterIndex = index;
  }

  private beginCombat(
    encounterId: string,
    nodeId: string | null,
    legacyIndex: number,
    kindOverride?: "battle" | "elite" | "boss",
  ): void {
    const encounter = getEncounterDef(encounterId);
    const drawPile = shuffleInPlace(this.run, this.run.deck.map((card) => ({ ...card })));
    const mapNode = nodeId && this.run.map ? this.run.map.nodes[nodeId] : null;
    const encounterKind =
      kindOverride ?? (mapNode?.type === "elite" ? "elite" : mapNode?.type === "boss" ? "boss" : "battle");

    const combat: CombatState = {
      encounterId,
      nodeId,
      encounterKind,
      encounterIndex: legacyIndex,
      turn: 0,
      enemies: [],
      drawPile,
      hand: [],
      discardPile: [],
      exhaustPile: [],
      energy: STARTING_ENERGY,
      maxEnergy: STARTING_ENERGY,
      block: 0,
      statuses: emptyStatuses(),
      oath: 0,
      arcane: 0,
      maxArcane: 5,
      comboPoints: 0,
      maxComboPoints: 3,
      comboCount: 0,
      attacksPlayedThisTurn: 0,
      skillsPlayedThisTurn: 0,
      nextAttackBonus: 0,
      nextAttackBonusForCard: 0,
      nextAttackBonusApplied: false,
      arcaneGainedThisTurn: 0,
      arcaneConsumedThisTurn: 0,
      firstPoisonApplied: false,
      drawPenaltyNextTurn: 0,
      inscriptionAttackDiscountUsed: false,
      inscriptionPowerDiscountUsed: false,
      censerUsed: false,
      immortalHeartUsed: false,
      powers: {
        warSpirit: 0,
        indomitable: 0,
        toughness: 0,
        strengthDecay: 0,
        oathShield: 0,
        elementalAttunement: 0,
        arcaneFocus2: 0,
        arcaneFocus1: 0,
        arcaneWard: 0,
        eternalFrost: 0,
        elementalIncarnation: 0,
        hunterInstinct: 0,
        tracker: 0,
        thousandShadows: 0,
        corruptBlood: 0,
      },
      powersPlayed: [],
      log: [],
      damageTakenThisEnemyPhase: 0,
      lastEnemyTurnDamage: 0,
      enemyTurnsCompleted: 0,
      outcome: "ongoing",
    };

    combat.enemies = encounter.enemies.map((spec) => this.createEnemy(spec.defId, spec.hp));
    this.applyAscensionCombatScaling(combat);
    if (this.run.nextBattleEnemyStrength > 0) {
      const bonus = this.run.nextBattleEnemyStrength;
      for (const enemy of combat.enemies) enemy.statuses.strength += bonus;
      this.pushLog(combat, `上一场事件的影响：所有敌人获得 ${bonus} 点力量`);
      this.run.nextBattleEnemyStrength = 0;
    }

    this.run.combat = combat;
    this.run.phase = "combat";
    this.run.rewardOptions = null;
    this.run.rewardRelicId = null;

    this.pushLog(combat, `战斗开始：${encounter.name}`);
    this.startPlayerTurn(true);
  }

  /** 进阶 3/4/7/18/19：战斗开始时的敌人生存/力量调整 */
  private applyAscensionCombatScaling(combat: CombatState): void {
    const level = this.run.ascension;
    if (level <= 0) return;
    for (const enemy of combat.enemies) {
      let hpMultiplier = 1;
      if (combat.encounterKind === "battle" && level >= 7) hpMultiplier *= 1.1;
      if (combat.encounterKind === "elite" && level >= 3) hpMultiplier *= 1.15;
      if (combat.encounterKind === "boss" && level >= 4) hpMultiplier *= 1.1;
      if (combat.encounterKind === "boss" && level >= 19) hpMultiplier *= 1.05;
      if (hpMultiplier !== 1) {
        enemy.maxHp = Math.max(1, Math.floor(enemy.maxHp * hpMultiplier));
        enemy.hp = enemy.maxHp;
      }
    }
    if (combat.encounterKind === "elite" && level >= 18) {
      for (const enemy of combat.enemies) enemy.statuses.strength += 2;
      this.pushLog(combat, "进阶：精英战斗开始，敌方获得 2 点力量");
    }
  }

  private startPlayerTurn(isFirst: boolean): void {
    const combat = this.requireCombat();
    combat.turn += 1;
    this.run.stats.turns += 1;

    // 1. 格挡清零
    combat.block = 0;

    // 2. 玩家中毒
    if (combat.statuses.poison > 0) {
      const poison = combat.statuses.poison;
      this.pushLog(combat, `中毒发作：失去 ${poison} 点生命`);
      this.losePlayerHp(combat, poison);
      combat.statuses.poison -= 1;
      if (this.run.player.hp <= 0) {
        this.finishCombatIfNeeded(combat);
        return;
      }
    }

    // 3. 能量重置
    combat.energy = combat.maxEnergy;
    if (this.run.relics.includes("eternal-wick")) combat.energy += 1;
    if (isFirst && this.run.inscriptions.includes("starfire")) combat.energy += 1;
    if (isFirst) {
      if (this.run.relics.includes("astral-hourglass")) combat.energy += 1;
      if (this.run.relics.includes("night-lantern")) combat.energy += 1;
      if (this.run.relics.includes("twin-hourglass")) combat.energy += 1;
    }
    combat.attacksPlayedThisTurn = 0;
    combat.skillsPlayedThisTurn = 0;
    combat.nextAttackBonus =
      (this.run.relics.includes("sharpening-stone") ? 2 : 0) +
      (this.run.relics.includes("duelist-gauntlet") ? 4 : 0);
    combat.nextAttackBonusForCard = 0;
    combat.nextAttackBonusApplied = false;
    combat.arcaneGainedThisTurn = 0;
    combat.arcaneConsumedThisTurn = 0;

    // 4. 回合开始效果
    if (isFirst) {
      this.applyCombatStartRelics(combat);
      this.applyCombatStartInscriptions(combat);
    } else if (
      this.run.classId === "knight" &&
      combat.enemyTurnsCompleted > 0 &&
      combat.lastEnemyTurnDamage === 0
    ) {
      const before = combat.oath;
      combat.oath = Math.min(OATH_CAP, combat.oath + 1);
      if (combat.oath > before) {
        this.pushLog(combat, `誓约：上一敌方回合未失去生命，获得 1 层誓约（${combat.oath}）`);
      }
    }

    // 4b. 能力牌回合开始效果
    if (combat.powers.strengthDecay > 0 && combat.statuses.strength > 0) {
      const loss = Math.min(combat.powers.strengthDecay, combat.statuses.strength);
      combat.statuses.strength -= loss;
      this.pushLog(combat, `势不可挡：失去 ${loss} 点力量`);
    }
    if (combat.powers.toughness > 0) {
      this.gainPlayerBlock(combat, combat.powers.toughness);
    }
    if (this.run.classId === "witch") {
      if (combat.powers.arcaneFocus2 > 0 && combat.arcane >= 2) {
        for (let i = 0; i < combat.powers.arcaneFocus2; i++) this.drawCards(combat, 1);
      }
      if (combat.powers.arcaneFocus1 > 0 && combat.arcane >= 1) {
        for (let i = 0; i < combat.powers.arcaneFocus1; i++) this.drawCards(combat, 1);
      }
    }
    if (combat.powers.thousandShadows > 0) {
      this.gainComboPoints(combat, 1);
    }

    // 5. 基础抽牌（首回合可能受遗物加成）
    const firstTurnBonus = isFirst ? this.firstTurnDrawBonus() : 0;
    this.pushLog(combat, `—— 你的第 ${combat.turn} 回合 ——`);
    const focusDraw = this.run.inscriptions.includes("focus") ? 1 : 0;
    const shepherdDraw = this.run.relics.includes("shepherd-bell") ? 1 : 0;
      const ascensionDrawPenalty = isFirst && this.run.ascension >= 17 ? 1 : 0;
      const drawCount = Math.max(
        0,
        BASE_DRAW + firstTurnBonus + focusDraw + shepherdDraw - combat.drawPenaltyNextTurn - ascensionDrawPenalty,
      );
    combat.drawPenaltyNextTurn = 0;
    this.drawCards(combat, drawCount);
  }

  private applyCombatStartRelics(combat: CombatState): void {
    // 先结算非格挡效果（力量/敏捷/荆棘/誓约/回复），再统一结算格挡，避免遗物顺序影响敏捷加成
    for (const relicId of this.run.relics) {
      const def = RELIC_DEFS[relicId];
      const start = def?.combatStart;
      if (!def || !start) continue;

      if (start.heal) {
        const healed = this.healPlayerAmount(start.heal);
        if (healed > 0) {
          this.pushLog(combat, `${def.name}：回复 ${healed} 点生命`);
        }
      }
      if (start.oath) {
        const before = combat.oath;
        combat.oath = Math.min(OATH_CAP, combat.oath + start.oath);
        if (combat.oath > before) {
          this.pushLog(combat, `${def.name}：获得 ${combat.oath - before} 层誓约（${combat.oath}）`);
        }
      }
      if (start.arcane) {
        const gained = this.gainArcane(combat, start.arcane);
        if (gained > 0) this.pushLog(combat, `${def.name}：获得 ${gained} 点奥能`);
      }
      if (start.strength) {
        combat.statuses.strength += start.strength;
        this.pushLog(combat, `${def.name}：获得 ${start.strength} 点力量`);
      }
      if (start.dexterity) {
        combat.statuses.dexterity += start.dexterity;
        this.pushLog(combat, `${def.name}：获得 ${start.dexterity} 点敏捷`);
      }
      if (start.thorns) {
        combat.statuses.thorns += start.thorns;
        this.pushLog(combat, `${def.name}：获得 ${start.thorns} 点荆棘`);
      }
      if (start.resource) {
        const gained = this.gainClassResource(combat, start.resource);
        if (gained > 0) this.pushLog(combat, `${def.name}：获得 ${gained} 点职业资源`);
      }
    }
    for (const relicId of this.run.relics) {
      const def = RELIC_DEFS[relicId];
      const start = def?.combatStart;
      if (!def || !start || !start.block) continue;
      if (start.block) {
        this.gainPlayerBlock(combat, start.block);
        this.pushLog(combat, `${def.name}：额外获得 ${start.block} 点格挡`);
      }
    }
  }

  private applyCombatStartInscriptions(combat: CombatState): void {
    if (this.run.inscriptions.includes("bulwark")) {
      this.pushLog(combat, "坚壁之铭：获得 5 点格挡");
      this.gainPlayerBlock(combat, 5);
    }
    if (this.run.inscriptions.includes("hunter")) {
      const gained = this.gainClassResource(combat, 1);
      if (gained > 0) this.pushLog(combat, `猎手之铭：获得 ${gained} 点职业资源`);
    }
  }

  private firstTurnDrawBonus(): number {
    let bonus = 0;
    for (const relicId of this.run.relics) {
      bonus += RELIC_DEFS[relicId]?.combatStart?.firstTurnDraw ?? 0;
    }
    if (this.run.inscriptions.includes("vigil")) bonus += 1;
    if (this.run.relics.includes("pocket-watch")) bonus += 2;
    if (this.run.relics.includes("twin-hourglass")) bonus += 2;
    return bonus;
  }

  private randomInt(min: number, max: number): number {
    return min + Math.floor(nextRandom(this.run) * (max - min + 1));
  }

  /** 宝箱夹层的中立牌：与商店货架相同，只做确定性选取，不消耗本局 RNG */
  private rollTreasureNeutralCard(): string | null {
    const counts = new Map<string, number>();
    for (const card of this.run.deck) counts.set(card.defId, (counts.get(card.defId) ?? 0) + 1);
    const candidates = NEUTRAL_CARD_IDS.filter((id) => (counts.get(id) ?? 0) < 3);
    if (candidates.length === 0) return null;
    let anchor = (
      this.run.seed ^
      Math.imul(this.run.act, 0x9e3779b1) ^
      Math.imul(this.run.nextUid, 0x85ebca6b) ^
      Math.imul(this.run.deck.length, 0xc2b2ae35)
    ) >>> 0;
    for (const char of this.run.currentNodeId ?? "") {
      anchor = Math.imul(anchor ^ char.charCodeAt(0), 0x01000193) >>> 0;
    }
    return candidates[anchor % candidates.length];
  }

  /** 中立牌货架：不消耗本局 RNG，避免改变既有职业卡/遗物/药水与后续随机序列 */
  private generateShopNeutralCards(): ShopCardOffer[] {
    const counts = new Map<string, number>();
    for (const card of this.run.deck) counts.set(card.defId, (counts.get(card.defId) ?? 0) + 1);
    const candidates = NEUTRAL_CARD_IDS.filter((id) => (counts.get(id) ?? 0) < 3);
    if (candidates.length === 0) return [];
    const anchor = (this.run.seed + this.run.nextUid + this.run.act * 17) >>> 0;
    const count = Math.min(2, candidates.length);
    const offers: ShopCardOffer[] = [];
    for (let step = 0; step < candidates.length && offers.length < count; step++) {
      const defId = candidates[(anchor + step * 3) % candidates.length];
      if (offers.some((offer) => offer.defId === defId)) continue;
      offers.push({
        defId,
        upgraded: false,
        price: getShopPrice(this.run, 45 + ((anchor + offers.length * 7) % 11)),
        sold: false,
      });
    }
    return offers;
  }

  private generateShopCards(): ShopCardOffer[] {
    const counts = new Map<string, number>();
    for (const card of this.run.deck) counts.set(card.defId, (counts.get(card.defId) ?? 0) + 1);
    const pool = getRewardPool(this.run.thirdCardGroupUnlocked).filter(
      (id) => getCardDef(id).classId === this.run.classId && (counts.get(id) ?? 0) < 3,
    );
    const offered: string[] = [];
    const rollRarity = (): CardRarity => {
      const roll = nextRandom(this.run);
      if (roll < 0.55) return "common";
      if (roll < 0.9) return "uncommon";
      return "rare";
    };
    const available = (rarity?: CardRarity) =>
      pool.filter((id) => !offered.includes(id) && (rarity === undefined || getCardDef(id).rarity === rarity));
    const cardPrice = (defId: string, upgraded: boolean) => {
      const rarity = getCardDef(defId).rarity;
      const [min, max] =
        rarity === "common" ? [45, 55] : rarity === "uncommon" ? [70, 85] : [120, 150];
      const price = this.randomInt(min, max);
      return getShopPrice(this.run, upgraded ? Math.round(price * 1.2) : price);
    };

    for (let i = 0; i < 5; i++) {
      const rarity = rollRarity();
      let candidates = available(rarity);
      if (candidates.length === 0) candidates = available();
      if (candidates.length === 0) break;
      const defId = candidates[Math.floor(nextRandom(this.run) * candidates.length)];
      offered.push(defId);
    }
    const offers: ShopCardOffer[] = offered.map((defId) => ({
      defId,
      upgraded: false,
      price: cardPrice(defId, false),
      sold: false,
    }));
    // 其中 1 张有 50% 概率为已升级版本（+20% 价格）
    if (offers.length > 0 && nextRandom(this.run) < 0.5) {
      const target = offers[Math.floor(nextRandom(this.run) * offers.length)];
      target.upgraded = true;
      target.price = cardPrice(target.defId, true);
    }
    return offers;
  }

  private generateShopRelics(): ShopRelicOffer[] {
    const candidates = TREASURE_RELIC_POOL.filter((id) => !this.run.relics.includes(id));
    const offers: ShopRelicOffer[] = [];
    for (let i = 0; i < 2 && candidates.length > 0; i++) {
      const index = Math.floor(nextRandom(this.run) * candidates.length);
      const relicId = candidates.splice(index, 1)[0];
      const def = getRelicDef(relicId);
      const range = RELIC_RARITY_PRICE[def.rarity] ?? [140, 160];
      offers.push({ relicId, price: getShopPrice(this.run, this.randomInt(range[0], range[1])), sold: false });
    }
    return offers;
  }

  private beginShop(): void {
    this.run.shop = {
      cards: this.generateShopCards(),
      neutralCards: this.generateShopNeutralCards(),
      relics: this.generateShopRelics(),
      potions: this.generateShopPotions(),
      removalUsed: false,
      refreshes: 0,
    };
    this.run.phase = "shop";
  }

  private generateShopPotions(): ShopPotionOffer[] {
    const ids = shuffleInPlace(this.run, [...POTION_IDS]).slice(0, 3);
    return ids.map((potionId) => ({
      potionId,
      price: getShopPrice(this.run, this.randomInt(45, 60)),
      sold: false,
    }));
  }

  private applyPotionEffect(combat: CombatState, def: PotionDef, target?: EnemyState): void {
    switch (def.id) {
      case "heal": {
        const healed = this.healPlayerAmount(15);
        this.pushLog(combat, `使用药水「${def.name}」，回复 ${healed} 点生命`);
        break;
      }
      case "fire": {
        this.pushLog(combat, `使用药水「${def.name}」`);
        if (target) this.damageEnemyRaw(combat, target, 12);
        break;
      }
      case "iron": {
        this.pushLog(combat, `使用药水「${def.name}」`);
        this.gainPlayerBlock(combat, 12);
        break;
      }
      case "dexterity":
        combat.statuses.dexterity += 2;
        this.pushLog(combat, `使用药水「${def.name}」，获得 2 点敏捷`);
        break;
      case "strength":
        combat.statuses.strength += 2;
        this.pushLog(combat, `使用药水「${def.name}」，获得 2 点力量`);
        break;
      case "energy":
        combat.energy += 2;
        this.pushLog(combat, `使用药水「${def.name}」，获得 2 点能量`);
        break;
      case "insight":
        this.pushLog(combat, `使用药水「${def.name}」，抽 3 张牌`);
        this.drawCards(combat, 3);
        break;
      case "poison": {
        this.pushLog(combat, `使用药水「${def.name}」`);
        if (target) this.applyPoisonToEnemy(combat, target, 5);
        break;
      }
      case "ember": {
        if (this.run.classId === "knight") {
          const before = combat.oath;
          combat.oath = Math.min(OATH_CAP, combat.oath + 2);
          this.pushLog(combat, `使用药水「${def.name}」，获得 ${combat.oath - before} 点职业资源（誓约 ${combat.oath}）`);
        } else if (this.run.classId === "witch") {
          const gained = this.gainArcane(combat, 2);
          this.pushLog(combat, `使用药水「${def.name}」，获得 ${gained} 点职业资源（奥能 ${combat.arcane}）`);
        } else {
          const gained = this.gainComboPoints(combat, 2);
          this.pushLog(combat, `使用药水「${def.name}」，获得 ${gained} 点职业资源（连击点 ${combat.comboPoints}）`);
        }
        break;
      }
      case "cleanse": {
        combat.statuses.vulnerable = 0;
        combat.statuses.weak = 0;
        combat.statuses.poison = 0;
        combat.statuses.burn = 0;
        this.pushLog(combat, `使用药水「${def.name}」，移除所有负面状态`);
        break;
      }
    }
  }

  private beginEvent(): void {
    const pool = EVENT_POOLS[this.run.act] ?? EVENT_POOLS[1];
    const unseen = pool.filter((id) => !this.run.eventsSeen.includes(id) && isEventAvailable(id, this.run));
    const starterRelics = ["tattered-banner", "cracked-orb", "hunter-sigil"];
    const hasSacrificeableRelic = this.run.relics.some((id) => !starterRelics.includes(id));
    // 真名灰烬事件的优先规则：条件满足、该事件尚未出现过时，当前幕下一次事件必定触发
    let guaranteedEvent: string | null = null;
    if (
      this.run.act === 1 &&
      this.run.trueNameEmbers < 1 &&
      hasSacrificeableRelic &&
      !this.run.eventsSeen.includes("broken-sword-grave") &&
      isEventAvailable("broken-sword-grave", this.run)
    ) {
      guaranteedEvent = "broken-sword-grave";
    } else if (
      this.run.act === 2 &&
      this.run.gold >= 30 &&
      !this.run.eventsSeen.includes("monastery-cellar") &&
      isEventAvailable("monastery-cellar", this.run)
    ) {
      guaranteedEvent = "monastery-cellar";
    } else if (
      this.run.act === 3 &&
      this.run.trueNameEmbers >= 2 &&
      !this.run.eventsSeen.includes("keepers-sarcophagus") &&
      isEventAvailable("keepers-sarcophagus", this.run)
    ) {
      guaranteedEvent = "keepers-sarcophagus";
    }
    const eventId =
      guaranteedEvent ??
      (unseen.length > 0
        ? unseen[Math.floor(nextRandom(this.run) * unseen.length)]
        : EVENT_FALLBACK_ID);
    this.run.currentEventId = eventId;
    if (eventId !== EVENT_FALLBACK_ID) this.run.eventsSeen.push(eventId);
    this.run.eventState = {};
    this.run.phase = "event";
  }

  private handleEnemyDefeated(combat: CombatState, enemy: EnemyState): void {
    this.run.stats.enemiesDefeated += 1;
    if (enemy.stolenGold > 0) {
      const amount = enemy.stolenGold;
      enemy.stolenGold = 0;
      this.run.gold += amount;
      this.pushLog(combat, `归还被偷走的 ${amount} 金币`);
    }
  }

  private summonEnemies(
    combat: CombatState,
    summon: { defId: string; count?: number; maxCount: number; fallbackDamage?: number },
  ): number {
    let alive = combat.enemies.filter((e) => e.hp > 0).length;
    let existing = combat.enemies.filter((e) => e.defId === summon.defId && e.hp > 0).length;
    let summoned = 0;
    const count = summon.count ?? 1;
    for (let i = 0; i < count; i++) {
      if (alive >= 4 || existing >= summon.maxCount) break;
      combat.enemies.push(this.createEnemy(summon.defId));
      alive += 1;
      existing += 1;
      summoned += 1;
    }
    return summoned;
  }

  private grantRandomRelic(rarity?: CardRarity): string | null {
    let candidates = TREASURE_RELIC_POOL.filter((id) => !this.run.relics.includes(id));
    if (rarity && rarity !== "basic") {
      const restricted = candidates.filter((id) => getRelicDef(id).rarity === rarity);
      if (restricted.length > 0) candidates = restricted;
    }
    if (candidates.length === 0) return null;
    const id = candidates[Math.floor(nextRandom(this.run) * candidates.length)];
    this.run.relics.push(id);
    this.applyRelicAcquisition(id);
    return id;
  }

  private drawCards(combat: CombatState, count: number): void {
    const handLimit = HAND_LIMIT - (this.run.inscriptions.includes("focus") ? 1 : 0);
    for (let i = 0; i < count; i++) {
      if (combat.drawPile.length === 0) {
        if (combat.discardPile.length === 0) break;
        combat.drawPile = shuffleInPlace(this.run, combat.discardPile);
        combat.discardPile = [];
        this.pushLog(combat, "弃牌堆洗回抽牌堆");
      }
      const card = combat.drawPile.pop();
      if (!card) break;
      if (combat.hand.length >= handLimit) {
        combat.discardPile.push(card);
        this.pushLog(combat, "手牌已满，抽到的牌进入弃牌堆");
      } else {
        combat.hand.push(card);
      }
    }
  }

  private resolveEffect(
    combat: CombatState,
    def: CardDef,
    level: CardLevel,
    effect: Effect,
    targetIndex?: number,
  ): void {
    switch (effect.op) {
      case "damage": {
        const times = effect.times ?? 1;
        const targetSpec = effect.target ?? (def.target === "allEnemies" ? "allEnemies" : "target");
        if (targetSpec === "allEnemies") {
          const targets = combat.enemies.filter((e) => e.hp > 0);
          for (const enemy of targets) {
            for (let hit = 0; hit < times; hit++) {
              if (enemy.hp <= 0 || this.run.player.hp <= 0) break;
              this.hitEnemy(combat, enemy, effect.amount, def.type === "attack");
            }
          }
        } else {
          const target = this.getTargetEnemy(combat, targetIndex);
          if (!target) return;
          for (let hit = 0; hit < times; hit++) {
            if (target.hp <= 0 || this.run.player.hp <= 0) break;
            this.hitEnemy(combat, target, effect.amount, def.type === "attack");
          }
        }
        break;
      }
      case "block": {
        this.gainPlayerBlock(combat, effect.amount);
        break;
      }
      case "blockIfOath": {
        if (combat.oath > 0) {
          this.gainPlayerBlock(combat, effect.amount);
          this.pushLog(combat, `誓约共鸣：额外获得 ${effect.amount} 点格挡`);
        }
        break;
      }
      case "draw": {
        this.drawCards(combat, effect.amount);
        break;
      }
      case "applyDebuff": {
        const targets =
          effect.target === "allEnemies"
            ? combat.enemies.filter((e) => e.hp > 0)
            : [this.getTargetEnemy(combat, targetIndex)].filter((e): e is EnemyState => Boolean(e));
        for (const enemy of targets) {
          if (enemy.hp <= 0) continue;
          if (effect.debuff === "poison") {
            this.applyPoisonToEnemy(combat, enemy, effect.turns);
          } else if (effect.debuff === "burn") {
            enemy.statuses.burn += effect.turns;
            this.pushLog(combat, `${enemy.name} 获得 灼烧（${effect.turns} 层）`);
          } else {
            enemy.statuses[effect.debuff] += effect.turns;
            this.pushLog(
              combat,
              `${enemy.name} 获得 ${effect.debuff === "vulnerable" ? "易伤" : "虚弱"}（${effect.turns} 回合）`,
            );
          }
        }
        break;
      }
      case "buff": {
        combat.statuses[effect.buff] += effect.amount;
        const label =
          effect.buff === "strength"
            ? "力量"
            : effect.buff === "dexterity"
              ? "敏捷"
              : effect.buff === "thorns"
                ? "荆棘"
                : "临时力量";
        this.pushLog(combat, `获得 ${effect.amount} 点${label}`);
        break;
      }
      case "power": {
        combat.powers[effect.power] += effect.amount;
        const played: PlayedPower = {
          defId: def.id,
          name: def.name,
          icon: def.icon,
          text: level.text,
        };
        combat.powersPlayed.push(played);
        this.pushLog(combat, `获得能力「${def.name}」`);
        break;
      }
      case "loseHp": {
        this.pushLog(combat, `失去 ${effect.amount} 点生命`);
        this.losePlayerHp(combat, effect.amount);
        break;
      }
      case "heal": {
        const healed = this.healPlayerAmount(effect.amount);
        if (healed > 0) {
          this.pushLog(combat, `回复 ${healed} 点生命`);
        }
        break;
      }
      case "damageLastLoss": {
        const target = this.getTargetEnemy(combat, targetIndex);
        if (!target) return;
        const base = Math.min(effect.cap, combat.lastEnemyTurnDamage);
        this.pushLog(combat, `复仇：上一敌方回合失去 ${combat.lastEnemyTurnDamage} 点生命，基础伤害 ${base}`);
        this.hitEnemy(combat, target, base, true);
        break;
      }
      case "execute": {
        const target = this.getTargetEnemy(combat, targetIndex);
        if (!target) return;
        const doubled = target.hp / target.maxHp < effect.threshold;
        if (doubled) this.pushLog(combat, `处决：${target.name} 生命低于 ${Math.round(effect.threshold * 100)}%，伤害翻倍`);
        this.hitEnemy(combat, target, effect.amount, true, doubled ? 2 : 1);
        break;
      }
      case "oathSlash": {
        const target = this.getTargetEnemy(combat, targetIndex);
        if (!target) return;
        let base = effect.amount;
        if (combat.oath > 0) {
          combat.oath -= 1;
          base += effect.bonus;
          this.pushLog(combat, `消耗 1 层誓约，额外造成 ${effect.bonus} 点伤害（剩余誓约 ${combat.oath}）`);
        }
        this.hitEnemy(combat, target, base, true);
        break;
      }
      case "oathScaledDamageAll": {
        const base = effect.amount + combat.oath * effect.perOath;
        for (const enemy of combat.enemies.filter((e) => e.hp > 0)) {
          if (this.run.player.hp <= 0) break;
          this.hitEnemy(combat, enemy, base, true);
        }
        break;
      }
      case "discardHandDrawEnergy": {
        const discarded = combat.hand.length;
        if (discarded > 0) {
          for (const card of combat.hand) combat.discardPile.push(card);
          combat.hand = [];
          combat.energy += discarded;
          this.pushLog(combat, `弃掉 ${discarded} 张手牌，获得 ${discarded} 点能量并抽 ${discarded} 张牌`);
          this.drawCards(combat, discarded);
        }
        break;
      }
      case "gainEnergy": {
        combat.energy += effect.amount;
        this.pushLog(combat, `获得 ${effect.amount} 点能量`);
        break;
      }
      case "gainResource": {
        if (effect.resource === "arcane") {
          const gained = this.gainArcane(combat, effect.amount);
          if (gained > 0) this.pushLog(combat, `获得 ${gained} 点奥能（当前 ${combat.arcane}）`);
        } else {
          const gained = this.gainComboPoints(combat, effect.amount);
          if (gained > 0) this.pushLog(combat, `获得 ${gained} 点连击点（当前 ${combat.comboPoints}）`);
        }
        break;
      }
      case "ifResource": {
        const current = effect.resource === "arcane" ? combat.arcane : combat.comboPoints;
        const need = effect.atLeast ?? effect.consume ?? 0;
        if (current >= need) {
          if (effect.consume) {
            if (effect.resource === "arcane") this.consumeArcane(combat, effect.consume);
            else this.consumeComboPoints(combat, effect.consume);
          }
          for (const sub of effect.effects) {
            this.resolveEffect(combat, def, level, sub, targetIndex);
            if (this.run.player.hp <= 0) break;
          }
        }
        break;
      }
      case "resourceBurst": {
        let spent = 0;
        if (effect.resource === "arcane") spent = this.consumeArcane(combat, combat.arcane);
        else spent = this.consumeComboPoints(combat, combat.comboPoints);
        const base = effect.base + effect.perResource * spent;
        if (effect.target === "allEnemies") {
          for (const enemy of combat.enemies.filter((e) => e.hp > 0)) {
            if (this.run.player.hp <= 0) break;
            this.hitEnemy(combat, enemy, base, def.type === "attack");
          }
        } else {
          const target = this.getTargetEnemy(combat, targetIndex);
          if (target) this.hitEnemy(combat, target, base, def.type === "attack");
        }
        break;
      }
      case "comboFlurry": {
        const spent = this.consumeComboPoints(combat, combat.comboPoints);
        const hits = 1 + spent * effect.extraHitsPerResource;
        for (const enemy of combat.enemies.filter((e) => e.hp > 0)) {
          for (let i = 0; i < hits; i++) {
            if (enemy.hp <= 0 || this.run.player.hp <= 0) break;
            this.hitEnemy(combat, enemy, effect.base, true);
          }
        }
        break;
      }
      case "multiplyPoison": {
        const target = this.getTargetEnemy(combat, targetIndex);
        if (!target) return;
        target.statuses.poison *= effect.factor;
        this.pushLog(combat, `${target.name} 的中毒层数变为 ${target.statuses.poison}`);
        break;
      }
      case "applyPoisonWithBonus": {
        const target = this.getTargetEnemy(combat, targetIndex);
        if (!target) return;
        const amount = effect.base + (target.statuses.poison > 0 ? effect.bonus : 0);
        this.applyPoisonToEnemy(combat, target, amount);
        break;
      }
      case "attackBonus": {
        combat.nextAttackBonus += effect.amount;
        this.pushLog(combat, `本回合下一张攻击牌额外造成 ${effect.amount} 点伤害`);
        break;
      }
      case "damageIfAttacked": {
        const target = this.getTargetEnemy(combat, targetIndex);
        if (!target) return;
        const base = effect.amount + (combat.attacksPlayedThisTurn > 0 ? effect.bonus : 0);
        this.hitEnemy(combat, target, base, true);
        break;
      }
      case "raiseResourceCap": {
        if (effect.resource === "arcane") {
          const before = combat.maxArcane;
          combat.maxArcane = Math.min(effect.max, combat.maxArcane + effect.amount);
          if (combat.maxArcane > before) this.pushLog(combat, `奥能上限 +${combat.maxArcane - before}（当前 ${combat.maxArcane}）`);
        } else {
          const before = combat.maxComboPoints;
          combat.maxComboPoints = Math.min(effect.max, combat.maxComboPoints + effect.amount);
          if (combat.maxComboPoints > before) this.pushLog(combat, `连击点上限 +${combat.maxComboPoints - before}（当前 ${combat.maxComboPoints}）`);
        }
        break;
      }
    }
  }

  private hitEnemy(
    combat: CombatState,
    enemy: EnemyState,
    baseDamage: number,
    isAttack: boolean,
    finalMultiplier = 1,
  ): void {
    let adjustedBase = baseDamage;
    if (isAttack && combat.nextAttackBonusForCard > 0 && !combat.nextAttackBonusApplied) {
      adjustedBase += combat.nextAttackBonusForCard;
      combat.nextAttackBonusApplied = true;
      this.pushLog(combat, `磨刀：本张攻击牌的第一段伤害额外 +${combat.nextAttackBonusForCard}`);
    }
    if (isAttack && this.run.inscriptions.includes("bloodpact")) adjustedBase += 2;
    if (isAttack && this.run.relics.includes("ember-crown")) adjustedBase += this.getClassResource(combat);
    if (isAttack && this.run.relics.includes("blood-ledger")) adjustedBase += 1;
    let dmg = computeAttackDamage(
      adjustedBase,
      combat.statuses.strength + combat.statuses.tempStrength,
      combat.statuses.weak > 0,
      enemy.statuses.vulnerable > 0,
    );
    if (finalMultiplier !== 1) dmg = Math.floor(dmg * finalMultiplier);
    const blocked = Math.min(enemy.block, dmg);
    enemy.block -= blocked;
    const hpLoss = Math.min(enemy.hp, dmg - blocked);
    enemy.hp -= hpLoss;
    this.run.stats.damageDealt += hpLoss;
    this.pushLog(
      combat,
      `对 ${enemy.name} 造成 ${dmg} 点伤害${blocked > 0 ? `（格挡抵消 ${blocked}）` : ""}${hpLoss > 0 ? `，生命 -${hpLoss}` : ""}`,
    );
    if (enemy.hp <= 0) {
      this.pushLog(combat, `${enemy.name} 被击败`);
      this.handleEnemyDefeated(combat, enemy);
      return;
    }
    this.maybeAdvanceEnemyPhase(combat, enemy);
    // 敌方荆棘：每段攻击伤害结算后反弹（持有者被击败则不触发）
    if (isAttack && enemy.statuses.thorns > 0) {
      const thorns = enemy.statuses.thorns;
      this.pushLog(combat, `${enemy.name} 的荆棘反弹 ${thorns} 点伤害`);
      this.damagePlayerRaw(combat, thorns);
    }
  }

  private gainPlayerBlock(combat: CombatState, amount: number): void {
    const oathBonus = combat.oath * (combat.powers.oathShield ?? 0);
    const gain = Math.max(0, amount + combat.statuses.dexterity + oathBonus);
    combat.block += gain;
    this.pushLog(combat, `获得 ${gain} 点格挡（当前 ${combat.block}）`);
  }

  private getClassResource(combat: CombatState): number {
    if (this.run.classId === "knight") return combat.oath;
    if (this.run.classId === "witch") return combat.arcane;
    return combat.comboPoints;
  }

  private gainClassResource(combat: CombatState, amount: number): number {
    if (this.run.classId === "knight") {
      const before = combat.oath;
      combat.oath = Math.min(OATH_CAP, combat.oath + amount);
      return combat.oath - before;
    }
    if (this.run.classId === "witch") return this.gainArcane(combat, amount);
    return this.gainComboPoints(combat, amount);
  }

  private enemyDamageAfterInscriptions(combat: CombatState, dmg: number): number {
    let adjusted = dmg;
    const level = this.run.ascension;
    if (level >= 2 && combat.encounterKind === "battle") adjusted = Math.floor(adjusted * 1.1);
    if (level >= 8 && combat.encounterKind === "elite") adjusted = Math.floor(adjusted * 1.1);
    if (level >= 9 && combat.encounterKind === "boss") adjusted = Math.floor(adjusted * 1.1);
    if (this.run.inscriptions.includes("mist") && combat.enemyTurnsCompleted < 2) {
      adjusted = Math.max(0, adjusted - 2);
    }
    return adjusted;
  }

  private addPlayerDebuff(
    combat: CombatState,
    key: "weak" | "vulnerable" | "poison" | "burn",
    amount: number,
  ): boolean {
    if (amount <= 0) return false;
    if (!combat.censerUsed && this.run.relics.includes("cleansing-censer")) {
      combat.censerUsed = true;
      this.pushLog(combat, "净化香炉：抵消了本场战斗第一次受到的负面状态");
      return false;
    }
    combat.statuses[key] += amount;
    return true;
  }

  /** 回复生命；血誓圣杯额外回复 50%（向下取整），受最大生命上限约束。返回实际回复量 */
  private healPlayerAmount(amount: number): number {
    const bonus = this.run.relics.includes("blood-grail") ? Math.floor(amount * 0.5) : 0;
    const before = this.run.player.hp;
    this.run.player.hp = Math.min(this.run.player.maxHp, this.run.player.hp + amount + bonus);
    return this.run.player.hp - before;
  }

  private applyInscriptionAcquisition(inscriptionId: string): void {
    const def = getInscriptionDef(inscriptionId);
    let delta = 0;
    if (inscriptionId === "ascetic") delta -= 8;
    if (inscriptionId === "bloodpact") delta -= 15;
    if (delta !== 0) {
      this.run.player.maxHp = Math.max(1, this.run.player.maxHp + delta);
      this.run.player.hp = Math.min(this.run.player.hp, this.run.player.maxHp);
    }
    void def;
  }

  private applyRelicAcquisition(relicId: string): void {
    const def = getRelicDef(relicId);
    const delta = def.maxHpOnAcquire ?? 0;
    if (delta !== 0) {
      this.run.player.maxHp = Math.max(1, this.run.player.maxHp + delta);
      this.run.player.hp = Math.min(this.run.player.hp, this.run.player.maxHp);
    }
  }

  private gainArcane(combat: CombatState, amount: number): number {
    const actual = Math.max(0, Math.min(amount, combat.maxArcane - combat.arcane));
    if (actual <= 0) return 0;
    combat.arcane += actual;
    if (combat.arcaneGainedThisTurn === 0) {
      combat.arcaneGainedThisTurn = 1;
      if (combat.powers.elementalAttunement > 0) {
        this.pushLog(combat, `元素亲和：本回合首次获得奥能，抽 ${combat.powers.elementalAttunement} 张牌`);
        this.drawCards(combat, combat.powers.elementalAttunement);
      }
    }
    return actual;
  }

  private consumeArcane(combat: CombatState, amount: number): number {
    const actual = Math.max(0, Math.min(amount, combat.arcane));
    if (actual <= 0) return 0;
    combat.arcane -= actual;
    const firstConsumeThisTurn = combat.arcaneConsumedThisTurn === 0;
    if (firstConsumeThisTurn && combat.powers.eternalFrost > 0) {
      const dmg = combat.powers.eternalFrost;
      this.pushLog(combat, `永恒霜狱：对所有敌人造成 ${dmg} 点伤害并施加虚弱（2 回合）`);
      for (const enemy of combat.enemies.filter((e) => e.hp > 0)) {
        if (this.run.player.hp <= 0) break;
        this.damageEnemyRaw(combat, enemy, dmg);
        if (enemy.hp > 0) enemy.statuses.weak += 2;
      }
    }
    combat.arcaneConsumedThisTurn += actual;
    if (combat.powers.arcaneWard > 0) {
      this.pushLog(combat, `秘法护盾：消耗 ${actual} 点奥能，获得 ${combat.powers.arcaneWard * actual} 点格挡`);
      this.gainPlayerBlock(combat, combat.powers.arcaneWard * actual);
    }
    return actual;
  }

  private gainComboPoints(combat: CombatState, amount: number): number {
    let actual = 0;
    for (let i = 0; i < amount; i++) {
      if (combat.comboPoints >= combat.maxComboPoints) break;
      combat.comboPoints += 1;
      actual += 1;
      if (combat.powers.hunterInstinct > 0) {
        this.pushLog(combat, `猎手本能：获得 1 点连击点，抽 ${combat.powers.hunterInstinct} 张牌`);
        this.drawCards(combat, combat.powers.hunterInstinct);
      }
    }
    return actual;
  }

  private consumeComboPoints(combat: CombatState, amount: number): number {
    const actual = Math.max(0, Math.min(amount, combat.comboPoints));
    for (let i = 0; i < actual; i++) {
      combat.comboPoints -= 1;
      if (combat.powers.tracker > 0) {
        this.pushLog(combat, "追猎：消耗 1 点连击点，抽 1 张牌并获得格挡");
        this.drawCards(combat, 1);
        this.gainPlayerBlock(combat, combat.powers.tracker);
      }
    }
    return actual;
  }

  private applyPoisonToEnemy(combat: CombatState, enemy: EnemyState, amount: number): void {
    let total = Math.max(0, amount);
    if (!combat.firstPoisonApplied) {
      const firstPoisonBonus =
        (this.run.relics.includes("hunter-sigil") ? 1 : 0) + (this.run.relics.includes("snake-fang") ? 1 : 0);
      if (firstPoisonBonus > 0) {
        combat.firstPoisonApplied = true;
        total += firstPoisonBonus;
        this.pushLog(combat, `首毒加成：本场战斗第一次施加中毒额外 +${firstPoisonBonus} 层`);
      }
    }
    if (total <= 0) return;
    enemy.statuses.poison += total;
    this.pushLog(combat, `${enemy.name} 获得 中毒（${total} 层）`);
  }

  /** 回合结束时触发仍在手牌中的诅咒效果；返回玩家是否因此死亡 */
  private triggerEndTurnCurses(combat: CombatState, cards: CardInstance[]): boolean {
    for (const card of cards) {
      const def = getCardDef(card.defId);
      if (def.type !== "curse") continue;
      if (def.id === "greed") {
        const lost = Math.min(2, this.run.gold);
        this.run.gold -= lost;
        this.pushLog(combat, `贪婪：失去 ${lost} 金币`);
      } else if (def.id === "remorse") {
        this.pushLog(combat, "悔恨：失去 1 点生命");
        this.losePlayerHp(combat, 1);
        if (this.run.player.hp <= 0) return true;
      } else if (def.id === "burden") {
        const applied = this.addPlayerDebuff(combat, "weak", 2);
        if (applied) this.pushLog(combat, "重负：获得虚弱（2 回合）");
      } else if (def.id === "sluggish") {
        combat.drawPenaltyNextTurn += 1;
        this.pushLog(combat, "迟滞：下回合少抽 1 张牌");
      }
    }
    return false;
  }

  private damagePlayerFromEnemy(combat: CombatState, dmg: number): void {
    const blocked = Math.min(combat.block, dmg);
    combat.block -= blocked;
    const hpLoss = Math.min(this.run.player.hp, dmg - blocked);
    this.run.player.hp -= hpLoss;
    combat.damageTakenThisEnemyPhase += hpLoss;
    this.pushLog(
      combat,
      `你受到 ${dmg} 点伤害${blocked > 0 ? `（格挡抵消 ${blocked}）` : ""}${hpLoss > 0 ? `，生命 -${hpLoss}` : ""}`,
    );
    this.tryRevivePlayer(combat);
  }

  /** 无视力量/易伤/虚弱的状态伤害（荆棘等），但仍经过格挡 */
  private damagePlayerRaw(combat: CombatState, amount: number): void {
    const blocked = Math.min(combat.block, amount);
    combat.block -= blocked;
    const hpLoss = Math.min(this.run.player.hp, amount - blocked);
    this.run.player.hp -= hpLoss;
    this.pushLog(
      combat,
      `你受到 ${amount} 点伤害${blocked > 0 ? `（格挡抵消 ${blocked}）` : ""}${hpLoss > 0 ? `，生命 -${hpLoss}` : ""}`,
    );
    this.tryRevivePlayer(combat);
  }

  /** 无视格挡地失去生命（中毒/灼烧/失去生命） */
  private losePlayerHp(combat: CombatState, amount: number): void {
    const hpLoss = Math.min(this.run.player.hp, amount);
    this.run.player.hp -= hpLoss;
    this.tryRevivePlayer(combat);
  }

  private tryRevivePlayer(combat: CombatState): void {
    if (this.run.player.hp > 0) return;
    if (this.run.relics.includes("immortal-heart") && !combat.immortalHeartUsed) {
      combat.immortalHeartUsed = true;
      this.run.player.hp = Math.min(this.run.player.maxHp, 10);
      this.pushLog(combat, `不朽之心：以 ${this.run.player.hp} 点生命重新站起`);
    }
    if (combat.powers.indomitable && combat.powers.indomitable > 0) {
      const heal = combat.powers.indomitable;
      combat.powers.indomitable = 0;
      this.run.player.hp = Math.min(this.run.player.maxHp, heal);
      this.pushLog(combat, `不屈：以 ${this.run.player.hp} 点生命重新站起`);
    }
    if (
      this.run.player.hp <= 0 &&
      this.run.inscriptions.includes("ember") &&
      !this.run.emberInscriptionUsed
    ) {
      this.run.emberInscriptionUsed = true;
      this.run.player.hp = 1;
      this.pushLog(combat, "余烬之铭：以 1 点生命存活");
      this.drawCards(combat, 1);
    }
  }

  /** 无视增减伤的状态伤害（荆棘），可被目标格挡抵扣 */
  private damageEnemyRaw(combat: CombatState, enemy: EnemyState, amount: number): void {
    const blocked = Math.min(enemy.block, amount);
    enemy.block -= blocked;
    const hpLoss = Math.min(enemy.hp, amount - blocked);
    enemy.hp -= hpLoss;
    this.pushLog(
      combat,
      `${enemy.name} 受到 ${amount} 点伤害${blocked > 0 ? `（格挡抵消 ${blocked}）` : ""}${hpLoss > 0 ? `，生命 -${hpLoss}` : ""}`,
    );
    if (enemy.hp <= 0) {
      this.pushLog(combat, `${enemy.name} 被击败`);
      this.handleEnemyDefeated(combat, enemy);
      return;
    }
    this.maybeAdvanceEnemyPhase(combat, enemy);
  }

  private maybeAdvanceEnemyPhase(combat: CombatState, enemy: EnemyState): void {
    if (enemy.phase !== 1 || enemy.hp <= 0) return;
    const def = getEnemyDef(enemy.defId);
    if (!def.phase2Moves) return;
    const threshold = def.phaseThreshold ?? 0.5;
    if (enemy.hp / enemy.maxHp <= threshold) {
      enemy.phase = 2;
      enemy.intentIndex = 0;
      enemy.lastMoves = [];
      this.pushLog(combat, `${enemy.name} 进入第二阶段！`);
      if (this.run.ascension >= 13) {
        enemy.statuses.strength += 2;
        this.pushLog(combat, `进阶 ${this.run.ascension}：Boss 获得 2 点力量`);
      }
      if (this.run.ascension >= 20 && enemy.defId === "usurper") {
        enemy.statuses.strength += 1;
        this.pushLog(combat, `进阶 20：伪王获得 1 点力量`);
      }
    }
  }

  private getTargetEnemy(combat: CombatState, targetIndex?: number): EnemyState | undefined {
    if (targetIndex === undefined || targetIndex === null || targetIndex < 0) return undefined;
    const enemy = combat.enemies[targetIndex];
    if (!enemy || enemy.hp <= 0) return undefined;
    return enemy;
  }

  private finishCombatIfNeeded(combat: CombatState): void {
    if (combat.outcome !== "ongoing") return;
    if (this.run.player.hp <= 0) {
      combat.outcome = "defeat";
      this.run.phase = "defeat";
      this.pushLog(combat, "你倒在了灰烬之中。");
      return;
    }
    if (!combat.enemies.every((e) => e.hp <= 0)) return;

    combat.outcome = "victory";
    this.run.stats.fightsWon += 1;
    this.pushLog(combat, "战斗胜利。");

    // 第三幕终局 Boss：不发放金币/卡牌/遗物/铭文，回复 25% 最大生命后进入结局选择
    if (combat.encounterId === "boss-usurper") {
      const heal = Math.floor(this.run.player.maxHp * 0.25);
      this.healPlayerAmount(heal);
      this.pushLog(combat, `伪王倒下。你回复了 ${heal} 点生命，走向王座前的选择。`);
      this.run.ending = null;
      this.run.hiddenBossDefeated = false;
      this.run.phase = "ending";
      this.run.combat = combat;
      return;
    }

    // 隐藏终局 Boss 初誓之影：胜利后进入最终选择（新誓/重燃/熄灭），战败按失败结算
    if (combat.encounterId === "boss-oathshade") {
      this.pushLog(combat, "初誓之影消散了。王座前只剩最后一道选择。");
      this.run.hiddenBossDefeated = true;
      this.run.ending = null;
      this.run.phase = "ending";
      this.run.combat = combat;
      return;
    }

    const node = combat.nodeId && this.run.map ? this.run.map.nodes[combat.nodeId] : null;
    if (node?.type === "boss") this.run.gold += this.randomInt(95, 105);
    else if (combat.encounterKind === "elite") this.run.gold += this.randomInt(25, 35);
    else this.run.gold += this.randomInt(10, 20);
    if (node?.type !== "boss" && this.run.potions.length < getPotionCapacity(this.run)) {
      const chance = getPotionDropChance(combat.encounterKind === "elite" ? 0.25 : 0.15, this.run.ascension);
      if (nextRandom(this.run) < chance) {
        this.run.potions.push(POTION_IDS[Math.floor(nextRandom(this.run) * POTION_IDS.length)]);
      }
    }
    if (this.run.inscriptions.includes("ashgreed")) this.run.gold += 10;
    if (this.run.relics.includes("worn-coin")) this.run.gold += 5;
    if (this.run.relics.includes("greed-chalice")) this.run.gold += 10;

    // 直通模式（测试/调试）
    if (this.run.encounterIds.length > 0) {
      if (combat.encounterIndex >= this.run.encounterIds.length - 1) {
        this.run.phase = "victory";
        this.run.rewardOptions = null;
        this.run.rewardRelicId = null;
        return;
      }
      this.beginRewardPhase(null);
      return;
    }

    // 地图模式
    if (node?.type === "boss") {
      this.beginBossReward();
      return;
    }
    const relicId = combat.encounterKind === "elite" ? this.grantRandomRelic() : null;
    this.beginRewardPhase(relicId);
  }

  private beginRewardPhase(relicId: string | null): void {
    const counts = new Map<string, number>();
    for (const card of this.run.deck) counts.set(card.defId, (counts.get(card.defId) ?? 0) + 1);
    const offered: string[] = [];
    const rarityRoll = (): CardRarity => {
      return rollRewardRarity(nextRandom(this.run), this.run.ascension);
    };
    const available = (rarity?: CardRarity) =>
      getRewardPool(this.run.thirdCardGroupUnlocked).filter(
        (id) =>
          !offered.includes(id) &&
          (counts.get(id) ?? 0) < 3 &&
          getCardDef(id).classId === this.run.classId &&
          (rarity === undefined || getCardDef(id).rarity === rarity),
      );

    for (let i = 0; i < 3; i++) {
      const rarity = rarityRoll();
      let candidates = available(rarity);
      // 稀有度池没有可选牌时，退回到剩余全部牌池
      if (candidates.length === 0) candidates = available();
      if (candidates.length === 0) break;
      const pick = candidates[Math.floor(nextRandom(this.run) * candidates.length)];
      offered.push(pick);
    }
    this.run.rewardOptions = offered;
    this.run.rewardRelicId = relicId;
    this.run.phase = "reward";
  }

  private beginBossReward(): void {
    this.run.rewardOptions = null;
    this.run.rewardRelicId = null;
    const heal = Math.floor(this.run.player.maxHp * 0.25);
    this.healPlayerAmount(heal);

    const counts = new Map<string, number>();
    for (const card of this.run.deck) counts.set(card.defId, (counts.get(card.defId) ?? 0) + 1);
    const rareCandidates = getRewardPool(this.run.thirdCardGroupUnlocked).filter(
      (id) =>
        getCardDef(id).classId === this.run.classId &&
        getCardDef(id).rarity === "rare" &&
        (counts.get(id) ?? 0) < 3,
    );
    const cardOptions = shuffleInPlace(this.run, [...rareCandidates]).slice(0, 3);
    const relicOptions = shuffleInPlace(
      this.run,
      BOSS_RELIC_POOL.filter((id) => !this.run.relics.includes(id)),
    ).slice(0, 3);
    const inscriptionOptions = shuffleInPlace(
      this.run,
      INSCRIPTION_IDS.filter((id) => !this.run.inscriptions.includes(id)),
    ).slice(0, 3);

    const reward: BossRewardState = {
      cardOptions,
      relicOptions,
      inscriptionOptions,
      cardChosen: null,
      relicChosen: null,
      inscriptionChosen: null,
    };
    this.run.bossReward = reward;
    this.run.phase = "boss-reward";
  }

  private checkBossRewardCompletion(): void {
    const reward = this.run.bossReward;
    if (!reward) return;
    const cardOk = reward.cardOptions.length === 0 || reward.cardChosen !== null;
    const relicOk = reward.relicOptions.length === 0 || reward.relicChosen !== null;
    const inscriptionOk = reward.inscriptionOptions.length === 0 || reward.inscriptionChosen !== null;
    if (cardOk && relicOk && inscriptionOk) {
      this.run.bossReward = null;
      if (this.run.act === 1) {
        this.advanceToAct(2);
      } else if (this.run.act === 2) {
        this.advanceToAct(3);
      } else {
        this.run.phase = "victory";
      }
    }
  }

  /** 进入下一幕：生成新地图并清空节点/事件/商店等幕内状态；保留牌组、遗物、金币、生命等跨幕资源 */
  private advanceToAct(act: 1 | 2 | 3): void {
    this.run.act = act;
    this.run.map = this.mapOverride
      ? structuredClone(this.mapOverride)
      : generateActMap(this.run, act, this.run.ascension);
    if (this.run.ascension >= 10) this.addActCurse();
    this.run.currentNodeId = null;
    this.run.pathNodeIds = [];
    this.run.currentEventId = null;
    this.run.eventState = {};
    this.run.rewardOptions = null;
    this.run.rewardRelicId = null;
    this.run.treasureRelicId = null;
    this.run.treasureGold = 0;
    this.run.treasureCursed = false;
    this.run.treasureOpened = true;
    this.run.treasureNeutralCardId = null;
    this.run.treasureNeutralTaken = false;
    this.run.shop = null;
    this.run.combat = null;
    this.run.phase = "map";
  }

  private chooseInitialIntent(enemy: EnemyState, def: EnemyDef): number {
    const moves = movesForEnemy(def, enemy);
    if (def.select === "cycle") return 0;
    return this.chooseRandomIntent(enemy, def, moves);
  }

  private advanceEnemyIntent(enemy: EnemyState, def: EnemyDef): number {
    const moves = movesForEnemy(def, enemy);
    if (def.select === "cycle") {
      for (let step = 1; step <= moves.length; step++) {
        const index = (enemy.intentIndex + step) % moves.length;
        if (!moves[index].once || !enemy.usedOnce.includes(index)) return index;
      }
      return (enemy.intentIndex + 1) % moves.length;
    }
    return this.chooseRandomIntent(enemy, def, moves);
  }

  private chooseRandomIntent(enemy: EnemyState, def: EnemyDef, moves: EnemyMove[]): number {
    const nextAct = enemy.acts + 1;
    let eligible = moves
      .map((move, index) => ({ move, index }))
      .filter(({ move, index }) => (move.minAct ?? 1) <= nextAct && !(move.once && enemy.usedOnce.includes(index)));
    if (eligible.length === 0) eligible = moves.map((move, index) => ({ move, index }));

    // 不连续 3 次使用同一招
    if (enemy.lastMoves.length >= 2) {
      const [a, b] = enemy.lastMoves;
      if (a === b && eligible.length > 1) {
        const filtered = eligible.filter(({ index }) => index !== a);
        if (filtered.length > 0) eligible = filtered;
      }
    }

    const pick = eligible[Math.floor(nextRandom(this.run) * eligible.length)];
    enemy.lastMoves.push(pick.index);
    if (enemy.lastMoves.length > 2) enemy.lastMoves.shift();
    return pick.index;
  }

  private pushLog(combat: CombatState, text: string): void {
    combat.log.push(text);
    if (combat.log.length > 120) combat.log.splice(0, combat.log.length - 120);
  }
}
