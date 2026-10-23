# 第一阶段客户数据目录

设置绝对路径环境变量 WEIKA_DATA_ROOT 后，从同一终端启动管理器或 npm 命令。目录必须已有 content/site-data.ts 和完整 public 树；不存在时拒绝启动，不初始化模板。未设置时继续使用项目目录。配置会传递给管理器子进程。

使用 node scripts/copy-customer-data.mjs 原项目目录 新目录 创建副本；目标必须不存在，按文件数量和 SHA-256 校验 content/public，源目录不改动。副本包括备份，不能只复制 Git 跟踪的文件。失败副本应保留人工检查。

永久资料：site-data.ts、public 客户资源、content/backups（含回收站）。case-summaries、home-case-summaries、case-image-metadata 和图库衍生图可重新生成；本阶段为保持现有 TS 导入机制仍放在数据目录。content/types.ts 是程序类型定义，编辑器使用程序内的定义进行保存校验。

外部 public 是完整快照，不与程序 public 静默合并；新程序资源补充和结构迁移留待第二阶段制定规则。网站预览/构建通过 Vite 解析插件读取外部 TS 内容，publicDir 指向外部 public。

发布基准、GUI 历史和设置仍按原脚本相邻 weika-website-release/release-state 定位，本阶段不迁移、不重新初始化。移动程序后须人工确认原基准位置，第三阶段统一改造。安装升级和并发锁、断电回滚未实现。

隔离开发目录 D:/网页开发/weika-phase1，原项目保持原样。回滚：停止隔离目录的进程，从 D:/网页开发/weika-website 原入口继续运行；不需要 reset/clean。未提交编辑器原文件另存 D:/网页开发/weika-phase1-backup。
