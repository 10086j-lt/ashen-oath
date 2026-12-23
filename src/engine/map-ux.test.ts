import { describe, expect, it } from "vitest";
import { GameEngine } from "./engine";
import {
  ACT_COLS,
  ACT_ROWS,
  BOSS_COL,
  countCompletePaths,
  countElitePaths,
  generateActMap,
  getMapFocusNodeId,
  getPathNodeIds,
  getRouteAhead,
  getSelectableNodeIds,
  getTraversedEdgeKeys,
  summarizeNodeTypes,
} from "./map";
import { seedToRng } from "./rng";
import type { ActMap, MapNode, NodeType, RunState } from "./types";

function chainMap(types: NodeType[], encounterId = "trial-1"): ActMap {
  const rows: string[][] = types.map((_, i) => [`n${i}`]);
  const nodes: Record<string, MapNode> = {};
  types.forEach((type, i) => {
    nodes[`n${i}`] = {
      id: `n${i}`,
      row: i + 1,
      col: 1,
      type,
      encounterId: type === "battle" || type === "boss" || type === "elite" ? encounterId : undefined,
      next: i < types.length - 1 ? [`n${i + 1}`] : [],
    };
  });
  return { rows, nodes };
}

function playStrikes(engine: GameEngine, count: number) {
  for (let i = 0; i < count; i++) {
    const run = engine.snapshot();
    if (run.phase !== "combat" || !run.combat) break;
    const strike = run.combat!.hand.find((c) => c.defId === "strike");
    if (!strike) break;
    engine.playCard(strike.uid, 0);
  }
}

function finishBossReward(engine: GameEngine) {
  for (let guard = 0; guard < 8; guard++) {
    const run = engine.snapshot();
    if (run.phase !== "boss-reward" || !run.bossReward) return;
    const reward = run.bossReward;
    if (reward.cardOptions.length > 0 && !reward.cardChosen) {
      engine.chooseBossRewardCard(reward.cardOptions[0]);
      continue;
    }
    if (reward.relicOptions.length > 0 && !reward.relicChosen) {
      engine.chooseBossRewardRelic(reward.relicOptions[0]);
      continue;
    }
    if (reward.inscriptionOptions.length > 0 && !reward.inscriptionChosen) {
      engine.chooseBossRewardInscription(reward.inscriptionOptions[0]);
      continue;
    }
    return;
  }
}

describe("地图路径历史 pathNodeIds", () => {
  it("新局初始化为空，进入节点时按顺序追加且不重复", () => {
    const engine = new GameEngine({
      seed: 21,
      deckDefIds: Array(10).fill("strike"),
      map: chainMap(["battle", "rest", "rest", "boss"]),
    });
    engine.startRun();
    expect(engine.snapshot().pathNodeIds).toEqual([]);

    engine.enterNode("n0");
    let run = engine.snapshot();
    expect(run.phase).toBe("combat");
    expect(run.pathNodeIds).toEqual(["n0"]);

    playStrikes(engine, 3);
    engine.chooseReward(null);
    run = engine.snapshot();
    expect(run.phase).toBe("map");
    expect(run.pathNodeIds).toEqual(["n0"]);

    engine.enterNode("n1");
    run = engine.snapshot();
    expect(run.phase).toBe("rest");
    expect(run.pathNodeIds).toEqual(["n0", "n1"]);
    engine.restHeal();
    expect(engine.snapshot().pathNodeIds).toEqual(["n0", "n1"]);

    engine.enterNode("n2");
    run = engine.snapshot();
    expect(run.phase).toBe("rest");
    expect(run.pathNodeIds).toEqual(["n0", "n1", "n2"]);
    expect(new Set(run.pathNodeIds).size).toBe(3);
  });

  it("进入非战斗节点只记录路径，不推进 RNG", () => {
    const engine = new GameEngine({ seed: 22, map: chainMap(["rest"]) });
    engine.startRun();
    const before = engine.snapshot();
    engine.enterNode("n0");
    const after = engine.snapshot();
    expect(after.pathNodeIds).toEqual(["n0"]);
    expect(after.rng).toBe(before.rng);
  });

  it("击败首领进入下一幕时清空路径并回到新起点", () => {
    const engine = new GameEngine({
      seed: 23,
      startingHp: 300,
      deckDefIds: Array(10).fill("strike"),
      map: chainMap(["boss"]),
    });
    engine.startRun();
    engine.enterNode("n0");
    expect(engine.snapshot().pathNodeIds).toEqual(["n0"]);
    for (let guard = 0; guard < 6 && engine.snapshot().phase === "combat"; guard++) {
      playStrikes(engine, 3);
      if (engine.snapshot().phase === "combat") engine.endTurn();
    }
    expect(engine.snapshot().phase).toBe("boss-reward");
    finishBossReward(engine);
    const run = engine.snapshot();
    expect(run.phase).toBe("map");
    expect(run.act).toBe(2);
    expect(run.currentNodeId).toBeNull();
    expect(run.pathNodeIds).toEqual([]);
    // 新一幕未入图：自动定位目标回到第一层可选节点
    expect(getMapFocusNodeId(run)).toBe(run.map!.rows[0][0]);
  });

  it("旧存档没有 pathNodeIds 时安全降级，并在下次进入节点时补齐记录", () => {
    const engine = new GameEngine({
      seed: 24,
      deckDefIds: Array(10).fill("strike"),
      map: chainMap(["battle", "rest", "boss"]),
    });
    engine.startRun();
    engine.enterNode("n0");
    playStrikes(engine, 3);
    engine.chooseReward(null);
    const saved = engine.snapshot();
    expect(saved.pathNodeIds).toEqual(["n0"]);

    // 模拟旧版 v11 存档：整个字段缺省
    const legacy = { ...saved } as RunState;
    delete legacy.pathNodeIds;
    const restored = new GameEngine({ restore: legacy });
    expect(restored.snapshot().pathNodeIds).toBeUndefined();
    expect(getPathNodeIds(restored.snapshot())).toEqual(["n0"]);
    expect(getTraversedEdgeKeys(restored.snapshot().map!, ["n0"])).toEqual([]);
    expect(getMapFocusNodeId(restored.snapshot())).toBe("n1");

    restored.enterNode("n1");
    expect(restored.snapshot().pathNodeIds).toEqual(["n0", "n1"]);
    expect(restored.snapshot().phase).toBe("rest");
  });

  it("getPathNodeIds 忽略未知/重复 id，旧路径可从当前节点沿入边回溯", () => {
    const map = chainMap(["battle", "rest", "boss"]);
    const base = { map, currentNodeId: "n2" as string | null };
    expect(getPathNodeIds({ ...base, pathNodeIds: ["n0", "n0", "ghost", "n1"] })).toEqual(["n0", "n1"]);
    expect(getPathNodeIds({ ...base, pathNodeIds: [] })).toEqual(["n0", "n1", "n2"]);
    expect(getPathNodeIds({ ...base, pathNodeIds: undefined })).toEqual(["n0", "n1", "n2"]);
    expect(getPathNodeIds({ map, currentNodeId: null, pathNodeIds: [] })).toEqual([]);
    expect(getPathNodeIds({ map: null, currentNodeId: "n0", pathNodeIds: ["n0"] })).toEqual([]);
  });

  it("getTraversedEdgeKeys 只返回路径上真实存在的相邻边", () => {
    const map = chainMap(["battle", "rest", "boss"]);
    expect(getTraversedEdgeKeys(map, ["n0", "n1", "n2"])).toEqual(["n0->n1", "n1->n2"]);
    expect(getTraversedEdgeKeys(map, ["n2", "n0", "n1"])).toEqual(["n0->n1"]);
    expect(getTraversedEdgeKeys(map, ["n0", "ghost", "n2"])).toEqual([]);
    expect(getTraversedEdgeKeys(map, [])).toEqual([]);
  });
});

describe("路线预览 helper：getRouteAhead / summarizeNodeTypes", () => {
  it("返回下一层与再下一层，层内去重并按列排列", () => {
    const engine = new GameEngine({ seed: 20261216 });
    engine.startRun();
    const run = engine.snapshot();
    const map = run.map!;
    expect(map.rows[0].length).toBeGreaterThanOrEqual(3);
    expect(map.rows[0].length).toBeLessThanOrEqual(4);
    const start = map.rows[0][0]; // 第一层最左列
    const layers = getRouteAhead(map, start, 2);
    expect(layers).toHaveLength(2);
    expect(layers[0].depth).toBe(1);
    expect(layers[1].depth).toBe(2);
    expect(layers[0].ids).toEqual(map.nodes[start].next);
    for (const layer of layers) {
      expect(new Set(layer.ids).size).toBe(layer.ids.length);
      for (const id of layer.ids) {
        expect(map.nodes[id].row).toBe(map.nodes[start].row + layer.depth);
      }
      const sum = layer.counts.reduce((total, item) => total + item.count, 0);
      expect(sum).toBe(layer.ids.length);
    }
    // “再下一层”恰好是下一层的直接后继并集（去重、按列升序）
    const expectedBeyond = [...new Set(layers[0].ids.flatMap((id) => map.nodes[id].next))].sort(
      (a, b) => map.nodes[a].col - map.nodes[b].col,
    );
    expect(layers[1].ids).toEqual(expectedBeyond);
    expect(layers[1].ids.length).toBeGreaterThanOrEqual(1);
    expect(layers[1].ids.length).toBeLessThanOrEqual(4);
    // 7 列约束下，起点到下一层的每个目标列差都 ≤ 1
    for (const id of layers[0].ids) {
      expect(Math.abs(map.nodes[id].col - map.nodes[start].col)).toBeLessThanOrEqual(1);
    }
  });

  it("深度 0/负数、未知节点、空 map、没有后继时返回空或截断", () => {
    const engine = new GameEngine({ seed: 25 });
    engine.startRun();
    const map = engine.snapshot().map!;
    const start = map.rows[0][0];
    const bossId = map.rows[14][0];
    expect(getRouteAhead(map, start, 0)).toEqual([]);
    expect(getRouteAhead(map, start, -2)).toEqual([]);
    expect(getRouteAhead(map, "not-a-node", 2)).toEqual([]);
    expect(getRouteAhead(null, start, 2)).toEqual([]);
    expect(getRouteAhead(undefined, start, 2)).toEqual([]);
    expect(getRouteAhead(map, null, 2)).toEqual([]);
    expect(getRouteAhead(map, start, 99)).toHaveLength(14);
    expect(getRouteAhead(map, bossId, 2)).toEqual([]);
    // 第 14 层休息点只连到 Boss
    const restId = map.rows[13][0];
    const restLayers = getRouteAhead(map, restId, 2);
    expect(restLayers).toHaveLength(1);
    expect(restLayers[0].ids).toEqual([bossId]);
    expect(restLayers[0].counts).toEqual([{ type: "boss", count: 1 }]);
  });

  it("重复后继只计一次，遇到回边/环会终止", () => {
    const nodes: Record<string, MapNode> = {
      a: { id: "a", row: 1, col: 0, type: "battle", next: ["b", "c", "b"] },
      b: { id: "b", row: 2, col: 0, type: "battle", next: ["d"] },
      c: { id: "c", row: 2, col: 1, type: "event", next: ["d", "d"] },
      d: { id: "d", row: 3, col: 1, type: "elite", next: ["a"] },
    };
    const map: ActMap = { rows: [["a"], ["b", "c"], ["d"]], nodes };
    const layers = getRouteAhead(map, "a", 5);
    expect(layers.map((layer) => layer.ids)).toEqual([["b", "c"], ["d"]]);
    expect(layers[0].counts).toEqual([
      { type: "battle", count: 1 },
      { type: "event", count: 1 },
    ]);
    expect(layers[1].counts).toEqual([{ type: "elite", count: 1 }]);
  });

  it("summarizeNodeTypes 固定类型顺序并忽略未知 id", () => {
    const map = chainMap(["battle", "rest", "boss"]);
    expect(summarizeNodeTypes(map, ["n2"])).toEqual([{ type: "boss", count: 1 }]);
    expect(summarizeNodeTypes(map, ["n0", "ghost", "n0"])).toEqual([{ type: "battle", count: 2 }]);
    expect(summarizeNodeTypes(map, [])).toEqual([]);
  });

  it("getMapFocusNodeId 优先下一步可选节点，其次当前节点，最后起点", () => {
    const map = chainMap(["battle", "rest", "boss"]);
    const base = { map, phase: "map" as const };
    expect(getMapFocusNodeId({ ...base, currentNodeId: null })).toBe("n0");
    expect(getMapFocusNodeId({ ...base, currentNodeId: "n0" })).toBe("n1");
    expect(getMapFocusNodeId({ ...base, currentNodeId: "n2" })).toBe("n2");
    expect(getMapFocusNodeId({ map: null, phase: "map", currentNodeId: null })).toBeNull();
  });

  it("七列新结构：预览始终来自真实边，完整路径与经过精英的路径均 ≥ 4", () => {
    expect(ACT_ROWS).toBe(15);
    expect(ACT_COLS).toBe(7);
    expect(BOSS_COL).toBe(3);
    for (const seed of [1, 5, 424242, 20261216]) {
      for (const act of [1, 2, 3] as const) {
        const map = generateActMap({ rng: seedToRng(seed * 101 + act) }, act, 0);
        expect(map.rows).toHaveLength(15);
        expect(map.rows[14][0]).toBe("n-15-3");
        expect(map.rows[0].length).toBeGreaterThanOrEqual(3);
        expect(map.rows[0].length).toBeLessThanOrEqual(4);
        expect(countCompletePaths(map)).toBeGreaterThanOrEqual(4);
        expect(countElitePaths(map)).toBeGreaterThanOrEqual(4);
        // 第一层每个可走节点在下一层都至少有 1 个可达目标，且预览只列真实后继
        for (const startId of map.rows[0]) {
          const layers = getRouteAhead(map, startId, 2);
          expect(layers[0].ids).toEqual(map.nodes[startId].next);
          expect(layers[0].ids.length).toBeGreaterThanOrEqual(1);
          const union = [...new Set(layers[0].ids.flatMap((id) => map.nodes[id].next))];
          expect([...layers[1].ids].sort()).toEqual([...union].sort());
          for (const layer of layers) {
            for (const id of layer.ids) {
              expect(map.nodes[id].row).toBe(map.nodes[startId].row + layer.depth);
            }
          }
        }
      }
    }
  });

  it("seed=424242：第一层 3–4 个可选，focus 指向首个可选节点，并能找到非 selectable 的可达 future", () => {
    const engine = new GameEngine({ seed: 424242 });
    engine.startRun();
    const run = engine.snapshot();
    const map = run.map!;
    const selectable = getSelectableNodeIds(run);
    expect(selectable).toEqual(map.rows[0]);
    expect(selectable.length).toBeGreaterThanOrEqual(3);
    expect(selectable.length).toBeLessThanOrEqual(4);
    expect(getMapFocusNodeId(run)).toBe(selectable[0]);
    const selectableSet = new Set(selectable);
    const future = selectable.flatMap((id) => map.nodes[id].next).find((id) => !selectableSet.has(id));
    expect(future).toBeTruthy();
    const futureLayer = getRouteAhead(map, future!, 2);
    expect(futureLayer[0].ids.length).toBeGreaterThanOrEqual(1);
    // 预览的下/再下一层都只剩真实存在且列差合法的边
    for (const id of map.nodes[future!].next) {
      expect(Math.abs(map.nodes[id].col - map.nodes[future!].col)).toBeLessThanOrEqual(1);
      expect(map.nodes[id].row).toBe(map.nodes[future!].row + 1);
    }
  });
});
