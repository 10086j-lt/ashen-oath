export type CardClass = "knight" | "witch" | "ranger" | "neutral";
export type CardType = "attack" | "skill" | "power" | "curse";
export type CardRarity = "basic" | "common" | "uncommon" | "rare" | "curse";
export type TargetType = "enemy" | "none" | "allEnemies";

export type PlayerBuffKey = "strength" | "dexterity" | "thorns" | "tempStrength";
export type DebuffKey = "vulnerable" | "weak" | "poison" | "burn";
export type PowerKey =
  | "warSpirit"
  | "toughness"
  | "strengthDecay"
  | "oathShield"
  | "indomitable"
  | "elementalAttunement"
  | "arcaneFocus2"
  | "arcaneFocus1"
  | "arcaneWard"
  | "eternalFrost"
  | "elementalIncarnation"
  | "hunterInstinct"
  | "tracker"
  | "thousandShadows"
  | "corruptBlood";

export type ResourceKey = "arcane" | "combo";

export interface Statuses {
  strength: number;
  dexterity: number;
  thorns: number;
  tempStrength: number;
  vulnerable: number;
  weak: number;
  poison: number;
  burn: number;
}

export function emptyStatuses(): Statuses {
  return { strength: 0, dexterity: 0, thorns: 0, tempStrength: 0, vulnerable: 0, weak: 0, poison: 0, burn: 0 };
}

export interface CardInstance {
  uid: string;
  defId: string;
  upgraded: boolean;
}

export type Effect =
  | { op: "damage"; amount: number; times?: number; target?: "target" | "allEnemies" }
  | { op: "block"; amount: number }
  | { op: "blockIfOath"; amount: number }
  | { op: "draw"; amount: number }
  | { op: "applyDebuff"; debuff: DebuffKey; turns: number; target: "target" | "allEnemies" }
  | { op: "buff"; buff: PlayerBuffKey; amount: number }
  | { op: "power"; power: PowerKey; amount: number }
  | { op: "loseHp"; amount: number }
  | { op: "heal"; amount: number }
  | { op: "damageLastLoss"; cap: number }
  | { op: "execute"; amount: number; threshold: number }
  | { op: "oathSlash"; amount: number; bonus: number }
  | { op: "oathScaledDamageAll"; amount: number; perOath: number }
  | { op: "discardHandDrawEnergy" }
  | { op: "gainEnergy"; amount: number }
  | { op: "gainResource"; resource: ResourceKey; amount: number }
  | { op: "ifResource"; resource: ResourceKey; atLeast?: number; consume?: number; effects: Effect[] }
  | { op: "resourceBurst"; resource: ResourceKey; target: "target" | "allEnemies"; base: number; perResource: number }
  | { op: "comboFlurry"; base: number; extraHitsPerResource: number }
  | { op: "multiplyPoison"; factor: number }
  | { op: "applyPoisonWithBonus"; base: number; bonus: number }
  | { op: "attackBonus"; amount: number }
  | { op: "damageIfAttacked"; amount: number; bonus: number }
  | { op: "raiseResourceCap"; resource: ResourceKey; amount: number; max: number };

export interface CardLevel {
  text: string;
  effects: Effect[];
}

export interface CardDef {
  id: string;
  name: string;
  classId: CardClass;
  type: CardType;
  rarity: CardRarity;
  icon: string;
  cost: number;
  upgradedCost?: number;
  target: TargetType;
  exhaust?: boolean;
  /** 回合结束时不弃置（保留） */
  retain?: boolean;
  /** 需要至少该数量的职业资源才能打出（女巫：引火/奥能风暴/原初之炎） */
  minResource?: number;
  /** 不可打出（诅咒牌） */
  unplayable?: boolean;
  base: CardLevel;
  upgraded: CardLevel;
}

export type EnemyMoveKind = "attack" | "block" | "buff" | "debuff" | "summon";

export interface EnemyMove {
  name: string;
  kind: EnemyMoveKind;
  damage?: number;
  times?: number;
  block?: number;
  strength?: number;
  /** 该招从该敌人的第几次行动开始可用（1 起） */
  minAct?: number;
  /** 仅当敌人生命百分比不高于该值时使用（如处决）；不满足时改用 fallbackMove */
  requiresHpBelowPct?: number;
  /** 条件招式不满足时改用的招式下标 */
  fallbackMove?: number;
  /** 仅在整场战斗中使用一次（如食腐狼的嚎叫、沼泽史莱姆的分裂） */
  once?: boolean;
  playerWeak?: number;
  playerVulnerable?: number;
  /** 对玩家施加中毒层数 */
  playerPoison?: number;
  /** 对玩家施加灼烧层数 */
  playerBurn?: number;
  /** 自身失去生命（无视格挡；不触发荆棘） */
  selfDamage?: number;
  /** 自身回复生命（不超过最大生命） */
  heal?: number;
  /** 所有存活友方（含自身）获得力量 */
  allyStrength?: number;
  /** 自身获得荆棘 */
  thorns?: number;
  /** 玩家失去所有力量与敏捷 */
  stripPlayerBuffs?: boolean;
  /** 玩家当前职业资源减半（向下取整） */
  halvePlayerResource?: boolean;
  /** 将诅咒牌置入玩家弃牌堆 */
  addCursesToDiscard?: { defId: string; count: number }[];
  /** 命中时偷取金币（若玩家金币足够） */
  stealGold?: number;
  /** 召唤（无空位/达到上限时改用 fallbackDamage 攻击） */
  summon?: { defId: string; count?: number; maxCount: number; fallbackDamage?: number; fallbackBlock?: number };
}

export type EnemySelectMode = "cycle" | "random";

export interface EnemyDef {
  id: string;
  name: string;
  icon: string;
  maxHp: number;
  moves: EnemyMove[];
  /** 第二阶段招式（Boss 生命首次降至阈值以下后使用） */
  phase2Moves?: EnemyMove[];
  phaseThreshold?: number;
  /** 阶段 2 每个敌方回合开始时获得的格挡（如伪王的「不焚」） */
  phase2TurnStartBlock?: number;
  /** 阶段 2 每个敌方回合开始时获得的力量，最多叠加到 max（如初誓之影的「不灭初誓」） */
  phase2TurnStartStrength?: { amount: number; max: number };
  select: EnemySelectMode;
}

export interface EnemyState {
  uid: string;
  defId: string;
  name: string;
  icon: string;
  hp: number;
  maxHp: number;
  block: number;
  statuses: Statuses;
  intentIndex: number;
  acts: number;
  lastMoves: number[];
  phase: 1 | 2;
  usedOnce: number[];
  stolenGold: number;
}

export interface Powers {
  warSpirit: number;
  indomitable: number;
  toughness: number;
  strengthDecay: number;
  oathShield: number;
  elementalAttunement: number;
  arcaneFocus2: number;
  arcaneFocus1: number;
  arcaneWard: number;
  eternalFrost: number;
  elementalIncarnation: number;
  hunterInstinct: number;
  tracker: number;
  thousandShadows: number;
  corruptBlood: number;
}

export interface PlayedPower {
  defId: string;
  name: string;
  icon: string;
  text: string;
}

export type CombatOutcome = "ongoing" | "victory" | "defeat";
export type Phase =
  | "title"
  | "map"
  | "combat"
  | "reward"
  | "rest"
  | "treasure"
  | "shop"
  | "event"
  | "boss-reward"
  | "ending"
  | "victory"
  | "defeat";

export type NodeType = "battle" | "elite" | "event" | "shop" | "rest" | "treasure" | "boss";

export type Ending = "rekindle" | "extinguish" | "new-oath";

export interface MapNode {
  id: string;
  row: number;
  col: number;
  type: NodeType;
  encounterId?: string;
  next: string[];
}

export interface ActMap {
  rows: string[][];
  nodes: Record<string, MapNode>;
}

export interface ShopCardOffer {
  defId: string;
  upgraded: boolean;
  price: number;
  sold: boolean;
}

export interface ShopRelicOffer {
  relicId: string;
  price: number;
  sold: boolean;
}

export interface ShopPotionOffer {
  potionId: string;
  price: number;
  sold: boolean;
}

export interface ShopState {
  cards: ShopCardOffer[];
  /** 中立牌货架（不占职业卡牌的 5 个位置；旧存档可能没有该字段） */
  neutralCards?: ShopCardOffer[];
  relics: ShopRelicOffer[];
  potions: ShopPotionOffer[];
  removalUsed: boolean;
  refreshes: number;
}

export interface CombatState {
  encounterId: string;
  nodeId: string | null;
  encounterKind: "battle" | "elite" | "boss";
  encounterIndex: number;
  turn: number;
  enemies: EnemyState[];
  drawPile: CardInstance[];
  hand: CardInstance[];
  discardPile: CardInstance[];
  exhaustPile: CardInstance[];
  energy: number;
  maxEnergy: number;
  block: number;
  statuses: Statuses;
  oath: number;
  arcane: number;
  maxArcane: number;
  comboPoints: number;
  maxComboPoints: number;
  comboCount: number;
  attacksPlayedThisTurn: number;
  skillsPlayedThisTurn: number;
  nextAttackBonus: number;
  nextAttackBonusForCard: number;
  nextAttackBonusApplied: boolean;
  arcaneGainedThisTurn: number;
  arcaneConsumedThisTurn: number;
  firstPoisonApplied: boolean;
  drawPenaltyNextTurn: number;
  inscriptionAttackDiscountUsed: boolean;
  inscriptionPowerDiscountUsed: boolean;
  censerUsed: boolean;
  immortalHeartUsed: boolean;
  powers: Powers;
  powersPlayed: PlayedPower[];
  log: string[];
  damageTakenThisEnemyPhase: number;
  lastEnemyTurnDamage: number;
  enemyTurnsCompleted: number;
  outcome: CombatOutcome;
}

export interface RunStats {
  fightsWon: number;
  enemiesDefeated: number;
  cardsPlayed: number;
  damageDealt: number;
  turns: number;
}

export interface BossRewardState {
  cardOptions: string[];
  relicOptions: string[];
  inscriptionOptions: string[];
  cardChosen: string | null;
  relicChosen: string | null;
  inscriptionChosen: string | null;
}

export interface RunState {
  seed: number;
  startedAt: number;
  rng: number;
  nextUid: number;
  phase: Phase;
  classId: CardClass;
  /** 当前幕（1–3） */
  act: 1 | 2 | 3;
  /** 本局是否已解锁该职业的第 3 组牌（完成 5 局后由元进度解锁） */
  thirdCardGroupUnlocked: boolean;
  /** 本局进阶难度（0 = 无进阶；1–20 效果叠加） */
  ascension: number;
  /** 每日试炼日期键（YYYY-MM-DD）；普通局为 null */
  dailyKey: string | null;
  /** 兼容直通模式（测试用）；地图模式为空数组 */
  encounterIndex: number;
  encounterIds: string[];
  /** 第一幕地图；直通模式下为 null */
  map: ActMap | null;
  currentNodeId: string | null;
  /** 本幕实际走过的节点 id（按进入顺序，从起点到当前节点）；旧存档可缺省，UI 会按当前节点安全降级 */
  pathNodeIds?: string[];
  player: { hp: number; maxHp: number };
  gold: number;
  potions: string[];
  /** 本局已选择的余烬铭文（不可重复） */
  inscriptions: string[];
  /** 已收集的真名灰烬（0–3）；用于隐藏终局 */
  trueNameEmbers: number;
  /** 余烬之铭的免死是否已使用 */
  emberInscriptionUsed: boolean;
  /** 已购买过的移除卡牌服务次数（75 起，每次 +25） */
  removals: number;
  deck: CardInstance[];
  relics: string[];
  combat: CombatState | null;
  rewardOptions: string[] | null;
  rewardRelicId: string | null;
  treasureRelicId: string | null;
  treasureGold: number;
  treasureCursed: boolean;
  treasureOpened: boolean;
  /** 普通宝箱夹层中待领取的中立牌；旧存档可缺省 */
  treasureNeutralCardId?: string | null;
  /** 夹层中立牌是否已领取；旧存档可缺省 */
  treasureNeutralTaken?: boolean;
  shop: ShopState | null;
  currentEventId: string | null;
  eventsSeen: string[];
  eventState: Record<string, number>;
  /** 下一场战斗开始时，所有敌人获得的力量（如事件「修道院地窖」） */
  nextBattleEnemyStrength: number;
  /** 最终结局（重燃/熄灭/新誓）；未选择结局时为 null */
  ending: Ending | null;
  /** 是否已经击败隐藏 Boss 初誓之影（用于最终选择界面） */
  hiddenBossDefeated: boolean;
  bossReward: BossRewardState | null;
  stats: RunStats;
}

export interface IntentInfo {
  moveIndex: number;
  kind: EnemyMoveKind;
  name: string;
  summary: string;
  detail: string;
}
