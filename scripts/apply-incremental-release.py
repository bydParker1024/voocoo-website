#!/usr/bin/env python3
"""Run outside the public site: python3 apply-incremental-release.py SITE ZIP STATE_DIR"""
import hashlib
import json
import os
import re
import shutil
import sys
import tempfile
import zipfile
from pathlib import Path


def digest(data):
    return hashlib.sha256(data).hexdigest()


def file_record(file):
    checksum = hashlib.sha256()
    with file.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            checksum.update(chunk)
    return {'size': file.stat().st_size, 'sha256': checksum.hexdigest()}


def valid_version(version):
    return isinstance(version, str) and re.fullmatch(r'v?[0-9]+(?:\.[0-9]+)*(?:-[a-z0-9]+)?', version, re.I) is not None and len(version) <= 60


def valid(path):
    return isinstance(path, str) and path and '\\' not in path and ':' not in path and not path.startswith('/') and all(x not in ('', '.', '..') for x in path.split('/'))


def target(site, rel):
    if not valid(rel):
        raise ValueError('Unsafe path: ' + str(rel))
    dest = site.joinpath(*rel.split('/'))
    for parent in (dest, *dest.parents):
        if parent == site.parent:
            break
        if parent.is_symlink():
            raise ValueError('Symlink in managed path: ' + rel)
    return dest


def main(site, archive, state):
    site, archive, state = Path(site).resolve(), Path(archive).resolve(), Path(state).resolve()
    if not site.is_dir() or site == state or site in state.parents or state in site.parents:
        raise ValueError('SITE and STATE_DIR must be separate directories')
    current_file = state / 'deployed.json'
    current = json.loads(current_file.read_text('utf-8'))
    if not valid_version(current.get('version')) or not isinstance(current.get('manifestSha256'), str) or not re.fullmatch(r'[a-f0-9]{64}', current['manifestSha256']):
        raise ValueError('Invalid current deployment state')
    old_data = (state / (current['version'] + '.json')).read_bytes()
    if digest(old_data) != current['manifestSha256']:
        raise ValueError('Current manifest checksum mismatch')
    old = json.loads(old_data)
    if old.get('format') != 1 or old.get('version') != current['version']:
        raise ValueError('Current manifest version mismatch')
    with zipfile.ZipFile(archive) as z:
        names = z.namelist()
        if len(names) != len(set(names)) or 'update.json' not in names:
            raise ValueError('Duplicate or missing ZIP entries')
        update = json.loads(z.read('update.json'))
        if update['format'] != 1 or update['from'] != current['version'] or update['baseManifestSha256'] != current['manifestSha256']:
            raise ValueError('Server version does not match update source')
        if not valid_version(update.get('to')):
            raise ValueError('Invalid target version')
        new = update['targetManifest']
        if new['format'] != 1 or new['version'] != update['to']:
            raise ValueError('Invalid target manifest')
        added, changed, deleted = [update[k] for k in ('added', 'changed', 'deleted')]
        if any(not isinstance(x, list) or len(x) != len(set(x)) for x in (added, changed, deleted)):
            raise ValueError('Invalid path list')
        incoming = added + changed
        if len(incoming + deleted) != len(set(incoming + deleted)):
            raise ValueError('Overlapping path lists')
        for collection in (old['files'], new['files'], update['files']):
            for rel, record in collection.items():
                target(site, rel)
                if not isinstance(record['size'], int) or record['size'] < 0 or not isinstance(record['sha256'], str) or not re.fullmatch(r'[a-f0-9]{64}', record['sha256']):
                    raise ValueError('Invalid manifest record')
        if set(added) != set(new['files']) - set(old['files']) or set(deleted) != set(old['files']) - set(new['files']) or set(changed) != {p for p in old['files'].keys() & new['files'].keys() if old['files'][p]['sha256'] != new['files'][p]['sha256']}:
            raise ValueError('Update lists do not match manifests')
        if set(update['files']) != set(incoming) or any(update['files'][p] != new['files'][p] for p in incoming):
            raise ValueError('Payload metadata mismatch')
        expected = {'update.json'} | {'payload/' + p for p in incoming}
        if set(n for n in names if not n.endswith('/')) != expected:
            raise ValueError('Unexpected ZIP files')
        payload = {}
        for rel in incoming:
            data = z.read('payload/' + rel)
            record = new['files'][rel]
            if len(data) != record['size'] or digest(data) != record['sha256']:
                raise ValueError('Payload checksum mismatch: ' + rel)
            payload[rel] = data
    for rel in old['files']:
        file = target(site, rel)
        record = old['files'][rel]
        if not file.is_file() or file_record(file) != record:
            raise ValueError('Server file differs from baseline: ' + rel)
    for rel in added:
        if target(site, rel).exists():
            raise ValueError('New path already exists: ' + rel)
    manifest_file = state / (update['to'] + '.json')
    temporary_state = state / 'deployed.json.tmp'
    if manifest_file.exists() or temporary_state.exists():
        raise ValueError('Target manifest or temporary state already exists; inspect it before retrying')
    state.mkdir(parents=True, exist_ok=True)
    backup = Path(tempfile.mkdtemp(prefix='backup-' + update['to'] + '-', dir=state))
    changed_paths = []
    manifest_created = False
    try:
        for rel in changed + deleted:
            src = target(site, rel)
            dest = backup.joinpath(*rel.split('/'))
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, dest)
        for rel in incoming:
            dest = target(site, rel)
            dest.parent.mkdir(parents=True, exist_ok=True)
            temp = dest.with_name(dest.name + '.update-tmp')
            if temp.exists():
                raise ValueError('Temporary path already exists: ' + rel)
            changed_paths.append(rel)
            with open(temp, 'wb') as f:
                f.write(payload[rel])
                f.flush()
                os.fsync(f.fileno())
            os.replace(temp, dest)
        for rel in deleted:
            changed_paths.append(rel)
            target(site, rel).unlink()
        for rel in incoming:
            if digest(target(site, rel).read_bytes()) != new['files'][rel]['sha256']:
                raise ValueError('Post-write verification failed: ' + rel)
        new_bytes = (json.dumps(new, ensure_ascii=False, indent=2) + '\n').encode()
        with manifest_file.open('xb') as file:
            manifest_created = True
            file.write(new_bytes)
        next_state = {'version': update['to'], 'manifestSha256': digest(new_bytes)}
        temporary_state.write_text(json.dumps(next_state, indent=2) + '\n', encoding='utf-8')
        os.replace(temporary_state, current_file)
    except Exception:
        if manifest_created:
            manifest_file.unlink(missing_ok=True)
        temporary_state.unlink(missing_ok=True)
        for rel in changed_paths:
            dest = target(site, rel)
            dest.with_name(dest.name + '.update-tmp').unlink(missing_ok=True)
            prior = backup.joinpath(*rel.split('/'))
            if prior.is_file():
                dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(prior, dest)
            else:
                dest.unlink(missing_ok=True)
        raise
    print('Deployment successful:', update['to'], '| backup:', backup)


if __name__ == '__main__':
    try:
        if len(sys.argv) != 4:
            raise ValueError('Usage: python3 apply-incremental-release.py SITE ZIP STATE_DIR')
        main(*sys.argv[1:])
    except Exception as error:
        print('Deployment rejected / rolled back:', error, file=sys.stderr)
        sys.exit(1)
