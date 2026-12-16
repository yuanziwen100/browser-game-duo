# 潮间游戏厅 · Tide Arcade

[**打开游戏厅**](https://yuanziwen100.github.io/browser-game-duo/)　·　[下载两款游戏的离线包](https://github.com/yuanziwen100/browser-game-duo/releases/latest/download/tide-arcade.zip)

一边是落日下的跨海赛道，一边是临海的小菜园。点下方任意一张实机截图，直接在浏览器里玩。

| [逆潮 · RIFTLINE](https://yuanziwen100.github.io/browser-game-duo/riftline/) | [小满湾 · XIAOMAN BAY](https://yuanziwen100.github.io/browser-game-duo/xiaoman-bay/) |
| :-- | :-- |
| [![逆潮实机画面，竞速艇驶向落日下的跨海大桥](riftline/preview.jpg)](https://yuanziwen100.github.io/browser-game-duo/riftline/) | [![小满湾实机画面，海边农舍和菜地](xiaoman-bay/preview.jpg)](https://yuanziwen100.github.io/browser-game-duo/xiaoman-bay/) |
| 在潮汐港和五名对手跑一圈，刷新自己的最快纪录。 | 种菜、赶海、交订单，完成农场小事后点亮灯塔花会。 |
| [开始比赛](https://yuanziwen100.github.io/browser-game-duo/riftline/) · [离线下载](https://github.com/yuanziwen100/browser-game-duo/releases/latest/download/riftline.html) · [游戏目录](riftline/) | [进入农场](https://yuanziwen100.github.io/browser-game-duo/xiaoman-bay/) · [离线下载](https://github.com/yuanziwen100/browser-game-duo/releases/latest/download/xiaoman-bay.html) · [游戏目录](xiaoman-bay/) |

## 逆潮

竞速艇自动前进，先用 **A / D** 控制转向。压过路面上的青色箭头能加速、补充能量，进入直道再按住空格冲刺。设置里可以切换对手难度、画面质量和驾驶视角。

| 转向 | 刹车 | 冲刺 | 切换视角 | 暂停 | 重新发车 | 静音 |
| --- | --- | --- | --- | --- | --- | --- |
| A / D 或 ← / → | S 或 ↓ | 按住空格 | C | Esc | R | M |

## 小满湾

点一块空地翻土，选萝卜种子播种，再浇水。点左边的蓝门睡一晚，第二天就能收第一茬。条纹棚子下的小摊收购作物，也能接订单。想赶海时，点左上角的时钟查看退潮时间。

- **鼠标和触屏**　点田格让角色走过去自动干活。按住拖过几块同类田地，可以一次安排多项工作。
- **键盘**　WASD 或方向键移动，空格或 E 行动，数字 1–5 选工具，B 打开背包，H 查看帮助，Esc 取消排队的操作或关闭窗口。
- **保存进度**　农场会尝试自动保存在当前浏览器。换设备、在网页和离线版之间切换前，先在设置里导出存档，再到另一边导入。

## 离线游玩

下载单款游戏后，直接用浏览器打开对应的 HTML 文件。下载两款合集后，先解压，再双击其中一个游戏文件。画面和声音都包含在游戏文件里，无需安装或联网。手机建议横屏。《逆潮》需要浏览器支持硬件加速，画面不流畅时可在设置中选择「流畅」。

## 源码与测试

每款游戏占一个目录。目录中的 `index.html` 是可以直接玩的版本，`src/` 放可编辑源码，`preview.jpg` 是实机截图。仓库根目录的 `index.html` 是游戏选择页。

如需修改游戏，请安装 Node.js 18 或更新版本，在仓库根目录运行以下命令。它们依次安装依赖、运行玩法测试、重新生成两款游戏的单文件版本。

```sh
npm ci
npm test
npm run build
```

《逆潮》使用 [Three.js](https://threejs.org/) 绘制三维场景，[许可声明](riftline/src/THREE-LICENSE.txt)随游戏保留。《小满湾》使用浏览器自带的二维画布绘制。两款游戏的音效均由浏览器实时合成。
