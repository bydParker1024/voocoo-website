# 唯卡官网增量 Release

## 首次建立基准

先确认服务器网站根目录与某个历史**服务器部署用完整 Release** 的内容完全一致。双击 `生成更新包release.cmd`，按提示输入该完整版本号，并输入指定确认语。工具在 `D:\网页开发\weika-website-release\release-state` 生成 `deployed.json` 和 `<版本>.json`。只把 `<版本>.json` 上传到服务器**站点目录以外**，在服务器运行 `prepare-incremental-release.py audit` 和 `init`；通过逐文件核验后才生成服务器自己的 `deployed.json`。不要选本地预览用 Release，也不要仅凭目录名推断线上版本。无法确认时，先用完整 Release 重新部署并验证，再从该目录建立基准。

服务器要求 Python 3.8 或更新版本、站点目录写入权限和足够的备份空间。把 `scripts/apply-incremental-release.py` 单独放到 `/www/weika-tools/`，不要放在网站公开目录。服务器脚本由管理员安装一次，之后通过宝塔「终端」执行命令即可；普通文件管理器解压 ZIP 无法完成删除、校验和回滚。

## 宝塔首次部署 1.13 → 1.14

上传以下文件，全部放在网站根目录之外：`scripts/apply-incremental-release.py` 和 `scripts/prepare-incremental-release.py` 到 `/www/weika-tools/`，本地 `D:\网页开发\weika-website-release\release-state\1.13.json` 到 `/www/weika-baseline/1.13.json`，现有 `D:\网页开发\部署网站release\1.14-update\1.14-update.zip` 到 `/www/weika-updates/1.14-update.zip`。不要预先上传或手写 `deployed.json`；初始化工具将在核对服务器全部文件后生成。上传后用 `sha256sum` 核对：`1.13.json` 为 `29e2be6ad22e0125ee01ce03d2b2819de67519491363183ac7bc5fbea999dc11`，ZIP 为 `79909193a1ccccabecf5696714e2747919938df774b2006f9310e03d8c04382b`。

宝塔终端中把 `SITE` 改成真实的网站根目录，使用有该目录读写权限的账号。更新期间停止其他发布或手工改动：

```sh
set -e
SITE=/www/wwwroot/你的站点目录
PARENT=$(dirname "$SITE")
NAME=$(basename "$SITE")
BACKUP=/www/weika-backups/pre-1.14-$(date +%Y%m%d-%H%M%S)
mkdir -p "$BACKUP"
tar -C "$PARENT" -cpf "$BACKUP/site-before-cleanup.tar" "$NAME"
if [ -d /www/weika-release-state ]; then cp -a /www/weika-release-state "$BACKUP/state"; fi
printf '%s  %s\n' 29e2be6ad22e0125ee01ce03d2b2819de67519491363183ac7bc5fbea999dc11 /www/weika-baseline/1.13.json | sha256sum -c -
printf '%s  %s\n' 79909193a1ccccabecf5696714e2747919938df774b2006f9310e03d8c04382b /www/weika-updates/1.14-update.zip | sha256sum -c -
```

在同一终端继续。如果此前在网站目录直接解压过更新 ZIP，先运行隔离命令。它只会在站点里的 `payload/`、`update.json` 与 ZIP 逐项一致时将它们移出网站并保留备份；同名 ZIP 若在站点内且校验一致，也会移出。若有不匹配或其他多余文件，命令会拒绝操作，应人工核实，不能直接删除。

```sh
set -e
python3 /www/weika-tools/prepare-incremental-release.py quarantine "$SITE" /www/weika-updates/1.14-update.zip "$BACKUP/direct-extract"
python3 /www/weika-tools/prepare-incremental-release.py audit "$SITE" /www/weika-baseline/1.13.json
tar -C "$PARENT" -cpf "$BACKUP/site-1.13.tar" "$NAME"
python3 /www/weika-tools/prepare-incremental-release.py init "$SITE" /www/weika-baseline/1.13.json /www/weika-release-state
cp -a /www/weika-release-state "$BACKUP/state-1.13"
python3 /www/weika-tools/apply-incremental-release.py "$SITE" /www/weika-updates/1.14-update.zip /www/weika-release-state
python3 /www/weika-tools/prepare-incremental-release.py audit "$SITE" /www/weika-release-state/1.14.json
grep -F '123123' "$SITE/cases/index.html"
cat /www/weika-release-state/deployed.json
```

`audit` 必须显示 1.13 的所有文件与 SHA-256 完全一致才可初始化。若缺少、修改或多出其他文件，先核查真实线上状态；不要只填版本号，也不要强行修改 Manifest。部署脚本会检查来源版本、ZIP 文件、全部旧文件和新增路径，备份被覆盖或删除的文件，并在捕获到异常时恢复。成功后还应访问线上案例列表确认 `123123` 可见，再在本地管理器中确认已部署 1.14。没有服务器访问权限时，这些线上步骤仍需网站管理员执行。

如果脚本报错，先看输出的备份目录与服务器状态文件，不要直接重试。若 1.13 的 `audit` 仍通过，站点已回到旧基准；若不通过，停止网站写入，将当前站点和状态目录移到另一处保留现场，再从 `$BACKUP/site-1.13.tar` 和 `$BACKUP/state-1.13` 恢复。恢复时用 `tar -C "$PARENT" -xpf "$BACKUP/site-1.13.tar"`；必须先移走当前站点目录，避免覆盖解包留下的新文件。状态目录也先移走再复制备份，不要直接覆盖。进程被强制终止或断电时，自动回滚无法保证完成。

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
