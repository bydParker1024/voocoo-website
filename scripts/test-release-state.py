"""B3 checks against disposable resource folders only."""
import hashlib
import importlib.util
import json
import os
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path

from customer_data import initialize, format_status
from release_state import check_state, initialize_legacy, migrate_old_record, state_dir

PROJECT = Path(__file__).resolve().parent.parent


def business_hashes(root):
    return {str(p.relative_to(root)): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in root.rglob('*') if p.is_file() and '.weika' not in p.parts and not p.name.startswith('.weika-')}


def command(root, *args):
    return subprocess.run(['node', 'scripts/incremental-release.mjs', *map(str, args)], cwd=PROJECT,
                          env={**os.environ, 'WEIKA_DATA_ROOT': str(root)}, capture_output=True,
                          text=True, encoding='utf-8', errors='replace')


def run():
    with tempfile.TemporaryDirectory(prefix='b3-test-', dir=PROJECT.parent) as temp:
        base = Path(temp)
        a = base / 'a'
        a.mkdir()
        initialize(a)
        shutil.rmtree(a / '.weika')
        before = business_hashes(a)
        assert format_status(a)['state'] == 'legacy'
        for proof in (None, '未备份'):
            try:
                initialize_legacy(a, proof)
                raise AssertionError('unconfirmed initialization accepted')
            except ValueError:
                pass
        def fail(_):
            raise RuntimeError('injected staging failure')
        try:
            initialize_legacy(a, True, fail)
            raise AssertionError('injected failure accepted')
        except RuntimeError:
            pass
        assert format_status(a)['state'] == 'legacy' and business_hashes(a) == before
        initialize_legacy(a, True)
        assert format_status(a)['state'] == 'supported' and business_hashes(a) == before
        assert check_state(a) is None
        full = base / 'v1'
        full.mkdir()
        (full / 'index.html').write_text('v1', encoding='utf-8')
        assert command(a, 'baseline', 'v1', '--confirmed', full).returncode == 0
        state_a = check_state(a)
        assert state_a['version'] == 'v1'
        assert command(a, 'reset', 'v2', '--confirmed', 'full', base / 'missing').returncode != 0
        assert check_state(a) == state_a
        b = base / 'b'
        shutil.copytree(a, b)
        clone_without_task = base / 'clone-without-task'
        shutil.copytree(a, clone_without_task)
        assert business_hashes(b) == before and check_state(b) == state_a
        spec = importlib.util.spec_from_file_location('release_manager_gui', PROJECT / 'scripts/release-manager-gui.py')
        gui = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(gui)
        gui.DATA_SETTINGS = base / 'settings.json'
        gui.save_customer_root(a)
        assert gui.deployed() == state_a and gui.state_dir() == state_dir(a)
        gui.save_customer_root(b)
        assert gui.deployed() == state_a and gui.state_dir() == state_dir(b)
        gui.save_customer_root(a)
        assert gui.deployed() == state_a
        shutil.rmtree(state_dir(b))
        gui.save_customer_root(b)
        assert gui.deployed() is None and check_state(a) == state_a
        try:
            gui.save_customer_root(base / 'missing')
            raise AssertionError('invalid switch accepted')
        except (FileNotFoundError, ValueError):
            pass
        assert gui.current_customer_root()[0] == b
        assert command(b, 'status').returncode != 0
        assert command(a, 'package', 'v2', full, base / 'out').returncode != 0
        assert check_state(a) == state_a
        assert command(a, 'package', 'v2', full, base / 'out', '--confirmed', 'v2', state_a['manifestSha256']).returncode != 0
        assert command(a, 'package', 'v2', full, base / 'out', '--confirmed', 'v1', state_a['manifestSha256']).returncode == 0
        update = json.loads((base / 'out/v2-update/update.json').read_text(encoding='utf-8'))
        assert update['from'] == 'v1' and update['baseManifestSha256'] == state_a['manifestSha256']
        assert check_state(a) == state_a and check_state(b) is None
        assert not (state_dir(a) / 'pending.json').exists(), 'package must not publish an unverified pending record'
        with zipfile.ZipFile(base / 'out/v2-update/v2-update.zip', 'w') as archive:
            for file in (base / 'out/v2-update.staging').rglob('*'):
                if file.is_file(): archive.write(file, file.relative_to(base / 'out/v2-update.staging').as_posix())
        assert command(a, 'finalize', 'v2', base / 'out').returncode == 0
        assert (state_dir(a) / 'pending.json').is_file() and not (state_dir(b) / 'pending.json').exists()
        assert command(clone_without_task, 'confirm', 'v2', '--confirmed', base / 'out').returncode != 0
        assert check_state(clone_without_task) == state_a
        old = base / 'old-state'
        shutil.copytree(state_dir(a), old)
        try:
            migrate_old_record(b, old, 'v1', 'claimed')
            raise AssertionError('unbound legacy record accepted')
        except ValueError as error:
            assert '归属证据' in str(error)
        assert check_state(b) is None
        damaged = base / 'damaged'
        shutil.copytree(a, damaged)
        (state_dir(damaged) / 'deployed.json').write_text('{bad', encoding='utf-8')
        try:
            check_state(damaged)
            raise AssertionError('damaged state accepted')
        except ValueError:
            pass
        assert business_hashes(damaged) == before
        print('PASS: legacy backup gate, atomic staging failure, business hashes, copied state, isolated roots, failed reset preservation, stale proof denial, cross-resource confirm denial, unbound migration denial, damaged state')


if __name__ == '__main__':
    run()
