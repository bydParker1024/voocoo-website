# VooCoo 唯卡官网

唯卡 VooCoo 企业官网源码，包含桌面与手机响应式页面、本地内容编辑器，以及生成静态部署 Release 的脚本。网站页面包括首页、产品、案例、门店、品牌和联系我们。

## 技术栈

- Windows 开发脚本（PowerShell、CMD）
- Node.js（`package.json` 要求 `>=22.13.0`；推荐 Node.js 22 LTS）
- npm（依赖由 `package-lock.json` 锁定）
- React `19.2.6`、Vinext `1.0.0-beta.5`、Vite `8.0.13`、TypeScript `5.9.3`

需要 Git、Node.js 和 npm。请在 Windows 安装 Node.js 22 LTS（至少 `22.13.0`），并确保 `node`、`npm` 命令已加入 `PATH`。脚本支持开发者在本机 `tools/node22/` 放置便携运行时，但该本机运行时目录不会进入源码仓库；新电脑直接使用已安装的 Node.js/npm。

## 新电脑第一次使用

在 Windows PowerShell 中运行：

```powershell
git clone https://github.com/bydParker1024/voocoo-website.git
cd voocoo-website
npm ci
```

先安装 Node.js 22 LTS（至少 `22.13.0`）和 Git。`npm ci` 根据已提交的 `package-lock.json` 安装依赖。以后切换分支或拉取更新后，如果 `package.json` 或锁文件有变化，再运行 `npm ci`。

## 启动网站

- Windows：双击 `启动唯卡网页.cmd`。脚本会启动开发服务器并打开 `http://localhost:3000/`；控制台窗口保持打开，关闭该窗口可停止服务器。它使用 `PATH` 中安装的 Node.js；如开发者自行在 `tools/node22/` 放置本机便携运行时，则会优先使用该版本。
- 命令行：在项目目录运行 `npm run dev -- --host 127.0.0.1 --port 3000`，然后访问 `http://localhost:3000/`。如需手机在同一局域网预览，可用 `npm run dev -- --host 0.0.0.0 --port 3000`。

## 启动内容编辑器

- Windows：双击 `启动唯卡内容编辑器.bat`，编辑器地址为 `http://127.0.0.1:4310/`；或运行 `npm run editor`。
- 编辑器直接读取和写入 `content/site-data.ts`，并同步生成 `content/case-summaries.ts`。保存前的备份写入 `content/backups/`（本机备份目录已被 Git 忽略）。图片上传到 `public/assets/content/`。
- 编辑器是本地开发工具，不是公开后台或数据库。保存后网站从仓库中的内容源和图片资源读取更新；将更改提交并推送后，其他开发环境即可取得。
- 图片响应式变体可通过 `npm run prepare:hero-images` 从 Hero 原图生成；变体是可再生成的文件，已排除在 Git 之外。

## 项目目录

| 路径 | 用途 |
| --- | --- |
| `app/` | 首页、产品、案例、门店、品牌、联系页面与全局样式 |
| `components/`、`hooks/`、`lib/` | 页面组件、响应式图片、通用界面与工具 |
| `content/site-data.ts` | 网站正式内容数据源 |
| `content/types.ts` | 内容数据结构和 TypeScript 类型 |
| `content/case-summaries.ts` | 案例列表使用的摘要数据，由内容编辑器保存时同步生成；与主数据一起提交 |
| `public/assets/` | 网站使用的 Logo、产品、案例、二维码、图片和影片 |
| `tools/content-editor/` | 本地内容编辑器服务端、界面及编辑数据适配器 |
| `scripts/` | 开发服务控制、图片处理、Release 生成和校验脚本 |
| `checks/` | 项目已有的检查记录或截图 |
| `tools/node22/` | Windows 开发者可选放置本机 Node.js 运行时的位置；运行时目录已忽略，不随源码克隆 |

`node_modules/`、`.next/`、`.vinext/`、`dist/` 及 `tools/node22/` 下的便携运行时等依赖或本机运行环境不提交。网站真实使用的 `public/assets/` 图片、Logo、二维码及视频资源保留在仓库中。

## 内容修改位置

- 产品系列：`content/site-data.ts` 的 `productSeries`；产品型号和规格：`products`。编辑器中的“产品系列”和“产品管理”也维护这些数据。
- 首页：同文件中的 `home`；品牌资料：`brand`；联系资料与公司二维码：`company`；门店：`stores`；SEO：`seo`。
- 案例：`cases` 保存案例及图片引用。案例摘要由编辑器同步写入 `content/case-summaries.ts`，修改内容时应把两个文件一起提交。
- 图片和视频：原有网站素材放在 `public/assets/`；编辑器上传内容图片存放在 `public/assets/content/`。二维码图片由 `company` 数据中的二维码条目引用，也使用 `public/assets/` 下的本地资源。
- 只改客户内容建议使用本地编辑器并点击保存；改页面布局或行为则编辑 `app/` 和 `components/`。图片文件名变化后检查内容数据里的路径引用。

## Release 生成

部署包入口是根目录的 `生成部署网站Release.cmd`，调用 `scripts/generate-deployment-release.ps1`。双击后输入一个尚未使用的版本号（例如 `1.0.0`）。脚本运行 `npm run build`，再由 `scripts/package-deployment-release.mjs` 整理和校验静态文件。

输出位于**项目目录的上一级**：`../部署网站release/<版本号>/`。例如项目在 `D:\网页开发\weika-website` 时，输出为 `D:\网页开发\部署网站release\<版本号>`。该目录是部署成品，不提交源码仓库；将生成目录中的网站文件部署到 Web 根目录。`dist/` 是本地构建暂存目录，也不提交。

仓库也保留 `scripts/generate-release.ps1` 和 `scripts/package-release.mjs` 这套客户静态包流程，其输出位于项目上一级的 `weika-website-release/<版本号>/`。当前 Windows 快捷入口 `生成部署网站Release.cmd` 对应的是上文的部署 Release 流程。

## 部署说明

源码仓库用于开发和维护；部署 Release 是可上传 Web 服务器的静态文件。项目现有部署文档记录了 OpenResty 静态托管方案。正式域名、DNS、HTTPS、缓存和上线资料需按当前部署环境确认。不要将密码、Token、Access Key 或其他凭据写入 README、源码或 Git。

## Git 日常使用

开始修改前建议先运行 `git pull`。查看修改：

```powershell
git status
```

提交和推送：

```powershell
git add .
git commit -m "说明本次修改"
git push
```
