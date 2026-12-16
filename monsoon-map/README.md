# 雨幕行动 · 湄岚河口地图

[浏览三维地图](https://yuanziwen100.github.io/browser-game-duo/monsoon/estuary/) · [安装包](https://github.com/yuanziwen100/browser-game-duo/releases/download/v1.4.0/cs_monsoon.zip) · [可编辑地图](https://github.com/yuanziwen100/browser-game-duo/releases/download/v1.4.0/cs_monsoon-source.zip) · [服务器插件](https://github.com/yuanziwen100/browser-game-duo/releases/download/v1.4.0/monsoon-match-amxx.zip)

`cs_monsoon` 是《雨幕行动》的 CS 1.6 营救地图。南码头向北穿过集市可以到达河岸木屋和北仓，两座房子分别安置两名待救援人员。场景包括双面路牌、架空木屋、可攀爬的梯子、锯木场与北岸渡口。双方各有 16 个出生点。三维预览能浏览实际编译后的建筑和光照，独立游戏的合作战役和夺讯对抗另有自己的规则。

## 选择文件

- 安装游玩请看[地图安装说明](templates/README.md)。BSP 是引擎直接读取的三维关卡。地图包括 48 种内嵌材质、六幅天空图、俯视总览和一段 22 秒的循环雨声。
- 继续编辑时，把 `cs_monsoon.map` 和 `monsoon.wad` 放在同一目录。前者是可读的关卡设计稿，后者是纹理库。以 GoldSrc / Valve 220 格式导入支持它的地图编辑器。图形编辑后的版本请另存，重新运行生成脚本会重写 `build` 下的同名文件。
- 服务器可以另装 [AMX Mod X 插件](plugin/README.md)。它只为本图增加五胜计分、地点提示和练习模式。独立游戏、地图漫游都能单独运行。
- 此图不含原版游戏文件。进入 CS 对局需要玩家各自的正版资源。[CS16Client](https://github.com/FWGS/cs16-client#installation) 负责客户端功能，[Xash3D FWGS](https://github.com/FWGS/xash3d-fwgs) 提供引擎，[ReGameDLL_CS](https://github.com/rehlds/ReGameDLL_CS) 可在兼容的服务端提供对局规则。

## 从代码构建

保留 `monsoon-map` 和 `monsoon` 两个同级文件夹。生成器读取独立游戏的场景布置及原画缩小版。以下命令从本文件所在目录运行，使用 Node.js 22.12 或更新版本。制作工具在 Apple 芯片 Mac 上验证，需安装 Apple 命令行开发工具。首次运行会下载核对过版本和文件校验值的 [VHLT-macOS](https://github.com/BryanHaley/VHLT-macOS/tree/b1fdda13ff41a9bf6a06f1a57fa6b4129e364a8c) 制图工具源码并在本地编译。

```sh
npm ci
npm run tools
npm run build
```

构建产物为 `build/cs_monsoon.map`、`build/monsoon.wad`、`build/cs_monsoon.bsp`、`build/monsoon-estuary.html` 和 `package/cstrike`。最后一步会核对预览器读到的几何、彩色光照采样与材质。

| 需要调整的内容 | 对应文件或命令 |
| --- | --- |
| 房屋、植被、路标、救援区 | `src/map.cjs`、`src/geometry.cjs` 和 `../monsoon/src/layout.js` |
| 贴图、门牌与材质库 | `src/art.cjs`、`src/wad.cjs` |
| 天空、环境声和总览图 | `src/atmosphere.cjs`、`src/overview.cjs` |
| 只重新生成地图设计稿、贴图和场景素材 | `npm run generate` |
| 快速预览修改 | `bash run.sh full fast`，随后 `npm run tour` |
| 从手工编辑后的文件单独编译 | `bash tools/vhlt/compile.sh 路径/cs_monsoon.map final` |
| 生成安装目录、地图预览和验证 | `npm run package`、`npm run tour`、`npm test` |
| 离线加载和通行检查 | [Xash3D 检查工具](tools/xash-check/README.md) |
| 预览控制和浏览器检查 | [漫游工具](viewer/README.md) |

## 1.4 交付检查

已用 Xash3D FWGS 的真实地图读取、碰撞和图像解码代码加载成品。32 个出生点、4 名待救援人员的落点和码头救援区相通。编译工具估算使用 57 个光照图块，上限为 64。在本次 FWGS 默认配置下实测使用 62 个，上限为 256。两个工具计算方法不同。

这些检查覆盖资源和静态通行。尚未在完整 CS 1.6 客户端中实测多人对局、人物自动跟随或服务器插件联动。预览器的雨滴、反射、灯晕属于预览效果。
