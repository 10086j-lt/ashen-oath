# 更新日志（CHANGELOG）

> 记录已交付的版本/开发块与主要变化。每个版本的详细改动、验证数据、产物 hash 与残留问题见 `docs/progress/` 对应开发块文档。
> 当前版本与试玩包 hash 以 [README 顶部](README.md) 和最新进度文档为准；后续计划见 [项目未来规划](docs/项目未来规划.md)。
> 版本号约定：开发块 21 起对应 S17…；**S25 起每块对应一个 S 版本**；S29 为路线图“发布工程化”版本（游戏玩法不变，仅版本脚注/工程配套变更）；S33 为“本地对局历史 + 试玩工具包”（S30/S31 因设备/签名条件暂缓，S32 为仅抽样工具，版本号按路线图工作包命名）。

## S33（当前）· 本地对局历史 + 试玩工具包

- **对局历史**：新增 `src/run-history.ts`（独立 localStorage `ashen-oath-run-history-v1`，最近 **20 局**，按 `startedAt-seed` 去重、损坏/越界容错、导出 schemaVersion 1）；`store.ts` 在 victory/defeat 自动追加，**不改存档 v11、元进度或规则/数值**。
- **入口与操作**：标题页 →「旅途统计」底部「最近对局」（`src/ui/RunHistoryPanel.tsx`）：显示职业/结果/进阶/结局/每日/到达幕/回合/种子/时间；每行**复制种子**（Clipboard + fallback，短暂显示“已复制”）；**导出 JSON**；**清空历史**两步确认；中英新增 15 个 `history.*` 键（界面键 519）；≤560px 纵向排布/40px 触控。
- **试玩套件**：`docs/试玩工具包.md`（主持人 15 分钟流程 + 话术 + 提示等级 + **8 题问卷** + 隐私/引用/样本量）、`docs/试玩记录表模板.csv`（UTF-8 BOM，29 列）、GitHub「🎮 试玩反馈 / 平衡样本」模板；与 S32 公平代理/ S34 调参衔接。
- **回归**：新增 `src/run-history.test.ts`（6 个测试 → 26 文件/**247 测试**）；`scripts/e2e.mjs` 新增真实失败局入历史断言 `defeatHistoryOk` 与 `historyUiOk`（20 条上限/复制 seed 9021/导出 JSON/清空后元进度 totalRuns 仍 15）；UI 19/19；三条 map-run、Electron 30/30+5/5、Android 840/ v2 签名、PWA v31、zip 391 文件均通过。
- **GitHub/CI**：新仓库 https://github.com/10086j-lt/ashen-oath ；`main` 与 `s25`–`s29` 标签已推送；`workflow` 权限设备授权后 CI 文件推送成功；**run 51512616209（`06da960`）verify:full 首次全绿**（doctor CI 模式跳过未入库生成物链接、旧绝对链接改相对）。
- **S34 前置（同日）**：公平口径 **A5–20 × 96 种子全曲线**完成（4608 局，总胜率 56.12%；K65.4%/W35.5%/R67.5%；A19 23.3%、A20 22.9%；A5 87.5%→A20 22.9%），女巫跨全曲线低约 30–32pp；仅抽样数据、不改规则/数值。见 [全曲线报告](docs/平衡复核-公平代理A5-A20-96种子.md)。\n- **版本/产物**：S33 artifacts；打包入口 `index-DY4IYJ8e.js`（635,091B）/ `index-DcprMzNu.css`（471,890B）；SW **v31**；S29 旧物归档（ZIP 26、原生包 23、报告 23 目录）；详表与 hash 见 [第三十四开发块](docs/progress/开发进度-第三十四开发块.md) 与 [README 顶部](README.md)。

## S29 · 发布工程化

- **CI**：新增 `.github/workflows/ci.yml`——push/PR 跑 `verify:full`（doctor+tsc+单测+build+19 项 UI）；schedule/手动跑完整 E2E + 三条 map-run；上传日志/UI 结果为 artifact（14 天）；Windows runner + Node 22 + Edge。
- **协作模板**：`.github/ISSUE_TEMPLATE/bug_report.yml`、`playtest.yml`、`config.yml`、`.github/pull_request_template.md`（一局一表的试玩反馈、必填复现信息/环境/结果）。
- **发布清单**：新增 `scripts/release-manifest.mjs` / `npm run release:manifest`，输出 `artifacts/release-manifest.json`（当前三产物大小/SHA-256、dist 入口、单测/UI/PWA/Electron/Android 摘要、git commit/tag）。
- **变更日志**：新增本文件，补齐 S1–S28 历史索引与后续更新约定。
- **S32 公平代理（同日追加，仅抽样工具）**：`auto-bot.ts` 新增 `plannerAllClasses`（默认 false）、`balance-sample.mjs` 新增 `--planner-knight` 与 `npm run balance:fair`；48 种子实验 A19 11/48、A20 12/48（单步 0/48、1/48），96 种子确认 A19/A20 各 **K 23/96（24.0%）**、W 12/96 或 11/96、R 32/96（33.3%），公平口径合计 A19 23.3% / A20 22.9%；A5–18 公平曲线（24 种子）整体 60.5%、K67.9%/W40.8%/R72.9%（A5 87.5%→A18 29.2%），女巫跨进阶偏低。结论：骑士 1% 是单步代理低估，**不应先加强骑士**；整体高进阶偏易、女巫相对偏弱，下一步补 A5–20 全 96 种子+真人样本再定调参。新增 1 个单测（25 文件/**241** 测试）。详见 [骑士整回合规划实验](docs/平衡复核-骑士整回合规划实验.md)。
- 游戏规则/数值/UI 未改；`src/` 无功能改动（仅版本脚注 S29 / SW v27）。详细记录：[第三十三开发块](docs/progress/开发进度-第三十三开发块.md)。
- 原“无远端仓库/未在 GitHub 实跑”的备注已由后续补齐：仓库 `10086j-lt/ashen-oath` 已建并推送，CI run `51512616209`（`06da960`）verify 全绿；详见第三十四开发块。

## S28 · 地图“全图总览”只读缩放

- 地图右上角新增“全图总览”：完整 15×7 路线一屏查看；只读（节点不可点选），再次点击返回路线并回到当前 frontier；手机约 336×357、桌面约 784×357。
- 新增 i18n 4 键；UI 回归新增 `mapOverviewToggle` → **19/19**；[第三十二开发块](docs/progress/开发进度-第三十二开发块.md)。

## S27 · 战斗特效“完整 / 精简”档位 + 平衡复核

- 设置新增“战斗特效”：完整/精简（粒子 6/4/5→3/2/3、关闭受击/阶段震动、闪屏 0.45）；持久化 `fxQuality`，旧设置回退 `full`；`reduceMotion` 仍最高优先。
- 追加 48 种子 A19/A20 复核：两档各 22/144=15.3%；K1/96、W11/96、R32/96；确认 A20 18.1% 为 24 种子小样本上偏，骑士弱势稳定但 bot 单步属于方法学限制（未调数值）。[第三十一开发块](docs/progress/开发进度-第三十一开发块.md)、[平衡复核](docs/平衡复核-A19-A20-48种子.md)。

## S26 · 遭遇情报 + Boss 奖励进度 + 统计网格

- 路线预览面板新增只读“遭遇情报”（当前语言的敌人图标+名字）。
- Boss 奖励长页底部新增只读选择进度条（稀有牌/Boss 遗物/新铭文；`pointer-events:none`，全选仍自动推进）。
- 统计弹窗 6 项总览/3 项结局分布改等宽铺满（桌面 6/3 列，手机 3 列）。[第三十开发块](docs/progress/开发进度-第三十开发块.md)。

## S25 · 工程整理与开发体验

- 新增 7 份工程文档（`docs/README`、`开发指南`、`维护与发布`、`项目结构`、`CONTRIBUTING`、`artifacts/README`、`release/README`）。
- 新增 `doctor` / `verify` / `verify:full` / `clean:artifacts` / `fixtures:boss`；更新 `.gitignore`、`.editorconfig`、`.gitattributes`；初始化本地 git 基线并打标签；清理 20 个旧解压目录（释放约 2.16GB）。[第二十九开发块](docs/progress/开发进度-第二十九开发块.md)。

## S24 · 全界面 UI 优化

- 基于 54 场景/61 截图的只读审计，新增 `src/theme-polish.css` 覆盖层：手机标题固定 CTA+职业横滑（总高 2184→约 1173）、手机 Boss 844 首屏、44px 触控、large 1.05 适配、设置防溢出、图鉴/统计吸顶、商店固定出口、Boss 桌面滚动条/小字/事件与宝箱条带。
- 新增 `ui-polish-check.mjs`（17 项，后增至 19）。[第二十八开发块](docs/progress/开发进度-第二十八开发块.md)。

## S23 · 地图方向键 + Boss 1280×800 首屏

- 地图支持方向键预览/回车/Esc，方向键边界与焦点规则、E2E 9 项；Boss 战短视口侧栏限高 345 内部滚动，整页 800。[第二十七开发块](docs/progress/开发进度-第二十七开发块.md)。

## S22 · “烛屋墨牌”主题（Inscryption-inspired 原创视觉）

- 新增 `theme-inscryption.css`：烛光木屋/旧纸/血蜡/暗角/扫描线、原创木纹/火漆/眼符等 SVG；不改规则/数值/地图结构/交互。[第二十六开发块](docs/progress/开发进度-第二十六开发块.md)。

## S21 · 7 列分支地图合理化 + StS 向主题

- `generateActMap` 改为 15 层 × 7 列、每层 3–4 节点、不交叉、全节点在完整路径上、≥4 条路径/≥4 条经精英；新增 `theme-sts.css`；强代理 A20 13/72（18.1%）等基线数据。[第二十五开发块](docs/progress/开发进度-第二十五开发块.md)。

## S20 · 地图体验 + Android APK + 强代理复核

- 地图交互/可读性、Android APK 首次构建、女巫/游侠整回合规划代理、iOS Web 同步、`self-check.mjs`。[第二十四开发块](docs/progress/开发进度-第二十四开发块.md)。

## S19 · 高阶平衡 + BGM/特效/立绘 + 中英双语 + 原生打包

- 进阶 5–20 平衡修订与强代理抽样；程序化 BGM（标题/地图/普通/精英/首领/胜负/终局场景）、战斗特效层、原创 SVG 立绘、中英双语；Electron/Capacitor 工程。[第二十三开发块](docs/progress/开发进度-第二十三开发块.md)。

## S18 · 普通宝箱夹层来源 + S18 试玩包

- 中立牌第三种来源（普通宝箱夹层）与商店中立 E2E；[第二十二开发块](docs/progress/开发进度-第二十二开发块.md)。

## S17 · 4 张中立牌

- 4 张中立牌接入事件/商店等来源与测试；[第二十一开发块](docs/progress/开发进度-第二十一开发块.md)。

## 早期版本索引（开发块 1–20）

> 更早的原型/系统建设未统一使用 S 版本号；以下按开发块列出，详细内容与验证见各进度文档。

- **可玩原型到三幕主线**：[第一开发块](docs/progress/开发进度-第一开发块.md)（S1 三场试炼直通原型）· [第二开发块](docs/progress/开发进度-第二开发块.md)（第一幕地图+休息/宝箱/首领）· [第三开发块](docs/progress/开发进度-第三开发块.md)（三职业/第一幕完整/商店/事件/存档）· [第四开发块](docs/progress/开发进度-第四开发块.md)（第一幕完整+PWA/音效）
- **双幕→三幕→元进度**：[第五开发块](docs/progress/开发进度-第五开发块.md)（第二幕）· [第六开发块](docs/progress/开发进度-第六开发块.md)（第三幕+结局+隐藏 Boss）· [第七开发块](docs/progress/开发进度-第七开发块.md)（元进度核心）· [第八开发块](docs/progress/开发进度-第八开发块.md)（进阶 1–20）
- **元进度完善**：[第九开发块](docs/progress/开发进度-第九开发块.md)（图鉴/统计/解锁提示）· [第十开发块](docs/progress/开发进度-第十开发块.md)（设置）· [第十一开发块](docs/progress/开发进度-第十一开发块.md)（每日种子）· [第十二开发块](docs/progress/开发进度-第十二开发块.md)（快捷键/拖拽/解锁提示 E2E）
- **战斗反馈与验证**：[第十三开发块](docs/progress/开发进度-第十三开发块.md)（飘字）· [第十四开发块](docs/progress/开发进度-第十四开发块.md)（飘字独立 E2E）· [第十五开发块](docs/progress/开发进度-第十五开发块.md)（进阶验证）· [第十六开发块](docs/progress/开发进度-第十六开发块.md)（每日完整局/最佳成绩 E2E）
- **体验与 PWA**：[第十七开发块](docs/progress/开发进度-第十七开发块.md)（长按查看+快捷键分支）· [第十八开发块](docs/progress/开发进度-第十八开发块.md)（全新档案新手种子）· [第十九开发块](docs/progress/开发进度-第十九开发块.md)（PWA 更新提示）· [第二十开发块](docs/progress/开发进度-第二十开发块.md)（快捷键 0/9 与输入框聚焦 E2E）

## 后续

- 下一步按 [项目未来规划](docs/项目未来规划.md)：S30 Android 真机/模拟器闭环 → S31 签名与发布候选 → S32 骑士公平代理 → S33 本地对局历史/试玩工具 → S34 数据驱动调参。
- 新版本先把条目加到本文件顶部并链接到 `docs/progress/开发进度-第X开发块.md`。
