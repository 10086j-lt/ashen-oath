# release/ 原生包说明

> 本目录放 **Electron 桌面版**与 **Android APK** 的原生构建产物，全部可由源码重建（见 [维护与发布](../docs/维护与发布.md) 与 [平台打包说明](../docs/平台打包说明.md)）。本 README 已通过 `.gitignore` 的 `release/*` + `!release/README.md` 规则纳入版本管理；其余 exe/APK/win-unpacked 等产物属于生成/归档物，**不入版本管理**。
> 当前版本 **S33**。三个当前交付物（便携 ZIP 在 `artifacts/`）的**体积与 SHA-256** 以 [README 顶部](../README.md) 与 [第三十四开发块](../docs/progress/开发进度-第三十四开发块.md) 为准。
>
> **目录约定**：根目录只放**当前 S33** 的 exe/APK 与 `win-unpacked/`；历史原生包统一在 [`archive/`](archive/)（S18–S29 exe/APK + 早期未带 S 号 APK，共 23 个文件，约 1.6GB），不与当前包混放。

## 当前版本（S33）

| 产物 | 文件 | 说明 |
|---|---|---|
| Windows x64 便携版 | [Ashen-Oath-S33-0.1.0-win-x64-portable.exe](Ashen-Oath-S33-0.1.0-win-x64-portable.exe) | Electron 单文件 portable（约 123 MB 量级，实测以当轮为准）。直接双击运行；`requestExecutionLevel: user`。 |
| Android 调试包 | [Ashen-Oath-S33-android-debug.apk](Ashen-Oath-S33-android-debug.apk) | Capacitor Android `assembleDebug` 产物（约 18 MB 量级）。`com.ashenoath.game`，v2 **调试**签名。 |

- 命名由 `package.json` → `build.artifactName` 决定：`Ashen-Oath-S33-${version}-win-${arch}-portable.${ext}`（`version` 当前 `0.1.0`）；APK 按轮次手工命名为 `Ashen-Oath-S33-android-debug.apk`。
- 当前版本同时还有 Windows 便携**试玩 ZIP**：[artifacts/ashen-oath-s33-playtest-windows-portable.zip](../artifacts/ashen-oath-s33-playtest-windows-portable.zip)（见 [artifacts/README](../artifacts/README.md)）。
- 安装/使用：exe 无需安装；APK 可用 `adb install -r release\Ashen-Oath-S33-android-debug.apk` 或直接拷贝到 Android 设备安装。真机边界：S25 在一台 Android 17 真机上安装成功并冷启动 728ms（随后断连，未完成页面走查）；S26 在另一台 Android 16 真机上被系统 USB 安装限制拒绝（`INSTALL_FAILED_USER_RESTRICTED`）；完整真机交互/模拟器仍未验证，见 [artifacts/android-s26-device/README.md](../artifacts/android-s26-device/README.md)。

## `win-unpacked/` 与生成文件

| 路径 | 性质 | 说明 |
|---|---|---|
| `win-unpacked/` | 【生成】当前 Electron **目录版**（`npm run desktop:pack` 产出，`win-unpacked/Ashen Oath.exe` + 资源） | 用于完整自动化冒烟（`--exe "release/win-unpacked/Ashen Oath.exe"`）；可随时重新生成，可删除后重建，不要当成交付的单文件便携版。 |
| `.icon-ico/`、`builder-debug.yml` | 【生成】electron-builder 的工作文件/调试信息 | 可忽略，删除后下次构建会重建。 |
| `*.blockmap`、安装器等 | 【生成】若出现，属于可重建的构建副产物 | 同上。 |

> `win-unpacked/` 与当前源码/版本相关：如果最近一次 `desktop:pack` 之后又改过代码或升了 S 号，请重新 `npm run build` + `npm run desktop:pack`，不要用旧目录版做冒烟结论。

## 历史版本（保留作对照，不是当前版本）

| 版本 | Electron 便携版 | Android debug APK |
|---|---|---|
| S29 | `archive/Ashen-Oath-S29-0.1.0-win-x64-portable.exe` | `archive/Ashen-Oath-S29-android-debug.apk` |
| S28 | `archive/Ashen-Oath-S28-0.1.0-win-x64-portable.exe` | `archive/Ashen-Oath-S28-android-debug.apk` |
| S27 | `archive/Ashen-Oath-S27-0.1.0-win-x64-portable.exe` | `archive/Ashen-Oath-S27-android-debug.apk` |
| S26 | `archive/Ashen-Oath-S26-0.1.0-win-x64-portable.exe` | `archive/Ashen-Oath-S26-android-debug.apk` |
| S25 | `archive/Ashen-Oath-S25-0.1.0-win-x64-portable.exe` | `archive/Ashen-Oath-S25-android-debug.apk` |
| S24 | `archive/Ashen-Oath-S24-0.1.0-win-x64-portable.exe` | `archive/Ashen-Oath-S24-android-debug.apk` |
| S23 | `archive/Ashen-Oath-S23-0.1.0-win-x64-portable.exe` | `archive/Ashen-Oath-S23-android-debug.apk` |
| S22 | `archive/Ashen-Oath-S22-0.1.0-win-x64-portable.exe` | `archive/Ashen-Oath-S22-android-debug.apk` |
| S21 | `archive/Ashen-Oath-S21-0.1.0-win-x64-portable.exe` | `archive/Ashen-Oath-S21-android-debug.apk` |
| S20 | `archive/Ashen-Oath-S20-0.1.0-win-x64-portable.exe` | `archive/Ashen-Oath-S20-android-debug.apk` |
| S19 | `archive/Ashen-Oath-S19-0.1.0-win-x64-portable.exe` | —（未带 S 号的早期包见下） |
| S18 | `archive/Ashen-Oath-S18-0.1.0-win-x64-portable.exe` | — |

- **S18–S29 的 Electron portable 与 S20–S29 的 Android APK 保留**在 `release/archive/` 作历史对照；旧版冒烟记录在 `artifacts/archive/reports/electron-s18…s29/`、`artifacts/archive/reports/android-s19…s29/`。
- `archive/Ashen-Oath-android-debug.apk`（未带 S 号，约 17.6 MB）是 **S19 时期的早期 debug 包**，与 `artifacts/archive/reports/android-s19/Ashen-Oath-android-debug.apk` 为同一份，**不是当前版本**；保留作历史，不要误发。历史 APK 均与当时 `dist/` 对应，不要与新版本混用。
- 各历史版本的体积/SHA-256/冒烟结果见对应 `docs/progress/开发进度-第X开发块.md` 与 [README](../README.md) 的历史测试记录；不要按旧文档改当前 `package.json`。

## 未签名与调试声明

- **Electron（Windows）**：未做 Windows 代码签名，也没有自动更新/安装器升级；首次运行可能触发 SmartScreen 提示。macOS/Linux 的 electron-builder 配置存在但**未在对应系统实机构建**。
- **Android**：全部为 **debug 包**（Android Debug 证书、v2 调试签名），不是 release/AAB，不能上架；未做 release 签名与真机/模拟器运行验证（`adb devices` 历史为空）。完整发布需在 Android Studio 配置 release 签名/AAB 并真机测试。
- **iOS**：`ios/` 工程已生成但 Windows 上 SPM 符号链接同步失败，**没有 IPA**，需在 macOS 重建（见 [平台打包说明](../docs/平台打包说明.md)）。
- 便携试玩 ZIP 内的 `runtime/` 为随包分发的 Node 运行时（与仓库 Node 无关），仅用于双击启动本地静态服务器。

## 怎样重建

先读 [docs/维护与发布.md](../docs/维护与发布.md) 的“标准发布流程”和 [docs/平台打包说明.md](../docs/平台打包说明.md)（环境、安全边界、外置 JDK/SDK 路径）。最小步骤：

```powershell
# Electron 目录版 + 便携版
Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
npm run build
npm run desktop:pack        # → release/win-unpacked/Ashen Oath.exe（目录版，冒烟用）
npx electron-builder --win portable --config.electronDist=node_modules/electron/dist   # → release/Ashen-Oath-S<当前>-0.1.0-win-x64-portable.exe

# Android debug APK
npm run build
npm run cap:sync:android
. .\artifacts\android-s33\env.ps1     # 当前版本环境脚本；旧版在 artifacts\archive\reports\android-sXX\env.ps1，设置 JAVA_HOME/ANDROID_HOME 等
cd android; .\gradlew.bat assembleDebug --no-daemon --console=plain; cd ..
Copy-Item android\app\build\outputs\apk\debug\app-debug.apk release\Ashen-Oath-S<当前>-android-debug.apk -Force
```

- 构建后务必做冒烟与校验（`scripts/electron-smoke-test.mjs`、`apksigner verify`、`aapt2 dump badging`、APK 内 `assets/public` 与 `dist` 的 hash 对比），步骤见维护文档“产物校验”。
- 改名/升 S 号时同步 `package.json` 的 `artifactName` 与 `scripts/electron-smoke-test.mjs` 的输出目录 `artifacts/electron-s<当前>/`；`npm run doctor` 会检查版本一致性。
- 换机重建 Android 工具链：见 `artifacts/archive/reports/android-s19/report.md`（首次安装记录）与当前 `artifacts/android-s33/env.ps1`（环境变量脚本）。`npm run desktop:portable` 在能正常下载 Electron 时等价于带配置的 `electron-builder --win portable`；本机优先用上面的 `--config.electronDist=node_modules/electron/dist` 避免 GitHub 下载卡顿。
