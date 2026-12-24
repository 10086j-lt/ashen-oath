/* 灰烬誓约 · Ashen Oath — Service Worker
 *
 * 离线策略：
 *  - 安装时预缓存应用外壳（/、/index.html、manifest、PWA 图标），解析 index.html 后
 *    预缓存本次构建带 hash 的入口 JS/CSS；游戏内图标与 UI 贴图体积很小，也一并预缓存。
 *  - 同源 GET 静态资源：缓存优先（预缓存外壳 → 运行时缓存）→ 网络回退，网络成功写入运行时缓存。
 *  - 导航请求：缓存优先返回已缓存的外壳（离线回退到 /index.html），同时在后台校验
 *    /index.html 是否有更新；若有，先缓存新入口资源再替换外壳缓存，避免指向缺失的新 hash。
 *  - 非 GET、跨域（chrome-extension:// 等）、/sw.js 自身、Range 请求一律不拦截/不缓存。
 *  - 版本号变化后，激活阶段会删除所有旧版本缓存。
 *
 * 发布新版本时请递增 VERSION（当前策略下即使忘记递增，在线导航也会在后台自动更新外壳）。
 */
const CACHE_PREFIX = "ashen-oath-";
const VERSION = "v27";
const SHELL_CACHE = `${CACHE_PREFIX}shell-${VERSION}`;
const RUNTIME_CACHE = `${CACHE_PREFIX}runtime-${VERSION}`;
const EXPECTED_CACHES = new Set([SHELL_CACHE, RUNTIME_CACHE]);

const ROOT_URL = "/";
const SHELL_URL = "/index.html";

// Vite preview 会给静态资源返回 `Vary: Origin`，而带 crossorigin 的 module script / stylesheet
// 会携带 Origin 请求头，与 SW 预缓存时的请求头不同。静态资源与 Origin 无关，匹配时忽略 Vary。
const MATCH_OPTIONS = { ignoreVary: true };

// 应用外壳：必须全部成功，否则安装失败（保留旧 SW 继续工作）。
const SHELL_PRECACHE = [
  ROOT_URL,
  SHELL_URL,
  "/manifest.webmanifest",
  "/pwa-icons/icon-192.png",
  "/pwa-icons/icon-512.png",
  "/pwa-icons/icon-maskable-192.png",
  "/pwa-icons/icon-maskable-512.png",
  "/pwa-icons/apple-touch-icon.png",
];

// 游戏内图标（/icons/*.svg）与 UI 贴图（/ui/*.png）：尽力预缓存，保证离线时卡牌/界面图标齐全。
// 若后续新增图标文件，请同步补充到本列表（缺失只会导致该图标离线不可见，不影响安装）。
const GAME_ART_PRECACHE = [
  "/icons/angel-wings.svg",
  "/icons/anvil.svg",
  "/icons/anvil-impact.svg",
  "/icons/archer.svg",
  "/icons/black-knight-helm.svg",
  "/icons/bolt-spell-cast.svg",
  "/icons/bone-mace.svg",
  "/icons/bow-arrow.svg",
  "/icons/broad-dagger.svg",
  "/icons/broadsword.svg",
  "/icons/castle.svg",
  "/icons/castle-ruins.svg",
  "/icons/chalice-drops.svg",
  "/icons/cloak-dagger.svg",
  "/icons/concentration-orb.svg",
  "/icons/crossed-swords.svg",
  "/icons/cross-shield.svg",
  "/icons/crown-coin.svg",
  "/icons/cursed-star.svg",
  "/icons/dragon-orb.svg",
  "/icons/eye.svg",
  "/icons/fire-gem.svg",
  "/icons/fire-spell-cast.svg",
  "/icons/flame-claws.svg",
  "/icons/focused-lightning.svg",
  "/icons/gargoyle.svg",
  "/icons/gem-pendant.svg",
  "/icons/ghost.svg",
  "/icons/goblin.svg",
  "/icons/goblin-head.svg",
  "/icons/gold-stack.svg",
  "/icons/healing.svg",
  "/icons/healing-shield.svg",
  "/icons/health-potion.svg",
  "/icons/heart.svg",
  "/icons/heavy-lightning.svg",
  "/icons/holy-grail.svg",
  "/icons/holy-water.svg",
  "/icons/ice.svg",
  "/icons/ice-spell-cast.svg",
  "/icons/jeweled-chalice.svg",
  "/icons/knight-banner.svg",
  "/icons/lantern-flame.svg",
  "/icons/lightning-dome.svg",
  "/icons/magic-potion.svg",
  "/icons/mailed-fist.svg",
  "/icons/muscle-up.svg",
  "/icons/ogre.svg",
  "/icons/poison.svg",
  "/icons/poison-bottle.svg",
  "/icons/rat.svg",
  "/icons/regeneration.svg",
  "/icons/resting-vampire.svg",
  "/icons/ringing-bell.svg",
  "/icons/rock-golem.svg",
  "/icons/rogue.svg",
  "/icons/round-potion.svg",
  "/icons/rune-stone.svg",
  "/icons/rune-sword.svg",
  "/icons/scroll-unfurled.svg",
  "/icons/shambling-zombie.svg",
  "/icons/shield-bash.svg",
  "/icons/skeleton-inside.svg",
  "/icons/slime.svg",
  "/icons/spiked-dragon-head.svg",
  "/icons/swordman.svg",
  "/icons/swordwoman.svg",
  "/icons/tattered-banner.svg",
  "/icons/thorn-helix.svg",
  "/icons/tied-scroll.svg",
  "/icons/troll.svg",
  "/icons/vampire-dracula.svg",
  "/icons/werewolf.svg",
  "/icons/witch-face.svg",
  "/icons/wizard-face.svg",
  "/icons/wolf-head.svg",
  "/icons/wolf-trap.svg",
  "/ui/button_beige.png",
  "/ui/button_brown.png",
  "/ui/button_grey.png",
  "/ui/panel_brown.png",
  "/ui/panelInset_brown.png",
  "/ui/progress_border.png",
  "/ui/progress_red.png",
];

/* -------------------------------------------------------------------------- */
/* 安装：预缓存应用外壳 + 本次构建的 hash 入口资源 + 游戏图标/UI               */
/* -------------------------------------------------------------------------- */

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);

      // 1) 核心外壳（绕过 HTTP 缓存，确保拿到本次部署版本）
      await cache.addAll(SHELL_PRECACHE.map((url) => new Request(url, { cache: "reload" })));

      // 2) 从 index.html 解析入口 JS/CSS（/assets/index-<hash>.js|css 等）并强制缓存
      const shellResponse = await cache.match(SHELL_URL, MATCH_OPTIONS);
      if (shellResponse) {
        const html = await shellResponse.text();
        const assets = extractBuildAssets(html);
        await Promise.all(
          assets.map(async (assetUrl) => {
            const response = await fetch(assetUrl, { cache: "reload" });
            if (!response || !response.ok) {
              throw new Error(`[sw] 预缓存入口资源失败：${assetUrl} (${response ? response.status : "no response"})`);
            }
            await cache.put(assetUrl, response);
          }),
        );
      }

      // 3) 游戏图标 / UI 贴图：尽力而为，个别失败不阻塞安装
      await Promise.allSettled(
        [
          ...GAME_ART_PRECACHE,
          "/audio/click.wav",
          "/audio/card.wav",
          "/audio/hit.ogg",
          "/audio/confirm.wav",
          "/audio/victory.wav",
          "/audio/defeat.wav",
          "/audio/coin.ogg",
        ].map(async (url) => {
          const hit = await cache.match(url, MATCH_OPTIONS);
          if (hit) return;
          const response = await fetch(url, { cache: "reload" });
          if (response && response.ok) await cache.put(url, response);
        }),
      );

    })(),
  );
});

/* -------------------------------------------------------------------------- */
/* 激活：清理旧版本缓存并立即接管页面                                          */
/* -------------------------------------------------------------------------- */

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && !EXPECTED_CACHES.has(key))
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

/* -------------------------------------------------------------------------- */
/* 拦截：仅同源 GET；导航走外壳回退，其余静态资源缓存优先                       */
/* -------------------------------------------------------------------------- */

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return; // 非 GET 不拦截、不缓存

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return; // 跨域请求（chrome-extension:// 等）直接放行
  if (url.pathname === "/sw.js") return; // Service Worker 脚本自身始终走网络
  if (request.headers.has("range")) return; // Range 请求交给浏览器/网络

  if (request.mode === "navigate") {
    event.respondWith(handleNavigate(request));
    event.waitUntil(revalidateShell());
    return;
  }

  event.respondWith(handleAsset(request));
});

/* -------------------------------------------------------------------------- */
/* 导航请求：缓存优先（离线回退 /index.html）                                   */
/* -------------------------------------------------------------------------- */

async function handleNavigate(request) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = (await cache.match(SHELL_URL, MATCH_OPTIONS)) || (await cache.match(ROOT_URL, MATCH_OPTIONS));
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response && response.ok) {
      const forShell = response.clone();
      const forRoot = response.clone();
      await cache.put(SHELL_URL, forShell);
      await cache.put(ROOT_URL, forRoot);
    }
    return response;
  } catch {
    return offlineFallback();
  }
}

/**
 * 后台校验外壳是否有更新：仅当 /index.html 内容变化时，先缓存新的入口资源，再替换外壳缓存。
 * 在线时保证下次打开拿到最新版本；离线时静默保留现有缓存。
 */
async function revalidateShell() {
  try {
    const response = await fetch(SHELL_URL, { cache: "no-cache" });
    if (!response || !response.ok || response.status !== 200) return;

    const html = await response.clone().text();
    const cache = await caches.open(SHELL_CACHE);
    const current = await cache.match(SHELL_URL, MATCH_OPTIONS);
    if (current && (await current.text()) === html) return;

    // 先缓存新的 hashed 入口，再原子替换外壳，避免出现“新 index 指向未缓存资源”的窗口
    const assets = extractBuildAssets(html);
    await Promise.allSettled(
      assets.map(async (assetUrl) => {
        if (await cache.match(assetUrl, MATCH_OPTIONS)) return;
        const assetResponse = await fetch(assetUrl, { cache: "reload" });
        if (assetResponse && assetResponse.ok) await cache.put(assetUrl, assetResponse);
      }),
    );
    await cache.put(SHELL_URL, response.clone());
    await cache.put(ROOT_URL, response.clone());
  } catch {
    // 离线或网络异常：保留已有外壳缓存
  }
}

/* -------------------------------------------------------------------------- */
/* 其他同源 GET：缓存优先 → 网络回退，成功响应写入运行时缓存                    */
/* -------------------------------------------------------------------------- */

async function handleAsset(request) {
  const shell = await caches.open(SHELL_CACHE);
  const shellHit = await shell.match(request, MATCH_OPTIONS);
  if (shellHit) return shellHit;

  const runtime = await caches.open(RUNTIME_CACHE);
  const runtimeHit = await runtime.match(request, MATCH_OPTIONS);
  if (runtimeHit) return runtimeHit;

  try {
    const response = await fetch(request);
    if (response && response.ok && response.status === 200) {
      await runtime.put(request, response.clone());
    }
    return response;
  } catch {
    return Response.error();
  }
}

/* -------------------------------------------------------------------------- */
/* 页面预热：把首访时已加载的资源（字体、图片等）补写入运行时缓存                 */
/* -------------------------------------------------------------------------- */

self.addEventListener("message", (event) => {
  const data = event.data;
  if (data && data.type === "SKIP_WAITING") {
    event.waitUntil(self.skipWaiting());
    return;
  }
  if (!data || data.type !== "CACHE_URLS" || !Array.isArray(data.urls)) return;
  event.waitUntil(warmRuntimeCache(data.urls));
});

async function warmRuntimeCache(urls) {
  const runtime = await caches.open(RUNTIME_CACHE);
  const shell = await caches.open(SHELL_CACHE);
  await Promise.allSettled(
    urls.slice(0, 200).map(async (raw) => {
      if (typeof raw !== "string") return;
      let url;
      try {
        url = new URL(raw, self.location.origin);
      } catch {
        return;
      }
      if (url.origin !== self.location.origin) return; // 只缓存同源资源
      if (url.pathname === "/sw.js") return;
      const key = url.pathname + url.search;
      if ((await runtime.match(key, MATCH_OPTIONS)) || (await shell.match(key, MATCH_OPTIONS))) return;
      const response = await fetch(key);
      if (response && response.ok && response.status === 200) {
        await runtime.put(key, response);
      }
    }),
  );
}

/* -------------------------------------------------------------------------- */
/* 工具函数                                                                    */
/* -------------------------------------------------------------------------- */

/** 从 index.html 中提取本次构建的入口 JS/CSS（Vite 产物位于 /assets/ 且带内容 hash）。 */
function extractBuildAssets(html) {
  const urls = new Set();
  const re = /(?:src|href)\s*=\s*["']([^"']+)["']/gi;
  let match;
  while ((match = re.exec(html))) {
    const raw = match[1].trim();
    if (!raw || raw.startsWith("data:") || raw.startsWith("blob:") || raw.startsWith("//")) continue;
    let url;
    try {
      url = new URL(raw, self.location.origin);
    } catch {
      continue;
    }
    if (url.origin !== self.location.origin) continue;
    const path = url.pathname;
    if (path === "/sw.js" || path === "/manifest.webmanifest") continue;
    if (path.startsWith("/assets/") || /\.(?:js|mjs|css)$/i.test(path)) {
      urls.add(path + url.search);
    }
  }
  return Array.from(urls);
}

/** 连外壳缓存都不存在时的最后兜底页（正常离线场景不会走到这里）。 */
function offlineFallback() {
  const html = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>灰烬誓约 · 离线</title>
    <style>
      html, body { margin: 0; min-height: 100%; background: #100c08; color: #e9dcc0; font-family: "Noto Serif SC", "Songti SC", "SimSun", serif; }
      main { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 24px; text-align: center; }
      h1 { margin: 0; color: #e8c677; font-size: 40px; letter-spacing: 0.12em; }
      p { margin: 0; max-width: 30em; line-height: 1.8; color: #a08e6b; }
    </style>
  </head>
  <body>
    <main>
      <h1>灰烬誓约</h1>
      <p>当前处于离线状态，且本机尚未缓存游戏外壳。请联网打开一次游戏后再离线游玩。</p>
    </main>
  </body>
</html>`;
  return new Response(html, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
