# 打包《雨幕行动》桌面版

游戏页面、三维人物和声音放在同一个应用里。桌面版附带 Electron，也就是负责显示游戏和连接局域网的桌面运行环境。玩家不用另装开发工具。

| 下载文件 | 对应电脑 | 打开方式 |
| --- | --- | --- |
| `monsoon-mac-arm64.zip` | Apple 芯片 Mac，macOS 13 或更新 | 解压后打开「雨幕行动.app」 |
| `monsoon-mac-x64.zip` | Intel 芯片 Mac，macOS 13 或更新 | 解压后打开「雨幕行动.app」 |
| `monsoon-win-x64.exe` | 64 位 Windows 10 或更新 | 双击安装，之后从开始菜单打开「雨幕行动」 |
| `monsoon-win-x64.zip` | 64 位 Windows 10 或更新 | 可选的免安装包。完整解压一次，之后直接打开 `Monsoon/Monsoon.exe`，保留同目录的文件 |

### Windows 安装、升级与卸载

安装程序只为当前账户安装游戏，位置固定为 `%LOCALAPPDATA%\Programs\Tide Arcade\Monsoon`。`%LOCALAPPDATA%` 是 Windows 为当前账户保存本机应用文件的目录。安装程序不申请管理员权限，默认创建开始菜单入口。玩家可勾选「创建桌面快捷方式」，完成后也可勾选「立即启动《雨幕行动》」。

要升级桌面程序，先退出游戏，再双击新版安装程序。程序会核对已有安装记录，完整解包后再切换版本。如果其他应用占用同名目录，或本机已经安装了更新的版本，程序会停止并保留原文件。旧版便携文件和自行解压的文件夹可以单独保留，安装程序不会替它们升级。

在 Windows 设置的「应用」中找到「雨幕行动」，选择「卸载」。卸载程序只移除已登记的游戏文件和仍指向游戏的自建快捷方式，保留玩家数据和设置。

桌面运行环境保留简体中文、繁体中文和英文资源。在其他语言的系统中，部分运行环境提示可能显示英文。游戏内容仍为中文。

Mac 包使用本地签名，可在构建机上验证应用的完整性。Windows 包没有开发者证书，Mac 包也没有经过 Apple 公证。通过网络下载时，系统可能提示无法确认开发者。可在游戏厅直接试玩网页版。

## 检查资源更新

1.5 起可在主菜单点「检查更新」。玩家确认「下载更新」后，客户端只获取内容变化的部分。它会核实发布者签名和完整文件，完全退出再打开时载入新资源。检查或下载失败时保留现有资源。已装新版资源无法启动时，游戏尝试加载上一版或随软件附带的版本。客户端自身有变化时，请另行安装新版。

应用和游戏设置保留在各自原有位置。资源更新只写入当前账户的游戏数据目录。发布方法见游戏工程下的 `publisher/README.md`。资源由发布者的 Mac 提供，联机对局仍由房主的电脑运行。

## 重复启动

同一电脑账户只保留一个游戏窗口。游戏会直接在这个窗口显示加载进度。Windows 安装完成后直接运行游戏，无需每次启动都解包。再次打开时会尝试恢复最小化或隐藏的窗口，保留当前对局。游戏完全退出后可重新打开。房主和朋友应分别使用各自的电脑。

## 在 Mac 上构建

需要 Node.js 22.12 或更新版本、Python 3.9 或更新版本及 Apple 命令行开发工具。在游戏的 monsoon 目录生成游戏单页，再打包桌面版。

```sh
npm ci
npm run build
cd desktop/pack
npm ci --ignore-scripts
python3 build.py ../../dist/monsoon.html "$HOME/Downloads/Monsoon-build" --win-zip
```

脚本接受游戏页面路径和输出目录。上面的命令生成表中四个文件，同名旧包会更新。只打一个平台时，附加参数 `--target mac-arm64`、`--target mac-x64` 或 `--target win-x64`。游戏页面与桌面入口应来自同一版源码。

- `--win-zip` 同时生成 Windows 压缩包并逐个校验解压后的文件。只构建 Mac 或只需要 Windows 安装程序时，去掉这个参数。
- `--cache` 后面接下载缓存目录。如果已有文件，脚本会重新核对 SHA-256，也就是通过文件内容计算出的校验值。
- `--electron-mirror` 后面可接 HTTPS 镜像根地址，例如 `https://registry.npmmirror.com/-/binary/electron/`。镜像文件仍需匹配官方校验值。
- `--sevenzip` 后面接 7-Zip 的 `7zz` 程序路径。脚本会单独解开 Windows 安装程序，逐个比对游戏文件，并检查安装和卸载程序声明的运行权限。Mac 包会自动解压并再次检查签名、芯片架构和游戏文件。

构建使用 [Electron 45.7.0](https://github.com/electron/electron/releases/tag/v45.7.0) 和 [NSIS 3.13](https://github.com/electron-userland/electron-builder-binaries/releases/tag/nsis%402.0.4)。NSIS 是生成 Windows 安装程序的工具。为兼容原打包脚本，安装程序源码沿用 `portable.nsi` 这个文件名。发行包内保留 Electron、Chromium 和相应打包组件的许可说明。
