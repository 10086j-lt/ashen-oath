# 先看这里 · 项目文件夹导览

> 当前版本：**S33**（0.1.0 / SW v31）· 最后整理：2026-12-24 · [完整文档入口](docs/README.md) · [未来规划](docs/项目未来规划.md) · [更新日志](CHANGELOG.md) · [试玩工具包](docs/试玩工具包.md)
> 只需要记住一句话：**看东西去 `docs/` 与 `README.md`；当前可玩在 `release/`（桌面/安卓）与 `artifacts/`（试玩 ZIP）；更新时改 `src/` 与 `scripts/`，产物自动进 `artifacts/screenshots|logs|reports`，历史物进 `archive/`。**

## 1. 一眼看目录（顶层）

| 文件夹 / 文件 | 是什么 | 你要不要动它 |
|---|---|---|
| `START_HERE.md` | 本页：一分钟导航 | 目录规则变了才改 |
| `README.md` | 项目总览：功能、当前验收、已知缺口、下一步 | 发新版本时更新当前状态/基线数字 |
| `docs/` | **看文档的地方**：入口 `docs/README.md`；指南、维护、路线图、设计、审计、试玩工具包；`docs/progress/` 是全部 34 份开发进度（S1–S33） | 新增文档放 `docs/`；新进度写 `docs/progress/` |
| `src/` | **改游戏代码的地方**：engine（纯规则）、ui（React）、i18n、styles/theme、store/save/audio/music/pwa | 日常开发只改这里 |
| `scripts/` | 自动化：测试 E2E、UI 回归、map-run、doctor、verify、平衡抽样、打包冒烟 | 改测试/工具时改；不要手改 `artifacts/fixtures` |
| `public/`、`assets/`、`electron/`、`android/`、`ios/`、`vendor/`、`references/` | PWA 资源/素材源/桌面壳/ Capacitor 原生工程/第三方参考与样式 | 按需；`android/app/src/main/assets/public`、`ios/App/App/public` 是生成物不要手改 |
| `release/` | **当前原生包**（根目录：S33 exe/APK）；`release/archive/` 是 S18–S29 历史 exe/APK | 发新版按维护文档更新；当前不要和历史混放 |
| `artifacts/` | **当前试玩 ZIP + 平衡数据 + 截图/日志/报告 + 历史归档**；先读 [artifacts/README.md](artifacts/README.md) | 不要手删 `fixtures/` 与证据；新截图进 `screenshots/`、日志进 `logs/` |
| `dist/`、`node_modules/`、`release/win-unpacked`、`release/.icon-ico`、`artifacts/ashen-oath-s33-playtest-portable/` | 生成物/构建 scratch，可重建 | **不改、不提交**（`.gitignore` 已忽略） |
| `docs/progress/` | 34 个开发进度与自检记录（历史值以当时为准） | 新进度放这里；旧进度不改（除修死链） |
| `artifacts/archive/`、`release/archive/` | 历史 ZIP / 旧原生包 / 旧报告 / 旧解压目录 | 只读归档；不随便动 |
| `preview/`、`CREDITS.md`、`CONTRIBUTING.md`、`.gitignore`、`.editorconfig`、`.gitattributes` | 预览页/许可/贡献入口/编码与 git 规则 | 按需 |

## 2. 我想看什么，点哪里

| 想看 | 打开 |
|---|---|
| 现在能玩什么 / 当前版本完整验收 | [README.md](README.md)（顶部当前阶段 + 功能 + 测试/已知缺口） |
| 文档总目录 / 按“想做什么”找 | [docs/README.md](docs/README.md) |
| 项目接下来怎么走（1.0 路线/门禁/待决策） | [docs/项目未来规划.md](docs/项目未来规划.md) |
| 第一次接手、怎么改卡牌/敌人/事件/UI | [docs/开发指南.md](docs/开发指南.md) |
| 发新版、版本号/hash/打包检查单 | [docs/维护与发布.md](docs/维护与发布.md) |
| 目录结构与文件职责（更细版） | [docs/项目结构.md](docs/项目结构.md) |
| 本轮/最近进度与自检 | [docs/progress/开发进度-第三十三开发块.md](docs/progress/开发进度-第三十三开发块.md)（S33）、S27、S26… |
| 平衡数据/最新复核 | [docs/平衡复核-A19-A20-48种子.md](docs/平衡复核-A19-A20-48种子.md) |
| 当前试玩包 | [artifacts/ashen-oath-s33-playtest-windows-portable.zip](artifacts/ashen-oath-s33-playtest-windows-portable.zip)（双击解压后 `start-windows.bat`；hash 见 README/docs） |
| 桌面版/安卓包 | [release/README.md](release/README.md)（S33 exe / APK；历史在 `release/archive/`） |
| 截图 | [artifacts/screenshots/](artifacts/screenshots/)（根层按名字；`ui-polish/` S24 优化后+S28 总览；`audit-s24/` 审计原图）；[artifacts/README.md](artifacts/README.md) |
| 日志/报告/历史包 | `artifacts/logs/`、`artifacts/electron-s33/`、`artifacts/android-s33/`、`artifacts/archive/`（见 [artifacts/README.md](artifacts/README.md)） |

## 3. 我（或你）后续更新怎么走

1. **改玩法/界面**：只改 `src/`；追加/调整测试在 `src/**/*.test.ts`。
2. **改完验证**：
   ```powershell
   npm run doctor         # 文档链接/版本/i18n/夹具/目录规则
   npm run verify         # doctor + tsc + 单测 + build
   npm run verify:full    # 再加 UI 回归（预览不可达会自动起 4173）
   ```
   提交前必须 `doctor` 0 failed、`verify` 通过；改 UI/布局再加 `verify:full`，并跑 `npm run e2e` / 三条 map-run（见 [维护与发布](docs/维护与发布.md)）。
3. **新开开发块**：
   - 进度文档写 **`docs/progress/开发进度-第X开发块.md`**（不是 `docs/` 根目录）；
   - 在 `README.md` 顶部/进度、[docs/README.md](docs/README.md)（当前表 + 历史列表）加链接；
   - 更新 [docs/维护与发布.md](docs/维护与发布.md) 的当前版本号地图；`doctor` 会检查版本一致性。
4. **发新版**：按 [维护与发布](docs/维护与发布.md) 的检查单；当前原生包放 `release/` 根目录，上一版移到 `release/archive/`；当前 ZIP 放 `artifacts/` 根目录，旧 ZIP 移到 `artifacts/archive/releases/`；当前截图 `artifacts/screenshots/`、日志 `artifacts/logs/`、报告 `artifacts/electron-sN/`、`artifacts/android-sN/`。
5. **截图/日志输出约定**：E2E、map-run、self-check、preview-shot 已写 `artifacts/screenshots/`；日志重定向请用 `artifacts/logs/`。**不要往 `artifacts/` 根目录扔 PNG/日志**（根目录只放当前 ZIP/balance JSON/README/索引）。
6. **历史/归档**：`artifacts/archive/{releases,reports,legacy-extracted}/` 与 `release/archive/` 都是只读对照；清理解压目录只用 `npm run clean:artifacts`（dry-run；`-- --apply` 才删）。
7. **不要碰**：`artifacts/fixtures/*.json`（E2E 契约，改它会让测试失效；用对应 `make-*-fixture.mjs` 重新生成并核对期望）、`node_modules`、`dist`、`release` 生成物、历史归档、`android/app/src/main/assets/public` 与 `ios/App/App/public`。
8. **git**：当前本地 `main` 已初始化，标签 `s25`–`s29` 与 `s33`；远端 `origin` = https://github.com/10086j-lt/ashen-oath ；`.gitignore` 只跟踪源码/配置/文档/scripts/`artifacts/fixtures`/`artifacts/README.md`/`release/README.md` 等；产物不提交。提交前 `git status` 应干净、无大产物误入暂存。

## 4. 本次目录整理（2026-12-23）做了什么

- **文档**：32 份进度文档从 `docs/` 根统一移入 **`docs/progress/`**（`docs/` 根只留指南/维护/规划/设计/审计/平衡复核等入口文件；之后新增 S29 进度、第三十四开发块等，现 progress 共 34 份）；所有 README/docs 链接同步更新，`doctor` 改为递归检查 `START_HERE`、`CHANGELOG`、docs（含 progress）、`artifacts/README`、`release/README`（本地链接全部有效，见最新 `doctor` 输出）。
- **原生包**：S18–S29 的 exe/APK + 早期未带 S 号 APK 共 23 个移入 **`release/archive/`**（S18–S27 于 12-23 整理，S28、S29 于 S33 发布时归入）；`release/` 根只保留当前 S33 exe/APK、README、`win-unpacked/`。
- **试玩 ZIP**：S5–S29 共 26 个历史 ZIP 移入 **`artifacts/archive/releases/`**（24 个于 12-23 整理，S28、S29 于 S33 发布时归入）；`artifacts/` 根只保留当前 S33 ZIP。
- **产物分类**：原 `artifacts/` 根层 225 张 PNG → **`artifacts/screenshots/`**；185 个日志 → **`artifacts/logs/`**；`ui-polish/`、`audit-s24/` → **`artifacts/screenshots/`** 下；历史 `electron-s18…s29/`、`android-s19…s29/` 报告 23 个目录 → **`artifacts/archive/reports/`**；旧 `ashen-oath-s5-playtest*` 解压目录 → **`artifacts/archive/legacy-extracted/`**。
- **脚本同步**：`e2e.mjs`、`e2e-map-run.mjs`、`self-check.mjs`、`preview-shot.mjs` 的截图输出改到 `artifacts/screenshots/`（下次跑回归不会又把 PNG 堆到根目录）；并同步全部文档链接。
- **不变**：游戏源码/规则/数值/UI 行为、测试夹具、当前 S33 产物 hash、`package.json` 版本；`doctor` 通过。

> 更细的“每个文件/脚本干嘛”见 [docs/项目结构.md](docs/项目结构.md)；新目录约定以 [artifacts/README.md](artifacts/README.md) 与 [release/README.md](release/README.md) 为准。
