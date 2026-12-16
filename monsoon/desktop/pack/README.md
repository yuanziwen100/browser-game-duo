# 打包《雨幕行动》桌面版

游戏页面、三维人物和声音放在同一个应用里。桌面版附带 Electron，也就是负责显示游戏和连接局域网的桌面运行环境。玩家不用另装开发工具。

| 下载文件 | 对应电脑 | 打开方式 |
| --- | --- | --- |
| `monsoon-mac-arm64.zip` | Apple 芯片 Mac，macOS 13 或更新 | 解压后打开「雨幕行动.app」 |
| `monsoon-mac-x64.zip` | Intel 芯片 Mac，macOS 13 或更新 | 解压后打开「雨幕行动.app」 |
| `monsoon-win-x64.exe` | 64 位 Windows 10 或更新 | 双击运行，启动时会将游戏展开到临时目录 |

Mac 包使用本地签名，方便在构建机上验证应用的完整性。Windows 包没有开发者证书，Mac 包也没有经过 Apple 公证。通过网络下载时，系统可能提示无法确认开发者。可在游戏厅直接试玩网页版。

## 重复启动

同一电脑账户只保留一个游戏窗口。再次打开时会恢复最小化或隐藏的窗口，并保留当前对局。游戏完全退出后可重新打开。房主和朋友应分别使用各自的电脑。

## 在 Mac 上构建

需要 Node.js 22.12 或更新版本、Python 3.9 或更新版本及 Apple 命令行开发工具。在游戏的 monsoon 目录生成游戏单页，再打包桌面版。

```sh
npm ci
npm run build
cd desktop/pack
npm ci --ignore-scripts
python3 build.py ../../dist/monsoon.html "$HOME/Downloads/Monsoon-build"
```

脚本接受游戏页面路径和输出目录。默认生成表中的三个文件，同名旧包会更新。只打一个包时，附加参数 `--target mac-arm64`、`--target mac-x64` 或 `--target win-x64`。游戏页面与桌面入口应来自同一版源码。

- `--cache` 后面接下载缓存目录。如果已有文件，脚本会重新核对 SHA-256，也就是通过文件内容计算出的校验值。
- `--electron-mirror` 后面可接 HTTPS 镜像根地址，例如 `https://registry.npmmirror.com/-/binary/electron/`。镜像文件仍需匹配官方校验值。
- `--sevenzip` 后面接 7-Zip 的 `7zz` 程序路径。脚本会把 Windows 包解到独立的临时目录，逐个比对内部文件。Mac 包会自动解压并再次检查签名、芯片架构和游戏文件。

构建使用 [Electron 45.7.0](https://github.com/electron/electron/releases/tag/v45.7.0) 和 [NSIS 3.13](https://github.com/electron-userland/electron-builder-binaries/releases/tag/nsis%402.0.4)。NSIS 将 Windows 版本做成一个可执行文件。发行包内保留 Electron、Chromium 和相应打包组件的许可说明。
