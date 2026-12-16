# 灰渡港 · 可编辑地图

地图名是 `de_monsoon`。要直接编辑，请保留 `editable` 中这两个同级文件。

- `de_monsoon.map` 是可编辑的三维关卡。用支持 GoldSrc 引擎 Valve 220 地图格式的编辑器打开它。
- `greywater.wad` 是材质库。若编辑器未自动读取，请在编辑器中添加这份材质库。

`overview.svg` 是可编辑的矢量总览图，`harbor-layout.js` 保存了生成时采用的灰渡港布局。手工修改几何后请同步更新总览和出生点。脚本重建时以同级游戏源码里的布局为准。

已经准备好仓库里的 VHLT 制图工具后，从解压目录运行下面的命令，就可以单独将设计稿编译为游戏关卡文件。

```sh
HL_BOUNCES=2 bash monsoon-map/tools/vhlt/compile.sh editable/de_monsoon.map final
```

生成的 `editable/de_monsoon.bsp` 已内嵌材质。测试时请使用[完整安装包](https://github.com/yuanziwen100/browser-game-duo/releases/download/v1.5.0/de_monsoon.zip)里的天空、总览和雨声资源，并将你的关卡放入单独的测试副本。

若要从布局重建地图、材质、总览和三维漫游，请把本包中的 `monsoon-harbor-map` 与[同版本项目](https://github.com/yuanziwen100/browser-game-duo/tree/v1.5.0)的 `monsoon`、`monsoon-map` 放在同一级，按 `monsoon-harbor-map/README.md` 中的步骤操作。压缩包省略了通用制作工具、独立游戏原画和第三方依赖。
