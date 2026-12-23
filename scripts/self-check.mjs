// 每次工作收尾的快速自检：单元测试 + 生产构建 + 现有预览的真实浏览器冒烟。
// 用法：node scripts/self-check.mjs
// 快速冒烟不替代完整 e2e.mjs；它确认当前构建能加载、开始、进入地图并进入战斗。
import { spawn, spawnSync } from "node:child_process";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const url = process.env.ASHEN_SELF_CHECK_URL || "http://127.0.0.1:4173/?seed=424242";
const isWin = process.platform === "win32";
const npmCmd = isWin ? "npm.cmd" : "npm";
let previewChild = null;

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: "inherit",
    shell: isWin,
    env: process.env,
    ...options,
  });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

function getStatus(target) {
  return new Promise((resolve) => {
    const req = http.get(target, (res) => {
      res.resume();
      resolve(res.statusCode ?? 0);
    });
    req.setTimeout(1500, () => req.destroy());
    req.on("error", () => resolve(0));
  });
}

async function ensurePreview() {
  const base = new URL(url).origin + "/";
  if ((await getStatus(base)) === 200) return "existing";
  if (process.env.ASHEN_SELF_CHECK_NO_SPAWN === "1") {
    throw new Error(`预览不可达且已设置 ASHEN_SELF_CHECK_NO_SPAWN=1：${base}`);
  }
  previewChild = spawn(npmCmd, ["run", "preview"], {
    cwd: root,
    shell: isWin,
    stdio: "ignore",
    env: process.env,
  });
  for (let i = 0; i < 40; i++) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    if ((await getStatus(base)) === 200) return "spawned";
  }
  throw new Error(`预览启动超时：${base}`);
}

async function browserSmoke() {
  const browser = await chromium.launch({
    channel: "msedge",
    headless: true,
    args: ["--disable-gpu-sandbox", "--enable-unsafe-swiftshader"],
  });
  const errors = [];
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    page.on("pageerror", (err) => errors.push(`pageerror: ${String(err)}`));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console: ${msg.text()}`);
    });
    await page.goto(url, { waitUntil: "networkidle" });
    await page.waitForSelector('[data-testid="title-screen"]');
    const title = (await page.locator(".title-name").innerText()).trim();
    await page.click('[data-testid="start-run"]');
    await page.waitForSelector('[data-testid="map-screen"]');
    const map = await page.evaluate(() => {
      const scroll = document.querySelector(".map-scroll");
      const selectable = document.querySelectorAll('[data-testid^="map-node-"][data-selectable="true"]');
      if (!scroll || selectable.length === 0) {
        return { selectable: selectable.length, firstVisible: false, scrollTop: null };
      }
      const sr = scroll.getBoundingClientRect();
      const nr = selectable[0].getBoundingClientRect();
      return {
        selectable: selectable.length,
        firstVisible: nr.bottom > sr.top && nr.top < sr.bottom,
        scrollTop: scroll.scrollTop,
        width: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
      };
    });
    const firstNode = page.locator('[data-testid^="map-node-"][data-selectable="true"]').first();
    await firstNode.click();
    await page.waitForSelector('[data-testid="battle-screen"]');
    const handCount = await page.locator('[data-testid^="hand-card-"]').count();
    const musicScene = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="audio-toggle"]');
      return { scene: el?.getAttribute("data-music-scene") ?? null, state: el?.getAttribute("data-music-state") ?? null };
    });
    await page.waitForTimeout(500);
    await mkdir(path.join(root, "artifacts", "screenshots"), { recursive: true });
    await page.screenshot({ path: path.join(root, "artifacts", "screenshots", "self-check-latest.png") });
    const ok =
      (title.includes("灰烬誓约") || title === "Ashen Oath") &&
      map.selectable > 0 &&
      map.firstVisible &&
      handCount > 0 &&
      errors.length === 0 &&
      map.scrollWidth <= map.width;
    await context.close();
    return { ok, title, map, handCount, musicScene, errors };
  } finally {
    await browser.close();
  }
}

let exitCode = 0;
let smoke = null;
try {
  console.log("[self-check] npm test");
  if (run(npmCmd, ["test", "--", "--reporter=dot"]) !== 0) exitCode = 1;
  console.log("[self-check] npm run build");
  if (run(npmCmd, ["run", "build"]) !== 0) exitCode = 1;
  console.log("[self-check] preview browser smoke");
  const preview = await ensurePreview();
  smoke = await browserSmoke();
  if (!smoke.ok) exitCode = 1;
  console.log(JSON.stringify({ selfCheckOk: exitCode === 0, preview, ...smoke }, null, 2));
} catch (error) {
  exitCode = 1;
  console.error("[self-check] failed:", error);
} finally {
  if (previewChild && !previewChild.killed) {
    try {
      if (isWin) spawnSync("taskkill", ["/PID", String(previewChild.pid), "/T", "/F"], { stdio: "ignore" });
      else previewChild.kill("SIGTERM");
    } catch {
      // 忽略清理失败
    }
  }
}
process.exit(exitCode);
