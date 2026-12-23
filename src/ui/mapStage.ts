import { getSelectableNodeIds } from "../engine/map";
import type { RunState } from "../engine/types";
import type { MessageKey } from "../i18n/ui";

/** 地图舞台的几何、里程碑与滚动定位定义（纯常量/纯函数，供 MapScreen / MapInspector 与测试共用）。 */
export const MAP_ROWS = 15;
/** §6.1：每层最多 7 列（第 1 列到第 7 列，col 0..6）。 */
export const MAP_COLS = 7;
export const MAP_ROW_GAP = 84;
export const MAP_TOP = 46;
/** 棋盘总高度：Boss 上方留出里程碑徽标的空间，起点下方留出标签与底部留白。 */
export const MAP_BOARD_HEIGHT = MAP_TOP * 2 + (MAP_ROWS - 1) * MAP_ROW_GAP + 8;
/** SVG viewBox 宽度：7 列中心在 50 + col*100（col 0..6 → 50..650）。 */
export const MAP_VIEW_WIDTH = 700;
/** 棋盘最小像素宽度：舞台比它窄时在 .map-scroll 内横向滚动，保证 7 列节点仍 ≥ 44px 且不重叠。 */
export const MAP_BOARD_MIN_WIDTH = 640;
export const MAP_COL_PCT: readonly number[] = Array.from(
  { length: MAP_COLS },
  (_, col) => ((50 + col * 100) / MAP_VIEW_WIDTH) * 100,
);

/** 棋盘坐标系（x 与 SVG viewBox 0–700 对齐，y 为像素）。 */
export function mapNodePos(row: number, col: number): { x: number; y: number } {
  return {
    x: 50 + col * 100,
    y: (MAP_ROWS - row) * MAP_ROW_GAP + MAP_TOP,
  };
}

export type MapMilestone = "start" | "treasure" | "rest" | "boss";

const MILESTONE_ROWS: Record<number, MapMilestone> = {
  1: "start",
  8: "treasure",
  14: "rest",
  15: "boss",
};

export function getRowMilestone(row: number): MapMilestone | null {
  return MILESTONE_ROWS[row] ?? null;
}

export const MILESTONE_LABEL_KEY: Record<MapMilestone, MessageKey> = {
  start: "map.milestoneStart",
  treasure: "map.milestoneTreasure",
  rest: "map.milestoneRest",
  boss: "map.milestoneBoss",
};

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * 把一个内容坐标（center）滚到视野中央所需的滚动量。
 * 边界处夹到 0 / 最大滚动量，保证起点与 Boss 这类端点也能完整露出。
 */
export function getCenteredScroll(center: number, viewport: number, content: number): number {
  return clamp(center - viewport / 2, 0, Math.max(0, content - viewport));
}

/**
 * 自动定位 / “回到下一步”的滚动目标节点：
 * 优先 frontier（下一步可选节点，3–4 个），其次当前节点（无可选时，如 Boss），最后第一层起点。
 * 返回多个节点时取其包围中心（x 取平均、y 为同一行的层中心）。
 */
export function getMapScrollTargetIds(run: Pick<RunState, "map" | "phase" | "currentNodeId">): string[] {
  const map = run.map;
  if (!map) return [];
  const selectable = getSelectableNodeIds(run);
  if (selectable.length > 0) return selectable;
  if (run.currentNodeId && map.nodes[run.currentNodeId]) return [run.currentNodeId];
  return map.rows[0] ?? [];
}

export type MapMoveDirection = "up" | "down" | "left" | "right";

/**
 * 键盘方向键导航：按屏幕方向找最近的地图节点（仅预览，不改变路线/阶段）。
 * 行号越大越靠上（Row 15 Boss 在顶部）。先比较主方向的列/层差，再用垂直方向的代价打散平局，
 * 保证上下移动优先落在相邻层、左右移动优先落在同一层。
 */
export function getNodeInDirection(
  nodes: ReadonlyArray<{ id: string; row: number; col: number }>,
  fromId: string | null,
  direction: MapMoveDirection,
): string | null {
  if (!fromId) return null;
  const from = nodes.find((node) => node.id === fromId);
  if (!from) return null;
  let best: { id: string; score: number; col: number; row: number } | null = null;
  for (const node of nodes) {
    if (node.id === from.id) continue;
    const dx = node.col - from.col;
    const dy = node.row - from.row;
    let primary = 0;
    let secondary = 0;
    if (direction === "up") {
      if (dy <= 0) continue;
      primary = dy;
      secondary = Math.abs(dx);
    } else if (direction === "down") {
      if (dy >= 0) continue;
      primary = -dy;
      secondary = Math.abs(dx);
    } else if (direction === "left") {
      if (dx >= 0) continue;
      primary = -dx;
      secondary = Math.abs(dy);
    } else {
      if (dx <= 0) continue;
      primary = dx;
      secondary = Math.abs(dy);
    }
    // 主方向 1 列/层 = 100；副方向每 1 列/层 = 18（上下）或 120（左右）。
    // 左右移动优先同一层：隔 1 列（200）应优先于上一层只差 1 列（220），避免“右移反而跳层”。
    const score = primary * 100 + secondary * (direction === "up" || direction === "down" ? 18 : 120);
    if (
      !best ||
      score < best.score ||
      (score === best.score &&
        (node.col < best.col || (node.col === best.col && node.row < best.row)))
    ) {
      best = { id: node.id, score, col: node.col, row: node.row };
    }
  }
  return best?.id ?? null;
}
