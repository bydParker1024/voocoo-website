# 工程索引
- app、components、lib 为网站页面、组件和共享逻辑。Node.js 24，Vinext，Windows PowerShell。
- scripts/data-paths.mjs 优先 WEIKA_DATA_ROOT，否则读 %APPDATA%\VooCoo\Weika\customer-data.json。当前外部数据在 D:\网页开发\唯卡网站管理器-正式交付-v1.05-20261103\唯卡网站资源包-v1.03。
- tools/content-editor/editor.js → server.mjs → adapter.mjs 读写外部 content/site-data.ts 和 case-summaries.ts。content/backups 保存备份与 exchange-base.json。exchange.mjs 按字段摘要和记录 ID 比较，JSON 格式版本 1，ZIP 内含 weika.json 和增量媒体。
- scripts/start-editor.ps1 启动编辑器。scripts/start-dev.ps1 构建并校验静态预览，static-preview-server.mjs 提供本机访问。日志在 %LOCALAPPDATA%\VooCoo\Weika\logs。
run-workspace-build.mjs 写入 buildSource/.built-content-sha256，workspace-paths.mjs 提供校验，两种 package 脚本在复制前和发布前核对 site-data.ts 和 case-summaries.ts。客户版需先 assemble-offline-runtime.ps1，再 installer/build-installer.ps1。
安装包新增 -CurrentSource 模式，复用匹配的离线运行组件，无需重新复制程序目录。开发用入口为生成客户安装包.cmd。
v1.07 统一版本和更新说明见 scripts/manager-version.json，管理器、构建脚本、预览及编辑器共用。installer/WeikaManager.iss 读取同一 AppId 的卸载记录，在安装器临时目录使用内嵌 Node 执行 installer/upgrade-check.mjs，复用 scripts/resource-format.mjs 检查资源。
