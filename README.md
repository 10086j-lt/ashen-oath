# 《灰烬誓约》Ashen Oath

传统西幻风格的 Roguelike 卡牌构筑游戏（类《杀戮尖塔》），面向 **Web/PWA、Windows 桌面与 Android/iOS 移动端**。

> 当前阶段：**S33 三幕主线 + 本地对局历史 & 试玩工具包 + 发布工程化 + 地图全图总览 + 战斗特效完整/精简档位 + 遭遇情报 + Boss 奖励进度条 + 全界面 UI 优化 + 地图方向键导航 + 烛屋墨牌主题 + 元进度全套 + 4 张中立牌全来源 + 动态配乐/战斗特效/原创立绘 + 中英双语 + Electron 桌面版 + Android debug APK + PWA 更新提示**。设计基线 v1.0 的规则不变，进阶 19/20 数值按抽样做平衡修订（见下文）；S33 新增本地对局历史（最近 20 局、独立 localStorage、复制种子/导出 JSON、清空）与试玩工具包；S30 已在 Android 16（API 36）x86_64 模拟器完成安装+完整一局（0 FATAL；见 [Android模拟器走查-S30](docs/Android模拟器走查-S30.md)）；S31 仍待签名证书，玩法/规则/数值/地图生成沿用 S21–S32。
> 第六至十八开发块完成第三幕与三结局/隐藏终局、职业/第三组牌/跨局统计、**进阶 1–20**、**图鉴/统计/解锁提示**、**设置页**、**每日种子**、战斗飘字、长按查看与多项 E2E；第十九开发块完成 PWA 更新提示；第二十开发块补齐快捷键 0/9 与输入框聚焦 E2E；第二十一开发块实现 **4 张中立牌**；第二十二开发块补上**普通宝箱夹层**来源并生成 S18 试玩包；第二十三开发块完成**高阶平衡修订与强代理抽样、程序化 BGM/战斗特效/原创立绘、中英双语、Electron/Capacitor 打包**并生成 S19 试玩包；第二十四开发块完成**地图体验重做、Android debug APK、女巫/游侠整回合规划代理与自检脚本**并生成 S20 试玩包；第二十五开发块完成**7 列分支地图关卡合理化与《杀戮尖塔》向墨线/羊皮纸美术主题**，生成 S21 试玩包；第二十六开发块完成**《邪恶铭刻》向“烛屋墨牌”主题（Inscryption-inspired 原创视觉）与 S22 打包**；第二十七开发块完成**地图方向键导航、Boss 战 1280×800 首屏适配、视觉 QA 补齐与 S23 打包**；第二十八开发块完成**全界面 UI 审计与全面优化（`theme-polish.css`、17 项 UI 回归、S24 打包）**；第二十九开发块完成**工程整理与开发体验（文档入口/开发指南/维护发布/项目结构、doctor/verify/clean-artifacts、旧解压产物清理、S25 打包）**；第三十开发块完成**地图遭遇情报、Boss 奖励进度条、统计网格优化与 S26 打包**；第三十一开发块完成**战斗特效完整/精简档位与 S27 打包**；第三十二开发块完成**地图全图总览（只读缩放）与 S28 打包**；第三十三开发块完成**发布工程化（CI / Issue 模板 / CHANGELOG / release manifest、S29 打包）**。详见 [第三十三开发块进度与自检](docs/progress/开发进度-第三十三开发块.md)。 第三十四开发块完成**S33 本地对局历史（最近 20 局、复制种子/导出 JSON）+ 试玩工具包（8 题问卷/记录表 CSV）**并生成 S33 打包；GitHub 仓库与 CI 首次实跑全绿。详见 [第三十四开发块进度与自检](docs/progress/开发进度-第三十四开发块.md)。

![标题页：三职业 + 开局铭文](artifacts/screenshots/desktop-title.png)
![全新档案：仅骑士可用](artifacts/screenshots/desktop-title-fresh-locked.png)

## 立即游玩

```powershell
npm.cmd run dev        # http://127.0.0.1:5173
npm.cmd run build
npm.cmd run preview    # http://127.0.0.1:4173
```

浏览器打开后可作为 PWA 安装；生产构建注册 Service Worker，离线刷新仍可进入标题页。预览地址：http://127.0.0.1:4173。

分享给他人试玩：`artifacts/ashen-oath-s33-playtest-windows-portable.zip`（51,621,678 字节；SHA-256：`A7A7B89EE80AFC6BF3A823F84C052257B56F373DD8F0644973183DD42B937716`；Windows 解压后双击 `start-windows.bat`，内置 Node 运行时；从全新档案开始，含职业/第三组牌解锁、进阶 1–20、图鉴、统计、每日试炼、设置、快捷键、战斗飘字、长按查看、PWA 更新提示、4 张中立牌全来源、动态配乐、战斗特效（完整/精简档位）、原创立绘、中英双语、7 列分支地图、烛屋墨牌主题、地图方向键、全图总览、遭遇情报、Boss 奖励进度条、全界面 UI 优化、**S33 本地对局历史 + 试玩工具包**）。Android 调试 APK：[`release/Ashen-Oath-S33-android-debug.apk`](release/Ashen-Oath-S33-android-debug.apk)（18,006,346 字节；SHA-256 `74036A9B9C3C5AC8B29AD665E637DE7A0A03477885CFBAB3C2D67A6C68BCCCA6`）；Electron 便携版：[`release/Ashen-Oath-S33-0.1.0-win-x64-portable.exe`](release/Ashen-Oath-S33-0.1.0-win-x64-portable.exe)（123,497,897 字节；SHA-256 `CB30B6C691B7FBFB53BE036C358FDF43E01B2AAE3453B99339F34CB72C200D27`）。S18–S29 包保留作历史版本。

## 已实现（截至第三十四开发块）

> **先看工程入口**：[START_HERE.md](START_HERE.md)（一分钟目录导览）· [docs/README.md](docs/README.md)（文档总入口）· [docs/项目未来规划.md](docs/项目未来规划.md)（S29+ 路线图/1.0 门禁/待拍板决策）· [docs/开发指南.md](docs/开发指南.md)（接手/扩展/排错）· [docs/维护与发布.md](docs/维护与发布.md)（版本/发布检查单）· [docs/项目结构.md](docs/项目结构.md) · [CHANGELOG.md](CHANGELOG.md)（S1–S29 更新索引）· [CONTRIBUTING.md](CONTRIBUTING.md)。日常改动用 `npm run doctor` / `npm run verify` / `npm run verify:full`；发布与产物见 [docs/维护与发布.md](docs/维护与发布.md)。下文保留完整功能与验收长文。

**三职业与 82 张职业牌 + 4 张诅咒**
- 骑士·塞德里克（75 HP，誓约 3，残破战旗）、女巫·莫伊拉（65 HP，奥能 5/最高 7，裂纹法球）、游侠·罗文（70 HP，连击点 3/最高 5，猎人徽记）。
- 每职业 24 张可获取牌（12 普通 / 8 罕见 / 4 稀有）+ 初始牌；分为 3 组：前两组初始可用，第 3 组（4 普通 + 4 罕见）在该职业完成 5 局后解锁；奖励/商店/事件随机卡牌只从已解锁牌池抽取。
- 4 张诅咒牌（贪婪、重负、悔恨、迟滞）不可打出并触发回合结束效果。
- 4 张中立牌（0 费，不绑定职业）：圣水（回复 3/5，消耗）、火把（全体 3/5 伤害，消耗）、投掷匕首（单体 4/6 伤害）、铁片（4/6 格挡）。来源：被缚的商人的“拿走一件小玩意”事件选项；商店独立“中立牌”货架（2 张，刷新一并更换，可单独购买，不占职业 5 格）；普通宝箱夹层（1 张，点击“收下”免费获得，继续则放弃）。中立牌不进入职业奖励池/第三组牌池；同名上限 3 张。
- 宝箱来源（第二十二开发块）：仅普通宝箱（遗物/金币结果）提供夹层牌，诅咒宝箱不提供；夹层牌直接展示牌名、图标与效果，未领取时继续按钮提示“放弃夹层牌并继续”。夹层选取与商店货架一样采用确定性锚点、**不消耗本局 RNG**，不改变既有宝箱判定、自动通关种子与骰子序列；已满 3 张的同名牌不进候选，全部满 3 张时宝箱无夹层牌。

**元进度与解锁**
- 骑士初始可用；女巫在首次击败第一幕 Boss（任意职业）后解锁；游侠在首次通关任意结局（任意职业）后解锁。
- 每职业第 3 组牌：该职业完成 5 局（胜利或失败均计）后解锁；未解锁时奖励/商店不出现对应 8 张牌。
- 跨局统计：完成局数、通关次数、失败次数、各结局次数；标题页显示“完成 X 局 / 通关 X 次 / 重燃·熄灭·新誓次数 / 三职业第3组牌进度”。
- 标题页锁定职业显示解锁条件且不可选择；元进度独立存于 `ashen-oath-meta-v1`（损坏/缺字段自动修复）。
- 第 3 组牌具体：骑士（连续斩、怒吼、荆棘之甲、战意、血怒、复仇、处决、誓约斩）；女巫（奥能脉冲、星火、冰霜新星、火球术、炎爆、霜火、混沌火花、霜噬）；游侠（割喉、箭雨、烟幕、磨刀、猎手本能、影袭、毒雾、毒药瓶）。

**进阶 1–20**
- 标题页新增进阶选择器：0（无进阶）–20，未解锁选项禁用；显示“已解锁最高：N / 20”；选择后显示“查看已生效的 N 项进阶效果”可展开列表；开始时把所选进阶带入本局。
- 每职业独立解锁：首次通关该职业（任意结局）解锁进阶 1；此后通关该职业当前最高进阶解锁下一级；失败、通关低于当前最高均不解锁；最高 20；同一局不重复解锁。
- 20 级效果全部实现（可叠加）：精英权重 12→18（1）→24（16）；普通/精英/Boss 伤害 +10%（2/8/9）；精英生命 +15%（3）；Boss 生命 +10%（4）与额外 +5%（19，S19 由 +15% 下调）；普通敌人生命 +10%（7）；休息回复减半（5）；起始金币 -25（6）；每幕开始加入 1 张随机诅咒（10）；药水掉率减半（11）；卡牌奖励罕见/稀有出现率相对降低 20%（12）；Boss 首次低于 50% 获得 2 力量（13）；最大生命 -10%（14）；商店价格 +25%（15，可与贪婪铭文叠加）；第一回合少抽 1 张（17）；精英开局 +2 力量（18）；伪王首次进入阶段 2 时额外获得 1 力量（20，不再回血，与 13 叠加为 +3；S19 由“回复 10% 最大生命 +3 力量”下调）。
- 地图/战斗/结算页显示当前进阶（>0 时）；休息回复预览与圣所回复一致地反映进阶 5。
- **高阶平衡、强代理与抽样**：`src/engine/auto-bot.ts` 的确定性代理 `autoRunTactical` 会按敌方意图推演、规划路线/奖励/商店/休息与药水；`scripts/balance-sample.mjs` 对 A5–20（三职业 × 24 种子）、16 个每日日期、48 个新档案种子 × 三种铭文做可复现抽样（默认写 `artifacts/balance-s21.json`）。
  - S19 数值修订（规则沿用至 S21）：A19 Boss 额外生命 +15%→+5%；A20 伪王阶段 2 不再回血、只额外 +1 力量（A13 +2 仍保留，总 +3）；A1–18 数值不变。
  - S20 将**女巫/游侠的战斗策略升级为受限整回合规划**（深度 3、每回合 600 次推演；骑士仍单步）：3 列地图下 48 种子 A20 由旧单步的 12/144（8.3%）变为 45/144（31.3%，K8/W7/R30）；上一版“女巫/游侠偏弱”的结论主要来自弱代理，S20 未再改 A19/A20 数值。
  - **S21 新 7 列地图复核**（`artifacts/balance-s21.json`，约 12 分钟，3 职业 × 24 种子/档）：A20 **13/72（18.1%）**，K1、W3、R9；A19 **12/72（16.7%）**，K0、W3、R9；A5–20 总计 **481/1152（41.75%）**。新结构使强代理整体通关率由 S20 的 55.0% 降到 41.75%，A20 由 31.3% 降到 18.1%（略高于 15% 目标上限）；每日 16 日期 **15/16**；新档案 **vigil 39、bulwark 27、hunter 26（92/144）**；三职业最高有胜进阶均为 20。该 bot 拥有完全信息且不失误，不能直接等同真人；目标是否适用需真人数据校准。
  - **S27 追加 48 种子复核**（seeds 1..48，仅 A19/A20，`artifacts/balance-s28.json`，138.3s，不改规则/代理）：A19 **22/144（15.3%；K0/W6/R16）**、A20 **22/144（15.3%；K1/W5/R16）**；两档合并 K 1/96（1.0%）、W 11/96（11.5%）、R 32/96（33.3%）。A20 的 18.1% 是 24 种子小样本上偏，扩样后仍略高于 15% 上限（95% CI 10.3–22.0%）；骑士弱势稳定（两档仅种子 3 赢 1 局，失败集中第 1 幕 Boss/精英骑士），但骑士 bot 仍为单步、女巫/游侠用整回合规划，不能直接等同真人结论；本轮不调数值，详见 [平衡复核：A19/A20 48 种子](docs/平衡复核-A19-A20-48种子.md)。 **S32 公平代理更正（96 种子）**：让骑士使用整回合规划后，A19 23/96、A20 23/96（24.0%），女巫 12/96、11/96，游侠 32/96、32/96；公平口径合计 A19 23.3%、A20 22.9%。骑士 1% 主要为单步代理低估，不应据此加强骑士；整体偏高于 5–15% 目标、女巫相对偏弱（见 [骑士整回合规划实验](docs/平衡复核-骑士整回合规划实验.md)）。
  - **S34 前置：公平口径 A5–A20 × 96 种子全曲线（2026-12-24）**：三职业全部整回合规划，**4608 局，总胜率 56.12%**；K **65.4%** / W **35.5%** / R **67.5%**；A19 **23.3%**、A20 **22.9%**（A5 87.5%→A13 58.7%→A20 22.9%）。公平口径下骑士不弱（与游侠接近），**女巫跨全曲线低约 30–32pp，是最大职业问题**；整体高进阶仍高于 5–15% 上限，但真人样本为 0，不据此直接改数值。数据 `artifacts/balance-s34-fair-full-96.json`；详见 [公平代理 A5–A20 96 种子复核](docs/平衡复核-公平代理A5-A20-96种子.md)。
  - **S32 预备实验（2026-12-24）**：让骑士改用同一受限整回合规划（仅抽样开关 `--planner-knight` / `plannerAllClasses`，默认仍单步）后：骑士 A19 **11/48（22.9%）**、A20 **12/48（25.0%）**（默认单步为 0/48、1/48）；公平口径三职业合并约 **K 24.0% / W 11.5% / R 33.3%**，A19/A20 合计约 **22.9%**。结论更正：此前“骑士 1%”主要是单步代理低估，**不应据此加强骑士**；真正需要复核的是整体高进阶难度偏高与女巫相对偏弱；不凭实验直接改数值，详见 [骑士整回合规划实验](docs/平衡复核-骑士整回合规划实验.md)。

**图鉴 / 统计 / 解锁提示**
- 标题页提供“图鉴”“统计”入口。
- 图鉴：卡牌（90，含 4 张中立牌）、遗物（30）、敌人（36）、事件（13，含保底空事件）、结局（3）五个标签；已发现显示名称/图标/描述/文本，未发现显示 `?` 占位与解锁提示；牌组/奖励/商店（含中立货架）/宝箱夹层中首次遇到的卡牌与遗物也会解锁；事件首次遇到解锁，敌人首次在战斗中遇到解锁，结局首次达成解锁。
- 统计页：完成局数、通关、失败、通关率、最快通关（分/秒）、最高已解锁进阶、三结局分布、每职业完成/通关/第三组牌/进阶进度、探索发现数。
- 解锁提示：首次解锁女巫/游侠、第三组牌或新的进阶等级时，右下角出现“新的解锁”提示条（可关闭，不持久化）。
- 元进度字段新增 `discoveredCards / discoveredRelics / discoveredEnemies / discoveredEvents`、`winsByClass`、`fastestWinMs`；旧档案缺字段自动补齐；发现数组去重并只接受已知定义 ID。

**设置**
- 标题页“设置”弹窗：总音量/音乐音量/音效音量（0–100，保存并显示）、文字大小（小/中/大）、减少动态效果、出牌方式（点击出牌 / 点击 + 拖拽出牌）、触感反馈、语言（中文 / English，即时切换并保存）、恢复默认。
- 设置独立存于 `ashen-oath-settings-v1`，不改动本局存档与元进度；损坏/缺字段自动回退默认。
- 总音量 × 音效音量作用于所有 `playSfx`；总音量 × 音乐音量作用于程序化 BGM，设置改动后 1 秒内即时生效；右上角“音效：开/关”同时静音音效与配乐。
- 文字大小通过 `.app-shell` 缩放（0.92 / 1 / 1.08）；减少动态效果近似关闭动画/过渡/平滑滚动。
- 拖拽出牌：可打的攻击牌拖到敌人，非指向牌拖到战斗区域；点击出牌仍保留；不可打出的牌会阻止拖拽。
- 触感反馈：设置开启且设备支持 `navigator.vibrate` 时，按钮点击触发短振动。
- 设置修改即时生效并持久化；E2E 验证刷新后仍保持文字大小/减少动态/拖拽/触感/总音量，并确认战斗读取拖拽模式与手牌可拖拽。
- 语言切换会同步 `<html lang>`、`document.title` 与当前界面；旧版设置缺 `language` 或值非法时回退中文，默认中文路径的所有旧文案与回归保持原样。

**每日试炼**
- 首次通关任意结局后解锁（`meta.wins > 0`）；全新档案按钮禁用并显示“首次通关后解锁”。
- 按本地日期生成固定种子、固定职业与固定开局铭文（FNV-1a 哈希）；同一天所有玩家相同起点。
- 每日使用进阶 0 与完整牌池（不随个人第三组牌解锁状态变化），保证同一天相同地图/奖励序列。
- 标题页显示日期（MM-DD）、固定职业与今日本地最佳（尚无记录 / 未通关（N 回合）/ 已通关）；点击“每日试炼”直接开局。
- 地图页显示“每日试炼 MM-DD”徽标；结算页显示每日日期。
- 本地最佳成绩 `dailyBest[日期]`：记录职业、种子、是否通关、结局、回合数、更新时间；首次记录，通关覆盖失败，同为失败取回合更远、同为通关取回合更少；不重复统计同一局。
- 每日局照常计入跨局统计、图鉴与解锁，并可随存档继续（`RunState.dailyKey`，存档 v11）。

**战斗体验：键盘快捷键 / 拖拽**
- 战斗中数字键 `1–9`、`0` 对应手牌第 1–9、10 张，可直接打出；指向敌人的牌自动选择最左侧存活敌人。
- `E` / `e` 结束回合；`Esc` 取消当前选中牌/药水，牌组弹窗打开时关闭牌组；输入框/下拉框/可编辑元素与 Ctrl/Alt/Meta 组合键不拦截。
- 手牌栏显示快捷键提示（窄屏隐藏）；快速出牌仍受费用、禁打与职业资源校验。
- 设置中选择“点击 + 拖拽出牌”后，攻击牌可真实拖到敌人、非指向牌拖到战斗区域；E2E 已执行一次真实 `dragTo` 出牌并以手牌数减少验证成功。
- 真实解锁 E2E：`?seed=6` 自动通关从“仅骑士解锁、第三组牌已解锁、女巫/游侠未解锁”的档案开始，第一幕 Boss 击败后真实弹出“新职业解锁：女巫”，通关后弹出“新职业解锁：游侠 / 骑士 进阶 1 已解锁”，脚本记录并关闭提示条后继续。
- 战斗飘字：玩家/敌人受到伤害显示红色 `-N`，回复显示绿色 `+N`；上浮淡出约 1 秒；首次进入/新战斗不误报；设置里的“减少动态效果”会缩短动画。
- 长按查看：战斗中按住手牌约 0.5 秒打开卡牌详情弹层（不消耗/不打出该牌），点击遮罩、关闭按钮或按 Esc 返回；指针移动超过 10px 取消长按，普通点击与拖拽出牌不受影响。
- 快捷键 E2E 分支：已额外验证 `Meta+e` 不触发结束回合、Esc 取消目标选中且手牌不变（`keyboardDetails` 输出 modifierIgnored/escapeCancelOk）。
- 飘字独立 E2E：`artifacts/fixtures/floater-save.json`（由 `scripts/make-floater-fixture.mjs` 通过真实 GameEngine 生成）提供可控战斗；E2E 断言红色 `-6`/绿色 `+5` 文本、红/绿色系、与敌人/玩家生命条中心距离（阈值 ±90/±110px，实测 dx≈0、dy≈43.2/5.6px）、750ms 时淡出 opacity≈0.048、约 1 秒后节点移除；修复 `.hp-block` 未建立定位上下文导致玩家飘字水平偏移 179px 的问题。

**表现层：动态配乐 / 战斗特效 / 原创立绘**
- **程序化 BGM**（`src/music.ts`，Web Audio API 原创音序，无外部音乐素材）：场景含 title（D Dorian 钟琴/竖琴）、map（行路拨弦/手鼓）、battle（E 小调 132 BPM）、elite/boss（C 和声小调 150 BPM，同曲变体）、victory / defeat / ending；全部有 pad 和声、旋律、分解和弦、低音与打击层次。
- 浏览器自动播放策略：`AudioContext` 只在首次 `pointerdown / keydown / touchend` 后创建并 resume；此前只记录场景。切换场景用独立总线交叉淡出/淡入（0.7s）+ 压缩器，避免爆音；无 AudioContext 环境静默降级、不抛错。
- 音量：增益 = 总音量 × 音乐音量 × 0.58；静音开关同时压低 BGM 与 SFX。设置保存后 `music.ts` 监听 `ashen-settings-changed` / `storage` 并每 300ms 读取设置缓存兜底，滑杆/恢复默认会在 1 秒内生效；`audio-toggle` 带 `data-music-scene`、`data-music-state` 与隐藏 `music-status`。
- **战斗特效层**（`src/ui/CombatFx.tsx`）：出牌到敌人的火星弹道、命中爆点、敌我受击抖动、格挡/治疗标签与光环、非攻击牌施法脉冲、开场/回合/阶段横幅、Boss 阶段转场闪屏；另有战斗余烬/暗角环境层。覆盖层 `pointer-events:none`，不修改 `.enemy-floaters` / `.hp-block` 结构与定位；`reduceMotion=true` 时不创建特效。
- **原创立绘**（8 张手写 SVG，`src/assets/art/`）：3 职业立绘（骑士/女巫/游侠）嵌入标题职业卡，4 个 Boss 立绘（石像骑士·瑟温/修道院长·莫尔甘/伪王·埃德里克/隐藏 Boss 初誓之影）在 Boss 战卡内展示，另有标题页月蚀/塔影远景。脚本 `s18-title-*.png`、`s18-boss-*.png`、`s18-battle-*.png` 为表现层截图样例（实际随构建版本命名）。
- **《杀戮尖塔》向墨线暗黑奇幻主题（S21）**：`src/theme-sts.css`（加载在 `styles.css` 之后，仅覆盖视觉不改变 DOM/逻辑）整体从“纯黑+金线”改为 Dark Fantasy 手绘质感——炭黑/石板/墨绿/皮革底色、粗墨线描边、黄铜件、纸张颗粒与烧灼边缘。卡牌是重点：羊皮纸卡面 + 2.5px 墨框 + 类型色内镶边 + 标题色带 + 黄铜费用球 + 金属稀有度铭牌，**攻击=锈红、技能=青绿、能力=紫金、诅咒=紫绿脏色**。标题/战斗顶栏/侧栏/手牌托盘/奖励/商店/事件/图鉴/设置/切换动画都统一换肤；`paper-grain.svg`、`ink-divider.svg`、`ink-corner.svg` 为自写纸纹/角饰，**不含任何 Slay the Spire 原素材/字体/图标**，仅借鉴墨线与色块层级。
- **羊皮纸地图（S21 阶段二）**：地图舞台改为陈年羊皮纸卷面（暖褐渐变+纸纹+茶渍/焦边+固定手绘罗盘+淡墨地形/等高线/哨塔/松树），路径为炭褐墨线（已走赭金实线/可走深红虚线/预览普鲁士蓝）；节点为手裁不规则圆章+2px 墨边，类型色（战斗锈红/事件棕/精英黑红/商店黄铜/休息青绿/宝箱金/首领紫红）；标签/里程碑纸签均为深墨色。地图头部/下一步条/inspector 用深皮革/石板侧栏与之层次配对；桌面 1280×800、移动 390、英文+大号、focus-visible、reduceMotion 均已回归。截图 `artifacts/screenshots/sts-map-desktop.png`、`sts-map-desktop-preview.png`、`sts-map-desktop-visited2.png`、`sts-map-mobile.png`、`sts-map-en.png`、`sts-map-en-mobile-large.png`；全局截图 `sts-title-desktop.png`、`sts-hand-cards.png`、`sts-compendium.png` 等（旧版对照 `sts-before-*`）。
- **《邪恶铭刻》向“烛屋墨牌”主题（S22，当前）**：新增 `src/theme-inscryption.css`（约 67.5 KB，最后加载于 `theme-sts.css`/`safe-area.css` 之后；纯覆盖层不改 DOM/逻辑）把 S21 的“石板+亮羊皮纸+鎏金英雄奇幻”换成 **Inscryption-inspired 烛光木屋牌桌 + 旧纸墨线 + 血红火漆 + CRT/胶片模拟恐怖**：焦木/炭褐/苔绿/骨白/干血红配色，木纹平铺到背景/顶栏/手牌托盘/侧栏/弹窗/地图桌底，暖烛光只做局部照明；`body::before/after` 加 1px/3px 扫描线与颗粒（低透明度，reduceMotion 关闭烛火/脉冲/稀卡闪烁）。
  - **卡牌**：旧骨灰纸 + 3px 粗墨边 + 内墨线眼符印章；标题改为暗木/铁铭牌（攻击血褐、技能橄榄黑、能力暗紫、诅咒焦黑带锈）；费用=血红火漆滴（`wax-blood.svg`）；卡图=黑底墨蚀方板 + 骨白图标 + 细扫描线；稀有度=旧贴纸/刻痕；保留四类辨识、选中/悬停/禁用/售出态与 1280/390 布局。
  - **标题/战斗**：标题木墙 + 夜森林窗（`cabin-window.svg`）+ 两侧流泪蜡烛（`candle.svg`）+ 血红火漆“开始试炼”；职业卡=木牌/旧铁框。战斗=焦木桌/账本侧栏/木牌敌人/黑底墨图窗/铁意图牌/血红能量章/骨白旧纸“结束回合”；Boss 立绘旧相框+暗角。
  - **地图**：保留 S21 的 15×7 分支结构，纸面改为灰黄带脏绿的“钉在木桌上的手绘图”：四角铁钉、暗角/茶渍、淡墨森林/山脊/带烟小屋/篝火/眼符（`map-forest-ink.svg`）；线色骨白已走 / 干血红虚线可走 / 冷灰青预览；节点=旧钱币/火漆印（类型色去饱和），里程碑=旧纸胶带；头部/下一步条/inspector=木牌/账本；所有 7 列 E2E 交互/裁切/滚动不变。
  - **其它**：奖励/休息/宝箱/商店/图鉴/统计/设置/牌组弹窗/结算/结局/事件/Boss 奖励统一木纹+墨线+铁/骨文字；新增 `wood-grain.svg`、`eye-sigil.svg`、`ink-eye-divider.svg`、`candle.svg`、`cabin-window.svg`、`wax-blood.svg`、`map-forest-ink.svg` 均为原创自写，**不含任何 Inscryption 图片/角色/Logo/字体/UI 原文件**。截图 `artifacts/screenshots/insc-title-desktop.png`、`insc-battle-desktop.png`、`insc-hand-cards.png`、`insc-map-desktop.png`、`insc-map-desktop-preview.png`、`insc-map-stage.png`、`insc-map-mobile.png`、`insc-shop.png`、`insc-compendium.png`、`insc-reward.png`、`insc-rest.png`、`insc-treasure.png`、`insc-en-*.png` 等 26 张；S21 的 `sts-*` 保留为历史对照。
- **全界面 UI 优化（S24，当前）**：基于 54 场景只读审计（`artifacts/ui-audit-s24.md`，61 张对照截图），新增最后加载的覆盖层 `src/theme-polish.css`（约 25.8KB，纯 CSS、无 `!important`）；另两处最小 JSX：设置 3 个 select 行删除重复 `<b>`、商店 header 新增桌面 `.shop-leave-top` 出口按钮。**不重做主题/不改规则**。
  - **手机标题**：三张职业卡改横向吸附滑动（`82vw` 卡、右侧露下一张）；主 CTA（开始或继续）固定底部 52px 拇指条，模态在其上；工具 2×2，每日摘要独占行；标题页高 2184→约 1173，CTA 固定在 780–832（390×844 首屏）。桌面三卡并排未变。
  - **手机 Boss**：15 遗物 fixture 下侧栏限高 124px 内滚、Boss 立绘压至 118px 高并裁切保留王冠/脸部、间距收紧；整页 1234–1354px→**844px**，结束回合与全部手牌在首屏；桌面 Boss 仍 345 限高/800 高、普通战不变。
  - **触控与字号**：≤640px 音频/标题工具/进阶下拉/铭文、牌组/放弃/重定位、结束回合、商店买/刷新、图鉴页签、设置 select/滑条等关键目标 ≥44px；手机卡牌隐藏重复 footer 小字，正文提到 12px，其它小字 ≥10–11.5px。大字号 `zoom` 1.08→**1.05** 并折算 `100dvh`/弹窗高度 + 收紧战斗/地图间距，使桌面/手机大字号战斗、桌面大字号地图、手机统计/图鉴弹窗重新收进视口（手牌/底部不裁）。
  - **长页面/反馈**：手机 Boss 侧栏 9px 亮金滚动条+底部 ▼；手机设置 select 行去重、防溢出；商店手机固定底部“离开商店”（顶部 779–830 可见），桌面 header 出口吸顶；图鉴/统计标题+图鉴页签 sticky（滚 600px 后仍可关闭/切换）；事件禁用选项提亮、宝箱夹层条带从冷青改暖墨/黄铜。
  - 新回归 `node scripts/ui-polish-check.mjs`：**17/17** 通过（手机标题 CTA/横滑/工具/触控，手机 Boss 首屏/侧栏/触控，large 战斗/地图，设置无溢出，图鉴吸顶，商店固定出口/触控）。审计截图 `artifacts/screenshots/audit-s24/`，优化后 27 张截图 `artifacts/screenshots/ui-polish/`、结果 `artifacts/ui-polish-check.json`。
- **工程整理与开发体验（S25）**：新增 7 份工程文档（`docs/README.md` 总入口、`docs/开发指南.md` 架构/数据流/7 个扩展配方/排查、`docs/维护与发布.md` 版本地图/发布门禁/产物校验、`docs/项目结构.md`、`CONTRIBUTING.md`、`artifacts/README.md`、`release/README.md`）；新增 `npm run doctor`（关键文件/版本一致性/主题加载顺序/i18n 491 键配对/夹具/本地文档链接/.gitignore 静态自检）、`npm run verify`（doctor+tsc+单测+build）、`npm run verify:full`（+ UI 17 项，自动起临时 4173）、`npm run clean:artifacts`（默认 dry-run；`--apply` 只清旧版解压目录，保留 ZIP/fixtures/release/当前版本）。更新 `.gitignore`（只保留 fixtures/README 入库）、`.editorconfig`、`.gitattributes`。本次实际清理 **20 个**旧解压目录，释放 **约 2,161.2MB**（artifacts 约 3.5GB/8974 文件 → 约 1.52GB/1726 文件）。**游戏规则/数值/UI 表现未改**；详见 [第二十九开发块](docs/progress/开发进度-第二十九开发块.md)。
- **遭遇情报 + 奖励进度 + 统计网格（S26）**：① **地图遭遇情报**：路线预览面板（`map-inspector`）新增“遭遇情报”，按当前语言显示预览节点的敌人阵容（图标+名字，多只并列），帮助在分岔前评估风险；纯只读展示，不改遭遇/奖励/路线，不增加地图页高度（大字号地图仍 1280×800）。② **Boss 奖励选择进度条**：底部常驻“选择进度 x/3 · 全部选完自动进入下一幕”与三项状态（稀有牌/Boss 遗物/新铭文），长页滚动时也能看清还差什么；底部留白 96/112px、`pointer-events:none` 不拦截选项点击；全选后仍由引擎自动推进（原审计 P2 的“sticky 确认条”因无确认按钮改为进度条）。③ **统计网格**：统计弹窗 6 项总览/3 项结局分布改等宽网格铺满宽度（桌面 6 列/3 列，手机 3 列）。i18n 新增 5 个键；`ui-polish-check` 的 `mapLargeDesktopFits` 增加情报存在性/敌人项/视口内断言，仍 17/17 通过。详见 [第三十开发块](docs/progress/开发进度-第三十开发块.md)。
- **战斗特效完整/精简档位（S27）**：设置 → 显示与文字新增“战斗特效”：完整（默认，保留全部粒子/闪屏/受击与阶段震动）或精简（命中/施法/治疗粒子 6/4/5→3/2/3、闪屏透明度 0.45、关闭受击与 Boss 阶段震动；保留伤害飘字/血条/意图/回合横幅）。写入 `html[data-fx-quality]`，持久化在 `ashen-oath-settings-v1.fxQuality`（旧设置缺字段回退 full）；`reduceMotion` 仍最高优先。仅表现层、不改规则/数值/存档。设置单测新增归一化/持久化/根元素断言；UI 回归新增 `settingsFxQuality`（默认 full→切 lite→根元素 data 属性）共 **18/18** 通过；i18n 新增 4 键。详见 [第三十一开发块](docs/progress/开发进度-第三十一开发块.md)。
- **地图全图总览（S28）**：地图右上角新增“全图总览”按钮（`data-testid="map-overview"`、`aria-pressed`），一键将 15 层×7 列棋盘只读缩成整张路线图（桌面棋盘约 784×357 于 878×399 滚动区，手机约 336×357 于 370×424；整页高度 800 不变）；总览中棋盘 `pointer-events:none` 防误触，节点/换幕自动退出，“返回路线”恢复并 `scrollToFrontier` 回到当前 frontier；只看形状/进度，不替代正常路线点选。新增 4 个 i18n 键（界面键 504）；UI 回归新增 `mapOverviewToggle` 共 **19/19** 通过；截图 `artifacts/screenshots/ui-polish/map-overview-{desktop,mobile}.png`。详见 [第三十二开发块](docs/progress/开发进度-第三十二开发块.md)。
- **本地对局历史 + 试玩工具包（S33，当前）**：新增 `src/run-history.ts`（独立 key `ashen-oath-run-history-v1`，最近 20 局，去重/坏数据容错/导出 schemaVersion 1），`store.ts` 在 victory/defeat 自动追加（不改存档 v11/元进度），`src/ui/RunHistoryPanel.tsx` 挂在「旅途统计」底部：显示职业/结果/进阶/结局/到达幕/回合/种子/时间，一键复制种子、导出 JSON、两步清空；中英新增 15 个 `history.*` 键。`docs/试玩工具包.md`（15 分钟流程+8 题问卷+话术+提示等级）、`docs/试玩记录表模板.csv` 与 GitHub 试玩 Issue 模板配套。新增 6 个单测（26 文件/**247 测试**）；完整 E2E 新增 `historyUiOk`（20 条上限/复制/导出/清空不影响元进度）与 `defeatHistoryOk`（真实失败局入历史）；UI 19/19；PWA v31。S29 旧物归档（ZIP 现 26、原生包 23、报告 23 目录）；S33 三产物见 README 顶部。详见 [第三十四开发块](docs/progress/开发进度-第三十四开发块.md)。
- **发布工程化（S29）**：新增 `.github/workflows/ci.yml`（push/PR：`verify:full`；schedule/手动：完整 E2E + 三条 map-run；Windows runner、Node 22、Edge；产物日志上传 14 天）；新增 `.github/ISSUE_TEMPLATE/bug_report.yml`、`playtest.yml`（一局一表试玩：职业/进阶/种子/结果/到达幕/困惑点/首战是否需帮助/再玩意愿）、`config.yml`、`.github/pull_request_template.md`；新增 `CHANGELOG.md`（S1–S29 索引）；新增 `npm run release:manifest`（`scripts/release-manifest.mjs`）输出 `artifacts/release-manifest.json`（三产物 size/SHA-256、dist 摘要、doctor/单测/UI/PWA/Electron/Android 佐证、git commit/tag）；`doctor` 纳入 CHANGELOG/.github/release-manifest 检查。**游戏行为/规则/数值/UI 与 S28 相同**；S29 版本脚注 + SW v27 + 重新打包。GitHub 仓库/CI 已建立并首次实跑全绿（run 51512616209；最终见第三十四开发块）。详见 [第三十三开发块](docs/progress/开发进度-第三十三开发块.md)。

**英文语言（i18n）**
- `src/i18n/` 提供 `t(key, vars)`、`useLanguage()`、`getCardDefL` / `getRelicDefL` / `getEnemyDefL` / `getEventDefL` / `getClassDefL` / `getActMetaL` / `getAscensionEffectsL` 等本地化查询；英文集中在 `content.en.ts`（按稳定 ID 映射，不改引擎规则）。
- 覆盖全部 90 张卡牌（名称/基础与升级文本）、30 遗物、10 药水、12 铭文、36 敌人及全部意图（按与引擎一致的轮转/阶段/改写逻辑生成）、全部遭遇标题/副标题、13 个事件（正文/选项/22 种禁用原因）、3 职业、3 幕、20 条进阶、3 结局与标题/地图/战斗/商店/事件/奖励/宝箱/结算/图鉴/统计/设置界面。
- 战斗日志通过 `localizeCombatLogLines` 展示层翻译：60 条参数化规则 + 17 条精确模板，覆盖当前 120 个 `pushLog` 调用点；真实 36 局日志审计 2475 条唯一中文日志全部命中，未知模板回退原文不混译。解锁提示 `localizeUnlockNotice` 可随语言切换重译。
- 设置弹窗 `settings-language` 可在中文 / English 间即时切换，保存于 `ashen-oath-settings-v1.language`，刷新后保持；同步 `<html lang>` 与 `document.title`；英文下对标题/Boss 战斗/设置做了紧凑响应式适配。

**三幕地图与节点**
- **关卡结构合理化（S21，按设计 §6.1 实现 7 列分支）**：每幕 15 层 × **7 列**；第 1 层 3–4 个普通战斗；第 2–7、9–13 层每层 3–4 个节点；第 8 层 3–4 个宝箱；第 14 层 1–3 个休息点；第 15 层 1 个居中 Boss。相邻层连线只连接同列/左右相邻列且**不交叉**；每个节点都在至少一条起点→Boss 的完整路径上（无死路），每张图至少 4 条完整路径。
  - 类型权重 45/22/12/8/13（精英 12→18→24 受进阶影响）；精英只在第 5–13 层、商店 3–13、事件 2–13、第 2 层无精英；同一路径不连续出现两个非战斗同类型；每幕至少 2 商店、2 个非第 14 层休息、3 事件、2 精英、至少 4 条完整路径经过精英。实现方式：枚举合法不交叉列/边界方案 → 随机掷类型 → 确定性修复（连续同类型/下限/精英路径）→ 全量自检（同 rng 重试，最后有保底模板）；只使用传入 rng，同种子完全可复现。
  - 120 种子 × 3 幕 + A20 40 种子 × 3 幕单元测试全部约束通过；额外 5400 张压力验证 0 违规；生成器不再使用旧 3 列交替 A/B 连线，旧 3 列地图指纹测试已删除。固定层与节点 id 仍为 `n-${row}-${col}`（col 0..6）。
- **地图交互体验（S20 保留 + S21 适配）**：
  - 固定高度地图舞台 + **自动定位**：进入、换层、换幕后按 frontier 实际 DOM 簇中心同时滚 x/y；`map-recenter` 一键回到下一步；resize 保持内容中心；减少动态时瞬移。桌面 1280×800 整页 800px（舞台内部滚动，7 列可见）；移动端 390 宽无页面横向溢出，地图容器内部横向滚动、自动对中可走节点簇。
  - 节点升级为 44px 圆章 + 类型文字标签 + 卡片式点击区（68×64）；真实路径历史 `pathNodeIds` 标记已走 ✓/实金线，当前“此处”、可走金色脉冲、未来节点收暗但仍可点击/聚焦预览；起点/第 8 层宝箱/第 14 层休整/第 15 层首领有里程碑徽标。
  - `map-next-bar` “下一步可选”大按钮条列出所有可走节点，点击即进入；右侧/移动端下方的 `map-inspector` 路线预览面板展示节点层数、类型、完整遭遇名与描述、下一层/再下一层类型计数；hover/focus/tap 未来节点可预览并钉住（不改 phase），图上冷青高亮 preview 路线；可走节点面板内有“踏入此层”主按钮。
  - **方向键导航（S23）**：焦点在 body 或地图节点时，←/→/↑/↓ 移动焦点并预览（只预览不前进），地图容器自动把目标节点滚到 x/y 中央；左右优先同层、上下优先相邻层+最近列。Enter/Space 确认（可走进入 / 未来钉住），Esc 清预览/钉住并失焦；输入框/弹窗内不劫持。页脚新增“方向键在节点间移动 · 回车确认 · Esc 取消预览”（英文同步；≤640px 隐藏）。helper `getNodeInDirection` 位于 `mapStage.ts`，E2E `mapKeyboardOk` 9/9。
  - 旧存档没有 `pathNodeIds` 时按当前节点入边回溯作视觉降级，下一次前进自动补齐；仍为存档 v11。
- 第一幕 Boss 奖励后进入第二幕；第二幕 Boss 奖励后进入第三幕；第三幕 Boss 后直接进入结局选择。
- 三幕事件池与全部 12 个事件均已实现：
  - 第一幕：熄灭的祭坛、被缚的商人、断剑墓碑、塔中赌徒、余烬试炼；
  - 第二幕新增：迷雾中的低语、修道院地窖、破损的圣像、无名的安魂曲；
  - 第三幕新增：王座前的镜厅、忘我之泉、守火者的石棺；
  - 条件事件（断剑墓碑/修道院地窖/守火者的石棺）前置条件不满足时不进入随机事件池；满足且未出现过时下一次事件必为对应真名灰烬事件。
- 商店：5 张牌（55/35/10 权重、1 张 50% 升级）+ 2 遗物 + 3 药水；25 金币刷新一次；移除服务首店 75、之后每次 +25、每店 1 次。
- 休息点：回复 30% / 升级 / 冥想 +5 最大生命 / 直接离开。
- 宝箱：10% 诅咒宝箱（可打开或放弃；打开得随机遗物 +「贪婪」），否则 70% 随机遗物 / 30% 金币（30–60）。

**真名灰烬与结局**
- 三枚真名灰烬：断剑墓碑“以余烬起誓”（1/3）、修道院地窖“拓印碑文”（2/3）、守火者的石棺“只取真名”（3/3，需已持有 2 枚）。
- 伪王·埃德里克被击败后：回复 25% 最大生命，不发放金币、卡牌、Boss 遗物或铭文，进入结局选择。
- 结局选择：重燃 / 熄灭；持有 3 枚真名灰烬时额外出现“说出真名”。所有选择前有二次确认，确定后不可更改。
- “说出真名”：回复全部生命并进入隐藏终局战 初誓之影（160 HP，两阶段，阶段 2 每回合获得 1 力量、最多 5 层）。战胜后进入最终选择（新誓 / 重燃 / 熄灭）；战败按本局失败结算。
- 结算页按所选结局展示“重燃之誓 / 熄灭之誓 / 新誓”及对应尾声，并显示真名灰烬、结局等统计。

**战斗内容**
- **Boss 战短视口首屏（S23）**：`@media (min-width:901px) and (max-height:860px)` 且 Boss 战时，右侧状态/牌堆/日志栏限制为与 Boss 卡同高（345px）并内部滚动；上下 padding/gap 收紧。1280×800 下 12 遗物 + 3 铭文 + 长记录的最坏情况整页从 **946px → 800px**，Boss 立绘保持 345px 卡高不缩水，5–6 张手牌与“结束回合”全部在首屏；手机/高视口保持原布局。E2E `bossViewportOk` 6/6，fixture 由 `scripts/make-boss-fixture.mjs` 生成。
- 第一幕：9 种普通敌人、2 种精英、Boss 石像骑士·瑟温（两阶段）。
- 第二幕：8 种普通敌人、2 种精英、Boss 修道院长·莫尔甘（两阶段，阶段 2 召唤修道院幽灵；圣歌队和声轮转等）。
- 第三幕：8 种普通敌人（王庭卫兵、灰烬法师、倦怠的狮鹫、暗影刺客、被缚的火元素、失誓骑士、王庭书记官、灰烬猎犬）、2 种精英（失誓者、龙裔卫士）、Boss 伪王·埃德里克（阶段 2 获得“不焚”：每回合开始 +2 格挡）、隐藏 Boss 初誓之影。
- 新增机制：敌人荆棘、篡夺（清空玩家力量/敏捷）、夺誓（职业资源减半）、阶段 2 回合开始被动（格挡/力量）、玩家灼烧/中毒、向弃牌堆塞诅咒、全体友方力量、召唤与召唤失败格挡等。
- 药水 10 种；药水栏初始 2 格，药水腰带 +1。
- 30 件遗物全部实现（初始 3 / 普通 9 / 罕见 10 / 稀有 5 / Boss 3）；可获取遗物池 24 件。
- 12 枚余烬铭文全部实现；首次开局固定三枚，之后随机三选一；Boss 奖励时可从未选过的铭文中再选一枚。

**平台能力**
- localStorage 自动存档 v11（含 act、ending、hiddenBossDefeated、thirdCardGroupUnlocked、ascension、职业、金币、药水、遗物、铭文、真名灰烬、Boss 奖励、宝箱夹层、地图、战斗、开局时间、统计等）；标题页“继续游戏”；坏档/旧档/已结束局拒绝。
- 结算页显示击败敌人数、用时、种子、结局、遗物、铭文、真名灰烬等统计。
- PWA：manifest、any+maskable/apple-touch 图标、Service Worker 壳/资源/图标/音效缓存、离线导航回退、旧缓存清理、安装按钮；SW 版本 v31（S33 最新构建）。
- PWA 更新提示：新 Service Worker 安装后进入 waiting，页面左下角出现“新版本可用 / 立即更新”（`pwa-update-banner` / `pwa-update`）；点击后等待中的 SW 接管并刷新，旧缓存清理、新版本缓存生效；首次安装仍正常激活。`pwa-check.mjs` 真实执行“改写版本 → 等待 → 提示 → 点击 → 刷新 → 新缓存”全流程（`updatePrompt: true`、`updateApplied: true`）。
- 音效：点击、选牌、命中、确认、胜利、失败、金币（Kenney CC0）；右上角“音效：开/关”持久化；BGM 见“表现层”。
- **Electron 桌面版**：`electron/main.cjs`（单实例/安全窗口/内置 127.0.0.1 随机端口静态服务器/来源白名单/SW 清理）、`electron/preload.cjs`；`npm run desktop:start|pack|portable`。已真实构建目录版与 S33 便携版（`release/Ashen-Oath-S33-0.1.0-win-x64-portable.exe`，123,497,897 字节；SHA-256 `CB30B6C691B7FBFB53BE036C358FDF43E01B2AAE3453B99339F34CB72C200D27`），`scripts/electron-smoke-test.mjs` 冒烟 **30/30** 与 **5/5** 通过。
- **Capacitor 原生工程**：`capacitor.config.ts`（appId `com.ashenoath.game`、webDir `dist`）；`android/` 已由 Capacitor 9.2.0 生成并同步 S33。已用外置 Temurin JDK 21 + Android SDK（platforms 37/build-tools 37）真实构建 **Android debug APK**：[`release/Ashen-Oath-S33-android-debug.apk`](release/Ashen-Oath-S33-android-debug.apk)（18,006,346 字节；SHA-256 `74036A9B9C3C5AC8B29AD665E637DE7A0A03477885CFBAB3C2D67A6C68BCCCA6`），`apksigner` v2 调试签名验证通过；未做 release 签名/AAB。真机边界：S25 在一台已连接 Android 17 真机上 `adb install -r` 成功、冷启动 728ms、前台焦点确认，随后设备断开未完成页面走查；另一台 Android 16 真机安装被系统限制 `INSTALL_FAILED_USER_RESTRICTED` 拒绝（未绕过）；S30 已在 Android 16（API 36）模拟器完成完整一局（安装/标题/地图/战斗/奖励/Boss 奖励/第二幕/失败结算/最近对局；0 FATAL、0 console/page error；详见 [Android模拟器走查-S30](docs/Android模拟器走查-S30.md)）；真机物理触摸/音频/旋转/异形屏仍待验收。`ios/` 工程已生成且 Web 资源已同步到 S33，但 Windows 上 SPM 符号链接步骤仍失败，需在 macOS 重建；无 IPA。工具链与步骤详见 [平台打包说明](docs/平台打包说明.md) 与 `artifacts/android-s33/`、`artifacts/android-s26-device/README.md`。

## 测试与验证

```powershell
npm.cmd test                    # 26 个测试文件、247 个测试（S32 1 个 + S33 6 个）
npm.cmd run build
npm.cmd run self-check          # 收尾自检：test + build + 真实浏览器快速冒烟（预览不可达时自动启动）
node scripts/doctor.mjs / npm run doctor     # 静态自检：文件/版本/主题顺序/i18n 配对/夹具/文档链接
node scripts/verify.mjs / npm run verify     # doctor + tsc + 单测 + build
npm run verify:full             # 以上 + UI 回归 19 项（自动起临时预览）
npm run clean:artifacts         # 默认 dry-run；-- --apply 才清理旧版解压目录（保留当前/ZIP/fixtures）
node scripts/ui-polish-check.mjs      # UI 回归 19 项（S24 17 + S27 1 + S28 1）：手机标题 CTA/横滑/工具/触控、手机 Boss 首屏、large 战斗/地图、设置无溢出、图鉴吸顶、商店固定出口
node scripts/make-shop-fixture.mjs     # 商店中立牌 E2E 存档（改动商店 RNG 或结构后重生成）
node scripts/make-treasure-fixture.mjs # 宝箱夹层中立牌 E2E 存档（改动宝箱 RNG 或结构后重生成）
node scripts/e2e.mjs            # 桌面/移动主流程、失败、存档继续；含商店中立牌/宝箱夹层/英文+BGM/新地图体验 独立 E2E
node scripts/e2e-map-run.mjs    # 默认 ?seed=3 + 坚壁；使用“老玩家”元进度（第三组牌已解锁）三幕 + 结局自动通关（要求 won: true）
node scripts/e2e-map-run.mjs --daily    # 每日完整局：固定测试日期 2027-01-06；验证 dailyBest 写入（约 1 分钟）
node scripts/e2e-map-run.mjs --fresh    # 全新档案：种子 19 + 坚壁；仅骑士、第三组牌未解锁、完整通关并解锁女巫/游侠
node scripts/pwa-check.mjs      # PWA manifest/SW/安装性/离线
node scripts/balance-sample.mjs # 强代理抽样：A5–20 × 三职业 × 24 种子 + 16 每日日期 + 48 种子×3 铭文（约 9 分钟；可 --quick）
npm.cmd run desktop:portable    # 重新构建 Electron 单文件便携版（先 build，产物在 release/）
node scripts/electron-smoke-test.mjs --exe "release/win-unpacked/Ashen Oath.exe" --label unpacked
# Android：先用 artifacts/android-s33/env.ps1 设置 JAVA_HOME/ANDROID_HOME（外置工具），再 cd android; .\gradlew.bat assembleDebug --no-daemon --console=plain
```

- **`?seed=3` + 坚壁自动通关（S21/S22 七列地图）**（回归脚本注入“三职业已解锁、第三组牌已解锁”的老玩家元进度；本轮起默认固定选择“坚壁”保证可复现；结局选“重燃”）：
  - 通关三幕：重燃之誓；战胜 28 场、击败敌人 45、出牌 564、伤害 1184、160 回合、最终牌组 39 张、遗物 11 件、铭文 3 枚、**真名灰烬 1/3**；
  - 访问 3 休息、3 宝箱、2 精英、4 商店、9 事件、3 首领、2 次 Boss 奖励；无脚本/控制台错误；exit 0；
  - 真实触发女巫/游侠解锁提示。
- 隐藏终局（说出真名 → 初誓之影 → 新誓）由 `act3.test.ts` 覆盖：3 枚灰烬门槛、回复全部生命、隐藏 Boss 两阶段与阶段 2 力量被动、胜利后可选择新誓、失败按失败结算；未在自动通关脚本中默认执行。
- 三幕自动冒烟（粗糙机器人，仅验证可结束与可通关，不代表真实平衡）：骑士 2/24、女巫 1/16、游侠 1/16。
- 元进度：`meta.test.ts` 覆盖默认锁定、女巫/游侠解锁条件、同一局不重复计数、完成 5 局解锁第 3 组牌、元进度读写修复、未解锁时商店不出现第 3 组牌、图鉴发现与去重、最快通关/职业胜场/解锁文案；`e2e.mjs` 另用全新上下文验证初始仅骑士可用（`freshMetaLockOk: true`），并验证图鉴/统计面板（`metaPanelsOk: true`）。自动通关脚本注入老玩家档案，因此 S21 默认种子只在“第三组牌已解锁 + 坚壁”档案下回归。
- 进阶：`ascension.test.ts` 16 个测试覆盖 20 条效果文案/等级 clamp、精英权重与地图生成结果、A11 药水掉率、A12 稀有度阈值、A2/A8/A9 三类伤害、A3/A4/A7/A14/A18/A19 生存与力量、A5/A6/A10/A15/A17、A13 与 A20 阶段力量；`meta.test.ts` 新增进阶解锁边界与全新档案解锁路径测试。`e2e.mjs` 的 `ascensionUiOk: true` 验证标题页选择进阶 5、显示 5 项效果并带入地图页。
- 图鉴/统计截图：`artifacts/screenshots/desktop-compendium.png`（图鉴结局标签）、`artifacts/screenshots/desktop-stats.png`（统计页）。
- 设置：`settings.test.ts` 5 个测试覆盖默认值、音量 clamp/非法选项回退、保存与恢复默认、损坏 JSON 回退与语言持久化/订阅/html lang；`e2e.mjs` 的 `settingsOk: true` 验证设置修改、刷新持久化及拖拽模式进入战斗，`dragPlayOk: true` 验证一次真实拖拽出牌；截图 `artifacts/screenshots/desktop-settings.png`。
- 每日：`daily.test.ts` 3 个测试覆盖日期键、固定种子/职业/铭文与解锁门槛；`meta.test.ts` 覆盖每日最佳成绩比较；`balance.test.ts`/`auto-bot.test.ts` 用战术代理回归 2027-01-06 每日种子通关；`e2e.mjs` 的 `dailyOk: true` 验证已通关档案可点击每日进入地图并出现“每日试炼”徽标；`e2e-map-run.mjs --daily`（防御感知 UI bot）完整通关固定测试日期 2027-01-06 并验证 `dailyBest`（`cleared:true`、`ending:rekindle`、`turns:126`）；截图 `artifacts/screenshots/desktop-daily-run.png` 与 `artifacts/screenshots/maprun-*.png`。
- 快捷键与解锁提示：`e2e.mjs` 的 `keyboardOk: true` 验证 E 结束回合、数字键 1 出牌与快捷键提示；`e2e-map-run.mjs` 的 `unlockNotices` 含女巫/游侠真实解锁提示并作为退出条件；截图 `artifacts/screenshots/desktop-keyboard-shortcuts.png`、`artifacts/screenshots/maprun-unlock-toast.png`。
- 飘字：`e2e.mjs` 的 `floaterOk: true` 与 `floaterDetails` 验证红色 `-6`/绿色 `+5` 文本、颜色、贴近生命条距离与 1 秒后消失；fixture 生成命令 `node scripts/make-floater-fixture.mjs`；截图 `artifacts/screenshots/floater-enemy.png`、`artifacts/screenshots/floater-player.png`。
- 长按查看与快捷键：`e2e.mjs` 的 `inspectOk: true` 验证按住手牌 650ms 打开详情、手牌 5→5 未被消耗、关闭弹层；`keyboardDetails` 为布尔值（当前 `true`），细项在 `keyboardChecks` 中验证 `modifierIgnored`、`escapeCancelOk`、`inputFocusedIgnored`、`key0Played`、`key9Played`、`key9OutOfRangeNoop`、`key0OutOfRangeNoop`、`turnNotChanged` 均为 true（0/9 场景使用 `artifacts/fixtures/keyboard-save.json`，十张手牌依序 10→9→8，8 张时 9/0 越界无操作，回合保持 1）；截图 `artifacts/screenshots/card-inspect-longpress.png`、`artifacts/screenshots/desktop-keyboard-09.png`。
- 商店中立牌独立 E2E（`shopNeutralOk: true`）：`artifacts/fixtures/shop-save.json`（种子 17、金币 1000、牌组 8 张）直接进入商店，验证中立货架 2 张（投掷匕首 54 / 火把 50）、点击第 0 张后金币 1000→946、牌组 8→9 且末尾加入 `throwing-dagger`、中立第 0 格售出而第 1 格与 5 张职业牌仍未售；16 项 `shopNeutralDetails.checks` 全部为 true，截图 `artifacts/screenshots/desktop-shop-neutral.png`。
- 宝箱夹层中立牌独立 E2E（`treasureNeutralOk: true`）：`artifacts/fixtures/treasure-save.json`（种子 1、普通宝箱、预置 `holy-water`）验证夹层展示牌名与效果、点击“收下”后牌组 10→11、金币与 RNG 不变、`nextUid+1`、遗物数不变、按钮变为“已收入牌组”并禁用；继续后进入地图且夹层字段清空；截图 `artifacts/screenshots/desktop-treasure-neutral.png`。
- 中立牌单元与边界：`neutrals.test.ts` 6 个测试覆盖 4 张定义、不进职业奖励池/第三组牌池、商店货架购买与刷新、宝箱夹层领取/不消耗 RNG/继续作废、3 张上限与全部满 3 张、诅咒宝箱不提供；`meta.test.ts` 验证商店中立货架与宝箱夹层首次见到即解锁图鉴；`save.test.ts` 验证夹层预览与领取状态存读档一致。
- 进阶验证：`ascension.test.ts` 覆盖 20 条效果文案/权重/伤害/生命/商店/开局叠加；A19 现为 Boss 最大生命 103（90×1.1×1.05），A20 为最大生命 138（120×1.1×1.05）、进阶段 2 后力量总计 3 且不回血；`balance.test.ts` 保留“进阶 1–3 都有完整通关种子”（1 级种子 3、2 级种子 7/14、3 级种子 2）与旧粗糙机器人结果；`e2e.mjs` 的 `highAscensionOk: true` 验证标题页选择进阶 20、20 项效果说明、地图 `进阶 20`、生命 67、金币 74、首回合手牌 4。
- **高阶平衡抽样（S19 历史基线，单步代理）**：`artifacts/balance-s19.json`（seeds 1..24）A19/A20 各 5/72（6.9%）；第二窗口 7/72；合并 48 种子 12/144（8.3%，K8/W2/R2）；全量 A5–20 为 335/1152。它对应 S19 单步 bot，用于对照 S20 的整回合规划代理，**不再作为当前结论**。
- **高阶平衡抽样（S21 规则/地图数据，S22/S23 未改规则仍沿用）**：`node scripts/balance-sample.mjs` 写出 `artifacts/balance-s21.json`（约 12 分钟）：**A20 13/72（18.1%，K1/W3/R9）**、**A19 12/72（16.7%，K0/W3/R9）**，A5–20 总计 **481/1152（41.75%）**；每日 16 日期 15/16（唯一败 2027-01-10）；新档案 vigil 39、bulwark 27、hunter 26（92/144）；三职业最高有胜进阶均 20。对照 S20 3 列地图（A20 45/144=31.3%，A5–20 634/1152=55.0%）：新结构使强代理总体与 A20 明显下降，A20 从超目标明显缓解到略高于 15% 上限；A19 骑士 0/24 仍需后续关注。S20 数据保留在 `artifacts/balance-s20.json`。
- **英文 + BGM E2E（`i18nOk: true`）**：设置弹窗切到 English 后标题即时变 `Ashen Oath`、`html lang=en`、`document.title=Ashen Oath`，刷新后仍为英文；开始试炼进入地图与普通战斗后，`title-screen / map-screen / battle-screen` 可见文本均无汉字（15 项 `i18nDetails.checks` 全部 true）；`audio-toggle` 的场景依次为 `title → map → battle` 且 `data-music-state=playing`，右上角按钮为 `Sound: On`；截图 `artifacts/screenshots/i18n-e2e-title-en.png`、`artifacts/screenshots/i18n-e2e-battle-en.png`。i18n 单测 26 个（`src/i18n/*.test.ts`），覆盖内容完整性、意图数字/轮转、22 种事件禁用原因、60 条日志规则 + 17 精确模板/122 条 fixture 与真实日志。
- 表现层代理验证：`s18-title-*.png`、`s18-battle-*.png`、`s18-boss-*.png` 等 22 张截图来自独立 5188 dev；实测 BGM `AudioContext=playing`、title→map→battle→boss 场景、静音/音量/恢复默认 gain 跟随、无 AudioContext 降级；飘字等价复测 dx=0、dy≈65.8、1200ms 后移除，reduceMotion 下特效节点数为 0；1280×800 标题首屏可见主按钮，390 宽无横向溢出。
- **新地图 E2E（`mapUxOk: true`，41/41 项）**：7 列行计数（15 层、各行 3–4 / 第 14 层 1–3 / 第 15 层 1、`data-col` 0..6）、48 节点 0 重叠；自动定位后桌面 4/4 可走节点都在 map-scroll 视口（scrollTop=852、舞台高 434、节点 68×64、圆章 44px），移动端内部横向滚动（scrollW 648/clientW 370、scrollLeft 70 对中簇中心）、4 个下一步按钮 174×46 两列；未来节点 `aria-disabled=true`/`disabled=false`，hover 只预览、点击钉住不改 phase；滚到顶后 `map-recenter` 0→852；下一步条点击进战斗、存档 `pathNodeIds` 记录 `n-1-2`（第二场追加）；current/frontier/lit edges/visited 均正确；移动 tap 未来节点不前进、tap 下一步条能进战斗。S22 截图 `artifacts/screenshots/insc-map-*.png`、`artifacts/screenshots/insc-en-map.png`；S21 的 `map-ux7-*` 与 `sts-map-*` 留作历史。
- **Boss 战短视口 E2E（S23，`bossViewportOk: true`，6/6 项）**：`artifacts/fixtures/boss-save.json`（第三幕伪王战、12 遗物、3 铭文、长记录）在 1280×800 下：Boss 可见、`document.scrollHeight=800`（修复前 946）、5 张手牌全部在首屏（bottom 541–776）、侧栏 `.side-panel` 限高 345 且内部可滚、`overflow-y=auto`、无 page error；截图 `artifacts/screenshots/insc-boss-1280.png`（入场横幅结束后）。
- **地图方向键 E2E（S23，`mapKeyboardOk: true`，9/9 项）**：初始预览 `n-1-0` → `ArrowRight` 到同层可走 `n-1-2`（不跳层） → `ArrowLeft` 回 `n-1-0` → `ArrowUp` 到第 2 层事件 `n-2-0`（节点仍在视口） → `Enter` 钉住不改 phase/path → `Esc` 清焦点回默认预览 → `ArrowRight` 回到可走 `n-1-2` → `Enter` 进入战斗、`phase=combat`、`pathNodeIds=["n-1-2"]`；`map-keyboard-hint` 可见；无 page error。截图 `artifacts/screenshots/insc-map-keyboard.png`。
- **收尾自检**：`npm run self-check`（`scripts/self-check.mjs`）依次跑单测、build 与真实浏览器冒烟（title→map 自动定位可见→进入战斗→手牌存在、无 console/page error、无横向溢出），保存 `artifacts/screenshots/self-check-latest.png`；S33 收尾实跑 **exit 0 / selfCheckOk:true**（结果见 `artifacts/logs/self-check-s33.log`；26 files / 247 tests；map.selectable=4/firstVisible=true/scrollTop=852、handCount=6、musicScene=battle playing、errors=[]）。
- **UI 优化回归（S24，`scripts/ui-polish-check.mjs`）**：**exit 0，uiPolishOk=true，17/17 checks，errors=0**（`artifacts/ui-polish-check.json`）。覆盖手机标题 CTA 固定+首屏、职业横向吸附、2×2 工具、触控；手机 Boss 整页 844/结束回合/全部手牌/侧栏 124 限高+可滚/触控；大字号 1280×800 与 390×844 战斗、桌面大字号地图整页收进视口；手机设置 `scrollW=clientW`/select ≥44；图鉴滚 600px 后关闭+页签吸顶可点；手机商店固定出口首屏/购买/刷新 ≥44/桌面顶部出口隐藏。
- 新档案：`auto-bot.test.ts`/`balance.test.ts` 保留种子 9 + 坚壁（第三组牌未解锁）强代理回归；`e2e-map-run.mjs --fresh` 实测全新档案（seed 19 + 坚壁）完整通关：30 胜、42 敌人、462 出牌、1172 伤害、161 回合、牌组 41、遗物 9、铭文 3、真名灰烬 3/3、3 精英、3 Boss、2 次 Boss 奖励，真实触发女巫/游侠/骑士进阶 1 解锁提示，`errors: []`。
- PWA 检查 `ok: true`、exit 0（SW v31；S33 最新构建）：可安装、SW 控制、离线标题与深链回退通过；`updatePrompt: true`、`updateApplied: true`。
- **Electron S33**：目录版冒烟 `artifacts/electron-s33/smoke-unpacked.json` 30/30 PASS，便携窗口级 `smoke-portable.json` 5/5 PASS；`artifacts/logs/electron-s33-builder.log`。
- **Android S33**：`gradlew assembleDebug` exit 0（JDK 21 / Android SDK 37 / Gradle 9.8.2）；`apksigner verify` exit 0（v2 调试签名）、`aapt2 dump badging` exit 0；APK 840 条目，`assets/public` 的 `index.html`/`sw.js`/`assets/index-DY4IYJ8e.js`/`assets/index-DcprMzNu.css` 与 dist 同 SHA-256（SW v31）。日志 `artifacts/android-s33/`；模拟器/完整真机走查见文档限制。
- 截图：`artifacts/screenshots/maprun-map-act3.png`、`maprun-event-sarcophagus.png`、`maprun-boss-act3.png`、`maprun-ending.png`、`maprun-result.png` 等。
- 手动启动预览：`npm.cmd run preview`；若 4173 被占用请先停掉旧进程。

## 设计文档（v1.0 定稿，暂停变更）

- [设计自检与定稿记录](docs/设计自检与定稿记录.md) · [设计定稿说明](docs/设计定稿说明.md) · [游戏设计文档（总纲）](docs/游戏设计文档.md) · [世界观与叙事设定](docs/世界观与叙事设定.md) · [玩法系统设计](docs/玩法系统设计.md) · [玩家视角试玩报告与修订](docs/玩家视角试玩报告与修订.md)（历史）
- 开发记录：[开发方案](docs/开发方案.md)、[第一开发块](docs/progress/开发进度-第一开发块.md)、[第二开发块](docs/progress/开发进度-第二开发块.md)、[第三开发块](docs/progress/开发进度-第三开发块.md)、[第四开发块](docs/progress/开发进度-第四开发块.md)、[第五开发块](docs/progress/开发进度-第五开发块.md)、[第六开发块](docs/progress/开发进度-第六开发块.md)、[第七开发块](docs/progress/开发进度-第七开发块.md)、[第八开发块](docs/progress/开发进度-第八开发块.md)、[第九开发块](docs/progress/开发进度-第九开发块.md)、[第十开发块](docs/progress/开发进度-第十开发块.md)、[第十一开发块](docs/progress/开发进度-第十一开发块.md)、[第十二开发块](docs/progress/开发进度-第十二开发块.md)、[第十三开发块](docs/progress/开发进度-第十三开发块.md)、[第十四开发块](docs/progress/开发进度-第十四开发块.md)、[第十五开发块](docs/progress/开发进度-第十五开发块.md)、[第十六开发块](docs/progress/开发进度-第十六开发块.md)、[第十七开发块](docs/progress/开发进度-第十七开发块.md)、[第十八开发块](docs/progress/开发进度-第十八开发块.md)、[第十九开发块](docs/progress/开发进度-第十九开发块.md)、[第二十开发块](docs/progress/开发进度-第二十开发块.md)、[第二十一开发块](docs/progress/开发进度-第二十一开发块.md)、[第二十二开发块](docs/progress/开发进度-第二十二开发块.md)、[第二十三开发块](docs/progress/开发进度-第二十三开发块.md)、[第二十四开发块](docs/progress/开发进度-第二十四开发块.md)、[第二十五开发块](docs/progress/开发进度-第二十五开发块.md)、[第二十六开发块](docs/progress/开发进度-第二十六开发块.md)、[第二十七开发块](docs/progress/开发进度-第二十七开发块.md)、[第二十八开发块](docs/progress/开发进度-第二十八开发块.md)、[第二十九开发块](docs/progress/开发进度-第二十九开发块.md)、[第三十开发块](docs/progress/开发进度-第三十开发块.md)、[第三十一开发块](docs/progress/开发进度-第三十一开发块.md)、[第三十二开发块](docs/progress/开发进度-第三十二开发块.md)、[第三十三开发块](docs/progress/开发进度-第三十三开发块.md)、[第三十四开发块](docs/progress/开发进度-第三十四开发块.md)、[试玩工具包](docs/试玩工具包.md) · [平台打包说明](docs/平台打包说明.md)

## 目录结构

```
src/
  engine/          engine / auto-bot / cards(+witch/ranger/curses) / classes / enemies / encounters / acts / map / events / relics / potions / inscriptions / rng / types + 测试
  i18n/            language / ui / content.en / content / combat-log / notices / useLanguage + 测试
  ui/              Title / Map(+MapInspector / mapStage) / Battle / Reward / Rest / Treasure / Shop / Event / BossReward / Ending / Result + CardView / EnemyView / CombatFx / Artwork / PotionBar 等
  assets/art/      3 职业立绘 + 4 Boss 立绘 + 标题远景 + 纸纹/墨线角饰 + 罗盘/地形（原创 SVG）
  App.tsx, store.ts, save.ts, audio.ts, music.ts, settings.ts, pwa.ts, styles.css, theme-sts.css, theme-inscryption.css, theme-polish.css, main.tsx
public/            icons(77) / ui / pwa-icons / audio / manifest.webmanifest / sw.js
scripts/           e2e.mjs、e2e-map-run.mjs、ui-polish-check.mjs、pwa-check.mjs、self-check.mjs、doctor.mjs、verify.mjs、clean-artifacts.mjs、balance-sample.mjs、electron-smoke-test.mjs、make-*-fixture.mjs 等
electron/, capacitor.config.ts, android/, ios/, release/（S33 Electron.exe / S33 Android debug APK）
docs/（入口 docs/README.md）、artifacts/（说明 artifacts/README.md）、assets/, preview/
```

## 已知缺口（与终版设计）

1. **元进度设计项已齐，抽样已扩但真人样本有限**：解锁提示条已由 `e2e-map-run` 真实触发；每日已有固定 2027-01-06 完整局 E2E，强代理另抽样 16 个日期（S21 为 15 胜，真实当天 2026-12-22 胜）与 48 个新档案种子 × 三种开局铭文（S21 为 39/27/26 胜 = 92/144）；但浏览器端每日/新档案完整局仍只覆盖固定样例，最佳成绩只记录回合数（无到访层/剩余生命）。
2. **隐藏终局未做浏览器端自动化**：引擎单测覆盖了完整流程与数值；`e2e-map-run` 默认只走“重燃”结局。UI 的隐藏线（说出真名/新誓）已实现但未纳入默认自动脚本。
3. **第三幕实现约定**：三幕的普通/精英遭遇组合由本原型补充（设计只给敌人表）；敌人 HP 使用设计区间代表值；圣歌队和声轮转在全部使用过后回落到第一只；第三幕 Boss 的“篡夺”按清空全部力量/敏捷、获得 2 力量实现；“不焚/不灭初誓”在敌方回合开始触发。
4. **规则近似与边界**：蛇之牙+猎人徽记叠加按 +1+1；净化香炉只覆盖已有入口；血誓圣杯覆盖全部统一治疗入口（含 Boss 回复/终局回复）；铭文开局随机非种子确定；商店 +25% 作用于刷新/移除；Boss 奖励为单页三区选择。
5. **事件实现约定**：全部 12 个事件已实现；事件 11A 的 Boss 遗物已集齐时改为随机稀有遗物；事件 10A 的回复全部生命沿用统一治疗入口（受最大生命上限约束）；无名的安魂曲生命支付不足时选项置灰。
6. **PWA/平台**：离线字体偶发回退；有安装按钮与更新提示（`updatePrompt`/`updateApplied` 已验证）。Electron 已真实构建 S33 Windows x64 目录版/便携版并通过冒烟；Android 已用外置 JDK 21 + Android SDK 真实构建 **debug APK**（v2 调试签名、静态包内容与 dist 同 hash），未做 release 签名/AAB。真机现状：S25 曾在一台已连接 Android 17 真机 `adb install -r` 成功、冷启动 728ms、前台焦点确认，随即设备断开，页面交互/音效/触控走查未完成；另一台 Android 16 真机因系统 USB 安装限制（`INSTALL_FAILED_USER_RESTRICTED`）未能安装；S30 已用 Android 16（API 36）x86_64 模拟器完成安装+完整一局（0 FATAL、0 console/page error；软件 GPU 首屏约 12–14 秒，非真机性能；见 [Android模拟器走查-S30](docs/Android模拟器走查-S30.md)）；真机仅 S25 安装+冷启动 728ms，S27–S33 未新增真机（触摸/音频/旋转/异形屏待测）。iOS 工程已生成、Web 资源已同步到 S33，但 Windows 上 SPM 符号链接失败需在 macOS 重建，**无 IPA**；未做 Windows 代码签名/自动更新，macOS/Linux Electron 仅配置未实机构建。记录见 `artifacts/android-s26-device/README.md`。
7. **表现层**：已上线程序化 BGM（7 类场景）、战斗特效层与 8 张原创 SVG 立绘/远景；S22 的 Inscryption-inspired 主题为 **原创自写**（无任何 Inscryption 图片/角色/Logo/字体/UI 原文件），只借鉴烛光木屋、旧纸墨线、血红火漆与模拟恐怖颗粒；BGM 混音听感、立绘与主题仍需真人验收；headless 只验证了 AudioContext 状态、场景切换、增益、计算样式/截图与无异常，不能代替真实扬声器试听与肉眼审美。S23 已复核现有 `maprun-ending.png`、`desktop-defeat.png`、`maprun-boss-reward-act2.png`、`maprun-boss-act3.png` 等；结局/结算/事件/Boss 奖励/统计弹窗仍无独立 fixture 逐屏截图，走共享面板 CSS 覆盖。`body::before` 扫描线 opacity .42 若低分屏觉得发糊可调低到 .3；reduceMotion 下不创建战斗特效、关闭烛火/标题闪烁/节点脉冲。
8. **平衡**：S21 24 种子基线 A20 13/72（18.1%）、A19 12/72（16.7%），A5–20 总计 481/1152（41.75%）。**S27 追加 48 种子复核**（`artifacts/balance-s28.json`）：A19/A20 均 **22/144（15.3%）**，两档合并 K 1/96（1.0%）、W 11/96（11.5%）、R 32/96（33.3%）；A20 从 18.1% 回落至约 15.3%（仍略高于 5–15% 上限，CI 10.3–22.0%）。骑士弱势稳定（仅种子 3 在 A20 赢 1 局，失败集中第 1 幕 Boss 18 次/精英骑士 8 次），但其 bot 仍单步、女巫/游侠用整回合规划，不能直接等同真人；本轮**未调数值**，建议先做公平代理/真人样本。详见 [平衡复核：A19/A20 48 种子](docs/平衡复核-A19-A20-48种子.md)。 **S32 公平代理更正（96 种子）**：让骑士使用整回合规划后，A19 23/96、A20 23/96（24.0%），女巫 12/96、11/96，游侠 32/96、32/96；公平口径合计 A19 23.3%、A20 22.9%。骑士 1% 主要为单步代理低估，不应据此加强骑士；整体偏高于 5–15% 目标、女巫相对偏弱（见 [骑士整回合规划实验](docs/平衡复核-骑士整回合规划实验.md)）。对比 S20 3 列地图 A20 45/144（31.3%）明显回落；bot 拥有完全信息且不失误，隐藏 Boss 与第三枚真名灰烬的实战难度仍仅由单测/状态构造验证。
9. **UI/地图**：S21 结构已是设计 §6.1 的 15×7 分支（每层 3–4 节点/不交叉/无死路），S22 只换视觉，S23 新增方向键导航，S24 全界面响应式/触控/大字号/长页优化；移动端 390 宽下 4 个可走节点不能一次完整显示（棋盘内部横向滚动+下一步条列出全部）；第 13 层不出现休息（连续同类型约束）；桌面 1280×800 整页 800px，S23 桌面 Boss 345px 限高、S24 手机 Boss 844 首屏（`ui-polish-check` 19/19）。更矮的窗口（如 1366×700）仍可能纵向滚动。方向键只用于预览导航，边界/焦点规则见 S23 文档；极端小屏、触屏长按/拖拽/触感真机未测。
10. **其他终版内容**：4 张中立牌已接入事件/商店/普通宝箱夹层三种来源，商店与宝箱各有独立 E2E；英文界面与战斗日志已覆盖全部内容；BGM、立绘、Electron 桌面版、Android debug APK、S22 Inscryption-inspired“烛屋墨牌”主题（烛光木屋/旧纸/血蜡/CRT）、S23 地图方向键与 Boss 800px 首屏、S24 全界面 UI 优化、S25 工程整理、S26 遭遇情报/Boss 奖励进度条/统计网格、S27 战斗特效完整/精简档位、S28 地图全图总览、S29 发布工程化、S33 本地对局历史/试玩工具包已交付，S21 StS-inspired 主题保留为历史对照。尚未完成 APK 真机 30 分钟全流程（模拟器已完成一局，见 S30 文档）、release 签名、iOS IPA、Windows 代码签名、更多语言、真人美术听感验收。
11. **进阶验证边界**：A19/A20 沿用 S19 修订（A19 Boss 额外生命 +15%→+5%；A20 取消回血、只额外 +1 力量）；`ascension.test.ts` 同步；S21 新地图强代理下 A20 为 13/72（18.1%），A19 12/72，A5–20 481/1152（41.75%）。S19/S20 的 3 列地图数据（12/144=8.3%、45/144=31.3%）保留作历史对照，不再作为当前结论。A20 的“额外阶段”通过阶段 2 额外力量体现，不是新增整套意图循环。
12. **设置/快捷键验证边界**：真实拖拽出牌 E2E 已完成一次 `dragTo`；键盘快捷键 E2E 验证了 E 结束回合、数字键 1 出牌、Meta+e 忽略、Esc 取消选中、0/9 顺序出牌与越界无操作、输入框聚焦不误触；触感反馈未在真实移动设备验证；BGM 音量 300ms 轮询 + 事件更新已验证，但未在真实移动端锁屏/切后台长时间试听。S24 大字号改为 zoom 1.05+折算，已实测 1280×800 与 390×844 战斗、桌面大字号地图、手机统计/图鉴弹窗；仍未覆盖所有极端字号/语言/屏幕组合。
13. **S24 UI 优化边界**：`theme-polish.css` 依赖 `:has(.enemy.is-boss)`（现代 Chromium/WebView 均支持）、手机标题固定 CTA 层级（z-index 45/44/模态 50+）与图鉴吸顶高度变量（--polish-head-h 桌面 72/手机 66）；后续改布局需同步。手机标题 meta 为单行横向滚动（部分初始被遮）、手机 Boss 立绘压缩至 118px、设置 checkbox input 本身仍 20×20（整行 46px 可点）、桌面≤860 设置压缩为保守处理。审计 P2 中，**S26 已补**统计 `.stats-grid` 等宽铺满与 Boss 奖励底部进度条（原“sticky 确认条”：Boss 奖励为自动推进、无确认按钮，故改为只读进度提示）；其余见 [第二十八开发块](docs/progress/开发进度-第二十八开发块.md)。
14. **S25 工程整理边界**：新增 7 份工程文档与 doctor/verify/clean-artifacts；旧版解压目录已清（20 个，释放约 2.16GB），但历史 ZIP、旧 release exe/APK 仍保留（多处历史文档引用）。已初始化本地 git（`main` 分支，基线提交；详见 [第二十九开发块](docs/progress/开发进度-第二十九开发块.md)），后续按 `.gitignore` 提交源码/文档/配置/fixtures；旧命名目录已移至 `artifacts/archive/legacy-extracted/`（不在 clean 匹配范围）；`doctor` 的 SW 规则为 Sxx→v(xx-2)。详见 [第二十九开发块](docs/progress/开发进度-第二十九开发块.md)。
15. **S26 体验优化边界**：遭遇情报是**只读预览**，按 `EncounterDef.enemies` 显示敌人图标+当前语言名称；不显示进阶后的 Boss 实际血量/意图，避免与真实战斗数值不一致；Boss 奖励底部进度条固定显示（`position:fixed`，`pointer-events:none`），长页底部留白 96/112px；若某次奖励缺某项则按实际可用段数显示 `x/total`；统计网格使用 `:has(> :nth-child(4))` 区分 6 项/3 项（现代浏览器）。Boss 奖励无“确认按钮”，全选自动推进；更矮窗口（1366×700）、地图总览缩放与真人平衡/真机完整走查仍未完成。详见 [第三十开发块](docs/progress/开发进度-第三十开发块.md)。
16. **S27 表现层档位边界**：`fxQuality` 默认 `full`；`lite` 通过根元素 `data-fx-quality` 隐藏部分粒子（命中 3/6、施法 2/4、治疗 3/5 保留）、闪屏 opacity 0.45，并在 JS 中不 push 受击/Boss 阶段震动；核心光晕、弹道、伤害飘字、血条、意图、回合横幅仍保留；`reduceMotion` 仍最高优先（全部特效关闭）。依赖 `.fx-burst/.fx-cast/.fx-heal` 子元素顺序，改 `FxNode` 需同步 CSS 与 `ui-polish-check`；i18n 键增至 500。详见 [第三十一开发块](docs/progress/开发进度-第三十一开发块.md)。
17. **S28 地图总览边界**：总览用 CSS `zoom` + 固定宽度只读缩放（桌面 `.map-board zoom:.28; width:2800px` → 784×357；≤1000px 宽 `width:1200px` → 手机约 336×357）；节点 `pointer-events:none` 不可点选，Inspector 的进入按钮仍可用且节点变化会自动退出总览；总览中节点标签约 3px 不可读，定位为看全图形状/进度，精细阅读/选择回正常路线。改 `.map-scroll` 宽度、地图行数、字号或移除 CSS zoom 时需重跑 `mapOverviewToggle` 与视觉；旧 Firefox 的 CSS zoom 表现可能不同（实测目标为 Chromium/WebView/Electron）。详见 [第三十二开发块](docs/progress/开发进度-第三十二开发块.md)。
18. **S29 发布工程化边界**：`.github/workflows/ci.yml`、Issue 模板、`CHANGELOG.md`、`npm run release:manifest` 已就位；但本机无远端仓库（`git remote -v` 为空），**CI 尚未在 GitHub 实际运行**，需用户配置远程并首次推送后验证；Issue 模板的 `bug`/`playtest` 标签需在远端创建。本块游戏行为与 S28 相同（仅版本脚注 S29/SW v27），无新玩法测试；`release-manifest.json` 在 commit/tag 前生成会记录旧 commit+dirty，发布后重跑即可。详见 [第三十三开发块](docs/progress/开发进度-第三十三开发块.md)。
19. **S32 公平代理（2026-12-24，96 种子确认）**：`auto-bot.ts` 新增仅测试用 `plannerAllClasses?: boolean`（默认 false）；`balance-sample.mjs` 新增 `--planner-knight` 与 `npm run balance:fair`，并定为后续平衡抽样标准口径（不带 flag 的默认仅用于复现历史数据）。96 种子公平样本：A19 K23/W12/R32（合计 67/288=23.3%），A20 K23/W11/R32（合计 66/288=22.9%）；两档合并 K24.0%/W12.0%/R33.3%。仅影响抽样工具，不改正式游戏；`dist` 与 S29 包 hash 不变。新增单测后现 26 文件/**247** 测试通过（S32 1 个 + S33 6 个）；A5–18 公平曲线（24 种子）与 A5–20 × 96 种子全曲线均已完成：全曲线 4608 局 56.12%，K65.4%/W35.5%/R67.5%，A19 23.3%/A20 22.9%（[全曲线报告](docs/平衡复核-公平代理A5-A20-96种子.md)）；女巫跨全曲线低约 30–32pp；真人样本与 S34 调参决策待做。详见 [骑士整回合规划实验](docs/平衡复核-骑士整回合规划实验.md)。

## 下一步

> 完整路线图、优先级矩阵、1.0 发布门禁与接下来 S30–S34 的具体工作包见 **[项目未来规划](docs/项目未来规划.md)**。以下为摘要。

1. **后续平衡**：按 [96 种子公平代理复核](docs/平衡复核-骑士整回合规划实验.md)，骑士改用整回合规划后 A19/A20 各 23/96（24.0%），公平口径合计 A19 23.3% / A20 22.9%，三职业约 K 24.0% / W 12.0% / R 33.3%。“骑士 1%”是单步代理低估，**不要据此加强骑士**；真正要处理的是整体高进阶偏易与女巫相对偏弱。公平口径 A5–20 × 96 种子全曲线已完成（[报告](docs/平衡复核-公平代理A5-A20-96种子.md)：4608 局，K65.4%/W35.5%/R67.5%，A19 23.3%/A20 22.9%）；下一步用 [试玩工具包](docs/试玩工具包.md) 收 8–12 份真人样本，再决定是否小幅加强女巫/提高高进阶难度；公平 A5–20 × 96 种子全曲线已完成：4608 局总胜率 56.12%，K65.4%/W35.5%/R67.5%，A19 23.3%/A20 22.9%（[全曲线报告](docs/平衡复核-公平代理A5-A20-96种子.md)）；女巫跨全曲线低约 30–32pp；真人样本与 S34 调参决策待做，仍不凭 bot 直接改规则。
2. **原生与桌面发布**：Android 16 模拟器已完成安装+完整一局（S30，见 [Android模拟器走查-S30](docs/Android模拟器走查-S30.md)）；还需一台允许 USB 安装的真机完成 30 分钟全流程（触摸/音频/旋转/异形屏/中端性能）；在 Android Studio 做 release 签名/AAB。在 macOS 上重建 iOS 工程并出 IPA；Windows 代码签名；可选自动更新与崩溃上报。
3. **表现层验收**：真人试听 BGM 混音/循环边界（程序化 BGM 已含普通/精英/Boss/胜利/失败/终局等场景）、审视“烛屋墨牌”的烛光/扫描线强度、灰绿旧纸地图的可读性与卡框木/铁质感统一；**动画粒子质量档位已做（S27：完整/精简）**；可继续增加 Boss 专属立绘插画与更多粒子细节。
4. **细节打磨**：地图**遭遇情报已做（S26）**，地图总览缩放已做（S28），剩余更多字号与英文长度的响应式回归、离线字体策略、触屏长按与拖拽真实设备测试；审计 P2 中统计网格/Boss 奖励底部进度条已补（S26），其余见 S24 文档；已完成的键盘方向键/ Boss 首屏见 S23，全界面优化见 S24，工程整理见 S25。
