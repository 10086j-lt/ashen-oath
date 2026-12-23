# 制作人员与第三方资源署名（CREDITS）

本项目《灰烬誓约 / Ashen Oath》的世界观、职业、卡牌、敌人、事件、数值、界面与代码为原创内容（© 2026）。
以下为当前已引入或参考的第三方资源及其许可。所有资源均按原许可使用，修改处已注明。

## 美术与 UI 素材

### Kenney（CC0 1.0）
- 来源：<https://kenney.nl/> · GitHub 镜像 <https://github.com/shorepine/kenney>（commit `3694c68`）
- 使用包：`UI Pack - Adventure`、`UI Adventure Pack`、`Fantasy UI Borders`、`Mobile Controls`
- 本地路径：`assets/kenney/ui/`
- 许可：Creative Commons Zero（CC0），可商用、可修改、无需署名（本项目仍在此致谢）
- 说明：仅作 UI 组件/9-slice 边框与移动端触控参考；关卡、图标与卡面另行设计。

### game-icons.net（CC BY 3.0）
- 来源：<https://github.com/game-icons/icons>（commit `82d9488`）· <https://game-icons.net/>
- 本地路径：`assets/icons/`（77 个 SVG，逐文件作者与来源见 `assets/icons/manifest.json`）
- 许可：Creative Commons Attribution 3.0（CC BY 3.0）<https://creativecommons.org/licenses/by/3.0/>
- 作者与数量：Lorc ×34、Delapouite ×32、Cathelineau ×3、Caro Asercion ×2、Sbed ×2、Skoll ×1、Game-icons.net（badges）×3
- 修改说明：移除每枚图标的全画布不透明底色路径，并将填充统一为 `currentColor`，以便在界面中用 CSS 着色为骨白/暗金/血红；未改变图标造型。
- 完整许可文本：`assets/icons/game-icons-LICENSE.txt`

### RPGUI（zlib 许可）— 已下载、暂未接入
- 来源：<https://github.com/RonenNess/RPGUI>（commit `048859e`）
- 本地路径：`vendor/rpgui/`
- 许可：zlib license；默认主题图形由 Buch（Michele Bucelli）以公有领域/CC0 发布（见仓库 README）
- 说明：作为奇幻风格网页 UI 的样式与交互参考，是否采用其皮肤待 UI 阶段决定；若使用需保留其版权声明。

## 音频

### Kenney Interface Sounds（CC0 1.0）
- 来源：<https://github.com/Calinou/kenney-interface-sounds>（commit `4596a49`），打包自 Kenney 原作
- 本地路径：`assets/audio/interface/`（101 个 WAV，含 `LICENSE.txt`）
- 用途：按钮点击、翻牌、确认、错误提示等界面音效。

### Kenney RPG Audio（CC0 1.0）
- 来源：<https://github.com/Boyquotes/kenney-rpg-audio-for-godot>（commit `22eb79b`），打包自 Kenney 原作
- 本地路径：`assets/audio/rpg/`（51 个 OGG，含 `LICENSE.txt`）
- 用途：翻书、挥砍、脚步、开门等战斗/环境音效。

## 字体（SIL Open Font License 1.1）
| 字体 | 作者/来源 | 本地路径 | 许可文件 |
|---|---|---|---|
| Cinzel | Natanael Gama · <https://github.com/google/fonts/tree/main/ofl/cinzel> | `assets/fonts/cinzel/` | `assets/fonts/cinzel/LICENSE` |
| Noto Serif SC Variable | Google · <https://github.com/google/fonts/tree/main/ofl/notoserifsc> | `assets/fonts/noto-serif-sc/` | `assets/fonts/noto-serif-sc/LICENSE` |
| ZCOOL XiaoWei | ZCOOL · <https://github.com/google/fonts/tree/main/ofl/zcoolxiaowei> | `assets/fonts/zcool-xiaowei/` | `assets/fonts/zcool-xiaowei/LICENSE` |

> 字体文件经 `@fontsource` 包（v5.3.2）转为 woff2 并按 Unicode 区间分片，便于移动端按需加载；许可保持 OFL 1.1，未修改字形。

## 仅作研究参考的开源项目（不进入发行包）

### Slay the Web
- 来源：<https://github.com/oskarrough/slaytheweb>（commit `9bf3e78`）
- 许可：GNU Affero General Public License v3.0（AGPL-3.0）
- 本地路径：`references/slaytheweb/`（**仅本地研究**，不打包、不复制其代码或素材到游戏内）
- 参考内容：卡牌/地图/战斗引擎的模块划分、数据结构与测试思路；具体实现由本项目独立编写。

### Slay The Robot（MIT，仅调研未下载）
- 来源：<https://github.com/DesirePathGames/Slay-The-Robot>
- 说明：Godot 4 的类尖塔框架，因本项目采用 Web/TS 栈而未采用；其"动作/拦截器/验证器"设计思想作为架构参考。

### 其他被调研但未采用的仓库
- `Chrisl252/spiresofazeroth`：许可证为 NOASSERTION，许可不明，未下载、未参考其代码。
- `eels/dungeon.liam.codes`（MIT）、`BigJk/end_of_eden`（MIT）：同类项目，记录为备选参考，当前未下载。

## 第三方运行库（npm）
Phaser 3、Vite、TypeScript、React（规划中）、Zustand（规划中）、Playwright、@fontsource 字体包等，均遵循各自的开源许可；正式接入时会在 `package.json` 与发行包"制作人员"页中列明。
