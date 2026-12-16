# 蚀光 · UMBRA

[**进入雪线观测站**](https://yuanziwen100.github.io/browser-game-duo/umbra/) · [离线版](https://github.com/yuanziwen100/browser-game-duo/releases/latest/download/umbra.html) · [实机视频](https://github.com/yuanziwen100/browser-game-duo/releases/latest/download/umbra-pulses.mp4) · [返回游戏厅](https://yuanziwen100.github.io/browser-game-duo/)

[![日食下的雪线观测站](preview.jpg)](https://yuanziwen100.github.io/browser-game-duo/umbra/)

雪线观测站失联已满 72 小时。推进到两座实验室，清除棱体，启动信标。最后击散巨环中的蚀心，走到青色光柱附近按 E 撤离。

## 第一次行动

1. 开场动画可按空格跳过。靠近面前的发光配件，按 E 拾取。
2. 在装配页选中碎星晶核，按 E 安装，再按 E 返回。拖动模型可旋转查看，装配期间行动暂停。
3. A 站提供 40 点额外护盾，B 站让冲刺冷却减半。两站可以任选顺序。按 Q 打开地图，可追踪尚未找到的配件。
4. 晶核、光环和翼片各有两种选择。搜齐配件后也可以随时按 Tab 重新组合。

| 动作 | 电脑操作 |
| --- | --- |
| 移动、观察 | WASD 移动，鼠标或方向键转向 |
| 释放脉冲、聚焦 | 左键或 F 发射，按住右键聚焦 |
| 补能、冲刺、跳跃 | R、Shift、空格 |
| 互动、装配、地图 | E、Tab 或 B、Q |
| 暂停、帮助 | P 或 Esc、H |

## 这一版的变化

- 下移第一人称视角中的脉冲投射器，重新制作手套和袖甲。转向、发射时，手腕与机身联动。
- 发射产生短促回弹和局部闪光。棱体受击后会偏转，血条留下短暂的掉血痕迹，击碎时能看到飞散的外壳和冲击波。
- 发射、命中、击碎各有独立声音。设置中可关闭镜头晃动和伤害数字。

## 运行

直接打开本目录的 `index.html`。建议使用开启图形加速的新版浏览器，手机横屏时可用触摸摇杆。若鼠标无法锁定，按住左键拖动视角，用 F 释放脉冲。无线电使用设备上的中文语音，设备没有可用语音时仍有字幕和任务提示。

可编辑源码在 `src/`，画面资源在 `art/`，玩法测试在 `tests/`。修改后从仓库根目录运行 `npm run build` 生成独立游戏文件。
