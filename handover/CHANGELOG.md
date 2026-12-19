# 修改记录
## 2026-12-19 · v1.06
- scripts/release-manager-gui.py 更新显示版本。升级前备份在 D:\网页开发\唯卡-v1.05-升级前备份-20261219-151303，source.zip 为 Git HEAD，working.zip 含当时工作文件。
- V300 Ultra 的 homeFeatures 为 1年，旧 warranty 为 10年，首页预览早于保存。app/page.tsx、components/product-catalog.tsx 共用 lib/product-features.ts，旧产品回退固定字段。server.mjs 保存和导入后触发预览更新。
- tools/content-editor 下 index.html、editor.js、editor.css、server.mjs、exchange.mjs 增加导出、对比及导入。adapter.mjs 修正可选字段校验及写入回滚。package.json 和锁文件增加 fflate，npm 安装后 node_modules 从原链接变为本地目录。
- 新增 check-exchange.mjs。此前隔离测试通过选择导入和冲突等用例，浏览器看到首页 1年和对比界面。自动重建联调中断，未确认。测试导出已在当前资源包初始化基线。
- 用户指定开发首则，写入 AGENTS.md 和 HANDOVER.md。以后只做基础报错检查，用户验收。
## v1.05
scripts/copy-current-assets.mjs 从程序 public 补齐外部包缺少的 police-record.svg。保留既有 CSS、页脚和图标变更。

## 2026-12-19 · 开发约定
禁止 Codex 新建文件夹。只在现有目录内工作，工程备份只用现有 Git 仓库，不另建副本、压缩备份、测试目录或 Git worktree。未经用户明确授权，不删除或移动已有目录。

## 2026-12-19 · 产品预览同步
V10 Ultra 已保存 4 项，旧预览仍含 6 项。scripts/start-dev.ps1 按 site-data.ts 的 SHA256 判断复用并核对构建前后版本，scripts/static-preview-server.mjs 拦截过期 HTML。tools/content-editor/server.mjs 和 editor.js 更新至 20261219-2，保存、导入、恢复后核对版本及 HTTP 状态。仅语法检查通过，未重启或构建，首次需重启编辑器并重新点击预览网站。

## 2026-12-19 编辑器版本同步
管理器关闭后后台仍可运行。scripts/local-editor-service.ps1 返回服务版本，start-editor.ps1 在确认项目和数据目录后仅复用同版本服务，否则重启。editor.js 区分版本错误和断连。已重启 4310，健康接口从 20261219-1 更新至 20261219-2，旧页面需刷新。未重建网站预览。

## 2026-12-19 产品与打包检查 · 20261219-3
产品列表接入手机图片、副标题、分类、系列名称及筛选后的系列描述。详情支持标签、卖点、参数和详细介绍，无详情图也能打开文字详情。兼容旧产品缺少 caseFilterEnabled。编辑器及预览版本更新，需重新点击编辑网站和预览网站。构建和两种网站打包核对内容摘要。离线清单补 police-record.svg。安装编译前比对关键源码及内置依赖，默认安装版本 1.0.6。仅静态与基础语法、当前资源校验，未生成新安装包或实机验收。

## 2026-12-19 目录清理与 Git 保存
当前正式源码 718af6e，已补入 58dd333 的离线 runtime 排除逻辑。Git 主仓库在同级 weika-website/.git，不能删。正式交付目录含正在使用的客户数据。移除 7 个旧 Git 工作树，分支保留。10 个顶层目录、3 个旧测试文件及 8 个重复或临时子目录送回收站。历史改动另存 Git archive/weika-old-local-edits-20261219。原升级备份 ZIP 已移入回收站。保留 weika-phase2-delivery 中的旧安装程序与运行环境，不能当作最新版本。9 个产品所在资源数据校验通过，直接依赖齐全，无跟踪文件缺失。未完整构建。

## 2026-12-19 客户安装包与跨盘部署
根目录「生成客户安装包.cmd」调用 installer/build-installer.ps1 -CurrentSource 和 WeikaManager.iss，从当前工程读取程序及依赖，复用同级 weika-phase2-delivery/offline-v1.06 的 runtime、运行清单和 public。保留该目录及 installer-v1.06。编译成功，输出 installer-v1.06/唯卡网站管理器安装-1.0.6-20261219-163836.exe（176429794 字节），不包含当前外部客户资源。未实机安装。生成部署网站Release.cmd 用于静态网站，scripts/package-deployment-release.mjs 改在目标父目录临时暂存以避免跨盘 EXDEV，已过语法检查，未重跑网站构建。

## 2026-12-19 v1.07 安装识别（Windows 1.0.7）
使用原生成客户安装包.cmd，输出沿用 weika-phase2-delivery/installer-v1.06，文件名标 v1.07。保留 AppId，按安装范围读取注册表，原目录有效自动沿用，失效要求手选验证，首次安装选空目录。确认页显示操作、路径、资源及更新说明。同版修复，新版阻止降级。兼容性检查只读，保留已有客户配置。已做语法和 ISCC /O- 无输出检查，未生成 EXE 或安装。当前机器未发现唯卡安装记录，用户自行测试时先正式安装旧版。

## 2026-12-19 v1.07 安装清单修复
v1.06 当前源码模式只收录 vite.config.ts，遗漏其直接引用且 sites 插件需要的 .openai/hosting.json。预览和生成更新包共用 run-workspace-build.mjs，均会失败。WeikaManager.iss 补入配置，build-installer.ps1 与构建脚本核验配置，管理器优先保留首条错误。JS、Python、PowerShell 和 Inno /O- 通过。未重打包或实机验证。用户用生成客户安装包.cmd 生成新版后覆盖安装。

## 2026-12-19 v1.07 预览提速 20261219-5
保存、导入、恢复完成后立即返回。已有预览时后台串行重建，连续保存仅保留最新待处理版本。编辑器底栏独立显示进度。start-dev.ps1 在构建成功后才停旧服务，沿用端口。package-deployment-release.mjs 仅对内部 preview-current 跳过整站 WebP 转码和重复校验，保留一次完整校验。正式包仍压缩。基础语法通过，未构建或测速，需重新生成安装包。
