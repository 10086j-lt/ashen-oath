import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

mkdirSync("artifacts/screenshots", { recursive: true });

const args = process.argv.slice(2);
const dailyMode = args.includes("--daily");
const freshMode = args.includes("--fresh");
if (dailyMode && freshMode) {
  console.error("--daily and --fresh cannot be used together");
  process.exit(1);
}
const inscriptionArg =
  args.find((arg) => arg.startsWith("--inscription="))?.split("=")[1] ?? (dailyMode ? null : "bulwark");
const urlArg = args.find((arg) => !arg.startsWith("--"));
const url = urlArg ?? (freshMode ? "http://127.0.0.1:4173/?seed=19" : "http://127.0.0.1:4173/?seed=3");
// 每日完整局回归使用固定测试日期，保证每天都能复现；可用环境变量覆盖以探索其他日期。
const fixedDate = process.env.MAPRUN_FIXED_DATE ?? (dailyMode ? "2027-01-06" : null);
const fixedNow = fixedDate
  ? new Date(Number(fixedDate.slice(0, 4)), Number(fixedDate.slice(5, 7)) - 1, Number(fixedDate.slice(8, 10)), 12, 0, 0).getTime()
  : null;
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--disable-gpu-sandbox", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
// 自动通关回归使用“骑士已完成多局、第三组牌已解锁，但女巫/游侠尚未解锁”的档案：
// 既保持完整牌池，也在真实对局中验证第一幕 Boss 解锁女巫、通关解锁游侠与解锁提示条。
const BASE_META = {
  version: 1,
  unlockedClasses: { knight: true, witch: false, ranger: false },
  completedRuns: { knight: 4, witch: 0, ranger: 0 },
  thirdCardGroupUnlocked: { knight: true, witch: false, ranger: false },
  totalRuns: 4,
  wins: 0,
  losses: 4,
  endingCounts: { rekindle: 0, extinguish: 0, "new-oath": 0 },
  ascensionUnlocked: { knight: 0, witch: 0, ranger: 0 },
  dailyBest: {},
  lastRecordedRunStartedAt: null,
};
// 每日模式：已通关档案（解锁每日与三职业）、完整牌池；不预设每日最佳成绩。
const DAILY_META = {
  version: 1,
  unlockedClasses: { knight: true, witch: true, ranger: true },
  completedRuns: { knight: 5, witch: 5, ranger: 5 },
  thirdCardGroupUnlocked: { knight: true, witch: true, ranger: true },
  totalRuns: 15,
  wins: 3,
  losses: 12,
  endingCounts: { rekindle: 2, extinguish: 1, "new-oath": 0 },
  ascensionUnlocked: { knight: 0, witch: 0, ranger: 0 },
  dailyBest: {},
  lastRecordedRunStartedAt: null,
};
// 全新档案：仅骑士解锁、第三组牌未解锁、0 局/0 胜；用于验证新手种子的完整解锁路径。
const FRESH_META = {
  version: 1,
  unlockedClasses: { knight: true, witch: false, ranger: false },
  completedRuns: { knight: 0, witch: 0, ranger: 0 },
  thirdCardGroupUnlocked: { knight: false, witch: false, ranger: false },
  totalRuns: 0,
  wins: 0,
  losses: 0,
  endingCounts: { rekindle: 0, extinguish: 0, "new-oath": 0 },
  ascensionUnlocked: { knight: 0, witch: 0, ranger: 0 },
  dailyBest: {},
  lastRecordedRunStartedAt: null,
};
await page.addInitScript(
  ({ meta, fixedNow: fakeNow }) => {
    try {
      window.localStorage.setItem("ashen-oath-meta-v1", JSON.stringify(meta));
      if (fakeNow !== null) {
        const RealDate = Date;
        class FakeDate extends RealDate {
          constructor(...dateArgs) {
            if (dateArgs.length === 0) super(fakeNow);
            else super(...dateArgs);
          }
          static now() {
            return fakeNow;
          }
        }
        window.Date = FakeDate;
      }
    } catch {
      // 忽略
    }
  },
  { meta: dailyMode ? DAILY_META : freshMode ? FRESH_META : BASE_META, fixedNow },
);
const errors = [];
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text());
});
page.on("pageerror", (err) => errors.push(String(err)));

await page.goto(url, { waitUntil: "networkidle" });
if (inscriptionArg) {
  await page.waitForSelector(`[data-testid="inscription-option-${inscriptionArg}"]`);
  await page.click(`[data-testid="inscription-option-${inscriptionArg}"]`);
}
await page.click(dailyMode ? '[data-testid="daily-run"]' : '[data-testid="start-run"]');
await page.waitForSelector('[data-testid="map-screen"]');

const DEFENSIVE = new Set([
  "defend",
  "iron-wall",
  "iron-charge",
  "shield-wall",
  "quick-defense",
  "shield-bash",
  "frost-shield",
  "frost-ring",
  "protective-ward",
  "frost-armor",
  "arcane-shield",
  "dodge",
  "wind-step",
  "dodge-roll",
  "smoke-screen",
  "quick-blade",
]);
const screenshots = new Set();
let visits = { rest: 0, treasure: 0, elite: 0, boss: 0, shop: 0, event: 0, bossReward: 0 };
let steps = 0;
const unlockNotices = [];

function parseHp(text) {
  const m = /(\d+)\s*\/\s*(\d+)/.exec(text ?? "");
  return m ? { hp: Number(m[1]), max: Number(m[2]) } : { hp: 1, max: 1 };
}

async function chooseTarget() {
  const enemies = await page.locator('[data-testid^="enemy-"]').evaluateAll((els) =>
    els.map((el) => ({
      testid: el.getAttribute("data-testid"),
      hp: Number(/(\d+)\s*\//.exec(el.querySelector(".enemy-meta")?.textContent ?? "")?.[1] ?? 999),
    })),
  );
  if (enemies.length === 0) return;
  enemies.sort((a, b) => a.hp - b.hp);
  await page.click(`[data-testid="${enemies[0].testid}"]`);
}

async function playBattle() {
  for (let i = 0; i < 100; i++) {
    if (await page.locator('[data-testid="reward-screen"]').count()) return "reward";
    if (await page.locator('[data-testid="result-screen"]').count()) return "result";
    if (!(await page.locator('[data-testid="battle-screen"]').count())) return "other";
    const hpText = await page.locator(".hp-line .stat-value").first().textContent();
    const hp = parseHp(hpText);
    const stepText = await page.locator(".encounter-step").textContent();
    const isBoss = Boolean(stepText?.includes("首领"));
    const isElite = Boolean(stepText?.includes("精英"));
    const lowHp = hp.hp / hp.max < (isBoss ? 0.82 : isElite ? 0.68 : 0.52);
    // 按敌方攻击意图与当前格挡决定本回合是否需要先防守（7 列地图的长路线对粗糙走位更苛刻）。
    const blockValue = Number.parseInt(
      (await page.locator(".stat-grid .stat-box .stat-value").first().textContent())?.trim() ?? "0",
      10,
    );
    let incoming = 0;
    for (const text of await page.locator(".intent-attack").allTextContents()) {
      const match = /(\d+)\s*(?:×\s*(\d+))?/.exec(text);
      if (match) incoming += Number(match[1]) * (match[2] ? Number(match[2]) : 1);
    }
    const needBlock = Math.max(0, incoming - (Number.isFinite(blockValue) ? blockValue : 0));
    // 低血量或首领战：先喝一瓶可用药水（治疗/格挡/伤害等都比空过强）
    if (lowHp || (isBoss && hp.hp / hp.max < 0.86)) {
      const potion = page.locator('[data-testid^="battle-potion-"]:not([disabled])').first();
      if (await potion.count()) {
        await potion.click();
        await page.waitForTimeout(60);
        if (await page.locator('[data-testid^="enemy-"]:not([disabled])').count()) {
          await chooseTarget();
        }
        await page.waitForTimeout(80);
        continue;
      }
    }
    const cards = await page.locator('[data-testid^="hand-card-"]').evaluateAll((els) =>
      els.map((el) => ({
        testid: el.getAttribute("data-testid"),
        cardId: el.getAttribute("data-card-id"),
        target: el.getAttribute("data-target"),
        disabled: el.disabled,
      })),
    );
    const playable = cards.filter((c) => !c.disabled);
    if (playable.length === 0) {
      await page.click('[data-testid="end-turn"]');
      await page.waitForTimeout(80);
      continue;
    }
    const isAttack = (id) => !DEFENSIVE.has(id) && !["battle-cry", "brace", "war-cry", "thorn-armor", "battle-will"].includes(id);
    const defensiveMode = lowHp || needBlock > 0;
    const rank = (id) => {
      if (defensiveMode) {
        if (DEFENSIVE.has(id)) return 0;
        if (isAttack(id)) return 2;
        return 1;
      }
      if (isAttack(id)) return 0;
      if (id === "battle-cry" || id === "quick-defense") return 1;
      if (id === "thorn-armor" || id === "battle-will" || id === "brace") return 2;
      if (DEFENSIVE.has(id)) return 3;
      return 4;
    };
    playable.sort((a, b) => rank(a.cardId) - rank(b.cardId));
    const card = playable[0];
    await page.click(`[data-testid="${card.testid}"]`);
    await page.waitForTimeout(25);
    if (card.target === "enemy") {
      await chooseTarget();
      await page.waitForTimeout(50);
    }
  }
  return "timeout";
}

async function chooseMapNode() {
  const nodes = await page.locator('[data-testid^="map-node-"][data-selectable="true"]').evaluateAll((els) =>
    els.map((el) => ({ testid: el.getAttribute("data-testid"), type: el.getAttribute("data-node-type") })),
  );
  if (nodes.length === 0) return false;
  const hpText = await page.locator(".map-stats .hp-line .stat-value").textContent();
  const hp = parseHp(hpText);
  const score = (type) => {
    if (type === "treasure") return 0;
    if (type === "rest") return hp.hp / hp.max < 0.7 ? 1 : 5;
    if (type === "battle") return 2;
    if (type === "event") return 2.5;
    if (type === "elite") return hp.hp / hp.max < 0.62 ? 7 : 3;
    if (type === "shop") return 3.5;
    if (type === "boss") return 6;
    return 2;
  };
  nodes.sort((a, b) => score(a.type) - score(b.type));
  await page.click(`[data-testid="${nodes[0].testid}"]`);
  return true;
}

async function snap(name) {
  if (screenshots.has(name)) return;
  screenshots.add(name);
await page.screenshot({ path: `artifacts/screenshots/maprun-${name}.png` });
}

outer: for (let loop = 0; loop < 2500; loop++) {
  steps = loop;
  if (await page.locator('[data-testid="unlock-toast"]').count()) {
    const noticeText = (await page.locator('[data-testid="unlock-toast"]').textContent())?.replace(/\s+/g, " ").trim();
    if (noticeText) unlockNotices.push(noticeText);
if (unlockNotices.length === 1) await page.screenshot({ path: "artifacts/screenshots/maprun-unlock-toast.png" });
    if (await page.locator('[data-testid="unlock-dismiss"]').count()) {
      await page.click('[data-testid="unlock-dismiss"]');
      await page.waitForTimeout(80);
    }
    continue;
  }
  if (await page.locator('[data-testid="result-screen"]').count()) break;
  if (await page.locator('[data-testid="ending-screen"]').count()) {
    await snap("ending");
    // 自动回归选择“重燃”；隐藏结局与“说出真名”由引擎单测覆盖
    if (await page.locator('[data-testid="ending-option-rekindle"]').count()) {
      await page.click('[data-testid="ending-option-rekindle"]');
      await page.waitForTimeout(80);
      if (await page.locator('[data-testid="ending-confirm"]').count()) {
        await page.click('[data-testid="ending-confirm"]');
        await page.waitForTimeout(120);
      }
    }
    continue;
  }
  if (await page.locator('[data-testid="boss-reward-screen"]').count()) {
    visits.bossReward++;
    await snap("boss-reward");
    const bossRewardTitle = await page.locator(".boss-reward-head .title-kicker").textContent();
    if (bossRewardTitle?.includes("修道院长")) await snap("boss-reward-act2");
    if (await page.locator('[data-testid="boss-card-0"]:not([disabled])').count()) {
      await page.click('[data-testid="boss-card-0"]');
      await page.waitForTimeout(100);
    }
    const relicButtons = await page
      .locator('[data-testid^="boss-relic-"]:not([disabled])')
      .evaluateAll((els) => els.map((el) => ({ testid: el.getAttribute("data-testid"), text: el.textContent ?? "" })));
    const preferredRelic =
      relicButtons.find((b) => b.text.includes("拾烬者之冠")) ??
      relicButtons.find((b) => b.text.includes("余烬之冠")) ??
      relicButtons[0];
    if (preferredRelic) {
      await page.click(`[data-testid="${preferredRelic.testid}"]`);
      await page.waitForTimeout(100);
    }
    const inscriptionButtons = await page
      .locator('[data-testid^="boss-inscription-"]:not([disabled])')
      .evaluateAll((els) => els.map((el) => ({ testid: el.getAttribute("data-testid"), text: el.textContent ?? "" })));
    const inscriptionPreference = [
      "余烬之铭",
      "守夜人之铭",
      "坚壁之铭",
      "星火之铭",
      "猎手之铭",
      "迷雾之铭",
      "贪灰之铭",
      "收束之铭",
      "决意之铭",
      "破誓之铭",
    ];
    const preferredInscription =
      inscriptionPreference
        .map((name) => inscriptionButtons.find((b) => b.text.includes(name)))
        .find(Boolean) ?? inscriptionButtons[0];
    if (preferredInscription) {
      await page.click(`[data-testid="${preferredInscription.testid}"]`);
      await page.waitForTimeout(100);
    }
    continue;
  }
  if (await page.locator('[data-testid="map-screen"]').count()) {
    await snap("map");
    const mapTitle = await page.locator(".map-head h1").textContent();
    if (mapTitle?.includes("沉没修道院")) await snap("map-act2");
    if (mapTitle?.includes("余烬王座")) await snap("map-act3");
    if (!(await chooseMapNode())) break;
    await page.waitForTimeout(80);
    continue;
  }
  if (await page.locator('[data-testid="rest-screen"]').count()) {
    visits.rest++;
    await snap("rest");
    const hpText = await page.locator(".rest-screen .reward-stats").textContent();
    const hp = parseHp(hpText);
    if (hp.hp / hp.max < 0.75) {
      await page.click('[data-testid="rest-heal"]');
    } else if (!(await page.locator('[data-testid="rest-upgrade"]').isDisabled())) {
      await page.click('[data-testid="rest-upgrade"]');
      await page.waitForTimeout(80);
      await page.locator('[data-testid^="upgrade-card-"]').first().click();
    } else {
      await page.click('[data-testid="rest-meditate"]');
    }
    await page.waitForTimeout(100);
    continue;
  }
  if (await page.locator('[data-testid="treasure-screen"]').count()) {
    visits.treasure++;
    await snap("treasure");
    if (await page.locator('[data-testid="treasure-open-cursed"]').count()) {
      await page.click('[data-testid="treasure-open-cursed"]');
      await page.waitForTimeout(100);
      await snap("treasure-opened");
    }
    if (await page.locator('[data-testid="treasure-continue"]').count()) {
      await page.click('[data-testid="treasure-continue"]');
    }
    await page.waitForTimeout(80);
    continue;
  }
  if (await page.locator('[data-testid="shop-screen"]').count()) {
    visits.shop++;
    await snap("shop");
    // 简单消费：优先买一件买得起的遗物，再补能装的药水
    for (let i = 0; i < 2; i++) {
      const relic = page.locator(`[data-testid="shop-relic-${i}"]:not([disabled])`);
      if (await relic.count()) {
        await relic.click();
        await page.waitForTimeout(80);
      }
    }
    for (let i = 0; i < 3; i++) {
      const potion = page.locator(`[data-testid="shop-potion-${i}"]:not([disabled])`);
      if (await potion.count()) {
        await potion.click();
        await page.waitForTimeout(80);
      }
    }
    await page.click('[data-testid="leave-shop"]');
    await page.waitForTimeout(100);
    continue;
  }
  if (await page.locator('[data-testid="event-screen"]').count()) {
    visits.event++;
    await snap("event");
    const eventTitle = await page.locator('.event-head h1').textContent();
    if (eventTitle?.includes("断剑墓碑")) {
      const oath = page.locator('[data-testid="event-option-oath"]:not([disabled])');
      if (await oath.count()) {
        await oath.click();
        await page.waitForTimeout(100);
        await snap("event-oath");
        if (await page.locator('[data-testid="event-relic-0"]').count()) {
          await page.click('[data-testid="event-relic-0"]');
          await page.waitForTimeout(100);
        }
        continue;
      }
    }
    if (eventTitle?.includes("修道院地窖")) {
      const rubbing = page.locator('[data-testid="event-option-rubbing"]:not([disabled])');
      if (await rubbing.count()) {
        await snap("event-cellar");
        await rubbing.click();
        await page.waitForTimeout(100);
        continue;
      }
    }
    if (eventTitle?.includes("守火者的石棺")) {
      const onlyTrueName = page.locator('[data-testid="event-option-only-true-name"]:not([disabled])');
      if (await onlyTrueName.count()) {
        await snap("event-sarcophagus");
        await onlyTrueName.click();
        await page.waitForTimeout(100);
        continue;
      }
    }
    if (eventTitle?.includes("余烬试炼") || eventTitle?.includes("被缚的商人")) {
      if (await page.locator('[data-testid="event-option-leave"]:not([disabled])').count()) {
        await page.click('[data-testid="event-option-leave"]');
        await page.waitForTimeout(100);
        continue;
      }
    }
    const options = await page
      .locator('[data-testid^="event-option-"]:not([disabled])')
      .evaluateAll((els) => els.map((el) => el.getAttribute("data-testid")));
    const nonLeave = options.find((testid) => testid && !testid.endsWith("event-option-leave"));
    if (nonLeave) {
      await page.click(`[data-testid="${nonLeave}"]`);
      await page.waitForTimeout(100);
      if (await page.locator('[data-testid="event-card-cancel"]').count()) {
        if (await page.locator('[data-testid^="event-upgrade-card-"]').count()) {
          await page.locator('[data-testid^="event-upgrade-card-"]').first().click();
        } else if (await page.locator('[data-testid^="event-copy-card-"]').count()) {
          await page.locator('[data-testid^="event-copy-card-"]').first().click();
        } else {
          await page.locator('[data-testid^="event-remove-card-"]').first().click();
        }
      } else if (await page.locator('[data-testid="event-relic-0"]').count()) {
        await page.click('[data-testid="event-relic-0"]');
      }
    } else if (options.length > 0) {
      await page.click('[data-testid="event-option-leave"]');
    }
    await page.waitForTimeout(100);
    continue;
  }
  if (await page.locator('[data-testid="reward-screen"]').count()) {
    await snap("reward");
    if (await page.locator('[data-testid="reward-relic"]').count()) await snap("reward-relic");
    const first = page.locator('[data-testid="reward-card-0"]');
    if (await first.count()) await first.click();
    else await page.click('[data-testid="skip-reward"]');
    await page.waitForTimeout(100);
    continue;
  }
  if (await page.locator('[data-testid="battle-screen"]').count()) {
    const stepText = await page.locator(".encounter-step").textContent();
    if (stepText?.includes("精英")) {
      visits.elite++;
      await snap("elite");
      if (stepText.includes("第二幕")) await snap("elite-act2");
    }
    if (stepText?.includes("首领")) {
      visits.boss++;
      await snap("boss");
      if (stepText.includes("第二幕")) await snap("boss-act2");
      if (stepText.includes("第三幕")) await snap("boss-act3");
    }
    const result = await playBattle();
    if (result === "timeout") break outer;
    continue;
  }
  await page.waitForTimeout(50);
}

const result = await page.evaluate(() => ({
  hasResult: Boolean(document.querySelector('[data-testid="result-screen"]')),
  text: document.querySelector('[data-testid="result-screen"]')?.textContent?.replace(/\s+/g, " ").slice(0, 240) ?? "",
  won: Boolean(document.querySelector('[data-testid="result-screen"].is-victory')),
  visibleTestIds: Array.from(document.querySelectorAll("[data-testid]"))
    .map((el) => el.getAttribute("data-testid"))
    .slice(0, 30),
  bodyText: document.body.innerText.replace(/\s+/g, " ").slice(0, 500),
}));
await page.screenshot({ path: "artifacts/screenshots/maprun-result.png" });
const dailyState = dailyMode
  ? await page.evaluate(() => {
      const meta = JSON.parse(window.localStorage.getItem("ashen-oath-meta-v1") ?? "null");
      return { dailyBest: meta?.dailyBest ?? null, wins: meta?.wins ?? null, totalRuns: meta?.totalRuns ?? null };
    })
  : null;
await browser.close();
const dailyOk =
  !dailyMode ||
  Boolean(
    dailyState?.dailyBest &&
      Object.values(dailyState.dailyBest).some((entry) => entry && entry.cleared === true),
  );
console.log(
  JSON.stringify(
    {
      mode: dailyMode ? "daily" : freshMode ? "fresh" : "normal",
      fixedDate,
      result,
      visits,
      steps,
      screenshots: [...screenshots],
      unlockNotices,
      dailyState,
      dailyOk,
      errors,
    },
    null,
    2,
  ),
);
const unlockOk =
  dailyMode ||
  unlockNotices.some((notice) => notice.includes("新职业解锁：女巫")) &&
  unlockNotices.some((notice) => notice.includes("新职业解锁：游侠"));
if (!result.hasResult || !result.won || errors.length || !unlockOk || !dailyOk) process.exit(1);
