// S24 UI 全面优化回归：手机标题 CTA/职业横向滑动、手机 Boss 首屏、大字号布局、
// 手机设置防溢出、图鉴吸顶、商店固定出口与移动端 44px 触控目标。
// 用法：node scripts/ui-polish-check.mjs [url]（默认 4173 预览 + seed=424242）
import { chromium } from "playwright-core";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const url = process.argv[2] ?? "http://127.0.0.1:4173/?seed=424242";
const readJson = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const floaterSave = readJson("../artifacts/fixtures/floater-save.json");
const bossSave = readJson("../artifacts/fixtures/boss-save.json");
const shopSave = readJson("../artifacts/fixtures/shop-save.json");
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
const LARGE_SETTINGS = {
  version: 1,
  masterVolume: 100,
  musicVolume: 70,
  sfxVolume: 100,
  textSize: "large",
  reduceMotion: false,
  language: "zh",
  cardControl: "click",
  haptics: false,
};
const viewports = {
  desktop: { width: 1280, height: 800 },
  mobile: { width: 390, height: 844 },
};

const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--disable-gpu-sandbox", "--enable-unsafe-swiftshader"],
});

const checks = {};
const details = {};
const errors = [];

/** 打开一个带 meta/save/settings 的独立上下文，并跟踪页面错误。 */
async function openScenario(label, viewport, { meta = E2E_META, save = null, settings = null } = {}) {
  const context = await browser.newContext({ viewport });
  await context.addInitScript(
    ({ meta, save, settings }) => {
      try {
        if (meta) localStorage.setItem("ashen-oath-meta-v1", JSON.stringify(meta));
        if (save) localStorage.setItem("ashen-oath-save-v11", JSON.stringify(save));
        if (settings) localStorage.setItem("ashen-oath-settings-v1", JSON.stringify(settings));
      } catch {
        // 忽略
      }
    },
    { meta, save, settings },
  );
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(`${label}:pageerror:${String(e)}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`${label}:console:${m.text()}`);
  });
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="title-screen"]');
  return { context, page };
}

const round = (n) => (typeof n === "number" ? Math.round(n * 10) / 10 : n);
const rectOf = (el) => {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: round(r.x), y: round(r.y), w: round(r.width), h: round(r.height), bottom: round(r.bottom), right: round(r.right) };
};

// 1) 手机标题：横向职业卡、2×2 工具栏、固定主 CTA、44px 触控目标。
{
  const { context, page } = await openScenario("title-mobile", viewports.mobile);
  await page.waitForTimeout(350);
  const m = await page.evaluate(() => {
    const r = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { x: b.x, y: b.y, w: b.width, h: b.height, bottom: b.bottom, right: b.right };
    };
    const row = document.querySelector(".class-row");
    const cta = document.querySelector(".title-actions .btn-primary");
    const tools = [...document.querySelectorAll(".title-tool")].map(r);
    const small = {};
    for (const [name, sel] of [
      ["audio", '[data-testid="audio-toggle"]'],
      ["ascension", '[data-testid="ascension-select"]'],
    ]) small[name] = r(document.querySelector(sel));
    return {
      docW: document.documentElement.scrollWidth,
      winW: innerWidth,
      winH: innerHeight,
      docH: document.documentElement.scrollHeight,
      cta: r(cta),
      ctaPosition: cta ? getComputedStyle(cta).position : null,
      rowScrollW: row ? row.scrollWidth : 0,
      rowClientW: row ? row.clientWidth : 0,
      tools,
      toolHeights: tools.map((t) => t && t.h),
      small,
    };
  });
  checks.titleMobileCtaFixedInViewport =
    m.ctaPosition === "fixed" && m.cta !== null && m.cta.bottom <= m.winH - 4 && m.cta.y >= 0 && m.cta.w >= 200 && m.cta.h >= 44;
  checks.titleMobileCarousel = m.rowScrollW > m.rowClientW + 40 && m.docW <= m.winW + 1;
  checks.titleMobileToolsGrid =
    m.tools.length === 4 &&
    Math.abs(m.tools[0].y - m.tools[1].y) < 2 &&
    m.tools[2].y > m.tools[0].y &&
    Math.abs(m.tools[0].x - m.tools[2].x) < 2 &&
    m.toolHeights.every((h) => h >= 43.5);
  checks.titleMobileTouch =
    m.small.audio && m.small.audio.h >= 43.5 && m.small.ascension && m.small.ascension.h >= 43.5;
  details.titleMobile = m;
  await context.close();
}

// 2) 手机 Boss：15 遗物时 844 首屏仍能看到结束回合与全部手牌（手牌可横向滚动属于原设计）。
{
  const { context, page } = await openScenario("boss-mobile", viewports.mobile, { save: bossSave });
  await page.click('[data-testid="continue-run"]');
  await page.waitForSelector('[data-testid="battle-screen"]');
  await page.waitForSelector(".enemy.is-boss");
  await page.waitForTimeout(500);
  const m = await page.evaluate(() => {
    const r = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { x: b.x, y: b.y, w: b.width, h: b.height, bottom: b.bottom, right: b.right };
    };
    const side = document.querySelector(".side-panel");
    const cards = [...document.querySelectorAll(".hand .card")].map(r);
    return {
      docH: document.documentElement.scrollHeight,
      docW: document.documentElement.scrollWidth,
      winW: innerWidth,
      winH: innerHeight,
      endTurn: r(document.querySelector('[data-testid="end-turn"]')),
      cards,
      side: side ? { ...r(side), overflowY: getComputedStyle(side).overflowY, scrollH: side.scrollHeight, clientH: side.clientHeight } : null,
      audio: r(document.querySelector('[data-testid="audio-toggle"]')),
      deck: r(document.querySelector('[data-testid="battle-deck-toggle"]')),
    };
  });
  checks.bossMobileFitsFirstScreen =
    m.docH <= m.winH + 1 &&
    m.docW <= m.winW + 1 &&
    m.endTurn !== null &&
    m.endTurn.bottom <= m.winH &&
    m.cards.length > 0 &&
    m.cards.every((c) => c.bottom <= m.winH && c.y >= 0);
  checks.bossMobileSidePanel =
    m.side !== null && m.side.h <= 126 && ["auto", "scroll"].includes(m.side.overflowY) && m.side.scrollH > 0;
  checks.bossMobileTouch =
    m.audio && m.audio.h >= 43.5 && m.endTurn && m.endTurn.h >= 43.5 && m.deck && m.deck.h >= 43.5;
  details.bossMobile = m;
  await context.close();
}

// 3) 大字号：桌面与手机普通战斗必须整页收进视口，手牌/结束回合完整。
for (const [name, viewport] of [["battleLargeDesktop", viewports.desktop], ["battleLargeMobile", viewports.mobile]]) {
  const { context, page } = await openScenario(name, viewport, { save: floaterSave, settings: LARGE_SETTINGS });
  await page.click('[data-testid="continue-run"]');
  await page.waitForSelector('[data-testid="battle-screen"]');
  await page.waitForTimeout(500);
  const m = await page.evaluate(() => {
    const r = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { x: b.x, y: b.y, w: b.width, h: b.height, bottom: b.bottom, right: b.right };
    };
    return {
      docH: document.documentElement.scrollHeight,
      docW: document.documentElement.scrollWidth,
      winW: innerWidth,
      winH: innerHeight,
      cards: [...document.querySelectorAll(".hand .card")].map(r),
      endTurn: r(document.querySelector('[data-testid="end-turn"]')),
    };
  });
  checks[`${name}Fits`] =
    m.docH <= m.winH + 1 &&
    m.docW <= m.winW + 1 &&
    m.cards.length > 0 &&
    m.cards.every((c) => c.bottom <= m.winH && c.y >= 0) &&
    m.endTurn !== null &&
    m.endTurn.bottom <= m.winH;
  details[name] = m;
  await context.close();
}

// 4) 大字号桌面地图：整页收进 800px（7 列地图与下一步条仍可见）。
{
  const { context, page } = await openScenario("mapLargeDesktop", viewports.desktop, { settings: LARGE_SETTINGS });
  await page.click('[data-testid="start-run"]');
  await page.waitForSelector('[data-testid="map-screen"]');
  await page.waitForTimeout(500);
  const m = await page.evaluate(() => ({
    docH: document.documentElement.scrollHeight,
    docW: document.documentElement.scrollWidth,
    winW: innerWidth,
    winH: innerHeight,
    mapScroll: (() => {
      const el = document.querySelector(".map-scroll");
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) };
    })(),
    intel: (() => {
      const el = document.querySelector('[data-testid="map-inspector-intel"]');
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return {
        top: Math.round(b.top),
        bottom: Math.round(b.bottom),
        title: el.querySelector("h3")?.textContent?.trim() ?? "",
        enemies: [...el.querySelectorAll(".map-inspector-enemy")].map((n) => n.textContent?.trim() ?? ""),
      };
    })(),
    selectable: document.querySelectorAll('[data-testid^="map-node-"][data-selectable="true"]').length,
  }));
  checks.mapLargeDesktopFits =
    m.docH <= m.winH + 1 &&
    m.docW <= m.winW + 1 &&
    m.selectable > 0 &&
    m.mapScroll !== null &&
    m.intel !== null &&
    m.intel.title.length > 0 &&
    m.intel.enemies.length > 0 &&
    m.intel.bottom <= m.winH;
  details.mapLargeDesktop = m;
  // S28：全图总览只读缩放适配地图滚动区（大字号桌面下），再次点击回到正常路线视图。
  await page.click('[data-testid="map-overview"]');
  await page.waitForTimeout(220);
  const overview = await page.evaluate(() => {
    const stage = document.querySelector(".map-stage");
    const board = document.querySelector(".map-board");
    const scroll = document.querySelector(".map-scroll");
    const btn = document.querySelector('[data-testid="map-overview"]');
    const node = document.querySelector('[data-testid^="map-node-"]');
    if (!stage || !board || !scroll || !btn || !node) return null;
    const b = board.getBoundingClientRect();
    const s = scroll.getBoundingClientRect();
    return {
      flag: stage.dataset.overview ?? "",
      pressed: btn.getAttribute("aria-pressed"),
      text: btn.textContent?.trim() ?? "",
      board: { w: Math.round(b.width), h: Math.round(b.height), top: Math.round(b.top), bottom: Math.round(b.bottom) },
      scroll: { w: Math.round(s.width), h: Math.round(s.height), top: Math.round(s.top), bottom: Math.round(s.bottom) },
      nodePointerEvents: getComputedStyle(node).pointerEvents,
      docH: document.documentElement.scrollHeight,
      docW: document.documentElement.scrollWidth,
      winH: innerHeight,
      winW: innerWidth,
    };
  });
  await page.click('[data-testid="map-overview"]');
  await page.waitForTimeout(220);
  const overviewOff = await page.evaluate(() => ({
    flag: document.querySelector(".map-stage")?.dataset.overview ?? "",
    pressed: document.querySelector('[data-testid="map-overview"]')?.getAttribute("aria-pressed") ?? "",
    docH: document.documentElement.scrollHeight,
  }));
  checks.mapOverviewToggle =
    overview !== null &&
    overview.flag === "true" &&
    overview.pressed === "true" &&
    overview.text.length > 0 &&
    overview.board.w <= overview.scroll.w + 1 &&
    overview.board.h <= overview.scroll.h + 1 &&
    overview.board.top >= overview.scroll.top - 1 &&
    overview.board.bottom <= overview.scroll.bottom + 1 &&
    overview.nodePointerEvents === "none" &&
    overview.docH <= overview.winH + 1 &&
    overview.docW <= overview.winW + 1 &&
    overviewOff.flag === "false" &&
    overviewOff.pressed === "false" &&
    overviewOff.docH <= overview.winH + 1;
  details.mapOverview = { overview, overviewOff };
  await context.close();
}

// 5) 手机设置：英文/中文 select 行不溢出、不裁切，select ≥44。
{
  const { context, page } = await openScenario("settings-mobile", viewports.mobile);
  await page.click('[data-testid="open-settings"]');
  await page.waitForSelector('[data-testid="settings-modal"]');
  await page.waitForTimeout(200);
  const m = await page.evaluate(() => {
    const modal = document.querySelector(".meta-modal");
    const mr = modal ? modal.getBoundingClientRect() : null;
    const selects = [...document.querySelectorAll(".meta-modal select")].map((el) => {
      const b = el.getBoundingClientRect();
      return { h: b.height, right: b.right, left: b.left, width: b.width };
    });
    const fx = document.querySelector('[data-testid="settings-fx-quality"]');
    return {
      modal: mr ? { left: mr.left, right: mr.right, clientW: modal.clientWidth, scrollW: modal.scrollWidth } : null,
      selects,
      fx: fx ? { value: fx.value, options: [...fx.options].map((option) => option.value) } : null,
      docW: document.documentElement.scrollWidth,
      winW: innerWidth,
    };
  });
  checks.settingsMobileNoOverflow =
    m.modal !== null &&
    m.modal.scrollW <= m.modal.clientW + 1 &&
    m.docW <= m.winW + 1 &&
    m.selects.length >= 3 &&
    m.selects.every((s) => s.left >= m.modal.left && s.right <= m.modal.right - 2);
  checks.settingsMobileTouch = m.selects.every((s) => s.h >= 43.5);
  // S27：战斗特效档位默认完整、可切到精简并立即写入根元素 data-fx-quality。
  await page.selectOption('[data-testid="settings-fx-quality"]', "lite");
  await page.waitForTimeout(80);
  const fxAfter = await page.evaluate(() => document.documentElement.dataset.fxQuality);
  checks.settingsFxQuality = m.fx?.value === "full" && m.fx.options.join(",") === "full,lite" && fxAfter === "lite";
  details.settingsMobile = { ...m, fxAfter };
  await context.close();
}

// 6) 图鉴：滚动 600px 后，关闭按钮与分类页签仍吸顶且可点。
{
  const { context, page } = await openScenario("compendium-mobile", viewports.mobile);
  await page.click('[data-testid="open-compendium"]');
  await page.waitForSelector('[data-testid="compendium-modal"]');
  await page.waitForTimeout(200);
  await page.evaluate(() => {
    const modal = document.querySelector(".meta-modal");
    if (modal) modal.scrollTop = 600;
  });
  await page.waitForTimeout(250);
  const m = await page.evaluate(() => {
    const r = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { x: b.x, y: b.y, w: b.width, h: b.height, bottom: b.bottom, right: b.right };
    };
    const modal = document.querySelector(".meta-modal");
    const head = document.querySelector(".meta-modal-head");
    const tabs = document.querySelector(".compendium-tabs");
    const close = document.querySelector('[data-testid="compendium-modal-close"]');
    const tab = document.querySelector(".compendium-tab");
    const hit = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      const node = document.elementFromPoint(b.left + b.width / 2, Math.min(innerHeight - 1, b.top + Math.min(b.height / 2, 20)));
      return node ? (node.closest(".meta-modal-close, .compendium-tab") !== null) : false;
    };
    return {
      scrollTop: modal ? modal.scrollTop : 0,
      head: r(head),
      tabs: r(tabs),
      close: r(close),
      tab: r(tab),
      closeInView: close ? r(close).y >= 0 && r(close).bottom <= innerHeight : false,
      tabsInView: tabs ? r(tabs).y >= 0 && r(tabs).bottom <= innerHeight : false,
      closeHit: hit(close),
      tabHit: hit(tab),
      tabTouch: tab ? r(tab).h >= 43.5 : false,
      closeTouch: close ? r(close).h >= 43.5 : false,
    };
  });
  checks.compendiumSticky =
    m.scrollTop > 500 &&
    m.closeInView &&
    m.tabsInView &&
    m.closeHit === true &&
    m.tabHit === true &&
    m.tabs !== null &&
    m.head !== null &&
    m.tabs.y >= m.head.bottom - 1;
  checks.compendiumTouch = m.tabTouch && m.closeTouch;
  details.compendiumMobile = m;
  await context.close();
}

// 7) 手机商店：固定退出按钮在首屏、主要触控控件 ≥44、无横向页面溢出。
{
  const { context, page } = await openScenario("shop-mobile", viewports.mobile, { save: shopSave });
  await page.click('[data-testid="continue-run"]');
  await page.waitForSelector('[data-testid="shop-screen"]');
  await page.waitForTimeout(250);
  const m = await page.evaluate(() => {
    const r = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { x: b.x, y: b.y, w: b.width, h: b.height, bottom: b.bottom, right: b.right };
    };
    const leave = document.querySelector('[data-testid="leave-shop"]');
    const buttons = [...document.querySelectorAll(".shop-buy-btn")].map(r);
    return {
      docW: document.documentElement.scrollWidth,
      winW: innerWidth,
      winH: innerHeight,
      leave: r(leave),
      leavePosition: leave ? getComputedStyle(leave).position : null,
      leaveFixedParent: leave?.closest(".shop-foot") ? getComputedStyle(leave.closest(".shop-foot")).position : null,
      shopRefresh: r(document.querySelector('[data-testid="shop-refresh"]')),
      buttons,
      topLeaveVisible: (() => {
        const el = document.querySelector(".shop-leave-top");
        if (!el) return false;
        const b = el.getBoundingClientRect();
        return getComputedStyle(el).display !== "none" && b.width > 0 && b.height > 0;
      })(),
    };
  });
  const leave = m.leave;
  checks.shopMobileExitReachable =
    leave !== null &&
    leave.y >= 0 &&
    leave.bottom <= m.winH &&
    (m.leavePosition === "fixed" || m.leaveFixedParent === "fixed") &&
    m.docW <= m.winW + 1;
  checks.shopMobileTouch =
    leave && leave.h >= 43.5 &&
    m.shopRefresh && m.shopRefresh.h >= 43.5 &&
    m.buttons.length > 0 &&
    m.buttons.every((b) => b.h >= 43.5);
  checks.shopMobileTopExitHidden = m.topLeaveVisible === false;
  details.shopMobile = m;
  await context.close();
}

await browser.close();
const failed = Object.entries(checks).filter(([, v]) => v !== true).map(([k]) => k);
const ok = failed.length === 0 && errors.length === 0;
const result = { ok, totalChecks: Object.keys(checks).length, failed, errors, checks, details };
mkdirSync("artifacts", { recursive: true });
writeFileSync("artifacts/ui-polish-check.json", JSON.stringify(result, null, 2));
console.log(`uiPolishOk=${ok} checks=${Object.keys(checks).length} failed=${failed.join(",") || "none"} errors=${errors.length}`);
for (const [k, v] of Object.entries(checks)) console.log(`  ${v ? "PASS" : "FAIL"} ${k}`);
if (!ok) {
  console.log("details:", JSON.stringify(details, null, 1).slice(0, 4000));
  process.exit(1);
}
