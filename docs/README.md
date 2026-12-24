# 《灰烬誓约》项目文档总入口

> **当前版本：S33（0.1.0）** · PWA SW `v31` · 单元测试 26 文件 / 247 测试
> S33 主题是**本地对局历史 + 试玩工具包**（旅途统计底部查看最近 20 局、复制种子、导出 JSON、两步清空；独立 localStorage，不改存档 v11/元进度）；同轮补齐试玩流程/8 题问卷/记录表，并完成 GitHub 仓库/CI 首次实跑全绿（含 workflow_dispatch 的 E2E+三条 map-run）。S30 已在 Android 16（API 36）模拟器完成完整一局（[Android模拟器走查-S30](Android模拟器走查-S30.md)）；S31 签名仍待证书。
> 交付物实际 SHA-256 与体积以 [README 顶部](../README.md) 与 [第三十四开发块](progress/开发进度-第三十四开发块.md) 为准（两者在同一轮发布中更新）；历史见 [CHANGELOG](../CHANGELOG.md)。

## 从这里开始

| 你现在想做什么 | 先读这个 |
|---|---|
| **先花一分钟看目录 / 找文件夹** | [START_HERE.md](../START_HERE.md)（顶层目录地图、看什么点哪里、更新落位规则） |
| 第一次接手、想改卡牌/敌人/事件/文案/UI | [开发指南](开发指南.md)（含 7 个照做配方与排查表） |
| 升版本、发新 S 包、跑发布门禁 | [维护与发布](维护与发布.md) |
| 找文件、搞清哪些能删/能生成/不能手改 | [项目结构](项目结构.md) |
| 总览已实现功能、当前验收数据、已知缺口与下一步 | [仓库 README](../README.md)（功能与验收的权威长文） |
| **规划未来 / 排优先级 / 定 1.0 门禁** | [项目未来规划](项目未来规划.md)（S33 基线、P0–P3 路线、后续工作包、6 个待拍板决策） |
| 打 Electron / Android / iOS 原生包 | [平台打包说明](平台打包说明.md) |
| 查设计规则（v1.0 定稿，暂停变更；只读） | [设计文档](#设计与设定只读-v10-定稿) |
| 看最近几轮做了什么 | [第三十四开发块](progress/开发进度-第三十四开发块.md) · [第三十三开发块](progress/开发进度-第三十三开发块.md) · [第三十二开发块](progress/开发进度-第三十二开发块.md) |
| 找试玩包 / 原生包 / 截图 / 平衡数据 | [artifacts/README](../artifacts/README.md) · [release/README](../release/README.md) |

## 工程指南

| 文档 | 说明 |
|---|---|
| [项目未来规划](项目未来规划.md) | 当前 S33 基线 → 1.0：可发布性（CI/真机/签名）、公平平衡与试玩、新手/可访问性/性能、1.1 内容候选；含优先级矩阵、发布门禁、风险与待决策项 |
| [开发指南](开发指南.md) | 环境启动、5 分钟代码地图、数据流、主题级联、常见修改配方、测试策略、常见坑与排查表 |
| [维护与发布](维护与发布.md) | 版本号地图、标准发布流程、产物校验、发布后整理、质量门禁表 |
| [项目结构](项目结构.md) | 目录树（`src/`、`scripts/`、`docs/`、`artifacts/`、`release/`、原生工程）与 `.gitignore` 策略 |
| [平台打包说明](平台打包说明.md) | Electron / Capacitor Android / iOS 的构建环境、命令、安全边界与已知限制 |
| [CONTRIBUTING](../CONTRIBUTING.md) | 根级贡献入口：改前 `doctor`、改后 `verify`、不得提交生成物、命名/i18n/testid 约束 |
| [Android模拟器走查-S30](Android模拟器走查-S30.md) | S30 模拟器证据：安装/冷启动/标题→地图→战斗→奖励→第一幕 Boss 奖励→第二幕→失败→最近对局；0 FATAL；明确真机边界 |\n| [试玩工具包](试玩工具包.md) | 主持人 15 分钟流程 + 8 题问卷 + 提示等级 + 记录表模板 CSV + 隐私/引用说明（S33） |\n| [开源资产清单](开源资产清单.md) | 字体、图标、音效等第三方素材来源与许可 |
| [开发方案](开发方案.md) | 第一开发块的技术架构与起点（历史文档） |

## 当前与最近进度

按开发块倒序排列。每一块都记录了改动文件、验证结果与残留问题，**排障时先看对应块的“改动文件/验证”表**。

| 开发块 | 版本 | 主题 |
|---|---|---|
| [第三十四开发块](progress/开发进度-第三十四开发块.md)（当前） | S33 | 本地对局历史（最近 20 局/复制种子/导出 JSON/清空）+ 试玩工具包；CI 首次全绿 |\n| [第三十三开发块](progress/开发进度-第三十三开发块.md) | S29 | 发布工程化：CI、Issue/试玩反馈模板、CHANGELOG、release manifest；S32 公平代理实验/96 种子确认 |
| [第三十二开发块](progress/开发进度-第三十二开发块.md) | S28 | 地图全图总览（只读缩放、返回路线、19 项 UI 回归） |
| [第三十一开发块](progress/开发进度-第三十一开发块.md) | S27 | 战斗特效完整/精简档位（设置持久化、粒子/震动降级）+ A19/A20 48 种子复核 |
| [第三十开发块](progress/开发进度-第三十开发块.md) | S26 | 地图遭遇情报、Boss 奖励进度提示、统计网格铺满、Android 真机部分验证 |
| [第二十九开发块](progress/开发进度-第二十九开发块.md) | S25 | 工程整理与开发体验：文档导航、doctor/verify、产物清理 |
| [第二十八开发块](progress/开发进度-第二十八开发块.md) | S24 | 全界面 UI / UX 优化（`theme-polish.css`、17 项 UI 回归） |
| [第二十七开发块](progress/开发进度-第二十七开发块.md) | S23 | 地图方向键导航、Boss 战 1280×800 首屏适配 |
| [第二十六开发块](progress/开发进度-第二十六开发块.md) | S22 | 《邪恶铭刻》向“烛屋墨牌”主题（`theme-inscryption.css`） |
| [第二十五开发块](progress/开发进度-第二十五开发块.md) | S21 | 7 列分支地图关卡合理化 + 《杀戮尖塔》向墨线/羊皮纸主题（`theme-sts.css`） |
| [第二十四开发块](progress/开发进度-第二十四开发块.md) | S20 | 地图体验重做、Android debug APK、女巫/游侠整回合规划代理与自检脚本 |

### 全部历史进度（第一至第三十三开发块）

**第一批 · 可玩原型到三幕主线（S1–S8）**

- [第一开发块](progress/开发进度-第一开发块.md)（S1 可玩原型） · [第二开发块](progress/开发进度-第二开发块.md)（S2 第一幕地图原型） · [第三开发块](progress/开发进度-第三开发块.md)（三职业 + 第一幕完整原型） · [第四开发块](progress/开发进度-第四开发块.md)（第一幕完整原型 + PWA/音频）
- [第五开发块](progress/开发进度-第五开发块.md)（双幕完整原型） · [第六开发块](progress/开发进度-第六开发块.md)（三幕主线 + 三结局/隐藏终局） · [第七开发块](progress/开发进度-第七开发块.md)（S7 三幕主线 + 部分元进度） · [第八开发块](progress/开发进度-第八开发块.md)（S8 元进度 + 进阶 1–20）

**第二批 · 元进度、设置、每日、反馈与快捷键（S9–S18）**

- [第九开发块](progress/开发进度-第九开发块.md)（图鉴/统计/解锁提示） · [第十开发块](progress/开发进度-第十开发块.md)（设置） · [第十一开发块](progress/开发进度-第十一开发块.md)（每日种子） · [第十二开发块](progress/开发进度-第十二开发块.md)（快捷键 / 真实拖拽 / 解锁提示 E2E）
- [第十三开发块](progress/开发进度-第十三开发块.md)（伤害/回复飘字） · [第十四开发块](progress/开发进度-第十四开发块.md)（飘字独立 E2E） · [第十五开发块](progress/开发进度-第十五开发块.md)（进阶验证） · [第十六开发块](progress/开发进度-第十六开发块.md)（每日完整局与最佳成绩 E2E）
- [第十七开发块](progress/开发进度-第十七开发块.md)（长按查看卡片 + 快捷键分支） · [第十八开发块](progress/开发进度-第十八开发块.md)（全新档案可通关新手种子） · [第十九开发块](progress/开发进度-第十九开发块.md)（PWA 更新提示） · [第二十开发块](progress/开发进度-第二十开发块.md)（快捷键 0/9 与输入框聚焦 E2E）

**第三批 · 中立牌、表现层、多端与主题（S17–S24）**

- [第二十一开发块](progress/开发进度-第二十一开发块.md)（S17 4 张中立牌） · [第二十二开发块](progress/开发进度-第二十二开发块.md)（S18 普通宝箱夹层来源 + S18 试玩包）
- [第二十三开发块](progress/开发进度-第二十三开发块.md)（S19 高阶平衡 + BGM/特效/立绘 + 中英双语 + Electron/Capacitor） · [第二十四开发块](progress/开发进度-第二十四开发块.md)（S20 地图体验重做 + Android APK + 强代理复核）
- [第二十五开发块](progress/开发进度-第二十五开发块.md)（S21 7 列分支地图 + StS-inspired 主题） · [第二十六开发块](progress/开发进度-第二十六开发块.md)（S22 烛屋墨牌主题） · [第二十七开发块](progress/开发进度-第二十七开发块.md)（S23 方向键 + Boss 首屏） · [第二十八开发块](progress/开发进度-第二十八开发块.md)（S24 全界面 UI 优化）

**第四批 · 工程整理与新体验（S25–S29）**

- [第二十九开发块](progress/开发进度-第二十九开发块.md)（S25 工程整理 + 文档/doctor/verify + git 基线） · [第三十开发块](progress/开发进度-第三十开发块.md)（S26 遭遇情报 + Boss 奖励进度 + 统计网格 + 真机部分验证） · [第三十一开发块](progress/开发进度-第三十一开发块.md)（S27 战斗特效档位 + A19/A20 48 种子复核） · [第三十二开发块](progress/开发进度-第三十二开发块.md)（S28 地图全图总览） · [第三十三开发块](progress/开发进度-第三十三开发块.md)（S29 发布工程化 + S32 公平代理）；S33 当前进度见 [第三十四开发块](progress/开发进度-第三十四开发块.md)（不在历史列表内）

> 进度文档是**历史记录**：其中的版本号、截图名、SW 版本、hash 都是当时值，不要按旧文档改当前配置；当前值以 [维护与发布 · 版本号地图](维护与发布.md#版本号地图) 与 `npm run doctor` 为准。

## 设计与设定（只读 v1.0 定稿）

> 设计基线 v1.0 已定稿、**暂停变更**；除非用户明确要求改设计，否则实现向设计对齐，而不是反向修改设计文档。试玩报告是历史输入，不代表当前结论。

| 文档 | 定位 |
|---|---|
| [设计定稿说明](设计定稿说明.md) | v1.0 定稿范围、验收口径 |
| [设计自检与定稿记录](设计自检与定稿记录.md) | 定稿前的逐项自检记录 |
| [游戏设计文档](游戏设计文档.md) | 总纲 |
| [玩法系统设计](玩法系统设计.md) | 规则、数值、地图（§6.1 7 列分支）、事件、结局等细则 |
| [世界观与叙事设定](世界观与叙事设定.md) | 世界观、职业、Boss、结局文本基调 |
| [玩家视角试玩报告与修订](玩家视角试玩报告与修订.md) | 历史试玩反馈与据此做的修订 |

## 审计与质量报告

| 报告 / 数据 | 位置 | 说明 |
|---|---|---|
| S23 只读 UI 审计（S24 输入） | [artifacts/ui-audit-s24.md](../artifacts/ui-audit-s24.md) | 54 个测量场景、61 张对照截图；截图在 `artifacts/screenshots/audit-s24/` |
| S24 UI 回归结果 | [artifacts/ui-polish-check.json](../artifacts/ui-polish-check.json) · [artifacts/logs/ui-polish-check.log](../artifacts/logs/ui-polish-check.log) | 现 **19/19** 通过（含 S27 `settingsFxQuality`、S28 `mapOverviewToggle`）；脚本 `scripts/ui-polish-check.mjs` |
| S24 优化后截图（27 张） | [artifacts/screenshots/ui-polish/](../artifacts/screenshots/ui-polish/) | 如 [title-mobile-zh.png](../artifacts/screenshots/ui-polish/title-mobile-zh.png)、[boss-mobile-zh.png](../artifacts/screenshots/ui-polish/boss-mobile-zh.png) |
| S24 收尾自检日志 | [artifacts/logs/self-check-s24.log](../artifacts/logs/self-check-s24.log) | `selfCheckOk: true`，25 文件 / 240 测试 |
| S33 收尾自检 / UI 回归日志 | [artifacts/logs/self-check-s33.log](../artifacts/logs/self-check-s33.log) · [artifacts/ui-polish-check.json](../artifacts/ui-polish-check.json) · [artifacts/logs/verify-s33.log](../artifacts/logs/verify-s33.log) | `selfCheckOk: true`（26 文件 / **247 测试**）；UI **19/19**；`verify:full` exit 0；完整 E2E `historyUiOk`/`defeatHistoryOk`；历史日志保留 `self-check-s29.log`、`verify-s29.log` |
| Electron 冒烟报告 | `artifacts/electron-s33/smoke-unpacked.json`、`smoke-portable.json` | 目录版 30/30、便携版 5/5（S29 为 `archive/reports/electron-s29/`） |
| Android 构建/签名/包信息；真机记录 | `artifacts/android-s33/`；[artifacts/android-s26-device/README.md](../artifacts/android-s26-device/README.md) | `build-debug.log`、`apksigner-verify.log`、`aapt2-badging.txt`、`env.ps1`；S25 真机安装+冷启动成功、S26 第二台真机被系统 USB 安装限制挡住（见记录）；S27–S33 未新增真机 |
| 平衡抽样数据 | [artifacts/balance-s21.json](../artifacts/balance-s21.json) · [artifacts/balance-s28.json](../artifacts/balance-s28.json) · [平衡复核：A19/A20 48 种子](平衡复核-A19-A20-48种子.md) · [平衡复核：骑士整回合规划实验](平衡复核-骑士整回合规划实验.md) · [artifacts/balance-s32-fair-96.json](../artifacts/balance-s32-fair-96.json) · [artifacts/balance-s32-fair-5-18.json](../artifacts/balance-s32-fair-5-18.json) | 规则基线仍为 S21（S22–S29 未改规则）；S27 默认代理 48 种子 A19/A20 各 22/144=15.3%；S32 公平代理 96 种子：A19 K23/W12/R32（23.3%）、A20 K23/W11/R32（22.9%）；**A5–20 × 96 种子全曲线**：4608 局 56.12%，K65.4%/W35.5%/R67.5%，A19 23.3%/A20 22.9%，女巫跨全曲线低约 30–32pp（[全曲线报告](平衡复核-公平代理A5-A20-96种子.md)）；“骑士 1%”是单步代理低估，不应据此加强骑士；整体高进阶偏易与女巫偏弱需真人样本复核；没有 `balance-s24.json` |

> 以上为当前保留的代表性报告；完整清单（含 `*.log`、历史 `map-*`/`sts-*`/`insc-*` 截图）见 [artifacts/README](../artifacts/README.md)。日志与截图可重新生成，不入版本管理。

## 产物索引

| 类别 | 位置 | 说明 |
|---|---|---|
| 产物目录说明 | [artifacts/README.md](../artifacts/README.md) | fixtures、历史 ZIP、解压 scratch、审计/截图/日志、清理命令 |
| 原生包说明 | [release/README.md](../release/README.md) | S33 exe/APK、历史 S18–S29（`release/archive/`，23 个文件）、`win-unpacked/`、签名声明 |
| 当前试玩包（Windows 便携 ZIP） | [ashen-oath-s33-playtest-windows-portable.zip](../artifacts/ashen-oath-s33-playtest-windows-portable.zip) | 解压后双击 `start-windows.bat`，内置 Node 运行时；hash 见 [README 顶部](../README.md) / [第三十四开发块](progress/开发进度-第三十四开发块.md) |
| 当前 Electron 便携版 | [Ashen-Oath-S33-0.1.0-win-x64-portable.exe](../release/Ashen-Oath-S33-0.1.0-win-x64-portable.exe) | 未签名单文件便携版，可直接运行 |
| 当前 Android 调试包 | [Ashen-Oath-S33-android-debug.apk](../release/Ashen-Oath-S33-android-debug.apk) | debug 签名，不是商店发布包；S25 有真机安装+冷启动证据，S26 真机被系统限制，S30 已在 Android 16 模拟器完成完整一局（0 FATAL；真机仍未全流程） |
| 历史试玩包 | `artifacts/archive/releases/ashen-oath-s5…s29-playtest-windows-portable.zip` | 26 个历史 ZIP 保留作对照，不代表当前版本 |
| 测试夹具（E2E 契约） | [artifacts/fixtures/](../artifacts/fixtures/) | `boss-save.json`、`floater-save.json`、`keyboard-save.json`、`shop-save.json`、`treasure-save.json` 等 9 个；**不可删** |
| 平衡抽样 | [artifacts/balance-s21.json](../artifacts/balance-s21.json) · [artifacts/balance-s28.json](../artifacts/balance-s28.json) 等 | 由 `node scripts/balance-sample.mjs` 生成；S21 全量约 12 分钟；S27 追加 A19/A20×48 种子约 138s，见 [复核文档](平衡复核-A19-A20-48种子.md) |
| S24 审计与 UI 回归 | [artifacts/ui-audit-s24.md](../artifacts/ui-audit-s24.md) · [artifacts/screenshots/ui-polish/](../artifacts/screenshots/ui-polish/) | 审计原图 `artifacts/screenshots/audit-s24/`；优化后/新增截图（含 `map-overview-desktop.png`、`map-overview-mobile.png`）`artifacts/screenshots/ui-polish/` |
| 平台构建报告 | 当前 `artifacts/electron-s33/`、`artifacts/android-s33/`；历史 `artifacts/archive/reports/` | 当前版本写对应目录；旧报告归入 `archive/reports/`（23 个目录） |

## 如何找到某个内容（快速对照）

| 我想找 / 想改… | 去哪里 |
|---|---|
| 某条规则的设计依据 | [玩法系统设计](玩法系统设计.md)；数值现状见 [README](../README.md)“已实现”与 `src/engine/*.ts` |
| 某张卡/敌人/遗物/事件/文案在哪定义 | [开发指南 · 5 分钟代码地图](开发指南.md#5-分钟代码地图) 与 [常见修改配方](开发指南.md#常见修改配方) |
| 为什么某个样式不生效 / 该把新 CSS 放哪 | [开发指南 · 主题级联](开发指南.md#主题级联与样式层顺序) |
| 某轮 S 版本改了什么、当时怎么验收 | 本页[当前与最近进度](#当前与最近进度) / [全部历史进度](#全部历史进度第一至第三十三开发块) / [CHANGELOG](../CHANGELOG.md) |
| 某个测试/脚本什么时候跑、耗时多久 | [开发指南 · 测试策略](开发指南.md#测试策略) |
| 发新版本要改哪些版本号 | [维护与发布 · 版本号地图](维护与发布.md#版本号地图) |
| 打 Electron / Android / iOS 包 | [维护与发布 · 标准发布流程](维护与发布.md#标准发布流程) · [平台打包说明](平台打包说明.md) |
| 哪些目录能删、哪些是生成物 | [项目结构](项目结构.md) · [artifacts/README](../artifacts/README.md) · `npm run clean:artifacts`（默认 dry-run） |
| 某个 fixture 从哪来 | [artifacts/README](../artifacts/README.md)；生成脚本 `scripts/make-*-fixture.mjs` |
| 当前已知缺口与下一步 | [README · 已知缺口](../README.md) 与“下一步”章节 |
| 贡献约定、提交时不能带什么 | [CONTRIBUTING](../CONTRIBUTING.md) |
