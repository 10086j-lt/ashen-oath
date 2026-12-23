// 《灰烬誓约》Electron 预加载脚本（sandbox: true）。
// 只暴露只读的桌面环境标记与一个查询版本号的 IPC，不向页面暴露 Node.js / 文件系统能力。
const { contextBridge, ipcRenderer } = require("electron");

try {
  contextBridge.exposeInMainWorld(
    "ashenDesktop",
    Object.freeze({
      isDesktop: true,
      platform: process.platform,
      /** 返回 { version, electron, chrome, platform }，全部由主进程提供。 */
      getAppInfo: () => ipcRenderer.invoke("ashen:app-info"),
    }),
  );
} catch (error) {
  // 预加载失败不应阻塞页面；主进程会把渲染进程的 console 输出转发到终端。
  console.warn("[ashen-desktop] 预加载脚本初始化失败：", error);
}
