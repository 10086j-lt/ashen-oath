# 贡献指南 ·《灰烬誓约》

先读 [docs/开发指南](docs/开发指南.md)，再动手。文档总入口见 [docs/README](docs/README.md)，目录性质见 [docs/项目结构](docs/项目结构.md)。
> 说明：当前目录已初始化本地 git（`main` 基线）；下面约定适用于日常提交与交付。改完先 `npm run verify`（UI 改动跑 `verify:full`），不要提交生成物。

## 开始之前

```powershell
npm install
npm run doctor      # 只读静态自检：关键文件、版本号、主题顺序、i18n 配对、夹具、文档链接
npm run dev         # http://127.0.0.1:5173
```

- 改完代码至少跑 `npm run verify`（doctor → tsc → 单测 → build）；动了 UI/样式/主题再跑 `npm run verify:full`（+ UI 回归，自动起停 4173 预览）。
- 发布/升 S 号/打原生包见 [docs/维护与发布](docs/维护与发布.md) 与 [docs/平台打包说明](docs/平台打包说明.md)；完整 E2E、`map-run`、PWA、Electron 冒烟按维护文档的检查单执行。

## 提交内容边界

- **不得提交/交付**：`node_modules/`、`dist/`、`release/` 下的 exe/APK/`win-unpacked`、`artifacts/` 下的 ZIP/解压目录/截图/日志/平衡数据等生成物，以及任何 `*.log`。
- **必须保留并提交**：源码、配置、`docs/`、各 README、`artifacts/fixtures/*.json`（E2E 契约，**不可删**，只能通过 `scripts/make-*-fixture.mjs` 重生成）。规则见 [.gitignore](.gitignore) 与 [docs/项目结构](docs/项目结构.md#gitignore-策略s25-起)。
- 发布产物留在本地 `artifacts/`、`release/` 或交付存储；ZIP 是归档，同名解压目录只是构建 scratch（`npm run clean:artifacts` 默认 dry-run）。

## 代码与内容约定

- **规则在引擎、状态在 store、界面只读**：数值与流程写在 `src/engine/*`，不要绕过 `GameEngine` 在 UI 里改游戏状态；`run` 变化由 `store.ts` 自动存档。
- **稳定 ID 不改**：卡牌/敌人/遭遇/事件/遗物/药水/铭文/图鉴发现的 ID 是存档与测试契约。新增内容要同步奖励/遭遇/事件池、初始牌组或掉落来源（只定义不入池 = 玩家拿不到）。
- **i18n 中英成对**：界面文案在 `src/i18n/ui.ts` 的 `zh`/`en` 成对改；内容英文在 `src/i18n/content.en.ts` 按 ID 补全；组件调用 `useLanguage()` 才会随语言切换重渲染。`i18n.test.ts` 会校验覆盖与数字一致，新增内容记得同步全集计数断言。
- **测试契约**：不要随意改 `data-testid`、CSS 钩子类名、既有文案与固定种子/夹具；确需改动时同步 `scripts/e2e.mjs`、`scripts/ui-polish-check.mjs`、`scripts/e2e-map-run.mjs` 及文档，并重跑对应回归。
- **样式加在最后覆盖层**：新视觉追加到 `src/theme-polish.css` 或新建层并 `import` 在它之后，不要直接改 `styles.css` / 旧主题里会被覆盖的规则；素材 URL 相对 `src/*.css` 写 `./assets/art/...`。参考 [开发指南 · 主题级联](docs/开发指南.md#主题级联与样式层顺序)。
- **地图生成慎动**：`src/engine/map.ts` 的 `generateActMap` 被老种子、固定 E2E 种子和夹具依赖；改动须重跑 `map.test.ts` 与三条 `map-run`（见开发指南配方 ⑥）。
- **不改只读设计文档**：`docs/玩法系统设计.md` 等 v1.0 定稿文档与历史进度文档是记录，不是当前配置来源；当前版本号以 [维护与发布](docs/维护与发布.md) 为准。

## 文档与记录

- 改功能/流程/命令/版本号时**同轮更新文档**：受影响的手册（开发指南/维护与发布/项目结构/平台说明）、`docs/README.md` 索引、`artifacts/README.md` / `release/README.md`（产物变化时）。
- 每轮 S 发布新增 `docs/progress/开发进度-第X开发块.md`，并在 `README.md` 与 `docs/README.md` 补链接与当前状态。
- 新增/移动 Markdown 文件后跑 `npm run doctor`，确认本地相对链接全部有效。
