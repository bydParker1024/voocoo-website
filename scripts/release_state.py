"""Release state belongs to one selected customer resource directory."""
import hashlib
import json
import os
import re
import shutil
import tempfile
from pathlib import Path

from customer_data import inspect, format_status

FORMAT = {'kind': 'weika-release-state', 'formatVersion': 1}
BACKUP_PHRASE = '我已手动完整备份此资源目录'


def state_dir(root):
    root = inspect(root)
    return root / '.weika' / 'release-state'


def ensure_state_dir(root):
    root = inspect(root, writable=True)
    if format_status(root)['state'] != 'supported':
        raise ValueError('旧资源须先完成手动备份确认和安全初始化')
    folder = state_dir(root)
    if folder.exists():
        check_state(root)
    else:
        folder.mkdir()
        (folder / 'state-format.json').write_text(json.dumps(FORMAT) + '\n', encoding='utf-8')
    return folder


def check_state(root):
    folder = state_dir(root)
    resource = format_status(root)
    if resource['state'] not in ('supported', 'legacy'):
        raise ValueError(resource['reason'])
    if folder.is_symlink() or (folder.exists() and not folder.is_dir()):
        raise ValueError('发布状态目录无效')
    marker = folder / 'state-format.json'
    if not folder.exists():
        return None
    if marker.is_symlink() or not marker.is_file():
        raise ValueError('发布状态目录缺少结构版本，已停止发布操作')
    if json.loads(marker.read_text(encoding='utf-8')) != FORMAT:
        raise ValueError('发布状态结构版本不兼容')
    deployed = folder / 'deployed.json'
    if not deployed.exists():
        return None
    data = json.loads(deployed.read_text(encoding='utf-8'))
    version, checksum = data.get('version'), data.get('manifestSha256')
    if not isinstance(version, str) or not re.fullmatch(r'v?[0-9]+(?:\.[0-9]+)*(?:-[a-z0-9]+)?', version, re.I) or len(version) > 60 or not isinstance(checksum, str) or not re.fullmatch(r'[0-9a-f]{64}', checksum):
        raise ValueError('部署记录格式无效')
    manifest = folder / f'{version}.json'
    raw = manifest.read_bytes()
    if hashlib.sha256(raw).hexdigest() != checksum:
        raise ValueError('部署 Manifest 校验失败')
    parsed = json.loads(raw)
    if parsed.get('version') != version or parsed.get('format') != 1 or not isinstance(parsed.get('files'), dict):
        raise ValueError('部署 Manifest 版本不一致')
    for name, item in parsed['files'].items():
        if not isinstance(name, str) or '\\' in name or ':' in name or name.startswith('/') or any(part in ('', '.', '..') for part in name.split('/')) or not isinstance(item, dict) or type(item.get('size')) is not int or item['size'] < 0 or not isinstance(item.get('sha256'), str) or not re.fullmatch(r'[0-9a-f]{64}', item['sha256']):
            raise ValueError('部署 Manifest 文件记录无效')
    return data


def initialize_legacy(root, backup_confirmation, stage_hook=None):
    root = inspect(root, writable=True)
    if format_status(root)['state'] != 'legacy':
        raise ValueError('只有有效且尚无 .weika 的旧资源可以初始化')
    if backup_confirmation != BACKUP_PHRASE:
        raise ValueError('请先手动完整复制资源目录到安全位置，并明确确认已备份')
    if (root / '.weika').exists() or (root / '.weika').is_symlink():
        raise ValueError('资源系统目录已存在，拒绝覆盖')
    stage = Path(tempfile.mkdtemp(prefix='.weika-b3-stage-', dir=root))
    try:
        (stage / 'resource-format.json').write_text(json.dumps({'kind': 'weika-customer-resources', 'formatVersion': 1}) + '\n', encoding='utf-8')
        (stage / 'release-state').mkdir()
        (stage / 'release-state/state-format.json').write_text(json.dumps(FORMAT) + '\n', encoding='utf-8')
        if stage_hook:
            stage_hook(stage)
        if json.loads((stage / 'resource-format.json').read_text(encoding='utf-8'))['formatVersion'] != 1 or json.loads((stage / 'release-state/state-format.json').read_text(encoding='utf-8')) != FORMAT:
            raise ValueError('暂存元数据校验失败')
        if (root / '.weika').exists():
            raise FileExistsError(root / '.weika')
        stage.rename(root / '.weika')
        if format_status(root)['state'] != 'supported':
            raise ValueError('初始化完成后资源格式校验失败')
        check_state(root)
        return root
    finally:
        if stage.exists():
            shutil.rmtree(stage)


def migrate_old_record(root, old, server_version, ownership_evidence, backup_confirmation=None):
    """Import only a record carrying an independent binding to this resource directory."""
    root = inspect(root, writable=True)
    old = Path(old).resolve(strict=True)
    source = old if old.is_dir() else old.parent
    binding = source / 'resource-binding.json'
    if not binding.is_file():
        raise ValueError('旧记录没有资源归属证据，不能迁移；请从可信完整 Release 人工重建基准')
    evidence = json.loads(binding.read_text(encoding='utf-8'))
    if evidence.get('resourcePath') != str(root) or evidence.get('ownershipEvidence') != ownership_evidence:
        raise ValueError('旧记录的资源归属证据与当前目录不一致')
    record = json.loads((source / 'deployed.json').read_text(encoding='utf-8'))
    version = record.get('version')
    if not isinstance(version, str) or not re.fullmatch(r'v?[0-9]+(?:\.[0-9]+)*(?:-[a-z0-9]+)?', version, re.I):
        raise ValueError('旧发布版本号无效')
    if version != server_version:
        raise ValueError('人工核对的服务器版本与旧记录不一致')
    manifest = source / f'{version}.json'
    raw = manifest.read_bytes()
    if hashlib.sha256(raw).hexdigest() != record.get('manifestSha256'):
        raise ValueError('旧发布清单缺失或校验失败')
    parsed = json.loads(raw)
    if parsed.get('version') != version or parsed.get('format') != 1 or not isinstance(parsed.get('files'), dict):
        raise ValueError('旧发布清单格式无效')
    if format_status(root)['state'] == 'legacy':
        initialize_legacy(root, backup_confirmation)
    target = state_dir(root)
    if (target / 'deployed.json').exists():
        raise ValueError('当前资源已有发布基准，拒绝覆盖')
    if target.exists() and any(target.iterdir()):
        if json.loads((target / 'state-format.json').read_text(encoding='utf-8')) != FORMAT or len(list(target.iterdir())) != 1:
            raise ValueError('目标发布状态与旧记录冲突')
    target.mkdir(parents=True, exist_ok=True)
    (target / 'state-format.json').write_text(json.dumps(FORMAT) + '\n', encoding='utf-8')
    # Files are copied only after all checks. Existing old files remain untouched.
    temporary = target / f'{version}.json.tmp'
    temporary.write_bytes(raw)
    os.replace(temporary, target / f'{version}.json')
    temporary = target / 'deployed.json.tmp'
    temporary.write_text(json.dumps(record) + '\n', encoding='utf-8')
    os.replace(temporary, target / 'deployed.json')
    check_state(root)
    return target
