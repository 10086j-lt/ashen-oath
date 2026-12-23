// 生成“宝箱夹层中立牌 E2E”专用存档：普通宝箱、尚未领取中立牌。
// 用法：node scripts/make-treasure-fixture.mjs
import { createServer } from "vite";
import { mkdirSync, writeFileSync } from "node:fs";

const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
try {
  const { GameEngine } = await server.ssrLoadModule("/src/engine/engine.ts");
  const map = {
    rows: [["t0"]],
    nodes: { t0: { id: "t0", row: 1, col: 1, type: "treasure", next: [] } },
  };
  let chosen = null;
  for (let seed = 1; seed <= 200; seed++) {
    const engine = new GameEngine({
      seed,
      startingGold: 99,
      startingRelics: ["tattered-banner"],
      map,
    });
    engine.startRun();
    engine.enterNode("t0");
    const snapshot = engine.snapshot();
    if (!snapshot.treasureCursed && snapshot.treasureNeutralCardId) {
      chosen = { seed, snapshot };
      break;
    }
  }
  if (!chosen) throw new Error("找不到可用的普通宝箱种子");
  const payload = { version: 11, savedAt: new Date(0).toISOString(), run: chosen.snapshot };
  mkdirSync("artifacts/fixtures", { recursive: true });
  writeFileSync("artifacts/fixtures/treasure-save.json", JSON.stringify(payload, null, 2));
  console.log("wrote artifacts/fixtures/treasure-save.json");
  console.log(
    "seed:",
    chosen.seed,
    "phase:",
    chosen.snapshot.phase,
    "gold:",
    chosen.snapshot.treasureGold,
    "neutral:",
    chosen.snapshot.treasureNeutralCardId,
    "deck:",
    chosen.snapshot.deck.length,
  );
} finally {
  await server.close();
}
