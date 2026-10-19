#!/usr/bin/env python3
"""Verify an update by applying it to a temporary copy of its exact baseline."""
import hashlib
import importlib.util
import json
import os
import shutil
import sys
import tempfile
import zipfile
from pathlib import Path


spec = importlib.util.spec_from_file_location('apply_incremental_release', Path(__file__).with_name('apply-incremental-release.py'))
deploy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(deploy)


def file_record(path):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(chunk)
    return {'size': path.stat().st_size, 'sha256': digest.hexdigest()}


def check_site(site, manifest):
    expected = manifest['files']
    actual = {p.relative_to(site).as_posix() for p in site.rglob('*') if p.is_file()}
    if actual != set(expected):
        raise ValueError(f'文件清单不匹配：缺少 {sorted(set(expected) - actual)[:3]}，多出 {sorted(actual - set(expected))[:3]}')
    for rel, record in expected.items():
        if file_record(deploy.target(site, rel)) != record:
            raise ValueError(f'文件大小或校验值不匹配：{rel}')


def verify(archive, state_dir, roots, source=None, expected_text=None):
    archive, state_dir = Path(archive).resolve(), Path(state_dir).resolve()
    with zipfile.ZipFile(archive) as package:
        update = json.loads(package.read('update.json'))
    current = json.loads((state_dir / 'deployed.json').read_text('utf-8'))
    if update['from'] != current['version'] or update['baseManifestSha256'] != current['manifestSha256']:
        raise ValueError('更新包来源版本与当前部署基准不一致')
    base_bytes = (state_dir / (current['version'] + '.json')).read_bytes()
    if deploy.digest(base_bytes) != current['manifestSha256']:
        raise ValueError('部署基准 Manifest 校验失败')
    old = json.loads(base_bytes)
    if source is not None:
        check_site(Path(source).resolve(), update['targetManifest'])
    candidates = [Path(root).resolve() / current['version'] for root in roots]
    base = None
    for candidate in candidates:
        if candidate.is_dir():
            try:
                check_site(candidate, old)
                base = candidate
                break
            except ValueError:
                continue
    if base is None:
        raise ValueError('找不到与部署基准 Manifest 完全一致的历史完整 Release；请在路径设置中重新关联目录')
    # The temporary copy is on the same volume so unchanged images use hard links.
    # The deployment script replaces changed files atomically and never writes
    # through a hard link into the original Release.
    with tempfile.TemporaryDirectory(prefix='weika-update-check-', dir=base.parent) as temporary:
        temp = Path(temporary)
        site, state = temp / 'site', temp / 'state'
        shutil.copytree(base, site, copy_function=os.link)
        state.mkdir()
        (state / 'deployed.json').write_bytes((state_dir / 'deployed.json').read_bytes())
        (state / (current['version'] + '.json')).write_bytes(base_bytes)
        deploy.main(site, archive, state)
        check_site(site, update['targetManifest'])
        if expected_text is not None:
            case_page = site / 'cases' / 'index.html'
            if not case_page.is_file() or expected_text not in case_page.read_text('utf-8'):
                raise ValueError(f'应用后案例列表未包含 {expected_text}')
    print(f"PASS: {update['from']} -> {update['to']}；ZIP 可应用，目标文件与完整 Manifest 一致")


if __name__ == '__main__':
    try:
        args = sys.argv[1:]
        source = expected_text = None
        if '--source' in args:
            index = args.index('--source')
            source = args[index + 1]
            del args[index:index + 2]
        if '--expect-text' in args:
            index = args.index('--expect-text')
            expected_text = args[index + 1]
            del args[index:index + 2]
        if len(args) < 3:
            raise ValueError('Usage: verify-incremental-release.py ZIP STATE_DIR RELEASE_ROOT... [--source DIR] [--expect-text TEXT]')
        verify(args[0], args[1], args[2:], source, expected_text)
    except Exception as error:
        print('更新包验证失败：' + str(error), file=sys.stderr)
        sys.exit(1)
