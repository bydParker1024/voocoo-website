import importlib.util
import io
import json
import shutil
import tempfile
import zipfile
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('deploy', Path(__file__).with_name('apply-incremental-release.py'))
deploy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(deploy)
verify_spec = importlib.util.spec_from_file_location('verify', Path(__file__).with_name('verify-incremental-release.py'))
verifier = importlib.util.module_from_spec(verify_spec)
verify_spec.loader.exec_module(verifier)
prepare_spec = importlib.util.spec_from_file_location('prepare', Path(__file__).with_name('prepare-incremental-release.py'))
prepare = importlib.util.module_from_spec(prepare_spec)
prepare_spec.loader.exec_module(prepare)


def record(data):
    return {'size': len(data), 'sha256': deploy.digest(data)}


with tempfile.TemporaryDirectory() as temp:
    root = Path(temp)
    site, state = root / 'site', root / 'state'
    site.mkdir()
    state.mkdir()
    (site / 'old.html').write_bytes(b'old')
    (site / 'changed.html').write_bytes(b'before')
    (site / 'keep.jpg').write_bytes(b'large unchanged image')
    old = {'format': 1, 'version': 'v1.0', 'files': {'old.html': record(b'old'), 'changed.html': record(b'before'), 'keep.jpg': record(b'large unchanged image')}}
    old_bytes = (json.dumps(old, indent=2) + '\n').encode()
    (state / 'v1.0.json').write_bytes(old_bytes)
    (state / 'deployed.json').write_text(json.dumps({'version': 'v1.0', 'manifestSha256': deploy.digest(old_bytes)}))
    new = {'format': 1, 'version': 'v1.1', 'files': {'new.html': record(b'new'), 'changed.html': record(b'after'), 'keep.jpg': old['files']['keep.jpg']}}
    update = {'format': 1, 'from': 'v1.0', 'to': 'v1.1', 'baseManifestSha256': deploy.digest(old_bytes), 'added': ['new.html'], 'changed': ['changed.html'], 'deleted': ['old.html'], 'files': {'new.html': new['files']['new.html'], 'changed.html': new['files']['changed.html']}, 'targetManifest': new}
    archive = root / 'update.zip'
    with zipfile.ZipFile(archive, 'w') as z:
        z.writestr('update.json', json.dumps(update))
        z.writestr('payload/new.html', b'new')
        z.writestr('payload/changed.html', b'after')
    bad = root / 'bad.zip'
    with zipfile.ZipFile(bad, 'w') as z:
        z.writestr('update.json', json.dumps(update))
        z.writestr('payload/new.html', b'tampered')
        z.writestr('payload/changed.html', b'after')
    release_root = root / 'releases'
    shutil.copytree(site, release_root / 'v1.0')
    verifier.verify(archive, state, [release_root])
    try:
        verifier.verify(bad, state, [release_root])
        raise AssertionError('invalid ZIP passed simulated deployment')
    except ValueError as error:
        assert 'checksum' in str(error)
    try:
        deploy.main(site, bad, state)
        raise AssertionError('bad payload accepted')
    except ValueError as error:
        assert 'checksum' in str(error)
    assert (site / 'old.html').read_bytes() == b'old'
    (site / 'keep.jpg').write_bytes(b'manually changed')
    try:
        deploy.main(site, archive, state)
        raise AssertionError('unmodified baseline file drift accepted')
    except ValueError as error:
        assert 'manifest' in str(error)
    (site / 'keep.jpg').write_bytes(b'large unchanged image')
    (site / 'payload').mkdir()
    (site / 'payload/new.html').write_bytes(b'tampered')
    (site / 'payload/changed.html').write_bytes(b'after')
    (site / 'update.json').write_text(json.dumps(update))
    try:
        prepare.quarantine(site, archive, root / 'quarantined')
        raise AssertionError('tampered extracted payload moved')
    except ValueError:
        pass
    (site / 'payload/new.html').write_bytes(b'new')
    prepare.quarantine(site, archive, root / 'quarantined')
    assert not (site / 'payload').exists() and not (site / 'update.json').exists()
    prepare.audit(site, state / 'v1.0.json')
    prepare.initialize(site, state / 'v1.0.json', root / 'server-state')
    assert json.loads((root / 'server-state/deployed.json').read_text())['version'] == 'v1.0'
    prepare.initialize(site, state / 'v1.0.json', root / 'server-state')
    (state / 'v1.1.json').write_bytes(b'existing record')
    try:
        deploy.main(site, archive, state)
        raise AssertionError('existing target manifest overwritten')
    except ValueError as error:
        assert 'already exists' in str(error)
    assert (state / 'v1.1.json').read_bytes() == b'existing record'
    (state / 'v1.1.json').unlink()
    with patch.object(deploy.shutil, 'disk_usage', return_value=SimpleNamespace(free=0)):
        try:
            deploy.main(site, archive, state)
            raise AssertionError('insufficient disk space accepted')
        except ValueError as error:
            assert 'disk space' in str(error)
    assert not (state / 'active-transaction.json').exists()
    original_replace = deploy.os.replace
    failed = [False]
    def fail_once(src, dest):
        if Path(dest).name == 'new.html' and not failed[0]:
            failed[0] = True
            raise OSError('simulated interrupted write')
        return original_replace(src, dest)
    with patch.object(deploy.os, 'replace', side_effect=fail_once):
        try:
            deploy.main(site, archive, state)
            raise AssertionError('simulated write failure accepted')
        except OSError as error:
            assert 'simulated' in str(error)
    assert (site / 'old.html').read_bytes() == b'old' and not (site / 'new.html').exists()
    assert not (state / 'active-transaction.json').exists()
    def interrupt_after_change(src, dest):
        original_replace(src, dest)
        if Path(dest).name == 'changed.html':
            raise KeyboardInterrupt('simulated process interruption')
    with patch.object(deploy.os, 'replace', side_effect=interrupt_after_change):
        try:
            deploy.main(site, archive, state)
            raise AssertionError('interruption did not stop deployment')
        except KeyboardInterrupt:
            pass
    assert (state / 'active-transaction.json').exists()
    assert (site / 'new.html').read_bytes() == b'new'
    interrupted_backup = Path(json.loads((state / 'active-transaction.json').read_text())['backup'])
    deploy.recover(site, state)
    assert not (site / 'new.html').exists() and (site / 'changed.html').read_bytes() == b'before'
    deploy.cleanup(site, state, interrupted_backup)
    assert not interrupted_backup.exists()
    deploy.main(site, archive, state)
    assert not (site / 'old.html').exists()
    assert (site / 'new.html').read_bytes() == b'new'
    assert (site / 'changed.html').read_bytes() == b'after'
    assert (site / 'keep.jpg').read_bytes() == b'large unchanged image'
    assert json.loads((state / 'deployed.json').read_text())['version'] == 'v1.1'
    backup = Path(json.loads((state / 'active-transaction.json').read_text())['backup'])
    assert (backup / 'files/old.html').read_bytes() == b'old'
    assert (backup / 'files/changed.html').read_bytes() == b'before'
    assert not (backup / 'files/keep.jpg').exists(), 'unchanged image was backed up'
    try:
        deploy.cleanup(site, state, backup)
        raise AssertionError('pending backup was removed')
    except ValueError:
        pass
    (site / 'new.html.update-tmp').write_bytes(b'partial')
    (site / 'old.html.rollback-tmp').write_bytes(b'partial')
    deploy.recover(site, state)
    assert (site / 'old.html').read_bytes() == b'old' and not (site / 'new.html').exists()
    assert (site / 'changed.html').read_bytes() == b'before'
    assert json.loads((state / 'deployed.json').read_text())['version'] == 'v1.0'
    deploy.main(site, archive, state)
    backup = Path(json.loads((state / 'active-transaction.json').read_text())['backup'])
    (site / 'changed.html').write_bytes(b'tampered after apply')
    try:
        deploy.confirm(site, state)
        raise AssertionError('tampered target was confirmed')
    except ValueError:
        pass
    assert (state / 'active-transaction.json').exists()
    (site / 'changed.html').write_bytes(b'after')
    deploy.confirm(site, state)
    deploy.cleanup(site, state, backup)
    assert not backup.exists()
    try:
        deploy.main(site, archive, state)
        raise AssertionError('version mismatch accepted')
    except ValueError as error:
        assert 'version' in str(error).lower()
print('PASS: add/delete, unchanged image, server version mismatch')
