# artifacts/ 产物目录说明

> 这里是**试玩包、测试夹具、审计/回归报告、截图与日志**的集散地，除 `fixtures/` 与本 README 外全部是可重新生成的产物，**不入版本管理**（见根 [.gitignore](../.gitignore)）。
> 当前版本 **S28**。三个当前交付物的体积与 SHA-256 以 [README 顶部](../README.md) 与 [第三十二开发块](../docs/开发进度-第三十二开发块.md) 为准；本文只说明位置与用途。原生 exe/APK 在 [release/README](../release/README.md)。

## 1. 当前 S28 交付物（三项）

| 产物 | 位置 | 说明 |
|---|---|---|
| Windows 便携试玩包 | [ashen-oath-s28-playtest-windows-portable.zip](ashen-oath-s28-playtest-windows-portable.zip) | 归档产物，**保留**。解压到任意目录后双击 `start-windows.bat`（或 `node serve.mjs --open`）；内含 Web 构建、`serve.mjs`、`runtime/`（内置 Node 运行时）与 `试玩说明.txt`。从全新档案开始，含 S28 全部内容。 |
| Electron 便携版 | [../release/Ashen-Oath-S28-0.1.0-win-x64-portable.exe](../release/Ashen-Oath-S28-0.1.0-win-x64-portable.exe) | Windows x64 单文件便携版，直接运行；未签名（SmartScreen 可能提示）。 |
| Android 调试包 | [../release/Ashen-Oath-S28-android-debug.apk](../release/Ashen-Oath-S28-android-debug.apk) | debug 签名，仅用于测试，**不是**商店发布包；S25 有真机安装+冷启动证据，S28 第二台真机被系统 USB 安装限制拒绝，完整走查未完成（见 `android-s28-device/README.md`）。 |

- 对应的构建报告在 `artifacts/electron-s28/`、`artifacts/android-s28/`（随当轮构建生成）；构建日志如 `artifacts/build-s28.log`、`artifacts/electron-s28-builder.log`、`artifacts/tests-s28.log`、`artifacts/maprun-*-s28.log` 等。
- 历史版本 ZIP（`ashen-oath-s5…s25-playtest-windows-portable.zip`）**全部保留**作对照，不代表当前版本；不要删除或覆盖旧包。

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

- `ashen-oath-s28-playtest-portable/` 是当前 S28 的**已解压试玩目录**（由 ZIP 解出或组装时的工作目录，约 108 MB：`assets/ audio/ icons/ pwa-icons/ ui/ runtime/ index.html manifest.webmanifest serve.mjs sw.js start-windows.bat start-mac-linux.sh 试玩说明.txt`）。它是 scratch，不是交付物——**交付的是同名 `.zip`**，别把两者混淆，也别把它当“当前包”之外的东西提交。
- **清理记录**：S25 首次实际清理删除了 `ashen-oath-s5…s24-playtest-portable/` 共 **20 个**旧版解压目录，释放约 **2161.2 MB**（`artifacts/` 约 3.5 GB → 1.52 GB；日志 [cleanup-s25.log](cleanup-s25.log)）；S26 删除 s25 解压目录 1 个（108.4 MB，[cleanup-s26.log](cleanup-s26.log)）；S27 删除 s26 解压目录 1 个（108.4 MB，[cleanup-s27.log](cleanup-s27.log)）；S28 删除 s27 解压目录 1 个（108.4 MB，[cleanup-s28.log](cleanup-s28.log)）。20 个历史 ZIP、当前 S28 解压目录、fixtures、audit/ui-polish 等均保留；清理后本目录只剩当前 `ashen-oath-s28-playtest-portable/` 与两个早期非标准命名目录；若以后重新解压旧 ZIP，可再次运行清理。
- 清理命令（S25 新增）：

```powershell
npm run clean:artifacts                # 默认 dry-run：只列出将删除的目录和可释放体积，不改任何文件
npm run clean:artifacts -- --apply     # 确认后真正删除
```

  - 规则：从 `package.json` 的 `artifactName` 读取当前 S 号，只清理**低于当前版本**的 `ashen-oath-sN-playtest-portable/` 与解压冒烟临时目录 `.sN-zip-check/`；**当前 S28 的解压目录默认保留**（`--include-current` 可一并清理，一般不用）。
  - **绝不触碰**：`artifacts/*.zip`、`fixtures/`、`release/`、`audit-s24/`、`ui-polish/`、`ui-audit-s24.md`、各类报告与日志。
  - 历史非标准命名目录 `ashen-oath-s5-playtest/`、`ashen-oath-s5-playtest-windows-portable/`（各约 108 / 12.6 MB）**不在脚本匹配范围内**；确认无用后可手动删除，但别删同名 ZIP（`ashen-oath-s5-playtest.zip` 与 `ashen-oath-s5-playtest-windows-portable.zip`）。
  - 解压 ZIP 冒烟用临时目录 `artifacts/.s28-zip-check/`，冒烟完**立即删除**；clean 脚本也会把 `.sN-zip-check/` 当作临时目录处理。

## 4. 审计、UI 回归与截图

| 路径 | 内容 | 是否可重建 |
|---|---|---|
| `ui-audit-s24.md` | S23 只读 UI/UX 审计报告（S24 优化的输入）：54 个测量场景、61 张对照截图、P0/P1/P2 结论 | 报告文档，保留；对应截图在 `audit-s24/` |
| `audit-s24/` | 审计原始截图与 `run.log`、`metrics.json` 等（63 个文件，约 39.5 MB） | 历史证据，保留 |
| `ui-polish/` | S24 优化后 27 张截图（`title-*`、`boss-*`、`battle-*`、`map-*`、`shop-*`、`settings-*`、`stats-*`、`compendium-*` 等，约 16.7 MB） | 由 `node scripts/ui-polish-check.mjs` 重新生成，可重建 |
| `ui-polish-check.json` / `ui-polish-check.log` | UI 回归逐项结果（当前 19 项） | 可重建 |
| `self-check-latest.png`、`self-check-s*.log` | 收尾自检截图与日志 | 可重建 |
| `desktop-*.png`、`mobile-*.png`、`maprun-*.png`、`s18-*.png`、`sts-*.png`、`insc-*.png`、`map-ux*.png`、`i18n*.png` 等 | 各轮自动化/人工截图（S18–S24 的表现层、主题、i18n、地图、方向键、Boss 首屏等） | 可由对应脚本重新生成；保留作历史对照，体积大，不入库 |
| `tests-s*.log`、`test-last.log`、`build-s*.log`、`build-last.log`、`e2e-last.log` | 单测/构建/E2E 日志 | 可重建 |

## 5. `electron-sXX/`、`android-sXX/` 报告

| 目录 | 内容 |
|---|---|
| `electron-s18…s24/` | 历史 Electron 构建的冒烟报告与截图；`electron-s18/` 还保存了更早的 24 个文件（含构建/冒烟日志与截图）。S24：`smoke-unpacked.json`（30/30）、`smoke-portable.json`（5/5）与标题/进入页截图 |
| `electron-s28/` | 当前 S28 的 Electron 冒烟输出目录（由 `scripts/electron-smoke-test.mjs` 写入；构建后的 `smoke-unpacked.json`、`smoke-portable.json` 以当轮产线为准） |
| `android-s19/` | Android 工具链首次安装记录（`report.md`、`env.ps1`、SDK/Gradle 日志）与一份 APK 副本（未带 S 号的 `Ashen-Oath-android-debug.apk` 即此时期产物，非当前） |
| `android-s20…s24/` | 各版本 Android 构建的环境脚本（`env.ps1`）、`build-debug.log`、`apksigner-verify.log`、`aapt2-badging.txt` |
| `android-s28/` | 当前 S28 的 Android 构建/签名/badging 日志目录（随当轮构建生成） |

构建报告是证据，保留当前版本及最近历史；更早的可按需清理，但清理前确认文档未引用。

## 6. 平衡抽样 `balance-*.json`

| 文件 | 说明 |
|---|---|
| `balance-s21.json` | **当前规则基线**：S21 七列地图下的强代理抽样（A20 13/72=18.1%、A19 12/72=16.7%、A5–20 481/1152=41.75%；每日 15/16；新档案 92/144）。S22–S28 未改规则/地图，沿用此基线。 |
| `balance-s28.json` | **S28 追加 A19/A20 复核**（seeds 1..48 × 3 职业，138.3s）：A19 22/144=15.3%（K0/W6/R16）、A20 22/144=15.3%（K1/W5/R16）；两档合并 K1/96、W11/96、R32/96。仅高阶部分有效；详见 [复核文档](../docs/平衡复核-A19-A20-48种子.md)。 |
| `balance-s20.json` | S20 三列地图对照（A20 45/144=31.3%、总体 55.0%） |
| `balance-s19.json`、`balance-s19-classbot.json`、`balance-s18*.log`、`balance-s20-run.log`、`balance-s21-run.log` | 更早的抽样数据与运行日志（S19 为单步代理，仅作历史对照） |

- 没有 `balance-s24.json`：S22–S24 未做新的全量抽样，S21 24 种子仍是全量基线；S28 追加 `balance-s28.json` 仅复核 A19/A20（48 种子，A20 从 18.1% 样本回落到约 15.3%，仍略高于上限；骑士弱势稳定但 bot 仍单步）。`scripts/balance-sample.mjs` 默认输出名仍为 `artifacts/balance-s21.json`，可 `--out=` 指定新文件。
- 由 `node scripts/balance-sample.mjs`（全量约 9–12 分钟，`--quick` 快速）生成，数据可重建但耗时。

## 7. 使用约定

1. **ZIP 是归档，解压目录是 scratch**：分享/归档永远给 `*.zip`（或 `release/` 的 exe/APK）；不要把 `ashen-oath-sXX-playtest-portable/` 当成交付物。
2. **不要删除**：`fixtures/`、当前与历史 ZIP、`audit-s24/`、`ui-polish/`、当前版本的构建报告与关键交付文档引用到的报告/截图。
3. **可重建/可清理**：解压目录（用 `npm run clean:artifacts`，默认 dry-run，`-- --apply` 才删）、`.sN-zip-check/` 临时目录、旧截图与旧日志（确认无引用后）。
4. **打包/提交边界**：`artifacts/` 下的 ZIP、解压目录、日志、大截图不进版本库（`.gitignore` 已忽略，只保留本 README 与 `fixtures/`）；详见 [CONTRIBUTING](../CONTRIBUTING.md) 与 [docs/项目结构](../docs/项目结构.md)。
