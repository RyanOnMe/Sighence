# 唉，科学！ · Sighence

[访问官网](https://ryanonme.github.io/Sighence/) · [人物特刊](https://ryanonme.github.io/Sighence/#journals)

用浏览器直接打开 `index.html` 即可本地预览。也可以在本目录执行 `python3 -m http.server 8000 --bind 127.0.0.1`，再访问[本地页面](http://127.0.0.1:8000/)。GitHub Pages 从 `main` 根目录发布，页面使用相对路径，无需构建。

## 试玩下载

首页的 Windows x64 和 macOS 通用版按钮直连 [GitHub Release](https://github.com/RyanOnMe/Sighence/releases/tag/demo-20261224) 中的 EXE 和 DMG。游戏内语言为简体中文，安装说明和 SHA-256 校验文件随版本发布。下次更新时先确认两端附件均可匿名下载，再一起更新首页的安装包链接与版本说明。

## 页面内容

- 首屏播放 7 秒的 B-402 动画。右下角可以暂停。系统开启减少动态效果时，默认显示第一帧。
- 点击[实机区](https://ryanonme.github.io/Sighence/#gameplay)的封面，观看 58 秒的横版试玩预告片。视频为 1080p、每秒 60 帧，配有原创音乐和游戏音效。切换到英文页面会开启英文字幕，也可以在播放器中选择简体中文或英文字幕。
- 移到封面上可以看见封皮翘起和覆膜反光。点击封面翻开特刊，点击「合上期刊」将当前的一本放回原处。
- 通过「上一期」「下一期」切换人物。鼠标可拖动插图和页边，触屏可左右轻扫。往回拖再松手会回到原来的页面。
- 键盘用 Tab 选中封面，Enter 翻开，左右方向键切换，Esc 合上。键盘操作与系统开启「减少动态效果」时都直接切换，焦点随书本返回。

| 期号 | 人物 | 内页场景 |
| --- | --- | --- |
| 01 | 小牛马 | 搬来的行李和隔壁组送来的纸箱 |
| 02 | 师姐 | 多了一格的花扣书包 |
| 03 | 导师 | 门口的实验用房调整通知 |
| 04 | 龟师傅 | 亮着红灯的离心机 |

## 美术与文字

四张封面肖像（`assets/portrait-*.webp`）以游戏角色模型的渲染图（`assets/cover-*.webp`）为底稿，使用图像生成工具制作。刊头、期号、名字和页码在页面中排印。内页插图（`assets/scene-*.webp`）由游戏角色与道具模型摆拍，人物故事取材于序章及第一章。页面与人物特刊可切换中英文，实机录像和场景内的印刷品保留游戏原文。

特刊的排版、装订和纸张效果见 [journals.css](journals.css)，悬停、开合和翻页交互见 [journals.js](journals.js)。修改内页插图或文字时只需编辑 [index.html](index.html) 对应的 `article`。翻页时两面的图文都来自正文，动画结束后移除临时纸页。

网站使用《唉，科学！》的小牛马应用图标及 Culture 中英文字标。英文 Sighence 字标的字形底本为 [Fraunces](assets/fraunces-OFL.txt)。
