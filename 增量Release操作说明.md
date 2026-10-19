# 唯卡官网增量 Release

## 首次建立基准

先确认服务器网站根目录与某个历史**服务器部署用完整 Release** 的内容完全一致。双击 `生成更新包release.cmd`，按提示输入该完整版本号，并输入指定确认语。工具在 `D:\网页开发\weika-website-release\release-state` 生成 `deployed.json` 和 `<版本>.json`。只把 `<版本>.json` 上传到服务器**站点目录以外**，在服务器运行 `prepare-incremental-release.py audit` 和 `init`；通过逐文件核验后才生成服务器自己的 `deployed.json`。不要选本地预览用 Release，也不要仅凭目录名推断线上版本。无法确认时，先用完整 Release 重新部署并验证，再从该目录建立基准。

服务器要求 Python 3.8 或更新版本、站点目录写入权限和本次差异所需的临时空间。把 `scripts/apply-incremental-release.py` 和 `scripts/prepare-incremental-release.py` 放到 `/www/weika-tools/`，不要放在网站公开目录。普通文件管理器解压 ZIP 无法完成删除、校验和回滚。

## 宝塔首次部署 1.13 → 1.14

上传以下文件，全部放在网站根目录之外：`scripts/apply-incremental-release.py` 和 `scripts/prepare-incremental-release.py` 到 `/www/weika-tools/`，本地 `D:\网页开发\weika-website-release\release-state\1.13.json` 到 `/www/weika-baseline/1.13.json`，现有 `D:\网页开发\部署网站release\1.14-update\1.14-update.zip` 到 `/www/weika-updates/1.14-update.zip`。不要预先上传或手写 `deployed.json`；初始化工具将在核对服务器全部文件后生成。上传后用 `sha256sum` 核对：`1.13.json` 为 `29e2be6ad22e0125ee01ce03d2b2819de67519491363183ac7bc5fbea999dc11`，ZIP 为 `79909193a1ccccabecf5696714e2747919938df774b2006f9310e03d8c04382b`。

宝塔终端中把 `SITE` 改成真实的网站根目录，使用有该目录读写权限的账号。更新期间停止其他发布或手工改动。**日常部署无需在服务器制作整站 TAR**；历史完整 Release 建议长期保存在电脑或独立存储，用于灾难恢复。

```sh
set -e
SITE=/www/wwwroot/你的站点目录
STATE=/www/weika-release-state
QUARANTINE=/www/weika-quarantine/direct-extract-$(date +%Y%m%d-%H%M%S)
python3 --version
printf '%s  %s\n' 29e2be6ad22e0125ee01ce03d2b2819de67519491363183ac7bc5fbea999dc11 /www/weika-baseline/1.13.json | sha256sum -c -
printf '%s  %s\n' 79909193a1ccccabecf5696714e2747919938df774b2006f9310e03d8c04382b /www/weika-updates/1.14-update.zip | sha256sum -c -
```

在同一终端继续。如果此前在网站目录直接解压过更新 ZIP，先运行隔离命令。它只会在站点里的 `payload/`、`update.json` 与 ZIP 逐项一致时将它们移出网站并保留备份；同名 ZIP 若在站点内且校验一致，也会移出。若有不匹配或其他多余文件，命令会拒绝操作，应人工核实，不能直接删除。

```sh
set -e
python3 /www/weika-tools/prepare-incremental-release.py quarantine "$SITE" /www/weika-updates/1.14-update.zip "$QUARANTINE"
python3 /www/weika-tools/prepare-incremental-release.py audit "$SITE" /www/weika-baseline/1.13.json
python3 /www/weika-tools/prepare-incremental-release.py init "$SITE" /www/weika-baseline/1.13.json "$STATE"
python3 /www/weika-tools/apply-incremental-release.py "$SITE" /www/weika-updates/1.14-update.zip "$STATE"
python3 /www/weika-tools/prepare-incremental-release.py audit "$SITE" "$STATE/1.14.json"
grep -F '123123' "$SITE/cases/index.html"
cat "$STATE/deployed.json"
```

`audit` 必须显示 1.13 的所有文件与 SHA-256 完全一致才可初始化。若缺少、修改或多出其他文件，先核查真实线上状态；不要只填版本号，也不要强行修改 Manifest。部署脚本会校验来源版本、ZIP、全部旧文件和新增路径，并在写入前检查可用空间。只保留本次被覆盖或删除的旧文件与原始部署状态；新增文件没有旧文件备份，恢复时会删除本次新增文件。可用时旧文件采用硬链接保留，不额外复制图片数据；不支持硬链接时才复制并计入空间预检。

脚本完成写入后仍保留 `active-transaction.json` 与回滚目录。先访问线上案例、产品和首页确认内容，再运行以下命令确认部署。`confirm` 会再次核对完整目标 Manifest、状态与删除结果，确认后仍保留回滚目录。仅在确认成功后，填入 `apply` 输出的**准确回滚目录**运行 `cleanup`；也可以先留存一段时间，再清理。

```sh
python3 /www/weika-tools/apply-incremental-release.py confirm "$SITE" "$STATE"
ROLLBACK=/www/weika-release-state/backup-1.14-实际输出名称
python3 /www/weika-tools/apply-incremental-release.py cleanup "$SITE" "$STATE" "$ROLLBACK"
```

`1.14` 包的旧文件逻辑备份约 86.1 MB（主要是旧 `1.13.zip`），但同一文件系统支持硬链接时，这些旧文件不会再复制一份。新增或修改文件约 1.26 MB，加上 16 MiB 与每个变更路径 4 KiB 的安全余量及少量状态文件，需约 **18.4 MB** 可用空间；硬链接不可用时约 **104.4 MB**。ZIP 上传本身约 0.45 MB，已占用的空间不算在部署预检中。实际需求以脚本输出和服务器文件系统为准，空间不足会在写入前拒绝。

如果脚本捕获到写入异常，会自动恢复并核对旧基准，回滚目录仍保留。如果进程被强制结束或断电，先停止其他发布，确认没有部署进程仍在运行；若 `$STATE/active-transaction.json` 存在，执行 `python3 /www/weika-tools/apply-incremental-release.py recover "$SITE" "$STATE"`，再用 `prepare-incremental-release.py audit "$SITE" "$STATE/1.13.json"` 校验。恢复成功后可用 `cleanup "$SITE" "$STATE" "实际回滚目录"` 清理该次回滚数据。恢复失败时不要手动删除事务记录或重试更新，应检查回滚目录，并从电脑或独立存储的完整备份人工恢复。没有事务记录且旧基准校验通过时，不需要恢复。

## 日常更新

双击 `生成更新包release.cmd`，输入新版本号。工具显示已确认基准，完成构建与 SHA-256 对比后，打开 `D:\网页开发\weika-website-release\<新版本>-update\`。上传其中的 `<新版本>-update.zip` 到服务器站点目录以外，例如 `/www/weika-updates/`。

宝塔终端执行（把站点路径换成实际值，更新后按上文运行 `confirm`，确认后可运行 `cleanup`）：

```sh
python3 /www/weika-tools/apply-incremental-release.py /实际/网站根目录 /www/weika-updates/v1.21-update.zip /www/weika-release-state
```

脚本先核对服务器版本与 Manifest，再验证更新文件和旧文件、检查可用空间、保留本次旧文件与版本状态，最后写入服务器版本记录。捕获到失败时尝试恢复；中断后使用 `recover`。脚本输出回滚目录。请在浏览器检查首页、案例、产品、门店页面，并确认新内容及删除内容。服务器 `confirm` 成功后，再双击本地 `生成更新包release.cmd`，选择「2. 确认已部署版本」，输入目标版本和提示的确认语。

下次增量包会以此版本为基准。ZIP 内的 `update.json` 是部署数据，不能直接解压到网站根目录。删除案例的旧页面和不再使用的图片由删除清单处理；若某图片仍被其他页面引用，它会留在目标 Manifest 中，不会删除。

更新期间避免并行发布，不要直接重试有待恢复事务的版本，也不要手改版本号。旧版完整 Release 工具继续用于首次部署、迁移和灾难恢复；长期完整备份保存在网站服务器之外。

## 回滚开发改动

开发起点为 `20ac67353449ca53e8e170194f1c602fdb22f8ec`，分支 `feature/incremental-release`。开发前已有未提交的编辑器修改和预览图，本次没有删除或覆盖。若需撤销本次提交，在该分支运行 `git revert <本次提交ID>`；不要执行会清除用户修改的 reset/clean 命令。
