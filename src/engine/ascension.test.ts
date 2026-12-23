import { describe, expect, it } from "vitest";
import { GameEngine, getShopPrice } from "./engine";
import { generateActMap } from "./map";
import {
  MAX_ASCENSION,
  getAscensionEffects,
  getEliteWeight,
  getPotionDropChance,
  normalizeAscension,
  rollRewardRarity,
} from "./ascension";
import type { ActMap, MapNode, NodeType } from "./types";

function chainMap(types: NodeType[], encounterId = "trial-1", bossEncounter = "boss-selwyn"): ActMap {
  const rows: string[][] = types.map((_, i) => [`n${i}`]);
  const nodes: Record<string, MapNode> = {};
  types.forEach((type, i) => {
    nodes[`n${i}`] = {
      id: `n${i}`,
      row: i + 1,
      col: 1,
      type,
      encounterId:
        type === "battle" || type === "elite" ? encounterId : type === "boss" ? bossEncounter : undefined,
      next: i < types.length - 1 ? [`n${i + 1}`] : [],
    };
  });
  return { rows, nodes };
}

function startMap(options: {
  ascension?: number;
  nodeType?: NodeType;
  encounterId?: string;
  startingAct?: 1 | 2 | 3;
  hp?: number;
  deck?: string[];
  gold?: number;
  inscriptions?: string[];
  map?: ActMap;
}) {
  const engine = new GameEngine({
    seed: 777,
    startingAct: options.startingAct ?? 1,
    startingHp: options.hp ?? 100,
    startingGold: options.gold ?? 99,
    startingInscriptions: options.inscriptions,
    ascension: options.ascension ?? 0,
    deckDefIds: options.deck ?? Array(10).fill("defend"),
    map:
      options.map ??
      (options.nodeType === "boss"
        ? chainMap(["boss"], "trial-1", options.encounterId ?? "boss-selwyn")
        : chainMap([options.nodeType ?? "battle"], options.encounterId ?? "throne-guard")),
  });
  engine.startRun();
  engine.enterNode("n0");
  return engine;
}

function restoreWith(engine: GameEngine, mutate: (snapshot: ReturnType<GameEngine["snapshot"]>) => void) {
  const snapshot = engine.snapshot();
  mutate(snapshot);
  return new GameEngine({ restore: snapshot });
}

describe("进阶数据与解锁门槛", () => {
  it("进阶 1–20 共 20 条效果文案；等级会被限制在 0–20", () => {
    expect(MAX_ASCENSION).toBe(20);
    expect(getAscensionEffects(0)).toHaveLength(0);
    expect(getAscensionEffects(3)).toHaveLength(3);
    expect(getAscensionEffects(20)).toHaveLength(20);
    expect(getAscensionEffects(99)).toHaveLength(20);
    expect(normalizeAscension(-3)).toBe(0);
    expect(normalizeAscension(4.9)).toBe(4);
    expect(normalizeAscension(99)).toBe(20);
  });

  it("精英权重：基础 12 / 进阶 1 起 18 / 进阶 16 起 24", () => {
    expect(getEliteWeight(0)).toBe(12);
    expect(getEliteWeight(1)).toBe(18);
    expect(getEliteWeight(15)).toBe(18);
    expect(getEliteWeight(16)).toBe(24);
    expect(getEliteWeight(20)).toBe(24);
  });

  it("进阶 1/16 的地图实际生成更多精英节点", () => {
    const eliteCount = (ascension: number) => {
      let total = 0;
      for (let seed = 1; seed <= 60; seed++) {
        const map = generateActMap({ rng: seed }, 1, ascension);
        total += Object.values(map.nodes).filter((node) => node.type === "elite").length;
      }
      return total;
    };
    const base = eliteCount(0);
    const a1 = eliteCount(1);
    const a16 = eliteCount(16);
    expect(a1).toBeGreaterThan(base);
    expect(a16).toBeGreaterThan(a1);
  });

  it("进阶 11 药水掉率减半；进阶 12 降低罕见/稀有的出现率", () => {
    expect(getPotionDropChance(0.15, 10)).toBe(0.15);
    expect(getPotionDropChance(0.15, 11)).toBeCloseTo(0.075);
    expect(getPotionDropChance(0.25, 11)).toBeCloseTo(0.125);
    expect(rollRewardRarity(0.61, 0)).toBe("uncommon");
    expect(rollRewardRarity(0.61, 12)).toBe("common");
    expect(rollRewardRarity(0.93, 0)).toBe("rare");
    expect(rollRewardRarity(0.93, 12)).toBe("uncommon");
    expect(rollRewardRarity(0.94, 12)).toBe("rare");
  });
});

describe("进阶战斗效果", () => {
  it("进阶 2：普通敌人伤害 +10%（王庭卫兵 11 → 12）", () => {
    const engine = startMap({ ascension: 2, startingAct: 3, nodeType: "battle", encounterId: "throne-guard" });
    engine.endTurn();
    expect(engine.snapshot().player.hp).toBe(88);
  });

  it("进阶 8：精英伤害 +10%（堕落骑士 11 → 12）", () => {
    const engine = startMap({
      ascension: 8,
      nodeType: "elite",
      encounterId: "elite-knight",
    });
    engine.endTurn();
    expect(engine.snapshot().player.hp).toBe(88);
  });

  it("进阶 9：Boss 伤害 +10%（石像骑士 12 → 13）", () => {
    const engine = startMap({ ascension: 9, nodeType: "boss", encounterId: "boss-selwyn" });
    engine.endTurn();
    expect(engine.snapshot().player.hp).toBe(87);
  });

  it("进阶 3/4/7/19：精英 +15%、Boss +10%/额外 +5%、普通敌人 +10% 生命", () => {
    const normal = startMap({ ascension: 7, startingAct: 3, nodeType: "battle", encounterId: "throne-guard" });
    expect(normal.snapshot().combat!.enemies[0].maxHp).toBe(39); // 36 × 1.1 = 39.6 → 39
    const elite = startMap({ ascension: 3, nodeType: "elite", encounterId: "elite-knight" });
    expect(elite.snapshot().combat!.enemies[0].maxHp).toBe(71); // 62 × 1.15 = 71.3 → 71
    const boss = startMap({ ascension: 4, nodeType: "boss", encounterId: "boss-selwyn" });
    expect(boss.snapshot().combat!.enemies[0].maxHp).toBe(99); // 90 × 1.1 = 99
    const boss19 = startMap({ ascension: 19, nodeType: "boss", encounterId: "boss-selwyn" });
    expect(boss19.snapshot().combat!.enemies[0].maxHp).toBe(103); // 99 × 1.05 = 103.95 → 103
  });

  it("进阶 14：最大生命 -10%；进阶 18：精英开局获得 2 力量", () => {
    const noAsc = new GameEngine({ seed: 1, startingAct: 1, map: chainMap(["battle"]) });
    noAsc.startRun();
    expect(noAsc.snapshot().player.maxHp).toBe(75);
    const engine = startMap({
      ascension: 18,
      hp: 75,
      nodeType: "elite",
      encounterId: "elite-knight",
    });
    const run = engine.snapshot();
    expect(run.player.maxHp).toBe(67);
    expect(run.player.hp).toBe(67);
    expect(run.combat!.enemies[0].statuses.strength).toBe(2);
  });

  it("进阶 5：休息点回复减半（75 最大生命：22 → 11）", () => {
    const engine = startMap({
      ascension: 5,
      hp: 75,
      nodeType: "rest",
      map: chainMap(["rest"]),
    });
    const prepared = restoreWith(engine, (snapshot) => {
      snapshot.player.hp = 22;
    });
    expect(prepared.snapshot().phase).toBe("rest");
    prepared.restHeal();
    expect(prepared.snapshot().player.hp).toBe(33);
  });

  it("进阶 6/10：起始金币 -25；第一幕开局加入 1 张随机诅咒", () => {
    const engine = startMap({
      ascension: 10,
      nodeType: "battle",
      encounterId: "throne-guard",
      map: chainMap(["battle"]),
    });
    const run = engine.snapshot();
    expect(run.gold).toBe(74);
    const curses = run.deck.filter((card) => ["greed", "burden", "remorse", "sluggish"].includes(card.defId));
    expect(curses).toHaveLength(1);
  });

  it("进阶 15：商店价格 +25%；可与贪婪铭文叠加（+50%）", () => {
    const engine = startMap({
      ascension: 15,
      nodeType: "battle",
      map: chainMap(["battle"]),
    });
    expect(getShopPrice(engine.snapshot(), 100)).toBe(125);
    const greedy = startMap({
      ascension: 15,
      inscriptions: ["ashgreed"],
      nodeType: "battle",
      map: chainMap(["battle"]),
    });
    expect(getShopPrice(greedy.snapshot(), 100)).toBe(150);
  });

  it("进阶 17：每场战斗第一回合少抽 1 张牌（5 → 4）", () => {
    const engine = startMap({ ascension: 17, hp: 200, nodeType: "battle", map: chainMap(["battle"]) });
    expect(engine.snapshot().combat!.hand).toHaveLength(4);
  });

  it("进阶 13：Boss 首次低于 50% 生命时获得 2 点力量", () => {
    const engine = startMap({
      ascension: 13,
      hp: 200,
      nodeType: "boss",
      encounterId: "boss-selwyn",
      deck: ["heavy-blow", ...Array(9).fill("defend")],
    });
    const prepared = restoreWith(engine, (snapshot) => {
      snapshot.combat!.enemies[0].hp = 50; // 最大生命 99，50% = 49.5
      snapshot.combat!.hand[0] = { uid: snapshot.combat!.hand[0].uid, defId: "heavy-blow", upgraded: false };
    });
    const card = prepared.snapshot().combat!.hand[0];
    prepared.playCard(card.uid, 0);
    const run = prepared.snapshot();
    expect(run.combat!.enemies[0].phase).toBe(2);
    expect(run.combat!.enemies[0].statuses.strength).toBe(2);
  });

  it("进阶 20：伪王额外阶段——只获得 1 点力量（与进阶 13 叠加为 3），不再回复生命", () => {
    const engine = startMap({
      ascension: 20,
      hp: 200,
      nodeType: "boss",
      encounterId: "boss-usurper",
      deck: ["heavy-blow", ...Array(9).fill("defend")],
    });
    const prepared = restoreWith(engine, (snapshot) => {
      snapshot.combat!.enemies[0].hp = 80; // 最大生命 120 × 1.1 → 132 × 1.05 → 138；50% = 69
      snapshot.combat!.hand[0] = { uid: snapshot.combat!.hand[0].uid, defId: "heavy-blow", upgraded: false };
    });
    const before = prepared.snapshot().combat!.enemies[0];
    expect(before.maxHp).toBe(138);
    const card = prepared.snapshot().combat!.hand[0];
    prepared.playCard(card.uid, 0);
    const run = prepared.snapshot();
    const boss = run.combat!.enemies[0];
    expect(boss.phase).toBe(2);
    expect(boss.statuses.strength).toBe(3);
    expect(boss.hp).toBe(80 - 14); // 仅受到重击伤害 14：不再回复生命
  });

  it("进阶 20 开局同时叠加：起始金币 74、最大生命 67、牌组 11（含 1 诅咒）、首回合抽 4", () => {
    const engine = startMap({
      ascension: 20,
      hp: 75,
      nodeType: "battle",
      map: chainMap(["battle"], "throne-guard"),
    });
    const run = engine.snapshot();
    expect(run.ascension).toBe(20);
    expect(run.gold).toBe(74);
    expect(run.player.maxHp).toBe(67);
    expect(run.player.hp).toBe(67);
    expect(run.deck).toHaveLength(11);
    expect(run.deck.filter((card) => ["greed", "burden", "remorse", "sluggish"].includes(card.defId))).toHaveLength(1);
    expect(run.combat!.hand).toHaveLength(4);
  });
});
