// 生成“Boss 战 1280×800 首屏”布局 E2E 专用的存档 fixture。
// 用法：node scripts/make-boss-fixture.mjs
// 场景：第三幕 Boss「伪王·埃德里克」战，骑士 60/75 生命，带 12 件遗物 + 3 枚铭文 + 长战斗记录，
// 用于复现“遗物/日志很多时右侧栏把整页撑高、手牌被挤出首屏”的最坏情况。
import { createServer } from "vite";
import { mkdirSync, writeFileSync } from "node:fs";

const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
try {
  const { GameEngine } = await server.ssrLoadModule("/src/engine/engine.ts");
  const map = {
    rows: [["n0"]],
    nodes: {
      n0: { id: "n0", row: 1, col: 1, type: "boss", encounterId: "boss-usurper", next: [] },
    },
  };
  const engine = new GameEngine({
    seed: 7,
    classId: "knight",
    startingHp: 60,
    startingAct: 3,
    map,
    thirdCardGroupUnlocked: true,
    deckDefIds: ["strike", "strike", "defend", "defend", "cleave", "battle-will", "holy-light", "iron-wall", "shield-bash", "greed"],
  });
  engine.startRun();
  engine.enterNode("n0");
  const snapshot = engine.snapshot();
  snapshot.player.hp = 60;
  snapshot.player.maxHp = 75;
  snapshot.gold = 132;
  snapshot.relics = [
    "tattered-banner", "iron-amulet", "ash-pendant", "thorn-brooch", "stamina-bracer",
    "wolf-whistle", "traveler-cloak", "worn-coin", "prayer-beads", "sharpening-stone",
    "shepherd-bell", "potion-belt",
  ];
  snapshot.inscriptions = ["bulwark", "vigil", "hunter"];
  snapshot.eventsSeen = ["bound-merchant", "moss-whisper", "mirror-hall", "sleeping-pilgrim", "moss-whisper", "unfinished-requiem"];
  const payload = { version: 11, savedAt: new Date(0).toISOString(), run: snapshot };
  mkdirSync("artifacts/fixtures", { recursive: true });
  writeFileSync("artifacts/fixtures/boss-save.json", JSON.stringify(payload, null, 2));
  console.log("wrote artifacts/fixtures/boss-save.json");
  console.log("phase:", snapshot.phase, "act:", snapshot.act, "enemy:", snapshot.combat?.enemies?.map((e) => e.defId).join(","), "hand:", snapshot.combat?.hand?.length);
} finally {
  await server.close();
}
