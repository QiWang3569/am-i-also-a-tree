# 我也是一棵树吗？ · Am I Also a Tree?

互动展览《我也是一棵树吗？》的宣传网页，以及 3D 展厅与互动游戏《一棵树》的完整源工程。全部为静态网页，无需后端与构建即可打开。

## 小组分工

| 成员 | 分工 | 贡献 |
| --- | --- | --- |
| 孙广侑 | 组长、技术 | 3D 展厅完整建模与优化，3D 漫游录制素材 |
| 金政翰 | 美术 | 主视觉设计；美术素材（场景示例、建模示例、投影与贴图），展品收集与定位；中期项目报告 |
| 熊俊翔 | 美术 | 部分美术素材，部分展品收集，声音素材 |
| 黄和鑫 | 技术 | 3D 展厅原始空展厅建模，互动游戏优化，图鉴图初版 |
| 王琪 | 策划 | 创意构思、空间设计稿、3D 动线定位建模；互动游戏策划、文案、初步实现与优化、图鉴图优化；宣传片制作；网站与 PPT 制作 |

## 目录

```
index.html                    宣传网页（封面、展览构思、宣传片、展品、3D 漫游、互动游戏）
assets/
  css/style.css               宣传网页样式
  js/main.js                  滚动、展品切换、平面图点位等交互
  fonts/                      思源宋体子集
  img/                        宣传网页用图
  video/promo.mp4             宣传片
  experience/3d-hall.html     3D 展厅单文件分享版（构建产物，由 hall/ 生成）
  experience/tree-game.html   《一棵树》单文件成品（构建产物，由 game/ 生成）
hall/                         3D 展厅源工程（Three.js）
  Three.js-LICENSE.txt
  README.md                    展厅说明与文件清单
  重建分享版.py                把展厅源码与游戏合并为单文件分享版
  展厅三维模型/                源码 index.html + 11 个 .js + 资源
game/                         互动游戏《一棵树》源工程（Vite + three.js + tree.js）
  README.md                   游戏说明
  一棵树游戏.html              单文件成品，可直接双击打开
  index.html                  开发入口
  src/                        界面、场景、规则、文案数据、图鉴插画
  scripts/                    内联打包、结局可达性核对、随机模拟
```

## 打开方式

- 宣传网页：双击根目录 `index.html`，或在根目录起一个本地静态服务器，例如 `python -m http.server 8080`，访问 `http://127.0.0.1:8080/`。页面的「进入漫游」「抢先试玩」链接到 `assets/experience/` 下的两个体验页。
- 3D 展厅：直接打开 `assets/experience/3d-hall.html`（单文件）；或打开 `hall/展厅三维模型/index.html` 看源码版本。操作说明见 `hall/展厅三维模型/使用说明.txt`。
- 互动游戏：直接打开 `game/一棵树游戏.html`（单文件）。

## 修改后重新生成体验页

**游戏**（需要 Node.js）：

```bash
cd game
npm install
npm run dev      # 开发地址 http://127.0.0.1:5180/
npm run build    # 重新生成 game/一棵树游戏.html
node scripts/reach-test.mjs   # 可选：核对 32 个结局都能走到
```

生成后把 `game/一棵树游戏.html` 复制到两处：`assets/experience/tree-game.html`（宣传网页用）和 `hall/展厅三维模型/一棵树游戏.html`（展厅圆厅内嵌用）。

**展厅**（需要 Python 3，只用标准库）：

```bash
cd hall
python 重建分享版.py
```

脚本会在 `hall/展厅三维模型/` 生成 `我也是一棵树吗_单文件分享版.html`，把它复制到 `assets/experience/3d-hall.html` 即更新线上体验页。请修改源码，不要直接改生成页。

## 关于宣传片文件

`assets/video/promo.mp4` 为 720p 版（1280×720，H.264，约 66 MB，3 分 02 秒），由 1080p 原片（246 MB）转码而来，已随仓库提交。1080p 原片在 `30_素材/宣传视频/16-期末介绍视频提交-孙广侑.mp4`。部署到服务器时，把本地的 `promo.mp4` 放到服务器的 `assets/video/` 下即可，网页代码无需改动。

## 素材与鸣谢

- 展厅内八件展品画芯取自同名绘本，版权归原作者及出版方所有，仅作课程展示；对外发布前请确认使用授权与署名要求。
- 配乐：《全世界失明》鲸鱼马戏团。
- 字体：思源宋体。
- 三维引擎：three.js、tree.js（均为 MIT 开源，许可见 `hall/Three.js-LICENSE.txt`）。
- AI 工具：GPT、DeepSeek、MiniMax、Gemini、GLM、即梦。
