"""Tiny isolated GUI integration checks; no production build or Release files."""
import importlib.util
import json
import tempfile
import zipfile
from pathlib import Path
import tkinter as tk

spec = importlib.util.spec_from_file_location('manager', Path(__file__).with_name('release-manager-gui.py'))
gui = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gui)

with tempfile.TemporaryDirectory() as temp:
    base = Path(temp)
    gui.RELEASE, gui.LEGACY, gui.STATE = base / 'releases', base / 'legacy', base / 'releases' / 'release-state'
    gui.LEGACY.mkdir()
    gui.node_env = lambda: ('node', 'npm', {})
    root = tk.Tk()
    root.withdraw()
    manager = gui.Manager(root)
    assert str(manager.delta_button.cget('state')) == 'disabled'
    assert gui.suggested('v1.10') == 'v1.11'
    gui.STATE.mkdir(parents=True)
    manifest = b'{"format":1,"version":"v1.10","files":{}}\n'
    (gui.STATE / 'v1.10.json').write_bytes(manifest)
    state_file = gui.STATE / 'deployed.json'
    state_file.write_text(json.dumps({'version': 'v1.10', 'manifestSha256': gui.hashlib.sha256(manifest).hexdigest()}))
    initial_state = state_file.read_bytes()
    manager.refresh()
    assert str(manager.delta_button.cget('state')) == 'normal'
    root.geometry('760x540')
    root.tk.call('tk', 'scaling', 1.5)
    root.deiconify()
    root.update()
    assert manager.full_button.winfo_width() > 80 and manager.delta_button.winfo_width() > 80

    calls = []
    def fake_run(args, env):
        calls.append(args)
        if any(str(arg).endswith('package-deployment-release.mjs') for arg in args):
            folder = Path(args[-1])
            folder.mkdir(parents=True)
            (folder / 'index.html').write_bytes(b'new')
        if any(str(arg).endswith('incremental-release.mjs') for arg in args) and 'package' in args:
            folder = gui.RELEASE / 'v1.11-update'
            stage = Path(str(folder) + '.staging')
            (stage / 'payload').mkdir(parents=True)
            (stage / 'payload/index.html').write_bytes(b'new')
            metadata = {'from': 'v1.10', 'to': 'v1.11', 'added': [], 'changed': ['index.html'], 'deleted': [], 'targetManifest': {'files': {'index.html': {}}}}
            (stage / 'update.json').write_text(json.dumps(metadata))
            folder.mkdir()
            (folder / 'update.json').write_text(json.dumps(metadata))

    manager._run_command = fake_run
    result, full_path = manager._build('v1.20', False)
    assert full_path.joinpath('index.html').read_bytes() == b'new'
    assert len(calls) == 2 and calls[0][1:] == ['run', 'build']
    assert gui.version_conflict('v1.20')
    try:
        manager._build('v1.20', False)
        raise AssertionError('duplicate version accepted')
    except FileExistsError:
        pass
    calls.clear()
    result, update_path = manager._build('v1.11', True)
    with zipfile.ZipFile(update_path / 'v1.11-update.zip') as archive:
        assert set(archive.namelist()) == {'update.json', 'payload/index.html'}
    assert any(any(str(arg).endswith('incremental-release.mjs') for arg in args) for args in calls)
    assert state_file.read_bytes() == initial_state, 'Generating an update advanced deployment state'
    root.destroy()
print('PASS: GUI launch, uninitialized guard, full/delta invocation, duplicate rejection, ZIP, unchanged baseline')
