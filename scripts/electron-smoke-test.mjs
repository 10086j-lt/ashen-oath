// Electron 桌面版冒烟验证：用 playwright-core 的 _electron 启动真实窗口，检查标题、开始按钮、
// 进入游戏、桌面桥、Service Worker、安全拦截、静态服务器边界，并保存截图与 JSON 报告。
//
// 用法（PowerShell）：
//   node scripts/electron-smoke-test.mjs                      # 启动源码版（electron .）
//   node scripts/electron-smoke-test.mjs --exe "release/win-unpacked/Ashen Oath.exe"   # 启动打包后的 exe
//   node scripts/electron-smoke-test.mjs --label portable --exe "release/Ashen-Oath-S28-0.1.0-win-x64-portable.exe"
//   node scripts/electron-smoke-test.mjs --label portable --exe "<单文件便携 exe>" --window-only
//
// --window-only：NSIS 便携引导器会把应用解压到临时目录再启动子进程，Playwright 的 Electron 调试握手
// 无法穿过引导器（_electron.launch 会等待 90s 超时）。该模式改为真实启动 exe，检查出现
// “灰烬誓约 · Ashen Oath”标题窗口且 6 秒后进程仍存活，然后结束整个进程树。
//
// 说明：某些 IDE / agent 环境会设置 ELECTRON_RUN_AS_NODE=1，这会让 Electron 以纯 Node 运行；
// 本脚本在传给子进程的环境里会移除该变量，普通用户终端无需处理。

import { _electron as electron } from "playwright-core";
import { mkdir, writeFile } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "artifacts", "electron-s28");
await mkdir(outDir, { recursive: true });

const argv = process.argv.slice(2);
function argValue(name) {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : null;
}
const exePath = argValue("--exe") ? path.resolve(root, argValue("--exe")) : null;
const label = argValue("--label") || (exePath ? "packaged" : "source");
const reportPath = path.join(outDir, `smoke-${label}.json`);
const report = {
  label,
  startedAt: new Date().toISOString(),
  executablePath: exePath,
  checks: {},
  consoleErrors: [],
  // 由本脚本主动探测（403 目录穿越、404 缺失资源、被拦截的导航等）产生的浏览器控制台错误，单独记录。
  expectedProbeConsoleErrors: [],
  consoleWarnings: [],
  pageErrors: [],
  failedRequests: [],
  mainStdout: [],
  mainStderr: [],
};

let failed = false;
function check(name, ok, detail) {
  report.checks[name] = { ok: Boolean(ok), detail };
  if (!ok) failed = true;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail === undefined ? "" : `  ${JSON.stringify(detail)}`}`);
}

// 置为 true 时（执行主动安全探测阶段），控制台里的 "Failed to load resource" 属预期现象。
let probeActive = false;

const launchEnv = { ...process.env };
delete launchEnv.ELECTRON_RUN_AS_NODE;
delete launchEnv.ELECTRON_OVERRIDE_DIST_PATH;
delete launchEnv.ASHEN_DEV_URL;

// ---------------------------------------------------------------------------
// --window-only：给 NSIS portable（单文件）引导器用。
// 引导器会先把应用解压到临时目录再拉起子进程，Playwright 的 Electron 调试握手无法穿过引导器
// （_electron.launch 等待 90s 超时）。这里退回为「真实启动 → 检查带标题窗口的进程存活 → 结束进程树」。
// ---------------------------------------------------------------------------
if (argv.includes("--window-only")) {
  const { spawn, execFileSync } = await import("node:child_process");
  if (!exePath) {
    console.error("--window-only 需要 --exe <单文件 exe 路径>");
    process.exit(2);
  }
  const psJson = (command) => {
    const wrapped = `[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; ${command}`;
    const out = execFileSync("powershell.exe", ["-NoProfile", "-Command", wrapped], { encoding: "utf8" }).trim();
    return out ? JSON.parse(out) : [];
  };
  const listWindows = () => {
    try {
      const rows = psJson(
        "Get-Process | Where-Object { $_.MainWindowTitle -like '*Ashen Oath*' } | Select-Object Id,ProcessName,MainWindowTitle | ConvertTo-Json -Compress",
      );
      return Array.isArray(rows) ? rows : [rows];
    } catch {
      return [];
    }
  };

  report.mode = "window-only";
  const child = spawn(exePath, [], { cwd: root, env: launchEnv, stdio: "ignore" });
  report.launch = { pid: child.pid, exePath };
  let windows = [];
  const spawnAt = Date.now();
  for (let i = 0; i < 60 && windows.length === 0; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    windows = listWindows();
  }
  report.windowFoundAfterMs = Date.now() - spawnAt;
  report.windows = windows;
  check("portable.windowFound", windows.length > 0, windows);
  check(
    "portable.windowTitle",
    windows.some((w) => typeof w.MainWindowTitle === "string" && w.MainWindowTitle.includes("Ashen Oath")),
    windows.map((w) => w.MainWindowTitle),
  );
  // 出现窗口后再观察 6 秒，确认没有闪退。
  await new Promise((resolve) => setTimeout(resolve, 6000));
  const windowsLater = listWindows();
  report.windowsAfter6s = windowsLater;
  report.stayedAliveSeconds = Math.round((Date.now() - spawnAt) / 1000);
  check("portable.aliveAfter6s", windowsLater.length > 0, windowsLater.map((w) => w.ProcessName));
  check("portable.launcherStillRunning", child.exitCode === null, child.exitCode);

  // 结束整个进程树（NSIS 引导器 + 解压出来的 Ashen Oath.exe）以及窗口所属进程。
  try {
    execFileSync("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  } catch {
    /* 可能已退出 */
  }
  try {
    execFileSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-Command",
        "Get-Process | Where-Object { $_.MainWindowTitle -like '*Ashen Oath*' } | ForEach-Object { Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue }",
      ],
      { stdio: "ignore" },
    );
  } catch {
    /* 忽略 */
  }
  await new Promise((resolve) => setTimeout(resolve, 1500));
  report.remainingWindows = listWindows();
  check("portable.closed", report.remainingWindows.length === 0, report.remainingWindows.length);
  report.endedAt = new Date().toISOString();
  report.ok = !failed;
  await writeFile(reportPath, JSON.stringify(report, null, 2), "utf8");
  console.log(`report: ${reportPath}`);
  console.log(failed ? "SMOKE RESULT: FAIL" : "SMOKE RESULT: PASS");
  process.exit(failed ? 1 : 0);
}

const launchOptions = {
  cwd: root,
  env: launchEnv,
  timeout: 90_000,
  ...(exePath ? { executablePath: exePath, args: [] } : { args: ["."] }),
};

let app;
try {
  app = await electron.launch(launchOptions);
  report.launch = { pid: app.process().pid };
  app.process().stdout?.on("data", (chunk) => report.mainStdout.push(String(chunk)));
  app.process().stderr?.on("data", (chunk) => report.mainStderr.push(String(chunk)));

  const page = await app.firstWindow({ timeout: 60_000 });
  page.on("console", (message) => {
    if (message.type() === "error") {
      if (probeActive) report.expectedProbeConsoleErrors.push(message.text());
      else report.consoleErrors.push(message.text());
    }
    if (message.type() === "warning") report.consoleWarnings.push(message.text());
  });
  page.on("pageerror", (error) => report.pageErrors.push(String(error && error.stack ? error.stack : error)));
  page.on("requestfailed", (request) => {
    report.failedRequests.push({ url: request.url(), error: request.failure()?.errorText });
  });

  await page.waitForLoadState("domcontentloaded");
  await page.waitForSelector('[data-testid="title-screen"]', { timeout: 60_000 });
  await page.waitForSelector('[data-testid="start-run"]', { timeout: 30_000 });

  check("window.title", (await page.title()) === "灰烬誓约 · Ashen Oath", await page.title());
  const titleText = await page.locator('[data-testid="title-screen"]').innerText();
  check("title.hasGameName", titleText.includes("灰烬誓约") || titleText.includes("Ashen Oath"), titleText.slice(0, 80));
  check("title.startButtonVisible", await page.locator('[data-testid="start-run"]').isVisible());
  report.pageUrl = page.url();
  check("pageUrl.isLoopbackHttp", /^http:\/\/127\.0\.0\.1:\d+\//.test(page.url()), page.url());

  // ready-to-show 触发后窗口才会 show；标题 DOM 出现可能早于它，这里等原生窗口真正可见再断言。
  for (let i = 0; i < 60; i += 1) {
    const visible = await app.evaluate(({ BrowserWindow }) => {
      const win = BrowserWindow.getAllWindows()[0];
      return Boolean(win && win.isVisible());
    });
    if (visible) break;
    await page.waitForTimeout(250);
  }

  const windowState = await app.evaluate(({ app, BrowserWindow }) => {
    const win = BrowserWindow.getAllWindows()[0];
    return {
      windowCount: BrowserWindow.getAllWindows().length,
      title: win.getTitle(),
      bounds: win.getBounds(),
      minimumSize: win.getMinimumSize(),
      visible: win.isVisible(),
      resizable: win.isResizable(),
      appVersion: app.getVersion(),
      packaged: app.isPackaged,
      appPath: app.getAppPath(),
      userData: app.getPath("userData"),
    };
  });
  report.windowState = windowState;
  check("window.count", windowState.windowCount === 1, windowState.windowCount);
  check("window.titleNative", windowState.title === "灰烬誓约 · Ashen Oath", windowState.title);
  check("window.visible", windowState.visible === true);
  check(
    "window.size",
    windowState.bounds.width === 1280 && windowState.bounds.height === 800,
    windowState.bounds,
  );
  check("window.minimumSize", JSON.stringify(windowState.minimumSize) === JSON.stringify([1024, 700]), windowState.minimumSize);

  const webPrefs = await app.evaluate(({ BrowserWindow }) => {
    // 读取当前 webContents 的安全相关状态（可从 webPreferences getter / process 报告推断）。
    const wc = BrowserWindow.getAllWindows()[0].webContents;
    return {
      url: wc.getURL(),
      crashed: wc.isCrashed(),
      isLoading: wc.isLoading(),
      devToolsOpened: wc.isDevToolsOpened(),
    };
  });
  report.webContents = webPrefs;
  check("webContents.notCrashed", webPrefs.crashed === false);

  const desktopBridge = await page.evaluate(async () => {
    const bridge = window.ashenDesktop;
    if (!bridge) return null;
    return {
      isDesktop: bridge.isDesktop,
      platform: bridge.platform,
      info: typeof bridge.getAppInfo === "function" ? await bridge.getAppInfo() : null,
      hasRequire: typeof window.require,
      hasProcess: typeof window.process,
    };
  });
  report.desktopBridge = desktopBridge;
  check("bridge.exposed", Boolean(desktopBridge && desktopBridge.isDesktop === true));
  check("bridge.noNodeInPage", desktopBridge && desktopBridge.hasRequire === "undefined" && desktopBridge.hasProcess === "undefined");

  // 等 Service Worker 安装（生产构建会注册 /sw.js）。
  await page.waitForTimeout(2500);
  const swState = await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) return { supported: false };
    const registrations = await navigator.serviceWorker.getRegistrations();
    return {
      supported: true,
      controller: Boolean(navigator.serviceWorker.controller),
      registrations: registrations.map((reg) => ({
        scope: reg.scope,
        active: reg.active ? reg.active.state : null,
        scriptURL: reg.active ? reg.active.scriptURL : null,
      })),
    };
  });
  report.serviceWorker = swState;
  check("serviceWorker.supported", swState.supported === true);
  check(
    "serviceWorker.registered",
    Array.isArray(swState.registrations) && swState.registrations.length > 0,
    swState.registrations,
  );

  // 关键静态资源可按绝对路径加载（/assets、字体、音频、PWA 图标）。
  const assetProbe = await page.evaluate(async () => {
    const urls = [];
    for (const el of document.querySelectorAll('script[src], link[href]')) {
      const raw = el.getAttribute("src") || el.getAttribute("href");
      if (raw && raw.startsWith("/")) urls.push(raw);
    }
    urls.push("/audio/click.wav", "/pwa-icons/icon-512.png", "/manifest.webmanifest", "/sw.js");
    const results = {};
    for (const url of urls) {
      try {
        const res = await fetch(url);
        results[url] = res.status;
      } catch (error) {
        results[url] = String(error);
      }
    }
    return results;
  });
  report.assetProbe = assetProbe;
  const entryAssets = Object.keys(assetProbe).filter(
    (url) => url.startsWith("/assets/") && (url.endsWith(".js") || url.endsWith(".css")),
  );
  check(
    "assets.indexScriptAndCss",
    entryAssets.length >= 2 && entryAssets.every((url) => assetProbe[url] === 200),
    entryAssets,
  );
  check(
    "assets.fontsAudioPwa",
    ["/audio/click.wav", "/pwa-icons/icon-512.png", "/manifest.webmanifest", "/sw.js"].every((url) => assetProbe[url] === 200),
    Object.fromEntries(
      ["/audio/click.wav", "/pwa-icons/icon-512.png", "/manifest.webmanifest", "/sw.js"].map((u) => [u, assetProbe[u]]),
    ),
  );

  // 安全边界：静态服务器拒绝目录穿越、错误 Host；页面无法打开新窗口/外部导航。
  probeActive = true;
  const port = new URL(page.url()).port;
  const probeStatus = await page.evaluate(async () => {
    const out = {};
    for (const [key, url] of Object.entries({
      traversalBackslash: "/%5c..%5c..%5cpackage.json",
      traversalDots: "/%2e%2e/%2e%2e/package.json",
      missingAsset: "/assets/definitely-missing.js",
      spaFallback: "/some/spa/route",
      missingRootFile: "/package.json",
    })) {
      const res = await fetch(url, { cache: "no-store" });
      out[key] = { status: res.status, text: (await res.text()).slice(0, 40) };
    }
    return out;
  });
  report.staticProbe = probeStatus;
  check("static.traversalBlocked", probeStatus.traversalBackslash.status === 403 || probeStatus.traversalBackslash.status === 404, probeStatus.traversalBackslash);
  check("static.missingAsset404", probeStatus.missingAsset.status === 404, probeStatus.missingAsset);
  check("static.spaFallback", probeStatus.spaFallback.status === 200 && probeStatus.spaFallback.text.includes("<!doctype html>"), probeStatus.spaFallback.status);
  check("static.packageJsonNotServed", probeStatus.missingRootFile.status === 404, probeStatus.missingRootFile);

  const badHostStatus = await new Promise((resolve) => {
    const req = http.request(
      { host: "127.0.0.1", port, path: "/", method: "GET", headers: { Host: "evil.example" } },
      (res) => {
        res.resume();
        resolve(res.statusCode);
      },
    );
    req.on("error", () => resolve("error"));
    req.end();
  });
  report.badHostStatus = badHostStatus;
  check("static.badHostRejected", badHostStatus === 403, badHostStatus);

  await page.screenshot({ path: path.join(outDir, `smoke-${label}-title.png`) });

  // 拦截 window.open 与外部导航（不产生新窗口、不加载远程内容）。
  const openResult = await page.evaluate(() => {
    const w = window.open("https://example.com/", "_blank");
    return w === null;
  });
  await page.waitForTimeout(400);
  check("security.windowOpenDenied", openResult === true, openResult);
  check("security.singleWindowAfterWindowOpen", app.windows().length === 1, app.windows().length);

  // 真正开始一局，确认游戏主循环在桌面容器内可运行。
  await page.locator('[data-testid="start-run"]').click();
  await page.waitForFunction(
    () => {
      const ids = ["map-screen", "battle-screen", "event-screen", "shop-screen", "rest-screen", "treasure-screen", "reward-screen"];
      return ids.some((id) => document.querySelector(`[data-testid="${id}"]`));
    },
    undefined,
    { timeout: 30_000 },
  );
  const afterStart = await page.evaluate(() => {
    const ids = ["map-screen", "battle-screen", "event-screen", "shop-screen", "rest-screen", "treasure-screen", "reward-screen"];
    const found = ids.find((id) => document.querySelector(`[data-testid="${id}"]`));
    return { screen: found || null, rootText: (document.querySelector("#root")?.textContent || "").slice(0, 160) };
  });
  report.afterStart = afterStart;
  check("gameplay.started", Boolean(afterStart.screen), afterStart);
  await page.screenshot({ path: path.join(outDir, `smoke-${label}-started.png`) });

  // 页面状态：localStorage 可写（游戏存档依赖）。
  const storageOk = await page.evaluate(() => {
    try {
      localStorage.setItem("__ashen_smoke", "1");
      const value = localStorage.getItem("__ashen_smoke");
      localStorage.removeItem("__ashen_smoke");
      return value === "1";
    } catch {
      return false;
    }
  });
  check("storage.localStorage", storageOk === true);

  // 外部导航拦截放在最后：被阻止的导航可能让 Playwright 误以为仍有导航在等待，影响后续 click。
  const beforeNav = page.url();
  await page.evaluate(() => {
    const a = document.createElement("a");
    a.href = "https://example.com/";
    a.id = "smoke-external-link";
    document.body.appendChild(a);
    a.click();
    a.remove();
  });
  await page.waitForTimeout(800);
  check("security.externalNavigationBlocked", page.url() === beforeNav, page.url());
  check("security.singleWindowAfterAttempts", app.windows().length === 1, app.windows().length);
  await page.waitForTimeout(300);
  probeActive = false;

  check("console.noErrors", report.consoleErrors.length === 0, report.consoleErrors);
  report.expectedProbeConsoleErrorCount = report.expectedProbeConsoleErrors.length;
  check("page.noUncaughtErrors", report.pageErrors.length === 0, report.pageErrors);
  check(
    "network.noFailedRequests",
    report.failedRequests.filter((r) => !/example\.com/.test(r.url)).length === 0,
    report.failedRequests,
  );

  report.endedAt = new Date().toISOString();
  report.ok = !failed;
  await app.close();
} catch (error) {
  failed = true;
  report.error = String(error && error.stack ? error.stack : error);
  console.error("SMOKE ERROR:", report.error);
  try {
    if (app) await app.close();
  } catch {
    /* 忽略关闭失败 */
  }
}

await writeFile(reportPath, JSON.stringify(report, null, 2), "utf8");
console.log(`report: ${reportPath}`);
console.log(`main stdout tail:\n${report.mainStdout.join("").slice(-2500)}`);
if (report.mainStderr.join("").trim()) console.log(`main stderr tail:\n${report.mainStderr.join("").slice(-2500)}`);
console.log(failed ? "SMOKE RESULT: FAIL" : "SMOKE RESULT: PASS");
process.exit(failed ? 1 : 0);
