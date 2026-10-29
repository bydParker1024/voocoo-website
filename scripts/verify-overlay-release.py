#!/usr/bin/env python3
"""Verify a root-level overlay ZIP against the exact deployed full Release."""
import hashlib
import json
import re
import shutil
import sys
import tempfile
import zipfile
from pathlib import Path


def record(file):
    digest = hashlib.sha256()
    with file.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(chunk)
    return {'size': file.stat().st_size, 'sha256': digest.hexdigest()}


def safe(name):
    return name and '\\' not in name and ':' not in name and not name.startswith('/') and all(part not in ('', '.', '..') for part in name.split('/'))


def media(name):
    return name.startswith(('assets/content/', 'assets/videos/')) and name.lower().endswith(('.png', '.jpg', '.jpeg', '.webp', '.avif', '.gif', '.mp4', '.webm', '.mov'))


def check_site(site, manifest, extras=()):
    actual = {p.relative_to(site).as_posix() for p in site.rglob('*') if p.is_file()}
    expected = set(manifest['files']) | set(extras)
    if actual != expected:
        raise ValueError(f'文件清单不匹配：缺少 {sorted(expected - actual)[:3]}，多出 {sorted(actual - expected)[:3]}')
    for rel, value in manifest['files'].items():
        if not safe(rel) or record(site / rel) != value:
            raise ValueError(f'文件校验失败：{rel}')


def verify(archive, state_dir, roots, source=None, expected_text=None, package_only=False):
    archive, state_dir = Path(archive).resolve(), Path(state_dir).resolve()
    folder = archive.parent
    update = json.loads((folder / 'update.json').read_text('utf-8'))
    target = json.loads((folder / 'manifest.json').read_text('utf-8'))
    current = json.loads((state_dir / 'deployed.json').read_text('utf-8'))
    base_bytes = (state_dir / (current['version'] + '.json')).read_bytes()
    if (update.get('format') != 2 or update['to'] != target['version'] or update['targetManifest'] != target
            or update['from'] != current['version'] or update['baseManifestSha256'] != current['manifestSha256']
            or hashlib.sha256(base_bytes).hexdigest() != current['manifestSha256']):
        raise ValueError('更新包格式、目标或部署基准不匹配')
    old = json.loads(base_bytes)
    added, changed, deleted = map(lambda key: update[key], ('added', 'changed', 'deleted'))
    expected = {p for p in target['files'] if not media(p) or p in added or p in changed}
    if (len(set(added + changed)) != len(added) + len(changed) or expected != set(update['files'])
            or set(deleted) != set(old['files']) - set(target['files'])
            or set(added) != set(target['files']) - set(old['files'])
            or set(changed) != {p for p in set(old['files']) & set(target['files']) if old['files'][p]['sha256'] != target['files'][p]['sha256']}
            or any(not safe(p) for p in expected | set(deleted))
            or any(update['files'][p] != target['files'][p] for p in expected)
            or any(p not in old['files'] or old['files'][p] != target['files'][p] for p in set(target['files']) - expected)):
        raise ValueError('差异清单无效')
    if (folder / 'server-delete-list.txt').read_text('utf-8').splitlines() != deleted:
        raise ValueError('服务器待删除清单不匹配')
    with zipfile.ZipFile(archive) as package:
        names = package.namelist()
        if len(names) != len(expected) or set(names) != expected or package.testzip():
            raise ValueError('ZIP 存在多余层级、元数据、缺失文件或损坏')
        for rel in names:
            data = package.read(rel)
            if {'size': len(data), 'sha256': hashlib.sha256(data).hexdigest()} != target['files'][rel]:
                raise ValueError(f'ZIP 文件内容不匹配：{rel}')
    if package_only:
        if source or expected_text:
            raise ValueError('确认部署校验不能与构建模拟参数混用')
        print(f"PASS: {update['from']} -> {update['to']}；基准、差异清单与 ZIP 内容校验通过；待删除 {len(deleted)} 项")
        return
    if source:
        check_site(Path(source).resolve(), target)
    base = next((p for root in roots for p in [Path(root).resolve() / current['version']]
                 if p.is_dir() and _matches(p, old)), None)
    if base is None:
        print(f"PASS: {update['from']} -> {update['to']}；完整构建和 ZIP 已校验；无历史完整部署副本，未执行覆盖模拟")
        return
    with tempfile.TemporaryDirectory(prefix='weika-overlay-check-') as tmp:
        site = Path(tmp) / 'site'
        shutil.copytree(base, site)
        with zipfile.ZipFile(archive) as package:
            for rel in expected:
                output = site / rel
                output.parent.mkdir(parents=True, exist_ok=True)
                output.write_bytes(package.read(rel))
        check_site(site, target, deleted)
        if expected_text and expected_text not in (site / 'cases/index.html').read_text('utf-8'):
            raise ValueError(f'案例列表未包含 {expected_text}')
        # Newly referenced local images must exist in the assembled site and in the ZIP if absent from baseline.
        for rel in added + changed:
            if not rel.endswith('.html'):
                continue
            html = (site / rel).read_text('utf-8')
            for url in re.findall(r'(?:src|poster)=["\']([^"\']+\.(?:png|jpe?g|webp|avif)(?:\?[^"\']*)?)["\']', html, re.I):
                image = url.split('?', 1)[0]
                if image.startswith(('http:', 'https:', 'data:')):
                    continue
                image_rel = image.lstrip('/') if image.startswith('/') else (Path(rel).parent / image).as_posix()
                image_rel = Path(image_rel).as_posix()
                if not safe(image_rel) or not (site / image_rel).is_file():
                    raise ValueError(f'新增页面图片缺失：{rel} -> {image}')
                if image_rel not in old['files'] and image_rel not in expected:
                    raise ValueError(f'新增图片未进入 ZIP：{image_rel}')
    print(f"PASS: {update['from']} -> {update['to']}；覆盖验证通过；待删除 {len(deleted)} 项；" + ('清理后方可完整同步' if deleted else '与最新构建完整一致'))


def _matches(site, manifest):
    try:
        check_site(site, manifest)
        return True
    except ValueError:
        return False


if __name__ == '__main__':
    try:
        args = sys.argv[1:]
        source = expected_text = None
        package_only = '--package-only' in args
        if package_only:
            args.remove('--package-only')
        for flag in ('--source', '--expect-text'):
            if flag in args:
                index = args.index(flag)
                value = args[index + 1]
                del args[index:index + 2]
                if flag == '--source':
                    source = value
                else:
                    expected_text = value
        verify(args[0], args[1], args[2:], source, expected_text, package_only)
    except Exception as error:
        print('更新包验证失败：' + str(error), file=sys.stderr)
        sys.exit(1)
