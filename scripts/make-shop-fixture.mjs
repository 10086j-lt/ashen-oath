// 生成“商店独立中立牌货架 E2E”专用的存档 fixture。
// 用法：node scripts/make-shop-fixture.mjs
// 生成后 E2E 会把该存档写入 localStorage 并点击“继续游戏”，
// 直接进入商店；此时金币充足、职业牌全部未售、中立货架有 2 张未售的牌。
import { createServer } from "vite";
import { mkdirSync, writeFileSync } from "node:fs";

const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
try {
  const { GameEngine } = await server.ssrLoadModule("/src/engine/engine.ts");
  const map = {
    rows: [["n0"]],
    nodes: {
      n0: { id: "n0", row: 1, col: 1, type: "shop", next: [] },
    },
  };
  const engine = new GameEngine({
    seed: 17,
    classId: "knight",
    startingGold: 1000,
    map,
    deckDefIds: ["strike", "strike", "strike", "defend", "defend", "defend", "holy-light", "shield-bash"],
  });
  engine.startRun();
  engine.enterNode("n0");
  const snapshot = engine.snapshot();
  if (snapshot.phase !== "shop" || !snapshot.shop) {
    throw new Error(`Expected shop phase, got: ${snapshot.phase}`);
  }
  const neutralCards = snapshot.shop.neutralCards ?? [];
  if (neutralCards.length !== 2) {
    throw new Error(`Expected 2 neutral shop offers, got: ${neutralCards.length}`);
  }
  if (neutralCards.some((offer) => offer.sold)) {
    throw new Error("Neutral shop offers must start unsold");
  }
  if (snapshot.shop.cards.some((offer) => offer.sold)) {
    throw new Error("Class shop offers must start unsold");
  }
  const payload = { version: 11, savedAt: new Date(0).toISOString(), run: snapshot };
  mkdirSync("artifacts/fixtures", { recursive: true });
  writeFileSync("artifacts/fixtures/shop-save.json", JSON.stringify(payload, null, 2));
  console.log("wrote artifacts/fixtures/shop-save.json");
  console.log(
    "phase:",
    snapshot.phase,
    "gold:",
    snapshot.gold,
    "deck:",
    snapshot.deck.length,
    "neutralCards:",
    neutralCards.map((offer) => `${offer.defId}:${offer.price}`).join(","),
  );
} finally {
  await server.close();
}
