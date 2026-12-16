# 逆潮 · RIFTLINE

[开始比赛](https://yuanziwen100.github.io/browser-game-duo/riftline/) · [下载离线版](https://github.com/yuanziwen100/browser-game-duo/releases/latest/download/riftline.html) · [返回游戏厅](https://yuanziwen100.github.io/browser-game-duo/)

![潮汐港单圈竞速实机画面](preview.jpg)

自动给油，用 A / D 或方向键左右转向。经过青色加速带可补充能量，按住空格冲刺。S 刹车，C 切换视角，R 重新发车，Esc 暂停。

直接打开 `index.html` 即可离线游玩。修改源码时，`src/race.js` 管理比赛规则，`src/track.js` 定义赛道，`src/stage.js` 负责场景绘制。修改后在仓库根目录执行 `npm run build` 重新生成游戏文件。
