/**
 * S18 平衡抽样用的确定性自动代理。
 *
 * 设计目标：在不改动任何引擎规则的前提下，比 balance.test.ts 里的「粗糙机器人」打得明显更好，
 * 从而把「高阶真的打不过」与「机器人太笨」分开。所有决策只通过 GameEngine 的公开方法执行；
 * 战斗中的「这手牌打出去会怎样」用引擎自身的副本推演（restore 快照），不复制规则。
 *
 * 主要机制：
 *  - 战斗：对每个合法 (牌, 目标) 做「打出 → 敌方回合 → 下一回合开始」的推演，用局面评分选最优；
 *    因而天然会算斩杀、按敌方意图留够格挡、集火危险目标、先上易伤再输出、不浪费过量格挡。
 *  - 战斗：0 费抽牌/回能/加资源的牌先打；药水按危险程度与类型择机使用。
 *  - 地图/奖励/商店/事件/休息：按血量、金币、牌组效率、职业资源与当前幕做启发式选择。
 */

import {
  GameEngine,
  computeAttackDamage,
  getCombatCardCost,
  getIntentInfo,
  getPotionCapacity,
  getShopPrice,
} from "./engine";
import { getCardDef, getCardLevel } from "./cards";
import { getEnemyDef } from "./enemies";
import { getSelectableNodeIds } from "./map";
import { eventOptionDisabledReason, getEventDef } from "./events";
import type { PlayerClass } from "./classes";
import type { CardInstance, CombatState, Effect, MapNode, RunState } from "./types";

// ---------------------------------------------------------------------------
// 对外类型
// ---------------------------------------------------------------------------

export interface AutoBotOptions {
  startingInscriptions?: string[];
  thirdCardGroupUnlocked?: boolean;
  dailyKey?: string | null;
  /** 是否使用药水（默认 true） */
  usePotions?: boolean;
  /** 是否领取宝箱夹层 / 商店的中立牌（默认 true） */
  takeNeutralCards?: boolean;
  /**
   * S32 诊断/抽样开关（默认 false）：让骑士也使用受限整回合规划。
   * 只影响 autoRunTactical 这一测试/平衡代理；正式游戏与默认平衡样本行为不变。
   */
  plannerAllClasses?: boolean;
  /** 诊断用：主循环每次读取快照后回调（不影响决策） */
  onStep?: (run: RunState) => void;
}

export interface AutoBotDeath {
  act: number;
  encounterId: string;
  encounterKind: string;
  turn: number;
  enemies: string[];
  enemyHp: number;
}

export interface AutoBotResult {
  seed: number;
  classId: PlayerClass;
  ascension: number;
  phase: string;
  ended: boolean;
  won: boolean;
  hp: number;
  maxHp: number;
  act: number;
  gold: number;
  relics: number;
  potions: number;
  fights: number;
  turns: number;
  steps: number;
  death: AutoBotDeath | null;
}

// ---------------------------------------------------------------------------
// 基础小工具
// ---------------------------------------------------------------------------

function classResource(run: RunState): number {
  const c = run.combat;
  if (!c) return 0;
  if (run.classId === "knight") return c.oath;
  if (run.classId === "witch") return c.arcane;
  return c.comboPoints;
}

function aliveEnemies(c: CombatState): { e: CombatState["enemies"][number]; i: number }[] {
  return c.enemies.map((e, i) => ({ e, i })).filter((x) => x.e.hp > 0);
}

/** 按当前意图精确计算「若现在结束回合，敌方回合会打出的总伤害」。 */
export function autoBotIncomingDamage(run: RunState): number {
  const c = run.combat;
  if (!c) return 0;
  let total = 0;
  for (const enemy of c.enemies) {
    if (enemy.hp <= 0) continue;
    const info = getIntentInfo(run, enemy);
    const def = getEnemyDef(enemy.defId);
    const moves = enemy.phase === 2 && def.phase2Moves ? def.phase2Moves : def.moves;
    const move = moves[info.moveIndex];
    if (!move || !move.damage) continue;
    const times = move.times ?? 1;
    // 玩家易伤在回合结束时先 -1，再结算敌方攻击：只有 ≥2 层才会影响这次敌方回合。
let per = computeAttackDamage(
      move.damage,
      enemy.statuses.strength,
      enemy.statuses.weak > 0,
      c.statuses.vulnerable >= 2,
    );
    if (run.ascension >= 2 && c.encounterKind === "battle") per = Math.floor(per * 1.1);
    if (run.ascension >= 8 && c.encounterKind === "elite") per = Math.floor(per * 1.1);
    if (run.ascension >= 9 && c.encounterKind === "boss") per = Math.floor(per * 1.1);
    if (run.inscriptions.includes("mist") && c.enemyTurnsCompleted < 2) per = Math.max(0, per - 2);
    total += per * times;
  }
  return total;
}

// ---------------------------------------------------------------------------
// 牌组 / 卡牌评分（奖励、升级、商店、事件选择共用）
// ---------------------------------------------------------------------------

interface DeckCtx {
  attacks: number;
  blocks: number;
  powers: number;
  size: number;
  aoeMult: number;
  blockMult: number;
}

function cardHasBlock(card: CardInstance): boolean {
  const level = getCardLevel(card.defId, card.upgraded);
  const scan = (effects: Effect[]): boolean =>
    effects.some(
      (e) =>
        e.op === "block" ||
        e.op === "blockIfOath" ||
        (e.op === "ifResource" && scan(e.effects)),
    );
  return scan(level.effects);
}

function deckContext(run: RunState): DeckCtx {
  let attacks = 0;
  let blocks = 0;
  let powers = 0;
  for (const card of run.deck) {
    const def = getCardDef(card.defId);
    if (def.type === "attack") attacks += 1;
    if (def.type === "power") powers += 1;
    if (cardHasBlock(card)) blocks += 1;
  }
  return {
    attacks,
    blocks,
    powers,
    size: run.deck.length,
    aoeMult: 1.3,
    blockMult: blocks < 4 ? 1.25 : blocks < 6 ? 1.1 : 1,
  };
}

function powerScore(key: string, amount: number): number {
  switch (key) {
    case "warSpirit":
      return amount * 5;
    case "indomitable":
      return amount * 0.65;
    case "toughness":
      return amount * 2.8;
    case "strengthDecay":
      return -amount * 2.4;
    case "oathShield":
      return amount * 2.4;
    case "elementalAttunement":
      return amount * 2.8;
    case "arcaneFocus2":
    case "arcaneFocus1":
      return 2.8;
    case "arcaneWard":
      return amount * 2.8;
    case "eternalFrost":
      return amount * 2.8;
    case "elementalIncarnation":
      return 4;
    case "hunterInstinct":
      return 2.8;
    case "tracker":
      return amount * 2.8;
    case "thousandShadows":
      return 4.5;
    case "corruptBlood":
      return 5.5;
    default:
      return amount * 2;
  }
}

function effectsScore(effects: Effect[], def: CardDefLike, ctx: DeckCtx, depth: number): number {
  let total = 0;
  for (const e of effects) {
    switch (e.op) {
      case "damage": {
        const times = e.times ?? 1;
        const all = (e.target ?? (def.target === "allEnemies" ? "allEnemies" : "target")) === "allEnemies";
        total += e.amount * times * (all ? ctx.aoeMult : 1);
        break;
      }
      case "block":
        total += e.amount * ctx.blockMult;
        break;
      case "blockIfOath":
        total += e.amount * 0.7 * ctx.blockMult;
        break;
      case "draw":
        total += e.amount * 3.4;
        break;
      case "applyDebuff": {
        const m = e.target === "allEnemies" ? ctx.aoeMult : 1;
        if (e.debuff === "weak") total += e.turns * 2.4 * m;
        else if (e.debuff === "vulnerable") total += e.turns * 2.8 * m;
        else if (e.debuff === "poison") total += e.turns * 1.45 * m;
        else total += e.turns * 0.8 * m;
        break;
      }
      case "buff": {
        if (e.buff === "strength") total += e.amount * 4;
        else if (e.buff === "tempStrength") total += e.amount * 1.6;
        else if (e.buff === "dexterity") total += e.amount * 3;
        else total += e.amount * 1.8;
        break;
      }
      case "power":
        total += powerScore(e.power, e.amount);
        break;
      case "loseHp":
        total -= e.amount * 1.1;
        break;
      case "heal":
        total += e.amount * 0.9;
        break;
      case "damageLastLoss":
        total += 5;
        break;
      case "execute":
        total += e.amount * 1.1;
        break;
      case "oathSlash":
        total += e.amount + e.bonus * 0.75;
        break;
      case "oathScaledDamageAll":
        total += (e.amount + e.perOath * 2) * ctx.aoeMult;
        break;
      case "discardHandDrawEnergy":
        total += 4.5;
        break;
      case "gainEnergy":
        total += 5;
        break;
      case "gainResource":
        total += e.amount * 2.5;
        break;
      case "ifResource":
        total += effectsScore(e.effects, def, ctx, depth + 1) * 0.78;
        break;
      case "resourceBurst":
        total += (e.base + e.perResource * 2.5) * (e.target === "allEnemies" ? ctx.aoeMult : 1) * 1.05;
        break;
      case "comboFlurry":
        total += e.base * 1.5 * ctx.aoeMult;
        break;
      case "multiplyPoison":
        total += 3.5;
        break;
      case "applyPoisonWithBonus":
        total += (e.base + e.bonus * 0.6) * 1.45;
        break;
      case "attackBonus":
        total += e.amount * 0.85;
        break;
      case "damageIfAttacked":
        total += e.amount + e.bonus * 0.7;
        break;
      case "raiseResourceCap":
        total += 3;
        break;
    }
  }
  return total;
}

type CardDefLike = ReturnType<typeof getCardDef>;

/** 卡牌对当前牌组的静态估值（约等于「这张牌在整局里值多少」）。用于选牌/升级/商店。 */
export function scoreCardForDeck(run: RunState, defId: string, upgraded = false): number {
  const def = getCardDef(defId);
  if (def.type === "curse") return -50;
  const ctx = deckContext(run);
  const level = getCardLevel(defId, upgraded);
  let pts = effectsScore(level.effects, def, ctx, 0);
  const cost = upgraded && def.upgradedCost !== undefined ? def.upgradedCost : def.cost;
  pts -= cost * 2.0;
  // 同名牌堆到 3 张收益递减（上限 3）
const owned = run.deck.filter((c) => c.defId === defId).length;
  if (owned >= 2) pts *= 0.85;
  // 牌组越厚，新牌越难抽到
if (run.deck.length >= 24) pts *= 0.9;
  return pts;
}

function upgradeGain(run: RunState, card: CardInstance): number {
  const base = scoreCardForDeck(run, card.defId, false);
  const up = scoreCardForDeck(run, card.defId, true);
  return up - base - (card.upgraded ? 100 : 0);
}

/** 最不值得保留的牌（移除服务 / 事件移除用）。 */
function worstCard(run: RunState): CardInstance | null {
  let worst: CardInstance | null = null;
  let worstScore = Infinity;
  for (const card of run.deck) {
    const def = getCardDef(card.defId);
    let score: number;
    if (def.type === "curse") score = -100;
    else score = scoreCardForDeck(run, card.defId, card.upgraded) + (card.upgraded ? 0.6 : 0);
    // 同名基础牌很多时优先删基础牌
if (card.defId === "strike") score -= 0.4;
    if (score < worstScore) {
      worstScore = score;
      worst = card;
    }
  }
  return worst;
}

function bestUpgradeCard(run: RunState): CardInstance | null {
  let best: CardInstance | null = null;
  let bestGain = 0.25;
  for (const card of run.deck) {
    if (card.upgraded) continue;
    if (getCardDef(card.defId).type === "curse") continue;
    const gain = upgradeGain(run, card);
    if (gain > bestGain) {
      bestGain = gain;
      best = card;
    }
  }
  return best;
}

function bestCopyCard(run: RunState): CardInstance | null {
  let best: CardInstance | null = null;
  let bestScore = -Infinity;
  for (const card of run.deck) {
    if (getCardDef(card.defId).type === "curse") continue;
    const s = scoreCardForDeck(run, card.defId, card.upgraded) + (card.upgraded ? 0.5 : 0);
    if (s > bestScore) {
      bestScore = s;
      best = card;
    }
  }
  return best;
}

// ---------------------------------------------------------------------------
// 遗物 / 铭文估值
// ---------------------------------------------------------------------------

const RELIC_VALUE: Record<string, number> = {
  "tattered-banner": 5,
  "cracked-orb": 5,
  "hunter-sigil": 5,
  "iron-amulet": 8,
  "ash-pendant": 4,
  "thorn-brooch": 5,
  "stamina-bracer": 5,
  "wolf-whistle": 6,
  "traveler-cloak": 8,
  "worn-coin": 5,
  "prayer-beads": 4,
  "sharpening-stone": 6,
  "shepherd-bell": 7,
  "astral-hourglass": 8,
  "blood-grail": 6,
  "potion-belt": 5,
  bellows: 5,
  "snake-fang": 4,
  "night-lantern": 8,
  "cleansing-censer": 5,
  "pocket-watch": 7,
  "blood-ledger": 6,
  "awakened-ember": 6,
  "greed-chalice": 4,
  "twin-hourglass": 9,
  "immortal-heart": 7,
  "duelist-gauntlet": 6,
  "ember-crown": 8.8,
  "eternal-wick": 9.6,
  "ashbearer-crown": 9,
};

function relicValue(run: RunState, id: string): number {
  let v = RELIC_VALUE[id] ?? 5;
  if (id === "ember-crown") {
    // 资源越容易堆高越强
if (run.classId === "knight") v = 9.3;
    if (run.classId === "witch") v = 8.6;
    if (run.classId === "ranger") v = 8.4;
  }
  if (id === "shepherd-bell" && run.player.maxHp <= 55) v -= 2;
  if (id === "bloodpact") v = 6;
  return v;
}

function inscriptionValue(run: RunState, id: string): number {
  const hpRatio = run.player.hp / run.player.maxHp;
  switch (id) {
    case "hunter":
      return 8.2;
    case "focus":
      return 7.5;
    case "starfire":
      return 7.2;
    case "vigil":
      return 6.6;
    case "bloodpact":
      return run.classId === "ranger" || run.classId === "knight" ? 7.4 : 5.8;
    case "ember":
      return 6 + run.ascension * 0.09;
    case "oathbreak":
      return 6.1;
    case "bulwark":
      return hpRatio < 0.5 ? 6.2 : 5.4;
    case "mist":
      return 5.3;
    case "resolve":
      return 4.8;
    case "ashgreed":
      return 4.2;
    case "ascetic":
      return 3;
    default:
      return 3;
  }
}

// ---------------------------------------------------------------------------
// 战斗：局面评分与推演
// ---------------------------------------------------------------------------

const WIN_SCORE = 1e7;
const LOSE_SCORE = -1e7;

function combatPowerScore(c: CombatState): number {
  const p = c.powers;
  return (
    p.warSpirit * 5 +
    p.indomitable * 0.65 +
    p.toughness * 2.8 +
    p.strengthDecay * -2.4 +
    p.oathShield * 2.4 +
    p.elementalAttunement * 2.8 +
    p.arcaneFocus2 * 2.8 +
    p.arcaneFocus1 * 2.8 +
    p.arcaneWard * 2.8 +
    p.eternalFrost * 2.8 +
    p.elementalIncarnation * 4 +
    p.hunterInstinct * 2.8 +
    p.tracker * 2.8 +
    p.thousandShadows * 4.5 +
    p.corruptBlood * 5.5
  );
}

/** 对「刚结束回合、进入下个玩家回合开始」的局面打分。越大越好。 */
function evaluateAfterEnemyTurn(run: RunState): number {
  if (run.phase === "defeat") return LOSE_SCORE;
  const c = run.combat;
  if (!c) return WIN_SCORE;
  if (c.outcome === "defeat") return LOSE_SCORE;
  if (c.outcome === "victory" || run.phase !== "combat") return WIN_SCORE + run.player.hp * 10;

  let s = run.player.hp * 1.0;
  for (const e of c.enemies) {
    if (e.hp <= 0) continue;
    s -= e.hp * 0.5;
    const poison = e.statuses.poison;
    if (poison > 0) s += Math.min(e.hp, (poison * (poison + 1)) / 2) * 0.6;
    if (e.statuses.burn > 0) s += Math.min(e.hp, e.statuses.burn) * 0.5;
    // 易伤留到下一回合：下回合的攻击会吃到加成（这里给一个保守的期望）
if (e.statuses.vulnerable > 0) s += Math.min(3, e.statuses.vulnerable) * 1.5;
    if (e.statuses.weak > 0) s += Math.min(3, e.statuses.weak) * 0.8;
  }
  s += c.statuses.strength * 3.5 + c.statuses.dexterity * 3 + c.statuses.thorns * 1.8;
  s += classResource(run) * 2.0;
  s += combatPowerScore(c);
  // 玩家身上的负面状态如果还会延续到下一个敌方回合，计一点小惩罚
  if (c.statuses.vulnerable > 1) s -= (c.statuses.vulnerable - 1) * 1.8;
  if (c.statuses.weak > 0) s -= c.statuses.weak * 2.2;
  if (c.statuses.poison > 0) s -= c.statuses.poison * 0.9;
  if (c.statuses.burn > 0) s -= c.statuses.burn * 0.7;
  return s;
}

/** 战斗快照的「瘦身」副本：推演时不需要地图/牌组全集，可显著降低 structuredClone 成本。 */
function slimForSimulation(run: RunState): RunState {
  return {
    ...run,
    map: null,
    deck: [],
    combat: run.combat ? { ...run.combat, log: run.combat.log.slice(-3) } : null,
  };
}

/** 推演：打出这张牌，然后直接结束回合（敌方行动），返回下一回合开始时的评分。失败返回 null。 */
function scorePlay(run: RunState, uid: string, target: number | undefined): number | null {
  let sim: GameEngine;
  try {
    sim = new GameEngine({ restore: slimForSimulation(run) });
    sim.playCard(uid, target);
  } catch {
    return null;
  }
  let mid: RunState;
  try {
    mid = sim.snapshot();
  } catch {
    return null;
  }
  if (mid.phase === "defeat" || mid.combat?.outcome === "defeat") return LOSE_SCORE;
  if (mid.phase !== "combat" || !mid.combat || mid.combat.outcome !== "ongoing") {
    return WIN_SCORE + mid.player.hp * 10;
  }
  try {
    sim.endTurn();
  } catch {
    return null;
  }
  return evaluateAfterEnemyTurn(sim.snapshot());
}

/** 推演：现在什么也不打、直接结束回合的评分。 */
function scoreStop(run: RunState): number {
  try {
    const sim = new GameEngine({ restore: slimForSimulation(run) });
    sim.endTurn();
    return evaluateAfterEnemyTurn(sim.snapshot());
  } catch {
    return Number.NEGATIVE_INFINITY;
  }
}

interface Play {
  uid: string;
  target?: number;
}

function legalPlays(run: RunState): Play[] {
  const c = run.combat;
  if (!c) return [];
  const plays: Play[] = [];
  for (const card of c.hand) {
    const def = getCardDef(card.defId);
    if (def.unplayable) continue;
    if (getCombatCardCost(run, c, card) > c.energy) continue;
    if (def.minResource !== undefined && classResource(run) < def.minResource) continue;
    if (def.target === "enemy") {
      for (const { i } of aliveEnemies(c)) plays.push({ uid: card.uid, target: i });
    } else {
      plays.push({ uid: card.uid });
    }
  }
  return plays;
}

// ---------------------------------------------------------------------------
// 整回合规划（女巫 / 游侠）：对「本回合还能打哪些牌」做带记忆的深度优先搜索，
// 叶子统一按「结束回合 → 敌方行动 → 下一回合开始」评分。相对单步贪心，它能规划多张牌
// 的连打顺序（如先打攻击攒连击点再打终结技、先导能再消耗奥能），也能正确给抽牌
//（抽到的牌可以在本回合继续打）与剩余能量定价。搜索只通过 GameEngine 的公开接口
//（restore 快照 + playCard/endTurn）推演，不读取任何随机数内部状态。
// 骑士保持原单步贪心，不受影响。
// ---------------------------------------------------------------------------

const PLAN_DEPTH = 3;
const PLAN_NODES = 600;

/** 本回合内「还会影响后续出牌/评分」的局面的紧凑指纹，用于记忆化合并重复路线。 */
function turnStateKey(run: RunState): string {
  const c = run.combat!;
  const p = c.powers;
  const parts: (string | number)[] = [
    c.energy, c.block, c.arcane, c.comboPoints, c.comboCount, c.attacksPlayedThisTurn, c.skillsPlayedThisTurn,
    c.nextAttackBonus, c.nextAttackBonusForCard, c.nextAttackBonusApplied ? 1 : 0,
    c.arcaneGainedThisTurn, c.arcaneConsumedThisTurn, c.firstPoisonApplied ? 1 : 0, c.drawPenaltyNextTurn,
    run.player.hp, run.player.maxHp, run.rng, c.enemyTurnsCompleted, c.exhaustPile.length, c.discardPile.length, c.drawPile.length,
    c.statuses.strength, c.statuses.dexterity, c.statuses.thorns, c.statuses.tempStrength,
    c.statuses.vulnerable, c.statuses.weak, c.statuses.poison, c.statuses.burn,
    p.warSpirit, p.indomitable, p.toughness, p.strengthDecay, p.oathShield, p.elementalAttunement,
    p.arcaneFocus2, p.arcaneFocus1, p.arcaneWard, p.eternalFrost, p.elementalIncarnation,
    p.hunterInstinct, p.tracker, p.thousandShadows, p.corruptBlood,
    c.hand.map((x) => x.uid + (x.upgraded ? "+" : "")).join(","),
  ];
  for (const e of c.enemies) {
    parts.push(
      e.defId, e.hp, e.block, e.phase, e.intentIndex, e.acts, e.lastMoves.join("."), e.usedOnce.join("."),
      e.statuses.strength, e.statuses.dexterity, e.statuses.thorns, e.statuses.tempStrength,
      e.statuses.vulnerable, e.statuses.weak, e.statuses.poison, e.statuses.burn,
    );
  }
  return parts.join("|");
}

interface SearchResult {
  value: number;
  play: Play | null;
  rest: Play[];
}

/**
 * 规划当前回合：返回最优路线（`rest` 是按顺序要打出的牌）。
 * `budget.left` 是本回合允许的推演次数；耗尽时已探索到的路线仍然可用。
 */
function planTurn(run: RunState, budget: { left: number }): SearchResult {
  const memo = new Map<string, SearchResult>();
  const stopValue = (state: RunState): number => {
    try {
      const sim = new GameEngine({ restore: slimForSimulation(state) });
      sim.endTurn();
      return evaluateAfterEnemyTurn(sim.snapshot());
    } catch {
      return Number.NEGATIVE_INFINITY;
    }
  };

  const solve = (state: RunState, depth: number): SearchResult => {
    const c = state.combat!;
    if (c.outcome !== "ongoing") return { value: evaluateAfterEnemyTurn(state), play: null, rest: [] };
    const key = turnStateKey(state);
    const hit = memo.get(key);
    if (hit) return hit;
    let best: SearchResult = { value: stopValue(state), play: null, rest: [] };
    if (depth > 0 && budget.left > 0) {
      for (const play of legalPlays(state)) {
        if (budget.left <= 0) break;
        budget.left -= 1;
        let sim: GameEngine;
        let mid: RunState;
        try {
          sim = new GameEngine({ restore: slimForSimulation(state) });
          sim.playCard(play.uid, play.target);
          mid = sim.snapshot();
        } catch {
          continue;
        }
        if (mid.phase === "defeat" || mid.combat?.outcome === "defeat") {
          if (LOSE_SCORE > best.value) best = { value: LOSE_SCORE, play, rest: [play] };
          continue;
        }
        if (mid.phase !== "combat" || !mid.combat || mid.combat.outcome !== "ongoing") {
          const v = WIN_SCORE + mid.player.hp * 10;
          if (v > best.value) best = { value: v, play, rest: [play] };
          continue;
        }
        let child: SearchResult;
        if (depth - 1 > 0 && budget.left > 0) child = solve(mid, depth - 1);
        else child = { value: stopValue(mid), play: null, rest: [] };
        if (child.value > best.value) best = { value: child.value, play, rest: [play, ...child.rest] };
      }
    }
    memo.set(key, best);
    return best;
  };

  return solve(run, PLAN_DEPTH);
}

/**
 * 0 费且纯赚的牌（抽牌 / 回能 / 加资源 / 临时力量 / 攻击加成）→ 先打，不参与「结束回合」比较，
 * 否则「抽到的牌在推演里会被弃掉」会让贪心低估它们。 */
function pickFreePlay(run: RunState): Play | null {
  const c = run.combat;
  if (!c) return null;
  for (const card of c.hand) {
    const def = getCardDef(card.defId);
    if (def.unplayable) continue;
    if (getCombatCardCost(run, c, card) !== 0) continue;
    if (def.minResource !== undefined && classResource(run) < def.minResource) continue;
    const level = getCardLevel(card.defId, card.upgraded);
    let good = false;
    let bad = false;
    for (const e of level.effects) {
      if (
        e.op === "draw" ||
        e.op === "gainEnergy" ||
        e.op === "gainResource" ||
        e.op === "attackBonus" ||
        (e.op === "buff" && e.buff === "tempStrength")
      ) {
        good = true;
      }
      if (e.op === "loseHp") bad = true;
    }
    if (!good || bad) continue;
    if (def.target === "enemy") {
      const target = c.enemies.findIndex((e) => e.hp > 0);
      if (target < 0) continue;
      return { uid: card.uid, target };
    }
    return { uid: card.uid };
  }
  return null;
}

// ---------------------------------------------------------------------------
// 药水
// ---------------------------------------------------------------------------

interface PotionPlan {
  index: number;
  target?: number;
  priority: number;
}

function planPotion(run: RunState): PotionPlan | null {
  const c = run.combat;
  if (!c || c.outcome !== "ongoing" || run.potions.length === 0) return null;
  const hpRatio = run.player.hp / run.player.maxHp;
  const incoming = autoBotIncomingDamage(run);
  const unblocked = Math.max(0, incoming - c.block);
  const lethal = unblocked >= run.player.hp;
  const kind = c.encounterKind;
  const danger = kind === "boss" ? 0.68 : kind === "elite" ? 0.58 : 0.46;
  const alive = aliveEnemies(c);
  const totalEnemyHp = alive.reduce((sum, x) => sum + x.e.hp, 0);
  const plays = legalPlays(run);
  const needsResourceCard = c.hand.some((card) => getCardDef(card.defId).minResource !== undefined);

  let best: PotionPlan | null = null;
  const consider = (index: number, priority: number, target?: number) => {
    if (priority <= 0) return;
    if (!best || priority > best.priority) best = { index, target, priority };
  };

  run.potions.forEach((id, index) => {
    switch (id) {
      case "heal": {
        if (lethal) consider(index, 120);
        else if (hpRatio < 0.5) consider(index, 70 + (0.5 - hpRatio) * 100);
        else if (hpRatio < 0.66) consider(index, 30);
        break;
      }
      case "iron": {
        if (lethal) consider(index, 100);
        else if (unblocked >= 10) consider(index, 30 + Math.min(12, unblocked));
        break;
      }
      case "fire": {
        // 能直接打死一个敌人时优先打「打死它最省伤害」的那个
        let bestKill: { i: number; saved: number } | null = null;
        for (const { e, i } of alive) {
          if (e.hp > 12) continue;
          const saved = autoBotEnemyIncoming(run, i);
          if (!bestKill || saved > bestKill.saved) bestKill = { i, saved };
        }
        if (bestKill) consider(index, 55 + bestKill.saved + (lethal ? 100 : 0), bestKill.i);
        else if (kind !== "battle" && hpRatio <= danger) consider(index, 24, alive[0]?.i);
        break;
      }
      case "poison": {
        if (alive.length === 0) break;
        const target = [...alive].sort((a, b) => b.e.hp - a.e.hp)[0].i;
        if (kind !== "battle" && totalEnemyHp >= 40) consider(index, 35, target);
        else if (hpRatio <= danger) consider(index, 20, target);
        break;
      }
      case "strength": {
        if (kind !== "battle" && hpRatio < 0.8) consider(index, 36);
        else if (hpRatio <= danger) consider(index, 24);
        break;
      }
      case "dexterity": {
        if (unblocked >= 6 && hpRatio < 0.75) consider(index, 35);
        break;
      }
      case "energy": {
        if (c.energy <= 1 && plays.length > 0 && (kind !== "battle" || hpRatio <= danger)) {
          consider(index, kind === "battle" ? 34 : 42);
        }
        break;
      }
      case "insight": {
        if (c.energy >= 1 && hpRatio <= danger) consider(index, 30);
        break;
      }
      case "ember": {
        if (needsResourceCard && classResource(run) < 1) consider(index, 38);
        else if (classResource(run) <= 1 && hpRatio <= danger) consider(index, 24);
        break;
      }
      case "cleanse": {
        const st = c.statuses;
        if (st.vulnerable >= 2 || st.weak >= 2 || st.poison >= 5 || st.burn >= 4) consider(index, 42);
        break;
      }
    }
  });

  const plan = best as PotionPlan | null;
  if (!plan) return null;
  if (plan.priority < 34) return null;
  return plan;
}

function autoBotEnemyIncoming(run: RunState, enemyIndex: number): number {
  const c = run.combat;
  const enemy = c?.enemies[enemyIndex];
  if (!c || !enemy || enemy.hp <= 0) return 0;
  const info = getIntentInfo(run, enemy);
  const def = getEnemyDef(enemy.defId);
  const moves = enemy.phase === 2 && def.phase2Moves ? def.phase2Moves : def.moves;
  const move = moves[info.moveIndex];
  if (!move || !move.damage) return 0;
  let per = computeAttackDamage(
    move.damage,
    enemy.statuses.strength,
    enemy.statuses.weak > 0,
    c.statuses.vulnerable >= 2,
  );
  if (run.ascension >= 2 && c.encounterKind === "battle") per = Math.floor(per * 1.1);
  if (run.ascension >= 8 && c.encounterKind === "elite") per = Math.floor(per * 1.1);
  if (run.ascension >= 9 && c.encounterKind === "boss") per = Math.floor(per * 1.1);
  if (run.inscriptions.includes("mist") && c.enemyTurnsCompleted < 2) per = Math.max(0, per - 2);
  return per * (move.times ?? 1);
}

// ---------------------------------------------------------------------------
// 地图
// ---------------------------------------------------------------------------

function deckStrength(run: RunState): number {
  const ctx = deckContext(run);
  let total = 0;
  for (const card of run.deck) total += scoreCardForDeck(run, card.defId, card.upgraded);
  return total / Math.max(1, run.deck.length) + ctx.attacks * 0.08;
}

function nodeValue(run: RunState, node: MapNode): number {
  const hp = run.player.hp / run.player.maxHp;
  const hasUpgrade = bestUpgradeCard(run) !== null;
  switch (node.type) {
    case "treasure":
      return 100;
    case "rest":
      if (hp < 0.62) return 94;
      return hasUpgrade ? 72 : 48;
    case "shop":
      return 58 + Math.min(24, run.gold / 8);
    case "event":
      return 57;
    case "elite": {
      const strong = deckStrength(run) >= 5.2;
      if (run.ascension >= 16) return hp >= 0.88 && strong ? 60 : 6;
      if (hp >= 0.8 && strong) return 66;
      if (hp >= 0.72) return 56;
      if (hp >= 0.62 && run.act === 1) return 44;
      return 6;
    }
    case "battle":
      return hp < 0.32 ? 24 : 50;
    case "boss":
      return 999;
    default:
      return 30;
  }
}

function chooseNextNode(run: RunState): string {
  const ids = getSelectableNodeIds(run);
  let bestId = ids[0];
  let best = -Infinity;
  for (const id of ids) {
    const node = run.map?.nodes[id];
    if (!node) continue;
    const v = nodeValue(run, node);
    if (v > best) {
      best = v;
      bestId = id;
    }
  }
  return bestId;
}

// ---------------------------------------------------------------------------
// 事件
// ---------------------------------------------------------------------------

function resolveEventChoice(
  engine: GameEngine,
  run: RunState,
  optionId: string,
  enabled: Map<string, true>,
): boolean {
  if (!enabled.has(optionId)) return false;
  const ev = getEventDef(run.currentEventId ?? "");
  const option = ev.options.find((o) => o.id === optionId);
  if (!option) return false;

  const has = (kind: string) => option.effects.some((e) => e.kind === kind);
  const effect = (kind: string) => option.effects.find((e) => e.kind === kind) as
    | { kind: string; count?: number }
    | undefined;

  if (has("copyCard")) {
    const card = bestCopyCard(run);
    if (!card) return false;
    engine.resolveEvent(optionId, card.uid);
    return true;
  }
  if (has("upgradeCard")) {
    const card = bestUpgradeCard(run) ?? run.deck.find((c) => !c.upgraded && getCardDef(c.defId).type !== "curse");
    if (!card) return false;
    engine.resolveEvent(optionId, card.uid);
    return true;
  }
  if (has("removeCards")) {
    const count = effect("removeCards")?.count ?? 2;
    const uids: string[] = [];
    const working: RunState = { ...run, deck: [...run.deck] };
    for (let i = 0; i < count; i++) {
      const w = worstCard(working);
      if (!w) break;
      uids.push(w.uid);
      working.deck = working.deck.filter((c) => c.uid !== w.uid);
    }
    if (uids.length !== count) return false;
    engine.resolveEvent(optionId, uids);
    return true;
  }
  if (has("removeCard")) {
    const card = worstCard(run);
    if (!card) return false;
    engine.resolveEvent(optionId, card.uid);
    return true;
  }
  engine.resolveEvent(optionId);
  return true;
}

function handleEvent(engine: GameEngine, run: RunState): void {
  const eventId = run.currentEventId;
  if (!eventId) {
    engine.resolveEvent("leave");
    return;
  }
  const ev = getEventDef(eventId);
  const enabled = new Map<string, true>();
  for (const o of ev.options) {
    if (!eventOptionDisabledReason(o, run)) enabled.set(o.id, true);
  }
  const can = (id: string) => enabled.has(id);
  const go = (id: string) => resolveEventChoice(engine, run, id, enabled);
  const leave = () => {
    if (!go("leave")) engine.resolveEvent("leave");
  };
  const hpRatio = run.player.hp / run.player.maxHp;
  const curses = run.deck.filter((c) => getCardDef(c.defId).type === "curse").length;

  switch (eventId) {
    case "extinguished-altar": {
      if (can("offer-hp") && run.player.hp > 22) {
        if (go("offer-hp")) return;
      }
      if (can("offer-potion") && run.potions.length >= Math.max(1, getPotionCapacity(run) - 0)) {
        if (go("offer-potion")) return;
      }
      break;
    }
    case "broken-sword-grave": {
      if (can("keep-watch") && go("keep-watch")) return;
      break;
    }
    case "bound-merchant": {
      if (run.act === 1 && hpRatio > 0.5 && can("take-bag")) {
        if (go("take-bag")) return;
      }
      if (can("take-curio") && go("take-curio")) return;
      if (can("take-bag") && go("take-bag")) return;
      break;
    }
    case "ember-trial": {
      if (can("accept") && hpRatio >= 0.78) {
        if (go("accept")) return;
      }
      break;
    }
    case "tower-gambler": {
      if (can("bet") && run.gold >= 40) {
        if (go("bet")) return;
      }
      break;
    }
    case "whispering-mist": {
      break; // leave: a rare card plus the Burden curse is not worth it
    }
    case "monastery-cellar": {
      if (can("tidy")) {
        if (go("tidy")) return;
      }
      if (can("carry") && hpRatio >= 0.8) {
        if (go("carry")) return;
      }
      break;
    }
    case "broken-icon": {
      if (can("clean")) {
        const w = worstCard(run);
        const wDef = w ? getCardDef(w.defId) : null;
        const wScore = w ? scoreCardForDeck(run, w.defId, w.upgraded) : 99;
        if (w && (wDef?.type === "curse" || wScore < 4.2)) {
          if (go("clean")) return;
        }
      }
      if (can("mend") && go("mend")) return;
      break;
    }
    case "nameless-requiem": {
      if (can("sing") && curses >= 1 && run.player.hp > curses * 5 + 8) {
        if (go("sing")) return;
      }
      if (can("listen") && go("listen")) return;
      break;
    }
    case "court-mirror-hall": {
      const copy = bestCopyCard(run);
      const copyScore = copy ? scoreCardForDeck(run, copy.defId, copy.upgraded) : -1;
      if (can("gaze") && copy && copyScore >= 6.5 && go("gaze")) return;
      if (can("gem") && hpRatio > 0.45 && go("gem")) return;
      if (can("smash") && go("smash")) return;
      break;
    }
    case "forgotten-spring": {
      if (can("drink") && (hpRatio < 0.5 || run.player.hp <= 25)) {
        if (go("drink")) return;
      }
      if (can("reach") && go("reach")) return;
      break;
    }
    case "keepers-sarcophagus": {
      if (can("relic") && go("relic")) return;
      break;
    }
    default:
      break;
  }
  leave();
}

// ---------------------------------------------------------------------------
// 商店
// ---------------------------------------------------------------------------

function handleShop(engine: GameEngine, run: RunState, takeNeutral: boolean): void {
  for (let guard = 0; guard < 30; guard++) {
    const s = engine.snapshot();
    const shop = s.shop;
    if (!shop) return;

    // 1) 移除服务：优先诅咒，其次差牌
    if (!shop.removalUsed) {
      const price = getShopPrice(s, 75 + 25 * s.removals);
      const w = worstCard(s);
      if (w && s.gold >= price) {
        const def = getCardDef(w.defId);
        const score = scoreCardForDeck(s, w.defId, w.upgraded);
        const worth = def.type === "curse" || w.defId === "strike" || w.defId === "defend" || score < 4.2;
        if (worth) {
          try {
            engine.buyShopRemove(w.uid);
            continue;
          } catch {
            // fall through
          }
        }
      }
    }

    // 2) 遗物：买得起就挑价值最高的
    {
      let bestIdx = -1;
      let bestVal = -Infinity;
      for (let i = 0; i < shop.relics.length; i++) {
        const offer = shop.relics[i];
        if (offer.sold || s.gold < offer.price) continue;
        const val = relicValue(s, offer.relicId) - offer.price * 0.012;
        if (val > bestVal) {
          bestVal = val;
          bestIdx = i;
        }
      }
      if (bestIdx >= 0) {
        try {
          engine.buyShopRelic(bestIdx);
          continue;
        } catch {
          // fall through
        }
      }
    }

    // 3) 职业牌：只买明显强、且买得起的
    {
      let bestIdx = -1;
      let bestVal = 0;
      for (let i = 0; i < shop.cards.length; i++) {
        const offer = shop.cards[i];
        if (offer.sold || s.gold < offer.price) continue;
        const score = scoreCardForDeck(s, offer.defId, offer.upgraded);
        const val = score - offer.price * 0.045;
        if (score >= 6.2 && val > bestVal) {
          bestVal = val;
          bestIdx = i;
        }
      }
      if (bestIdx >= 0) {
        try {
          engine.buyShopCard(bestIdx);
          continue;
        } catch {
          // fall through
        }
      }
    }

    // 4) 中立牌：便宜且好
if (takeNeutral) {
      let bestIdx = -1;
      let bestVal = 0;
      const neutral = shop.neutralCards ?? [];
      for (let i = 0; i < neutral.length; i++) {
        const offer = neutral[i];
        if (offer.sold || s.gold < offer.price) continue;
        const score = scoreCardForDeck(s, offer.defId, offer.upgraded);
        const val = score - offer.price * 0.045;
        if (val > bestVal && score >= 2.5) {
          bestVal = val;
          bestIdx = i;
        }
      }
      if (bestIdx >= 0) {
        try {
          engine.buyShopNeutralCard(bestIdx);
          continue;
        } catch {
          // fall through
        }
      }
    }

    // 5) 药水：有空位、且有余钱
    {
      const cap = getPotionCapacity(s);
      let bestIdx = -1;
      let bestPrice = Infinity;
      for (let i = 0; i < shop.potions.length; i++) {
        const offer = shop.potions[i];
        if (offer.sold || s.gold < offer.price) continue;
        if (s.potions.length >= cap) break;
        if (offer.price < bestPrice) {
          bestPrice = offer.price;
          bestIdx = i;
        }
      }
      if (bestIdx >= 0) {
        try {
          engine.buyShopPotion(bestIdx);
          continue;
        } catch {
          // fall through
        }
      }
    }

    break;
  }
  engine.leaveShop();
}

// ---------------------------------------------------------------------------
// 主循环
// ---------------------------------------------------------------------------

export function autoRunTactical(
  seed: number,
  classId: PlayerClass = "knight",
  ascension = 0,
  extra: AutoBotOptions = {},
): AutoBotResult {
  const engine = new GameEngine({
    seed,
    classId,
    ascension,
    startingInscriptions: extra.startingInscriptions,
    thirdCardGroupUnlocked: extra.thirdCardGroupUnlocked ?? true,
    dailyKey: extra.dailyKey ?? null,
  });
  engine.startRun();

  const usePotions = extra.usePotions !== false;
  const takeNeutral = extra.takeNeutralCards !== false;
  const plannerAllClasses = extra.plannerAllClasses === true;

  let steps = 0;
  let ended = false;
  let lastTurn = -1;
  let playsThisTurn = 0;
  let planTurnNo = -1;
  let planSeq: Play[] = [];

  while (steps++ < 6000) {
    const run = engine.snapshot();
    if (extra.onStep) extra.onStep(run);
    if (run.phase === "victory" || run.phase === "defeat") {
      ended = true;
      break;
    }

    if (run.phase === "ending") {
      engine.chooseEnding("rekindle");
      continue;
    }

    if (run.phase === "map") {
      // 战斗外的治疗药水：血量过低时直接喝
if (usePotions && run.player.hp / run.player.maxHp < 0.5) {
        const healIndex = run.potions.indexOf("heal");
        if (healIndex >= 0) {
          engine.usePotion(healIndex);
          continue;
        }
      }
      engine.enterNode(chooseNextNode(run));
      continue;
    }

    if (run.phase === "rest") {
      const row = run.map?.nodes[run.currentNodeId ?? ""]?.row ?? 0;
      const hp = run.player.hp / run.player.maxHp;
      const healThreshold = row >= 14 ? 0.7 : 0.56;
      if (hp < healThreshold) {
        engine.restHeal();
        continue;
      }
      const up = bestUpgradeCard(run);
      if (up) {
        engine.restUpgrade(up.uid);
        continue;
      }
      engine.restMeditate();
      continue;
    }

    if (run.phase === "treasure") {
      if (run.treasureCursed && !run.treasureOpened) {
        engine.openCursedTreasure();
        continue;
      }
      if (run.treasureNeutralCardId && !run.treasureNeutralTaken) {
        const score = scoreCardForDeck(run, run.treasureNeutralCardId, false);
        if (takeNeutral && score >= 2.4) {
          try {
            engine.takeTreasureNeutralCard();
            continue;
          } catch {
            // fall through
          }
        }
      }
      engine.continueTreasure();
      continue;
    }

    if (run.phase === "shop") {
      handleShop(engine, run, takeNeutral);
      continue;
    }

    if (run.phase === "event") {
      handleEvent(engine, run);
      continue;
    }

    if (run.phase === "reward") {
      const options = run.rewardOptions ?? [];
      let best: string | null = null;
      let bestScore = 2.6;
      for (const id of options) {
        const s = scoreCardForDeck(run, id, false);
        if (s > bestScore) {
          bestScore = s;
          best = id;
        }
      }
      engine.chooseReward(best);
      continue;
    }

    if (run.phase === "boss-reward" && run.bossReward) {
      const reward = run.bossReward;
      if (reward.cardOptions.length > 0 && reward.cardChosen === null) {
        let best = reward.cardOptions[0];
        let bestScore = -Infinity;
        for (const id of reward.cardOptions) {
          const s = scoreCardForDeck(run, id, false);
          if (s > bestScore) {
            bestScore = s;
            best = id;
          }
        }
        engine.chooseBossRewardCard(best);
        continue;
      }
      if (reward.relicOptions.length > 0 && reward.relicChosen === null) {
        let best = reward.relicOptions[0];
        let bestValue = -Infinity;
        for (const id of reward.relicOptions) {
          const v = relicValue(run, id);
          if (v > bestValue) {
            bestValue = v;
            best = id;
          }
        }
        engine.chooseBossRewardRelic(best);
        continue;
      }
      if (reward.inscriptionOptions.length > 0 && reward.inscriptionChosen === null) {
        let best = reward.inscriptionOptions[0];
        let bestValue = -Infinity;
        for (const id of reward.inscriptionOptions) {
          const v = inscriptionValue(run, id);
          if (v > bestValue) {
            bestValue = v;
            best = id;
          }
        }
        engine.chooseBossRewardInscription(best);
        continue;
      }
      // 防御：理论上不会走到这里（三项都已选完时引擎会自动推进）
break;
    }

    if (run.phase === "combat") {
      const c = run.combat;
      if (!c || c.outcome !== "ongoing") continue;
      if (lastTurn !== c.turn) {
        lastTurn = c.turn;
        playsThisTurn = 0;
      }
      if (playsThisTurn >= 40) {
        engine.endTurn();
        continue;
      }

      // 1) 药水
      if (usePotions) {
        const plan = planPotion(run);
        if (plan) {
          try {
            engine.usePotion(plan.index, plan.target);
            planTurnNo = -1;
            continue;
          } catch {
            // 药水使用失败（目标已死等）→ 继续正常出牌
          }
        }
      }

      // 女巫 / 游侠：整回合规划，按规划序列连续执行；序列失效或需要重排时重新规划
      // S32 诊断：plannerAllClasses=true 时骑士也走同一规划器（默认仍保持单步，不改正式游戏）。
      if (run.classId !== "knight" || plannerAllClasses) {
        if (planTurnNo !== c.turn || planSeq.length === 0) {
          const budget = { left: PLAN_NODES };
          const res = planTurn(run, budget);
          planSeq = res.rest;
          planTurnNo = c.turn;
          if (planSeq.length === 0) {
            // 当前局面下「现在结束回合」最优
            engine.endTurn();
            continue;
          }
        }
        while (planSeq.length > 0) {
          const p = planSeq[0];
          const legal = legalPlays(run).some((l) => l.uid === p.uid && l.target === p.target);
          if (legal) break;
          planSeq.shift();
        }
        if (planSeq.length > 0) {
          const p = planSeq.shift()!;
          engine.playCard(p.uid, p.target);
          playsThisTurn += 1;
          continue;
        }
        // 规划序列执行完但本回合仍在进行：重新规划（深度/预算受限时可能还有可打的牌）
        planTurnNo = -1;
        continue;
      }

      // 2) 0 费纯赚牌先打
      const free = pickFreePlay(run);
      if (free) {
        engine.playCard(free.uid, free.target);
        playsThisTurn += 1;
        continue;
      }

      // 3) 对每个合法出牌做「打出 → 结束回合」推演，击败「现在结束回合」
const plays = legalPlays(run);
      if (plays.length === 0) {
        engine.endTurn();
        continue;
      }
      let bestPlay: Play | null = null;
      let bestScore = scoreStop(run);
      for (const play of plays) {
        const score = scorePlay(run, play.uid, play.target);
        if (score !== null && score > bestScore) {
          bestScore = score;
          bestPlay = play;
        }
      }
      if (bestPlay) {
        engine.playCard(bestPlay.uid, bestPlay.target);
        playsThisTurn += 1;
      } else {
        engine.endTurn();
      }
      continue;
    }

    // 未知阶段 → 中止，避免死循环
    break;
  }

  const final = engine.snapshot();
  let death: AutoBotDeath | null = null;
  if (final.phase === "defeat" && final.combat) {
    death = {
      act: final.act,
      encounterId: final.combat.encounterId,
      encounterKind: final.combat.encounterKind,
      turn: final.combat.turn,
      enemies: final.combat.enemies.filter((e) => e.hp > 0).map((e) => e.name),
      enemyHp: final.combat.enemies.reduce((sum, e) => sum + Math.max(0, e.hp), 0),
    };
  }

  return {
    seed,
    classId,
    ascension,
    phase: final.phase,
    ended,
    won: final.phase === "victory",
    hp: final.player.hp,
    maxHp: final.player.maxHp,
    act: final.act,
    gold: final.gold,
    relics: final.relics.length,
    potions: final.potions.length,
    fights: final.stats.fightsWon,
    turns: final.stats.turns,
    steps,
    death,
  };
}
