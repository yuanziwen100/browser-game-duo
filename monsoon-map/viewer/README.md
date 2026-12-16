# 雨幕行动 · 湄岚河口三维地图

双击构建好的 `preview.html` 即可离线漫游。浏览器需要支持 WebGL 2（三维绘图接口）和 DecompressionStream（内置解压功能）。也可以把这个文件单独放到静态网页空间。浏览者不用安装其他程序，无需访问外部网站。

预览直接读取 `cs_monsoon.bsp`，也就是编译后的三维地图。可以穿过墙体看室内，移动不会触发关卡。本工具只展示地图，不包含游戏客户端、角色、碰撞、任务或联机逻辑。阴影、地面反光、灯晕和细雨由预览器绘制，进游戏后的画面会随引擎设置而变化。

## 漫游

- 点下方地点或按数字键 1 至 5，在南码头、木屋、北仓、鸟瞰和主街之间切换。按 R 回到刚选的机位。
- 拖动或用方向键环视。用 WASD 飞行，Q 下降，E 上升，Shift 加速。滚轮可以沿视线前进或后退。
- 手机上用左侧摇杆移动，右侧箭头升降，拖动画面转向。
- 按 H、双击画面或点右上角眼睛收起、恢复界面。按 F 或点全屏按钮切换全屏。浏览器不支持全屏时按钮会隐藏。
- 默认静音，有环境音时可点扬声器播放。切到后台会暂停声音。

## 重新生成预览

需要 Node.js 20.9 或更高版本。Node.js 负责在开发者电脑上运行打包脚本。保留整个 `viewer/` 源码文件夹和下表中的地图文件。目录名可按实际位置替换。

| 文件 | 用途 |
| --- | --- |
| `build/cs_monsoon.bsp` | 带内嵌纹理和静态光照的地图，须等地图编译、光照计算都结束。也可以直接用 `package/cstrike/maps/cs_monsoon.bsp` |
| `package/cstrike/gfx/env/mlstorm*.tga` | 六张天空图，文件名后缀为 rt、lf、ft、bk、up、dn |
| `package/cstrike/sound/monsoon/drizzle.wav` | 可选的环境音，缺少时隐藏声音按钮 |

以下命令在地图工程根目录运行。如果本项目或相邻 `monsoon/node_modules` 已有相关依赖，可略过第一行。单独使用时，第一行会从软件包仓库安装依赖到 `viewer/node_modules`，其余步骤均可离线进行。

```sh
npm install --prefix viewer
node viewer/build.cjs --bsp build/cs_monsoon.bsp --assets package/cstrike --out preview.html
node viewer/test.cjs --bsp build/cs_monsoon.bsp --html preview.html
```

`--assets` 指向含有 `gfx` 和 `sound` 的目录。`--out` 可指定输出文件名。加 `--quiet` 会隐藏初始界面并关闭打包时的统计输出，加 `--silent` 会省去声音文件。也可以在 `viewer/` 内依次运行 `npm run build` 和 `npm test`，输出会放在 `viewer/preview.html`。

`test.cjs` 会对照输入地图，逐项核对文件摘要、模型顶点、三角形、纹理色表和全部静态光照采样。加 `--browser` 会使用 Playwright（浏览器测试工具）在断网状态下检查五个机位和六种屏幕布局，包括模拟触屏。测试会优先使用电脑上的 Chrome，也能使用 Playwright 安装的 Chromium。加 `--shots 预览图` 会运行浏览器检查，并把截图保存到指定目录。

```sh
node viewer/test.cjs --bsp build/cs_monsoon.bsp --html preview.html --shots screenshots
```

## 固定机位与截图

在文件地址后加 `?view=4&clean=1&time=2` 可以拍摄主街。参数用 `&` 连接。

| 参数 | 效果 |
| --- | --- |
| `view=0` 至 `view=4` | 按界面顺序选择机位，编号从 0 开始 |
| `clean=1` | 隐藏所有按钮与界面图层。按 H 或双击可以恢复 |
| `time=2` | 把天气和波纹固定在第 2 秒，便于对比 |
| `pos=-376,-1319,76&look=-289,-624,160&fov=60` | 用地图坐标指定相机位置、注视点和垂直视角。三个坐标依次向东、向北、向上为正，视角单位为度 |
| `raw=1` | 关闭网页额外绘制的阴影、灯晕、雨丝、反射和动态波纹，保留地图颜色与光照 |
| `fog=0`、`rain=0`、`reflection=0` | 分别关闭距离雾、雨丝或地面反射 |
| `light=1` | 预览亮度系数，默认 1，范围 0.25 至 2.5 |

自动截图可等 `window.__MONSOON_VIEWER__.ready` 为真，再调用 `view(0)` 至 `view(4)` 切换机位。该对象的 `cameraAt(位置数组, 目标数组, 视角)` 能指定机位，`state()` 返回地图坐标，`stats.sha256` 是输入地图的文件摘要。它们都只操作本地画面。

## 实现与依赖

`bsp.cjs` 按地图文件第 30 版格式读取世界和子模型，剔除触发区域与天空边界。它按纹理坐标每 16 像素一个光照采样还原静态彩色照明。`build.cjs` 将数据、天空图、声音和程序打成一个网页。`app.js`、`render.js`、`weather.js` 和 `shell.html`、`style.css` 分别负责操控、三维绘制、天气和界面。代码针对本地图的材质和坐标设计，不加载外部模型或纹理包。

- Three.js 0.180.0 用于网页三维绘图。网页已内嵌其 MIT 许可，副本见 [THREE-LICENSE.txt](THREE-LICENSE.txt)。
- esbuild 0.25.11 仅在构建时合并网页脚本，采用 MIT 许可。
- sharp 0.35.5 可选，用于把天空图压缩成体积较小的 WebP 图像。未安装时改用内置的 PNG 图片编码，文件稍大。
- Playwright 1.62.1 仅用于浏览器测试。sharp 与 Playwright 采用 Apache 2.0 许可，均不会随网页分发。

网页内的原创地图和素材沿用地图项目的授权范围。上面的第三方软件许可仅适用于相应组件。
