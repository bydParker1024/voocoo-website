# VooCoo 内容编辑器视频管理补充报告

日期：2026-09-08。首页宣传视频现已纳入既有本地内容编辑器，未建立第二套数据或线上服务。

## 使用位置与数据

- 入口：`http://127.0.0.1:4310/` → **宣传视频**。
- 唯一内容源：`content/site-data.ts` 的 `home.video`，包含 `enabled`、`title`、`description`、`src`、`poster`、`type: "local"`、`status`。
- 视频目录：`public/assets/videos/`，前台保存 `/assets/videos/...` 相对路径。
- Poster：沿用 `public/assets/content/` 图片上传机制；未设置时首页回退 `/assets/paint.jpg`。

## 编辑能力与安全边界

可替换 MP4（必需）或 WebM、替换封面、编辑标题/说明、开关启用、清空当前视频引用，并在资源管理中回收未引用的上传视频。文件名自动使用 `home-brand-video.mp4`（重名追加可读序号），不会覆盖旧文件。

客户端与本地服务均限制扩展名、MIME、文件头和安全路径；视频上限为 100 MB，超过 20 MB 显示带宽 WARN，不自动压缩。暂不支持外部 URL，避免引入第三方平台与播放器 SDK。删除时若仍被引用，资源删除会被阻止；“删除视频”只清空首页 `src` 并正常降级。

宣传视频单独出现在内容完成度 Dashboard；`src`、Poster 或状态仍为 Placeholder 时计为待处理。保存、时间戳备份、失败保留草稿和取消未保存修改均复用原编辑器机制。

## 前台与 Release

首页初始只显示 Poster 与播放按钮。用户点击后才创建播放器；播放器使用 `preload="metadata"`、没有 `autoplay`，因此不会在首页加载时下载完整视频。视频为空或未启用时，弹层显示说明及 Poster fallback，不显示坏图。

正式视频在 `public/assets/videos/`，会由现有静态 Release 流程一起复制。编辑器、API、工具、备份和临时文件仍被 Release 校验排除；校验规则也覆盖 MP4/WebM 路径与绝对路径/localhost 泄漏。

## 实测

使用浏览器生成的真实 MP4 完成：编辑器上传与保存、Poster 替换、首页点击播放、`preload="metadata"`/无 autoplay 检查、删除 `src` 后的封面/说明降级，均无 Console error。验收脚本：`tools/content-editor/check-video.mjs`（需要设置 `PLAYWRIGHT_PATH`）。测试结束会恢复 `content/site-data.ts` 的 Placeholder 视频并回收测试资源。

客户实际操作：双击 `启动唯卡内容编辑器.bat` → 打开“宣传视频” → 选择 MP4、替换封面、填写标题与说明、启用并保存 → 点击“预览网站”播放验证 → 双击 `生成客户Release.cmd`。只发布 `D:\网页开发\weika-website-release`。
