/**
 * PWA 验证脚本（playwright-core + 本机 Edge）
 *
 * 用法：node scripts/pwa-check.mjs [baseUrl]
 *   baseUrl 默认 http://127.0.0.1:4173（假设 `npm.cmd run preview` 已运行）
 *
 * 验证内容：
 *  1. preview 可访问；页面加载后 Service Worker 注册并激活（serviceWorker.ready / controller）。
 *  2. Chromium 可安装性诊断（CDP Page.getInstallabilityErrors；无痕上下文只允许 in-incognito）。
 *  3. <link rel="manifest"> 存在；manifest 可获取且字段合法（zh-CN / standalone / start_url "/" / 主题色）。
 *  4. manifest 中 192×192、512×512 的 any 与 maskable PNG 图标均存在，URL 返回 200 且实际尺寸与声明一致。
 *  5. apple-touch-icon（180×180）存在且可获取。
 *  6. 缓存中已写入应用外壳（/index.html、入口 JS/CSS、图标等）。
 *  7. context.setOffline(true) 后重新加载页面，标题页仍可渲染，“灰烬誓约”标题文字出现。
 *  8. 离线时直接导航到未缓存的路径，仍由 SW 回退到 /index.html 并渲染标题页。
 *
 * 只做只读验证，不点击“开始试炼”，不会写入/改动游戏存档。
 * 脚本不会启动或终止任何 preview 服务；若 4173 未运行会给出明确错误并以 exit 1 结束。
 * 输出 JSON 结果；任一检查失败则 exit 1。
 */
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const baseUrl = (process.argv[2] ?? "http://127.0.0.1:4173").replace(/\/+$/, "");
const origin = new URL(baseUrl).origin;
const EXPECTED_THEME_COLOR = "#120e0a";
const EXPECTED_BACKGROUND_COLOR = "#100c08";
const TITLE_TEXT = "灰烬誓约";

const report = {
  ok: false,
  baseUrl,
  checkedAt: new Date().toISOString(),
  preview: {},
  checks: {},
  details: {},
  errors: [],
  consoleErrors: { online: [], offline: [] },
  pageErrors: [],
  failedRequests: [],
};

const problems = [];
const problem = (message) => problems.push(message);

async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
  const buffer = Buffer.from(await response.arrayBuffer());
  return { response, buffer };
}

function parsePng(buffer) {
  if (!buffer || buffer.length < 24) return { isPng: false };
  const signature = buffer.subarray(0, 8).toString("hex");
  const isPng = signature === "89504e470d0a1a0a" && buffer.subarray(12, 16).toString("ascii") === "IHDR";
  return {
    isPng,
    width: isPng ? buffer.readUInt32BE(16) : null,
    height: isPng ? buffer.readUInt32BE(20) : null,
    bytes: buffer.length,
  };
}

function parseSizes(sizes) {
  if (typeof sizes !== "string") return [];
  return sizes
    .trim()
    .split(/\s+/)
    .map((token) => {
      const match = /^(\d+)x(\d+)$/i.exec(token);
      return match ? { token, width: Number(match[1]), height: Number(match[2]) } : null;
    })
    .filter(Boolean);
}

function purposeList(purpose) {
  return (purpose ?? "any").trim().split(/\s+/).filter(Boolean);
}

async function inspectIcon(icon, base) {
  const entry = {
    src: icon?.src ?? null,
    sizes: icon?.sizes ?? null,
    type: icon?.type ?? null,
    purpose: icon?.purpose ?? null,
    url: null,
    status: null,
    contentType: null,
    actual: null,
    ok: false,
    error: null,
  };
  try {
    if (!icon || typeof icon.src !== "string" || icon.src.length === 0) {
      entry.error = "图标缺少 src";
      return entry;
    }
    const url = new URL(icon.src, base).href;
    entry.url = url;
    const { response, buffer } = await fetchWithTimeout(url);
    entry.status = response.status;
    entry.contentType = response.headers.get("content-type");
    const png = parsePng(buffer);
    entry.actual = png.isPng ? `${png.width}x${png.height}` : null;
    entry.bytes = png.bytes;

    const declared = parseSizes(icon.sizes);
    let sizeOk = png.isPng;
    if (declared.length > 0 && png.isPng) {
      sizeOk = declared.some((size) => size.width === png.width && size.height === png.height);
    }
    const typeOk = typeof icon.type === "string" && icon.type.toLowerCase() === "image/png";
    const statusOk = response.status === 200;
    entry.ok = statusOk && png.isPng && typeOk && sizeOk;
    if (!statusOk) entry.error = `HTTP ${response.status}`;
    else if (!png.isPng) entry.error = "不是有效的 PNG 文件";
    else if (!typeOk) entry.error = `manifest type 不是 image/png（实际：${icon.type}）`;
    else if (!sizeOk) entry.error = `实际尺寸 ${png.width}x${png.height} 与声明 ${icon.sizes} 不一致`;
  } catch (error) {
    entry.error = String(error?.message ?? error);
  }
  return entry;
}

function validateManifest(manifest, manifestUrl) {
  const localProblems = [];
  const expect = (condition, message) => {
    if (!condition) localProblems.push(message);
  };

  expect(manifest && typeof manifest === "object" && !Array.isArray(manifest), "manifest 不是 JSON 对象");
  if (!manifest || typeof manifest !== "object") return localProblems;

  expect(typeof manifest.name === "string" && manifest.name.includes(TITLE_TEXT), "manifest.name 缺失或不含“灰烬誓约”");
  expect(typeof manifest.short_name === "string" && manifest.short_name.length > 0, "manifest.short_name 缺失");
  expect(typeof manifest.description === "string" && manifest.description.length > 0, "manifest.description 缺失");
  expect(manifest.start_url === "/", `manifest.start_url 应为 "/"（实际：${JSON.stringify(manifest.start_url)}）`);
  expect(manifest.display === "standalone", `manifest.display 应为 "standalone"（实际：${JSON.stringify(manifest.display)}）`);
  expect(manifest.lang === "zh-CN", `manifest.lang 应为 "zh-CN"（实际：${JSON.stringify(manifest.lang)}）`);
  expect(manifest.theme_color === EXPECTED_THEME_COLOR, `manifest.theme_color 应为 ${EXPECTED_THEME_COLOR}（实际：${JSON.stringify(manifest.theme_color)}）`);
  expect(
    manifest.background_color === EXPECTED_BACKGROUND_COLOR,
    `manifest.background_color 应为 ${EXPECTED_BACKGROUND_COLOR}（实际：${JSON.stringify(manifest.background_color)}）`,
  );

  const icons = Array.isArray(manifest.icons) ? manifest.icons : [];
  expect(Array.isArray(manifest.icons) && manifest.icons.length > 0, "manifest.icons 缺失或为空");

  for (const size of ["192x192", "512x512"]) {
    const matching = icons.filter((icon) => parseSizes(icon?.sizes).some((parsed) => parsed.token === size));
    expect(
      matching.some((icon) => purposeList(icon?.purpose).includes("any")),
      `manifest.icons 缺少 ${size} 且 purpose 含 any 的图标`,
    );
    expect(
      matching.some((icon) => purposeList(icon?.purpose).includes("maskable")),
      `manifest.icons 缺少 ${size} 且 purpose 含 maskable 的图标`,
    );
  }

  return localProblems;
}

async function main() {
  // ---- 1. 探测 preview（不启动、不终止任何服务） ----
  let indexResponse;
  try {
    indexResponse = await fetch(`${baseUrl}/`, { signal: AbortSignal.timeout(5000) });
  } catch (error) {
    const reason = error?.cause?.code ?? error?.message ?? String(error);
    report.preview = { reachable: false, reason };
    problem(
      `preview 未在 ${baseUrl} 运行或无法访问（${reason}）。请先启动 \`npm.cmd run preview\`（或等待 4173 就绪）后重试；本脚本不会启动/终止其他服务。`,
    );
    return;
  }
  report.preview = { reachable: true, indexStatus: indexResponse.status };
  if (!indexResponse.ok) problem(`首页 ${baseUrl}/ 返回 HTTP ${indexResponse.status}`);

  // ---- 2. 启动 Edge ----
  let browser;
  try {
    browser = await chromium.launch({
      channel: "msedge",
      headless: true,
      args: ["--disable-gpu-sandbox", "--enable-unsafe-swiftshader"],
    });
  } catch (error) {
    problem(`无法启动本机 Edge（playwright-core channel=msedge）：${String(error?.message ?? error)}`);
    return;
  }

  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  let phase = "online";
  page.on("console", (message) => {
    if (message.type() === "error") report.consoleErrors[phase].push(message.text());
  });
  page.on("pageerror", (error) => report.pageErrors.push(String(error)));
  page.on("requestfailed", (request) => {
    const errorText = request.failure()?.errorText ?? "unknown";
    report.failedRequests.push({ phase, url: request.url(), error: errorText });
  });

  try {
    // ---- 3. 在线加载并等待标题页 ----
    const response = await page.goto(`${baseUrl}/`, { waitUntil: "load", timeout: 20000 });
    report.checks.onlineHttpStatus = response?.status() ?? null;
    if (response?.status() !== 200) problem(`页面加载返回 HTTP ${response?.status() ?? "null"}`);

    let onlineTitleVisible = false;
    try {
      await page.locator(".title-name").waitFor({ state: "visible", timeout: 15000 });
      onlineTitleVisible = ((await page.locator(".title-name").textContent()) ?? "").includes(TITLE_TEXT);
    } catch {
      onlineTitleVisible = false;
    }
    report.checks.onlineTitleVisible = onlineTitleVisible;
    if (!onlineTitleVisible) problem("在线加载时标题页未渲染出“灰烬誓约”");

    // ---- 4. Service Worker：ready / active / controller ----
    const swInfo = await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) return { supported: false };
      const withTimeout = (promise, ms, label) =>
        Promise.race([
          promise,
          new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} 超时（${ms}ms）`)), ms)),
        ]);
      const registration = await withTimeout(navigator.serviceWorker.ready, 30000, "serviceWorker.ready");
      let controller = navigator.serviceWorker.controller?.scriptURL ?? null;
      if (!controller) {
        controller = await withTimeout(
          new Promise((resolve) => {
            navigator.serviceWorker.addEventListener(
              "controllerchange",
              () => resolve(navigator.serviceWorker.controller?.scriptURL ?? null),
              { once: true },
            );
          }),
          5000,
          "controllerchange",
        );
      }
      return {
        supported: true,
        scope: registration.scope,
        active: registration.active?.scriptURL ?? null,
        installing: registration.installing?.scriptURL ?? null,
        waiting: registration.waiting?.scriptURL ?? null,
        controller,
      };
    }).catch((error) => ({ supported: true, error: String(error?.message ?? error) }));
    report.details.serviceWorker = swInfo;

    const swOk =
      swInfo?.supported === true &&
      !swInfo.error &&
      typeof swInfo.active === "string" &&
      swInfo.active.endsWith("/sw.js") &&
      swInfo.scope === `${origin}/` &&
      typeof swInfo.controller === "string" &&
      swInfo.controller.endsWith("/sw.js");
    report.checks.serviceWorker = swOk;
    if (!swOk) problem(`Service Worker 未就绪（${JSON.stringify(swInfo)}）`);

    // ---- 4b. Chromium 可安装性（CDP）：Playwright 默认无痕上下文只会报 in-incognito，其余错误视为失败 ----
    let installability = { supported: false, errors: [], error: null };
    try {
      const cdp = await context.newCDPSession(page);
      const installabilityResult = await cdp.send("Page.getInstallabilityErrors");
      installability = { supported: true, errors: installabilityResult?.installabilityErrors ?? [], error: null };
      await cdp.detach().catch(() => {});
    } catch (error) {
      installability = { supported: false, errors: [], error: String(error?.message ?? error) };
    }
    report.details.installability = installability;
    if (installability.supported) {
      const blockingErrors = installability.errors.filter((entry) => entry.errorId !== "in-incognito");
      report.checks.installable = blockingErrors.length === 0;
      if (blockingErrors.length > 0) {
        problem(`Chromium 可安装性检查未通过：${blockingErrors.map((entry) => entry.errorId).join(", ")}`);
      }
    } else {
      report.checks.installable = null;
    }

    // ---- 5. manifest link / 字段 / 图标 ----
    const manifestLink = await page.evaluate(() => {
      const link = document.querySelector('link[rel~="manifest"]');
      return link ? { href: link.getAttribute("href"), absoluteHref: link.href } : null;
    });
    report.checks.manifestLink = manifestLink;
    if (!manifestLink || !manifestLink.href) problem('页面缺少 <link rel="manifest">');

    const appleLink = await page.evaluate(() => {
      const link = document.querySelector('link[rel="apple-touch-icon"]');
      return link ? { href: link.getAttribute("href"), absoluteHref: link.href } : null;
    });
    report.checks.appleTouchIconLink = appleLink;
    if (!appleLink || !appleLink.href) problem("页面缺少 <link rel=\"apple-touch-icon\">");

    if (manifestLink?.href) {
      let manifest = null;
      let manifestUrl = null;
      try {
        manifestUrl = new URL(manifestLink.absoluteHref ?? manifestLink.href, `${baseUrl}/`).href;
        const { response, buffer } = await fetchWithTimeout(manifestUrl);
        report.details.manifest = {
          url: manifestUrl,
          status: response.status,
          contentType: response.headers.get("content-type"),
          bytes: buffer.length,
        };
        if (response.status !== 200) problem(`manifest 获取失败：HTTP ${response.status}（${manifestUrl}）`);
        else manifest = JSON.parse(buffer.toString("utf8"));
      } catch (error) {
        problem(`manifest 获取或解析失败：${String(error?.message ?? error)}`);
      }

      if (manifest) {
        const manifestProblems = validateManifest(manifest, manifestUrl);
        for (const message of manifestProblems) problem(message);
        report.details.manifest.parsed = {
          name: manifest.name,
          short_name: manifest.short_name,
          description: manifest.description,
          lang: manifest.lang,
          start_url: manifest.start_url,
          scope: manifest.scope,
          display: manifest.display,
          background_color: manifest.background_color,
          theme_color: manifest.theme_color,
          iconCount: Array.isArray(manifest.icons) ? manifest.icons.length : 0,
        };

        const iconResults = [];
        for (const icon of Array.isArray(manifest.icons) ? manifest.icons : []) {
          iconResults.push(await inspectIcon(icon, manifestUrl));
        }
        report.details.icons = iconResults;
        const requiredAny = ["192x192", "512x512"].every((size) =>
          iconResults.some(
            (icon) =>
              icon.ok &&
              parseSizes(icon.sizes).some((parsed) => parsed.token === size) &&
              purposeList(icon.purpose).includes("any"),
          ),
        );
        const requiredMaskable = ["192x192", "512x512"].every((size) =>
          iconResults.some(
            (icon) =>
              icon.ok &&
              parseSizes(icon.sizes).some((parsed) => parsed.token === size) &&
              purposeList(icon.purpose).includes("maskable"),
          ),
        );
        report.checks.manifestIconAny = requiredAny;
        report.checks.manifestIconMaskable = requiredMaskable;
        if (!requiredAny) problem("manifest 中 192/512 的 any 图标未全部通过校验（存在性 / 200 / PNG 尺寸）");
        if (!requiredMaskable) problem("manifest 中 192/512 的 maskable 图标未全部通过校验（存在性 / 200 / PNG 尺寸）");
        const failedIcons = iconResults.filter((icon) => !icon.ok);
        for (const icon of failedIcons) {
          problem(`图标校验失败：${icon.src ?? "(missing src)"} → ${icon.error ?? "unknown"}`);
        }
      }
    }

    if (appleLink?.href) {
      try {
        const appleUrl = new URL(appleLink.absoluteHref ?? appleLink.href, `${baseUrl}/`).href;
        const { response, buffer } = await fetchWithTimeout(appleUrl);
        const png = parsePng(buffer);
        const appleOk = response.status === 200 && png.isPng && png.width === 180 && png.height === 180;
        report.details.appleTouchIcon = {
          url: appleUrl,
          status: response.status,
          actual: png.isPng ? `${png.width}x${png.height}` : null,
          bytes: png.bytes,
          ok: appleOk,
        };
        report.checks.appleTouchIcon = appleOk;
        if (!appleOk) problem(`apple-touch-icon 校验失败：HTTP ${response.status}，尺寸 ${report.details.appleTouchIcon.actual}`);
      } catch (error) {
        problem(`apple-touch-icon 获取失败：${String(error?.message ?? error)}`);
      }
    }

    // ---- 6. 等待首访资源预热，再记录缓存概况（信息项，不作为失败条件） ----
    await page.waitForTimeout(1800);
    const cacheSummary = await page.evaluate(async () => {
      const keys = await caches.keys();
      const summary = {};
      for (const key of keys) {
        const cache = await caches.open(key);
        const requests = await cache.keys();
        const paths = requests.map((request) => new URL(request.url).pathname);
        summary[key] = {
          count: paths.length,
          hasIndexHtml: paths.includes("/index.html"),
          hasRoot: paths.includes("/"),
          hasEntryJs: paths.some((path) => /^\/assets\/index-.*\.js$/.test(path)),
          hasEntryCss: paths.some((path) => /^\/assets\/index-.*\.css$/.test(path)),
          hasManifest: paths.includes("/manifest.webmanifest"),
          hasIcons: paths.filter((path) => path.startsWith("/icons/")).length,
          hasUi: paths.filter((path) => path.startsWith("/ui/")).length,
          hasFonts: paths.filter((path) => path.endsWith(".woff2") || path.endsWith(".woff")).length,
          hasPwaIcons: paths.filter((path) => path.startsWith("/pwa-icons/")).length,
        };
      }
      return summary;
    }).catch(() => null);
    report.details.cacheSummary = cacheSummary;
    const shellCache = cacheSummary
      ? Object.values(cacheSummary).find((entry) => entry.hasIndexHtml && entry.hasEntryJs && entry.hasEntryCss)
      : null;
    report.checks.shellPrecached = Boolean(shellCache);
    if (!shellCache) problem("未找到包含 /index.html 与入口 JS/CSS 的预缓存外壳缓存");

    // ---- 7. 断网并重新加载，验证标题页仍可渲染 ----
    phase = "offline";
    await context.setOffline(true);
    report.checks.offline = true;

    const offlineReload = { reloaded: false, reloadError: null };
    try {
      await page.reload({ waitUntil: "domcontentloaded", timeout: 15000 });
      offlineReload.reloaded = true;
    } catch (error) {
      offlineReload.reloadError = String(error?.message ?? error);
    }

    let offlineTitleVisible = false;
    let offlineWaitError = null;
    try {
      await page.locator('[data-testid="title-screen"]').waitFor({ state: "visible", timeout: 8000 });
      await page.locator(".title-name").waitFor({ state: "visible", timeout: 4000 });
      offlineTitleVisible = true;
    } catch (error) {
      offlineWaitError = String(error?.message ?? error);
    }

    const offlineState = await page
      .evaluate(() => ({
        online: navigator.onLine,
        controller: navigator.serviceWorker?.controller?.scriptURL ?? null,
        titleScreen: Boolean(document.querySelector('[data-testid="title-screen"]')),
        heading: document.querySelector(".title-name")?.textContent?.trim() ?? "",
        documentTitle: document.title,
        startButton: document.querySelector('[data-testid="start-run"]')?.textContent?.trim() ?? "",
        rootChildren: document.getElementById("root")?.childElementCount ?? 0,
      }))
      .catch((error) => ({ error: String(error?.message ?? error) }));

    const offlineOk =
      offlineTitleVisible &&
      offlineState?.titleScreen === true &&
      typeof offlineState.heading === "string" &&
      offlineState.heading.includes(TITLE_TEXT) &&
      typeof offlineState.documentTitle === "string" &&
      offlineState.documentTitle.includes(TITLE_TEXT);
    report.details.offlineReload = {
      offlineReload,
      offlineWaitError,
      state: offlineState,
    };
    report.checks.offlineTitleRendered = offlineOk;
    if (!offlineOk) {
      problem(
        `离线重新加载后标题页未正常渲染（reloadError=${offlineReload.reloadError}，waitError=${offlineWaitError}，state=${JSON.stringify(offlineState)}）`,
      );
    }

    // ---- 8. 离线深链导航：SW 对导航请求回退到 /index.html ----
    let deepLink = { ok: false, path: "/pwa-offline-fallback-check", error: null, heading: null };
    const deepPage = await context.newPage();
    try {
      await deepPage.goto(`${baseUrl}${deepLink.path}`, { waitUntil: "domcontentloaded", timeout: 15000 });
      await deepPage.locator(".title-name").waitFor({ state: "visible", timeout: 8000 });
      const heading = ((await deepPage.locator(".title-name").textContent()) ?? "").trim();
      deepLink.ok = heading.includes(TITLE_TEXT);
      deepLink.heading = heading;
      if (!deepLink.ok) deepLink.error = `标题文字不符：${heading}`;
    } catch (error) {
      deepLink.error = String(error?.message ?? error);
    } finally {
      await deepPage.close().catch(() => {});
    }
    report.details.offlineDeepLink = deepLink;
    report.checks.offlineNavigationFallback = deepLink.ok;
    if (!deepLink.ok) problem(`离线深链导航未回退到 /index.html：${deepLink.error}`);

    await context.setOffline(false);
    await context.close().catch(() => {});

    // ---- 9. PWA 更新提示：使用新的浏览器上下文（避免离线重载后的旧页面状态干扰） ----
    // 临时改 dist/sw.js 版本触发 waiting worker；新 SW 不再自动 skipWaiting，
    // 而是等待用户点击“立即更新”；点击后 controllerchange → 刷新 → 新版本缓存生效。
    const swPath = resolve("dist/sw.js");
    let originalSw = null;
    let updateContext = null;
    try {
      originalSw = readFileSync(swPath, "utf8");
      const versionMatch = /const VERSION = "([^"]+)";/.exec(originalSw);
      const nextVersion = `${versionMatch?.[1] ?? "test"}-update-test-${Date.now()}`;
      const updatedSw = originalSw.replace(/const VERSION = "[^"]+";/, `const VERSION = "${nextVersion}";`);
      if (updatedSw === originalSw) throw new Error("未能改写 dist/sw.js 的 VERSION（源码格式变化？）");

      updateContext = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
      const updatePage = await updateContext.newPage();
      const updatePageErrors = [];
      updatePage.on("pageerror", (error) => updatePageErrors.push(String(error)));
      await updatePage.goto(`${baseUrl}/`, { waitUntil: "load", timeout: 20000 });
      await updatePage.locator(".title-name").waitFor({ state: "visible", timeout: 15000 });
      const hasController = await updatePage.evaluate(async () => {
        const reg = await navigator.serviceWorker.ready;
        const start = Date.now();
        while (!navigator.serviceWorker.controller && Date.now() - start < 8000) {
          await new Promise((resolvePromise) => setTimeout(resolvePromise, 100));
        }
        return Boolean(navigator.serviceWorker.controller) && Boolean(reg.active);
      });
      if (!hasController) throw new Error("更新测试页面未获得 Service Worker controller");
      writeFileSync(swPath, updatedSw);

      const pageUpdate = await updatePage.evaluate(async () => {
        const reg = await navigator.serviceWorker.ready;
        await reg.update();
        const start = Date.now();
        while (Date.now() - start < 12000) {
          const banner = Boolean(document.querySelector('[data-testid="pwa-update-banner"]'));
          if (banner) {
            return { banner, waiting: Boolean(reg.waiting), controller: navigator.serviceWorker.controller?.scriptURL ?? null };
          }
          await new Promise((resolvePromise) => setTimeout(resolvePromise, 150));
        }
        return {
          banner: Boolean(document.querySelector('[data-testid="pwa-update-banner"]')),
          waiting: Boolean(reg.waiting),
          controller: navigator.serviceWorker.controller?.scriptURL ?? null,
        };
      });
      report.details.updatePrompt = pageUpdate;
      const updatePromptVisible = pageUpdate?.banner === true && pageUpdate?.waiting === true;
      report.checks.updatePrompt = updatePromptVisible;
      if (!updatePromptVisible) {
        problem(`新 Service Worker 未进入 waiting 或未出现更新提示条（${JSON.stringify(pageUpdate)}）`);
      }

      if (updatePromptVisible) {
        let reloaded = false;
        await Promise.all([
          updatePage
            .waitForNavigation({ waitUntil: "domcontentloaded", timeout: 12000 })
            .then(() => {
              reloaded = true;
            })
            .catch(() => {}),
          updatePage.click('[data-testid="pwa-update"]', { timeout: 8000 }).catch(() => {}),
        ]);
        await updatePage.waitForSelector('[data-testid="title-screen"]', { timeout: 10000 }).catch(() => {});
        await updatePage.waitForTimeout(400);
        const after = await updatePage
          .evaluate(async () => {
            const reg = await navigator.serviceWorker.ready;
            const keys = await caches.keys();
            return {
              banner: Boolean(document.querySelector('[data-testid="pwa-update-banner"]')),
              waiting: Boolean(reg.waiting),
              title: Boolean(document.querySelector('[data-testid="title-screen"]')),
              caches: keys,
            };
          })
          .catch((error) => ({ error: String(error?.message ?? error) }));
        report.details.updateAfter = { reloaded, ...after, pageErrors: updatePageErrors };
        const updateApplied =
          reloaded &&
          after.title === true &&
          after.banner === false &&
          after.waiting === false &&
          Array.isArray(after.caches) &&
          after.caches.some((key) => key.includes(nextVersion));
        report.checks.updateApplied = updateApplied;
        if (!updateApplied) {
          problem(`点击“立即更新”后未完成刷新/切换缓存（${JSON.stringify({ reloaded, ...after })}）`);
        }
      }
    } catch (error) {
      report.checks.updatePrompt = report.checks.updatePrompt ?? false;
      problem(`PWA 更新提示验证异常：${String(error?.message ?? error)}`);
    } finally {
      if (originalSw !== null) {
        try {
          writeFileSync(swPath, originalSw);
        } catch {
          // 恢复失败不应影响其他报告项；文件将在下次构建时重写
        }
      }
      await updateContext?.close().catch(() => {});
    }
  } catch (error) {
    problem(`验证过程出现异常：${String(error?.message ?? error)}`);
  } finally {
    await browser.close().catch(() => {});
  }
}

try {
  await main();
} catch (error) {
  problem(`未预期的异常：${String(error?.message ?? error)}`);
}

report.errors = problems;
report.ok = problems.length === 0;
// 控制台/请求错误仅作为诊断信息输出，不作为失败条件（离线时出现网络失败日志属正常现象）。
console.log(JSON.stringify(report, null, 2));
process.exitCode = report.ok ? 0 : 1;
