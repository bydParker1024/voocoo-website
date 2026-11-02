"""Create a verified, root-level ZIP of an external editable resource directory."""
import argparse
import hashlib
import json
import re
import shutil
import sys
import tempfile
import zipfile
from pathlib import Path

from customer_data import format_status, inspect


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def inventory(root):
    files = {}
    project_source = (root / 'package.json').is_file() and (root / 'app').is_dir() and (root / 'scripts').is_dir()
    trees = [root / name for name in ('content', 'public', '.weika') if (root / name).exists()] if project_source else [root]
    if any(tree.is_symlink() for tree in trees):
        raise ValueError('不允许资源根目录链接')
    for path in (path for tree in trees for path in tree.rglob('*')):
        if path.is_symlink():
            raise ValueError(f'不允许资源链接：{path}')
        if not path.is_file():
            continue
        rel = path.relative_to(root).as_posix()
        if any(part in {'node_modules', '__pycache__', '.git', '.vite', '.vinext', 'dist'} for part in path.relative_to(root).parts) or path.suffix.lower() in {'.log', '.tmp'}:
            continue
        files[rel] = digest(path)
    return files


def exports(text):
    decoder = json.JSONDecoder()
    result = {}
    for name in ('products', 'cases'):
        match = re.search(rf'export const {name}\s*:[^=]*=\s*', text)
        result[name], _ = decoder.raw_decode(text[match.end():])
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('version')
    parser.add_argument('--confirmed-source', action='store_true')
    parser.add_argument('--inspect-only', action='store_true')
    args = parser.parse_args()
    if not args.confirmed_source and not args.inspect_only:
        raise ValueError('请明确确认所选资源目录')
    if not re.fullmatch(r'[A-Za-z0-9._-]{1,40}', args.version):
        raise ValueError('版本只允许字母、数字、点、下划线和横线')
    source = inspect(args.source)
    project_source = (source / 'package.json').is_file() and (source / 'app').is_dir() and (source / 'scripts').is_dir()
    status = format_status(source)
    if not status['writable']:
        raise ValueError(status['reason'])
    content = (source / 'content/site-data.ts').read_text(encoding='utf-8')
    data = exports(content)
    before = inventory(source)
    for ref in set(re.findall(r'/assets/([A-Za-z0-9_./-]+)', content)):
        if f'public/assets/{ref}' not in before:
            raise ValueError(f'引用素材缺失：/assets/{ref}')
    media = [name for name in before if name.startswith('public/assets/')]
    state = source / '.weika/release-state/deployed.json'
    deployed = json.loads(state.read_text(encoding='utf-8'))['version'] if state.exists() else '无'
    size = sum((source / name).stat().st_size for name in media)
    visible = sum(bool(case.get('visible') and case.get('images')) for case in data['cases'])
    print(f'资源：{source}\n格式：{status["state"]}\n产品：{len(data["products"])}；案例：{len(data["cases"])}；网站可展示案例：{visible}；素材：{len(media)}；素材字节：{size}\n人工确认部署基准：{deployed}')
    if project_source:
        print('来源为网站开发工程；仅提取 content/、public/ 和已有的 .weika/，不包含程序源码。')
    if visible == 0:
        print('提示：当前资源没有可展示的案例。请在确认打包前核对资源来源及案例显示设置。')
    if args.inspect_only:
        return
    output = args.output.resolve()
    if output.exists():
        raise FileExistsError(f'同名资源包已存在：{output}')
    output.parent.mkdir(parents=True, exist_ok=True)
    if output.parent == source or source in output.parents:
        raise ValueError('资源包输出不能放进源资源目录')
    with tempfile.TemporaryDirectory(prefix='weika-resource-') as temp:
        staged = Path(temp) / 'resource.zip'
        with zipfile.ZipFile(staged, 'w', zipfile.ZIP_DEFLATED, compresslevel=6, allowZip64=True) as archive:
            for name in sorted(before):
                archive.write(source / name, name)
        if inventory(source) != before:
            raise RuntimeError('打包期间源资源发生变化，请先关闭编辑器再重试')
        with zipfile.ZipFile(staged) as archive:
            if archive.testzip() or set(archive.namelist()) != set(before):
                raise RuntimeError('资源 ZIP 完整性校验失败')
            extracted = Path(temp) / 'extracted'
            archive.extractall(extracted)
        inspect(extracted)
        if inventory(extracted) != before:
            raise RuntimeError('ZIP 解压后文件哈希不一致')
        temporary_output = output.with_name(output.name + '.incomplete')
        if temporary_output.exists():
            raise FileExistsError(f'上次打包残留未处理：{temporary_output}')
        try:
            shutil.copy2(staged, temporary_output)
            temporary_output.replace(output)
        finally:
            temporary_output.unlink(missing_ok=True)
    print(f'成功：{output}\n文件：{len(before)}；字节：{output.stat().st_size}；SHA-256：{digest(output)}')


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        print(f'失败：{error}', file=sys.stderr)
        sys.exit(1)
