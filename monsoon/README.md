# 雨幕行动 · 湄岚河口

[在线试玩](https://yuanziwen100.github.io/browser-game-duo/monsoon/) · [离线版](https://github.com/yuanziwen100/browser-game-duo/releases/latest/download/monsoon.html) · [实机演示](https://github.com/yuanziwen100/browser-game-duo/releases/download/v1.2.0/monsoon-field.mp4) · [Blender 人物工程](https://github.com/yuanziwen100/browser-game-duo/releases/download/v1.2.0/monsoon-characters.blend)

[![雨林营地实机画面](preview.jpg)](https://yuanziwen100.github.io/browser-game-duo/monsoon/)

## 网页版 1.3

- 新增「岚隼」狙击枪。可以从主菜单的武器库选它出发，也可以在关卡中按 **3** 切换。按住鼠标右键或触屏的「瞄准」进入放大视野。
- 站在低屋檐前，出现「攀上屋檐」时按空格。上去后可以沿檐走，也可以在出现「登上屋顶」后再按空格。触屏用跳跃按钮。高层屋顶需要先找到邻近的平台。
- 泥地、木板、金属、石面和布面分别有不同的脚步声。蹲走更轻，跑动更重。停在墙边和腾空时不再响起脚步声。

## 第一次进入河口

选择「开始行动」直接进入关卡。分别前往河岸木屋和北侧仓库，拿到两份转运记录后找到洛昆，最后回到南边码头登艇。两处情报点可以按任意顺序前往，也会保存本局的重返位置。退出本局或刷新页面会清除任务进度。

| 操作 | 电脑 | 触屏 |
| --- | --- | --- |
| 行走和观察 | WASD 移动，鼠标转向。按 Shift 快跑，C 蹲下 | 左侧摇杆移动，滑动右侧观察 |
| 左右探头 | 按住 Q 或 E，松开回正 | 按住左探或右探 |
| 翻越与攀爬 | 靠近低屋檐、沙袋、箱子或黄色梯子，按空格 | 靠近后按跳跃 |
| 拾取或互动 | F | 互动 |
| 切换 | 1、2、3 或滚轮 | 点「切换」依次选择 |
| 装配 | Tab 或 B | 右上角的装备图标 |
| 地图和暂停 | M 看地图，P 暂停，H 查看操作 | 点右上角暂停后查看地图 |

建议开启浏览器的图形加速，手机建议横屏。画面卡顿时，可把画质调为「流畅」。中文无线电、音乐和镜头晃动都能单独关闭。单文件版已包含游戏画面、人物和声音，可以直接离线打开。

## 查看四个人物

主菜单点「人物」或按 **I**。切换面部、半身、全身，拖动旋转，滚轮或双指缩放。点击「灰模」会去掉颜色和布料图案，可以直接看鼻梁、眼窝、下颌和衣服褶皱的形状。

四名虚构成年角色的头部基于 [Blender Studio 人体基础模型 1.4.1](https://download.blender.org/demo/asset-bundles/human-base-meshes/) 的中性头部重新塑造。衣装、头饰、肢体和攀爬双手在 Blender 中单独建模。人物档案和关卡共用这一套立体模型。关卡里距离较远的人物会换用简化模型，减少绘制开销。

人物工程包含四套能调姿势的骨架、面部表情和两种攀爬手势，已打包布料图片。用 Blender 打开时默认显示纯色，按 F12 可生成带材质和灯光的四人合影。工程在 Blender 5.3.1 中保存并回读验证。

无线电对白参考游戏情境改写，用 [Qwen3-TTS 预设音色](https://modelscope.cn/models/mlx-community/Qwen3-TTS-12Hz-1.7B-CustomVoice-4bit) 在本地合成并剪辑。成品存放于 audio 目录。运行游戏时无需安装语音模型。

## 从源码生成游戏

在仓库根目录运行以下命令，依次安装依赖、测试任务流程、生成可独立运行的网页。请使用 Node.js 18 或更新版本。

```sh
npm ci
npm test
npm run build
```

普通修改直接使用仓库已有的压缩人物模型 `blender/build/people.bin.gz`。如需重新生成人物，将上述 Blender 基础模型压缩包解压到 `monsoon/blender/inputs/base/` 下，使其包含 `human_base_meshes_bundle.blend`。从仓库根目录依次运行以下命令。可将 `blender` 替换为本机 Blender 程序的路径。

```sh
blender --background --factory-startup --disable-autoexec --python-exit-code 19 -P monsoon/blender/src/export.py
blender --background --factory-startup --disable-autoexec --python-exit-code 19 -P monsoon/blender/src/deliver.py
blender --background --factory-startup --disable-autoexec --python-exit-code 19 -P monsoon/blender/src/verify.py
npm run build
```

第一步生成游戏模型，第二步保存可编辑工程，第三步重新打开工程，检查骨架、模型部件、面数和内置图片是否与游戏匹配。最后一步把人物数据与游戏一起写进 `monsoon/index.html`。游戏使用 [Three.js](THREE-LICENSE.txt) 绘制三维场景。
