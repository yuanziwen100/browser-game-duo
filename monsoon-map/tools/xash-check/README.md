# 《雨幕行动》地图离线检查工具

在 Apple Silicon Mac 上用 Xash3D FWGS 开源引擎读取自制地图和素材。需要 Xcode 命令行工具、Python 3 和可写的工具目录。无需原版游戏文件。

## 运行

终端进入本目录，先编译一次，再把示例中的 `../cstrike` 换成解压后的地图包目录或其中的 `cstrike` 目录。路径有空格时保留引号。

```sh
bash build.sh --fetch
python3 check.py "../cstrike"
```

只有 `--fetch` 会下载缺少的官方源码包。脚本会用 SHA-256 文件校验码检查版本。已有源码包时，将下列文件放进工具目录，执行 `bash build.sh` 即可离线编译。

- [Xash3D FWGS 源码包](https://codeload.github.com/FWGS/xash3d-fwgs/tar.gz/6a864b9b605f737e88de46fd4fa5528fca08f695) 保存为 `cache/engine.tar.gz`。
- [library-suffix 源码包](https://codeload.github.com/FWGS/library-suffix/tar.gz/15862369e10e5cd8621c261c86bb3b132f49f94e) 保存为 `cache/library-suffix.tar.gz`。

看到 `PASS` 表示检查通过。完整日志和各文件校验码在 `logs/last.txt`，编译信息在 `logs/build.log`。程序在 `tmp/` 内检查副本，不改动原地图，不启动联网服务。

## 检查内容和限制

- 加载 BSP 地图文件，检查光照、32 个出生点、4 个角色落地以及它们与码头救援区的平地连通性。站立范围取宽 32、深 32、高 72 个地图单位。两套网格分别间隔 8 和 5 个单位，只检查静态地面。
- 核对救援区脚下的木码头材质、天空六面接缝、总览图透明区域和 22 秒雨声的循环标记。画面渲染、角色自动跟随、游戏规则和多人对局需要在实际客户端中验证。
- 开发中可执行 `python3 check.py "../build/cs_monsoon.bsp" --assets "../cstrike"`。可选的 `python3 controls.py "../cstrike"` 用三个临时副本确认检查器能发现嵌墙、隔断和触发区错位，依赖当前关卡布局。

本目录仅含检查工具源码和脚本。编译时使用 [FWGS 引擎](https://github.com/FWGS/xash3d-fwgs/tree/6a864b9b605f737e88de46fd4fa5528fca08f695) 与 [library-suffix](https://github.com/FWGS/library-suffix/tree/15862369e10e5cd8621c261c86bb3b132f49f94e)。上游文件沿用各自授权。地图加载器的源码头标明 GPL 3.0 或更新版本，library-suffix 的源码头声明为公有领域。
