import { chromium } from "playwright-core";
import { mkdirSync, readFileSync } from "node:fs";

const url = process.argv[2] ?? "http://127.0.0.1:4173/?seed=424242";
mkdirSync("artifacts/screenshots", { recursive: true });

// 主流程用例使用“已解锁全部职业与第三组牌”的元进度；另用全新上下文验证初始锁定状态。
const E2E_META = {
  version: 1,
  unlockedClasses: { knight: true, witch: true, ranger: true },
  completedRuns: { knight: 5, witch: 5, ranger: 5 },
  thirdCardGroupUnlocked: { knight: true, witch: true, ranger: true },
  totalRuns: 15,
  wins: 3,
  losses: 12,
  endingCounts: { rekindle: 2, extinguish: 1, "new-oath": 0 },
  ascensionUnlocked: { knight: 5, witch: 2, ranger: 1 },
  lastRecordedRunStartedAt: null,
};

// 飘字 E2E 专用存档：生成脚本 scripts/make-floater-fixture.mjs
const floaterSave = JSON.parse(
  readFileSync(new URL("../artifacts/fixtures/floater-save.json", import.meta.url), "utf8"),
);
const keyboardSave = JSON.parse(
  readFileSync(new URL("../artifacts/fixtures/keyboard-save.json", import.meta.url), "utf8"),
);
// 商店独立中立牌货架 E2E 专用存档：生成脚本 scripts/make-shop-fixture.mjs
const shopSave = JSON.parse(
  readFileSync(new URL("../artifacts/fixtures/shop-save.json", import.meta.url), "utf8"),
);
// 宝箱夹层中立牌 E2E 专用存档：生成脚本 scripts/make-treasure-fixture.mjs
const treasureSave = JSON.parse(
  readFileSync(new URL("../artifacts/fixtures/treasure-save.json", import.meta.url), "utf8"),
);
// Boss 战 1280×800 首屏布局专用存档：生成脚本 scripts/make-boss-fixture.mjs
const bossSave = JSON.parse(
  readFileSync(new URL("../artifacts/fixtures/boss-save.json", import.meta.url), "utf8"),
);

const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--disable-gpu-sandbox", "--enable-unsafe-swiftshader"],
});

async function enterFirstMapNode(page) {
  await page.locator('[data-testid^="map-node-"][data-selectable="true"]').first().waitFor();
  const chosenTestId = await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('[data-testid^="map-node-"][data-selectable="true"]'));
    const battles = els.filter((el) => el.getAttribute("data-node-type") === "battle");
    let run = null;
    try {
      const raw = window.localStorage.getItem("ashen-oath-save-v11");
      run = raw ? JSON.parse(raw).run : null;
    } catch {
      run = null;
    }
    // 7 列分支地图里，第一场战斗之后可能只连到事件/商店等非战斗节点；旧流程紧接着需要
    // “第二场战斗”，所以优先选一个下一层仍有普通战斗的可走战斗节点（读存档里的 run.map，不硬编码 id）。
    if (run && run.map) {
      for (const el of battles) {
        const id = el.getAttribute("data-testid")?.replace("map-node-", "");
        const node = id ? run.map.nodes[id] : null;
        if (node && node.next.some((nextId) => run.map.nodes[nextId]?.type === "battle")) {
          return el.getAttribute("data-testid");
        }
      }
    }
    const fallback = battles[0] ?? els[0];
    return fallback ? fallback.getAttribute("data-testid") : null;
  });
  if (!chosenTestId) throw new Error("enterFirstMapNode: no selectable map node");
  await page.click(`[data-testid="${chosenTestId}"]`);
}

async function autoPlayBattle(page) {
  for (let step = 0; step < 120; step++) {
    if (await page.locator('[data-testid="reward-screen"]').count()) return "reward";
    if (await page.locator('[data-testid="result-screen"]').count()) return "result";
    if (!(await page.locator('[data-testid="battle-screen"]').count())) return "other";

    const cards = await page
      .locator('[data-testid^="hand-card-"]')
      .evaluateAll((els) =>
        els.map((el) => ({
          testid: el.getAttribute("data-testid"),
          target: el.getAttribute("data-target"),
          disabled: el.disabled,
        })),
      );
    const playable = cards.filter((c) => !c.disabled);
    if (playable.length === 0) {
      await page.click('[data-testid="end-turn"]');
      await page.waitForTimeout(180);
      continue;
    }
    const card = playable.find((c) => c.target === "enemy") ?? playable[0];
    await page.click(`[data-testid="${card.testid}"]`);
    await page.waitForTimeout(50);
    if (card.target === "enemy") {
      const enemy = page.locator('[data-testid^="enemy-"]').first();
      if (await enemy.count()) {
        await enemy.click();
        await page.waitForTimeout(90);
      }
    }
  }
  return "timeout";
}

async function runCase(name, viewport, isMobile) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    isMobile,
    hasTouch: isMobile,
  });
  await context.addInitScript((meta) => {
    try {
      window.localStorage.setItem("ashen-oath-meta-v1", JSON.stringify(meta));
    } catch {
      // 忽略隐私模式/hydration 失败
    }
  }, E2E_META);
  const page = await context.newPage();
  const errors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("requestfailed", (req) => errors.push(`requestfailed ${req.url()}`));

  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="title-screen"]');
  await page.screenshot({ path: `artifacts/screenshots/${name}-title.png` });
  if ((await page.locator('[data-testid^="inscription-option-"]').count()) < 3) {
    errors.push("title: starting inscription choices missing");
  }
  if ((await page.locator('[data-testid^="inscription-option-"][aria-pressed="true"]').count()) !== 1) {
    errors.push("title: starting inscription default selection invalid");
  }
  const firstInscriptionIds = await page
    .locator('[data-testid^="inscription-option-"]')
    .evaluateAll((els) => els.map((el) => el.getAttribute("data-testid")));
  for (const expected of ["inscription-option-vigil", "inscription-option-bulwark", "inscription-option-hunter"]) {
    if (!firstInscriptionIds.includes(expected)) errors.push(`title: first-run inscription missing ${expected}`);
  }

  await page.click('[data-testid="start-run"]');
  await page.waitForSelector('[data-testid="map-screen"]');
  await page.waitForTimeout(200);
  await page.screenshot({ path: `artifacts/screenshots/${name}-map.png` });
  await page.click('[data-testid="map-deck-toggle"]');
  await page.waitForSelector('[data-testid="map-deck-view"]');
  await page.click('[data-testid="map-deck-close"]');
  await page.waitForSelector('[data-testid="map-deck-view"]', { state: "detached" });

  await enterFirstMapNode(page);
  await page.waitForSelector('[data-testid="battle-screen"]');
  await page.waitForTimeout(250);
  await page.screenshot({ path: `artifacts/screenshots/${name}-battle-start.png` });
  await page.click('[data-testid="battle-deck-toggle"]');
  await page.waitForSelector('[data-testid="battle-deck-view"]');
  await page.click('[data-testid="battle-deck-close"]');
  await page.waitForSelector('[data-testid="battle-deck-view"]', { state: "detached" });

  const battleResult = await autoPlayBattle(page);
  await page.waitForTimeout(250);
  await page.screenshot({ path: `artifacts/screenshots/${name}-reward.png` });

  let backToMap = false;
  let secondEncounter = "";
  if (battleResult === "reward") {
    const reward = page.locator('[data-testid="reward-card-0"]');
    if (await reward.count()) await reward.click();
    else await page.click('[data-testid="skip-reward"]');
    await page.waitForSelector('[data-testid="map-screen"]');
    backToMap = true;
    await page.waitForTimeout(200);
    await page.screenshot({ path: `artifacts/screenshots/${name}-map-after-battle.png` });

    await enterFirstMapNode(page);
    await page.waitForSelector('[data-testid="battle-screen"]');
    await page.waitForTimeout(200);
    secondEncounter = await page.locator(".encounter-info h1").textContent();
    await page.screenshot({ path: `artifacts/screenshots/${name}-battle2-start.png` });
  }

  const state = await page.evaluate(() => ({
    title: document.title,
    bodyWidth: document.body.scrollWidth,
    viewportWidth: window.innerWidth,
    bodyHeight: document.body.scrollHeight,
    viewportHeight: window.innerHeight,
    hp: document.querySelector(".player-summary .stat-value")?.textContent ?? "",
  }));

  // 失败流程：新开页面 → 地图 → 第一场 → 只结束回合直到失败结算
  let defeatOk = false;
  let defeatHistoryOk = false;
  if (name === "desktop") {
    const defeatPage = await context.newPage();
    defeatPage.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`[defeat] ${msg.text()}`);
    });
    defeatPage.on("pageerror", (err) => errors.push(`[defeat] ${String(err)}`));
    await defeatPage.goto(url, { waitUntil: "networkidle" });
    await defeatPage.click('[data-testid="start-run"]');
    await defeatPage.waitForSelector('[data-testid="map-screen"]');
    await enterFirstMapNode(defeatPage);
    await defeatPage.waitForSelector('[data-testid="battle-screen"]');
    for (let i = 0; i < 40; i++) {
      if (await defeatPage.locator('[data-testid="result-screen"]').count()) break;
      if (await defeatPage.locator('[data-testid="battle-screen"]').count()) {
        await defeatPage.click('[data-testid="end-turn"]');
        await defeatPage.waitForTimeout(140);
      } else {
        break;
      }
    }
    defeatOk = Boolean(await defeatPage.locator('[data-testid="result-screen"]').count());
    const defeatHistory = await defeatPage.evaluate(() => {
      try {
        const raw = window.localStorage.getItem("ashen-oath-run-history-v1");
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    });
    defeatHistoryOk =
      Array.isArray(defeatHistory) &&
      defeatHistory.some((entry) => entry && entry.result === "loss" && entry.seed === 424242 && entry.classId === "knight");
    await defeatPage.screenshot({ path: "artifacts/screenshots/desktop-defeat.png" });
    await defeatPage.close();

    // 存档 / 继续游戏 + 女巫职业选择
    const savePage = await context.newPage();
    savePage.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`[save] ${msg.text()}`);
    });
    savePage.on("pageerror", (err) => errors.push(`[save] ${String(err)}`));
    await savePage.goto(url, { waitUntil: "networkidle" });
    await savePage.waitForSelector('[data-testid="title-screen"]');
    await savePage.click('[data-testid="class-witch"]');
    await savePage.click('[data-testid="start-run"]');
    await savePage.waitForSelector('[data-testid="map-screen"]');
    await enterFirstMapNode(savePage);
    await savePage.waitForSelector('[data-testid="battle-screen"]');
    await savePage.waitForTimeout(200);
    const witchBefore = await savePage.evaluate(() => ({
      resource: document.querySelector(".player-summary .stat-label:nth-child(1)")?.textContent?.trim() ?? "",
      stats: Array.from(document.querySelectorAll(".player-summary .stat-label")).map((el) => el.textContent?.trim()),
      hp: document.querySelector(".hp-line .stat-value")?.textContent ?? "",
    }));
    await savePage.screenshot({ path: "artifacts/screenshots/desktop-witch-battle.png" });
    await savePage.reload({ waitUntil: "networkidle" });
    await savePage.waitForSelector('[data-testid="title-screen"]');
    const hasContinue = await savePage.locator('[data-testid="continue-run"]').count();
    await savePage.click('[data-testid="continue-run"]');
    await savePage.waitForSelector('[data-testid="battle-screen"]');
    const witchAfter = await savePage.evaluate(() => ({
      stats: Array.from(document.querySelectorAll(".player-summary .stat-label")).map((el) => el.textContent?.trim()),
      hp: document.querySelector(".hp-line .stat-value")?.textContent ?? "",
    }));
    await savePage.screenshot({ path: "artifacts/screenshots/desktop-continue-witch.png" });
    await savePage.close();
    if (!hasContinue || witchAfter.hp !== witchBefore.hp || !witchAfter.stats.some((s) => s?.includes("奥能"))) {
      errors.push(`[save] continue mismatch: ${JSON.stringify({ hasContinue, witchBefore, witchAfter })}`);
    }

    // 放弃本局：新开页面 → 开始 → 地图 → 确认放弃 → 回标题且无存档
    const abandonPage = await context.newPage();
    abandonPage.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`[abandon] ${msg.text()}`);
    });
    abandonPage.on("pageerror", (err) => errors.push(`[abandon] ${String(err)}`));
    await abandonPage.goto(url, { waitUntil: "networkidle" });
    await abandonPage.waitForSelector('[data-testid="title-screen"]');
    await abandonPage.click('[data-testid="start-run"]');
    await abandonPage.waitForSelector('[data-testid="map-screen"]');
    abandonPage.once("dialog", (dialog) => dialog.accept());
    await abandonPage.click('[data-testid="abandon-run"]');
    await abandonPage.waitForSelector('[data-testid="title-screen"]');
    const hasContinueAfterAbandon = await abandonPage.locator('[data-testid="continue-run"]').count();
    if (hasContinueAfterAbandon !== 0) errors.push("[abandon] save still present after abandoning run");
    await abandonPage.close();
  }

  await context.close();
  return { name, viewport, battleResult, backToMap, secondEncounter, defeatOk, defeatHistoryOk, errors, state };
}

const results = [];
results.push(await runCase("desktop", { width: 1280, height: 800 }, false));
results.push(await runCase("mobile", { width: 390, height: 844 }, true));

// 全新浏览器（无元进度）应只解锁骑士，并显示锁定提示
let freshMetaLockOk = false;
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="title-screen"]');
  const fresh = await page.evaluate(() => ({
    knightDisabled: document.querySelector('[data-testid="class-knight"]')?.disabled ?? null,
    witchDisabled: document.querySelector('[data-testid="class-witch"]')?.disabled ?? null,
    rangerDisabled: document.querySelector('[data-testid="class-ranger"]')?.disabled ?? null,
    metaText: document.querySelector('[data-testid="title-meta"]')?.textContent ?? "",
    dailyDisabled: document.querySelector('[data-testid="daily-run"]')?.disabled ?? null,
    dailySummary: document.querySelector('[data-testid="daily-summary"]')?.textContent ?? "",
    ascensionValue: document.querySelector('[data-testid="ascension-select"]')?.value ?? null,
    ascensionOptions: Array.from(document.querySelectorAll('[data-testid="ascension-select"] option')).map((option) => ({
      value: option.value,
      disabled: option.disabled,
    })),
  }));
  freshMetaLockOk =
    fresh.knightDisabled === false &&
    fresh.witchDisabled === true &&
    fresh.rangerDisabled === true &&
    fresh.metaText.includes("完成 0 局") &&
    fresh.metaText.includes("0/5") &&
    fresh.dailyDisabled === true &&
    fresh.dailySummary.includes("首次通关后解锁") &&
    fresh.ascensionValue === "0" &&
    fresh.ascensionOptions.length === 21 &&
    fresh.ascensionOptions.find((option) => option.value === "0")?.disabled === false &&
    fresh.ascensionOptions.find((option) => option.value === "1")?.disabled === true &&
    fresh.ascensionOptions.find((option) => option.value === "20")?.disabled === true;
  await page.screenshot({ path: "artifacts/screenshots/desktop-title-fresh-locked.png" });
  await context.close();
}

// 标题页进阶选择：选择进阶 5 → 显示 5 项生效效果 → 开局地图带入“进阶 5”
let ascensionUiOk = false;
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addInitScript(
    (meta) => {
      try {
        window.localStorage.setItem("ashen-oath-meta-v1", JSON.stringify(meta));
      } catch {
        // 忽略
      }
    },
    { ...E2E_META, ascensionUnlocked: { knight: 20, witch: 20, ranger: 20 } },
  );
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="title-screen"]');
  await page.selectOption('[data-testid="ascension-select"]', "5");
  await page.waitForSelector('[data-testid="ascension-effects"]');
  const effectsText = (await page.locator('[data-testid="ascension-effects"]').textContent()) ?? "";
  const selectedValue = await page.locator('[data-testid="ascension-select"]').inputValue();
  await page.locator('[data-testid="ascension-effects"] summary').click();
  await page.screenshot({ path: "artifacts/screenshots/desktop-title-ascension.png" });
  await page.click('[data-testid="start-run"]');
  await page.waitForSelector('[data-testid="map-screen"]');
  await page.waitForTimeout(100);
  const mapText = (await page.locator('[data-testid="map-screen"]').textContent()) ?? "";
  ascensionUiOk =
    selectedValue === "5" &&
    effectsText.includes("已生效的 5 项") &&
    effectsText.includes("Boss 的生命 +10%") &&
    effectsText.includes("休息点回复量减半") &&
    mapText.includes("进阶 5");
  await context.close();
}

// 高阶进阶层级冒烟：标题页选择进阶 20 → 效果说明 20 项 → 地图显示进阶 20 →
// 开局数值叠加（金币 74 / 最大生命 67 / 牌组 11 / 首回合手牌 4）。
let highAscensionOk = false;
let highAscensionDetails = null;
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addInitScript(
    (meta) => {
      try {
        window.localStorage.setItem("ashen-oath-meta-v1", JSON.stringify(meta));
      } catch {
        // 忽略
      }
    },
    { ...E2E_META, ascensionUnlocked: { knight: 20, witch: 20, ranger: 20 } },
  );
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="title-screen"]');
  await page.selectOption('[data-testid="ascension-select"]', "20");
  const effectsText = (await page.locator('[data-testid="ascension-effects"]').textContent()) ?? "";
  const mapBefore = await page.evaluate(() => document.querySelector('[data-testid="ascension-effects"] summary')?.textContent ?? "");
  // 首次开局默认铭文为守夜人（首回合多抽 1），会抵消进阶 17 的少抽 1；改用坚壁铭文以验证净少抽 1。
  await page.click('[data-testid="inscription-option-bulwark"]');
  await page.click('[data-testid="start-run"]');
  await page.waitForSelector('[data-testid="map-screen"]');
  await page.waitForTimeout(100);
  const mapText = (await page.locator('[data-testid="map-screen"]').textContent()) ?? "";
  await page.screenshot({ path: "artifacts/screenshots/desktop-ascension-20-map.png" });
  await enterFirstMapNode(page);
  await page.waitForSelector('[data-testid="battle-screen"]');
  await page.waitForTimeout(100);
  const battle = await page.evaluate(() => ({
    handCount: document.querySelectorAll('[data-testid^="hand-card-"]').length,
    text: document.querySelector('[data-testid="battle-screen"]')?.textContent ?? "",
    enemyHp: document.querySelector('[data-testid="enemy-0"] .enemy-meta')?.textContent ?? "",
  }));
  await page.screenshot({ path: "artifacts/screenshots/desktop-ascension-20-battle.png" });
  highAscensionDetails = {
    effectSummary: mapBefore,
    includesA20: effectsText.includes("伪王·埃德里克生命首次低于 50%"),
    mapHasAscension20: mapText.includes("进阶 20"),
    mapHp67: mapText.includes("67 / 67") || battle.text.includes("67 / 67"),
    mapGold74: mapText.includes("74 金币") || battle.text.includes("金币 74"),
    handCount: battle.handCount,
    enemyHp: battle.enemyHp.trim(),
  };
  highAscensionOk =
    highAscensionDetails.includesA20 &&
    highAscensionDetails.mapHasAscension20 &&
    (mapText.includes("67 / 67") || battle.text.includes("67 / 67")) &&
    (mapText.includes("74 金币") || battle.text.includes("金币 74")) &&
    battle.handCount === 4;
  await context.close();
}

// 图鉴/统计面板：已发现条目可见，未发现条目占位；统计显示最快通关与通关率
let metaPanelsOk = false;
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addInitScript(
    (meta) => {
      try {
        window.localStorage.setItem("ashen-oath-meta-v1", JSON.stringify(meta));
      } catch {
        // 忽略
      }
    },
    {
      ...E2E_META,
      fastestWinMs: 65000,
      winsByClass: { knight: 2, witch: 1, ranger: 0 },
      discoveredCards: ["strike", "cleave"],
      discoveredRelics: ["tattered-banner"],
      discoveredEnemies: ["gatewarden"],
      discoveredEvents: ["broken-sword-grave"],
    },
  );
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="title-screen"]');
  await page.click('[data-testid="open-compendium"]');
  await page.waitForSelector('[data-testid="compendium-modal"]');
  const cardKnown = await page.locator('[data-testid="compendium-card-strike"]').count();
  const cardLocked = await page.locator('[data-testid="compendium-card-locked-heavy-blow"]').count();
  await page.click('[data-testid="compendium-tab-relics"]');
  const relicKnown = await page.locator('[data-testid="compendium-relic-tattered-banner"]').getAttribute("data-known");
  const relicLocked = await page.locator('[data-testid="compendium-relic-sharpening-stone"]').getAttribute("data-known");
  await page.click('[data-testid="compendium-tab-enemies"]');
  const enemyKnown = await page.locator('[data-testid="compendium-enemy-gatewarden"]').getAttribute("data-known");
  await page.click('[data-testid="compendium-tab-events"]');
  const eventKnown = await page.locator('[data-testid="compendium-event-broken-sword-grave"]').getAttribute("data-known");
  await page.click('[data-testid="compendium-tab-endings"]');
  const endingKnown = await page.locator('[data-testid="compendium-ending-rekindle"]').getAttribute("data-known");
  const endingLocked = await page.locator('[data-testid="compendium-ending-new-oath"]').getAttribute("data-known");
  await page.screenshot({ path: "artifacts/screenshots/desktop-compendium.png" });
  await page.click('[data-testid="compendium-modal-close"]');
  await page.click('[data-testid="open-stats"]');
  await page.waitForSelector('[data-testid="stats-modal"]');
  const statsText = (await page.locator('[data-testid="stats-modal"]').textContent()) ?? "";
  await page.screenshot({ path: "artifacts/screenshots/desktop-stats.png" });
  await page.click('[data-testid="stats-modal-close"]');
  metaPanelsOk =
    cardKnown === 1 &&
    cardLocked === 1 &&
    relicKnown === "true" &&
    relicLocked === "false" &&
    enemyKnown === "true" &&
    eventKnown === "true" &&
    endingKnown === "true" &&
    endingLocked === "false" &&
    statsText.includes("最快通关") &&
    statsText.includes("1 分 05 秒") &&
    statsText.includes("20%");
  await context.close();
}

// S33 对局历史：最近 20 局（独立 key）、复制种子、导出 JSON、清空后元进度不受影响
let historyUiOk = false;
let historyUiDetails = {};
{
  const seedHistory = Array.from({ length: 22 }, (_, i) => ({
    id: `e2e-history-${i}`,
    startedAt: 1_000_000 + i * 1_000,
    recordedAt: 2_000_000 + i * 1_000,
    classId: ["knight", "witch", "ranger"][i % 3],
    ascension: i % 21,
    dailyKey: i === 20 ? "2026-12-24" : null,
    seed: 9000 + i,
    result: i % 4 === 0 ? "win" : "loss",
    ending: i % 4 === 0 ? "rekindle" : null,
    actReached: (i % 3) + 1,
    turns: 10 + i,
    durationMs: 1_000 + i * 100,
    deckSize: 12 + i,
    fightsWon: i % 5,
  }));
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  await context.addInitScript(
    ({ meta, history }) => {
      try {
        window.localStorage.setItem("ashen-oath-meta-v1", JSON.stringify(meta));
        window.localStorage.setItem("ashen-oath-run-history-v1", JSON.stringify(history));
      } catch {
        // 忽略
      }
    },
    { meta: E2E_META, history: seedHistory },
  );
  const page = await context.newPage();
  const historyErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") historyErrors.push(msg.text());
  });
  page.on("pageerror", (err) => historyErrors.push(String(err)));
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="title-screen"]');
  await page.click('[data-testid="open-stats"]');
  await page.waitForSelector('[data-testid="run-history"]');
  const historyRows = page.locator('[data-testid="history-row"]');
  const rowCount = await historyRows.count();
  const listCount = await page.locator('[data-testid="history-list"]').getAttribute("data-count");
  const firstSeed = await historyRows.first().getAttribute("data-seed");
  const rowsText = (await page.locator('[data-testid="run-history"]').innerText()) ?? "";
  await page.locator('[data-testid="history-copy-seed"]').first().click();
  await page.waitForTimeout(200);
  let clipboardSeed = "";
  try {
    clipboardSeed = await page.evaluate(() => navigator.clipboard.readText());
  } catch (err) {
    historyErrors.push(`clipboard: ${String(err)}`);
  }
  const copiedLabel = await page.locator('[data-testid="history-copy-seed"]').first().innerText();
  let exportInfo = null;
  try {
    const [download] = await Promise.all([
      page.waitForEvent("download", { timeout: 6000 }),
      page.click('[data-testid="history-export"]'),
    ]);
    const exportPath = await download.path();
    const exported = JSON.parse(readFileSync(exportPath, "utf8"));
    exportInfo = {
      entries: Array.isArray(exported.entries) ? exported.entries.length : -1,
      schemaVersion: exported.schemaVersion,
      source: exported.source,
      seed: exported.entries?.[0]?.seed,
    };
  } catch (err) {
    historyErrors.push(`download: ${String(err)}`);
  }
  await page.click('[data-testid="history-clear"]');
  const clearConfirmLabel = await page.locator('[data-testid="history-clear"]').innerText();
  await page.click('[data-testid="history-clear"]');
  await page.waitForSelector('[data-testid="history-empty"]');
  const emptyCount = await page.locator('[data-testid="history-empty"]').count();
  const historyKeyAfterClear = await page.evaluate(() => window.localStorage.getItem("ashen-oath-run-history-v1"));
  const metaAfterClear = await page.evaluate(() => {
    try {
      return JSON.parse(window.localStorage.getItem("ashen-oath-meta-v1") ?? "{}").totalRuns;
    } catch {
      return null;
    }
  });
  await page.screenshot({ path: "artifacts/screenshots/desktop-run-history.png" });
  historyUiDetails = {
    rowCount,
    listCount,
    firstSeed,
    clipboardSeed,
    copiedLabel,
    exportInfo,
    clearConfirmLabel,
    emptyCount,
    historyKeyAfterClear,
    metaAfterClear,
    historyErrors,
  };
  historyUiOk =
    rowCount === 20 &&
    listCount === "20" &&
    firstSeed === "9021" &&
    clipboardSeed === "9021" &&
    copiedLabel.includes("已复制") &&
    rowsText.includes("种子 9021") &&
    rowsText.includes("每日 2026-12-24") &&
    exportInfo?.entries === 20 &&
    exportInfo?.schemaVersion === 1 &&
    exportInfo?.seed === 9021 &&
    clearConfirmLabel.includes("再点") &&
    emptyCount === 1 &&
    historyKeyAfterClear === null &&
    metaAfterClear === 15 &&
    historyErrors.length === 0;
  await context.close();
}

// 设置页：修改文字大小/减少动态/出牌方式/触感/音量 → 刷新后仍生效 → 拖拽模式带入战斗
let settingsOk = false;
let dragPlayOk = false;
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="title-screen"]');
  await page.click('[data-testid="open-settings"]');
  await page.waitForSelector('[data-testid="settings-modal"]');
  await page.selectOption('[data-testid="settings-text-size"]', "large");
  await page.check('[data-testid="settings-reduce-motion"]');
  await page.selectOption('[data-testid="settings-card-control"]', "drag");
  await page.check('[data-testid="settings-haptics"]');
  await page.locator('[data-testid="settings-master-volume"]').evaluate((el) => {
    const input = el;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(input, "70");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(80);
  const beforeReload = await page.evaluate(() => ({
    ...document.documentElement.dataset,
    raw: JSON.parse(window.localStorage.getItem("ashen-oath-settings-v1") ?? "null"),
  }));
  await page.screenshot({ path: "artifacts/screenshots/desktop-settings.png" });
  await page.click('[data-testid="settings-modal-close"]');
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="title-screen"]');
  const afterReload = await page.evaluate(() => ({
    ...document.documentElement.dataset,
    raw: JSON.parse(window.localStorage.getItem("ashen-oath-settings-v1") ?? "null"),
  }));
  // 恢复中号文字以便验证拖拽模式进入战斗；拖拽/触感/音量设置保留
  await page.click('[data-testid="open-settings"]');
  await page.waitForSelector('[data-testid="settings-modal"]');
  await page.selectOption('[data-testid="settings-text-size"]', "medium");
  await page.click('[data-testid="settings-modal-close"]');
  await page.click('[data-testid="start-run"]');
  await page.waitForSelector('[data-testid="map-screen"]');
  await enterFirstMapNode(page);
  await page.waitForSelector('[data-testid="battle-screen"]');
  const battle = await page.evaluate(() => ({
    control: document.querySelector('[data-testid="battle-screen"]')?.getAttribute("data-card-control") ?? null,
    draggable: document.querySelector('[data-testid="hand-card-0"]')?.getAttribute("draggable") ?? null,
  }));
  const handBefore = await page.locator('[data-testid^="hand-card-"]').count();
  const targetCard = page.locator('[data-testid^="hand-card-"][data-target="enemy"]').first();
  if ((await targetCard.count()) > 0) {
    await targetCard.dragTo(page.locator('[data-testid="enemy-0"]'));
    await page.waitForTimeout(250);
    dragPlayOk = (await page.locator('[data-testid^="hand-card-"]').count()) < handBefore;
  }
  if (!dragPlayOk) {
    const nonTargetCard = page.locator('[data-testid^="hand-card-"]:not([data-target="enemy"])').first();
    if ((await nonTargetCard.count()) > 0) {
      await nonTargetCard.dragTo(page.locator('[data-testid="battle-screen"]'));
      await page.waitForTimeout(250);
      dragPlayOk = (await page.locator('[data-testid^="hand-card-"]').count()) < handBefore;
    }
  }
  settingsOk =
    beforeReload.textSize === "large" &&
    beforeReload.reduceMotion === "true" &&
    beforeReload.cardControl === "drag" &&
    beforeReload.raw?.masterVolume === 70 &&
    beforeReload.raw?.haptics === true &&
    afterReload.textSize === "large" &&
    afterReload.reduceMotion === "true" &&
    afterReload.cardControl === "drag" &&
    afterReload.raw?.masterVolume === 70 &&
    battle.control === "drag" &&
    battle.draggable === "true" &&
    dragPlayOk;
  await context.close();
}

// 每日试炼：已通关档案可用；点击后以固定种子/职业进入地图并显示每日标记
let dailyOk = false;
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addInitScript(
    (meta) => {
      try {
        window.localStorage.setItem("ashen-oath-meta-v1", JSON.stringify(meta));
      } catch {
        // 忽略
      }
    },
    { ...E2E_META, wins: 3, dailyBest: {} },
  );
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="title-screen"]');
  const dailyButton = page.locator('[data-testid="daily-run"]');
  const disabled = await dailyButton.isDisabled();
  const summary = (await page.locator('[data-testid="daily-summary"]').textContent()) ?? "";
  await dailyButton.click();
  await page.waitForSelector('[data-testid="map-screen"]');
  await page.waitForTimeout(100);
  const dailyPill = await page.locator('[data-testid="daily-pill"]').count();
  const dailyPillText = (await page.locator('[data-testid="daily-pill"]').textContent()) ?? "";
  await page.screenshot({ path: "artifacts/screenshots/desktop-daily-run.png" });
  dailyOk =
    disabled === false &&
    summary.includes("每日试炼") &&
    summary.includes("尚无记录") &&
    dailyPill === 1 &&
    dailyPillText.includes("每日试炼");
  await context.close();
}

// 键盘快捷键：E 结束回合；数字键 1 打出第一张手牌（敌方目标牌自动选择最左侧存活敌人）
let keyboardOk = false;
let keyboardDetails = false;
let keyboardChecks = null;
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addInitScript(
    (meta) => {
      try {
        window.localStorage.setItem("ashen-oath-meta-v1", JSON.stringify(meta));
      } catch {
        // 忽略
      }
    },
    E2E_META,
  );
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="title-screen"]');
  await page.click('[data-testid="start-run"]');
  await page.waitForSelector('[data-testid="map-screen"]');
  await enterFirstMapNode(page);
  await page.waitForSelector('[data-testid="battle-screen"]');
  const turnValue = async () =>
    (await page.locator(".stat-box").filter({ hasText: "回合" }).locator(".stat-value").textContent())?.trim();
  const turnBefore = await turnValue();
  await page.keyboard.press("e");
  await page.waitForTimeout(180);
  const turnAfter = await turnValue();
  const handBefore = await page.locator('[data-testid^="hand-card-"]').count();
  await page.keyboard.press("1");
  await page.waitForTimeout(180);
  const handAfter = await page.locator('[data-testid^="hand-card-"]').count();
  const turnBeforeModifier = await turnValue();
  await page.keyboard.press("Meta+e");
  await page.waitForTimeout(120);
  const turnAfterModifier = await turnValue();
  const modifierIgnored = turnBeforeModifier === "2" && turnAfterModifier === "2";
  let escapeCancelOk = false;
  const targetCard = page.locator('[data-testid^="hand-card-"][data-target="enemy"]:not([disabled])').first();
  if ((await targetCard.count()) > 0) {
    const handBeforeEsc = await page.locator('[data-testid^="hand-card-"]').count();
    await targetCard.click();
    await page.waitForTimeout(60);
    const selectedBeforeEsc = await page.locator('[data-testid^="hand-card-"].is-selected').count();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(60);
    const handAfterEsc = await page.locator('[data-testid^="hand-card-"]').count();
    const selectedAfterEsc = await page.locator('[data-testid^="hand-card-"].is-selected').count();
    escapeCancelOk = selectedBeforeEsc > 0 && selectedAfterEsc === 0 && handAfterEsc === handBeforeEsc;
  }
  const turnBeforeInput = await turnValue();
  const handBeforeInput = await page.locator('[data-testid^="hand-card-"]').count();
  await page.evaluate(() => {
    const input = document.createElement("input");
    input.id = "e2e-focus-probe";
    input.type = "text";
    input.style.position = "fixed";
    input.style.top = "0";
    input.style.left = "0";
    input.style.opacity = "0";
    document.body.appendChild(input);
    input.focus();
  });
  await page.keyboard.type("e09", { delay: 20 });
  await page.waitForTimeout(120);
  const turnAfterInput = await turnValue();
  const handAfterInput = await page.locator('[data-testid^="hand-card-"]').count();
  const focusedTag = await page.evaluate(() => document.activeElement?.tagName ?? null);
  await page.evaluate(() => document.getElementById("e2e-focus-probe")?.remove());
  const inputFocusedIgnored =
    focusedTag === "INPUT" && turnAfterInput === turnBeforeInput && handAfterInput === handBeforeInput;
  const hintVisible = await page.locator('[data-testid="shortcut-hint"]').isVisible();
  keyboardChecks = {
    turnBefore,
    turnAfter,
    handBefore,
    handAfter,
    modifierIgnored,
    escapeCancelOk,
    inputFocusedIgnored,
    hintVisible,
  };
  keyboardOk =
    turnBefore === "1" &&
    turnAfter === "2" &&
    handAfter < handBefore &&
    modifierIgnored &&
    escapeCancelOk &&
    inputFocusedIgnored &&
    hintVisible;
  await page.screenshot({ path: "artifacts/screenshots/desktop-keyboard-shortcuts.png" });
  await context.close();
}

// 快捷键 0/9：满手牌 10 张时，按 0 打出第 10 张，再按 9 打出（新的）第 9 张；
// 只剩 8 张时按 9/0 不再出牌；全程不误触结束回合。
let keyboard09Ok = false;
let keyboard09Details = null;
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addInitScript(
    ({ meta, save }) => {
      try {
        window.localStorage.setItem("ashen-oath-meta-v1", JSON.stringify(meta));
        window.localStorage.setItem("ashen-oath-save-v11", JSON.stringify(save));
      } catch {
        // 忽略
      }
    },
    { meta: E2E_META, save: keyboardSave },
  );
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="title-screen"]');
  await page.click('[data-testid="continue-run"]');
  await page.waitForSelector('[data-testid="battle-screen"]');
  const handCount = async () => page.locator('[data-testid^="hand-card-"]').count();
  const turnValue = async () =>
    (await page.locator(".stat-box").filter({ hasText: "回合" }).locator(".stat-value").textContent())?.trim();

  const handBefore = await handCount();
  const turnBefore = await turnValue();
  await page.keyboard.press("0");
  await page.waitForTimeout(180);
  const handAfter0 = await handCount();
  const turnAfter0 = await turnValue();
  await page.keyboard.press("9");
  await page.waitForTimeout(180);
  const handAfter9 = await handCount();
  const turnAfter9 = await turnValue();
  // 此时只剩 8 张手牌；9 对应索引 8、0 对应索引 9，都应越界无操作
  await page.keyboard.press("9");
  await page.waitForTimeout(100);
  const handAfterNoop9 = await handCount();
  await page.keyboard.press("0");
  await page.waitForTimeout(100);
  const handAfterNoop0 = await handCount();
  const turnAfterNoop = await turnValue();
  const enemyText = (await page.locator('[data-testid="enemy-0"] .enemy-meta').textContent()) ?? "";
  const key0Played = handAfter0 === handBefore - 1 && turnAfter0 === turnBefore;
  const key9Played = handAfter9 === handAfter0 - 1 && turnAfter9 === turnAfter0;
  const key9OutOfRangeNoop = handAfterNoop9 === handAfter9;
  const key0OutOfRangeNoop = handAfterNoop0 === handAfterNoop9;
  const turnNotChanged = turnAfterNoop === turnBefore;
  keyboard09Details = {
    handBefore,
    handAfter0,
    handAfter9,
    handAfterNoop9,
    handAfterNoop0,
    turnBefore,
    turnAfter0,
    turnAfter9,
    turnAfterNoop,
    key0Played,
    key9Played,
    key9OutOfRangeNoop,
    key0OutOfRangeNoop,
    turnNotChanged,
    enemyHp: enemyText.trim(),
    pageErrors,
  };
  keyboard09Ok =
    key0Played &&
    key9Played &&
    key9OutOfRangeNoop &&
    key0OutOfRangeNoop &&
    turnNotChanged &&
    pageErrors.length === 0;
  await page.screenshot({ path: "artifacts/screenshots/desktop-keyboard-09.png" });
  await context.close();
}
keyboardChecks = { ...keyboardChecks, ...keyboard09Details };
keyboardOk = keyboardOk && keyboard09Ok;
keyboardDetails = keyboardOk;

// 飘字独立 E2E：用可控存档直接进入战斗；红色 -6（敌人）与绿色 +5（玩家）
// 断言文本、颜色、相对对应生命条的距离，以及约 1 秒后自动移除/淡出。
let floaterOk = false;
let floaterDetails = null;
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addInitScript(
    ({ meta, save }) => {
      try {
        window.localStorage.setItem("ashen-oath-meta-v1", JSON.stringify(meta));
        window.localStorage.setItem("ashen-oath-save-v11", JSON.stringify(save));
      } catch {
        // 忽略
      }
    },
    { meta: E2E_META, save: floaterSave },
  );
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="title-screen"]');
  await page.click('[data-testid="continue-run"]');
  await page.waitForSelector('[data-testid="battle-screen"]');

  const box = async (locator) =>
    locator.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      return {
        cx: r.left + r.width / 2,
        cy: r.top + r.height / 2,
        color: style.color,
        opacity: Number(style.opacity),
        text: (el.textContent ?? "").trim(),
      };
    });

  // 红 -6：打出 strike（6 伤害）并选择敌人
  await page.locator('[data-testid^="hand-card-"][data-card-id="strike"]').first().click();
  await page.click('[data-testid="enemy-0"]');
  await page.waitForSelector(".enemy-floaters .floater-damage");
  const redAppearedAt = Date.now();
  const red = await box(page.locator(".enemy-floaters .floater-damage").first());
  const enemyBar = await box(page.locator('[data-testid="enemy-0"] .hp-bar').first());
  await page.screenshot({ path: "artifacts/screenshots/floater-enemy.png" });
  // 软件渲染下截图本身可能耗时数百毫秒；按“飘字出现后已过多久”补齐等待，
  // 保证约 750ms 的采样仍落在飘字 1000ms 的生命周期内（原先固定等待会被截图耗时吃掉）。
  await page.waitForTimeout(Math.max(0, 750 - (Date.now() - redAppearedAt)));
  const redMidOpacity = Number(
    await page.locator(".enemy-floaters .floater-damage").first().evaluate((el) => window.getComputedStyle(el).opacity),
  );
  await page.waitForTimeout(450);
  const redGone = (await page.locator(".enemy-floaters .floater-damage").count()) === 0;

  // 绿 +5：打出 holy-light（回复 5 生命）
  await page.locator('[data-testid^="hand-card-"][data-card-id="holy-light"]').first().click();
  await page.waitForSelector(".player-floaters .floater-heal");
  const green = await box(page.locator(".player-floaters .floater-heal").first());
  const playerBar = await box(page.locator(".hp-bar-player").first());
  await page.screenshot({ path: "artifacts/screenshots/floater-player.png" });
  await page.waitForTimeout(1200);
  const greenGone = (await page.locator(".player-floaters .floater-heal").count()) === 0;

  const parseRgb = (color) => {
    const match = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(color);
    return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
  };
  const redRgb = parseRgb(red.color);
  const greenRgb = parseRgb(green.color);
  const redDx = Math.abs(red.cx - enemyBar.cx);
  const redDy = Math.abs(red.cy - enemyBar.cy);
  const greenDx = Math.abs(green.cx - playerBar.cx);
  const greenDy = Math.abs(green.cy - playerBar.cy);
  floaterDetails = {
    red: { text: red.text, color: red.color, dx: redDx, dy: redDy, opacityAt750ms: redMidOpacity, removedAfter1200ms: redGone },
    green: { text: green.text, color: green.color, dx: greenDx, dy: greenDy, removedAfter1200ms: greenGone },
    pageErrors,
  };
  floaterOk =
    red.text === "-6" &&
    green.text === "+5" &&
    Boolean(redRgb && redRgb[0] > redRgb[1] && redRgb[0] > redRgb[2]) &&
    Boolean(greenRgb && greenRgb[1] > greenRgb[0] && greenRgb[1] > greenRgb[2]) &&
    redDx <= 90 &&
    redDy <= 110 &&
    greenDx <= 90 &&
    greenDy <= 110 &&
    redGone &&
    greenGone &&
    pageErrors.length === 0;
  await context.close();
}

// 长按查看卡片：按住手牌约 0.6 秒打开详情，不消耗/打出该牌；关闭后回到战斗。
let inspectOk = false;
let inspectDetails = null;
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addInitScript(
    ({ meta, save }) => {
      try {
        window.localStorage.setItem("ashen-oath-meta-v1", JSON.stringify(meta));
        window.localStorage.setItem("ashen-oath-save-v11", JSON.stringify(save));
      } catch {
        // 忽略
      }
    },
    { meta: E2E_META, save: floaterSave },
  );
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="title-screen"]');
  await page.click('[data-testid="continue-run"]');
  await page.waitForSelector('[data-testid="battle-screen"]');
  const handBefore = await page.locator('[data-testid^="hand-card-"]').count();
  const firstCard = page.locator('[data-testid^="hand-card-"]').first();
  const cardId = await firstCard.getAttribute("data-card-id");
  const box = await firstCard.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(650);
  await page.mouse.up();
  await page.waitForSelector('[data-testid="card-inspect-modal"]');
  const modalText = (await page.locator('[data-testid="card-inspect-modal"]').textContent()) ?? "";
  const handAfter = await page.locator('[data-testid^="hand-card-"]').count();
  await page.screenshot({ path: "artifacts/screenshots/card-inspect-longpress.png" });
  await page.click('[data-testid="card-inspect-close"]');
  await page.waitForTimeout(120);
  const modalClosed = (await page.locator('[data-testid="card-inspect-modal"]').count()) === 0;
  inspectDetails = { cardId, handBefore, handAfter, modalClosed, pageErrors, modalContainsTitle: modalText.includes("长按查看") };
  inspectOk =
    handAfter === handBefore &&
    modalClosed &&
    modalText.includes("长按查看") &&
    pageErrors.length === 0;
  await context.close();
}

// 商店独立中立牌货架 E2E：用可控存档直接进入商店，验证中立货架 2 张可购买牌、
// 点击第 0 张后的金币/牌组/售出状态，并检查 localStorage 中的真实存档。
let shopNeutralOk = false;
let shopNeutralDetails = null;
{
  const allowedNeutralIds = ["holy-water", "torch", "throwing-dagger", "iron-shard"];
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addInitScript(
    ({ meta, save }) => {
      try {
        window.localStorage.setItem("ashen-oath-meta-v1", JSON.stringify(meta));
        window.localStorage.setItem("ashen-oath-save-v11", JSON.stringify(save));
      } catch {
        // 忽略
      }
    },
    { meta: E2E_META, save: shopSave },
  );
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err)));

  const readSave = () =>
    page.evaluate(() => {
      const raw = window.localStorage.getItem("ashen-oath-save-v11");
      return raw ? JSON.parse(raw) : null;
    });
  const parseGold = (text) => {
    const match = /(\d[\d,]*)/.exec(text);
    return match ? Number(match[1].replace(/,/g, "")) : null;
  };
  const parseDeckCount = (text) => {
    const match = /牌组\s*(\d+)\s*张/.exec(text.replace(/\s+/g, " "));
    return match ? Number(match[1]) : null;
  };
  const walletText = async () =>
    (await page.locator('[data-testid="shop-screen"] .shop-wallet').innerText()).replace(/\s+/g, " ");

  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="title-screen"]');
  await page.click('[data-testid="continue-run"]');
  await page.waitForSelector('[data-testid="shop-screen"]');
  await page.waitForSelector('[data-testid="shop-neutral-section"]');

  const beforeSave = await readSave();
  const beforeRun = beforeSave?.run;
  if (!beforeRun?.shop) throw new Error("shop fixture did not load into localStorage after continue-run");
  const beforeOffers = beforeRun.shop.neutralCards ?? [];
  const classOffersBefore = beforeRun.shop.cards ?? [];

  const uiGoldBeforeText = (await page.locator('[data-testid="shop-gold"]').innerText()).trim();
  const uiGoldBefore = parseGold(uiGoldBeforeText);
  const uiDeckCountBefore = parseDeckCount(await walletText());
  const neutralSectionCount = await page.locator('[data-testid="shop-neutral-section"]').count();
  const uiNeutralCards = page.locator('[data-testid^="shop-neutral-card-"]');
  const uiNeutralCount = await uiNeutralCards.count();
  const uiNeutralTestIds = await uiNeutralCards.evaluateAll((els) =>
    els.map((el) => el.getAttribute("data-testid")),
  );
  const uiNeutralDefIds = await uiNeutralCards.evaluateAll((els) => els.map((el) => el.getAttribute("data-card-id")));
  const neutral0Count = await page.locator('[data-testid="shop-neutral-card-0"]').count();
  const neutral1Count = await page.locator('[data-testid="shop-neutral-card-1"]').count();

  const offer0 = beforeOffers[0];
  const expectedGold = beforeRun.gold - offer0.price;
  await page.click('[data-testid="shop-neutral-card-0"]');
  await page.waitForFunction(
    ({ key, expectedDeckLength }) => {
      try {
        const raw = window.localStorage.getItem(key);
        if (!raw) return false;
        const parsed = JSON.parse(raw);
        return parsed?.run?.deck?.length === expectedDeckLength;
      } catch {
        return false;
      }
    },
    { key: "ashen-oath-save-v11", expectedDeckLength: beforeRun.deck.length + 1 },
  );
  await page.waitForFunction(
    ({ gold, deckCount }) => {
      const wallet = document.querySelector('[data-testid="shop-screen"] .shop-wallet');
      const goldEl = document.querySelector('[data-testid="shop-gold"]');
      if (!wallet || !goldEl) return false;
      const goldMatch = /(\d[\d,]*)/.exec((goldEl.textContent ?? "").replace(/,/g, ""));
      const deckMatch = /牌组\s*(\d+)\s*张/.exec((wallet.textContent ?? "").replace(/\s+/g, " "));
      return (
        !!goldMatch &&
        Number(goldMatch[1]) === gold &&
        !!deckMatch &&
        Number(deckMatch[1]) === deckCount
      );
    },
    { gold: expectedGold, deckCount: beforeRun.deck.length + 1 },
  );

  const afterSave = await readSave();
  const afterRun = afterSave?.run;
  if (!afterRun?.shop) throw new Error("shop save is missing in localStorage after purchase");
  const afterOffers = afterRun.shop.neutralCards ?? [];
  const lastDeckCard = afterRun.deck[afterRun.deck.length - 1] ?? null;
  const uiGoldAfterText = (await page.locator('[data-testid="shop-gold"]').innerText()).trim();
  const uiGoldAfter = parseGold(uiGoldAfterText);
  const uiDeckCountAfter = parseDeckCount(await walletText());
  const uiNeutralSoldTags = await page.locator('[data-testid="shop-neutral-section"] .shop-card-wrap.is-sold .sold-tag').count();
  await page.screenshot({ path: "artifacts/screenshots/desktop-shop-neutral.png" });

  const enteredShop = (await page.locator('[data-testid="shop-screen"]').count()) === 1;
  const sectionVisible = neutralSectionCount === 1;
  const neutralCountOk = beforeOffers.length === 2 && uiNeutralCount === 2;
  const neutralTestIdsOk =
    neutral0Count === 1 &&
    neutral1Count === 1 &&
    JSON.stringify(uiNeutralTestIds) ===
      JSON.stringify(["shop-neutral-card-0", "shop-neutral-card-1"]);
  const neutralIdsOk =
    beforeOffers.every((offer) => allowedNeutralIds.includes(offer.defId)) &&
    uiNeutralDefIds.every((id) => allowedNeutralIds.includes(id)) &&
    JSON.stringify(uiNeutralDefIds) === JSON.stringify(beforeOffers.map((offer) => offer.defId));
  const neutralUnsoldBefore = beforeOffers.every((offer) => offer.sold === false);
  const classUnsoldBefore =
    classOffersBefore.length > 0 && classOffersBefore.every((offer) => offer.sold === false);
  const goldBeforeOk = uiGoldBefore === beforeRun.gold;
  const pricePositive = offer0.price > 0;
  const goldAfterOk =
    afterRun.gold === expectedGold && uiGoldAfter === expectedGold && expectedGold < beforeRun.gold;
  const deckTailOk =
    lastDeckCard?.defId === offer0.defId && lastDeckCard?.upgraded === offer0.upgraded;
  const deckLengthOk =
    afterRun.deck.length === beforeRun.deck.length + 1 &&
    uiDeckCountBefore === beforeRun.deck.length &&
    uiDeckCountAfter === uiDeckCountBefore + 1;
  const neutralSoldOk =
    afterOffers[0]?.sold === true &&
    afterOffers[0]?.defId === offer0.defId &&
    afterOffers[1]?.sold === beforeOffers[1]?.sold;
  const classUnsoldAfterOk =
    afterRun.shop.cards.length === classOffersBefore.length &&
    afterRun.shop.cards.every((offer, index) => !offer.sold && offer.defId === classOffersBefore[index].defId);
  const uiSoldOk = uiNeutralSoldTags === 1;
  const pageErrorsOk = pageErrors.length === 0;

  const checks = {
    enteredShop,
    sectionVisible,
    neutralCountOk,
    neutralTestIdsOk,
    neutralIdsOk,
    neutralUnsoldBefore,
    classUnsoldBefore,
    goldBeforeOk,
    pricePositive,
    goldAfterOk,
    deckTailOk,
    deckLengthOk,
    neutralSoldOk,
    classUnsoldAfterOk,
    uiSoldOk,
    pageErrorsOk,
  };
  shopNeutralDetails = {
    neutralSectionCount,
    uiNeutralCount,
    uiNeutralTestIds,
    uiNeutralDefIds,
    neutralOffersBefore: beforeOffers.map(({ defId, price, sold, upgraded }) => ({
      defId,
      price,
      sold,
      upgraded,
    })),
    classOffersBefore: classOffersBefore.map(({ defId, price, sold, upgraded }) => ({
      defId,
      price,
      sold,
      upgraded,
    })),
    goldBefore: beforeRun.gold,
    uiGoldBeforeText,
    uiGoldBefore,
    deckLengthBefore: beforeRun.deck.length,
    uiDeckCountBefore,
    clickedIndex: 0,
    purchased: { defId: offer0.defId, price: offer0.price, upgraded: offer0.upgraded },
    expectedGold,
    goldAfter: afterRun.gold,
    uiGoldAfterText,
    uiGoldAfter,
    deckLengthAfter: afterRun.deck.length,
    uiDeckCountAfter,
    lastDeckCard,
    neutralOffersAfter: afterOffers.map(({ defId, price, sold, upgraded }) => ({
      defId,
      price,
      sold,
      upgraded,
    })),
    classOffersAllUnsoldAfter: afterRun.shop.cards.every((offer) => !offer.sold),
    uiNeutralSoldTags,
    checks,
    pageErrors,
  };
  shopNeutralOk = Object.values(checks).every(Boolean);
  await context.close();
}

// 宝箱夹层中立牌 E2E：普通宝箱展示 1 张可选中立牌；点击“收下”免费加入牌组、不消耗 RNG，
// 继续后进入地图并清空夹层状态。使用可控存档直接进入宝箱，避免依赖自动通关路线。
let treasureNeutralOk = false;
let treasureNeutralDetails = null;
{
  const allowedNeutralIds = ["holy-water", "torch", "throwing-dagger", "iron-shard"];
  const neutralNames = {
    "holy-water": "圣水",
    torch: "火把",
    "throwing-dagger": "投掷匕首",
    "iron-shard": "铁片",
  };
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addInitScript(
    ({ meta, save }) => {
      try {
        window.localStorage.setItem("ashen-oath-meta-v1", JSON.stringify(meta));
        window.localStorage.setItem("ashen-oath-save-v11", JSON.stringify(save));
      } catch {
        // 忽略
      }
    },
    { meta: E2E_META, save: treasureSave },
  );
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  const readSave = () =>
    page.evaluate(() => {
      const raw = window.localStorage.getItem("ashen-oath-save-v11");
      return raw ? JSON.parse(raw) : null;
    });

  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="title-screen"]');
  await page.click('[data-testid="continue-run"]');
  await page.waitForSelector('[data-testid="treasure-screen"]');
  await page.waitForSelector('[data-testid="treasure-neutral"]');

  const beforeSave = await readSave();
  const beforeRun = beforeSave?.run;
  if (!beforeRun) throw new Error("treasure fixture did not load into localStorage after continue-run");
  const previewId = beforeRun.treasureNeutralCardId;
  const beforeDeckCount = beforeRun.deck.length;
  const beforeGold = beforeRun.gold;
  const beforeRng = beforeRun.rng;
  const beforeUid = beforeRun.nextUid;
  const beforeRelics = beforeRun.relics.length;

  const sectionCount = await page.locator('[data-testid="treasure-neutral"]').count();
  const sectionText = (await page.locator('[data-testid="treasure-neutral"]').innerText()).replace(/\s+/g, " ");
  const takeButton = page.locator('[data-testid="treasure-take-neutral"]');
  const takeLabelBefore = (await takeButton.innerText()).trim();
  const takeEnabledBefore = await takeButton.isEnabled();
  const continueLabelBefore = (await page.locator('[data-testid="treasure-continue"]').innerText()).trim();

  await takeButton.click();
  await page.waitForFunction(
    ({ key, expectedDeckLength }) => {
      try {
        const raw = window.localStorage.getItem(key);
        if (!raw) return false;
        const parsed = JSON.parse(raw);
        return parsed?.run?.deck?.length === expectedDeckLength;
      } catch {
        return false;
      }
    },
    { key: "ashen-oath-save-v11", expectedDeckLength: beforeDeckCount + 1 },
  );
  const afterSave = await readSave();
  const afterRun = afterSave?.run;
  if (!afterRun) throw new Error("treasure save is missing in localStorage after taking the neutral card");
  const lastDeckCard = afterRun.deck[afterRun.deck.length - 1] ?? null;
  const takeLabelAfter = (await takeButton.innerText()).trim();
  const takeDisabledAfter = await takeButton.isDisabled();
  const continueLabelAfterTake = (await page.locator('[data-testid="treasure-continue"]').innerText()).trim();
  await page.screenshot({ path: "artifacts/screenshots/desktop-treasure-neutral.png" });

  await page.click('[data-testid="treasure-continue"]');
  await page.waitForSelector('[data-testid="map-screen"]');
  const mapSave = await readSave();
  const mapRun = mapSave?.run;

  const checks = {
    enteredTreasure: beforeRun.phase === "treasure" && !beforeRun.treasureCursed,
    sectionVisible: sectionCount === 1,
    previewIdAllowed: allowedNeutralIds.includes(previewId),
    previewRendered: sectionText.includes(neutralNames[previewId] ?? "__missing__"),
    takeEnabledBefore,
    previewNotYetOwned: beforeRun.treasureNeutralTaken === false && beforeDeckCount === 10,
    continueExplainsSkip: continueLabelBefore.includes("放弃夹层牌"),
    goldCostZero: afterRun.gold === beforeGold,
    rngUnchanged: afterRun.rng === beforeRng,
    deckTailOk: lastDeckCard?.defId === previewId && lastDeckCard?.upgraded === false,
    deckIncrement: afterRun.deck.length === beforeDeckCount + 1 && afterRun.nextUid === beforeUid + 1,
    copyLimitOk:
      afterRun.deck.filter((card) => card.defId === previewId).length <= 3 &&
      afterRun.deck.filter((card) => card.defId === previewId).length ===
        beforeRun.deck.filter((card) => card.defId === previewId).length + 1,
    takenFlag: afterRun.treasureNeutralTaken === true,
    otherLootUntouched: afterRun.relics.length === beforeRelics,
    takeDisabledAfter,
    takeLabelAfter: takeLabelAfter === "已收入牌组",
    continueAfterTake: continueLabelAfterTake === "收下并继续",
    mapTransition: mapRun?.phase === "map" && mapRun?.deck?.length === beforeDeckCount + 1,
    fieldsCleared: mapRun?.treasureNeutralCardId === null && mapRun?.treasureNeutralTaken === false,
    pageErrorsOk: pageErrors.length === 0,
  };
  treasureNeutralDetails = {
    previewId,
    previewName: neutralNames[previewId] ?? null,
    sectionText,
    takeLabelBefore,
    takeLabelAfter,
    continueLabelBefore,
    continueLabelAfterTake,
    before: { phase: beforeRun.phase, deck: beforeDeckCount, gold: beforeGold, rng: beforeRng, nextUid: beforeUid },
    after: {
      phase: afterRun.phase,
      deck: afterRun.deck.length,
      gold: afterRun.gold,
      rng: afterRun.rng,
      nextUid: afterRun.nextUid,
      lastDeckCard,
      treasureNeutralTaken: afterRun.treasureNeutralTaken,
    },
    afterContinue: {
      phase: mapRun?.phase,
      deck: mapRun?.deck?.length,
      treasureNeutralCardId: mapRun?.treasureNeutralCardId,
      treasureNeutralTaken: mapRun?.treasureNeutralTaken,
    },
    checks,
    pageErrors,
  };
  treasureNeutralOk = Object.values(checks).every(Boolean);
  await context.close();
}

// 英文语言 + 动态配乐 E2E：设置内切换 English 后即时生效并持久化；进入地图/Boss 前
// 的普通战斗均无中文可见文本；BGM 场景随 title → map → battle 切换并已解锁播放。
let i18nOk = false;
let i18nDetails = null;
{
  const hasHan = (text) => /[\u3400-\u9fff]/.test(text);
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addInitScript((meta) => {
    try {
      window.localStorage.setItem("ashen-oath-meta-v1", JSON.stringify(meta));
    } catch {
      // 忽略
    }
  }, E2E_META);
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  const readSettings = () =>
    page.evaluate(() => {
      const raw = window.localStorage.getItem("ashen-oath-settings-v1");
      return raw ? JSON.parse(raw) : null;
    });
  const music = () =>
    page.evaluate(() => {
      const el = document.querySelector('[data-testid="audio-toggle"]');
      return {
        scene: el?.getAttribute("data-music-scene") ?? null,
        state: el?.getAttribute("data-music-state") ?? null,
        label: el?.textContent?.trim() ?? null,
      };
    });
  const waitMusic = (scene) =>
    page.waitForFunction(
      (expected) => {
        const el = document.querySelector('[data-testid="audio-toggle"]');
        return (
          el?.getAttribute("data-music-scene") === expected &&
          el?.getAttribute("data-music-state") === "playing"
        );
      },
      scene,
      { timeout: 8000 },
    );

  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="title-screen"]');
  await page.click('[data-testid="open-settings"]');
  await page.waitForSelector('[data-testid="settings-modal"]');
  const settingsOpened = (await page.locator('[data-testid="settings-language"]').count()) === 1;

  await page.selectOption('[data-testid="settings-language"]', "en");
  await page.waitForFunction(
    () => document.querySelector('[data-testid="settings-modal"] h1')?.textContent?.trim() === "Settings",
  );
  await page.click('[data-testid="settings-modal-close"]');
  await page.waitForFunction(() => document.querySelector(".title-name")?.textContent?.trim() === "Ashen Oath");
  const liveTitle = (await page.locator(".title-name").innerText()).trim();
  const liveLang = await page.evaluate(() => document.documentElement.lang);
  const liveDocTitle = await page.title();
  const titleTextBeforeReload = await page.locator('[data-testid="title-screen"]').innerText();
  const titleMusicBeforeReload = await music();
  await page.waitForTimeout(350);
  await page.screenshot({ path: "artifacts/screenshots/i18n-e2e-title-en.png" });

  // 字体/语言设置刷新后仍为英文（initScript 只重设 meta，不会清 settings）
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="title-screen"]');
  await page.waitForFunction(() => document.querySelector(".title-name")?.textContent?.trim() === "Ashen Oath");
  const persistedTitle = (await page.locator(".title-name").innerText()).trim();
  const persistedLang = await page.evaluate(() => document.documentElement.lang);
  const storedSettings = await readSettings();
  const titleTextAfterReload = await page.locator('[data-testid="title-screen"]').innerText();

  // 开始试炼（点击也是首个用户手势）：BGM 解锁并切到地图
  await page.click('[data-testid="start-run"]');
  await page.waitForSelector('[data-testid="map-screen"]');
  await waitMusic("map");
  const mapText = await page.locator('[data-testid="map-screen"]').innerText();
  const mapMusic = await music();

  await enterFirstMapNode(page);
  await page.waitForSelector('[data-testid="battle-screen"]');
  await waitMusic("battle");
  await page.waitForTimeout(650);
  const battleText = await page.locator('[data-testid="battle-screen"]').innerText();
  const battleMusic = await music();
  await page.screenshot({ path: "artifacts/screenshots/i18n-e2e-battle-en.png" });

  const checks = {
    settingsOpened,
    liveSwitch: liveTitle === "Ashen Oath",
    liveHtmlLang: liveLang === "en",
    liveDocumentTitle: liveDocTitle === "Ashen Oath",
    titleNoHan: !hasHan(titleTextBeforeReload),
    persisted: persistedTitle === "Ashen Oath" && persistedLang === "en",
    storedLanguage: storedSettings?.language === "en",
    titleStillNoHanAfterReload: !hasHan(titleTextAfterReload),
    mapNoHan: !hasHan(mapText),
    battleNoHan: !hasHan(battleText),
    musicSceneTitle: titleMusicBeforeReload.scene === "title",
    musicSceneMap: mapMusic.scene === "map" && mapMusic.state === "playing",
    musicSceneBattle: battleMusic.scene === "battle" && battleMusic.state === "playing",
    englishAudioToggle: (mapMusic.label ?? "").includes("Sound: On"),
    pageErrorsOk: pageErrors.length === 0,
  };
  i18nDetails = {
    liveTitle,
    liveLang,
    liveDocTitle,
    storedLanguage: storedSettings?.language ?? null,
    titleMusicBeforeReload,
    mapMusic,
    battleMusic,
    sampleTexts: {
      title: titleTextBeforeReload.slice(0, 180),
      map: mapText.slice(0, 180),
      battle: battleText.slice(0, 220),
    },
    checks,
    pageErrors,
  };
  i18nOk = Object.values(checks).every(Boolean);
  await context.close();
}

// S21 地图体验（7 列分支结构）：x/y 自动定位 / 下一步操作条 / 路线预览（悬停+钉住）/ 已走路径 / 重定位
let mapUxOk = false;
let mapUxDetails = null;
{
  const probeMap = (page) =>
    page.evaluate(() => {
      const scroll = document.querySelector('[data-testid="map-scroll"]');
      const sr = scroll.getBoundingClientRect();
      const nodeEls = Array.from(document.querySelectorAll('[data-testid^="map-node-"]'));
      const rectOf = (el) => el.getBoundingClientRect();
      const boxes = [];
      const rowCounts = {};
      const cols = [];
      let overlaps = 0;
      for (let i = 0; i < nodeEls.length; i++) {
        const el = nodeEls[i];
        const r = rectOf(el);
        const row = Number(el.getAttribute("data-row"));
        const col = Number(el.getAttribute("data-col"));
        rowCounts[row] = (rowCounts[row] ?? 0) + 1;
        cols.push(col);
        if (el.getAttribute("data-selectable") === "true") {
          const med = el.querySelector(".map-node-medallion")?.getBoundingClientRect();
          boxes.push({
            id: el.getAttribute("data-testid"),
            nodeId: (el.getAttribute("data-testid") ?? "").replace("map-node-", ""),
            row,
            col,
            inside: r.top >= sr.top - 1 && r.bottom <= sr.bottom + 1 && r.left >= sr.left - 1 && r.right <= sr.right + 1,
            w: Math.round(r.width),
            h: Math.round(r.height),
            medallion: med ? Math.round(med.width) : 0,
            label: el.querySelector(".map-node-label")?.textContent?.trim() ?? "",
          });
        }
        for (let j = i + 1; j < nodeEls.length; j++) {
          const a = r;
          const b = rectOf(nodeEls[j]);
          if (a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1) overlaps++;
        }
      }
      const nextBarEl = document.querySelector('[data-testid="map-next-bar"]');
      const barRect = nextBarEl.getBoundingClientRect();
      const nextOpts = Array.from(document.querySelectorAll('[data-testid^="map-next-option-"]')).map((el) => {
        const r = rectOf(el);
        return {
          testid: el.getAttribute("data-testid"),
          w: Math.round(r.width),
          h: Math.round(r.height),
          withinBar:
            r.left >= barRect.left - 1 &&
            r.right <= barRect.right + 1 &&
            r.top >= barRect.top - 1 &&
            r.bottom <= barRect.bottom + 1,
        };
      });
      const inspectorEl = document.querySelector('[data-testid="map-inspector"]');
      const stageRect = document.querySelector(".map-stage")?.getBoundingClientRect();
      const inspectorRect = inspectorEl?.getBoundingClientRect();
      const hintRect = document.querySelector(".map-hint")?.getBoundingClientRect();
      // 可走节点簇的中心（滚动内容坐标）：验证自动定位把 frontier 簇的 x 中心滚到视口中央。
      let cluster = null;
      if (boxes.length > 0) {
        let sx = 0;
        let sy = 0;
        for (const b of boxes) {
          const el = document.querySelector(`[data-testid="${b.id}"]`);
          const r = rectOf(el);
          sx += r.left - sr.left + scroll.scrollLeft + r.width / 2;
          sy += r.top - sr.top + scroll.scrollTop + r.height / 2;
        }
        cluster = { x: sx / boxes.length, y: sy / boxes.length };
      }
      const nextBarRect = nextBarEl.getBoundingClientRect();
      return {
        scroll: {
          left: Math.round(scroll.scrollLeft),
          top: Math.round(scroll.scrollTop),
          scrollW: scroll.scrollWidth,
          clientW: scroll.clientWidth,
          scrollH: scroll.scrollHeight,
          clientH: scroll.clientHeight,
          maxLeft: scroll.scrollWidth - scroll.clientWidth,
          maxTop: scroll.scrollHeight - scroll.clientHeight,
          frontierRow: scroll.getAttribute("data-frontier-row"),
          current: scroll.getAttribute("data-current-node") ?? "",
        },
        scrollRect: {
          top: Math.round(sr.top),
          bottom: Math.round(sr.bottom),
          left: Math.round(sr.left),
          right: Math.round(sr.right),
        },
        boxes,
        cluster,
        nodeCount: nodeEls.length,
        rowCounts,
        colRange: cols.length ? { min: Math.min(...cols), max: Math.max(...cols) } : null,
        invalidCols: cols.filter((c) => !Number.isInteger(c) || c < 0 || c > 6).length,
        overlaps,
        allLabels: nodeEls.every((el) => (el.querySelector(".map-node-label")?.textContent ?? "").trim().length > 0),
        lockedPreviewable: nodeEls
          .filter((el) => el.getAttribute("data-selectable") === "false")
          .every((el) => el.disabled === false && el.getAttribute("aria-disabled") === "true"),
        nextOpts,
        inspector: inspectorEl
          ? {
              previewNode: inspectorEl.getAttribute("data-preview-node"),
              selectable: inspectorEl.getAttribute("data-preview-selectable"),
              pinned: inspectorEl.getAttribute("data-preview-pinned"),
              hasEnter: Boolean(inspectorEl.querySelector('[data-testid="map-inspector-enter"]')),
              nextText: inspectorEl.querySelector('[data-testid="map-inspector-next"]')?.textContent ?? "",
              beyondText: inspectorEl.querySelector('[data-testid="map-inspector-beyond"]')?.textContent ?? "",
            }
          : null,
        inspectorBelowStage: Boolean(stageRect && inspectorRect && inspectorRect.top >= stageRect.bottom - 1),
        inspectorOverlapsStage: Boolean(
          stageRect &&
            inspectorRect &&
            inspectorRect.top < stageRect.bottom - 1 &&
            inspectorRect.left < stageRect.right - 1 &&
            inspectorRect.right > stageRect.left + 1,
        ),
        previewNodes: document.querySelectorAll(".map-node.is-preview").length,
        previewEdges: document.querySelectorAll(".map-edge.is-preview").length,
        previewNextNodes: document.querySelectorAll(".map-node.is-preview-next").length,
        previewBeyondNodes: document.querySelectorAll(".map-node.is-preview-beyond").length,
        currentNodes: Array.from(document.querySelectorAll(".map-node.is-current")).map((el) =>
          el.getAttribute("data-testid"),
        ),
        visitedNodes: Array.from(document.querySelectorAll(".map-node.is-visited")).map((el) =>
          el.getAttribute("data-testid"),
        ),
        traversedEdges: document.querySelectorAll(".map-edge.is-traversed").length,
        litEdges: document.querySelectorAll(".map-edge.is-lit").length,
        page: {
          bodyW: document.body.scrollWidth,
          innerW: window.innerWidth,
          bodyH: document.body.scrollHeight,
          innerH: window.innerHeight,
          hintBottom: hintRect ? Math.round(hintRect.bottom) : null,
        },
        nextBarVisible: nextBarRect.top >= 0 && nextBarRect.bottom <= window.innerHeight,
      };
    });
  const readRunSave = (page) =>
    page.evaluate(() => {
      try {
        const raw = window.localStorage.getItem("ashen-oath-save-v11");
        return raw ? JSON.parse(raw).run : null;
      } catch {
        return null;
      }
    });
  const waitSavedRun = (page, expected, timeout = 4000) =>
    page.waitForFunction(
      (want) => {
        try {
          const raw = window.localStorage.getItem("ashen-oath-save-v11");
          const run = raw ? JSON.parse(raw).run : null;
          if (!run) return false;
          if (want.phase && run.phase !== want.phase) return false;
          if (want.currentNodeId && run.currentNodeId !== want.currentNodeId) return false;
          if (
            typeof want.pathLength === "number" &&
            (!Array.isArray(run.pathNodeIds) || run.pathNodeIds.length !== want.pathLength)
          ) {
            return false;
          }
          return true;
        } catch {
          return false;
        }
      },
      expected,
      { timeout },
    );
  const addMeta = async (context) => {
    await context.addInitScript((meta) => {
      try {
        window.localStorage.setItem("ashen-oath-meta-v1", JSON.stringify(meta));
      } catch {
        // 忽略
      }
    }, E2E_META);
  };
  const rowsLookValid = (rowCounts) => {
    const entries = Object.entries(rowCounts);
    if (entries.length !== 15) return false;
    return entries.every(([row, count]) => {
      const r = Number(row);
      if (r === 15) return count === 1;
      if (r === 14) return count >= 1 && count <= 3;
      return count >= 3 && count <= 4;
    });
  };
  // 从 DOM 动态挑一个 locked（未来/过去）节点：优先当前地图视口内、第 2 层的节点，不硬编码 id。
  const findFuture = (page) =>
    page.evaluate(() => {
      const scroll = document.querySelector(".map-scroll");
      const sr = scroll.getBoundingClientRect();
      const locked = Array.from(document.querySelectorAll(".map-node.is-locked"));
      const ranked = locked
        .map((el) => {
          const r = el.getBoundingClientRect();
          return {
            el,
            inside:
              r.top >= sr.top - 1 && r.bottom <= sr.bottom + 1 && r.left >= sr.left - 1 && r.right <= sr.right + 1,
            row: Number(el.getAttribute("data-row")),
          };
        })
        .sort(
          (a, b) =>
            Number(b.inside) - Number(a.inside) ||
            Number(b.row === 2) - Number(a.row === 2) ||
            a.row - b.row,
        );
      const pick = ranked[0];
      return pick
        ? {
            testid: pick.el.getAttribute("data-testid"),
            nodeId: (pick.el.getAttribute("data-testid") ?? "").replace("map-node-", ""),
            row: pick.row,
            col: Number(pick.el.getAttribute("data-col")),
            inside: pick.inside,
          }
        : null;
    });

  // ---------------- 桌面 1280×800 ----------------
  const desktopContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await addMeta(desktopContext);
  const desktopPage = await desktopContext.newPage();
  const desktopErrors = [];
  desktopPage.on("console", (msg) => {
    if (msg.type() === "error") desktopErrors.push(msg.text());
  });
  desktopPage.on("pageerror", (err) => desktopErrors.push(String(err)));
  await desktopPage.goto(url, { waitUntil: "networkidle" });
  await desktopPage.waitForSelector('[data-testid="title-screen"]');
  await desktopPage.click('[data-testid="start-run"]');
  await desktopPage.waitForSelector('[data-testid="map-screen"]');
  await desktopPage.waitForTimeout(350);
  await desktopPage.mouse.move(2, 2);
  await desktopPage.waitForTimeout(150);
  const startState = await probeMap(desktopPage);
  const firstSelectable = startState.boxes[0];
  const expectedNextTestIds = startState.boxes.map((b) => `map-next-option-${b.nodeId}`);
  const startChecks = {
    sevenColumnRows:
      rowsLookValid(startState.rowCounts) &&
      startState.invalidCols === 0 &&
      (startState.colRange?.min ?? -1) >= 0 &&
      (startState.colRange?.max ?? 9) <= 6,
    noNodeOverlap: startState.overlaps === 0 && startState.nodeCount >= 45,
    autoLocated:
      startState.scroll.frontierRow === "1" &&
      startState.boxes.length >= 3 &&
      startState.boxes.length <= 4 &&
      startState.boxes.every((b) => b.inside) &&
      startState.scroll.top > 0,
    nodeLabels: startState.allLabels && startState.boxes.every((b) => b.label.length > 0),
    touchSize: startState.boxes.every((b) => b.w >= 44 && b.h >= 44 && b.medallion >= 44),
    lockedPreviewable: startState.lockedPreviewable,
    nextBar:
      startState.nextOpts.length === startState.boxes.length &&
      startState.nextOpts.every((o, i) => o.testid === expectedNextTestIds[i] && o.h >= 44 && o.withinBar),
    defaultInspector:
      startState.inspector?.previewNode === firstSelectable?.nodeId &&
      startState.inspector?.selectable === "true" &&
      startState.inspector?.hasEnter === true &&
      (startState.inspector?.nextText.length ?? 0) > 0 &&
      (startState.inspector?.beyondText.length ?? 0) > 0,
    previewHighlight: startState.previewNodes === 1 && startState.previewEdges > 0,
    noPageScroll:
      startState.page.bodyH <= startState.page.innerH + 2 &&
      (startState.page.hintBottom ?? 0) <= startState.page.innerH + 1,
    nextBarVisible: startState.nextBarVisible,
  };

  const future = await findFuture(desktopPage);
  let hoverState = null;
  let pinState = null;
  let pinRun = null;
  if (future) {
    await desktopPage.hover(`[data-testid="${future.testid}"]`);
    await desktopPage.waitForTimeout(180);
    hoverState = await probeMap(desktopPage);
    await desktopPage.click(`[data-testid="${future.testid}"]`, { force: true });
    await desktopPage.waitForTimeout(160);
    pinState = await probeMap(desktopPage);
    pinRun = await readRunSave(desktopPage);
  }
  const hoverChecks = {
    futureFound: Boolean(future),
    futureInsideViewport: future?.inside === true,
    inspectorShowsFuture:
      hoverState?.inspector?.previewNode === future?.nodeId &&
      hoverState?.inspector?.selectable === "false" &&
      hoverState?.inspector?.hasEnter === false,
    previewHighlight: (hoverState?.previewEdges ?? 0) > 0 && hoverState?.previewNodes === 1,
  };
  const pinChecks = {
    pinShowsFuture:
      pinState?.inspector?.previewNode === future?.nodeId &&
      pinState?.inspector?.pinned === "true" &&
      pinState?.inspector?.hasEnter === false,
    phaseUnchanged:
      pinRun?.phase === "map" &&
      pinRun?.currentNodeId === null &&
      Array.isArray(pinRun?.pathNodeIds) &&
      pinRun.pathNodeIds.length === 0,
    noBattle: (await desktopPage.locator('[data-testid="battle-screen"]').count()) === 0,
  };

  // 手动滚到顶部后点击“回到下一步”，应平滑回到 frontier（桌面 7 列全部可见）
  await desktopPage.evaluate(() => {
    const el = document.querySelector('[data-testid="map-scroll"]');
    el.scrollTop = 0;
    el.scrollLeft = 0;
  });
  await desktopPage.waitForTimeout(120);
  const scrolledAway = await probeMap(desktopPage);
  await desktopPage.click('[data-testid="map-recenter"]');
  await desktopPage.waitForFunction(
    () => {
      const scroll = document.querySelector(".map-scroll");
      const sr = scroll.getBoundingClientRect();
      const els = Array.from(document.querySelectorAll('[data-testid^="map-node-"][data-selectable="true"]'));
      return (
        els.length > 0 &&
        els.every((el) => {
          const r = el.getBoundingClientRect();
          return r.top >= sr.top - 1 && r.bottom <= sr.bottom + 1 && r.left >= sr.left - 1 && r.right <= sr.right + 1;
        })
      );
    },
    null,
    { timeout: 5000 },
  );
  await desktopPage.waitForTimeout(120);
  const recentered = await probeMap(desktopPage);
  const recenterChecks = {
    wasScrolledAway: scrolledAway.scroll.top === 0 && scrolledAway.boxes.every((b) => !b.inside),
    backToFrontier: recentered.boxes.length > 0 && recentered.boxes.every((b) => b.inside) && recentered.scroll.top > 0,
  };

  // 下一步操作条：一次点击进入战斗，并存下 pathNodeIds。
  // 优先选“下一层还有普通战斗”的可走战斗节点（从存档 run.map 动态读取 next，不硬编码 id），
  // 这样紧接着的第二步也一定是战斗，路径追加可在战斗内验证。
  const optionTestId = await desktopPage.evaluate(() => {
    let run = null;
    try {
      const raw = window.localStorage.getItem("ashen-oath-save-v11");
      run = raw ? JSON.parse(raw).run : null;
    } catch {
      run = null;
    }
    const els = Array.from(document.querySelectorAll('[data-testid^="map-next-option-"]'));
    if (run && run.map) {
      for (const el of els) {
        const id = el.getAttribute("data-testid")?.replace("map-next-option-", "");
        const node = id ? run.map.nodes[id] : null;
        if (node && node.next.some((nextId) => run.map.nodes[nextId]?.type === "battle")) {
          return el.getAttribute("data-testid");
        }
      }
    }
    return els[0]?.getAttribute("data-testid") ?? null;
  });
  const enteredId = optionTestId.replace("map-next-option-", "");
  await desktopPage.click(`[data-testid="${optionTestId}"]`);
  await desktopPage.waitForSelector('[data-testid="battle-screen"]');
  await waitSavedRun(desktopPage, { phase: "combat", currentNodeId: enteredId, pathLength: 1 });
  const battleRun = await readRunSave(desktopPage);
  const enterChecks = {
    optionEnteredBattle: (await desktopPage.locator('[data-testid="battle-screen"]').count()) === 1,
    pathRecorded:
      Array.isArray(battleRun?.pathNodeIds) &&
      battleRun.pathNodeIds.length === 1 &&
      battleRun.pathNodeIds[0] === enteredId &&
      battleRun.currentNodeId === enteredId,
    phaseCombat: battleRun?.phase === "combat",
  };

  // 打赢第一场 → 回到地图：当前节点标记、下一步自动重新定位、路径保留
  const battleResult = await autoPlayBattle(desktopPage);
  let afterBattle = null;
  let afterBattleSave = null;
  let afterBattleChecks = {};
  if (battleResult === "reward") {
    const reward = desktopPage.locator('[data-testid="reward-card-0"]');
    if (await reward.count()) await reward.click();
    else await desktopPage.click('[data-testid="skip-reward"]');
    await desktopPage.waitForSelector('[data-testid="map-screen"]');
    await desktopPage.waitForTimeout(450);
    await desktopPage.mouse.move(2, 2);
    await desktopPage.waitForTimeout(120);
    afterBattle = await probeMap(desktopPage);
    afterBattleSave = await readRunSave(desktopPage);
    afterBattleChecks = {
      currentMarked:
        afterBattle.currentNodes.length === 1 && afterBattle.currentNodes[0] === `map-node-${enteredId}`,
      frontierRelocated: afterBattle.boxes.length > 0 && afterBattle.boxes.every((b) => b.inside),
      inspectorEnterReady: afterBattle.inspector?.selectable === "true" && afterBattle.inspector?.hasEnter === true,
      pathKept:
        Array.isArray(afterBattleSave?.pathNodeIds) &&
        afterBattleSave.pathNodeIds.length === 1 &&
        afterBattleSave.pathNodeIds[0] === enteredId,
      litEdgesFromCurrent: afterBattle.litEdges > 0,
      visitedNotCurrent: afterBattle.visitedNodes.length === 0,
    };
    // 再从下一步条进入一个节点（可能是战斗/事件/商店/休息/宝箱）：pathNodeIds 追加第二个节点
    const secondOption = await desktopPage
      .locator('[data-testid^="map-next-option-"]')
      .first()
      .getAttribute("data-testid");
    const secondId = secondOption.replace("map-next-option-", "");
    await desktopPage.click(`[data-testid="${secondOption}"]`);
    await waitSavedRun(desktopPage, { pathLength: 2 });
    const twoStepRun = await readRunSave(desktopPage);
    afterBattleChecks.pathAppended =
      twoStepRun?.pathNodeIds?.length === 2 &&
      twoStepRun.pathNodeIds[0] === enteredId &&
      twoStepRun.pathNodeIds[1] === secondId &&
      twoStepRun.currentNodeId === secondId;
  }
  await desktopContext.close();

  // ---------------- 移动端 390×844 ----------------
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await addMeta(mobileContext);
  const mobilePage = await mobileContext.newPage();
  const mobileErrors = [];
  mobilePage.on("console", (msg) => {
    if (msg.type() === "error") mobileErrors.push(msg.text());
  });
  mobilePage.on("pageerror", (err) => mobileErrors.push(String(err)));
  await mobilePage.goto(url, { waitUntil: "networkidle" });
  await mobilePage.waitForSelector('[data-testid="title-screen"]');
  await mobilePage.click('[data-testid="start-run"]');
  await mobilePage.waitForSelector('[data-testid="map-screen"]');
  await mobilePage.waitForTimeout(350);
  await mobilePage.mouse.move(2, 2);
  await mobilePage.waitForTimeout(150);
  const mobileStart = await probeMap(mobilePage);
  const mobileFuture = await findFuture(mobilePage);
  let mobilePin = null;
  let mobileBattleAfterPin = null;
  if (mobileFuture) {
    await mobilePage.locator(`[data-testid="${mobileFuture.testid}"]`).tap({ force: true });
    await mobilePage.waitForTimeout(240);
    mobilePin = await probeMap(mobilePage);
    mobileBattleAfterPin = await mobilePage.locator('[data-testid="battle-screen"]').count();
  }
  const mobilePinRun = await readRunSave(mobilePage);
  const mobileOption = await mobilePage
    .locator('[data-testid^="map-next-option-"]')
    .first()
    .getAttribute("data-testid");
  const mobileEnteredId = mobileOption.replace("map-next-option-", "");
  await mobilePage.locator(`[data-testid="${mobileOption}"]`).tap();
  await mobilePage.waitForSelector('[data-testid="battle-screen"]');
  await waitSavedRun(mobilePage, { phase: "combat", currentNodeId: mobileEnteredId, pathLength: 1 });
  const mobileChecks = {
    noPageHorizontalOverflow: mobileStart.page.bodyW <= mobileStart.page.innerW,
    // 7 列棋盘比手机舞台宽：在 .map-scroll 内部横向滚动，而不是挤压节点或撑破页面
    internalHorizontalScroll: mobileStart.scroll.scrollW > mobileStart.scroll.clientW + 1,
    mapHeight: mobileStart.scroll.clientH >= 380 && mobileStart.scroll.clientH <= 460,
    autoLocated:
      mobileStart.scroll.frontierRow === "1" &&
      mobileStart.boxes.length >= 3 &&
      mobileStart.boxes.length <= 4 &&
      mobileStart.boxes.some((b) => b.inside) &&
      mobileStart.scroll.top > 0 &&
      mobileStart.cluster !== null &&
      Math.abs(mobileStart.cluster.x - (mobileStart.scroll.left + mobileStart.scroll.clientW / 2)) <= 4,
    touchSize: mobileStart.boxes.every((b) => b.w >= 44 && b.h >= 44 && b.medallion >= 44),
    nextBar:
      mobileStart.nextOpts.length === mobileStart.boxes.length &&
      mobileStart.nextOpts.every((o) => o.h >= 44 && o.w >= 60 && o.withinBar),
    labels: mobileStart.allLabels && mobileStart.boxes.every((b) => b.label.length > 0),
    noNodeOverlap: mobileStart.overlaps === 0,
    sevenColumnRows: rowsLookValid(mobileStart.rowCounts) && mobileStart.invalidCols === 0,
    inspectorNotOverlapping:
      mobileStart.inspectorBelowStage === true && mobileStart.inspectorOverlapsStage === false,
    tapFuturePins:
      Boolean(mobileFuture) &&
      mobilePin?.inspector?.previewNode === mobileFuture?.nodeId &&
      mobilePin?.inspector?.pinned === "true" &&
      mobilePin?.inspector?.hasEnter === false &&
      mobilePinRun?.phase === "map" &&
      mobileBattleAfterPin === 0,
    tapOptionEnters: (await mobilePage.locator('[data-testid="battle-screen"]').count()) === 1,
  };
  await mobileContext.close();

  const checks = {
    ...startChecks,
    ...hoverChecks,
    ...pinChecks,
    ...recenterChecks,
    ...enterChecks,
    ...afterBattleChecks,
    ...Object.fromEntries(Object.entries(mobileChecks).map(([key, value]) => [`mobile.${key}`, value])),
  };
  mapUxDetails = {
    start: {
      scroll: startState.scroll,
      boxes: startState.boxes,
      rowCounts: startState.rowCounts,
      colRange: startState.colRange,
      nodeCount: startState.nodeCount,
      overlaps: startState.overlaps,
      nextOpts: startState.nextOpts,
      inspector: startState.inspector,
      cluster: startState.cluster,
      previewEdges: startState.previewEdges,
      page: startState.page,
    },
    future,
    hover: hoverState?.inspector ?? null,
    pin: pinState?.inspector ?? null,
    recenter: { before: scrolledAway.scroll.top, after: recentered.scroll.top },
    battleResult,
    enteredId,
    afterBattle: afterBattle
      ? {
          currentNodes: afterBattle.currentNodes,
          visitedNodes: afterBattle.visitedNodes,
          traversedEdges: afterBattle.traversedEdges,
          litEdges: afterBattle.litEdges,
          scrollTop: afterBattle.scroll.top,
          frontierRow: afterBattle.scroll.frontierRow,
          boxesInside: afterBattle.boxes.map((b) => b.inside),
        }
      : null,
    savedPath: afterBattleSave?.pathNodeIds ?? null,
    mobile: {
      scroll: mobileStart.scroll,
      boxes: mobileStart.boxes,
      cluster: mobileStart.cluster,
      overlaps: mobileStart.overlaps,
      nextOpts: mobileStart.nextOpts,
      inspector: mobileStart.inspector,
      belowStage: mobileStart.inspectorBelowStage,
      overlapsStage: mobileStart.inspectorOverlapsStage,
      pinned: mobilePin?.inspector ?? null,
      future: mobileFuture,
    },
    checks,
    desktopErrors,
    mobileErrors,
  };
  mapUxOk =
    Object.values(checks).every((value) => value === true) &&
    desktopErrors.length === 0 &&
    mobileErrors.length === 0;
}

// Boss 战短视口回归：带 12 遗物/3 铭文/长记录时，1280×800 首屏必须完整看到手牌。
let bossViewportOk = false;
let bossViewportDetails = null;
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addInitScript(
    ({ meta, save }) => {
      try {
        window.localStorage.setItem("ashen-oath-meta-v1", JSON.stringify(meta));
        window.localStorage.setItem("ashen-oath-save-v11", JSON.stringify(save));
      } catch {
        // 忽略
      }
    },
    { meta: E2E_META, save: bossSave },
  );
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") pageErrors.push(msg.text());
  });
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="title-screen"]');
  await page.click('[data-testid="continue-run"]');
  await page.waitForSelector('[data-testid="battle-screen"]');
  await page.waitForSelector(".enemy.is-boss");
  await page.waitForTimeout(2600);
  const layout = await page.evaluate(() => {
    const rect = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) };
    };
    const cards = [...document.querySelectorAll(".hand .card")].map((el) => {
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom) };
    });
    const side = document.querySelector(".side-panel");
    return {
      viewport: { w: innerWidth, h: innerHeight },
      docH: document.documentElement.scrollHeight,
      boss: rect(".enemy.is-boss"),
      handZone: rect(".hand-zone"),
      cards,
      handCount: cards.length,
      cardsFullyVisible: cards.length > 0 && cards.every((c) => c.top >= 0 && c.bottom <= innerHeight),
      side: rect(".side-panel"),
      sideScrollable: side ? side.scrollHeight > side.clientHeight + 1 : false,
      sideOverflowY: side ? getComputedStyle(side).overflowY : null,
      battleName: document.querySelector(".encounter-info h1")?.textContent?.trim() ?? "",
    };
  });
  const checks = {
    bossVisible: Boolean(layout.boss && layout.boss.h > 200),
    noPageScroll: layout.docH <= layout.viewport.h,
    handVisible: layout.handCount > 0 && layout.cardsFullyVisible,
    sideContained: Boolean(layout.side && layout.side.h <= 346),
    sideScrollableForLongList: layout.sideScrollable && ["auto", "scroll"].includes(layout.sideOverflowY),
    noPageErrors: pageErrors.length === 0,
  };
  bossViewportOk = Object.values(checks).every(Boolean);
  bossViewportDetails = { checks, layout, pageErrors };
  await page.screenshot({ path: "artifacts/screenshots/insc-boss-1280.png" });
  await context.close();
}

// 地图方向键导航回归：Arrow 移动焦点+预览（X/Y 滚动居中），Enter 钉住未来节点/进入可走节点，Esc 取消。
let mapKeyboardOk = false;
let mapKeyboardDetails = null;
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") pageErrors.push(msg.text());
  });
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="title-screen"]');
  await page.click('[data-testid="start-run"]');
  await page.waitForSelector('[data-testid="map-screen"]');
  await page.waitForTimeout(400);
  const readMap = () =>
    page.evaluate(() => {
      const nodeIdOf = (el) =>
        el?.getAttribute("data-testid")?.replace(/^map-node-/, "") ?? null;
      const preview = document.querySelector('[data-testid^="map-node-"][data-preview="true"]');
      const scroller = document.querySelector(".map-scroll");
      const active = document.activeElement;
      let previewInView = false;
      if (preview && scroller) {
        const nr = preview.getBoundingClientRect();
        const sr = scroller.getBoundingClientRect();
        previewInView = nr.bottom > sr.top && nr.top < sr.bottom && nr.right > sr.left && nr.left < sr.right;
      }
      let run = null;
      try {
        run = JSON.parse(localStorage.getItem("ashen-oath-save-v11") ?? "null")?.run ?? null;
      } catch {
        run = null;
      }
      return {
        previewId: nodeIdOf(preview),
        previewRow: preview?.getAttribute("data-row") ?? null,
        activeNodeId: active?.classList?.contains("map-node") ? nodeIdOf(active) : null,
        activeTag: active?.tagName ?? null,
        previewInView,
        phase: run?.phase ?? null,
        path: run?.pathNodeIds ?? [],
        inspectorEnter: Boolean(document.querySelector('[data-testid="map-inspector-enter"]')),
        hintText: document.querySelector(".map-keyboard-hint")?.textContent?.trim() ?? "",
        battle: Boolean(document.querySelector('[data-testid="battle-screen"]')),
      };
    });
  const initial = await readMap();
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(450);
  const right = await readMap();
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(450);
  const back = await readMap();
  await page.keyboard.press("ArrowUp");
  await page.waitForTimeout(500);
  const up = await readMap();
  await page.screenshot({ path: "artifacts/screenshots/insc-map-keyboard.png" });
  await page.keyboard.press("Enter");
  await page.waitForTimeout(180);
  const pinned = await readMap();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(220);
  const escaped = await readMap();
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(450);
  const beforeEnter = await readMap();
  await page.keyboard.press("Enter");
  await page.waitForSelector('[data-testid="battle-screen"]');
  await page.waitForTimeout(180);
  const entered = await readMap();
  const checks = {
    arrowRightMovesPreviewAndFocus:
      Boolean(right.previewId) &&
      right.previewId !== initial.previewId &&
      right.activeNodeId === right.previewId &&
      right.phase === "map" &&
      right.path.length === 0,
    arrowLeftReturnsToFirstReachable: back.previewId === initial.previewId && back.activeNodeId === back.previewId,
    arrowUpMovesToHigherFloorAndStaysVisible:
      Boolean(up.previewId) &&
      Number(up.previewRow) > Number(back.previewRow) &&
      up.activeNodeId === up.previewId &&
      up.previewInView &&
      up.phase === "map" &&
      up.path.length === 0,
    enterOnFuturePinsWithoutAdvancing:
      pinned.previewId === up.previewId &&
      pinned.activeNodeId === up.previewId &&
      pinned.phase === "map" &&
      pinned.path.length === 0 &&
      pinned.inspectorEnter === false,
    escapeClearsPreviewAndFocus:
      escaped.activeNodeId === null &&
      escaped.previewId === initial.previewId &&
      escaped.phase === "map" &&
      escaped.path.length === 0,
    arrowRightReachesSelectableAgain:
      beforeEnter.previewId === right.previewId &&
      beforeEnter.activeNodeId === right.previewId &&
      beforeEnter.inspectorEnter === true,
    enterOnSelectableStartsBattle:
      entered.battle &&
      entered.phase === "combat" &&
      entered.previewId === null &&
      entered.path.includes(right.previewId),
    keyboardHintVisible: initial.hintText.length > 0,
    noPageErrors: pageErrors.length === 0,
  };
  mapKeyboardOk = Object.values(checks).every(Boolean);
  mapKeyboardDetails = {
    checks,
    steps: { initial, right, back, up, pinned, escaped, beforeEnter, entered },
    pageErrors,
  };
  await context.close();
}

await browser.close();
console.log(
  JSON.stringify(
    {
      results,
      freshMetaLockOk,
      ascensionUiOk,
      highAscensionOk,
      highAscensionDetails,
      metaPanelsOk,
      historyUiOk,
      historyUiDetails,
      settingsOk,
      dragPlayOk,
      dailyOk,
      keyboardOk,
      keyboardDetails,
      keyboardChecks,
      floaterOk,
      floaterDetails,
      inspectOk,
      inspectDetails,
      shopNeutralOk,
      shopNeutralDetails,
      treasureNeutralOk,
      treasureNeutralDetails,
      i18nOk,
      i18nDetails,
      mapUxOk,
      mapUxDetails,
      bossViewportOk,
      bossViewportDetails,
      mapKeyboardOk,
      mapKeyboardDetails,
    },
    null,
    2,
  ),
);
if (
  results.some(
    (r) =>
      r.errors.length > 0 ||
      r.state.bodyWidth > r.state.viewportWidth ||
      r.battleResult !== "reward" ||
      !r.backToMap,
  ) ||
  !results[0].defeatOk ||
  !results[0].defeatHistoryOk ||
  !freshMetaLockOk ||
  !ascensionUiOk ||
  !highAscensionOk ||
  !metaPanelsOk ||
  !historyUiOk ||
  !settingsOk ||
  !dailyOk ||
  !keyboardOk ||
  !floaterOk ||
  !inspectOk ||
  !shopNeutralOk ||
  !treasureNeutralOk ||
  !i18nOk ||
  !mapUxOk ||
  !bossViewportOk ||
  !mapKeyboardOk
) {
  process.exit(1);
}
