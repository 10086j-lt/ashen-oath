// 生成“快捷键 0/9 E2E”专用存档 fixture。
// 用法：node scripts/make-keyboard-fixture.mjs
// 场景：战斗首回合 10 张可打出的 strike（能量 3）、敌人 HP 24/36。
// 这样按 0 打出第 10 张、再按 9 打出新的第 9 张；随后 9/0 在 8 张手牌时应为无操作。
import { createServer } from "vite";
import { mkdirSync, writeFileSync } from "node:fs";

const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
try {
  const { GameEngine } = await server.ssrLoadModule("/src/engine/engine.ts");
  const map = {
    rows: [["n0"]],
    nodes: {
      n0: { id: "n0", row: 1, col: 1, type: "battle", encounterId: "throne-guard", next: [] },
    },
  };
  const engine = new GameEngine({
    seed: 11,
    classId: "knight",
    startingHp: 75,
    map,
    deckDefIds: Array(10).fill("strike"),
  });
  engine.startRun();
  engine.enterNode("n0");
  const snapshot = engine.snapshot();
  snapshot.player.hp = 60;
  snapshot.player.maxHp = 75;
  snapshot.combat.enemies[0].hp = 24;
  snapshot.combat.enemies[0].maxHp = 36;
  // 把剩余抽牌堆的 5 张也放进手牌，形成 10 张满手牌。
  snapshot.combat.hand = [...snapshot.combat.hand, ...snapshot.combat.drawPile].slice(0, 10);
  snapshot.combat.drawPile = [];
  snapshot.combat.energy = 3;
  snapshot.combat.maxEnergy = 3;
  const payload = { version: 11, savedAt: new Date(0).toISOString(), run: snapshot };
  mkdirSync("artifacts/fixtures", { recursive: true });
  writeFileSync("artifacts/fixtures/keyboard-save.json", JSON.stringify(payload, null, 2));
  console.log("wrote artifacts/fixtures/keyboard-save.json");
  console.log("handCount:", snapshot.combat.hand.length, "handIds:", snapshot.combat.hand.map((c) => c.defId).join(","));
} finally {
  await server.close();
}
