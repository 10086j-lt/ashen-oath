# Android 模拟器走查记录（S30 · S33 APK）

> 日期：2026-12-24 · 设备：**Android 模拟器**（非真机）· APK：S33 debug（`release/Ashen-Oath-S33-android-debug.apk`，18,006,346 B，SHA-256 `74036A9B9C3C5AC8B29AD665E637DE7A0A03477885CFBAB3C2D67A6C68BCCCA6`）
> 结论：**首次完成一台 Android 虚拟设备的安装 + 启动 + 完整一局（到失败结算）+ S33 最近对局在 Android 上可见**；0 FATAL/ANR，0 console/page error。仍不等同于真机触摸/音频/旋转/异形屏验收（边界见 §5）。

---

## 1. 环境与工具链

| 项 | 值 |
|---|---|
| 主机 | Windows，AMD Ryzen 7 7735H，16 GB 内存，WHPX 可用（`emulator -accel-check`: WHPX 10.0.26300 usable） |
| 模拟器 | Android Emulator **37.3.10.0**（新安装到 `%LOCALAPPDATA%\AshenOathTools\android-sdk\emulator`） |
| 系统镜像 | `system-images;android-36;default;x86_64`（API 36 / Android **16**，无 Google Play；另安装 `emulator` 包） |
| AVD | `ashen_s33_api36`（pixel_6 设备配置，`ANDROID_AVD_HOME=%LOCALAPPDATA%\AshenOathTools\avd`） |
| 启动参数 | `-no-window -no-audio -no-boot-anim -gpu swiftshader_indirect -no-snapshot -no-metrics -wipe-data -memory 2048 -cores 2` |
| 设备属性 | 1080×2400，density 420，`ro.build.version.release=16`；开机约 **63 秒**（Boot completed 63244 ms） |
| 调试通道 | `adb forward tcp:9222 localabstract:webview_devtools_remote_2036` + WebView DevTools page WebSocket（原始 CDP `Runtime.evaluate` 驱动 DOM `click()`，**不是物理触摸**） |
| 工具 | `adb`（platform-tools）、`aapt2`/`apksigner` 同既有工具链；外层 Android 工具包不随仓库分发 |

> 本机无物理设备（`adb devices` 之前为空）。为推进 S30，本轮把 emulator + API 36 镜像安装进既有外置工具目录（`%LOCALAPPDATA%\AshenOathTools`，不改项目依赖/仓库）。仓库新增两个可复用的走查脚本（见 §4）。

---

## 2. 安装与冷启动

- `adb -s emulator-5554 install -r release\Ashen-Oath-S33-android-debug.apk` → `Performing Streamed Install` / **`Success`**（`artifacts/android-s30-emulator/install.log`）。
- `adb shell am start -W -n com.ashenoath.game/.MainActivity` → `Status: ok`、`LaunchState: COLD`、**`TotalTime: 3089 ms`**、`WaitTime: 3102 ms`；`mCurrentFocus=Window{… com.ashenoath.game/.MainActivity}`（`launch.log`）。
- **首屏绘制注意**：软件 GPU 模拟器上，启动后约 8 秒抓的 `s30-title.png` 只有木质背景（标题 UI 未画出）；再等待约 4–6 秒后 `s30-title2.png` 完整显示标题页；logcat 出现 2 条 `E/chromium … tile_manager … tile memory limits exceeded, some content may not draw`（启动时一次性，随后正常）。因此：`am start -W` 的 3.1s 不是“首屏可见时间”；模拟器软件渲染的首屏约 12–14 秒，**不能**当作真机/中端机冷启动基线。
- 首屏渲染完成后，标题页、地图、战斗、奖励、结算与统计弹窗的截图均正常（见 §3 证据）；状态栏/导航栏与页面不重叠（页面占 128–2274px 的可视区域，顶部/底部无内容被遮挡）。

---

## 3. 走查过程与结果

### 3.1 第一段：标题 → 开始 → 地图 → 战斗 → 奖励 → 地图 → 后台恢复（`android-emulator-walkthrough.mjs`）
| 步骤 | 结果 |
|---|---|
| 标题页 | `title-screen` 存在；标题 `灰烬誓约 · Ashen Oath`；1080×2400、DPR 3.5、`document.title` 正常（`s30-01-title.png`） |
| 点击开始试炼 | 进入地图；`ashen-oath-save-v11.run`：seed **2633350013**，knight，ascension 0，act 1，phase map（`s30-02-map.png`） |
| 选地图节点 `map-node-n-1-1` | 进入战斗；遭遇 `塔门之前`（`s30-03-battle.png`） |
| 自动出牌（优先敌人目标，无牌则结束回合；3 个循环步） | 战斗胜利 → 奖励页（`s30-04-after-battle.png`）；选 `reward-card-0` → 回到地图（`s30-05-map-after-reward.png`） |
| Home 后台 1.5s → `am start` 重新拉回 | 仍在地图；`save.run` seed/节点不变（`currentNodeId=n-1-1`）；`s30-06-resumed.png` |
| 错误 | 页面 `pageErrors=0`、`consoleErrors=0`；logcat 全程 **0 FATAL EXCEPTION / 0 AndroidRuntime FATAL / 0 ANR** |

### 3.2 第二段：继续打完第一幕 Boss 奖励 → 第二幕 → 失败结算 → 最近对局（`android-emulator-journey.mjs`）
- 自动策略：地图优先走 boss/elite/battle/rest/treasure/shop/event；战斗复用与 e2e 相同的“优先目标攻击牌，否则第一张可出牌，无牌结束回合”；处理奖励、Boss 奖励（卡/遗物/铭文依次选择）、商店离开、事件（选牌删除/升级、普通选项、遗物）、休息、宝箱（夹层中立牌只取一次再继续）。
- 实际结果（`artifacts/android-s30-emulator/journey-report.json`）：
  - 第一幕通关并领取 Boss 奖励（`boss-card` / `boss-relic` / `boss-inscription`）→ 进入 **第二幕**；
  - 第二幕：战斗、商店、事件（删牌/升级）、精英战斗；
  - 最终在第二幕精英战失败：**26 回合**、**12 分 28 秒**、**战胜 9 场**、击败敌人 **11**、出牌 **65**、伤害 **324**、最终牌组 20、遗物 5、铭文 2、真名灰烬 0/3、种子 **2633350013**（`s30-07-result.png` 显示“你倒在了灰烬之中”）；`stateCounts` 记录到 battle/result 等阶段；`ended=true`、`ok=true`。
  - **0 pageErrors / 0 consoleErrors**。
- 结算后：点「重新开始」→ 标题 → 打开「旅途统计」；`run-history` 可见，`history-row` 共 1 行：
  - 文本：`骑士 / 失败 / 进阶 0 / 第 2 幕 / 26 回合 / 种子 2633350013 / 12/24 13:25 / 复制种子`；`导出 JSON`、`清空历史`、`复制种子` 按钮均存在（`s30-08-stats-history.png` 顶部、`s30-09-history-row.png` 滚动到最近对局）；
  - `localStorage["ashen-oath-run-history-v1"]` 实际写入：`{ seed: 2633350013, classId: "knight", ascension: 0, result: "loss", ending: null, actReached: 2, turns: 26, deckSize: 20, fightsWon: 9, durationMs: 747968, recordedAt: … }`；`id=1798089165314-2633350013`。
- 统计页同时显示 `完成局数 1 / 失败 1 / 通关 0`，说明元进度照常工作，历史与统计一致。
- logcat 全量已保存 `artifacts/android-s30-emulator/s30-full-logcat.txt`：`FATAL_LIKE_LINES=0`；E/chromium 仅启动时 2 条 tile memory 警告（见 §2）。

### 3.3 真实 adb 触摸 / 硬件返回键补充验证
- **物理触摸点击（`adb shell input tap`，不是 DOM click）**：重新打开统计并滚动到「最近对局」，按 `getBoundingClientRect()` 与 DPR 2.625 换算坐标点击“复制种子”（物理坐标约 864,2132）→ 按钮文本从“复制种子”变为 **“已复制”**，统计弹窗保持打开、历史行 seed 仍为 `2633350013`。证明真实触摸事件能触发 S33 的复制种子反馈。
- **硬件返回键**：统计弹窗打开时按 `KEYCODE_BACK` → 前台回到系统 Launcher（应用退出，未拦截返回键）；随后 `am start` 重开 → 正常回到标题页，`ashen-oath-run-history-v1` 仍 1 条（seed 2633350013 / loss）、`meta.totalRuns=1`。
  - 记录为 UX 观察：返回键未映射为“关闭统计弹窗/取消”，而是直接退出 Activity；不丢档、不是崩溃；建议后续 S36（键盘/无障碍）评估是否拦截返回键关闭弹窗。

### 3.4 覆盖到的界面/流程
- [x] 标题页（职业卡、进阶、铭文、每日/图鉴/统计/设置入口可见）
- [x] 开始试炼 / 地图（15×7 路线、当前节点、路线滚动）
- [x] 普通战斗：出牌、选目标、结束回合、敌人意图/能量/格挡/生命（视觉正常）
- [x] 战斗奖励选牌 → 地图
- [x] 第一幕 Boss 战斗与 Boss 奖励（卡/遗物/铭文）
- [x] 第二幕地图 / 商店界面进入并离开 / 事件（删牌、升级）/ 精英战斗
- [x] 失败结算（ResultScreen：9 项统计、种子、重新开始）
- [x] 标题 → 旅途统计 → 最近对局（S33 在 Android 上生效、种子/结果/到达幕正确）
- [x] Home 后台 → 恢复 Activity，存档保持
- [x] 真实 adb 触摸：仅验证了统计弹窗“复制种子”按钮（`input tap` → 已复制）；**其余流程点击是 WebView DOM click**
- [ ] 真机物理触摸/长按/拖拽全流程、软键盘/输入法（本轮绝大部分用 WebView DOM click，非物理触摸）
- [ ] 音频实际听感/音频焦点（模拟器 `-no-audio`；仅确认 WebView 音频逻辑无 page error，未验收听感）
- [ ] 旋转/横竖屏切换（本轮保持竖屏：`user_rotation=0`、`accelerometer_rotation=1`；未做旋转断言）
- [ ] 异形屏/刘海/挖孔安全区、Android 17 真机、iOS（无设备/无 Mac）
- [ ] 完整通关三幕/隐藏终局（本局在第二幕精英战失败，胜利结算与第三幕留在后续）

---

## 4. 证据与复现

### 4.1 证据文件（`artifacts/android-s30-emulator/`，均不入版本库）
| 文件 | 说明 |
|---|---|
| `install.log`、`launch.log` | 安装 Success；`am start -W` 冷启动 TotalTime 3089ms |
| `s30-01-title.png` … `s30-09-history-row.png` | 标题/地图/战斗/奖励/战后地图/恢复/失败结算/统计/最近对局截图（含 8 秒时的空白 `s30-title.png` 对照）；`s30-after-touch.png` 记录一次误触到弹窗外导致关闭的中间态 |
| `walkthrough-report.json`、`walkthrough.log` | 第一段逐步结果与耗时 |
| `journey-report.json`、`journey.log` | 第二段 9 场战斗/两幕/26 回合/失败/历史；含 transitions、stateCounts、history |
| `launch-logcat.txt`、`title-logcat2.txt`、`s30-full-logcat.txt` | 冷启动/首屏/full 日志（0 FATAL） |
| `s30-event-stuck.png`、`s30-journey-event-stuck.png` | 自动化脚本调试中间态（不是产品 bug；是脚本未处理事件选牌/升级选择器，已修复） |

### 4.2 脚本
- `scripts/android-emulator-walkthrough.mjs`：通过 9222 的 WebView CDP page 驱动真实 APK；断言标题/开始/地图/战斗/奖励/后台恢复；输出 report + 截图。
- `scripts/android-emulator-journey.mjs`：从当前阶段继续，自动处理地图优先节点、战斗、奖励、Boss 奖励、商店/休息/宝箱/事件（删牌/升级/遗物）直到结算；回标题打开统计验证 S33 历史；输出 report + 截图。
- 复现前置：安装/启动 emulator（见 §1），`adb -s emulator-5554 install -r release\Ashen-Oath-S33-android-debug.apk`、启动 Activity、`adb forward tcp:9222 localabstract:webview_devtools_remote_<pid>`，然后 `node scripts/android-emulator-walkthrough.mjs`、`node scripts/android-emulator-journey.mjs`。

---

## 5. 结论、限制与下一步

1. **S30 在模拟器口径下达成**：一台 Android 16（API 36）x86_64 虚拟设备完成安装/启动/第一幕清完+Boss 奖励/第二幕/失败结算/最近对局；覆盖 0 FATAL、0 page/console error。相较此前只有 S25 真机安装+冷启动 728ms、S26 被 USB 安装限制挡住，这是首次“实际进入游戏并完整结束一局”的 Android 证据。
2. **不能宣称真机全流程通过**：模拟器（软件 GPU、`-no-audio`、大部分为 DOM click、仅 1 次真实 adb 触摸）不能替代：物理触摸/长按/拖拽全流程、软键盘输入、实际音频听感/音频焦点、旋转与后台切换的完整矩阵、异形屏/不同厂商 WebView、Android 17 真机、中端机冷启动/帧率。首屏在软件模拟器约 12–14 秒，不可当作真机性能；真机仍需按 [项目未来规划](项目未来规划.md) S30 的 30 分钟走查清单复测。
3. **观察到的现象（非阻断）**：冷启动前 ~8 秒的标题未绘制 + 2 条 Chromium tile memory 警告；等待后恢复正常。这是模拟器软件渲染路径；若真机也出现“长时间空白”需按性能项排查（S37）。
4. **脚本调试痕迹**：前两次 journey 退出非产品问题：① 宝箱“拿夹层中立牌”按钮 disabled 后脚本仍重复点击（已改为只取一次再继续）；② 事件选牌/升级面板选择器未覆盖（已补 `event-remove-card-*`/`event-upgrade-card-*` 与确认按钮）。最终 journey `ok=true`、`ended=true`。
5. **剩余 S30 真机项**：需要一台允许 USB 安装的真机（或云真机）完成 30 分钟走查，特别验证触摸/音频/旋转/安全区与中端性能；在此之前不把模拟器证据写成真机通过。
6. **返回键**：当前硬件返回键直接退出 Activity（无 in-app 拦截）；重开不丢历史/元进度/存档；作为 UX 观察记录，不阻塞 S30。
