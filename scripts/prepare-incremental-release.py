#!/usr/bin/env python3
"""Audit a real site before its first incremental deployment; quarantine old extraction."""
import importlib.util
import json
import os
import shutil
import sys
import zipfile
from pathlib import Path


spec = importlib.util.spec_from_file_location('apply_incremental_release', Path(__file__).with_name('apply-incremental-release.py'))
deploy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(deploy)


def outside(site, other):
    site, other = Path(site).resolve(), Path(other).resolve()
    if other == site or site in other.parents or other in site.parents:
        raise ValueError('状态、更新包和隔离目录必须位于网站目录之外')
    return other


def audit(site, manifest_file):
    site, manifest_file = Path(site).resolve(), Path(manifest_file).resolve()
    if not site.is_dir():
        raise ValueError('网站目录不存在')
    outside(site, manifest_file)
    raw = manifest_file.read_bytes()
    manifest = json.loads(raw)
    version = manifest.get('version')
    if manifest.get('format') != 1 or not deploy.valid_version(version) or manifest_file.name != version + '.json' or not isinstance(manifest.get('files'), dict):
        raise ValueError('完整基准 Manifest 格式或文件名无效')
    expected = manifest['files']
    for rel, record in expected.items():
        deploy.target(site, rel)
        if not isinstance(record, dict) or not isinstance(record.get('size'), int) or record['size'] < 0 or not isinstance(record.get('sha256'), str) or len(record['sha256']) != 64:
            raise ValueError('Manifest 文件记录无效：' + rel)
    actual = {p.relative_to(site).as_posix() for p in site.rglob('*') if p.is_file() or p.is_symlink()}
    missing, extra = sorted(set(expected) - actual), sorted(actual - set(expected))
    changed = [rel for rel in set(expected) & actual if deploy.file_record(deploy.target(site, rel)) != expected[rel]]
    if missing or extra or changed:
        raise ValueError(f'服务器与 {version} 基准不一致；缺少 {missing[:8]}；多出 {extra[:8]}；内容不同 {sorted(changed)[:8]}')
    print(f'PASS: 网站文件与 {version} 完整 Manifest 一致，共 {len(expected)} 个文件；SHA-256 {deploy.digest(raw)}')
    return version, raw


def initialize(site, manifest_file, state):
    version, raw = audit(site, manifest_file)
    state = outside(site, state)
    if state.exists() and any(state.iterdir()):
        current = state / 'deployed.json'
        saved = state / (version + '.json')
        if current.is_file() and saved.is_file() and saved.read_bytes() == raw:
            data = json.loads(current.read_text('utf-8'))
            if data.get('version') == version and data.get('manifestSha256') == deploy.digest(raw):
                print(f'PASS: 服务器部署状态已正确初始化为 {version}，未覆盖：{state}')
                return
        raise ValueError('状态目录已有不同或不完整的版本记录，拒绝覆盖')
    state.mkdir(parents=True, exist_ok=True)
    (state / (version + '.json')).write_bytes(raw)
    temporary = state / 'deployed.json.tmp'
    temporary.write_text(json.dumps({'version': version, 'manifestSha256': deploy.digest(raw)}, indent=2) + '\n', encoding='utf-8')
    os.replace(temporary, state / 'deployed.json')
    print(f'PASS: 已建立服务器部署状态 {version}：{state}')


def quarantine(site, archive, destination):
    site = Path(site).resolve()
    archive, destination = outside(site, archive), outside(site, destination)
    if not site.is_dir() or destination.exists():
        raise ValueError('网站目录不存在，或隔离目录已存在')
    with zipfile.ZipFile(archive) as package:
        expected = {name[len('payload/'):]: name for name in package.namelist() if name.startswith('payload/') and not name.endswith('/')}
        update_bytes = package.read('update.json')
        payload = site / 'payload'
        update_file = site / 'update.json'
        if payload.exists() != update_file.exists():
            raise ValueError('站点中仅找到 payload 或 update.json，拒绝猜测清理范围')
        movable = []
        if payload.exists():
            if payload.is_symlink() or not payload.is_dir():
                raise ValueError('payload 不是普通目录')
            actual = {p.relative_to(payload).as_posix() for p in payload.rglob('*') if p.is_file() or p.is_symlink()}
            if actual != set(expected):
                raise ValueError('站点 payload 文件清单与 ZIP 不一致，拒绝移动')
            for rel, name in expected.items():
                file = deploy.target(payload, rel)
                if not file.is_file() or file.read_bytes() != package.read(name):
                    raise ValueError('站点 payload 内容与 ZIP 不一致：' + rel)
            if update_file.is_symlink() or update_file.read_bytes() != update_bytes:
                raise ValueError('站点 update.json 与 ZIP 不一致')
            movable.extend([payload, update_file])
    uploaded_zip = site / archive.name
    if uploaded_zip.exists():
        if uploaded_zip.is_symlink() or deploy.file_record(uploaded_zip) != deploy.file_record(archive):
            raise ValueError('站点中的同名 ZIP 与上传包不一致，拒绝移动')
        movable.append(uploaded_zip)
    if not movable:
        print('站点中没有该更新包直接解压的残留文件')
        return
    destination.mkdir(parents=True)
    for file in movable:
        shutil.move(str(file), str(destination / file.name))
    print('PASS: 已移出站点并保留到 ' + str(destination) + '：' + ', '.join(p.name for p in movable))


if __name__ == '__main__':
    try:
        command, *args = sys.argv[1:]
        if command == 'audit' and len(args) == 2:
            audit(*args)
        elif command == 'init' and len(args) == 3:
            initialize(*args)
        elif command == 'quarantine' and len(args) == 3:
            quarantine(*args)
        else:
            raise ValueError('用法：audit SITE MANIFEST | init SITE MANIFEST STATE_DIR | quarantine SITE ZIP BACKUP_DIR')
    except Exception as error:
        print('准备失败：' + str(error), file=sys.stderr)
        sys.exit(1)
