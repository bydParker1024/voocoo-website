# 唯卡官网增量 Release

## 首次建立基准

先确认服务器网站根目录与某个历史**服务器部署用完整 Release** 的内容完全一致。双击 `生成更新包release.cmd`，按提示输入该完整版本号，并输入指定确认语。工具在 `D:\网页开发\weika-website-release\release-state` 生成 `deployed.json` 和 `<版本>.json`。将这两个文件原样上传到服务器**站点目录以外**的 `/www/weika-release-state/`。不要选本地预览用 Release，也不要仅凭目录名推断线上版本。无法确认时，先用完整 Release 重新部署并验证，再从该目录建立基准。

服务器要求 Python 3、站点目录写入权限和足够的备份空间。把 `scripts/apply-incremental-release.py` 单独放到 `/www/weika-tools/`，不要放在网站公开目录。服务器脚本由管理员安装一次，之后通过宝塔「终端」执行命令即可；普通文件管理器解压 ZIP 无法完成删除、校验和回滚。

## 日常更新

双击 `生成更新包release.cmd`，输入新版本号。工具显示已确认基准，完成构建与 SHA-256 对比后，打开 `D:\网页开发\weika-website-release\<新版本>-update\`。上传其中的 `<新版本>-update.zip` 到服务器站点目录以外，例如 `/www/weika-updates/`。

宝塔终端执行（把站点路径换成实际值）：

```sh
python3 /www/weika-tools/apply-incremental-release.py /实际/网站根目录 /www/weika-updates/v1.21-update.zip /www/weika-release-state
```

脚本先核对服务器版本与 Manifest，再验证更新文件和旧文件，备份被覆盖或删除的文件，最后写入服务器版本记录。失败时尝试恢复旧文件。成功会显示备份目录。请在浏览器检查首页、案例、产品、门店页面，并确认新内容及删除内容。**只有验证成功后**，再次双击 `生成更新包release.cmd`，选择「2. 确认已部署版本」，输入目标版本和提示的确认语。

下次增量包会以此版本为基准。ZIP 内的 `update.json` 是部署数据，不能直接解压到网站根目录。删除案例的旧页面和不再使用的图片由删除清单处理；若某图片仍被其他页面引用，它会留在目标 Manifest 中，不会删除。

若部署进程被系统强制终止或机器断电，自动恢复不能保证完成。停止网站写入后，使用输出的备份目录人工恢复，再核对 `/www/weika-release-state/deployed.json`；不要直接重试或手改版本号。更新期间避免并行发布。旧版完整 Release 工具继续用于首次部署、迁移和灾难恢复。

## 回滚开发改动

开发起点为 `20ac67353449ca53e8e170194f1c602fdb22f8ec`，分支 `feature/incremental-release`。开发前已有未提交的编辑器修改和预览图，本次没有删除或覆盖。若需撤销本次提交，在该分支运行 `git revert <本次提交ID>`；不要执行会清除用户修改的 reset/clean 命令。
