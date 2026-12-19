---
status: draft
created_at: 2026-12-19
evidence_checked_at: 2026-12-19
---
# 唯卡网站管理器 v1.05 工程交接（待用户审阅）

## 当前状态
用户要求修复本地预览并保存交接记录。源码版已修复并启动，验证时地址 http://127.0.0.1:3100/ 。未部署、未生成正式更新包、未修改客户数据。分支 fix/phase2-laptop-sharp-module，Node.js v24.13.0，Windows PowerShell。改动未提交。

## 先看这里
- 源码根目录 D:\网页开发\唯卡网站管理器-正式源码-v1.05，入口「启动唯卡网站管理.vbs」。管理器负责选择资源、编辑、预览及生成更新包。
- app 为路由和全局样式，components 为页面组件，components/site-chrome.tsx 含公共页脚。scripts 为构建、预览和发布脚本。
- scripts/data-paths.mjs 优先读 WEIKA_DATA_ROOT，否则读 %APPDATA%\VooCoo\Weika\customer-data.json。当前外部数据目录 D:\网页开发\唯卡网站管理器-正式交付-v1.05-20261103\唯卡网站资源包-v1.03，内容在 content，素材在 public。编辑前先核对当前选中的目录。
- scripts/start-dev.ps1 → run-workspace-build.mjs → package-deployment-release.mjs → copy-current-assets.mjs → validate-release.mjs → static-preview-server.mjs。预览输出在 buildRoot/temporary-release/preview-current，路径由 node scripts/workspace-paths.mjs 查询。端口从 3100 到 3199 自动选择。

## 2026-12-19 修复
页脚引用 /police-record.svg。源码 public 下已有图标，外部 v1.03 包缺图，构建工作区跳过源码 public，原打包脚本只从外部 public 复制根文件，导致多页和 JS 校验失败，服务未启动。
本次仅改 scripts/copy-current-assets.mjs。优先保留外部同名文件，缺少时从 programRoot/public 补图。package-release.mjs 也共享此逻辑。校验保持开启。
原有 app/globals.css、components/site-chrome.tsx 修改及未跟踪 public/police-record.svg 均保留。提交或分发时务必带上该 SVG，否则旧资源包仍会失败。

## 验证与后续
从源码根目录执行 powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/start-dev.ps1。本次设置 WEIKA_NO_OPEN=1 避免自动弹浏览器，实际完成构建和校验，首页、/stores/、/police-record.svg 均 HTTP 200，图标 337 字节。未手动点击管理器按钮，未验证独立安装包或已有同名图标的资源包。
源码变更后建议先停止预览再启动，运行中的预览仅检查外部 content/public 更新时间。若失败先看 %LOCALAPPDATA%\VooCoo\Weika\logs\local-service-last-error.log 的时间和首条错误，旧错误可能保留。
下次先读本文件和 git status --short，仅按任务查看相关脚本。后续发布前检查离线包是否包含图标。暂无待决定的技术问题。
