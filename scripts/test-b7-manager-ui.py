"""B7 customer entry checks using an isolated resource and Tk window."""
import importlib.util
import os
import tempfile
import tkinter as tk
import subprocess
import json
import time
from pathlib import Path
from unittest.mock import patch

from customer_data import initialize

with tempfile.TemporaryDirectory(prefix='weika-b7-') as temp:
    base = Path(temp)
    resource, output = base / 'resource', base / 'output'
    resource.mkdir(); output.mkdir()
    initialize(resource)
    os.environ['WEIKA_DATA_ROOT'] = str(resource)
    os.environ['LOCALAPPDATA'] = str(base / 'local')
    spec = importlib.util.spec_from_file_location('gui', Path(__file__).with_name('release-manager-gui.py'))
    gui = importlib.util.module_from_spec(spec); spec.loader.exec_module(gui)
    root = tk.Tk(); root.withdraw()
    manager = gui.Manager(root)
    primary = next(w for w in root.winfo_children()[0].winfo_children() if isinstance(w, gui.ttk.Frame) and len(w.winfo_children()) == 3)
    assert [w.cget('text') for w in primary.winfo_children()] == ['编辑网站', '预览网站', '生成更新包']
    assert not manager.advanced.winfo_manager()
    manager.toggle_advanced(); assert manager.advanced.winfo_manager() == 'pack'
    manager.toggle_advanced(); assert not manager.advanced.winfo_manager()
    calls = []
    manager.full = lambda: calls.append('full')
    with patch.object(gui.filedialog, 'askdirectory', return_value=str(output)), patch.object(gui.messagebox, 'showinfo'):
        manager.generate()
    assert calls == ['full'] and manager.settings['full'] == str(output)
    baseline = base / 'baseline/v1'
    baseline.mkdir(parents=True)
    (baseline / 'index.html').write_text('v1', encoding='utf-8')
    result = subprocess.run(['node', 'scripts/incremental-release.mjs', 'baseline', 'v1', '--confirmed', str(baseline)], cwd=gui.PROJECT, capture_output=True, text=True, encoding='utf-8', errors='replace')
    assert result.returncode == 0, result.stderr
    manager.incremental = lambda: calls.append('delta')
    with patch.object(gui.filedialog, 'askdirectory', return_value=str(output)):
        manager.generate()
    assert calls == ['full', 'delta'] and manager.settings['delta'] == str(output)
    # A pending release blocks another package before any build starts.
    state = gui.resource_state_dir(resource)
    state.mkdir(parents=True, exist_ok=True)
    (state / 'pending.json').write_text('{"version":"v2"}', encoding='utf-8')
    with patch.object(gui.messagebox, 'showerror') as error:
        manager.generate()
    assert error.called and calls == ['full', 'delta']
    manager._powershell = lambda script: json.dumps({'editor': 'stopped', 'web': 'stopped'}) if script.name == 'local-dev-status.ps1' else 'http://127.0.0.1:60001/'
    manager._local_action('editor')
    deadline = time.monotonic() + 3
    while time.monotonic() < deadline and manager.local_busy:
        time.sleep(0.01)
        if not manager.events.empty():
            kind, result = manager.events.get_nowait()
            if kind == 'local_done': manager.local_busy.discard('editor')
    assert not manager.local_busy
    root.destroy()
print('PASS: three customer actions, advanced toggle, full-release route, pending guard')
