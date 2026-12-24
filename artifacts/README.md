# artifacts/ 产物目录说明

> 这里是**试玩包、测试夹具、截图、日志、历史归档与报告**的集散地，除 `fixtures/`、本 README 与少量 JSON/Markdown 摘要外，全部是可重新生成的产物，**不入版本管理**（见根 [.gitignore](../.gitignore)）。
> 当前版本 **S33**。三个当前交付物的体积与 SHA-256 以 [README 顶部](../README.md) 与 [第三十四开发块](../docs/progress/开发进度-第三十四开发块.md) 为准；本文只说明位置与用途。原生 exe/APK 在 [release/README](../release/README.md)。

## 0. 一眼看懂目录（2026-12-23 整理后）

```
artifacts/
├─ README.md                         本文件
├─ ashen-oath-s33-...zip             当前 S33 便携试玩包（唯一放在根目录的 ZIP）
├─ balance-s18…s28.json              平衡抽样数据（JSON 是数据，不是日志；见 §6）
├─ ui-audit-s24.md                   S23 只读 UI 审计报告（S24 的输入）
├─ ui-polish-check.json              当前 UI 回归结果（19 项；脚本产物）
├─ release-manifest.json             当前发布清单（npm run release:manifest；三产物 hash/大小 + 验证摘要 + git）
├─ preview-s22.log                   旧临时日志（被某进程占用，解锁后可移入 logs/；可忽略/重建）
├─ fixtures/                         E2E 契约，**9 个，不可删/不手改**
├─ screenshots/                      所有截图：根层为各轮自动化/人工 PNG；子目录 ui-polish/（S24 后+总览）、audit-s24/（审计原图）
├─ logs/                             所有散装 .log/.err（tests、build、maprun、verify、self-check、cleanup、android 安装日志等）
├─ electron-s33/、android-s33/       当前 S33 的平台构建/冒烟报告
├─ android-s26-device/               真机验证记录（S25 安装+冷启动、S26 被系统限制；不是当前版本 APK）\n├─ android-s30-emulator/             S30 Android 16 模拟器走查（APK 安装/完整一局/0 FATAL/截图/report）
├─ ashen-oath-s33-playtest-portable/ 当前 S33 解压目录（构建 scratch，不是交付物；见 §3）
└─ archive/                          **历史只读归档**
   ├─ releases/                      S5–S29 的 26 个历史 ZIP（全部保留作对照）
   ├─ reports/                       历史 electron-s18…s29、android-s19…s29 构建/签名报告（23 个目录）
   └─ legacy-extracted/              早期非标准命名解压目录 `ashen-oath-s5-playtest*`（不在 clean 脚本内）
```

> 约定：**根目录只放当前版本的 ZIP、数据 JSON、README 与索引；生成物进 `screenshots/` / `logs/` / `reports 目录`；历史物进 `archive/`。** 新脚本默认写 `artifacts/screenshots/`（E2E、map-run、self-check、preview-shot）与 `artifacts/logs/`（手动留档）；`electron-smoke-test.mjs` 写 `artifacts/electron-sN/`。

## 1. 当前 S33 交付物（三项）

| 产物 | 位置 | 说明 |
|---|---|---|
| Windows 便携试玩包 | [ashen-oath-s33-playtest-windows-portable.zip](ashen-oath-s33-playtest-windows-portable.zip) | 归档产物，**保留**。解压到任意目录后双击 `start-windows.bat`（或 `node serve.mjs --open`）；内含 Web 构建、`serve.mjs`、`runtime/`（内置 Node 运行时）与 `试玩说明.txt`。从全新档案开始，含 S33 全部内容。 |
| Electron 便携版 | [../release/Ashen-Oath-S33-0.1.0-win-x64-portable.exe](../release/Ashen-Oath-S33-0.1.0-win-x64-portable.exe) | Windows x64 单文件便携版，直接运行；未签名（SmartScreen 可能提示）。 |
| Android 调试包 | [../release/Ashen-Oath-S33-android-debug.apk](../release/Ashen-Oath-S33-android-debug.apk) | debug 签名，仅用于测试，**不是**商店发布包；S25 有真机安装+冷启动证据，S26 被系统 USB 安装限制拒绝；S30 已在 Android 16 模拟器完成完整一局（0 FATAL，见 `android-s30-emulator/` 与 docs/Android模拟器走查-S30.md），真机全流程仍待测。 |

- 当前构建报告在 `electron-s33/`、`android-s33/`；当前日志在 `logs/build-s33.log`、`logs/electron-s33-builder.log`、`logs/tests-s33.log`、`logs/maprun-*-s33.log` 等。
- 历史版本 ZIP（`archive/releases/ashen-oath-s5…s29-*.zip`，26 个）**全部保留**作对照，不代表当前版本；不要删除或覆盖旧包。历史原生包在 `../release/archive/`。

## 2. `fixtures/` —— E2E 契约，不可删

`fixtures/*.json` 是独立 E2E 与 UI 回归直接写入 `localStorage` 的存档快照，**不是**普通生成物，**不可删除、不要手改**；需要变化时用对应脚本由真实 `GameEngine` 重新生成，并同步核对测试期望。

| 文件 | 用途 | 来源 |
|---|---|---|
| `boss-save.json` | 第三幕伪王战、12 遗物、3 铭文、长战斗记录 → Boss 战 1280×800 首屏回归（`bossViewportOk`） | `node scripts/make-boss-fixture.mjs` |
| `floater-save.json` | 可控战斗（手牌 strike + holy-light、敌人已受伤、玩家未满血）→ 飘字 E2E | `node scripts/make-floater-fixture.mjs` |
| `keyboard-save.json` | 首回合 10 张可打出的 strike（能量 3）→ 快捷键 0/9 顺序出牌与越界无操作 | `node scripts/make-keyboard-fixture.mjs` |
| `shop-save.json` | 种子 17、金币 1000、牌组 8 张、商店含 2 张中立货架 → 商店中立牌 E2E | `node scripts/make-shop-fixture.mjs` |
| `treasure-save.json` | 普通宝箱、夹层待领取（种子 1）→ 宝箱夹层中立牌 E2E | `node scripts/make-treasure-fixture.mjs` |
| `sts-battle-save.json`、`sts-rest-save.json`、`sts-reward-save.json`、`sts-treasure-save.json` | S21 时期保留的战斗/休息/奖励/宝箱界面与回归夹具 | 历史夹具，保留；不要删 |

`npm run doctor` 会解析并检查 `boss / floater / keyboard / shop / treasure` 五个核心夹具。

## 3. 解压目录是构建 scratch，不是归档

- `ashen-oath-s33-playtest-portable/` 是当前 S33 的**已解压试玩目录**（约 108 MB：`assets/ audio/ icons/ pwa-icons/ ui/ runtime/ index.html manifest.webmanifest serve.mjs sw.js start-windows.bat start-mac-linux.sh 试玩说明.txt`）。它是 scratch，不是交付物——**交付的是根目录同名 `.zip`**。
- **清理记录**：S25 首次实际清理删除了 `ashen-oath-s5…s24-playtest-portable/` 共 **20 个**旧版解压目录，释放约 **2161.2 MB**（`artifacts/` 约 3.5 GB → 1.52 GB；日志 [cleanup-s25.log](logs/cleanup-s25.log)）；S26 删除 s25（108.4 MB，[cleanup-s26.log](logs/cleanup-s26.log)）；S27 删除 s26（108.4 MB，[cleanup-s27.log](logs/cleanup-s27.log)）；S28 删除 s27（108.4 MB，[cleanup-s28.log](logs/cleanup-s28.log)）；S29 删除 s28（108.4 MB，[cleanup-s29.log](logs/cleanup-s29.log)）；S33 删除 s29（108.4 MB，[cleanup-s33.log](logs/cleanup-s33.log)）。历史 ZIP 已统一归档到 `archive/releases/`，当前 S33 解压目录、fixtures、screenshots 均保留。
- 清理命令（S25 新增）：

```powershell
npm run clean:artifacts                # 默认 dry-run：只列出将删除的目录和可释放体积，不改任何文件
npm run clean:artifacts -- --apply     # 确认后真正删除
```

  - 规则：从 `package.json` 的 `artifactName` 读取当前 S 号，只清理**低于当前版本**的 `ashen-oath-sN-playtest-portable/` 与解压冒烟临时目录 `.sN-zip-check/`；**当前 S33 的解压目录默认保留**（`--include-current` 可一并清理，一般不用）。
  - **绝不触碰**：`*.zip`（根目录当前包与 `archive/releases/`）、`fixtures/`、`release/`、`screenshots/`、`logs/`、`archive/`、`ui-audit-s24.md`、各类报告。
  - 早期非标准命名目录 `ashen-oath-s5-playtest*` 已移到 `archive/legacy-extracted/`，不在清理脚本匹配范围内；确认无用后可手动删除，但别删同名 ZIP（同名 ZIP 在 `archive/releases/`）。
  - 解压 ZIP 冒烟用临时目录 `artifacts/.s33-zip-check/`，冒烟完**立即删除**；clean 脚本也会把 `.sN-zip-check/` 当作临时目录处理。

## 4. 截图、日志与审计

| 路径 | 内容 | 是否可重建 |
|---|---|---|
| `ui-audit-s24.md` | S23 只读 UI/UX 审计报告（S24 优化的输入）：54 个测量场景、61 张对照截图、P0/P1/P2 结论 | 报告文档，保留 |
| `screenshots/audit-s24/` | 审计原始截图与 `run.log`、`metrics.json` 等（63 个文件，约 39.5 MB） | 历史证据，保留 |
| `screenshots/ui-polish/` | S24 优化后 27 张 + S28 地图总览 2 张截图（`title-*`、`boss-*`、`battle-*`、`map-*`、`map-overview-*`、`shop-*`、`settings-*`、`stats-*`、`compendium-*` 等） | 历史证据；部分可由脚本重生成 |
| `ui-polish-check.json` | UI 回归逐项结果（当前 19 项） | 可重建（`scripts/ui-polish-check.mjs`） |
| `screenshots/*.png` | 各轮自动化/人工截图（`desktop-*`、`mobile-*`、`maprun-*`、`s18-*`、`sts-*`、`insc-*`、`map-ux*`、`i18n*` 等） | 可由对应脚本重新生成；保留作历史对照，体积大，不入库 |
| `logs/*.log`、`logs/*.log.err` | 单测/构建/E2E/map-run/doctor/verify/self-check/清理/安装日志（含 `tests-s*.log`、`build-s*.log`、`maprun-*`、`self-check-s*` 等） | 可重建；`logs/cleanup-s25…s29.log`、`cleanup-s33.log` 是历次清理记录 |

> 2026-12-23 目录整理把原散布在 `artifacts/` 根目录的 **225 张 PNG、185 个日志、`ui-polish/`、`audit-s24/`** 归入 `screenshots/` 与 `logs/`；E2E/map-run/self-check/preview-shot 脚本已改为写 `artifacts/screenshots/`，后续新截图不会再堆到根目录。文档中的旧路径已同步更新。

## 5. 报告目录、归档与真机记录

| 目录 | 内容 |
|---|---|
| `electron-s33/` | 当前 S33 Electron 冒烟输出目录（`scripts/electron-smoke-test.mjs` 写入；`smoke-unpacked.json`、`smoke-portable.json`、截图） |
| `android-s33/` | 当前 S33 Android 构建/签名/badging 日志（`build-debug.log`、`apksigner-verify.log`、`aapt2-badging.txt`、`env.ps1`） |
| `android-s26-device/` | 真机验证记录 `README.md`（S25 安装+冷启动 728ms；S26 第二台被系统 USB 安装限制拒绝；无个人设备截图） |\n| `android-s30-emulator/` | S30 模拟器走查证据：安装/启动日志、9+ 张截图、walkthrough/journey report、full logcat（0 FATAL）；说明见 [docs/Android模拟器走查-S30.md](../docs/Android模拟器走查-S30.md) |
| `archive/reports/` | 历史 `electron-s18…s29/`、`android-s19…s29/` 报告目录（23 个，按版本保留作对照） |
| `archive/releases/` | 历史试玩 ZIP（S5–S29，共 26 个；含早期 `ashen-oath-s5-playtest.zip` 与标准命名） |
| `archive/legacy-extracted/` | 早期非标准命名解压目录（`ashen-oath-s5-playtest/`、`ashen-oath-s5-playtest-windows-portable/`） |

构建报告是证据，保留当前版本及最近历史；更早的已打包进 `archive/reports/`，清理前确认文档未引用。

## 6. 平衡抽样 `balance-*.json`（数据，不是日志）

| 文件 | 说明 |
|---|---|
| `balance-s21.json` | **当前规则基线（全量 24 种子）**：S21 七列地图下的强代理抽样（A20 13/72=18.1%、A19 12/72=16.7%、A5–20 481/1152=41.75%；每日 15/16；新档案 92/144）。S22–S33 未改规则/地图，沿用此基线。 |
| `balance-s28.json` | **S27 追加 A19/A20 默认代理复核**（seeds 1..48 × 3 职业，138.3s）：A19 22/144=15.3%（K0/W6/R16）、A20 22/144=15.3%（K1/W5/R16）；两档合并 K1/96、W11/96、R32/96。仅高阶部分有效；详见 [复核文档](../docs/平衡复核-A19-A20-48种子.md)。 |
| `balance-s32-knight-planner.json`、`balance-s32-smoke.json` | **S32 预备实验（2026-12-24）**：仅骑士 + `--planner-knight`（整回合规划）48 种子：A19 11/48=22.9%、A20 12/48=25.0%（默认单步 0/48、1/48）；公平口径三职业约 K24%/W11.5%/R33.3%、A19/A20 合计约 22.9%。证明“骑士 1%”主要为单步代理低估，不应据此加强骑士；详见 [骑士整回合规划实验](../docs/平衡复核-骑士整回合规划实验.md)。 |
| `balance-s32-fair-96.json` | **S32 公平代理 96 种子确认**（全职业 + `--planner-knight`，约 5 分钟）：A19 K23/W12/R32（67/288=23.3%）、A20 K23/W11/R32（66/288=22.9%）；两档合并 K46/192（24.0%）/ W23/192（12.0%）/ R64/192（33.3%）。`--planner-knight` 定为后续平衡抽样标准（`npm run balance:fair`）；详见 [实验文档](../docs/平衡复核-骑士整回合规划实验.md)。 |
| `balance-s34-fair-full-96.json` 与 `balance-s34-fair-A5-8/A9-12/A13-16/A17-20.json` | **S34 前置：公平口径 A5–A20 × 96 种子全曲线**（三职业全部整回合规划，4608 局）：总胜率 56.12%，K 65.4% / W 35.5% / R 67.5%；A19 23.3%、A20 22.9%；女巫跨全曲线低约 30–32pp。合并脚本 `scripts/merge-fair-baselines.mjs`；详见 [全曲线报告](../docs/平衡复核-公平代理A5-A20-96种子.md)。 |\n| `balance-s32-fair-5-18.json` | **S32 公平曲线 A5–A18**（24 种子 × 3 职业，845.7s）：整体 610/1008=60.5%（A5 87.5%→A18 29.2%）；K67.9% / W40.8% / R72.9%；女巫跨进阶偏低。尚未跑 A5–20 全 96 种子；详见 [实验文档](../docs/平衡复核-骑士整回合规划实验.md) §7。 |
| `balance-s20.json`、`balance-s19.json`、`balance-s19-classbot.json`、`balance-s18.json` | 更早的抽样数据（旧地图/旧代理，仅作历史对照；运行日志在 `logs/balance-*.log`） |

- 没有 `balance-s24.json`：S22–S24 未做新的全量抽样，S21 24 种子仍是用默认单步代理的全量历史基线；`balance-s28.json` 是默认代理 A19/A20 48 种子复核；`balance-s32-knight-planner.json`（48 种子实验）与 `balance-s32-fair-96.json`（96 种子确认）是公平代理结果：K≈24%、W≈12%、R≈33%、A19/A20 合计约 23%，结论已更正为“不是骑士弱，而是单步代理低估 + 整体高进阶偏易/女巫偏弱”。`scripts/balance-sample.mjs` 默认输出名仍为 `artifacts/balance-s21.json`，可 `--out=` 指定新文件；后续平衡抽样用 `--planner-knight` / `npm run balance:fair`。详见 [骑士整回合规划实验](../docs/平衡复核-骑士整回合规划实验.md)。
- 由 `node scripts/balance-sample.mjs`（全量约 9–12 分钟，`--quick` 快速）生成，数据可重建但耗时。

## 7. 使用约定

1. **ZIP 是归档，解压目录是 scratch**：分享/归档永远给根目录 `*.zip`（或 `release/` 的 exe/APK）；历史 ZIP 在 `archive/releases/`；不要把 `ashen-oath-sXX-playtest-portable/` 当成交付物。
2. **不要删除**：`fixtures/`、当前与历史 ZIP、`screenshots/` 中的关键证据、当前版本的构建报告与文档引用到的报告/截图。
3. **可重建/可清理**：解压目录（用 `npm run clean:artifacts`，默认 dry-run，`-- --apply` 才删）、`.sN-zip-check/` 临时目录、旧日志（确认无引用后）；`archive/` 为历史只读归档，不随便动。
4. **打包/提交边界**：`artifacts/` 下的 ZIP、解压目录、日志、大截图不进版本库（`.gitignore` 已忽略，只保留本 README 与 `fixtures/`）；详见 [CONTRIBUTING](../CONTRIBUTING.md) 与 [docs/项目结构](../docs/项目结构.md)。
5. **新产物落位**：截图写 `artifacts/screenshots/`；手动日志写 `artifacts/logs/`；当前构建报告写 `artifacts/electron-sN/`、`artifacts/android-sN/`；不要直接往 `artifacts/` 根目录扔 PNG/日志。
