# 雨幕行动 · 灰渡港

[三维漫游](https://yuanziwen100.github.io/browser-game-duo/monsoon/harbor/) · [地图安装包](https://github.com/yuanziwen100/browser-game-duo/releases/download/v1.5.0/de_monsoon.zip) · [可编辑地图和材质](https://github.com/yuanziwen100/browser-game-duo/releases/download/v1.5.0/de_monsoon-source.zip)

`de_monsoon` 是给已有 CS 1.6 使用的原创双点爆破地图。东岸水塔广场标为金色 A，西岸货场标为青色 B。中门两侧分布着 A 长街、A 短道、B 货廊和 B 侧巷。南北两岸各有 16 个出生位置，地图提供两个原生目标区，回合规则由现有游戏处理。安装请看[安装说明](templates/README.md)。本项目不含商业地图、客户端文件或游戏插件。

三维漫游从实际编译的关卡读取建筑、表面材质和光照。可切换中门、A 水塔、B 货场、鸟瞰和 B 货廊五个视角。点左上角地名或按 M 打开北向路线图，亮色圆点表示当前位置，尖角指示面向。鼠标或触摸拖动可环视。雨滴和反射等属于漫游的展示效果。

## 从代码重建

保留同级的 `monsoon`、`monsoon-map` 和 `monsoon-harbor-map`。前者提供布局和项目原画，第二个目录提供制作工具和三维查看器。下列命令从本目录执行，使用 Node.js 22.12 或更新版本、Python 3 和 Bash。随仓库提供的 VHLT 制图工具构建脚本适用于安装了 Apple 命令行开发工具的 Apple 芯片 Mac。

```sh
(cd ../monsoon-map && npm ci && npm run tools)
bash run.sh final
```

第一行用于首次准备依赖，可能需要联网。已有依赖和编译工具时只运行第二行即可离线生成成品。也可将环境变量 `VHLT_BIN` 指向已有的 `hlcsg`、`hlbsp`、`hlvis`、`hlrad` 四个程序所在目录。脚本将共享工具临时放入本目录里的 `.stage`，不会改写另一张地图的成品。

| 产物 | 用途 |
| --- | --- |
| `release/de_monsoon.zip` | 安装说明及完整 `cstrike` 游戏资源目录 |
| `release/de_monsoon-source.zip` | 可编辑地图、材质库、矢量总览、布局快照及本目录源码 |
| `release/de_monsoon.bsp` | 引擎可直接读取的三维关卡，单文件不含天空、雨声和总览 |
| `release/monsoon-harbor.html` | 可单独离线打开的三维漫游网页 |
| `build/de_monsoon.map` 和 `build/greywater.wad` | 设计稿和材质库，重新运行构建会重写，手工修改前请另存 |
| `package/cstrike` | 安装包中对应的目录，供本地检查 |

只想快速预览可运行 `bash run.sh fast`，该命令更新本地地图和漫游，保留上一次正式发布文件。只改漫游时运行 `npm run tour`。直接编辑和单独编译地图见[编辑说明](templates/EDIT.md)。

## 修改和核对

- 独立游戏的 [harbor-layout.js](../monsoon/src/harbor-layout.js) 决定房屋、通道、障碍、目标区和起点。`src/map.cjs` 按每米 40 个引擎单位转换，北为正 Y。原有每队五个起点扩展为十六个。目标区用十六边形近似圆形，因此边缘与独立游戏略有出入。两种游戏各有自己的移动规则。
- `src/art.cjs` 绘制路牌和目标标志。`src/overview.cjs` 从同一坐标生成 1024 × 768 的游戏总览图和两倍尺寸的漫游路线图。`src/tour.cjs`、`src/tour.css` 和 `src/locations.js` 负责五个视角、地名和定位。
- `npm test` 核对源布局、编译出的地图对象、材质、光照、安装目录和漫游。`npm run test:browser` 使用本机 Chrome 的无窗口静音模式，在桌面和手机尺寸下检查离线操作。
- `npm run test:engine` 调用 Xash3D FWGS 开源引擎的实际地图读取和碰撞代码，检查双方起点、九个命名地点、两个目标区、四个观战位置以及天空、雨声和总览。该项在 Apple 芯片 Mac 上运行，需要先按[引擎检查说明](../monsoon-map/tools/xash-check/README.md)备好两份源码包，或将 `XASH_CACHE` 指向它们所在的目录。

本次编译工具估算使用 44 个光照图块，上限为 64。另用 Xash3D FWGS 的默认 128 像素图块分配方式测得 47 个，上限为 256。两种计算方式对全部有效光照采样的尺寸判断一致。已检查静态通行和文件加载，尚未在完整 CS 1.6 客户端中实测多人回合。
