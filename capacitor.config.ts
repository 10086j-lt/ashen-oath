import type { CapacitorConfig } from "@capacitor/cli";

/**
 * 《灰烬誓约 · Ashen Oath》Capacitor 配置（S18）。
 *
 * - webDir 指向 Vite 的生产构建目录 dist/；先 `npm run build`，再 `npx cap sync`。
 * - Android 使用 https 本地方案（https://localhost），与 PWA 的绝对路径资源、Service Worker 兼容。
 * - 不配置 server.url：正式包只加载打包进 App 的本地 web 资源，不加载远程内容。
 * - 修改本文件后需重新执行 `npx cap sync`，配置会写入原生工程的 assets/capacitor.config.json。
 */
const config: CapacitorConfig = {
  appId: "com.ashenoath.game",
  appName: "Ashen Oath",
  webDir: "dist",
  backgroundColor: "#120e0a",
  loggingBehavior: "debug",
  server: {
    androidScheme: "https",
    // 开发期真机热更新时才临时设置 server.url（例如 http://192.168.x.x:5173）；提交时保持注释。
    cleartext: false,
  },
  android: {
    backgroundColor: "#120e0a",
    allowMixedContent: false,
  },
  ios: {
    backgroundColor: "#120e0a",
    contentInset: "never",
  },
};

export default config;
