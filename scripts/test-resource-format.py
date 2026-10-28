"""Run B1 checks only against a disposable sibling fixture."""
import hashlib
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

from customer_data import FORMAT_FILE, FORMAT_KIND, empty_target, format_status, initialize, inspect, migrate

PROJECT = Path(__file__).resolve().parent.parent


def digest(root):
    return {str(p.relative_to(root)): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in root.rglob('*') if p.is_file() and p.relative_to(root) != FORMAT_FILE}


def run():
    with tempfile.TemporaryDirectory(prefix='b1-test-', dir=PROJECT.parent) as temporary:
        base = Path(temporary)
        legacy = base / 'b1-test-legacy'
        legacy.mkdir()
        initialize(legacy)
        marker = legacy / FORMAT_FILE
        assert format_status(legacy)['state'] == 'supported'
        migrated = base / 'b1-test-migrated'
        migrated.mkdir()
        migrate(legacy, migrated)
        assert format_status(migrated)['state'] == 'supported'
        assert digest(migrated) == digest(legacy)
        marker.unlink()
        assert format_status(legacy)['state'] == 'invalid'
        (legacy / '.weika').rmdir()
        assert format_status(legacy)['state'] == 'legacy'
        inspect(legacy, writable=True)
        env = {**os.environ, 'WEIKA_DATA_ROOT': str(legacy)}
        subprocess.run(['node', 'scripts/test-resource-format.mjs'], cwd=PROJECT, env=env, check=True)
        assert format_status(legacy)['state'] == 'invalid'
        marker.write_text(json.dumps({'kind': FORMAT_KIND, 'formatVersion': 2}), encoding='utf-8')
        before = digest(legacy)
        for script in ('prepare-case-gallery.mjs', 'prepare-home-case-summaries.mjs', 'generate-hero-variants.mjs'):
            denied = subprocess.run(['node', 'scripts/' + script], cwd=PROJECT, env=env, capture_output=True, text=True, encoding='utf-8', errors='replace')
            assert denied.returncode != 0 and '资源格式版本' in denied.stderr, script
            assert digest(legacy) == before, script
        destination = base / 'b1-test-node-copy'
        denied = subprocess.run(['node', 'scripts/copy-customer-data.mjs', str(legacy), str(destination)], cwd=PROJECT, capture_output=True, text=True, encoding='utf-8', errors='replace')
        assert denied.returncode != 0 and not destination.exists() and digest(legacy) == before
        try:
            inspect(legacy, writable=True)
            raise AssertionError('Python accepted future version')
        except ValueError as error:
            assert '资源格式版本' in str(error)
        target = base / 'b1-test-copy'
        target.mkdir()
        try:
            migrate(legacy, target)
            raise AssertionError('Migration accepted future version')
        except ValueError as error:
            assert '资源格式版本' in str(error)
        assert not any(target.iterdir()) and digest(legacy) == before
        for invalid in ('{broken', '{}', json.dumps({'kind': FORMAT_KIND, 'formatVersion': '2'})):
            marker.write_text(invalid, encoding='utf-8')
            assert format_status(legacy)['state'] == 'invalid'
            try:
                inspect(legacy, writable=True)
                raise AssertionError('Python accepted invalid marker')
            except ValueError:
                pass
            assert digest(legacy) == before
        switched = base / 'b1-test-switched'
        (switched / 'content').mkdir(parents=True)
        (switched / 'public/assets').mkdir(parents=True)
        (switched / '.weika').mkdir()
        for relative in ('content/site-data.ts', 'public/robots.txt', 'public/sitemap.xml'):
            (switched / relative).write_bytes((legacy / relative).read_bytes())
        (switched / FORMAT_FILE).write_text(json.dumps({'kind': FORMAT_KIND, 'formatVersion': 2}), encoding='utf-8')
        state = subprocess.check_output(['node', '--input-type=module', '-e', "import {inspectResourceFormat} from './scripts/resource-format.mjs'; console.log(JSON.stringify(inspectResourceFormat(process.argv[1])))", str(switched)], cwd=PROJECT, text=True, encoding='utf-8')
        assert json.loads(state)['state'] == 'future'
        new_env = {**env, 'WEIKA_DATA_ROOT': str(switched)}
        denied = subprocess.run(['node', '--input-type=module', '-e', "import './scripts/data-paths.mjs'"], cwd=PROJECT, env=new_env, capture_output=True, text=True, encoding='utf-8', errors='replace')
        assert denied.returncode != 0 and '资源格式版本' in denied.stderr
        marker.unlink()
        (legacy / 'public/robots.txt').unlink()
        try:
            inspect(legacy, writable=True)
            raise AssertionError('Incomplete legacy directory accepted')
        except ValueError as error:
            assert '缺少必要文件' in str(error)
        empty = base / 'b1-test-empty'
        empty.mkdir()
        empty_target(empty)
        print('PASS: Python legacy/current/future, supported copy, incompatible copy/prebuild refusal, directory switch, incomplete/empty checks')


if __name__ == '__main__':
    run()
