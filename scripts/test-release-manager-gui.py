"""Tiny isolated GUI integration checks; no production build or Release files."""
import importlib.util
import json
import tempfile
import zipfile
from unittest.mock import patch
from pathlib import Path
import tkinter as tk

spec = importlib.util.spec_from_file_location('manager', Path(__file__).with_name('release-manager-gui.py'))
gui = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gui)

with tempfile.TemporaryDirectory() as temp:
    base = Path(temp)
    gui.RELEASE, gui.LEGACY, gui.STATE = base / 'releases', base / 'legacy', base / 'releases' / 'release-state'
    gui.SETTINGS = gui.STATE / 'gui-settings.json'
    gui.LEGACY.mkdir()
    gui.node_env = lambda: ('node', 'npm', {})
    root = tk.Tk()
    root.withdraw()
    manager = gui.Manager(root)
    assert str(manager.delta_button.cget('state')) == 'disabled'
    manager.baseline()
    dialogs = [w for w in root.winfo_children() if isinstance(w, tk.Toplevel)]
    assert len(dialogs) == 1 and dialogs[0].title() == '设置/重置部署基准'
    dialogs[0].destroy()
    assert gui.suggested('v1.10') == 'v1.11'
    gui.STATE.mkdir(parents=True)
    manifest = b'{"format":1,"version":"v1.10","files":{}}\n'
    (gui.STATE / 'v1.10.json').write_bytes(manifest)
    state_file = gui.STATE / 'deployed.json'
    state_file.write_text(json.dumps({'version': 'v1.10', 'manifestSha256': gui.hashlib.sha256(manifest).hexdigest()}))
    initial_state = state_file.read_bytes()
    manager.refresh()
    assert str(manager.delta_button.cget('state')) == 'normal'
    manager.baseline()
    dialogs = [w for w in root.winfo_children() if isinstance(w, tk.Toplevel)]
    assert len(dialogs) == 1 and dialogs[0].title() == '设置/重置部署基准'
    dialogs[0].destroy()
    root.geometry('760x540')
    root.tk.call('tk', 'scaling', 1.5)
    root.deiconify()
    root.update()
    assert manager.full_button.winfo_width() > 80 and manager.delta_button.winfo_width() > 80
    custom_full, custom_delta = base / 'full', base / 'delta'
    custom_full.mkdir()
    custom_delta.mkdir()
    manager.path_settings()
    settings_dialog = [w for w in root.winfo_children() if isinstance(w, tk.Toplevel)][0]
    controls = settings_dialog.winfo_children()[0].winfo_children()
    entries = [w for w in controls if isinstance(w, gui.ttk.Entry)]
    for entry, value in zip(entries, (custom_full, custom_delta, gui.LEGACY)):
        entry.delete(0, 'end')
        entry.insert(0, str(value))
    [w for w in controls if isinstance(w, gui.ttk.Button) and str(w.cget('text')) == '保存路径设置'][0].invoke()
    assert not settings_dialog.winfo_exists()
    assert gui.load_settings()['delta'] == str(custom_delta)
    assert gui.validate_directory(str(custom_full)) == custom_full
    for bad in (str(gui.PROJECT), str(base / 'missing')):
        try:
            gui.validate_directory(bad)
            raise AssertionError('invalid output directory accepted')
        except ValueError:
            pass
    with patch.object(gui.tempfile, 'NamedTemporaryFile', side_effect=PermissionError('denied')):
        try:
            gui.validate_directory(str(custom_full))
            raise AssertionError('unwritable directory accepted')
        except ValueError as error:
            assert '不可写' in str(error)

    calls = []
    def fake_run(args, env):
        calls.append(args)
        if any(str(arg).endswith('package-deployment-release.mjs') for arg in args):
            folder = Path(args[-2] if len(args) == 4 else args[-1])
            folder.mkdir(parents=True)
            (folder / 'index.html').write_bytes(b'new')
        if any(str(arg).endswith('incremental-release.mjs') for arg in args) and 'package' in args:
            folder = custom_delta / 'v1.11-update'
            stage = Path(str(folder) + '.staging')
            (stage / 'payload').mkdir(parents=True)
            (stage / 'payload/index.html').write_bytes(b'new')
            metadata = {'from': 'v1.10', 'to': 'v1.11', 'added': [], 'changed': ['index.html'], 'deleted': [], 'targetManifest': {'files': {'index.html': {}}}}
            (stage / 'update.json').write_text(json.dumps(metadata))
            folder.mkdir()
            (folder / 'update.json').write_text(json.dumps(metadata))

    manager._run_command = fake_run
    result, full_path = manager._build('v1.20', False)
    assert full_path.parent == custom_full
    assert full_path.joinpath('index.html').read_bytes() == b'new'
    assert len(calls) == 2 and calls[0][1:] == ['run', 'build']
    assert gui.version_conflict('v1.20', manager.roots())
    try:
        manager._build('v1.20', False)
        raise AssertionError('duplicate version accepted')
    except FileExistsError:
        pass
    calls.clear()
    result, update_path = manager._build('v1.11', True)
    assert update_path.parent == custom_delta
    with zipfile.ZipFile(update_path / 'v1.11-update.zip') as archive:
        assert set(archive.namelist()) == {'update.json', 'payload/index.html'}
    try:
        gui.verify_update_manifest(update_path)
        raise AssertionError('incomplete manifest accepted')
    except (ValueError, FileNotFoundError):
        pass
    payload = b'new'
    record = {'size': len(payload), 'sha256': gui.hashlib.sha256(payload).hexdigest()}
    trusted = {'format': 1, 'version': 'v1.11', 'files': {'index.html': record}}
    metadata = {'format': 1, 'from': 'v1.10', 'to': 'v1.11', 'files': {'index.html': record}, 'targetManifest': trusted}
    (update_path / 'update.json').write_text(json.dumps(metadata))
    (update_path / 'manifest.json').write_text(json.dumps(trusted))
    with zipfile.ZipFile(update_path / 'v1.11-update.zip', 'w') as archive:
        archive.writestr('update.json', json.dumps(metadata))
        archive.writestr('payload/index.html', payload)
    assert gui.verify_update_manifest(update_path)['to'] == 'v1.11'
    assert any(any(str(arg).endswith('incremental-release.mjs') for arg in args) for args in calls)
    assert any(any(str(arg).endswith('verify-incremental-release.py') for arg in args) and '--source' in args for args in calls)
    assert state_file.read_bytes() == initial_state, 'Generating an update advanced deployment state'
    manager.refresh()
    assert {'v1.20', 'v1.11'} <= {manager.table.set(item, 'version') for item in manager.table.get_children()}
    switched = b'{"format":1,"version":"v1.12","files":{}}\n'
    (gui.STATE / 'v1.12.json').write_bytes(switched)
    state_file.write_text(json.dumps({'version': 'v1.12', 'manifestSha256': gui.hashlib.sha256(switched).hexdigest()}))
    manager.refresh()
    statuses = {manager.table.set(item, 'version'): manager.table.set(item, 'status') for item in manager.table.get_children()}
    assert statuses['v1.11'] == '基准不匹配，禁止确认'
    root.destroy()
    reopened = tk.Tk()
    next_manager = gui.Manager(reopened)
    assert next_manager.settings['full'] == str(custom_full)
    assert {'v1.20', 'v1.11'} <= {next_manager.table.set(item, 'version') for item in next_manager.table.get_children()}
    reopened.destroy()
print('PASS: GUI launch, uninitialized guard, full/delta invocation, duplicate rejection, ZIP, unchanged baseline')
