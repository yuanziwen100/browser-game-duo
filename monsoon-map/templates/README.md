# 雨幕行动 · 湄岚河口

地图名为 `cs_monsoon`，玩法是营救。河岸木屋和北侧仓库各有两名待救援人员，南码头的亮色边线标出集合区，双方各有 16 个出生点。第一次试玩，建议先从两边各一到五人开始。

## 安装地图

1. 需要已有的合法 CS 1.6 游戏环境。先退出游戏，备份同名文件。把包内 `cstrike` 的内容合并到已有的 `cstrike` 目录。Mac 请逐个合并子目录，避免替换整个文件夹。服务器和客户端都可以这样安装。
2. 确认 `cstrike/maps/cs_monsoon.bsp` 存在。在地图列表选择 `cs_monsoon`，也可在自己房间的控制台输入 `map cs_monsoon`。已有服务器可使用 `changelevel cs_monsoon`。
3. 天空、环境声和总览图分别在 `gfx/env`、`sound/monsoon` 和 `overviews`。地图已内嵌所用材质。`maps/cs_monsoon.res` 列出需要一起分发的资源。服务器如关闭自动下载，所有玩家请安装同一份包。
4. 可选的 `monsoon-match-amxx.zip` 只放在已装 AMX Mod X 的服务器上，安装方法见插件自己的说明。单独安装地图就可以用游戏原有的营救规则。
5. 移除时，只删除本包列出的同名文件。如有之前留存的同名文件，恢复备份。

地图包不含游戏本体、角色模型或原版声音。使用 [CS16Client](https://github.com/FWGS/cs16-client#installation) 时，还需要按该项目的安装说明配置 [Xash3D FWGS](https://github.com/FWGS/xash3d-fwgs) 和自己已有的游戏资源。使用 [ReGameDLL_CS](https://github.com/rehlds/ReGameDLL_CS) 的服务器沿用其营救规则。

[查看三维地图](https://yuanziwen100.github.io/browser-game-duo/monsoon/estuary/) · [试玩独立游戏](https://yuanziwen100.github.io/browser-game-duo/monsoon/) · [下载可编辑地图与插件](https://github.com/yuanziwen100/browser-game-duo/releases/tag/v1.4.0)

独立游戏的房间和 CS 1.6 服务器使用不同的联机方式，不能互相加入。三维地图预览中加入了雨丝、倒影和灯晕，游戏实际显示随客户端而变。
