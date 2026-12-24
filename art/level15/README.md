# 饮茶先啦 · 今日收档

打开 YumCha-Audition.html 可离线试听，点击任意音效卡片，或播放第 10 步连送与末单收档。10 秒混听是剪辑示范，包含数种操作，与完整通关录像有别。页面上的两张文字票用于看字体，正式票面按 Figma 使用食物小图。

## 导入范围

- runtime/fonts 有两份静态 TTF 子集，关卡牌选 YumBrush，票号、数量以及短中文 UI 选 YumUI。合计 199,052 字节。设计稿现有招牌保留原画。
- runtime/sfx 保留 14 个操作短音。陶瓷声只在取拼盘或暂存时触发。runtime/music/morning.mp3 使用《早茶开档》第五版，时长约 2 分 10 秒。没有常驻茶客人声或环境杯碟声。替换旧包时应清理原有的 tea.mp3 及同名 WAV 和旧播放引用。
- 音乐默认线性音量为 0.10。试听页可独立开关音乐，并用滑块比较轻重。点击「播放配乐」试听整曲，拖动进度条可跳听。连续播放时，切换操作场景会保留音乐进度。「10 秒混听」用同一组操作音作对照，取消勾选音乐后只播放操作声。如果只想听操作声，先暂停配乐。
- music.json 配置独立音乐轨。sfx.json 与音效清单.csv 记录短音的事件、音量、冷却和时长。游戏只导入所需的 MP3。source-wav 是对应的单声道 44.1 kHz、16 位 PCM 备份，留在引擎外。
- 音频由 OpenAI Sound 生成。第五版沿用第一版的木吉他与钢琴，约 48 秒后进入续写段，已转为单声道并处理音量和循环衔接，短音已剪辑并调整增益，auto_1 和 auto_2 由 serve 分别提速 10% 和 21% 制成。实际设备仍需检查循环接缝和延迟。
- 将 YumCha-Level15.md 交给项目开发助手。level15-replay.json 是第 15 关测试用例，关内编号从 1 开始，A、B、C、D 从左到右。空笼和空盘格写作空字符串，空备餐位写作短横。每步的 active 由票号和剩余需求组成。游戏实现仍需在编辑器与微信真机上验证。

## 字体来源与使用

两份字体均为 SIL Open Font License 1.1 下的项目子集，保留原版权，改用独立家族名。随分发版本保留 licenses 目录中的版权与许可。字符表见同目录下两份 charset.txt。新增台词、用户昵称等不在字表内的文字需另做覆盖检查。

| 使用位置 | 文件和来源 | 字符数 |
| --- | --- | --- |
| 关卡牌、今日收档 | YumBrush.ttf，取自 [Ma Shan Zheng Regular](https://github.com/google/fonts/tree/main/ofl/mashanzheng) | 96 |
| 桌号、数量、短界面字 | YumUI.ttf，取自 [Noto Sans SC](https://github.com/google/fonts/tree/main/ofl/notosanssc)，固定字重 900 | 589 |

## 设计依据

[第 15 关画板](https://www.figma.com/design/a80gHrTOgIOlAA9GoOKD0G/?node-id=4-2) · [GDD 0.4](https://github.com/h173317887/Lattice/blob/main/Ideas/饮茶先啦/游戏设计文档.md) · [工程](https://github.com/h173317887/yum-cha-first)
