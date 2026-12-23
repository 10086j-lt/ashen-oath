"use strict";

/**
 * 《灰烬誓约 · Ashen Oath》Electron 主进程。
 *
 * 加载方式（二选一）：
 *  - 默认：内置零依赖静态服务器监听 127.0.0.1 的随机端口（port 0），从包内 dist/ 提供文件。
 *    游戏构建使用绝对路径（/assets/...、/audio/...、/pwa-icons/...），因此不能直接用 file:// 打开。
 *  - 开发：显式设置环境变量 ASHEN_DEV_URL=http://127.0.0.1:5173 时改为加载 Vite 开发服务器。
 *
 * 安全基线：contextIsolation + sandbox + 无 nodeIntegration；不加载任何远程内容；
 * 拦截 window.open / 外部导航 / webview / 下载 / 权限请求；证书错误一律拒绝。
 */

const { app, BrowserWindow, Menu, dialog, ipcMain, session } = require("electron");
const http = require("node:http");
const fs = require("node:fs");
const fsp = fs.promises;
const path = require("node:path");

const APP_ID = "com.ashenoath.game";
const APP_TITLE = "灰烬誓约 · Ashen Oath";
const BACKGROUND_COLOR = "#120e0a";
const WINDOW_DEFAULTS = Object.freeze({
  width: 1280,
  height: 800,
  minWidth: 1024,
  minHeight: 700,
});
const DEV_RETRY_LIMIT = 20;
const DEV_RETRY_DELAY_MS = 1000;

/** 内置静态服务器的 MIME 表（参考 artifacts/ashen-oath-s18-playtest-portable/serve.mjs，并补齐常见资源）。 */
const MIME_TYPES = Object.freeze({
  ".html": "text/html; charset=utf-8",
  ".htm": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".oga": "audio/ogg",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".txt": "text/plain; charset=utf-8",
});

/** @type {BrowserWindow | null} */
let mainWindow = null;
/** @type {{ port: number, close: () => Promise<void> } | null} */
let staticServer = null;
/** @type {URL | null} */
let devUrl = null;
/** 当前允许加载的页面来源（静态服务器或开发服务器）。 */
let appOrigin = null;
const allowedOrigins = new Set();
const allowedSocketOrigins = new Set();
let appInfoHandlerRegistered = false;

function log(...args) {
  console.log("[ashen-desktop]", ...args);
}

function logError(...args) {
  console.error("[ashen-desktop]", ...args);
}

// ---------------------------------------------------------------------------
// 内置静态服务器（仅 127.0.0.1、随机端口、GET/HEAD、防目录穿越、SPA 回退）
// ---------------------------------------------------------------------------

async function statOrNull(filePath) {
  try {
    return await fsp.stat(filePath);
  } catch {
    return null;
  }
}

/**
 * @param {string} rootDir 打包后的 dist 目录（可以在 app.asar 内，Electron 已修补 fs）。
 * @returns {Promise<{ port: number, close: () => Promise<void> }>}
 */
function createStaticServer(rootDir) {
  const root = path.resolve(rootDir);
  let serverPort = 0;

  const server = http.createServer((request, response) => {
    handleStaticRequest(root, serverPort, request, response).catch((error) => {
      logError("静态资源服务异常：", error);
      try {
        if (!response.headersSent) {
          response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
        }
        response.end("Internal Server Error");
      } catch {
        /* 连接可能已断开 */
      }
    });
  });

  return new Promise((resolve, reject) => {
    const onStartupError = (error) => reject(error);
    server.once("error", onStartupError);
    server.listen(0, "127.0.0.1", () => {
      server.removeListener("error", onStartupError);
      server.on("error", (error) => logError("静态服务器错误：", error));
      serverPort = server.address().port;
      resolve({
        port: serverPort,
        close() {
          return new Promise((resolveClose) => {
            try {
              server.closeIdleConnections?.();
              server.closeAllConnections?.();
            } catch {
              /* 忽略 */
            }
            server.close(() => resolveClose());
          });
        },
      });
    });
  });
}

/**
 * @param {string} root
 * @param {number} port
 * @param {http.IncomingMessage} request
 * @param {http.ServerResponse} response
 */
async function handleStaticRequest(root, port, request, response) {
  const expectedHost = `127.0.0.1:${port}`;
  const remoteAddress = request.socket.remoteAddress || "";
  const fromLoopback =
    remoteAddress === "127.0.0.1" ||
    remoteAddress === "::ffff:127.0.0.1" ||
    remoteAddress === "::1";

  // 只接受本机回环连接 + 精确 Host，防止 DNS rebinding / 跨源读取。
  if (!fromLoopback || (request.headers.host || "") !== expectedHost) {
    response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Forbidden");
    return;
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { "Content-Type": "text/plain; charset=utf-8", Allow: "GET, HEAD" });
    response.end("Method Not Allowed");
    return;
  }

  let pathname;
  try {
    const url = new URL(request.url || "/", `http://${expectedHost}`);
    pathname = decodeURIComponent(url.pathname);
  } catch {
    response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Bad Request");
    return;
  }
  if (pathname.includes("\0")) {
    response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Bad Request");
    return;
  }

  const relativePath = pathname === "/" ? "/index.html" : pathname;
  let target = path.resolve(root, "." + relativePath);
  if (target !== root && !target.startsWith(root + path.sep)) {
    response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Forbidden");
    return;
  }

  let info = await statOrNull(target);
  if (info && info.isDirectory()) {
    target = path.join(target, "index.html");
    info = await statOrNull(target);
  }

  // SPA：无扩展名的未知路径回退到 index.html；缺失的 .js/.css/.png 等静态资源返回 404。
  if (!info || !info.isFile()) {
    const hasExtension = path.posix.extname(pathname) !== "";
    if (!hasExtension) {
      target = path.join(root, "index.html");
      info = await statOrNull(target);
    }
    if (!info || !info.isFile()) {
      response.writeHead(404, {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      });
      response.end("Not Found");
      return;
    }
  }

  const body = await fsp.readFile(target);
  response.writeHead(200, {
    "Content-Type": MIME_TYPES[path.extname(target).toLowerCase()] || "application/octet-stream",
    "Content-Length": String(body.byteLength),
    // 桌面端不需要 HTTP 缓存；Service Worker 的缓存逻辑自管。
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  });
  response.end(request.method === "HEAD" ? undefined : body);
}

// ---------------------------------------------------------------------------
// 来源白名单
// ---------------------------------------------------------------------------

/**
 * 解析 ASHEN_DEV_URL。只有显式设置且指向本机 http(s) 时才生效，避免误加载远程页面。
 * @returns {URL | null}
 */
function resolveDevUrl() {
  const raw = (process.env.ASHEN_DEV_URL || "").trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    const localHosts = new Set(["127.0.0.1", "localhost", "[::1]", "::1"]);
    if ((url.protocol !== "http:" && url.protocol !== "https:") || !localHosts.has(url.hostname)) {
      logError(`已忽略 ASHEN_DEV_URL（只允许本机 http/https 开发服务器）：${raw}`);
      return null;
    }
    return url;
  } catch {
    logError(`已忽略无法解析的 ASHEN_DEV_URL：${raw}`);
    return null;
  }
}

function isAllowedPageUrl(rawUrl) {
  if (rawUrl === "about:blank") return true;
  try {
    const url = new URL(rawUrl);
    return (url.protocol === "http:" || url.protocol === "https:") && allowedOrigins.has(url.origin);
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// 会话级防护
// ---------------------------------------------------------------------------

function installSessionGuards() {
  const ses = session.defaultSession;

  // 不授予任何网页权限（摄像头、麦克风、通知、地理位置、剪贴板读取等一律拒绝）。
  ses.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false));
  ses.setPermissionCheckHandler(() => false);
  ses.setDevicePermissionHandler(() => false);

  // 不允许网页触发下载。
  ses.on("will-download", (event) => {
    event.preventDefault();
    log("已拦截下载请求。");
  });
}

/** 仅放行当前页面来源（及其开发模式 WebSocket）的请求，其他 http(s)/ws(s) 请求一律取消。 */
function installNetworkPolicy() {
  const filter = { urls: ["http://*/*", "https://*/*", "ws://*/*", "wss://*/*"] };
  session.defaultSession.webRequest.onBeforeRequest(filter, (details, callback) => {
    let url;
    try {
      url = new URL(details.url);
    } catch {
      callback({ cancel: true });
      return;
    }
    const isSocket = url.protocol === "ws:" || url.protocol === "wss:";
    const allowed = isSocket ? allowedSocketOrigins.has(url.origin) : allowedOrigins.has(url.origin);
    if (!allowed) {
      log(`已拦截非本地请求：${details.url}`);
      callback({ cancel: true });
      return;
    }
    callback({});
  });
}

/** 拦截所有窗口/框架的窗口打开与外部导航；不自动调用 shell.openExternal。 */
function installWebContentsGuards() {
  app.on("web-contents-created", (_event, contents) => {
    const blockNavigation = (details) => {
      const url = details && typeof details.url === "string" ? details.url : "";
      if (!isAllowedPageUrl(url)) {
        details.preventDefault();
        log(`已拦截页面导航：${url || "(unknown)"}`);
      }
    };

    contents.on("will-navigate", blockNavigation);
    contents.on("will-frame-navigate", blockNavigation);
    contents.on("will-redirect", blockNavigation);

    contents.on("will-attach-webview", (event) => {
      event.preventDefault();
      log("已拦截 webview 挂载请求。");
    });

    contents.setWindowOpenHandler(({ url }) => {
      // 不新建窗口、不加载远程内容；外部链接也不会被自动交给系统浏览器打开。
      log(`已拦截新窗口请求：${url}`);
      return { action: "deny" };
    });
  });
}

// ---------------------------------------------------------------------------
// 菜单 / 窗口
// ---------------------------------------------------------------------------

function configureMenu() {
  if (process.platform === "darwin") {
    // macOS 需要最小菜单以保留 Cmd+Q / 复制粘贴等标准快捷键。
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([
        {
          label: app.name,
          submenu: [
            { role: "about" },
            { type: "separator" },
            { role: "hide" },
            { role: "hideOthers" },
            { role: "unhide" },
            { type: "separator" },
            { role: "quit" },
          ],
        },
        {
          label: "编辑",
          submenu: [
            { role: "undo" },
            { role: "redo" },
            { type: "separator" },
            { role: "cut" },
            { role: "copy" },
            { role: "paste" },
            { role: "selectAll" },
          ],
        },
        {
          label: "窗口",
          submenu: [{ role: "minimize" }, { role: "zoom" }, { type: "separator" }, { role: "front" }],
        },
      ]),
    );
  } else {
    // Windows / Linux：完全去掉菜单栏（autoHideMenuBar 兜底）。
    Menu.setApplicationMenu(null);
  }
}

function createWindow() {
  if (!appOrigin) return null;

  const iconPath = path.join(app.getAppPath(), "dist", "pwa-icons", "icon-512.png");
  const isDev = Boolean(devUrl);

  mainWindow = new BrowserWindow({
    ...WINDOW_DEFAULTS,
    title: APP_TITLE,
    backgroundColor: BACKGROUND_COLOR,
    show: false,
    autoHideMenuBar: true,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      nodeIntegrationInWorker: false,
      nodeIntegrationInSubFrames: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
      spellcheck: false,
      // 打包后的正式版关闭 DevTools；开发模式或显式 ASHEN_DEV_URL 时保留，便于排查。
      devTools: isDev || !app.isPackaged,
    },
  });

  // 页面 <title> 与产品标题一致；若未来页面改写标题，这里保持桌面窗口标题稳定。
  mainWindow.on("page-title-updated", (event) => event.preventDefault());
  mainWindow.once("ready-to-show", () => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.show();
  });
  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  const targetUrl = isDev ? devUrl.href : `${appOrigin}/`;
  let retryCount = 0;

  mainWindow.webContents.on(
    "did-fail-load",
    (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
      if (!isMainFrame || errorCode === -3) return; // -3 = ERR_ABORTED（正常导航被新导航打断）
      logError(`页面加载失败（${errorCode} ${errorDescription}）：${validatedURL}`);
      if (isDev && retryCount < DEV_RETRY_LIMIT) {
        retryCount += 1;
        setTimeout(() => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.loadURL(targetUrl).catch(() => {});
          }
        }, DEV_RETRY_DELAY_MS);
      }
    },
  );

  // 兜底：即使 ready-to-show 未触发，也不让窗口永远不可见。
  setTimeout(() => {
    if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isVisible()) mainWindow.show();
  }, 8000);

  // 开发模式 F12 切换 DevTools（打包正式版不注册）。
  if (isDev || !app.isPackaged) {
    mainWindow.webContents.on("before-input-event", (event, input) => {
      if (input.type === "keyDown" && input.key === "F12") {
        event.preventDefault();
        mainWindow?.webContents.toggleDevTools();
      }
    });
  }

  log(isDev ? `开发模式：加载 ${targetUrl}` : `加载本地构建：${targetUrl}`);
  mainWindow.loadURL(targetUrl).catch((error) => logError("loadURL 失败：", error));
  return mainWindow;
}

// ---------------------------------------------------------------------------
// 启动流程
// ---------------------------------------------------------------------------

async function startApplication() {
  app.setAppUserModelId(APP_ID);
  configureMenu();
  installSessionGuards();

  devUrl = resolveDevUrl();

  if (devUrl) {
    appOrigin = devUrl.origin;
    allowedOrigins.add(devUrl.origin);
    const socketProtocol = devUrl.protocol === "https:" ? "wss:" : "ws:";
    allowedSocketOrigins.add(`${socketProtocol}//${devUrl.host}`);
    log(`开发模式已启用（ASHEN_DEV_URL=${devUrl.href}），不启动内置静态服务器。`);
  } else {
    const distRoot = path.join(app.getAppPath(), "dist");
    if (!fs.existsSync(path.join(distRoot, "index.html"))) {
      dialog.showErrorBox(
        APP_TITLE,
        `未找到游戏构建产物：\n${path.join(distRoot, "index.html")}\n\n请先在项目根目录执行 npm run build，再启动桌面版。`,
      );
      app.quit();
      return;
    }

    // 每次启动使用随机端口，确保加载的永远是最新构建；同时清掉上次遗留的
    // Service Worker / Cache Storage（端口变化后旧缓存已无意义，避免磁盘累积）。
    // 注意：只清 serviceworkers / cachestorage，不触碰 localStorage 里的游戏存档。
    try {
      await session.defaultSession.clearStorageData({ storages: ["serviceworkers", "cachestorage"] });
    } catch (error) {
      log("清理旧 Service Worker 缓存失败（忽略）：", error);
    }

    staticServer = await createStaticServer(distRoot);
    appOrigin = `http://127.0.0.1:${staticServer.port}`;
    allowedOrigins.add(appOrigin);
    log(`内置静态服务器已启动：${appOrigin}（仅监听 127.0.0.1，随机端口）`);
  }

  if (!appInfoHandlerRegistered) {
    ipcMain.handle("ashen:app-info", () => ({
      version: app.getVersion(),
      electron: process.versions.electron,
      chrome: process.versions.chrome,
      platform: process.platform,
      packaged: app.isPackaged,
    }));
    appInfoHandlerRegistered = true;
  }

  installNetworkPolicy();
  installWebContentsGuards();
  createWindow();
}

// ---------------------------------------------------------------------------
// 应用生命周期（单实例、证书拒绝、正常退出）
// ---------------------------------------------------------------------------

const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    if (!mainWindow.isVisible()) mainWindow.show();
    mainWindow.focus();
  });

  // 证书错误默认拒绝（桌面版只加载本机 127.0.0.1；开发若用自签 https 也不会被放行）。
  app.on("certificate-error", (event, _webContents, _url, _error, _certificate, callback) => {
    event.preventDefault();
    callback(false);
  });

  app
    .whenReady()
    .then(startApplication)
    .catch((error) => {
      logError("启动失败：", error);
      dialog.showErrorBox(APP_TITLE, `桌面版启动失败：\n${String(error && error.stack ? error.stack : error)}`);
      app.quit();
    });

  app.on("activate", () => {
    // macOS：点击 Dock 图标且没有窗口时重建窗口（静态服务器保持运行）。
    if (app.isReady() && appOrigin && BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });

  app.on("window-all-closed", () => {
    // Windows / Linux：关闭窗口即退出；macOS 保持应用存活以便 activate 重建。
    if (process.platform !== "darwin") app.quit();
  });

  app.on("will-quit", () => {
    if (staticServer) {
      const server = staticServer;
      staticServer = null;
      server.close().catch(() => {});
    }
  });
}
