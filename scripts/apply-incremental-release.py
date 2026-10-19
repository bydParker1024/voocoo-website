#!/usr/bin/env python3
"""Run outside the public site: python3 apply-incremental-release.py SITE ZIP STATE_DIR"""
import hashlib
import json
import os
import re
import shutil
import sys
import tempfile
import uuid
import zipfile
from pathlib import Path

MARGIN = 16 * 1024 * 1024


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


def backup_strategy(site, state, paths):
    links = set()
    copy_bytes = 0
    for rel in paths:
        source = target(site, rel)
        probe = state / ('.weika-link-probe-' + uuid.uuid4().hex)
        try:
            os.link(source, probe)
            links.add(rel)
        except OSError:
            copy_bytes += source.stat().st_size
        finally:
            probe.unlink(missing_ok=True)
    return links, copy_bytes


def sync_directory(directory):
    try:
        descriptor = os.open(directory, os.O_RDONLY)
        try:
            os.fsync(descriptor)
        finally:
            os.close(descriptor)
    except OSError:
        pass  # Windows does not support opening directories this way.


def sync_backup(backup):
    for file in backup.rglob('*'):
        if file.is_file():
            with file.open('rb') as stream:
                try:
                    os.fsync(stream.fileno())
                except OSError:
                    pass  # Read-only fsync is unavailable on some Windows runtimes.
    for directory in sorted((p for p in backup.rglob('*') if p.is_dir()), key=lambda p: len(p.parts), reverse=True):
        sync_directory(directory)
    sync_directory(backup)


def check_space(site, state, backup_bytes, copy_bytes, payload_bytes, count):
    reserve = MARGIN + count * 4096
    same_disk = site.stat().st_dev == state.stat().st_dev
    site_need = payload_bytes + reserve + (copy_bytes if same_disk else 0)
    state_need = copy_bytes + reserve
    site_free = shutil.disk_usage(site).free
    state_free = shutil.disk_usage(state).free
    print('Temporary disk need: old-file backup logical', backup_bytes, 'bytes; physical copy', copy_bytes,
          'bytes; incoming files', payload_bytes,
          'bytes; reserve', reserve, 'bytes; site free', site_free, 'bytes; state free', state_free, 'bytes')
    if site_free < site_need or (not same_disk and state_free < state_need):
        raise ValueError('Insufficient free disk space for this update and rollback data')


def transaction(site, state):
    active = state / 'active-transaction.json'
    data = json.loads(active.read_text('utf-8'))
    backup = Path(data['backup']).resolve()
    if data.get('site') != str(site) or backup.parent != state or not backup.name.startswith('backup-'):
        raise ValueError('Active transaction does not match this site or state directory')
    return active, backup, data


def check_manifest(site, manifest):
    for rel, record in manifest['files'].items():
        file = target(site, rel)
        if not file.is_file() or file_record(file) != record:
            raise ValueError('Site file differs from manifest: ' + rel)


def recover(site, state):
    site, state = Path(site).resolve(), Path(state).resolve()
    active, backup, plan = transaction(site, state)
    old_bytes = (backup / 'state' / (plan['from'] + '.json')).read_bytes()
    old = json.loads(old_bytes)
    original_state = (backup / 'state' / 'deployed.json').read_bytes()
    if digest(old_bytes) != plan['baseManifestSha256'] or json.loads(original_state)['version'] != plan['from']:
        raise ValueError('Rollback state backup is invalid')
    for rel in plan['changed'] + plan['deleted']:
        prior = target(backup / 'files', rel)
        if not prior.is_file() or file_record(prior) != old['files'][rel]:
            raise ValueError('Rollback file backup is missing or damaged: ' + rel)
    target_manifest = state / (plan['to'] + '.json')
    current_bytes = (state / 'deployed.json').read_bytes()
    current = json.loads(current_bytes)
    new_bytes = (json.dumps(plan['targetManifest'], ensure_ascii=False, indent=2) + '\n').encode()
    if (current.get('version') == plan['from'] and current_bytes != original_state) or (current.get('version') == plan['to'] and current.get('manifestSha256') != digest(new_bytes)) or current.get('version') not in (plan['from'], plan['to']):
        raise ValueError('Deployment state changed outside this transaction')
    for rel in plan['added']:
        dest = target(site, rel)
        if dest.exists() and (not dest.is_file() or file_record(dest) != plan['targetManifest']['files'][rel]):
            raise ValueError('New path changed outside this transaction: ' + rel)
    for rel in plan['added'] + plan['changed']:
        target(site, rel).with_name(Path(rel).name + '.update-tmp').unlink(missing_ok=True)
    for rel in plan['changed'] + plan['deleted']:
        dest = target(site, rel)
        dest.parent.mkdir(parents=True, exist_ok=True)
        temporary = dest.with_name(dest.name + '.rollback-tmp')
        if temporary.exists():
            temporary.unlink()
        shutil.copy2(target(backup / 'files', rel), temporary)
        os.replace(temporary, dest)
    for rel in plan['added']:
        target(site, rel).unlink(missing_ok=True)
    restored = state / 'deployed.json.restore-tmp'
    restored.write_bytes(original_state)
    os.replace(restored, state / 'deployed.json')
    shutil.copy2(backup / 'state' / (plan['from'] + '.json'), state / (plan['from'] + '.json'))
    (state / 'deployed.json.tmp').unlink(missing_ok=True)
    if target_manifest.exists():
        target_manifest.unlink()
    check_manifest(site, old)
    (backup / 'recovered.json').write_text(json.dumps({'site': str(site), 'version': plan['from']}) + '\n', encoding='utf-8')
    active.unlink()
    print('Rollback verified:', plan['from'], '| backup retained:', backup)


def confirm(site, state):
    site, state = Path(site).resolve(), Path(state).resolve()
    active, backup, plan = transaction(site, state)
    manifest = plan['targetManifest']
    saved = (state / (plan['to'] + '.json')).read_bytes()
    current = json.loads((state / 'deployed.json').read_text('utf-8'))
    if json.loads(saved) != manifest or current.get('version') != plan['to'] or current.get('manifestSha256') != digest(saved):
        raise ValueError('Target deployment state is not verified')
    check_manifest(site, manifest)
    for rel in plan['deleted']:
        if target(site, rel).exists():
            raise ValueError('Deleted path is still present: ' + rel)
    (backup / 'confirmed.json').write_text(json.dumps({'site': str(site), 'version': plan['to']}) + '\n', encoding='utf-8')
    active.unlink()
    print('Deployment verified:', plan['to'], '| rollback data retained:', backup)


def cleanup(site, state, backup):
    site, state, backup = Path(site).resolve(), Path(state).resolve(), Path(backup).resolve()
    if backup.parent != state or not backup.name.startswith('backup-') or (state / 'active-transaction.json').exists():
        raise ValueError('Unsafe backup path or an update is still pending')
    receipt = next((p for p in (backup / 'confirmed.json', backup / 'recovered.json') if p.is_file()), None)
    if receipt is None or json.loads(receipt.read_text('utf-8')).get('site') != str(site):
        raise ValueError('Backup has no matching verification receipt')
    shutil.rmtree(backup)
    print('Verified rollback data removed:', backup)


def main(site, archive, state):
    site, archive, state = Path(site).resolve(), Path(archive).resolve(), Path(state).resolve()
    if not site.is_dir() or site == state or site in state.parents or state in site.parents:
        raise ValueError('SITE and STATE_DIR must be separate directories')
    if (state / 'active-transaction.json').exists():
        raise ValueError('An update is pending; run confirm or recover before another deployment')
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
    check_manifest(site, old)
    for rel in added:
        if target(site, rel).exists():
            raise ValueError('New path already exists: ' + rel)
    manifest_file = state / (update['to'] + '.json')
    temporary_state = state / 'deployed.json.tmp'
    if manifest_file.exists() or temporary_state.exists():
        raise ValueError('Target manifest or temporary state already exists; inspect it before retrying')
    backup_bytes = sum(old['files'][rel]['size'] for rel in changed + deleted) + len(old_data) + current_file.stat().st_size
    hardlinks, copy_bytes = backup_strategy(site, state, changed + deleted)
    copy_bytes += len(old_data) + current_file.stat().st_size
    payload_bytes = sum(new['files'][rel]['size'] for rel in incoming)
    check_space(site, state, backup_bytes, copy_bytes, payload_bytes, len(incoming) + len(deleted))
    backup = Path(tempfile.mkdtemp(prefix='backup-' + update['to'] + '-', dir=state))
    active = state / 'active-transaction.json'
    started = False
    try:
        (backup / 'state').mkdir()
        shutil.copy2(current_file, backup / 'state' / 'deployed.json')
        shutil.copy2(state / (current['version'] + '.json'), backup / 'state' / (current['version'] + '.json'))
        for rel in changed + deleted:
            src = target(site, rel)
            dest = target(backup / 'files', rel)
            dest.parent.mkdir(parents=True, exist_ok=True)
            if rel in hardlinks:
                try:
                    os.link(src, dest)
                except OSError:
                    if shutil.disk_usage(state).free < src.stat().st_size + MARGIN:
                        raise ValueError('Insufficient disk space after hard-link backup fallback: ' + rel)
                    shutil.copy2(src, dest)
            else:
                shutil.copy2(src, dest)
        plan = {'site': str(site), 'backup': str(backup), 'from': current['version'], 'to': update['to'],
                'baseManifestSha256': current['manifestSha256'], 'added': added, 'changed': changed,
                'deleted': deleted, 'targetManifest': new}
        journal = backup / 'transaction.json'
        with journal.open('x', encoding='utf-8') as file:
            json.dump(plan, file, ensure_ascii=False)
            file.flush()
            os.fsync(file.fileno())
        sync_backup(backup)
        os.link(journal, active)
        sync_directory(state)
        started = True
        for rel in incoming:
            dest = target(site, rel)
            dest.parent.mkdir(parents=True, exist_ok=True)
            temp = dest.with_name(dest.name + '.update-tmp')
            if temp.exists():
                raise ValueError('Temporary path already exists: ' + rel)
            with open(temp, 'wb') as f:
                f.write(payload[rel])
                f.flush()
                os.fsync(f.fileno())
            os.replace(temp, dest)
        for rel in deleted:
            target(site, rel).unlink()
        for rel in incoming:
            if digest(target(site, rel).read_bytes()) != new['files'][rel]['sha256']:
                raise ValueError('Post-write verification failed: ' + rel)
        new_bytes = (json.dumps(new, ensure_ascii=False, indent=2) + '\n').encode()
        with manifest_file.open('xb') as file:
            file.write(new_bytes)
        next_state = {'version': update['to'], 'manifestSha256': digest(new_bytes)}
        temporary_state.write_text(json.dumps(next_state, indent=2) + '\n', encoding='utf-8')
        os.replace(temporary_state, current_file)
    except Exception:
        if started:
            recover(site, state)
        else:
            shutil.rmtree(backup)
        raise
    print('Deployment applied:', update['to'], '| rollback data:', backup, '| run confirm after checking the site')


if __name__ == '__main__':
    try:
        args = sys.argv[1:]
        if len(args) == 3 and args[0] not in ('recover', 'confirm', 'cleanup'):
            main(*args)
        elif len(args) == 3 and args[0] == 'recover':
            recover(args[1], args[2])
        elif len(args) == 3 and args[0] == 'confirm':
            confirm(args[1], args[2])
        elif len(args) == 4 and args[0] == 'cleanup':
            cleanup(args[1], args[2], args[3])
        else:
            raise ValueError('Usage: SITE ZIP STATE_DIR | recover SITE STATE_DIR | confirm SITE STATE_DIR | cleanup SITE STATE_DIR BACKUP_DIR')
    except Exception as error:
        print('Deployment rejected or recovery required:', error, file=sys.stderr)
        sys.exit(1)
