"""Safe local initialization and copy of external customer data."""
import hashlib
import json
import os
import re
import shutil
import tempfile
from pathlib import Path


PROJECT = Path(__file__).resolve().parent.parent
TEMPLATE = PROJECT / 'data-template' / 'site-data.ts'
MARKER = '.weika-incomplete'
CORE = ('content/site-data.ts', 'public/robots.txt', 'public/sitemap.xml')
FORMAT_FILE = Path('.weika/resource-format.json')
FORMAT_KIND = 'weika-customer-resources'
FORMAT_VERSION = 1


def _format_status(root):
    file = root / FORMAT_FILE
    if (root / '.weika').is_symlink() or file.is_symlink():
        return {'state': 'invalid', 'writable': False, 'reason': '资源系统目录或版本描述文件不能是链接'}
    if not file.exists():
        if (root / '.weika').exists():
            return {'state': 'invalid', 'writable': False, 'reason': '资源系统目录存在，但版本描述文件缺失'}
        return {'state': 'legacy', 'version': 1, 'writable': True}
    try:
        value = json.loads(file.read_text(encoding='utf-8'))
    except (OSError, UnicodeError, ValueError) as error:
        return {'state': 'invalid', 'writable': False, 'reason': f'版本描述文件无法读取：{error}'}
    if (not isinstance(value, dict) or set(value) != {'kind', 'formatVersion'}
            or value.get('kind') != FORMAT_KIND or type(value.get('formatVersion')) is not int
            or value['formatVersion'] < 1):
        return {'state': 'invalid', 'writable': False, 'reason': '版本描述文件字段无效'}
    version = value['formatVersion']
    if version != FORMAT_VERSION:
        return {'state': 'future' if version > FORMAT_VERSION else 'migration-required', 'version': version,
                'writable': False, 'reason': f'资源格式版本 {version} 与本软件支持的版本 {FORMAT_VERSION} 不兼容'}
    return {'state': 'supported', 'version': version, 'writable': True}


def format_status(root):
    root = inspect(root)
    return _format_status(root)


def inspect(root, writable=False, allow_incomplete=False):
    root = Path(root).resolve(strict=True)
    if not root.is_dir() or root == PROJECT or PROJECT in root.parents:
        raise ValueError('必须选择程序目录之外的文件夹')
    if (root / MARKER).exists() and not allow_incomplete:
        raise ValueError(f'上次初始化或迁移未完成：{root / MARKER}；请检查后选择新的空目录')
    for name in CORE:
        file = root / name
        if not file.is_file():
            raise ValueError(f'缺少必要文件：{file}')
        with file.open('rb') as source:
            source.read(1)
    if not (root / 'public/assets').is_dir():
        raise ValueError(f'缺少资源目录：{root / "public/assets"}')
    source = (root / 'content/site-data.ts').read_text(encoding='utf-8')
    decoder = json.JSONDecoder()
    for name in ('site', 'company', 'home', 'products', 'cases', 'stores', 'seo'):
        match = re.search(rf'export const {name}\s*:[^=]*=\s*', source)
        if not match:
            raise ValueError(f'内容格式缺少 {name}：{root}')
        try:
            value, _ = decoder.raw_decode(source[match.end():])
        except ValueError as error:
            raise ValueError(f'内容格式无效：{name}（{error}）') from error
        if not isinstance(value, list if name in ('products', 'cases', 'stores') else dict):
            raise ValueError(f'内容类型错误：{name}')
    if writable:
        status = _format_status(root)
        if not status['writable']:
            raise ValueError(f"{status['reason']}。为保护数据，已禁止修改；请使用兼容的软件版本或检查资源目录")
    if writable:
        with tempfile.NamedTemporaryFile(prefix='.weika-write-check-', dir=root):
            pass
    return root


def empty_target(root):
    root = Path(root).resolve(strict=True)
    if not root.is_dir() or root == PROJECT or PROJECT in root.parents:
        raise ValueError('必须选择程序目录之外的空文件夹')
    if any(root.iterdir()):
        raise ValueError(f'目标目录并非空文件夹，不会覆盖任何文件：{root}')
    with tempfile.NamedTemporaryFile(prefix='.weika-write-check-', dir=root):
        pass
    return root


def files(root):
    result = []
    for directory, folders, names in os.walk(root):
        for name in folders + names:
            item = Path(directory) / name
            if item.is_symlink() or (hasattr(item, 'is_junction') and item.is_junction()):
                raise ValueError(f'客户数据中存在链接目录或文件，不能安全复制：{item}')
        result.extend(Path(directory) / name for name in names)
    return result


def digest(file):
    hashed = hashlib.sha256()
    with file.open('rb') as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b''):
            hashed.update(chunk)
    return hashed.digest()


def commit_stage(target, stage):
    expected = {str(file.relative_to(stage)): digest(file) for file in files(stage)}
    if not expected:
        raise ValueError('待写入数据为空')
    for item in stage.iterdir():
        if (target / item.name).exists():
            raise ValueError(f'目标已存在同名文件：{target / item.name}')
        item.rename(target / item.name)
    stage.rmdir()
    actual = {str(file.relative_to(target)): digest(file) for file in files(target) if file.name != MARKER}
    if actual != expected:
        raise ValueError('写入后文件校验失败；原目录与配置保持不变')
    # Validate before removing the marker, so failed work can never look valid.
    inspect(target, writable=True, allow_incomplete=True)
    (target / MARKER).unlink()
    return inspect(target, writable=True)


def initialize(root):
    target = empty_target(root)
    template = TEMPLATE.read_text(encoding='utf-8')
    if re.search(r'PHASE1_|QA_|胶水测试|测试2|开发阶段内容占位', template):
        raise ValueError('默认数据模板包含测试内容，已停止初始化')
    assets = set(re.findall(r'/assets/[A-Za-z0-9_./-]+', template)) | {'/assets/paint.jpg'}
    sources = {f'public{url}': PROJECT / 'public' / url.lstrip('/') for url in assets}
    sources.update({f'public/{name}': PROJECT / 'public' / name for name in ('404.html', 'favicon.png', 'robots.txt', 'sitemap.xml')})
    for name, source in sources.items():
        if not source.is_file() or source.is_symlink():
            raise ValueError(f'默认模板资源缺失：{name}')
    total = sum(file.stat().st_size for file in sources.values()) + len(template.encode('utf-8'))
    if shutil.disk_usage(target).free < total + 16 * 1024 * 1024:
        raise ValueError('目标磁盘剩余空间不足')
    with (target / MARKER).open('x', encoding='utf-8') as marker:
        marker.write('初始化尚未完成；请勿作为客户数据目录使用。\n')
    stage = target / '.weika-stage'
    stage.mkdir()
    (stage / 'content').mkdir()
    (stage / 'content/site-data.ts').write_text(template, encoding='utf-8')
    (stage / 'content/case-summaries.ts').write_text('export type CaseSummary = { id: string; title: string; vehicle: string; productId: string; brandId: string; model: string; date: string; constructionDate: string; coverImage: string; previewImages: string[]; photoCount: number; visible: boolean; featured: boolean };\nexport const caseSummaries: CaseSummary[] = [];\n', encoding='utf-8')
    (stage / 'content/home-case-summaries.ts').write_text('export const homeCaseSummaries: { id: string; title: string; vehicle: string; coverImage: string }[] = [];\n', encoding='utf-8')
    (stage / 'content/case-image-metadata.ts').write_text('export const caseImageMetadata: Record<string, { width: number; height: number; fullWidth: number; gallery?: string; galleryWidth?: number; galleryWide?: string; preview?: string }> = {};\n', encoding='utf-8')
    (stage / '.weika').mkdir()
    (stage / FORMAT_FILE).write_text(json.dumps({'kind': FORMAT_KIND, 'formatVersion': FORMAT_VERSION}) + '\n', encoding='utf-8')
    for folder in ('public/assets/content', 'public/assets/products', 'public/assets/videos', 'content/backups'):
        (stage / folder).mkdir(parents=True, exist_ok=True)
    for name, source in sources.items():
        destination = stage / name
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, destination)
        if digest(source) != digest(destination):
            raise ValueError(f'默认模板资源复制失败：{name}')
    return commit_stage(target, stage)


def migrate(source, root):
    origin = inspect(source, writable=True)
    target = empty_target(root)
    if origin == target or origin in target.parents or target in origin.parents:
        raise ValueError('迁移目标不能与源目录相同或互相包含')
    originals = files(origin)
    total = sum(file.stat().st_size for file in originals)
    if shutil.disk_usage(target).free < total + max(16 * 1024 * 1024, total // 20):
        raise ValueError('目标磁盘剩余空间不足')
    with (target / MARKER).open('x', encoding='utf-8') as marker:
        marker.write('迁移尚未完成；请勿作为客户数据目录使用。\n')
    stage = target / '.weika-stage'
    stage.mkdir()
    for file in originals:
        destination = stage / file.relative_to(origin)
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(file, destination)
        if digest(file) != digest(destination):
            raise ValueError(f'复制校验失败：{file}')
    if {str(file.relative_to(origin)): digest(file) for file in originals} != {str(file.relative_to(stage)): digest(file) for file in files(stage)}:
        raise ValueError('复制期间源目录发生变化；原配置保持不变')
    for directory, folders, _ in os.walk(origin):
        for folder in folders:
            (stage / (Path(directory) / folder).relative_to(origin)).mkdir(parents=True, exist_ok=True)
    return commit_stage(target, stage)
