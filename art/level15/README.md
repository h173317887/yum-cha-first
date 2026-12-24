# 饮茶先啦 · 今日收档

打开 YumCha-Audition.html 可离线试听，点击任意音效卡片，或播放第 10 步连送与末单收档。10 秒混听是剪辑示范，包含数种操作，与完整通关录像有别。页面上的两张文字票用于看字体，正式票面按 Figma 使用食物小图。

## 导入范围

- runtime/fonts 有两份静态 TTF 子集，关卡牌选 YumBrush，票号、数量以及短中文 UI 选 YumUI。合计 199,052 字节。设计稿现有招牌保留原画。
- runtime/sfx 有 14 个短音和 1 段循环环境声，单声道 44.1 kHz MP3。source-wav 是对应的 16 位 PCM 母版，方便剪辑或替换真机起音延迟大的文件。同一个音效只需导入一种格式。
- sfx.json 与音效清单.csv 给出触发事件、建议音量、同音冷却时间和时长。混音时单独控制环境声，先把环境音量设在 0.10，嘈杂手机外放可关闭环境声。tea 的 WAV 已作循环衔接，MP3 的循环效果仍取决于运行设备的解码与播放。
- 全部音频为本次使用 OpenAI Sound 生成的非音乐素材。已裁去首尾空白、整理增益和淡出。auto_1 和 auto_2 由 serve 分别提速 10% 和 21% 制成。收档用木牌翻动和环境声，未加入配乐或人声台词。
- 将 YumCha-Level15.md 交给项目开发助手。level15-replay.json 是第 15 关测试用例，关内编号从 1 开始，A、B、C、D 从左到右。空笼和空盘格写作空字符串，空备餐位写作短横。每步的 active 由票号和剩余需求组成。游戏实现仍需在编辑器与微信真机上验证。

## 字体来源与使用

两份字体均为 SIL Open Font License 1.1 下的项目子集，保留原版权，改用独立家族名。随分发版本保留 licenses 目录中的版权与许可。字符表见同目录下两份 charset.txt。新增台词、用户昵称等不在字表内的文字需另做覆盖检查。

| 使用位置 | 文件和来源 | 字符数 |
| --- | --- | --- |
| 关卡牌、今日收档 | YumBrush.ttf，取自 [Ma Shan Zheng Regular](https://github.com/google/fonts/tree/main/ofl/mashanzheng) | 96 |
| 桌号、数量、短界面字 | YumUI.ttf，取自 [Noto Sans SC](https://github.com/google/fonts/tree/main/ofl/notosanssc)，固定字重 900 | 589 |

## 设计依据

[第 15 关画板](https://www.figma.com/design/a80gHrTOgIOlAA9GoOKD0G/?node-id=4-2) · [GDD 0.4](https://github.com/h173317887/Lattice/blob/main/Ideas/饮茶先啦/游戏设计文档.md) · [工程](https://github.com/h173317887/yum-cha-first)
