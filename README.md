<p align="center">
  <img src="assets/img/poster.webp" width="420" alt="《我也是一棵树吗？》主视觉">
</p>

<h1 align="center">我也是一棵树吗？ · Am I Also a Tree?</h1>

<p align="center">从一粒微光，到一片林海</p>

> “我也曾为生存而挣扎，那我也是一棵树吗？”

## 项目简介

《我也是一棵树吗？》分为「从零开始—生长！—生长！！—生长！！！」四个单元，以横向延展的环境变化呈现生命视角的转换：从仰望高大的蘑菇与花草，到与其他树木比肩、感知周围生灵，最终长成参天大树，望见无边林海。观众亦可漫游 3D 虚拟展厅，或通过互动游戏《一棵树》体验充满偶然与选择的生命旅程。

人类似乎总习惯以自身为参照辨析不同生命，却常忽略彼此相通的经验。树木与人类拥有不同的身体与时间，却同样经历生长与衰败，为生存而挣扎。或许，当我们不再执着于区分彼此，便能重新发现生命之间早已存在的连结。

这是一个关于生命的展览：不点明观众的身份，只留下想象的空间——我也是一棵树吗？还是说，我只是一阵风、一颗果子、一只离巢的鸟……

## 展览内容

| 单元 | 场景 | 视角 |
| --- | --- | --- |
| 零 从零开始 | 双层玻璃植物屏风，树影摇曳 | 观察树的起点 |
| 一 生长！ | 巨木、蘑菇屋、巨型花海，日间漏光 | 仰望高大的蘑菇与花草，感知自身的渺小 |
| 二 生长！！ | 夜间森林，星空与动物出没 | 与周围树木比肩，与更多生灵相遇 |
| 三 生长！！！ | 林海之上，飞鸟触手可及，头顶是天空 | 长成参天大树 |

沿途穿插「0号展品·这是谁的视角？」（主视觉）与八件绘本、艺术作品：

| 编号 | 作品 |
| --- | --- |
| 01 | It Starts With a Seed（Laura Knowles · Jennie Webber） |
| 02 | Mushroom Lullaby（Kenneth Kraegel） |
| 03 | The Tiny Seed（Eric Carle） |
| 04 | Du Iz Tak?（Carson Ellis） |
| 05 | Moon（Patricia Hegarty） |
| 06 | 《星月夜》（Vincent van Gogh） |
| 07 | The Song of the Tree（Coralie Bickford-Smith） |
| 08 | A Walk in the Forest（Maria Dek） |

## 线上部分

网页、3D 展厅与互动游戏都是纯静态网页，无需后端与构建即可打开。

- **宣传网页**（`index.html`）：封面、展览构思、宣传片、展品（平面图与八件展品横排）、3D 漫游入口、互动游戏入口。
- **3D 虚拟展厅**（`assets/experience/3d-hall.html`）：第一人称漫游整座展馆，可逐件看画、按 G 自动导览，圆厅内可按 E 打开《一棵树》。
- **互动游戏《一棵树》**（`assets/experience/tree-game.html`）：沉浸式“树生模拟器”。玩家随风落地，随机获得一个出生地，经历 16 个常规结局、15 个隐藏结局与 1 个真结局——结局如何，既看天意，亦看选择。
- **宣传片**（`assets/video/promo.mp4`）：3 分 02 秒，含片头观看提示；配乐为鲸鱼马戏团《全世界失明》。

## 主创团队

| 成员 | 分工 | 贡献 |
| --- | --- | --- |
| 孙广侑 | 组长、技术 | 3D 展厅完整建模与优化，3D 漫游录制素材 |
| 金政翰 | 美术 | 主视觉设计；美术素材（场景示例、建模示例、投影与贴图），展品收集与定位；中期项目报告 |
| 熊俊翔 | 美术 | 部分美术素材，部分展品收集，声音素材 |
| 黄和鑫 | 技术 | 3D 展厅原始空展厅建模，互动游戏优化，图鉴图初版 |
| 王琪 | 策划 | 创意构思、空间设计稿、3D 动线定位建模；互动游戏策划、文案、初步实现与优化、图鉴图优化；宣传片制作；网站与 PPT 制作 |

## 仓库目录

```
index.html                    宣传网页（封面、展览构思、宣传片、展品、3D 漫游、互动游戏）
assets/
  css/style.css               宣传网页样式
  js/main.js                  滚动、展品切换、平面图点位等交互
  fonts/                      思源宋体子集
  img/                        宣传网页用图（poster.webp 为主视觉）
  video/promo.mp4             宣传片（720p，约 66 MB）
  experience/3d-hall.html     3D 展厅单文件分享版（构建产物，由 hall/ 生成）
  experience/tree-game.html   《一棵树》单文件成品（构建产物，由 game/ 生成）
hall/                         3D 展厅源工程（Three.js）
  README.md                   展厅说明与文件清单
  重建分享版.py                把展厅源码与游戏合并为单文件分享版
  展厅三维模型/                源码 index.html + 11 个 .js + 资源
game/                         互动游戏《一棵树》源工程（Vite + three.js + tree.js）
  README.md                   游戏说明
  tree-game.html              单文件成品，可直接双击打开
  index.html                  开发入口
  src/                        界面、场景、规则、文案数据、图鉴插画
  scripts/                    内联打包、结局可达性核对、随机模拟
```

## 打开方式

- 宣传网页：双击根目录 `index.html`，或在根目录起一个本地静态服务器，例如 `python -m http.server 8080`，访问 `http://127.0.0.1:8080/`。页面的「进入漫游」「抢先试玩」链接到 `assets/experience/` 下的两个体验页。
- 3D 展厅：直接打开 `assets/experience/3d-hall.html`（单文件）；或打开 `hall/展厅三维模型/index.html` 看源码版本。操作说明见 `hall/展厅三维模型/使用说明.txt`。
- 互动游戏：直接打开 `game/tree-game.html`（单文件）。

## 修改后重新生成体验页

**游戏**（需要 Node.js）：

```bash
cd game
npm install
npm run dev      # 开发地址 http://127.0.0.1:5180/
npm run build    # 重新生成 game/tree-game.html
node scripts/reach-test.mjs   # 可选：核对 32 个结局都能走到
```

生成后把 `game/tree-game.html` 复制到两处：`assets/experience/tree-game.html`（宣传网页用）和 `hall/展厅三维模型/tree-game.html`（展厅圆厅内嵌用）。

**展厅**（需要 Python 3，只用标准库）：

```bash
cd hall
python 重建分享版.py
```

脚本会在 `hall/展厅三维模型/` 生成 `我也是一棵树吗_单文件分享版.html`，把它复制到 `assets/experience/3d-hall.html` 即更新线上体验页。请修改源码，不要直接改生成页。

## 关于宣传片文件

`assets/video/promo.mp4` 为 720p 版（1280×720，H.264，约 66 MB，3 分 02 秒），已随仓库提交。部署到服务器时，把本地的 `promo.mp4` 放到服务器的 `assets/video/` 下即可，网页代码无需改动。

## 素材与鸣谢

- 配乐：鲸鱼马戏团《全世界失明》，由网易云平台单曲购买后下载使用。
- 展厅内八件展品画芯取自同名绘本，版权归原作者及出版方所有，仅作课程展示；对外发布前请确认使用授权与署名要求。
- 字体：思源宋体。
- 三维引擎：three.js、tree.js（均为 MIT 开源，许可见 `hall/Three.js-LICENSE.txt`）。
- AI 工具：GPT、DeepSeek、MiniMax、Gemini、GLM、即梦。
