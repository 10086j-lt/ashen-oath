import { describe, expect, it } from "vitest";
import { generateActMap } from "../engine/map";
import { seedToRng } from "../engine/rng";
import type { ActMap } from "../engine/types";
import {
  clamp,
  getCenteredScroll,
  getMapScrollTargetIds,
  getNodeInDirection,
  getRowMilestone,
  MAP_BOARD_HEIGHT,
  MAP_BOARD_MIN_WIDTH,
  MAP_COLS,
  MAP_COL_PCT,
  MAP_ROW_GAP,
  MAP_ROWS,
  MAP_TOP,
  MAP_VIEW_WIDTH,
  mapNodePos,
} from "./mapStage";

function chainRun(map: ActMap, currentNodeId: string | null) {
  return { map, phase: "map" as const, currentNodeId };
}

describe("地图舞台几何 helper（7 列）", () => {
  it("7 列等距：x 中心 50..650 与 viewBox 0–700 对齐，第 1 层在底部、居中 Boss 在顶部", () => {
    expect(MAP_ROWS).toBe(15);
    expect(MAP_COLS).toBe(7);
    expect(MAP_VIEW_WIDTH).toBe(700);
    expect([0, 1, 2, 3, 4, 5, 6].map((col) => mapNodePos(1, col).x)).toEqual([
      50, 150, 250, 350, 450, 550, 650,
    ]);
    expect(mapNodePos(1, 3).x).toBe(350);
    expect(mapNodePos(1, 3).x).toBe(MAP_VIEW_WIDTH / 2);
    expect(MAP_COL_PCT).toHaveLength(7);
    for (let col = 0; col < 7; col++) {
      expect(MAP_COL_PCT[col]).toBeCloseTo((mapNodePos(1, col).x / MAP_VIEW_WIDTH) * 100, 6);
    }
    expect(MAP_COL_PCT[3]).toBeCloseTo(50, 6);
    // 相邻列间距一致，足以放下 68px 节点按钮而不重叠（按移动端最小棋盘宽 640 计算）
    const spacing = (MAP_BOARD_MIN_WIDTH / MAP_COLS) | 0;
    expect(spacing).toBeGreaterThanOrEqual(68);

    const first = mapNodePos(1, 3);
    const boss = mapNodePos(15, 3);
    expect(first.y).toBe(MAP_TOP + (MAP_ROWS - 1) * MAP_ROW_GAP);
    expect(boss.y).toBe(MAP_TOP);
    expect(first.y).toBeGreaterThan(boss.y);
    expect(MAP_BOARD_HEIGHT).toBeGreaterThan(first.y + 34);
    expect(MAP_BOARD_HEIGHT).toBeGreaterThan(boss.y + 34);
    expect(MAP_ROW_GAP).toBeGreaterThanOrEqual(80);
  });

  it("里程碑只落在起点、第 8 层宝箱、第 14 层休息与第 15 层首领", () => {
    expect(getRowMilestone(1)).toBe("start");
    expect(getRowMilestone(8)).toBe("treasure");
    expect(getRowMilestone(14)).toBe("rest");
    expect(getRowMilestone(15)).toBe("boss");
    for (let row = 2; row <= 13; row++) {
      if (row === 8) continue;
      expect(getRowMilestone(row)).toBeNull();
    }
  });

  it("自动定位：x 与 y 都滚到目标中心，并在四个方向夹紧到合法滚动范围", () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-3, 0, 10)).toBe(0);
    expect(clamp(99, 0, 10)).toBe(10);

    // 横向：内容宽 652（640 棋盘 + 内边距）、视口 372，目标中心 x=250 → 250-186=64
    expect(getCenteredScroll(250, 372, 652)).toBe(64);
    // 目标在最左/最右 → 夹到 0 / 280（652-372）
    expect(getCenteredScroll(45, 372, 652)).toBe(0);
    expect(getCenteredScroll(600, 372, 652)).toBe(280);
    // 内容比视口窄（桌面 7 列全可见）→ 横向滚动量为 0
    expect(getCenteredScroll(350, 826, 838)).toBe(0);

    // 纵向：内容 1100、视口 440：目标 600 → 380
    expect(getCenteredScroll(600, 440, 1100)).toBe(380);
    // 目标在底部（起点 1050）→ 夹到最大滚动量 660
    expect(getCenteredScroll(1050, 440, 1100)).toBe(660);
    // 目标在顶部（Boss）→ 夹到 0
    expect(getCenteredScroll(40, 440, 1100)).toBe(0);
    // 内容比视口还短 → 0，不会出现负滚动
    expect(getCenteredScroll(100, 500, 400)).toBe(0);

    // 起点与 Boss 两端在夹紧后都位于可视范围内
    const startY = mapNodePos(1, 3).y;
    const top = getCenteredScroll(startY, 440, MAP_BOARD_HEIGHT);
    expect(startY).toBeGreaterThanOrEqual(top);
    expect(startY).toBeLessThanOrEqual(top + 440);
    const bossY = mapNodePos(15, 3).y;
    expect(bossY).toBeGreaterThanOrEqual(0);
    expect(bossY).toBeLessThanOrEqual(440);
  });

  it("滚动目标集合：优先全部可走节点，其次当前节点（无可选），最后第一层", () => {
    const map: ActMap = {
      rows: [["a", "b"], ["c"], ["d"]],
      nodes: {
        a: { id: "a", row: 1, col: 0, type: "battle", next: ["c"] },
        b: { id: "b", row: 1, col: 2, type: "battle", next: ["c"] },
        c: { id: "c", row: 2, col: 1, type: "battle", next: ["d"] },
        d: { id: "d", row: 3, col: 1, type: "boss", next: [] },
      },
    };
    expect(getMapScrollTargetIds(chainRun(map, null))).toEqual(["a", "b"]);
    expect(getMapScrollTargetIds(chainRun(map, "a"))).toEqual(["c"]);
    // Boss 没有下一步可选节点：定位到当前节点本身
    expect(getMapScrollTargetIds(chainRun(map, "d"))).toEqual(["d"]);
    // 未入图但 map 缺失 / 非 map 阶段：安全返回空
    expect(getMapScrollTargetIds({ map: null, phase: "map", currentNodeId: null })).toEqual([]);
    expect(getMapScrollTargetIds({ map, phase: "combat", currentNodeId: "a" })).toEqual(["a"]);

    // 真实 7 列地图：未入图定位第一层 3–4 个节点；进入后定位其全部后继
    const real = generateActMap({ rng: seedToRng(424242) }, 1, 0);
    const startIds = getMapScrollTargetIds({ map: real, phase: "map", currentNodeId: null });
    expect(startIds).toEqual(real.rows[0]);
    expect(startIds.length).toBeGreaterThanOrEqual(3);
    expect(startIds.length).toBeLessThanOrEqual(4);
    const entered = startIds[0];
    expect(getMapScrollTargetIds({ map: real, phase: "map", currentNodeId: entered })).toEqual(
      real.nodes[entered].next,
    );
  });

  it("方向键导航：按屏幕方向找最近的节点，优先同层/相邻层且无路时安全返回 null", () => {
    const nodes = [
      { id: "a", row: 1, col: 0 },
      { id: "b", row: 1, col: 2 },
      { id: "c", row: 2, col: 0 },
      { id: "d", row: 2, col: 2 },
      { id: "e", row: 2, col: 3 },
      { id: "f", row: 3, col: 2 },
    ];
    // 同一层左右移动优先
    expect(getNodeInDirection(nodes, "a", "right")).toBe("b");
    expect(getNodeInDirection(nodes, "b", "left")).toBe("a");
    expect(getNodeInDirection(nodes, "d", "left")).toBe("c");
    expect(getNodeInDirection(nodes, "d", "right")).toBe("e");
    // 上下移动：优先相邻层 + 最近列
    expect(getNodeInDirection(nodes, "a", "up")).toBe("c");
    expect(getNodeInDirection(nodes, "b", "up")).toBe("d");
    expect(getNodeInDirection(nodes, "d", "down")).toBe("b");
    expect(getNodeInDirection(nodes, "e", "up")).toBe("f");
    expect(getNodeInDirection(nodes, "f", "down")).toBe("d");
    // 已经到边界/无对应方向节点 → null（不循环、不越界）
    expect(getNodeInDirection(nodes, "a", "left")).toBeNull();
    expect(getNodeInDirection(nodes, "f", "up")).toBeNull();
    expect(getNodeInDirection(nodes, "missing", "up")).toBeNull();
    expect(getNodeInDirection(nodes, null, "right")).toBeNull();

    // 关键回归：同层隔 1 列必须优先于上一层只差 1 列，否则“右移”会意外跳层。
    const diag = [
      { id: "a", row: 1, col: 0 },
      { id: "b", row: 1, col: 2 },
      { id: "g", row: 2, col: 1 },
    ];
    expect(getNodeInDirection(diag, "a", "right")).toBe("b");
    expect(getNodeInDirection(diag, "b", "left")).toBe("a");
  });
});
