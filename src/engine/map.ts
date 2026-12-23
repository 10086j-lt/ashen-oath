import {
  ACT2_EARLY_PATROLS,
  ACT2_ELITE_ENCOUNTERS,
  ACT2_MID_PATROLS,
  ACT3_EARLY_PATROLS,
  ACT3_ELITE_ENCOUNTERS,
  ACT3_MID_PATROLS,
  BOSS3_ENCOUNTER,
  BOSS2_ENCOUNTER,
  BOSS_ENCOUNTER,
  EARLY_PATROLS,
  ELITE_ENCOUNTERS,
  MID_PATROLS,
} from "./encounters";
import { nextRandom } from "./rng";
import { getEliteWeight, normalizeAscension } from "./ascension";
import type { ActMap, MapNode, NodeType, RunState } from "./types";

export const ACT_ROWS = 15;
/** 终版设计 §6.1：每层最多 7 列，Boss 固定在居中列 3。 */
export const ACT_COLS = 7;
export const BOSS_COL = 3;

export const NODE_TYPE_LABEL: Record<NodeType, string> = {
  battle: "战斗",
  event: "事件",
  elite: "精英",
  shop: "商店",
  rest: "休息",
  treasure: "宝箱",
  boss: "首领",
};

export const NODE_TYPE_ICON: Record<NodeType, string> = {
  battle: "crossed-swords",
  event: "scroll-unfurled",
  elite: "black-knight-helm",
  shop: "gold-stack",
  rest: "healing",
  treasure: "gem-pendant",
  boss: "crown-coin",
};

/** 固定展示顺序：路线摘要、图例与类型计数都沿用此顺序，保证不同语言下顺序稳定。 */
export const NODE_TYPE_ORDER: NodeType[] = ["battle", "event", "elite", "shop", "rest", "treasure", "boss"];

/** 节点权重（终版设计 §6：普通战斗 / 事件 / 精英 / 商店 / 休息 = 45 / 22 / 12 / 8 / 13） */
const TYPE_WEIGHT: Partial<Record<NodeType, number>> = {
  battle: 45,
  event: 22,
  elite: 12,
  shop: 8,
  rest: 13,
};

function pick<T>(rng: { rng: number }, list: T[]): T {
  return list[Math.floor(nextRandom(rng) * list.length)];
}

/**
 * 每层允许的节点类型（§6.1）：
 * - 第 1 层全战斗、第 8 层全宝箱、第 14 层全休息、第 15 层 Boss；
 * - 精英 5–13、商店 3–13、事件 2–13；
 * - 休息 6–12：第 13 层如果放休息，它到第 14 层休息的每条边都会构成
 *   “连续两个非战斗同类型节点”，因此按路径约束排除（旧范围 6–13 的可用部分）。
 */
const REST_MAX_ROW = 12;

function allowedTypesForRow(row: number): NodeType[] {
  if (row === 1) return ["battle"];
  if (row === 8) return ["treasure"];
  if (row === 14) return ["rest"];
  if (row === 15) return ["boss"];
  const allowed: NodeType[] = ["battle", "event"];
  if (row >= 3) allowed.push("shop");
  if (row >= 5) allowed.push("elite");
  if (row >= 6 && row <= REST_MAX_ROW) allowed.push("rest");
  return allowed;
}

/** 按权重掷一个节点类型（固定层不消耗 RNG；精英使用进阶后的权重）。 */
function nodeTypeForRow(row: number, rng: { rng: number }, ascension = 0): NodeType {
  const allowed = allowedTypesForRow(row);
  if (allowed.length === 1) return allowed[0];
  const weightOf = (type: NodeType) => (type === "elite" ? getEliteWeight(ascension) : TYPE_WEIGHT[type] ?? 0);
  const total = allowed.reduce((sum, type) => sum + weightOf(type), 0);
  let roll = nextRandom(rng) * total;
  for (const type of allowed) {
    roll -= weightOf(type);
    if (roll <= 0) return type;
  }
  return allowed[allowed.length - 1] ?? "battle";
}

/* ------------------------------------------------------------------
 * §6.1 七列分支地图的结构生成
 *
 * 1) 自底向上为每层选一组列（3–4 个，0..6），并枚举相邻两层之间所有满足
 *    “列差 ≤ 1、同一对层不交叉、每个节点至少一入一出”的连线方案；
 * 2) 按权重给非固定层掷节点类型；
 * 3) 确定性修复：补足精英/商店/事件/休息下限，再补足“至少 4 条完整路径经过精英”；
 * 4) 用 meetsActMapConstraints 做完整自检，不满足就重试（只消耗传入 rng）。
 * ------------------------------------------------------------------ */

interface EdgeSpan {
  lo: number;
  hi: number;
}

/** 每个源节点对应的目标列下标区间（闭区间），按源节点列升序排列。 */
type BoundaryPlan = EdgeSpan[];

interface ColumnPlan {
  columns: number[][];
  /** plans[r] 是第 r+1 层到第 r+2 层的连线方案（0 基）。 */
  plans: BoundaryPlan[];
}

const BOUNDARY_PLAN_CACHE = new Map<string, BoundaryPlan[]>();

/**
 * 枚举 from 层到 to 层的所有合法连线方案：
 * - 每个源节点连接目标层的一个连续列区间（非空）；
 * - 相邻源节点的区间要么共享边界目标（合流/分流），要么首尾相接；
 * - 区间内每个目标的列差都 ≤ 1；
 * - 所有目标都被覆盖、最后一个目标必须落在最后一个源节点的区间内。
 * 按源列升序遍历区间天然保证同一对层之间的边不交叉。
 */
function boundaryPlans(fromCols: number[], toCols: number[]): BoundaryPlan[] {
  const m = fromCols.length;
  const n = toCols.length;
  if (m === 0 || n === 0) return [];
  const key = `${fromCols.join(",")}|${toCols.join(",")}`;
  const cached = BOUNDARY_PLAN_CACHE.get(key);
  if (cached) return cached;
  const ranges = fromCols.map((col) => {
    let lo = n;
    let hi = -1;
    for (let j = 0; j < n; j++) {
      if (Math.abs(col - toCols[j]) <= 1) {
        lo = Math.min(lo, j);
        hi = j;
      }
    }
    return { lo, hi };
  });
  const out: BoundaryPlan[] = [];
  const acc: EdgeSpan[] = [];
  const walk = (i: number, lo: number) => {
    if (i >= m) return;
    const range = ranges[i];
    if (lo < range.lo || lo > range.hi) return;
    for (let hi = lo; hi <= range.hi; hi++) {
      if (i === m - 1) {
        if (hi !== n - 1) continue;
        acc.push({ lo, hi });
        out.push(acc.map((span) => ({ ...span })));
        acc.pop();
        continue;
      }
      acc.push({ lo, hi });
      walk(i + 1, hi); // 共享边界目标：下一源节点的区间从同一目标开始
      if (hi + 1 < n) walk(i + 1, hi + 1); // 不共享：下一区间从 hi+1 开始
      acc.pop();
    }
  };
  walk(0, 0);
  BOUNDARY_PLAN_CACHE.set(key, out);
  return out;
}

function columnCombinations(count: number, maxCol = ACT_COLS - 1): number[][] {
  const out: number[][] = [];
  const acc: number[] = [];
  const walk = (start: number) => {
    if (acc.length === count) {
      out.push([...acc]);
      return;
    }
    const need = count - acc.length;
    for (let col = start; col <= maxCol - need + 1; col++) {
      acc.push(col);
      walk(col + 1);
      acc.pop();
    }
  };
  walk(0);
  return out;
}

function maxColumnGap(cols: number[]): number {
  let gap = 0;
  for (let i = 1; i < cols.length; i++) gap = Math.max(gap, cols[i] - cols[i - 1]);
  return gap;
}

/** 候选列集合只保留相邻列距 ≤ 2 的组合，保证上下层总有可覆盖的连线方案。 */
const COLUMN_SETS: Record<3 | 4, number[][]> = {
  3: columnCombinations(3).filter((cols) => maxColumnGap(cols) <= 2),
  4: columnCombinations(4).filter((cols) => maxColumnGap(cols) <= 2),
};

function pickCompatibleColumn(
  rng: { rng: number },
  count: 3 | 4,
  nextCols: number[],
): { cols: number[]; plan: BoundaryPlan } | null {
  const feasible: { cols: number[]; plans: BoundaryPlan[] }[] = [];
  for (const cols of COLUMN_SETS[count]) {
    const plans = boundaryPlans(cols, nextCols);
    if (plans.length > 0) feasible.push({ cols, plans });
  }
  if (feasible.length === 0) return null;
  const chosen = feasible[Math.floor(nextRandom(rng) * feasible.length)];
  const plan = chosen.plans[Math.floor(nextRandom(rng) * chosen.plans.length)];
  return { cols: chosen.cols, plan };
}

/**
 * 自底向上（第 14 层 → 第 1 层）选列并选连线方案。
 * 第 14 层 1–3 个休息点只放在 Boss 列 3 的左右一列内（1 个时固定列 3）；
 * 其余层随机 3 或 4 个节点，并只从与下一层存在合法连线的列集合里挑。
 */
function chooseColumnPlan(rng: { rng: number }): ColumnPlan | null {
  const columns: number[][] = Array.from({ length: ACT_ROWS }, () => []);
  const plans: BoundaryPlan[] = Array.from({ length: ACT_ROWS - 1 }, () => []);
  columns[14] = [BOSS_COL];
  const restCount = 1 + Math.floor(nextRandom(rng) * 3);
  columns[13] = restCount === 1 ? [3] : restCount === 2 ? [2, 4] : [2, 3, 4];
  const tailPlans = boundaryPlans(columns[13], columns[14]);
  if (tailPlans.length === 0) return null;
  plans[13] = tailPlans[Math.floor(nextRandom(rng) * tailPlans.length)];

  for (let r = ACT_ROWS - 3; r >= 0; r--) {
    const preferred: 3 | 4 = nextRandom(rng) < 0.5 ? 3 : 4;
    const order: (3 | 4)[] = [preferred, preferred === 3 ? 4 : 3];
    let placed = false;
    for (const count of order) {
      const picked = pickCompatibleColumn(rng, count, columns[r + 1]);
      if (!picked) continue;
      columns[r] = picked.cols;
      plans[r] = picked.plan;
      placed = true;
      break;
    }
    if (!placed) return null;
  }
  return { columns, plans };
}

function createDraftMap(plan: ColumnPlan): ActMap {
  const rows: string[][] = plan.columns.map((cols, r) => cols.map((col) => `n-${r + 1}-${col}`));
  const nodes: Record<string, MapNode> = {};
  plan.columns.forEach((cols, r) => {
    cols.forEach((col) => {
      const id = `n-${r + 1}-${col}`;
      nodes[id] = { id, row: r + 1, col, type: "battle", next: [] };
    });
  });
  for (let r = 0; r < ACT_ROWS - 1; r++) {
    const from = rows[r];
    const to = rows[r + 1];
    plan.plans[r].forEach((span, i) => {
      for (let j = span.lo; j <= span.hi; j++) nodes[from[i]].next.push(to[j]);
    });
  }
  return { rows, nodes };
}

/** 能否把 node 改成 type：行范围允许，且不会与相邻节点形成“连续两个非战斗同类型”。 */
function canSetType(map: ActMap, node: MapNode, type: NodeType): boolean {
  if (node.type === type) return true;
  if (!allowedTypesForRow(node.row).includes(type)) return false;
  if (type === "battle") return true;
  for (const other of Object.values(map.nodes)) {
    if (other.id === node.id || other.type !== type) continue;
    if (node.next.includes(other.id) || other.next.includes(node.id)) return false;
  }
  return true;
}

function countType(map: ActMap, type: NodeType): number {
  return Object.values(map.nodes).filter(
    (node) => node.type === type && (type !== "rest" || node.row !== 14),
  ).length;
}

/**
 * 修复“同一路径上连续两个非战斗同类型节点”：
 * 按行从上到下扫描每条边，若 from 与 to 同为非战斗类型，则把后继 to 改回普通战斗。
 * 改成战斗不会引入新的冲突；被改掉的下限/精英路径由后续 repair 负责补回。
 */
function repairConsecutiveTypes(map: ActMap): void {
  for (let r = 0; r < ACT_ROWS - 1; r++) {
    for (const id of map.rows[r]) {
      const node = map.nodes[id];
      if (node.type === "battle") continue;
      for (const targetId of node.next) {
        const target = map.nodes[targetId];
        if (target && target.type === node.type) target.type = "battle";
      }
    }
  }
}

const TYPE_MINIMA: [Exclude<NodeType, "battle" | "treasure" | "boss">, number][] = [
  ["elite", 2],
  ["shop", 2],
  ["event", 3],
  ["rest", 2],
];

/** 把普通战斗节点确定性升级为缺少的类型，补足每幕最低数量（只消耗传入 rng）。 */
function repairTypeMinima(map: ActMap, rng: { rng: number }): void {
  for (const [type, minimum] of TYPE_MINIMA) {
    let guard = 0;
    while (countType(map, type) < minimum && guard++ < 200) {
      const candidates = Object.values(map.nodes).filter(
        (node) => node.type === "battle" && canSetType(map, node, type),
      );
      if (candidates.length === 0) break;
      pick(rng, candidates).type = type;
    }
  }
}

/** 不经过任何精英节点的路径计数（前向/后向），用于“经过精英的路径数”和修复打分。 */
function computeEliteFreeCounts(map: ActMap): { from: Record<string, number>; to: Record<string, number> } {
  const rows = map.rows;
  const from: Record<string, number> = {};
  const to: Record<string, number> = {};
  for (let r = 0; r < rows.length; r++) {
    for (const id of rows[r]) {
      const node = map.nodes[id];
      if (!node) continue;
      if (node.type === "elite") {
        from[id] = 0;
        continue;
      }
      if (r === 0) from[id] = 1;
      const ways = from[id] ?? 0;
      if (ways === 0) continue;
      for (const targetId of node.next) from[targetId] = (from[targetId] ?? 0) + ways;
    }
  }
  for (let r = rows.length - 1; r >= 0; r--) {
    for (const id of rows[r]) {
      const node = map.nodes[id];
      if (!node) continue;
      if (node.type === "elite") {
        to[id] = 0;
        continue;
      }
      if (r === rows.length - 1) {
        to[id] = 1;
        continue;
      }
      let sum = 0;
      for (const targetId of node.next) sum += to[targetId] ?? 0;
      to[id] = sum;
    }
  }
  return { from, to };
}

/**
 * 若经过精英的完整路径不足 4 条，就在第 5–13 层（第 8 层宝箱除外）选一个
 * “当前不在精英上、改精英后新覆盖路径最多”的节点升为精英，并补回类型下限。
 * 每次至少多覆盖 1 条路径，故最多再升 4 个节点。
 */
function repairElitePaths(map: ActMap, rng: { rng: number }): void {
  let guard = 0;
  while (countElitePaths(map) < 4 && guard++ < 80) {
    const { from, to } = computeEliteFreeCounts(map);
    let best: MapNode[] = [];
    let bestScore = 0;
    for (const node of Object.values(map.nodes)) {
      if (node.row < 5 || node.row > 13 || node.row === 8) continue;
      if (node.type === "elite") continue;
      if (!canSetType(map, node, "elite")) continue;
      const score = (from[node.id] ?? 0) * (to[node.id] ?? 0);
      if (score > bestScore) {
        bestScore = score;
        best = [node];
      } else if (score === bestScore && score > 0) {
        best.push(node);
      }
    }
    if (bestScore <= 0 || best.length === 0) break;
    pick(rng, best).type = "elite";
    repairTypeMinima(map, rng);
  }
}

/** 完整自检：行结构、列范围、连线（列差/排序/非交叉/覆蓋）、类型与路径数量约束。 */
function meetsActMapConstraints(map: ActMap): boolean {
  const { rows, nodes } = map;
  if (rows.length !== ACT_ROWS) return false;
  let total = 0;
  for (let r = 0; r < ACT_ROWS; r++) {
    const row = rows[r];
    const min = r === 13 ? 1 : r === 14 ? 1 : 3;
    const max = r === 13 ? 3 : r === 14 ? 1 : 4;
    if (row.length < min || row.length > max) return false;
    let prevCol = -1;
    for (const id of row) {
      const node = nodes[id];
      if (!node || node.row !== r + 1) return false;
      if (node.col <= prevCol || node.col < 0 || node.col >= ACT_COLS) return false;
      if (id !== `n-${r + 1}-${node.col}`) return false;
      prevCol = node.col;
      total++;
    }
  }
  if (Object.keys(nodes).length !== total) return false;
  const bossId = rows[14]?.[0];
  if (rows[14]?.length !== 1 || !bossId || nodes[bossId].col !== BOSS_COL || nodes[bossId].type !== "boss") {
    return false;
  }

  for (const node of Object.values(nodes)) {
    if (!allowedTypesForRow(node.row).includes(node.type)) return false;
    if (node.type === "boss") {
      if (node.next.length !== 0) return false;
    } else if (node.next.length === 0) {
      return false;
    }
    let prevCol = -1;
    for (const targetId of node.next) {
      const target = nodes[targetId];
      if (!target) return false;
      if (target.row !== node.row + 1) return false;
      if (Math.abs(target.col - node.col) > 1) return false;
      if (target.col <= prevCol) return false;
      prevCol = target.col;
      if (node.type === target.type && node.type !== "battle") return false;
    }
  }

  const incoming: Record<string, number> = {};
  for (let r = 0; r < ACT_ROWS - 1; r++) {
    let previousMaxCol = -1;
    for (const id of rows[r]) {
      const node = nodes[id];
      if (node.next.length === 0) return false;
      if (previousMaxCol > nodes[node.next[0]].col) return false;
      for (const targetId of node.next) {
        incoming[targetId] = (incoming[targetId] ?? 0) + 1;
        previousMaxCol = Math.max(previousMaxCol, nodes[targetId].col);
      }
    }
  }
  for (let r = 1; r < ACT_ROWS; r++) {
    for (const id of rows[r]) if ((incoming[id] ?? 0) < 1) return false;
  }

  const forward = new Set<string>(rows[0]);
  for (let r = 0; r < ACT_ROWS; r++) {
    for (const id of rows[r]) {
      if (!forward.has(id)) continue;
      for (const targetId of nodes[id].next) forward.add(targetId);
    }
  }
  if (forward.size !== total) return false;
  const backward = new Set<string>([bossId]);
  for (let r = ACT_ROWS - 2; r >= 0; r--) {
    for (const id of rows[r]) {
      if (nodes[id].next.some((targetId) => backward.has(targetId))) backward.add(id);
    }
  }
  if (backward.size !== total) return false;

  for (const [type, minimum] of TYPE_MINIMA) {
    if (countType(map, type) < minimum) return false;
  }
  if (countCompletePaths(map) < 4) return false;
  if (countElitePaths(map) < 4) return false;
  return true;
}

/** 重试耗尽时的确定性保底结构（正常情况不会走到；同样满足 §6.1 全部约束）。 */
function buildFallbackMap(): ActMap {
  const columns: number[][] = [
    [0, 2, 4, 6],
    [0, 2, 4, 6],
    [0, 2, 4, 6],
    [0, 2, 4, 6],
    [0, 2, 4, 6],
    [0, 2, 4, 6],
    [0, 2, 4, 6],
    [1, 3, 5],
    [0, 2, 4],
    [0, 2, 4],
    [0, 2, 4],
    [0, 2, 4],
    [1, 3, 5],
    [2, 3, 4],
    [3],
  ];
  const plan: ColumnPlan = { columns, plans: Array.from({ length: ACT_ROWS - 1 }, () => []) };
  for (let r = 0; r < ACT_ROWS - 1; r++) {
    const plans = boundaryPlans(columns[r], columns[r + 1]);
    if (plans.length === 0) throw new Error("fallback map column plan is infeasible");
    plan.plans[r] = plans[0];
  }
  const map = createDraftMap(plan);
  const typesByRow: NodeType[][] = [
    ["battle", "battle", "battle", "battle"],
    ["event", "event", "event", "battle"],
    ["shop", "battle", "battle", "shop"],
    ["battle", "battle", "battle", "battle"],
    ["elite", "elite", "elite", "elite"],
    ["rest", "battle", "battle", "rest"],
    ["battle", "battle", "battle", "battle"],
    ["treasure", "treasure", "treasure"],
    ["battle", "battle", "battle"],
    ["battle", "battle", "battle"],
    ["battle", "battle", "battle"],
    ["battle", "battle", "battle"],
    ["battle", "battle", "battle"],
    ["rest", "rest", "rest"],
    ["boss"],
  ];
  map.rows.forEach((rowIds, r) =>
    rowIds.forEach((id, i) => {
      map.nodes[id].type = typesByRow[r][i];
    }),
  );
  return map;
}

function assignEncounters(map: ActMap, rng: { rng: number }, act: 1 | 2 | 3): void {
  for (const rowIds of map.rows) {
    for (const id of rowIds) {
      const node = map.nodes[id];
      if (node.type === "battle" || node.type === "elite" || node.type === "boss") {
        node.encounterId = encounterForNode(node.type, node.row, rng, act);
      }
    }
  }
}

/** 从第一层到 Boss 的完整路径条数（DAG 动态规划，按节点序列区分）。 */
export function countCompletePaths(map: ActMap): number {
  const ways: Record<string, number> = {};
  const rows = map.rows;
  if (rows.length === 0) return 0;
  for (const id of rows[0]) ways[id] = 1;
  for (let r = 0; r < rows.length; r++) {
    for (const id of rows[r]) {
      const waysHere = ways[id] ?? 0;
      if (waysHere === 0) continue;
      for (const targetId of map.nodes[id]?.next ?? []) {
        ways[targetId] = (ways[targetId] ?? 0) + waysHere;
      }
    }
  }
  const bossId = rows[rows.length - 1]?.[0];
  return bossId ? ways[bossId] ?? 0 : 0;
}

/** 至少经过一个精英节点的完整路径条数。 */
export function countElitePaths(map: ActMap): number {
  const total = countCompletePaths(map);
  const bossId = map.rows[map.rows.length - 1]?.[0];
  if (!bossId) return 0;
  const { from } = computeEliteFreeCounts(map);
  return total - (from[bossId] ?? 0);
}

function encounterForNode(
  type: NodeType,
  row: number,
  rng: { rng: number },
  act: 1 | 2 | 3 = 1,
): string | undefined {
  if (type === "battle") {
    const pool =
      act === 3
        ? row <= 4
          ? ACT3_EARLY_PATROLS
          : ACT3_MID_PATROLS
        : act === 2
          ? row <= 4
            ? ACT2_EARLY_PATROLS
            : ACT2_MID_PATROLS
          : row <= 4
            ? EARLY_PATROLS
            : MID_PATROLS;
    return pick(rng, pool);
  }
  if (type === "elite") {
    return pick(rng, act === 3 ? ACT3_ELITE_ENCOUNTERS : act === 2 ? ACT2_ELITE_ENCOUNTERS : ELITE_ENCOUNTERS);
  }
  if (type === "boss") return act === 3 ? BOSS3_ENCOUNTER : act === 2 ? BOSS2_ENCOUNTER : BOSS_ENCOUNTER;
  return undefined;
}

const MAX_MAP_ATTEMPTS = 64;

/**
 * §6.1 七列分支地图：每幕 15 层 × 7 列。
 * 第 1 层 3–4 个战斗、第 2–7 / 9–13 层 3–4 个节点、第 8 层 3–4 个宝箱、
 * 第 14 层 1–3 个休息点、第 15 层仅居中列 3 的 Boss。
 *
 * 随机性全部来自传入的 rng；列选择、连线、类型与确定性修复都可在同一 rng 状态下复现。
 * 不满足全部结构约束时用同一 rng 重试整张图（正常不会发生，最后有确定性保底模板）。
 */
export function generateActMap(rng: { rng: number }, act: 1 | 2 | 3 = 1, ascension = 0): ActMap {
  const level = normalizeAscension(ascension);
  for (let attempt = 0; attempt < MAX_MAP_ATTEMPTS; attempt++) {
    const plan = chooseColumnPlan(rng);
    if (!plan) continue;
    const map = createDraftMap(plan);
    for (const rowIds of map.rows) {
      for (const id of rowIds) map.nodes[id].type = nodeTypeForRow(map.nodes[id].row, rng, level);
    }
    repairConsecutiveTypes(map);
    repairTypeMinima(map, rng);
    repairElitePaths(map, rng);
    if (!meetsActMapConstraints(map)) continue;
    assignEncounters(map, rng, act);
    return map;
  }
  const fallback = buildFallbackMap();
  assignEncounters(fallback, rng, act);
  return fallback;
}

export function getSelectableNodeIds(run: Pick<RunState, "map" | "phase" | "currentNodeId">): string[] {
  if (!run.map || run.phase !== "map") return [];
  if (!run.currentNodeId) return run.map.rows[0];
  const current = run.map.nodes[run.currentNodeId];
  return current ? current.next : [];
}

/** 一个“再往下走”的纯预览层：ids 已去重并按层内列顺序排列。 */
export interface RouteLayer {
  depth: number;
  ids: string[];
  counts: { type: NodeType; count: number }[];
}

/** 把节点列表按类型计数，按固定类型顺序输出（空列表返回 []）。 */
export function summarizeNodeTypes(
  map: ActMap,
  ids: string[],
): { type: NodeType; count: number }[] {
  const counts: Partial<Record<NodeType, number>> = {};
  for (const id of ids) {
    const node = map.nodes[id];
    if (!node) continue;
    counts[node.type] = (counts[node.type] ?? 0) + 1;
  }
  return NODE_TYPE_ORDER.filter((type) => (counts[type] ?? 0) > 0).map((type) => ({
    type,
    count: counts[type]!,
  }));
}

/**
 * 纯路线前瞻：从 nodeId 出发，逐层返回最多 depth 层可到达的节点。
 * 不读取/修改 RNG；同一层内重复的边目标只记一次，遇到环或回边也不会重复。
 * 深度 <= 0、节点不存在或没有后继时返回 []。
 */
export function getRouteAhead(
  map: ActMap | null | undefined,
  nodeId: string | null | undefined,
  depth = 2,
): RouteLayer[] {
  const safeDepth = Number.isFinite(depth) ? Math.floor(depth) : 0;
  if (!map || !nodeId || safeDepth <= 0) return [];
  if (!map.nodes[nodeId]) return [];
  const seen = new Set<string>([nodeId]);
  let frontier = [nodeId];
  const layers: RouteLayer[] = [];
  for (let d = 1; d <= safeDepth; d++) {
    const found = new Set<string>();
    for (const from of frontier) {
      const current = map.nodes[from];
      if (!current) continue;
      for (const targetId of current.next) {
        if (map.nodes[targetId] && !seen.has(targetId)) found.add(targetId);
      }
    }
    if (found.size === 0) break;
    const ids = [...found].sort((a, b) => {
      const na = map.nodes[a];
      const nb = map.nodes[b];
      return na.row - nb.row || na.col - nb.col || a.localeCompare(b);
    });
    for (const id of ids) seen.add(id);
    layers.push({ depth: d, ids, counts: summarizeNodeTypes(map, ids) });
    frontier = ids;
  }
  return layers;
}

/**
 * 实际走过的路径（有序、去重）。新存档直接使用 pathNodeIds；
 * 旧存档缺少该字段时，从当前节点沿入边回溯一条主路径作为安全降级。
 */
export function getPathNodeIds(
  run: Pick<RunState, "map" | "currentNodeId" | "pathNodeIds">,
): string[] {
  const map = run.map;
  if (!map) return [];
  const raw = run.pathNodeIds;
  if (Array.isArray(raw)) {
    const seen = new Set<string>();
    const cleaned: string[] = [];
    for (const id of raw) {
      if (typeof id === "string" && map.nodes[id] && !seen.has(id)) {
        seen.add(id);
        cleaned.push(id);
      }
    }
    if (cleaned.length > 0 || !run.currentNodeId) return cleaned;
  }
  if (!run.currentNodeId) return [];
  const current = map.nodes[run.currentNodeId];
  if (!current) return [];
  const chain = [current.id];
  const seen = new Set(chain);
  let cursor: MapNode = current;
  while (cursor.row > 1) {
    const previous = Object.values(map.nodes).find(
      (node) => node.row === cursor.row - 1 && node.next.includes(cursor.id) && !seen.has(node.id),
    );
    if (!previous) break;
    chain.unshift(previous.id);
    seen.add(previous.id);
    cursor = previous;
  }
  return chain;
}

/** 已走路径上的边（a->b 形式，按走过的顺序）；不存在或不相邻的节点对会被忽略。 */
export function getTraversedEdgeKeys(map: ActMap, pathNodeIds: string[]): string[] {
  const keys: string[] = [];
  for (let i = 0; i < pathNodeIds.length - 1; i++) {
    const from = pathNodeIds[i];
    const to = pathNodeIds[i + 1];
    if (map.nodes[from]?.next.includes(to)) keys.push(`${from}->${to}`);
  }
  return keys;
}

/** 自动定位目标：优先下一步可选节点，其次当前节点，最后退回起点。 */
export function getMapFocusNodeId(
  run: Pick<RunState, "map" | "phase" | "currentNodeId">,
): string | null {
  const map = run.map;
  if (!map) return null;
  const selectable = getSelectableNodeIds(run);
  if (selectable.length > 0) return selectable[0] ?? null;
  if (run.currentNodeId && map.nodes[run.currentNodeId]) return run.currentNodeId;
  return map.rows[0]?.[0] ?? null;
}
