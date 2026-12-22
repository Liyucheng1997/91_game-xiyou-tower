# 八十一难 · 倒悬塔

一款立体沙盘式的西游魔塔。灵山倒悬成塔，塔尖朝下扎进云海，悟空从塔尖往上打八十一层。

[在线游玩](https://liyucheng1997.github.io/91_game-xiyou-tower/)　也可以直接双击 `index.html`。

![标题](docs/shots/title.webp)
![第一难](docs/shots/floor1.webp)
![红孩儿](docs/shots/boss.webp)

## 玩法

- **没有随机数。** 妖怪脚下的数字就是这一战真实的损血，绿字无伤，红字必败。
- **主路不需要钥匙。** 钥匙只决定你多拿到什么，不决定你能不能过。
- **悔步不限次数**，菜单里还能回到初登任意一难时的样子。
- **七种妖怪特性**：群妖、迅捷、连击、妖法、铁骨、吸魂、煞气。
- **四门神通**，耗毫毛施展：定身法、身外身、如意棒（捅穿墙）、七十二变（越过妖怪或门）。另有筋斗云回旧关、火眼金睛看暗格。
- **每域一种机关**：长明灯、三昧风、浮骨、业火、子母井、血祭坛、情丝，最后在灵山重聚。
- **三尊远古劫主**在第 4、11、17 难，可以绕过，日后再回头。集齐三片残心才能看到真结局。共三种结局。
- 三档难度，每档都由求解器从头打到尾验证过能通关。

| 操作 | 按键 |
| --- | --- |
| 走动 | 方向键 / WASD，或直接点格子（手机可滑动） |
| 神通 | 1 2 3 4 |
| 悔步 | Z |
| 妖鉴 | E |
| 看塔、驾筋斗云 | M |
| 下楼 | 站在来路上按 Enter |
| 设置、回溯 | Esc |

标题页的「神游」可以任选一难看看，不动正式存档；也可以用 `index.html?floor=45` 直达。

旧版（v2.2）完整保留在 [`classic/`](classic/)，存档互不影响。

## 开发

玩游戏不需要构建。改源码才需要：

```powershell
npm install
npm run build      # src/ → dist/ 与 index.html
npm run dev        # 监听改动
npm test           # 地图、规则、三档难度通关
npm run floors     # 重新生成 81 层并自动平衡（几分钟）
npm run assets     # 重新抠图、打包图集（需要 Python、Pillow、OpenCV）
npm run fonts      # 新增文案后重新裁剪字体（需要 fonttools、brotli）
```

`index.html` 和 `dist/` 是构建产物，GitHub Pages 直接用它们，提交时要一并带上。

| 位置 | 内容 |
| --- | --- |
| `src/core/game.js` | 规则核心，不碰画面。游戏与求解器共用 |
| `src/data/` | 九域、妖怪、法宝、神通、剧情 |
| `src/render/` | 引擎、体素地形、精灵、特效、天空、倒悬塔 |
| `src/battle.js` | 战斗与首领演出 |
| `src/audio/audio.js` | 合成民乐，旋律是手写简谱 |
| `tools/floorgen.mjs` | 关卡生成，十层手绘 |
| `tools/sim.mjs` | 求解器玩家 |
| `tools/bake-floors.mjs` | 逐域反解妖怪数值，直到三档难度都合格 |

设计思路见 [`docs/倒悬塔设计.md`](docs/倒悬塔设计.md)，剧情底稿见 [`docs/剧情设计.md`](docs/剧情设计.md)。

使用 [three.js](https://threejs.org/)（MIT）、[霞鹜文楷](https://github.com/lxgw/LxgwWenKai)（OFL）、[马善政楷体](https://github.com/googlefonts/mashanzheng)（OFL）。
