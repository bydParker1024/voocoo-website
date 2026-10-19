import importlib.util
import io
import json
import shutil
import tempfile
import zipfile
from pathlib import Path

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
    (site / 'keep.jpg').write_bytes(b'large unchanged image')
    old = {'format': 1, 'version': 'v1.0', 'files': {'old.html': record(b'old'), 'keep.jpg': record(b'large unchanged image')}}
    old_bytes = (json.dumps(old, indent=2) + '\n').encode()
    (state / 'v1.0.json').write_bytes(old_bytes)
    (state / 'deployed.json').write_text(json.dumps({'version': 'v1.0', 'manifestSha256': deploy.digest(old_bytes)}))
    new = {'format': 1, 'version': 'v1.1', 'files': {'new.html': record(b'new'), 'keep.jpg': old['files']['keep.jpg']}}
    update = {'format': 1, 'from': 'v1.0', 'to': 'v1.1', 'baseManifestSha256': deploy.digest(old_bytes), 'added': ['new.html'], 'changed': [], 'deleted': ['old.html'], 'files': {'new.html': new['files']['new.html']}, 'targetManifest': new}
    archive = root / 'update.zip'
    with zipfile.ZipFile(archive, 'w') as z:
        z.writestr('update.json', json.dumps(update))
        z.writestr('payload/new.html', b'new')
    bad = root / 'bad.zip'
    with zipfile.ZipFile(bad, 'w') as z:
        z.writestr('update.json', json.dumps(update))
        z.writestr('payload/new.html', b'tampered')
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
        assert 'baseline' in str(error)
    (site / 'keep.jpg').write_bytes(b'large unchanged image')
    (site / 'payload').mkdir()
    (site / 'payload/new.html').write_bytes(b'tampered')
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
    deploy.main(site, archive, state)
    assert not (site / 'old.html').exists()
    assert (site / 'new.html').read_bytes() == b'new'
    assert (site / 'keep.jpg').read_bytes() == b'large unchanged image'
    assert json.loads((state / 'deployed.json').read_text())['version'] == 'v1.1'
    try:
        deploy.main(site, archive, state)
        raise AssertionError('version mismatch accepted')
    except ValueError as error:
        assert 'version' in str(error).lower()
print('PASS: add/delete, unchanged image, server version mismatch')
