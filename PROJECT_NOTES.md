# VooCoo 唯卡官网项目交接

本文记录当前源码的实现结构和维护约定，供后续开发者或 Codex 快速接手。内容以仓库源码和已有验收/部署记录为准。

## 当前项目状态

- React 19 + Vinext/Vite 官网，使用 TypeScript；`npm run build` 生成多页面静态网站，静态输出可部署到 Web 服务器。
- 页面包含首页、产品、案例列表与案例详情、门店、品牌和联系页面。各页共享品牌导航、页脚、响应式图片与全局样式。
- 仓库包含本地内容编辑器、产品系列与产品维护、案例维护、素材上传、构建/Release 脚本、检查脚本及已有项目报告。
- 网站图片和影片放在本地 `public/assets/`，页面不依赖原站资源热链。

## 内容与编辑器

- `content/site-data.ts` 是正式内容源，按导出对象维护 `site`、`company`、`home`、`productSeries`、`carBrands`、`products`、`cases`、`stores`、`brand` 和 `seo`。
- `content/types.ts` 描述内容字段和类型；修改字段结构时同步检查类型定义、内容编辑器适配器和前端读取逻辑。
- 本地编辑器由 `tools/content-editor/server.mjs`、`adapter.mjs`、`index.html`、`editor.js` 和 `editor.css` 组成。`npm run editor` 在 `127.0.0.1:4310` 提供本地编辑界面；服务限制本机访问，不是生产后台。
- 编辑器保存直接写回 `content/site-data.ts`，同时重建 `content/case-summaries.ts`。两者都属于需要提交的正式内容；编辑器会在保存前把数据备份到 `content/backups/`，该本机备份目录被忽略。
- 图片上传保存到 `public/assets/content/`，数据中记录以 `/assets/...` 开头的 URL。图片、二维码和视频等被网页引用的资源必须随源代码一起提交。

## 产品与案例机制

- `productSeries` 定义系列 id、显示名称、启用状态和首页展示状态；`products` 通过 `series` 关联系列，并保存型号、展示图、规格、首页特点和内容状态。
- 首页系列视觉配置位于 `home.productIntro.seriesImages`；产品页根据系列及启用状态展示目录。编辑器的“产品系列”“产品管理”“产品图片”和首页产品设置会共同读写这些结构。
- `cases` 保存案例、施工车辆、产品与品牌关联、车型和图片列表。案例详情通过案例 id 访问；`case-summaries.ts` 提供案例卡片需要的摘要字段，用于减少列表读取负担。增加、删除或变更案例时通过编辑器保存，保持摘要与主案例同步。
- `carBrands` 为案例品牌/车型筛选数据；编辑产品或案例关联时保持引用的 id 一致。

## 页面与响应式

- `app/page.tsx`：首页；`app/products/page.tsx`：产品页；`app/cases/page.tsx` 和 `app/cases/[id]/page.tsx`：案例列表及详情；`app/stores/page.tsx`：门店；`app/brand/page.tsx`：品牌；`app/contact/page.tsx`：联系。
- `app/globals.css` 管理站点视觉和断点布局，`app/layout.tsx` 提供站点级布局与 metadata；改共享头尾或全局布局时检查各路由。
- 页面按桌面和移动端响应式设计；首页 Hero、产品和案例数据可分别引用桌面/移动图片。已有《唯卡官网上线前验收报告》记录了 360px 至桌面宽度的浏览器布局验收，但报告明确指出模拟器不能替代 iOS/Android 真机检查。
- `components/responsive-image.tsx` 根据屏幕宽度选择图片。Hero 原图由内容数据引用；`npm run prepare:hero-images` 生成的带宽度后缀 JPG 是可再生成的衍生图，不是当前页面的原始图片。`.gitignore` 对这类衍生图设了忽略规则。

## 图片与内容资产

- 保持数据引用的图片文件与数据更新一起提交。主要目录是 `public/assets/`、`public/assets/content/`、`public/assets/products/`、`public/assets/videos/`。
- `public/assets/` 包含品牌 Logo、门店/产品图、案例照片、二维码图片和当前站点视频。不要因为资源体积或数量而排除网站正在引用的资产。
- `public/assets/videos/` 中有两段 MP4，但当前 `home.video.enabled` 为 `false`、`home.video.src` 为空，首页不会加载/播放品牌影片。内容里仍标记正式视频待客户确认；启用前先确认最终素材和发布授权。
- `public/assets/content/` 中的 Hero 原图被 `content/site-data.ts` 使用；带 `-480w`、`-768w`、`-1280w`、`-1920w` 的可再生成变体不纳入版本控制。
- Windows 快捷脚本允许开发者在 `tools/node22/` 放置本机便携 Node.js 运行时，但该运行时目录已从 Git 忽略，不随仓库克隆。新电脑安装 Node.js 22 LTS 和 npm 后，脚本会使用 `PATH` 中的运行时；网站源码本身不依赖便携运行时目录。

## Release 与部署

- 日常部署入口为根目录 `生成部署网站Release.cmd`，调用 `scripts/generate-deployment-release.ps1`，先执行 `npm run build`，再使用 `scripts/package-deployment-release.mjs` 整理并校验静态站点。
- 部署 Release 输出在项目父目录 `部署网站release/<版本号>/`，不是仓库目录。生成时必须输入新的版本号；打包器拒绝覆盖已有版本。上传 Release 内容到配置好的静态 Web 根目录。
- `scripts/generate-release.ps1` + `scripts/package-release.mjs` 是另一套客户静态包输出流程，路径在项目父目录 `weika-website-release/<版本号>/`。不要把任何 Release 成品、`dist/` 或构建缓存提交到源码仓库。
- 已有部署文档描述了 OpenResty 静态站点流程；它不意味着生产环境凭据在仓库中，也不能证明目前已完成真实服务器发布。生产域名、HTTPS、DNS、缓存、线上 404 及真机验收仍需在目标环境确认。

## 重要维护约定

- 不要随意重命名 `content/site-data.ts` 中被页面或编辑器引用的字段，也不要只更新案例主表而漏掉摘要生成文件。
- 不要移动/改名被内容数据引用的图片而不更新引用。不要把编辑器源码、脚本、锁文件、配置或实际网站素材误加入忽略规则。
- 客户后续会更新的主要数据包括首页轮播与区块、产品系列/型号/规格/图片、案例/车型/案例图、门店、公司联系与二维码、品牌内容及 SEO 设置。
- 当前正式域名和部分客户资料/素材仍待客户确认。已有验收记录提示：正式公司资料、图片授权、高分辨率素材、产品宣传语、案例/新闻信息以及上线域名需核实；移动端 Hero 保留现有裁切设计，真机和生产环境检查仍需执行。部分历史验收/开发报告记录的是较早的修改状态，遇到与当前源码矛盾的描述时以当前源码和最近提交为准。
- 开发环境要求以 `package.json` 为准：Node.js `>=22.13.0`。依赖由 `package-lock.json` 锁定；新环境使用 `npm ci`。项目脚本包括 `dev`、`build`、`lint`、`format`、`editor`、`prepare:hero-images`。

## Git 交接

主分支为 `main`，远端为 `https://github.com/bydParker1024/voocoo-website.git`。开始修改前先执行 `git pull`，结束前检查 `git status`，将源码、内容与必要素材一并提交。不要提交本机 `.env`、凭据、`node_modules/`、构建缓存或 Release 成品。
