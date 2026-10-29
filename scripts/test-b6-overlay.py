"""Isolated B6 build, ZIP, overlay and release-state integration test."""
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import zipfile
import threading
import http.server
import urllib.request
import importlib.util
import tkinter as tk
from unittest.mock import patch
import struct
import zlib
from pathlib import Path

from customer_data import initialize

PROJECT = Path(__file__).resolve().parent.parent


def run(args, env, ok=True):
    result = subprocess.run(args, cwd=PROJECT, env=env, capture_output=True, text=True, encoding='utf-8', errors='replace')
    if (result.returncode == 0) != ok:
        raise AssertionError(f'{args}: {result.stdout}\n{result.stderr}')
    return result


def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def records(root):
    return {p.relative_to(root).as_posix(): digest(p) for p in root.rglob('*') if p.is_file()}


def png(rgb):
    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', 1, 1, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(b'\x00' + bytes(rgb))) + chunk(b'IEND', b'')


def main():
    with tempfile.TemporaryDirectory(prefix='weika-b6-') as tmp:
        base = Path(tmp)
        resource = base / 'resource'
        resource.mkdir()
        initialize(resource)
        (resource / 'public/sitemap.xml').write_text('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://www.wkcheyi.com/</loc></url></urlset>', encoding='utf-8')
        env = {**os.environ, 'WEIKA_DATA_ROOT': str(resource), 'LOCALAPPDATA': str(base / 'local')}
        full, updates = base / 'full', base / 'updates'
        full.mkdir(); updates.mkdir()
        run(['npm.cmd' if os.name == 'nt' else 'npm', 'run', 'build'], env)
        run(['node', 'scripts/package-deployment-release.mjs', str(full / 'v1'), str(full)], env)
        assert (full / 'v1/index.html').is_file() and any((full / 'v1').rglob('*.js'))
        (full / 'v1/assets/content').mkdir(parents=True, exist_ok=True)
        (full / 'v1/assets/content/keep-a.png').write_bytes(png((255, 0, 0)))
        (full / 'v1/assets/content/keep-b.png').write_bytes(png((0, 255, 0)))
        with zipfile.ZipFile(base / 'v1-full.zip', 'w', zipfile.ZIP_DEFLATED) as archive:
            for file in (full / 'v1').rglob('*'):
                if file.is_file(): archive.write(file, file.relative_to(full / 'v1').as_posix())
        run(['node', 'scripts/incremental-release.mjs', 'baseline', 'v1', '--confirmed', str(full / 'v1')], env)
        state = resource / '.weika/release-state'
        assert json.loads((state / 'deployed.json').read_text())['version'] == 'v1'
        assert not (state / 'pending.json').exists()
        sizes = {'full': (base / 'v1-full.zip').stat().st_size}
        source = base / 'source'
        shutil.copytree(full / 'v1', source)
        original = (source / 'index.html').read_text(encoding='utf-8')
        (source / 'index.html').write_text(original.replace('<main', '<main data-b6="new-copy"', 1), encoding='utf-8')
        unchanged_media = 'assets/content/keep-a.png'
        for version in ('v2', 'v3', 'v4', 'v5', 'v6'):
            if version == 'v3':
                (source / 'cases/new-case').mkdir(parents=True)
                (source / 'cases/new-case/index.html').write_text('<html><body>new case<img src="/assets/content/new.png"></body></html>', encoding='utf-8')
                (source / 'assets/content').mkdir(parents=True, exist_ok=True)
                (source / 'assets/content/new.png').write_bytes(png((0, 0, 255)))
                (source / 'assets/content/replace.png').write_bytes(png((255, 255, 0)))
            if version == 'v4':
                (source / 'assets/content/replace.png').write_bytes(png((0, 255, 255)))
            if version == 'v5':
                (source / 'cases/new-case/index.html').unlink()
                (source / 'assets/content/new.png').unlink()
            before = json.loads((state / 'deployed.json').read_text())
            run(['node', 'scripts/incremental-release.mjs', 'package', version, str(source), str(updates), '--confirmed', before['version'], before['manifestSha256']], env)
            folder = updates / f'{version}-update'
            assert not (state / 'pending.json').exists()
            stage = Path(str(folder) + '.staging')
            with zipfile.ZipFile(folder / f'{version}-update.zip', 'w', zipfile.ZIP_DEFLATED) as archive:
                for file in stage.rglob('*'):
                    if file.is_file(): archive.write(file, file.relative_to(stage).as_posix())
            update = json.loads((folder / 'update.json').read_text())
            with zipfile.ZipFile(folder / f'{version}-update.zip') as archive:
                names = set(archive.namelist())
                assert 'index.html' in names and any(p.endswith('.js') for p in names) and not any(p.startswith('payload/') for p in names)
                assert 'update.json' not in names and 'manifest.json' not in names
                if unchanged_media: assert unchanged_media not in names
                if version == 'v3': assert {'assets/content/new.png', 'assets/content/replace.png', 'cases/new-case/index.html'} <= names
                if version == 'v4': assert 'assets/content/replace.png' in names and 'cases/new-case/index.html' in names
                if version == 'v5': assert 'cases/new-case/index.html' not in names
            if version == 'v2':
                assert 'data-b6="new-copy"' in (source / 'index.html').read_text(encoding='utf-8')
                sizes['copy'] = (folder / f'{version}-update.zip').stat().st_size
            if version == 'v3': sizes['new_case'] = (folder / f'{version}-update.zip').stat().st_size
            if version == 'v4':
                sizes['replace'] = (folder / f'{version}-update.zip').stat().st_size
            if version == 'v5':
                sizes['delete'] = (folder / f'{version}-update.zip').stat().st_size
                assert {'cases/new-case/index.html', 'assets/content/new.png'} <= set(update['deleted'])
                assert all('..' not in p.split('/') and not p.startswith('/') for p in update['deleted'])
            run([sys.executable, 'scripts/verify-overlay-release.py', str(folder / f'{version}-update.zip'), str(state), str(full), '--source', str(source)], env)
            if version == 'v2':
                deployed = base / 'deployed-site'
                with zipfile.ZipFile(base / 'v1-full.zip') as archive: archive.extractall(deployed)
            with zipfile.ZipFile(folder / f'{version}-update.zip') as archive: archive.extractall(deployed)
            for rel in update['deleted']: (deployed / rel).unlink()
            assert records(deployed) == records(source), version
            if version == 'v2':
                handler = lambda *args, **kwargs: http.server.SimpleHTTPRequestHandler(*args, directory=str(deployed), **kwargs)
                server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
                thread = threading.Thread(target=server.serve_forever, daemon=True); thread.start()
                try:
                    with urllib.request.urlopen(f'http://127.0.0.1:{server.server_port}/index.html') as response:
                        assert b'data-b6="new-copy"' in response.read()
                    with urllib.request.urlopen(f'http://127.0.0.1:{server.server_port}/{unchanged_media}') as response:
                        assert response.status == 200
                finally: server.shutdown(); server.server_close(); thread.join()
            shutil.copytree(deployed, full / version)
            run(['node', 'scripts/incremental-release.mjs', 'finalize', version, str(updates)], env)
            assert json.loads((state / 'deployed.json').read_text()) == before and (state / 'pending.json').is_file()
            if version == 'v6':
                spec = importlib.util.spec_from_file_location('b6_gui', PROJECT / 'scripts/release-manager-gui.py')
                gui = importlib.util.module_from_spec(spec); spec.loader.exec_module(gui)
                old_root = os.environ.get('WEIKA_DATA_ROOT')
                os.environ['WEIKA_DATA_ROOT'] = str(resource)
                try:
                    root = tk.Tk(); root.withdraw()
                    manager = gui.Manager(root)
                    manager.settings.update({'full': str(full), 'delta': str(updates), 'import': str(full), 'knownRoots': []})
                    manager.refresh()
                    manager._run_job = lambda label, job, operation=None: job()
                    with patch.object(gui.messagebox, 'askokcancel', side_effect=[False, True]):
                        manager.confirm()
                        assert json.loads((state / 'deployed.json').read_text()) == before and (state / 'pending.json').is_file()
                        manager.confirm()
                    root.destroy()
                finally:
                    if old_root is None: os.environ.pop('WEIKA_DATA_ROOT', None)
                    else: os.environ['WEIKA_DATA_ROOT'] = old_root
            else:
                run(['node', 'scripts/incremental-release.mjs', 'confirm', version, '--confirmed', str(updates), *(['--deletions-cleared'] if update['deleted'] else [])], env)
            assert json.loads((state / 'deployed.json').read_text())['version'] == version
            assert not (state / 'pending.json').exists()
            run(['node', 'scripts/incremental-release.mjs', 'confirm', version, '--confirmed', str(updates)], env, ok=False)
            run(['node', 'scripts/incremental-release.mjs', 'package', version, str(source), str(updates), '--confirmed', version, '0'*64], env, ok=False)
        last = json.loads((state / 'deployed.json').read_text())
        run(['node', 'scripts/incremental-release.mjs', 'package', 'v7', str(source), str(updates), '--confirmed', 'v6', '0'*64], env, ok=False)
        assert json.loads((state / 'deployed.json').read_text()) == last
        broken = (state / 'v6.json').read_bytes()
        (state / 'v6.json').write_bytes(b'broken')
        run(['node', 'scripts/incremental-release.mjs', 'package', 'v7', str(source), str(updates), '--confirmed', 'v6', last['manifestSha256']], env, ok=False)
        (state / 'v6.json').write_bytes(broken)
        run(['node', 'scripts/incremental-release.mjs', 'package', 'v6', str(source), str(updates), '--confirmed', 'v6', last['manifestSha256']], env, ok=False)
        assert not (updates / 'v7-update').exists() and json.loads((state / 'deployed.json').read_text()) == last
        run(['node', 'scripts/incremental-release.mjs', 'package', 'v7', str(source), str(updates), '--confirmed', 'v6', last['manifestSha256']], env)
        v7 = updates / 'v7-update'
        (v7 / 'v7-update.zip').write_bytes(b'broken ZIP')
        run(['node', 'scripts/incremental-release.mjs', 'finalize', 'v7', str(updates)], env, ok=False)
        assert not (state / 'pending.json').exists() and json.loads((state / 'deployed.json').read_text()) == last
        (v7 / 'v7-update.zip').unlink()
        with zipfile.ZipFile(v7 / 'v7-update.zip', 'w', zipfile.ZIP_DEFLATED) as archive:
            for file in Path(str(v7) + '.staging').rglob('*'):
                if file.is_file(): archive.write(file, file.relative_to(Path(str(v7) + '.staging')).as_posix())
        run(['node', 'scripts/incremental-release.mjs', 'finalize', 'v7', str(updates)], env)
        (state / 'deployed.json.tmp').mkdir()
        run(['node', 'scripts/incremental-release.mjs', 'confirm', 'v7', '--confirmed', str(updates)], env, ok=False)
        assert json.loads((state / 'deployed.json').read_text()) == last and (state / 'pending.json').is_file()
        (state / 'deployed.json.tmp').rmdir()
        run(['node', 'scripts/incremental-release.mjs', 'confirm', 'v7', '--confirmed', str(updates)], env)
        assert json.loads((state / 'deployed.json').read_text())['version'] == 'v7' and not (state / 'pending.json').exists()
        run(['node', 'scripts/incremental-release.mjs', 'status'], {**env, 'WEIKA_DATA_ROOT': str(base / 'missing')}, ok=False)
        print('PASS B6 isolated build, full ZIP, 5 overlay ZIPs, v1-v6 state, deletion, identical deployment')
        print('ZIP sizes bytes:', json.dumps(sizes))


if __name__ == '__main__': main()
