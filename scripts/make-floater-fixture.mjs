// 生成“战斗飘字 E2E”专用的存档 fixture。
// 用法：node scripts/make-floater-fixture.mjs
// 生成后 E2E 会把该存档写入 localStorage 并点击“继续游戏”，
// 直接进入一场可控战斗（手牌含 strike 与 holy-light、敌人已受伤、玩家未满血）。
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
    seed: 7,
    classId: "knight",
    startingHp: 75,
    map,
    deckDefIds: ["holy-light", "strike", ...Array(8).fill("defend")],
  });
  engine.startRun();
  engine.enterNode("n0");
  const snapshot = engine.snapshot();
  snapshot.player.hp = 60;
  snapshot.player.maxHp = 75;
  snapshot.combat.enemies[0].hp = 24;
  snapshot.combat.enemies[0].maxHp = 36;
  snapshot.combat.hand = snapshot.combat.hand.slice(0, 5);
  snapshot.combat.hand[0] = { ...snapshot.combat.hand[0], defId: "holy-light", upgraded: false };
  snapshot.combat.hand[1] = { ...snapshot.combat.hand[1], defId: "strike", upgraded: false };
  snapshot.combat.energy = 3;
  snapshot.combat.maxEnergy = 3;
  const payload = { version: 11, savedAt: new Date(0).toISOString(), run: snapshot };
  mkdirSync("artifacts/fixtures", { recursive: true });
  writeFileSync("artifacts/fixtures/floater-save.json", JSON.stringify(payload, null, 2));
  console.log("wrote artifacts/fixtures/floater-save.json");
  console.log("phase:", snapshot.phase, "enemyHp:", snapshot.combat.enemies[0].hp, "hand:", snapshot.combat.hand.map((c) => c.defId).join(","));
} finally {
  await server.close();
}
