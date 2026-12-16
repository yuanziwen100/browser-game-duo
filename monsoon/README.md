# 雨幕行动 · 灰渡港与湄岚河口

[在线试玩](https://yuanziwen100.github.io/browser-game-duo/monsoon/) · [离线版](https://github.com/yuanziwen100/browser-game-duo/releases/download/v1.5.0/monsoon.html) · [实机演示](https://github.com/yuanziwen100/browser-game-duo/releases/download/v1.5.0/monsoon-field.mp4) · [Blender 人物工程](https://github.com/yuanziwen100/browser-game-duo/releases/download/v1.5.0/monsoon-characters.blend)

[![雨林营地实机画面](preview.jpg)](https://yuanziwen100.github.io/browser-game-duo/monsoon/)

## 灰渡港 · 爆破模式

主菜单点「爆破模式」。一个人可以选「下包与拆包」熟悉双方操作，或选「3 对 3 对抗」与电脑队友打一回合。和朋友玩时选「联机爆破」，由房主开房。

- 按 **M** 查看战术地图。A 水塔广场在东岸，B 西岸货场在西岸。长街、短道、货廊和侧巷由中门与中庭连接。地图只显示本队队员，金色与青色标记分别对应 A 和 B。
- 进攻方有 105 秒。持包队员在任一目标区停下，按住 **F** 3 秒完成游戏内下包。防守方有 32 秒靠近标记并按住 **F** 4 秒拆包。移动或松开会中断。下包后即使进攻方全部出局，回合也会继续。
- 按 **I** 打开六格行动背包。可拖动物品，或先选中再点击目标格。选「放下」可让队友按 **F** 拾取，爆破包另有「放下交给队友」。持包人出局或掉线时队友也能接手。
- 按 **4** 选涟漪手雷，**5** 选回潮短棍，鼠标左键使用。按 **6** 使用恢复包，完成后恢复最多 55 点生命。按 **1 至 3** 切回主装备。背包和按 **Tab** 打开的装配界面各有用途。
- 「设置」可选标准、加大或系统鼠标指针，以及十字、微点或圆环准星。脚步声会随地面、左右脚和步速变化，也能听见附近玩家的移动。

[三维漫游灰渡港](https://yuanziwen100.github.io/browser-game-duo/monsoon/harbor/) · [给已有 CS 1.6 的地图包](https://github.com/yuanziwen100/browser-game-duo/releases/download/v1.5.0/de_monsoon.zip) · [可编辑地图和材质](https://github.com/yuanziwen100/browser-game-duo/releases/download/v1.5.0/de_monsoon-source.zip) · [制图工程](https://github.com/yuanziwen100/browser-game-duo/tree/main/monsoon-harbor-map)

## 客户端更新

从 1.4 升级需要先安装或解压一次 1.5 桌面版。Windows 双击安装程序，之后从开始菜单启动。Mac 打开解压后的「雨幕行动.app」。已经打开旧版时，请先正常退出。

点击主菜单右上角「检查更新」。有新版时，确认下载量后点击「下载更新」。客户端从发布者的 Mac 获取变化的资源，验证文件后显示「更新已就绪」。完全退出再打开即可生效。网络中断时仍能用原版本游玩。需要新版客户端时，按提示从发布页下载安装包。网页在线版刷新获取新版，离线网页需重新下载。

资源更新服务只提供已发布的游戏内容。房间由创建它的玩家电脑负责。玩同一局之前，请核对双方主菜单的版本号。

## 1.5 联机行动

[Apple 芯片 Mac](https://github.com/yuanziwen100/browser-game-duo/releases/download/v1.5.0/monsoon-mac-arm64.zip) · [Intel Mac](https://github.com/yuanziwen100/browser-game-duo/releases/download/v1.5.0/monsoon-mac-x64.zip) · [Windows 64 位安装程序](https://github.com/yuanziwen100/browser-game-duo/releases/download/v1.5.0/monsoon-win-x64.exe) · [联机实录](https://github.com/yuanziwen100/browser-game-duo/releases/download/v1.5.0/monsoon-online.mp4)

每台电脑只需开一份游戏。重复打开桌面版会唤回原来的窗口。选「联机行动」，输入行动代号。**谁创建房间，谁的电脑负责运行这一局**。两端使用同一版游戏。

1. 两台电脑在同一网络时，两人都用桌面版，选「局域网」。房主创建房间，复制完整邀请码，私下发给好友。如有多个可用地址，选与朋友处于同一网络的那个。
2. 在不同网络时，双方选「互联网」。桌面版和网页版都可以用 10 位房间号。网页会通过 [PeerJS](https://peerjs.com/client/getting-started) 公共服务寻找房间，随后玩家电脑直接通信。部分网络会阻止直连。此版本未配置代为转发全局比赛数据的中继服务。
3. 好友将邀请码粘到「加入好友」并点「加入」。对抗时可以更换队伍，两个队伍都有人后，房主点「开始行动」。
4. 按 M 看地图，按住 N 看战绩，按 G 请求集合，按 P 进入联机菜单。菜单不会暂停全局时钟。房主要保留房间时，选「结束对局」带全队回大厅。关闭房间会断开所有连接。请让房主的游戏保持前台运行。
5. 中途掉线时，席位保留最多 27 秒。可在原窗口用同一个邀请码重进。主动离开、关窗、房主退出后无法保证恢复原席位。

| 模式 | 人数 | 胜利条件 |
| --- | --- | --- |
| 爆破模式 | 2 至 10 人，每队最多 5 人 | 在灰渡港完成进攻或防守目标。每 4 回合换边，先得 5 分获胜 |
| 夺讯对抗 | 2 至 10 人，每队最多 5 人 | 靠近信标按 F 接通，守住 12 秒或让对方全员出局。双方同时在场时暂停传输。每回合 90 秒，时间到时控制信标的一队得分。每 4 回合换边，先得 5 分获胜 |
| 合作战役 | 2 至 4 人 | 从两处取回记录，完成最后任务后在南码头集合。全队共享目标进度，出局 5 秒后重返 |
| 单人行动 | 1 人 | 从南码头出发，独自完成任务，可随时暂停 |

Mac 包使用本地签名，未经 Apple 公证。Windows 安装程序和免安装版未使用开发者证书签名。网络下载可能收到系统提示。桌面运行环境及打包方法见 [桌面版说明](desktop/pack/README.md)。

### 湄岚河口 · 营救地图

[三维漫游](https://yuanziwen100.github.io/browser-game-duo/monsoon/estuary/) 直接展示为 CS 1.6 制作的营救地图。也可下载 [地图](https://github.com/yuanziwen100/browser-game-duo/releases/download/v1.5.0/cs_monsoon.zip)、[可编辑关卡与材质](https://github.com/yuanziwen100/browser-game-duo/releases/download/v1.5.0/cs_monsoon-source.zip) 和 [服务器插件](https://github.com/yuanziwen100/browser-game-duo/releases/download/v1.5.0/monsoon-match-amxx.zip)。安装到已有 CS 环境前，请阅读[地图说明](https://github.com/yuanziwen100/browser-game-duo/tree/main/monsoon-map)。

独立游戏无需安装 CS，使用自己的场景、模型、音效和联机协议。房主端在独立的后台线程里计算玩家位置、任务进度和胜负。浏览器和桌面版的回合规则参考并改写了 [ReGameDLL_CS 的判胜逻辑](https://github.com/rehlds/ReGameDLL_CS/blob/856e0d2361cf1f07bc004ad1c7f9aa3871030d33/regamedll/dlls/multiplay_gamerules.cpp)，另加夺讯、传输倒计时与换边规则。两种游戏环境不能互相加房。相关声明见 [ReGameDLL_CS](REGAMEDLL-LICENSE.txt) 和 [PeerJS 及依赖](PEERJS-LICENSES.txt)。

## 保留的单人内容

- 新增「岚隼」狙击枪。可以从主菜单的武器库选它出发，也可以在关卡中按 **3** 切换。按住鼠标右键或触屏的「瞄准」进入放大视野。
- 站在低屋檐前，出现「攀上屋檐」时按空格。上去后可以沿檐走，也可以在出现「登上屋顶」后再按空格。触屏用跳跃按钮。高层屋顶需要先找到邻近的平台。
- 泥地、木板、金属、石面和布面分别有不同的脚步声。蹲走更轻，跑动更重。停在墙边和腾空时不再响起脚步声。

## 第一次进入河口

选择「单人行动」直接进入关卡。分别前往河岸木屋和北侧仓库，拿到两份转运记录后找到洛昆，最后回到南边码头登艇。两处情报点可以按任意顺序前往，也会保存本局的重返位置。退出本局或刷新页面会清除任务进度。

| 操作 | 电脑 | 触屏 |
| --- | --- | --- |
| 行走和观察 | WASD 移动，鼠标转向。按 Shift 快跑，C 蹲下 | 左侧摇杆移动，滑动右侧观察 |
| 左右探头 | 按住 Q 或 E，松开回正 | 按住左探或右探 |
| 翻越与攀爬 | 靠近低屋檐、沙袋、箱子或黄色梯子，按空格 | 靠近后按跳跃 |
| 拾取或互动 | F | 互动 |
| 切换 | 1、2、3 或滚轮 | 点「切换」依次选择 |
| 背包 | I | 点「背包」 |
| 装配 | Tab 或 B | 右上角的装备图标 |
| 地图和暂停 | M 看地图，P 暂停，H 查看操作 | 点右上角暂停后查看地图 |

建议开启浏览器的图形加速，手机建议横屏。画面卡顿时，可把画质调为「流畅」。中文无线电、音乐和镜头晃动都能单独关闭。单文件版已包含游戏画面、人物和声音，可以直接离线打开。

## 查看四个人物

主菜单点「人物」或按 **I**。切换面部、半身、全身，拖动旋转，滚轮或双指缩放。点击「灰模」会去掉颜色和布料图案，可以直接看鼻梁、眼窝、下颌和衣服褶皱的形状。

四名虚构成年角色的头部基于 [Blender Studio 人体基础模型 1.4.1](https://download.blender.org/demo/asset-bundles/human-base-meshes/) 的中性头部重新塑造。衣装、头饰、肢体和攀爬双手在 Blender 中单独建模。人物档案和关卡共用这一套立体模型。关卡里距离较远的人物会换用简化模型，减少绘制开销。

人物工程包含四套能调姿势的骨架、面部表情和两种攀爬手势，已打包布料图片。用 Blender 打开时默认显示纯色，按 F12 可生成带材质和灯光的四人合影。工程在 Blender 5.3.1 中保存并回读验证。

无线电对白参考游戏情境改写，用 [Qwen3-TTS 预设音色](https://modelscope.cn/models/mlx-community/Qwen3-TTS-12Hz-1.7B-CustomVoice-4bit) 在本地合成并剪辑。成品存放于 audio 目录。运行游戏时无需安装语音模型。

## 从源码生成游戏

在本文件所在的 monsoon 目录中执行以下命令。请使用 Node.js 22.12 或更新版本。npm 是随 Node.js 提供的依赖安装和脚本工具。

```sh
npm ci
npm test
npm run build
```

上面的命令会依次安装依赖、运行游戏规则和局域网测试、生成单文件网页 `dist/monsoon.html`。如果使用完整的游戏厅仓库，在仓库根目录运行同样的三条命令将同时更新四款游戏。根目录下的 `monsoon/index.html` 应与本项目单独构建的成品一致。

- `npm run test:field` 在后台检查脚步声、背包、爆破演练、页面尺寸和资源更新。更新测试使用临时签名与样例资源，不会发布或覆盖正式版。
- `npm run test:browser` 检查鼠标、键盘、触屏、人物、攀爬、通关和离线启动，需安装 Chrome。
- `npm run test:online` 使用两个独立浏览器窗口测试互联网建房、入房和同步，会联系公共房间服务。
- `npm run test:lan` 在不打开桌面窗口的情况下运行两名模拟玩家。两者使用桌面版原有的局域网模块，完成五回合和合作模式的连接测试。
- `node --test tests/window.cjs` 使用模拟窗口检查重复启动、隐藏、最小化和正常退出，测试不会创建桌面窗口。

`src/net/server.js` 负责房主模拟，`src/net/rules.js` 负责回合规则，`src/net/replica.js` 和 `lobby.js` 负责玩家视图与大厅，`desktop/lan.cjs` 与 `src/internet.js` 分别处理局域网和互联网连接。

### 重新生成人物

普通修改直接使用 `blender/build/people.bin.gz`。从 GitHub 获取源码后，需将上文提到的 Blender 基础模型包解压到 `blender/inputs/base/`，使其包含 `human_base_meshes_bundle.blend`。打开终端，在本文件所在目录运行以下命令。Apple 芯片 Mac 可将 `blender` 替换为 `/Applications/Blender.app/Contents/MacOS/Blender`。

```sh
blender --background --factory-startup --disable-autoexec --python-exit-code 19 -P blender/src/export.py
blender --background --factory-startup --disable-autoexec --python-exit-code 19 -P blender/src/deliver.py
blender --background --factory-startup --disable-autoexec --python-exit-code 19 -P blender/src/verify.py
npm run build
```

第一步生成游戏模型，第二步保存可编辑工程，第三步重新打开工程，检查骨架、模型部件、面数和内置图片。最后一步把人物数据和游戏一起写进网页。游戏使用 [Three.js](THREE-LICENSE.txt) 绘制三维场景。
