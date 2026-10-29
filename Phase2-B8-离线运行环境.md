# Phase2-B8 离线运行目录

## 组件与来源

- Python 3.12.3：完整 Windows CPython 安装目录中的解释器、标准库、DLLs 与 Tcl/Tk。构建脚本要求 `python.exe`、`pythonw.exe` 的 Authenticode 签名有效，签名主体为 Python Software Foundation；许可证随 `runtime/python/LICENSE.txt` 交付。未打包系统 site-packages。
- Node.js v24.13.0：使用签名有效的官方 OpenJS Foundation `node.exe`，许可证随 `runtime/node/LICENSE.txt` 交付。客户流程直接运行内置 Node，不调用 npm。
- 网站依赖：组装时从当前已安装的 `node_modules` 复制到运行目录；`vinext`、Vite、React、Sharp 等均由该目录提供。组装前应完成开发环境依赖准备并运行回归，客户运行时不安装依赖。
- Windows 10/11 自带 PowerShell、Windows Script Host 和浏览器用于入口、进程管理与预览。入口只设置子进程环境变量，不修改系统 PATH 或全局执行策略。

## 组装与启动

在开发环境中运行：

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/assemble-offline-runtime.ps1 -Output "C:\路径\唯卡 B8 离线目录" -PythonRoot "D:\Python312" -NodeExe "C:\Program Files\nodejs\node.exe"
```

输出目录必须尚不存在。脚本复制程序文件、构建依赖及签名运行组件，并生成 `runtime-components.json`（版本、签名主体和核心文件 SHA-256）。中断后仅当目录存在 `.weika-offline-incomplete` 标记时可添加 `-Resume` 重试。正式输出不包含该标记、Git 工作树指针、客户资源、历史 Release 或测试 ZIP。

客户双击 `启动唯卡网站管理.vbs`。入口调用 `scripts/start-offline-manager.ps1`，只使用 `runtime/python/python.exe`、`pythonw.exe` 与 `runtime/node/node.exe`。资源目录仍由用户配置保存在 `%APPDATA%/VooCoo/Weika/customer-data.json`；构建工作区、日志和输出仍在用户可写位置。完整 Release 与增量更新包遵守 B5/B6 规则。

## 本次隔离验证

测试目录：`C:\Users\VIP\AppData\Local\Temp\唯卡 B8 离线目录`。测试资源和发布状态均为独立模拟数据。

- 将测试进程 PATH 限制为 Windows 系统目录：启动器产生的进程路径是目录内 `runtime/python/pythonw.exe`；编辑器和预览均由目录内 Node 启动。
- 双击 VBS 入口、编辑器启动与停止、预览启动与停止、生产构建、完整 Release、覆盖式增量 ZIP、Manifest 校验和待部署记录均通过。
- 将目录迁移到含中文与空格的路径后，启动与构建再次通过；再复制到第二个临时目录，独立启动与构建仍通过。编辑器运行进程的实际可执行路径为副本内 `runtime/node/node.exe`。
- 对测试目录临时施加继承的写入拒绝 ACL，生产构建及 GUI 启动通过；ACL 在 `finally` 中恢复。程序输出位于用户可写目录。
- 未在无 Python/Node 的全新 Windows 虚拟机中验收，也未执行防火墙级断网测试；限制 PATH 和禁用 npm 不能替代这两项验证。

## 体积（字节）

| 类别 | 字节 |
|---|---:|
| Python 与 Tcl/Tk | 48,198,053 |
| Node 与许可证 | 90,096,590 |
| 网站构建依赖 | 531,744,147 |
| 程序、静态资源及其他文件 | 432,437,980 |
| 总计 | 1,102,476,770（约 1,051.40 MiB） |

目录内约 430 MB 为程序自带 `public` 静态资源；B9 可评估按实际引用裁剪，但必须先验证初始化、编辑和构建所需资源。B8 不在客户机器运行 `npm install`，不生成安装向导或快捷方式。
