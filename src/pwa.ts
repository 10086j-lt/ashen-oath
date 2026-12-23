/**
 * PWA（可安装、离线可玩）注册入口。
 *
 * - 仅在生产构建（import.meta.env.PROD）注册 Service Worker；dev 模式完全跳过，避免缓存干扰 HMR。
 * - 首次在线加载时，把本次页面已加载的同源资源（字体、图标、贴图等）发给 SW 写入运行时缓存，
 *   弥补「首访时页面尚未被 SW 接管」导致的缓存缺口。
 * - 任何注册/缓存异常都只输出警告，不影响游戏本身运行。
 */
const SW_URL = "/sw.js";
const SW_SCOPE = "/";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;
let waitingRegistration: ServiceWorkerRegistration | null = null;
let updateAvailable = false;

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    const installEvent = event as BeforeInstallPromptEvent;
    installEvent.preventDefault();
    deferredInstallPrompt = installEvent;
    window.dispatchEvent(new Event("ashen-install-available"));
  });
  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    window.dispatchEvent(new Event("ashen-install-unavailable"));
  });
}

export function canInstallPwa(): boolean {
  return deferredInstallPrompt !== null;
}

export async function promptInstallPwa(): Promise<boolean> {
  const prompt = deferredInstallPrompt;
  if (!prompt) return false;
  deferredInstallPrompt = null;
  try {
    await prompt.prompt();
    const choice = await prompt.userChoice;
    window.dispatchEvent(new Event("ashen-install-unavailable"));
    return choice.outcome === "accepted";
  } catch {
    return false;
  }
}

export function isPwaUpdateAvailable(): boolean {
  return updateAvailable;
}

/** 提示“立即更新”后调用：让等待中的新 Service Worker 接管并刷新页面 */
export function applyPwaUpdate(): void {
  const waiting = waitingRegistration?.waiting;
  if (!waiting) return;
  let reloaded = false;
  const reload = () => {
    if (reloaded) return;
    reloaded = true;
    window.location.reload();
  };
  try {
    navigator.serviceWorker.addEventListener("controllerchange", reload, { once: true });
    waiting.postMessage({ type: "SKIP_WAITING" });
    window.setTimeout(reload, 1500);
  } catch {
    reload();
  }
}

function watchForUpdates(registration: ServiceWorkerRegistration): void {
  const notify = () => {
    if (updateAvailable) return;
    if (!navigator.serviceWorker.controller || !registration.waiting) return;
    waitingRegistration = registration;
    updateAvailable = true;
    window.dispatchEvent(new Event("ashen-update-available"));
  };
  notify();
  registration.addEventListener("updatefound", () => {
    const worker = registration.installing;
    if (!worker) return;
    worker.addEventListener("statechange", () => {
      if (worker.state === "installed" && navigator.serviceWorker.controller) {
        // 让浏览器先把新 worker 放进 registration.waiting，再通知 UI
        window.setTimeout(notify, 0);
      }
    });
  });
  // 在线时定期/回到页面时检查更新；失败静默忽略，不影响游戏。
  const check = () => {
    void registration.update().catch(() => {});
  };
  window.setInterval(check, 30 * 60 * 1000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") check();
  });
}

function whenLoaded(callback: () => void): void {
  if (document.readyState === "complete") callback();
  else window.addEventListener("load", callback, { once: true });
}

/** 收集当前页面已加载过的同源资源路径（不含跨域资源）。 */
function collectLoadedSameOriginUrls(): string[] {
  const urls = new Set<string>();
  try {
    const origin = window.location.origin;
    const entries = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
    for (const entry of entries) {
      let url: URL;
      try {
        url = new URL(entry.name, window.location.href);
      } catch {
        continue;
      }
      if (url.origin !== origin) continue;
      if (url.protocol !== "http:" && url.protocol !== "https:") continue;
      if (url.pathname === SW_URL) continue;
      urls.add(url.pathname + url.search);
    }
  } catch {
    // performance API 不可用：跳过预热，不影响游戏
  }
  return Array.from(urls);
}

function scheduleCacheWarmUp(registration: ServiceWorkerRegistration): void {
  const send = async () => {
    try {
      const ready = await navigator.serviceWorker.ready;
      const worker = ready.active ?? registration.active;
      if (!worker) return;
      const urls = collectLoadedSameOriginUrls();
      if (urls.length > 0) worker.postMessage({ type: "CACHE_URLS", urls });
    } catch {
      // 预热缓存失败不影响游戏运行
    }
  };

  const run = () => {
    // 留出一点时间让首屏字体/图片请求完成后再收集
    window.setTimeout(() => {
      void send();
    }, 1500);
  };

  whenLoaded(run);
}

function registerServiceWorker(): void {
  if (!import.meta.env.PROD) return;
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

  whenLoaded(() => {
    navigator.serviceWorker
      .register(SW_URL, { scope: SW_SCOPE })
      .then((registration) => {
        watchForUpdates(registration);
        scheduleCacheWarmUp(registration);
      })
      .catch((error) => {
        console.warn("[pwa] Service Worker 注册失败，离线功能不可用：", error);
      });
  });
}

registerServiceWorker();
