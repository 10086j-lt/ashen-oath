import { describe, expect, it } from "vitest";
import { GameEngine, getIntentInfo } from "./engine";
import { getEnemyDef } from "./enemies";
import { getEncounterDef } from "./encounters";
import {
  ACT_COLS,
  ACT_ROWS,
  BOSS_COL,
  countCompletePaths,
  countElitePaths,
  generateActMap,
  getSelectableNodeIds,
} from "./map";
import { seedToRng } from "./rng";
import { emptyStatuses, type ActMap, type EnemyState, type MapNode, type NodeType, type RunState } from "./types";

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
  for (let guard = 0; guard < 6; guard++) {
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

/* ------------------------------------------------------------------
 * 独立校验器：不复用 map.ts 内部的 meetsActMapConstraints / 路径 DP，
 * 而是从 ActMap 的公开数据重新验证 §6.1 的每一条约束。
 * ------------------------------------------------------------------ */

const TYPE_ROWS: Record<NodeType, [number, number]> = {
  battle: [1, 15],
  event: [2, 13],
  shop: [3, 13],
  elite: [5, 13],
  rest: [6, 14],
  treasure: [8, 8],
  boss: [15, 15],
};

/** 独立 DP：完整路径条数 + 至少经过一个精英节点的完整路径条数。 */
function dpPathCounts(map: ActMap): { total: number; elite: number } {
  const { rows, nodes } = map;
  const all: Record<string, number> = {};
  const withElite: Record<string, number> = {};
  const withoutElite: Record<string, number> = {};
  for (const id of rows[0] ?? []) {
    if (nodes[id]?.type === "elite") withElite[id] = 1;
    else withoutElite[id] = 1;
  }
  for (let r = 0; r < rows.length; r++) {
    for (const id of rows[r]) {
      const node = nodes[id];
      if (!node) continue;
      const wAll = all[id] ?? 0;
      const wHas = withElite[id] ?? 0;
      const wNone = withoutElite[id] ?? 0;
      if (r === 0) all[id] = 1;
      for (const targetId of node.next) {
        all[targetId] = (all[targetId] ?? 0) + (r === 0 ? 1 : wAll);
        if (nodes[targetId]?.type === "elite") {
          withElite[targetId] = (withElite[targetId] ?? 0) + wHas + wNone;
        } else {
          withElite[targetId] = (withElite[targetId] ?? 0) + wHas;
          withoutElite[targetId] = (withoutElite[targetId] ?? 0) + wNone;
        }
      }
    }
  }
  const bossId = rows[rows.length - 1]?.[0];
  return { total: bossId ? all[bossId] ?? 0 : 0, elite: bossId ? withElite[bossId] ?? 0 : 0 };
}

/** 暴力枚举所有完整路径（只用于小样本交叉验证 DP）。 */
function enumeratePaths(map: ActMap): string[][] {
  const out: string[][] = [];
  const acc: string[] = [];
  const walk = (id: string) => {
    acc.push(id);
    const node = map.nodes[id];
    if (!node || node.next.length === 0) out.push([...acc]);
    else for (const nextId of node.next) walk(nextId);
    acc.pop();
  };
  for (const id of map.rows[0] ?? []) walk(id);
  return out;
}

/** 返回所有违反 §6.1 约束的描述；空数组即完全合法。 */
function validateActMap(map: ActMap): string[] {
  const errors: string[] = [];
  const err = (message: string) => errors.push(message);
  const { rows, nodes } = map;
  if (!Array.isArray(rows) || rows.length !== ACT_ROWS) {
    err(`rows length ${rows.length}`);
    return errors;
  }
  if (ACT_COLS !== 7 || BOSS_COL !== 3) err("column constants must be 7 / boss col 3");

  // 行规模：第 1–7、9–13 层 3–4 个；第 8 层宝箱 3–4 个；第 14 层 1–3 个；第 15 层 1 个 Boss
  for (let r = 0; r < ACT_ROWS; r++) {
    const len = rows[r]?.length ?? 0;
    const row = r + 1;
    if (r === 13) {
      if (len < 1 || len > 3) err(`row ${row}: count ${len} not in 1..3`);
    } else if (r === 14) {
      if (len !== 1) err(`row ${row}: boss count ${len} != 1`);
    } else if (len < 3 || len > 4) {
      err(`row ${row}: count ${len} not in 3..4`);
    }
  }

  // 节点 id / 行号 / 列号（列 0..6 且行内严格递增）与类型行范围
  const seen = new Set<string>();
  for (let r = 0; r < ACT_ROWS; r++) {
    let lastCol = -1;
    for (const id of rows[r] ?? []) {
      const node = nodes[id];
      if (!node) {
        err(`missing node ${id}`);
        continue;
      }
      if (seen.has(id)) err(`duplicate id ${id}`);
      seen.add(id);
      if (node.id !== id) err(`node.id mismatch ${id}`);
      if (node.row !== r + 1) err(`node.row mismatch ${id}`);
      if (id !== `n-${node.row}-${node.col}`) err(`id format ${id}`);
      if (!Number.isInteger(node.col) || node.col < 0 || node.col > 6) err(`col range ${id}`);
      if (node.col <= lastCol) err(`cols not ascending ${id}`);
      lastCol = node.col;
      const range = TYPE_ROWS[node.type];
      if (!range || node.row < range[0] || node.row > range[1]) {
        err(`type ${node.type} not allowed at row ${node.row} (${id})`);
      }
    }
  }
  if (seen.size !== Object.keys(nodes).length) err(`unlisted nodes: ${Object.keys(nodes).length - seen.size}`);

  const bossId = rows[14]?.[0];
  const boss = bossId ? nodes[bossId] : undefined;
  if (!boss || boss.col !== BOSS_COL || boss.type !== "boss" || boss.row !== 15) {
    err("boss must be the only row-15 node at col 3");
  }
  for (const id of rows[0] ?? []) if (nodes[id]?.type !== "battle") err(`row 1 not battle: ${id}`);
  for (const id of rows[7] ?? []) if (nodes[id]?.type !== "treasure") err(`row 8 not treasure: ${id}`);
  for (const id of rows[13] ?? []) if (nodes[id]?.type !== "rest") err(`row 14 not rest: ${id}`);

  // 连线：相邻层、列差 ≤1、next 按列升序且无重复、同层对不交叉、连续同类型禁令、入边覆盖
  const incoming: Record<string, number> = {};
  for (let r = 0; r < ACT_ROWS - 1; r++) {
    let previousMaxTargetCol = -1;
    for (const id of rows[r] ?? []) {
      const node = nodes[id];
      if (!node) continue;
      let lastTargetCol = -1;
      for (const targetId of node.next) {
        const target = nodes[targetId];
        if (!target) {
          err(`missing target ${targetId} from ${id}`);
          continue;
        }
        if (target.row !== node.row + 1) err(`non-adjacent edge ${id}->${targetId}`);
        if (Math.abs(target.col - node.col) > 1) err(`column jump > 1 ${id}->${targetId}`);
        if (target.col <= lastTargetCol) err(`next not strictly sorted by column ${id}`);
        lastTargetCol = target.col;
        if (target.col < previousMaxTargetCol) err(`crossing edge into ${targetId}`);
        if (node.type === target.type && node.type !== "battle") {
          err(`consecutive same non-battle type ${node.type}: ${id}->${targetId}`);
        }
        incoming[targetId] = (incoming[targetId] ?? 0) + 1;
      }
      if (node.type === "boss") {
        if (node.next.length > 0) err(`boss has outgoing edges: ${id}`);
      } else if (node.next.length === 0) {
        err(`dead end: ${id}`);
      }
      previousMaxTargetCol = Math.max(previousMaxTargetCol, lastTargetCol);
    }
  }
  for (let r = 1; r < ACT_ROWS; r++) {
    for (const id of rows[r] ?? []) if ((incoming[id] ?? 0) < 1) err(`no incoming edge: ${id}`);
  }

  // 可达性：所有节点都能从起点走到、且都能走到 Boss（无死路、全在完整路径上）
  const forward = new Set<string>(rows[0] ?? []);
  for (let r = 0; r < ACT_ROWS; r++) {
    for (const id of rows[r] ?? []) {
      if (!forward.has(id)) continue;
      for (const targetId of nodes[id]?.next ?? []) forward.add(targetId);
    }
  }
  if (forward.size !== seen.size) err(`unreachable from start: ${forward.size}/${seen.size}`);
  const backward = new Set<string>(bossId ? [bossId] : []);
  for (let r = ACT_ROWS - 2; r >= 0; r--) {
    for (const id of rows[r] ?? []) {
      if (nodes[id]?.next.some((targetId) => backward.has(targetId))) backward.add(id);
    }
  }
  if (backward.size !== seen.size) err(`cannot reach boss: ${backward.size}/${seen.size}`);

  // 遭遇引用：战斗/精英/Boss 必须有合法 encounterId；其它类型不应携带
  for (const node of Object.values(nodes)) {
    const combat = node.type === "battle" || node.type === "elite" || node.type === "boss";
    if (combat) {
      if (!node.encounterId) err(`missing encounterId ${node.id}`);
      else {
        try {
          getEncounterDef(node.encounterId);
        } catch {
          err(`unknown encounter ${node.encounterId} (${node.id})`);
        }
      }
    } else if (node.encounterId !== undefined) {
      err(`unexpected encounterId on ${node.type} ${node.id}`);
    }
  }

  // 类型下限
  const all = Object.values(nodes);
  const countType = (type: NodeType, predicate: (node: MapNode) => boolean = () => true) =>
    all.filter((node) => node.type === type && predicate(node)).length;
  const elites = countType("elite");
  const shops = countType("shop");
  const events = countType("event");
  const rests = countType("rest", (node) => node.row !== 14);
  if (elites < 2) err(`elite count ${elites} < 2`);
  if (shops < 2) err(`shop count ${shops} < 2`);
  if (events < 3) err(`event count ${events} < 3`);
  if (rests < 2) err(`non-row-14 rest count ${rests} < 2`);

  // 路径：≥4 条完整路径；≥4 条经过精英；且起点到 Boss 至少有 4 个不同的起点/分支
  const paths = dpPathCounts(map);
  if (paths.total < 4) err(`complete paths ${paths.total} < 4`);
  if (paths.elite < 4) err(`complete paths through elite ${paths.elite} < 4`);

  return errors;
}

function mapFor(seed: number, act: 1 | 2 | 3 = 1, ascension = 0): ActMap {
  return generateActMap({ rng: seedToRng(seed * 101 + act) }, act, ascension);
}

describe("第一幕地图生成（§6.1 七列分支结构）", () => {
  it("固定层：第 1 层 3–4 个普通战斗、第 8 层 3–4 个宝箱、第 14 层 1–3 个休息、第 15 层居中 Boss", () => {
    for (const seed of [1, 5, 20261216, 424242]) {
      for (const act of [1, 2, 3] as const) {
        const map = mapFor(seed, act);
        expect(validateActMap(map), `seed=${seed} act=${act}`).toEqual([]);
        expect(map.rows[0].length).toBeGreaterThanOrEqual(3);
        expect(map.rows[0].length).toBeLessThanOrEqual(4);
        expect(map.rows[0].every((id) => map.nodes[id].type === "battle")).toBe(true);
        expect(map.rows[7].length).toBeGreaterThanOrEqual(3);
        expect(map.rows[7].length).toBeLessThanOrEqual(4);
        expect(map.rows[7].every((id) => map.nodes[id].type === "treasure")).toBe(true);
        expect(map.rows[13].length).toBeGreaterThanOrEqual(1);
        expect(map.rows[13].length).toBeLessThanOrEqual(3);
        expect(map.rows[13].every((id) => map.nodes[id].type === "rest")).toBe(true);
        expect(map.rows[14]).toHaveLength(1);
        const boss = map.nodes[map.rows[14][0]];
        expect(boss.type).toBe("boss");
        expect(boss.col).toBe(3);
        expect(boss.id).toBe("n-15-3");
        expect(boss.next).toEqual([]);
        // 每个节点 id 都是 n-行-列，列在 0..6
        for (const node of Object.values(map.nodes)) {
          expect(node.id).toBe(`n-${node.row}-${node.col}`);
          expect(node.col).toBeGreaterThanOrEqual(0);
          expect(node.col).toBeLessThanOrEqual(6);
        }
      }
    }
  });

  it("120 个种子 × 3 幕 全部满足行规模/列范围/非交叉/全覆蓋/类型/路径/下限约束", () => {
    let maps = 0;
    let start3 = 0;
    let start4 = 0;
    let totalMin = Infinity;
    let totalMax = 0;
    const shapes = new Set<string>();
    for (let seed = 1; seed <= 120; seed++) {
      for (const act of [1, 2, 3] as const) {
        const map = generateActMap({ rng: seedToRng(seed * 101 + act) }, act, 0);
        const errors = validateActMap(map);
        expect(errors, `seed=${seed} act=${act}`).toEqual([]);
        maps++;
        if (map.rows[0].length === 3) start3++;
        else start4++;
        const paths = dpPathCounts(map);
        totalMin = Math.min(totalMin, paths.total);
        totalMax = Math.max(totalMax, paths.total);
        shapes.add(map.rows.map((row) => row.length).join(""));
      }
    }
    expect(maps).toBe(360);
    expect(start3).toBeGreaterThan(0);
    expect(start4).toBeGreaterThan(0);
    expect(totalMin).toBeGreaterThanOrEqual(4);
    expect(totalMax).toBeGreaterThanOrEqual(8);
    expect(shapes.size).toBeGreaterThan(10);
  });

  it("进阶 20 下的 40 个种子 × 3 幕仍满足全部约束，且精英数量 ≥ 2", () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (const act of [1, 2, 3] as const) {
        const map = generateActMap({ rng: seedToRng(seed * 101 + act) }, act, 20);
        expect(validateActMap(map), `A20 seed=${seed} act=${act}`).toEqual([]);
        expect(Object.values(map.nodes).filter((n) => n.type === "elite").length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("完整路径 / 经过精英的路径：DP helper 与暴力枚举、独立 DP 完全一致", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const map = mapFor(seed, ((seed % 3) + 1) as 1 | 2 | 3);
      const paths = enumeratePaths(map);
      const independent = dpPathCounts(map);
      expect(paths.length).toBe(independent.total);
      expect(countCompletePaths(map)).toBe(independent.total);
      const bruteElite = paths.filter((path) => path.some((id) => map.nodes[id].type === "elite")).length;
      expect(bruteElite).toBe(independent.elite);
      expect(countElitePaths(map)).toBe(independent.elite);
      expect(paths.length).toBeGreaterThanOrEqual(4);
      expect(new Set(paths.map((path) => path.join(">"))).size).toBe(paths.length);
      expect(bruteElite).toBeGreaterThanOrEqual(4);
      // 没有任何完整路径包含连续两个同类型非战斗节点
      for (const path of paths) {
        for (let i = 0; i + 1 < path.length; i++) {
          const a = map.nodes[path[i]];
          const b = map.nodes[path[i + 1]];
          if (a.type === b.type) expect(a.type).toBe("battle");
        }
      }
    }
  });

  it("第 2 层无精英；精英 5–13、商店 3–13、事件 2–13；第 13 层不会出现休息（避免与第 14 层连成连续休息）", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const map = mapFor(seed);
      for (const node of Object.values(map.nodes)) {
        if (node.type === "elite") expect(node.row).toBeGreaterThanOrEqual(5);
        if (node.type === "shop") expect(node.row).toBeGreaterThanOrEqual(3);
        if (node.type === "event") expect(node.row).toBeGreaterThanOrEqual(2);
        if (node.row === 2) expect(node.type).not.toBe("elite");
        if (node.row === 13) expect(node.type).not.toBe("rest");
        if (node.type === "rest") expect(node.row).toBeGreaterThanOrEqual(6);
        if (node.type === "event" || node.type === "shop" || node.type === "elite") {
          expect(node.row).toBeLessThanOrEqual(13);
        }
      }
    }
  });

  it("确定性：同一 rng 连续两次生成完全相同的地图；不同种子产生不同结构", () => {
    for (const seed of [7, 99, 424242]) {
      const a = generateActMap({ rng: seedToRng(seed * 101 + 1) }, 1, 0);
      const b = generateActMap({ rng: seedToRng(seed * 101 + 1) }, 1, 0);
      expect(a).toEqual(b);
    }
    const maps = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) maps.add(JSON.stringify(mapFor(seed)));
    expect(maps.size).toBe(20);
  });

  it("开局可走节点就是第一层全部节点（3–4 个），且 getSelectableNodeIds 与 rows[0] 一致", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const engine = new GameEngine({ seed: seed * 37 });
      engine.startRun();
      const run = engine.snapshot();
      expect(run.phase).toBe("map");
      expect(getSelectableNodeIds(run)).toEqual(run.map!.rows[0]);
      expect(run.map!.rows[0].length).toBeGreaterThanOrEqual(3);
      expect(run.map!.rows[0].length).toBeLessThanOrEqual(4);
    }
  });
});

describe("地图流程：战斗 → 奖励 → 休息/宝箱/首领", () => {
  it("战斗胜利 → 选牌奖励 → 返回地图 → 休息点回复生命", () => {
    const engine = new GameEngine({
      seed: 5,
      startingHp: 30,
      deckDefIds: Array(10).fill("strike"),
      map: chainMap(["battle", "rest", "boss"]),
    });
    engine.startRun();
    engine.enterNode("n0");
    // 先让劣魔打两回合（5 + 5），再击杀
    engine.endTurn();
    engine.endTurn();
    let run = engine.snapshot();
    expect(run.player.hp).toBe(20);
    playStrikes(engine, 3);
    run = engine.snapshot();
    expect(run.phase).toBe("reward");
    expect(run.rewardOptions).toHaveLength(3);
    engine.chooseReward(null);
    run = engine.snapshot();
    expect(run.phase).toBe("map");
    expect(run.currentNodeId).toBe("n0");
    expect(getSelectableNodeIds(run)).toEqual(["n1"]);

    engine.enterNode("n1");
    expect(engine.snapshot().phase).toBe("rest");
    engine.restHeal();
    run = engine.snapshot();
    expect(run.phase).toBe("map");
    expect(engine.snapshot().player.hp).toBe(Math.min(30, 20 + Math.floor(30 * 0.3)));
    expect(getSelectableNodeIds(run)).toEqual(["n2"]);
  });

  it("休息点可以升级一张牌（并影响后续战斗）或冥想增加最大生命", () => {
    const upgradeEngine = new GameEngine({
      seed: 6,
      deckDefIds: Array(10).fill("strike"),
      map: chainMap(["battle", "rest", "boss"]),
    });
    upgradeEngine.startRun();
    upgradeEngine.enterNode("n0");
    playStrikes(upgradeEngine, 3);
    upgradeEngine.chooseReward(null);
    upgradeEngine.enterNode("n1");
    upgradeEngine.restUpgrade("c0");
    const upgraded = upgradeEngine.snapshot();
    expect(upgraded.phase).toBe("map");
    expect(upgraded.deck.find((c) => c.uid === "c0")?.upgraded).toBe(true);

    const meditateEngine = new GameEngine({
      seed: 7,
      deckDefIds: Array(10).fill("strike"),
      map: chainMap(["battle", "rest", "boss"]),
    });
    meditateEngine.startRun();
    meditateEngine.enterNode("n0");
    playStrikes(meditateEngine, 3);
    meditateEngine.chooseReward(null);
    meditateEngine.enterNode("n1");
    meditateEngine.restMeditate();
    const meditated = meditateEngine.snapshot();
    expect(meditated.phase).toBe("map");
    expect(meditated.player.maxHp).toBe(80);
    expect(meditated.player.hp).toBe(75);
  });

  it("宝箱节点结算（遗物/金币/诅咒宝箱）后继续进入首领战并胜利", () => {
    const engine = new GameEngine({
      seed: 8,
      deckDefIds: Array(10).fill("strike"),
      map: chainMap(["battle", "treasure", "boss"]),
    });
    engine.startRun();
    engine.enterNode("n0");
    playStrikes(engine, 3);
    engine.chooseReward(null);
    engine.enterNode("n1");
    let run = engine.snapshot();
    expect(run.phase).toBe("treasure");
    expect(run.treasureRelicId !== null || run.treasureGold > 0).toBe(true);
    if (run.treasureCursed && !run.treasureOpened) {
      engine.openCursedTreasure();
      run = engine.snapshot();
      expect(run.treasureOpened).toBe(true);
      expect(run.deck.some((c) => c.defId === "greed")).toBe(true);
    }
    engine.continueTreasure();
    run = engine.snapshot();
    expect(run.phase).toBe("map");
    expect(getSelectableNodeIds(run)).toEqual(["n2"]);

    engine.enterNode("n2");
    playStrikes(engine, 3);
    run = engine.snapshot();
    finishBossReward(engine);
    run = engine.snapshot();
    expect(run.phase).toBe("map");
    expect(run.act).toBe(2);
    expect(run.rewardOptions).toBeNull();
  });

  it("战斗开始时按顺序正确应用多件遗物（格挡受敏捷影响且与遗物顺序无关）", () => {
    const engine = new GameEngine({
      seed: 9,
      deckDefIds: Array(10).fill("defend"),
      startingRelics: ["tattered-banner", "iron-amulet", "thorn-brooch", "stamina-bracer", "traveler-cloak"],
      map: chainMap(["battle", "rest", "boss"]),
    });
    engine.startRun();
    engine.enterNode("n0");
    const run = engine.snapshot();
    expect(run.phase).toBe("combat");
    expect(run.combat!.oath).toBe(1);
    expect(run.combat!.statuses.strength).toBe(1);
    expect(run.combat!.statuses.thorns).toBe(2);
    expect(run.combat!.statuses.dexterity).toBe(1);
    expect(run.combat!.block).toBe(4); // 耐力护腕 3 + 敏捷 1

    const wolfEngine = new GameEngine({
      seed: 10,
      deckDefIds: Array(10).fill("defend"),
      startingRelics: ["wolf-whistle"],
      map: chainMap(["battle", "rest", "boss"]),
    });
    wolfEngine.startRun();
    wolfEngine.enterNode("n0");
    expect(wolfEngine.snapshot().combat!.hand).toHaveLength(6);
  });

  it("Boss 在生命首次降到 50% 以下时进入第二阶段并重新展示意图", () => {
    const engine = new GameEngine({
      seed: 11,
      startingHp: 300,
      encounterIds: ["boss-selwyn"],
      deckDefIds: Array(10).fill("strike"),
    });
    engine.startRun();
    let reachedPhase2 = false;
    let sawCombat = true;
    for (let turn = 0; turn < 20 && sawCombat; turn++) {
      const run = engine.snapshot();
      const enemy = run.combat?.enemies[0];
      if (!enemy || run.phase !== "combat") {
        sawCombat = false;
        break;
      }
      if (enemy.phase === 2) {
        reachedPhase2 = true;
        break;
      }
      playStrikes(engine, 3);
      const after = engine.snapshot();
      if (after.phase === "combat" && after.combat?.enemies[0]?.phase === 2) {
        reachedPhase2 = true;
        break;
      }
      if (after.phase === "combat") engine.endTurn();
    }
    expect(reachedPhase2).toBe(true);
  });

  it("精英战斗胜利后获得一件遗物，并显示在奖励中", () => {
    const engine = new GameEngine({
      seed: 12,
      startingHp: 300,
      deckDefIds: Array(10).fill("strike"),
      map: chainMap(["elite"], "elite-knight"),
    });
    engine.startRun();
    engine.enterNode("n0");
    let guard = 0;
    while (engine.snapshot().phase === "combat" && guard++ < 30) {
      playStrikes(engine, 3);
      if (engine.snapshot().phase === "combat") engine.endTurn();
    }
    const run = engine.snapshot();
    expect(run.phase).toBe("reward");
    expect(run.rewardRelicId).not.toBeNull();
    expect(run.relics).toHaveLength(2);
  });

  it("堕落骑士的处决只在生命低于 50% 时显示/执行，否则改为盾撞", () => {
    const def = getEnemyDef("fallenKnight");
    const enemy: EnemyState = {
      uid: "e0",
      defId: def.id,
      name: def.name,
      icon: def.icon,
      hp: 40,
      maxHp: 62,
      block: 0,
      statuses: emptyStatuses(),
      intentIndex: 3,
      acts: 3,
      lastMoves: [],
      phase: 1,
      usedOnce: [],
      stolenGold: 0,
    };
    const fakeRun = { combat: { statuses: emptyStatuses() } } as unknown as RunState;
    expect(getIntentInfo(fakeRun, enemy).name).toBe("盾撞");
    enemy.hp = 20;
    expect(getIntentInfo(fakeRun, enemy).name).toBe("处决");
  });

  it("休息点升级后的牌在后续战斗中生效", () => {
    const engine = new GameEngine({
      seed: 13,
      deckDefIds: ["strike"],
      map: chainMap(["battle", "rest", "boss"]),
    });
    engine.startRun();
    engine.enterNode("n0");
    let guard = 0;
    while (engine.snapshot().phase === "combat" && guard++ < 10) {
      const run = engine.snapshot();
      const strike = run.combat!.hand.find((c) => c.defId === "strike");
      if (strike) engine.playCard(strike.uid, 0);
      if (engine.snapshot().phase === "combat" && engine.snapshot().combat!.outcome === "ongoing") {
        engine.endTurn();
      }
    }
    expect(engine.snapshot().phase).toBe("reward");
    engine.chooseReward(null);
    engine.enterNode("n1");
    engine.restUpgrade("c0");
    engine.enterNode("n2");
    const run = engine.snapshot();
    const upgradedStrike = run.combat!.hand.find((c) => c.defId === "strike")!;
    expect(upgradedStrike.upgraded).toBe(true);
    engine.playCard(upgradedStrike.uid, 0);
    // 升级打击 9 点伤害：14 - 9 = 5
    expect(engine.snapshot().combat!.enemies[0].hp).toBe(5);
  });
});
