# 雨幕行动 · 湄岚河口

在已安装 AMX Mod X 1.9 或更新版本的 CS 1.6 服务器上启用 `cs_monsoon` 的地点提示和独立回合计分。AMX Mod X 是在游戏服务端加载插件的工具。玩家无需另装插件。插件包不包含地图、游戏客户端或服务端。

## 进入地图

聊天框输入 **/mapinfo** 查看当前位置和救援目标。西侧木屋和北侧仓库是两处目标区，南码头是救援区。屏幕提示使用英文，以兼容不支持中文的旧客户端。

| 游戏内显示 | 地点 |
| --- | --- |
| West Cabin | 西侧木屋 |
| North Warehouse | 北侧仓库 |
| South Pier | 南码头、救援队出生区 |
| North Bank | 北岸出生区 |
| Central Market | 中央集市 |
| West Street | 西街 |
| East Sawmill | 东锯木场 |
| Meilan Estuary | 湄岚河口，未出场或已离场时的地图名称 |

## 计分

默认先到 5 胜的队伍获胜。每个回合开始和结算时，两队都要有真人玩家。旁观者、转播连接和电脑玩家不计入人数。当回合已出局但仍留在队内的玩家照常计入人数。平局单独记录，双方均不得分。分出胜负后，插件保留结果，服务器仍按原有规则继续运行。

| 在公共聊天或队内聊天输入 | 效果 |
| --- | --- |
| `/mapinfo` | 查看当前位置、两处目标、救援区和比分 |
| `/mr` 或 `/score` | 查看双方胜场、平局数和当前模式 |
| `/practice` | 提议切到练习模式，停止累计胜场 |
| `/match` | 提议开一场新的五胜赛 |

切换模式需要两边各一名队员在 30 秒内输入同一条指令。同队重复输入无效。提议人离开或换队后，对方需要重新发起。双方确认后，当前回合按原模式结算，下一回合开始时才清空本插件的比分。只有一队有人时可以继续练习，插件不会给空缺的比赛计分。

本插件的计数只保留到换图、卸载或重启插件。普通回合重启消息不会记为平局，也不会清空此前的五胜赛比分。插件不改原有记分板，不强制重开、换队、变更地图或设置。其他插件若同样使用 `/score`，可用 `/mr` 查询。

## 安装与移除

1. 准备已有的合法 CS 1.6 服务端和 `cs_monsoon.bsp` 地图。若现有配置中有同名文件，先保留副本。
2. 将包内 `cstrike/addons/amxmodx/plugins/monsoon_match.amxx` 复制到服务器同一路径。`.amxx` 是编译好的插件。
3. 将 `cstrike/addons/amxmodx/configs/maps/plugins-cs_monsoon.ini` 放到服务器同一路径。若已有这份地图配置，只在其中增加一行 `monsoon_match.amxx`，保留其他条目。无需再写入全局插件列表。
4. 下次加载这张地图后，在聊天框输入 `/mapinfo`。若要移除，从该地图配置中删去对应行并重新加载地图。

源码位于 `cstrike/addons/amxmodx/scripting/monsoon_match.sma`。在装有官方 AMX Mod X 编译器和标准头文件的 `scripting` 目录内，Linux 可运行 `./amxxpc monsoon_match.sma -iinclude -omonsoon_match.amxx -d1`。在 Windows 上将程序名替换为 `amxxpc.exe`。编译后将输出文件放到 `plugins` 目录即可。

## 服务端事件与验证范围

插件使用 AMX Mod X 标准接口，不需要额外的 ReAPI 模块。接口依据 [ReGameDLL_CS 的回合实现](https://github.com/rehlds/ReGameDLL_CS/blob/856e0d2361cf1f07bc004ad1c7f9aa3871030d33/regamedll/dlls/multiplay_gamerules.cpp) 核对。

- [RestartRound](https://github.com/rehlds/ReGameDLL_CS/blob/856e0d2361cf1f07bc004ad1c7f9aa3871030d33/regamedll/dlls/multiplay_gamerules.cpp#L1723-L1734) 发出的 `HLTV(0,0)` 标记新回合准备阶段。[OnRoundFreezeEnd](https://github.com/rehlds/ReGameDLL_CS/blob/856e0d2361cf1f07bc004ad1c7f9aa3871030d33/regamedll/dlls/multiplay_gamerules.cpp#L2776-L2783) 记录 `Round_Start`，此时重新确认两队人数。
- [EndRoundMessage](https://github.com/rehlds/ReGameDLL_CS/blob/856e0d2361cf1f07bc004ad1c7f9aa3871030d33/regamedll/dlls/multiplay_gamerules.cpp#L206-L270) 发出的 `TextMsg` 表示结果。插件识别 `#CTs_Win`、`#Terrorists_Win`、`#All_Hostages_Rescued`、`#Hostages_Not_Rescued`、`#Round_Draw`。收到结果后立即关闭本回合计分，随后到来的 `Round_End` 只做收尾。玩家加入时收到的 `TeamScore` 记分板快照不用于计分。
- 若其他插件屏蔽或替换这些消息，独立积分可能漏记。建议在已有配置上先试一轮。
- 使用官方 AMX Mod X 1.9.0.5303 完成编译。另从官方源码构建编译器，比较了两次编译的指令，结果一致。在本地执行编译文件，并模拟游戏服务器回调，覆盖了地点边界、非目标地图、断线、队伍变化、投票、平局、重复结果和双方五胜。尚未在实际游戏服完成多人实测。

## 许可

原创插件代码按 GNU 通用公共许可证第 3 版或任何后续版本发布，见 [COPYING](COPYING)。同时授予 [AMXX-LICENSE.txt](AMXX-LICENSE.txt) 所述的 Half-Life 引擎链接例外。许可范围仅限此插件，游戏与其他软件遵循各自许可。编译工具及其他项目源码均未打包。

[AMX Mod X 官方下载页](https://www.amxmodx.org/downloads.php?branch=1.9-dev) · [AMX Mod X 源码](https://github.com/alliedmodders/amxmodx/tree/b88b763a63bc7165f48e326c226eb05f9db0e54a)
