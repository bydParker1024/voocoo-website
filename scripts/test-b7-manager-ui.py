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
    titles = [next(w.cget('text') for w in card.winfo_children() if isinstance(w, gui.ttk.Button)) for card in primary.winfo_children()]
    main_buttons = [next(w for w in card.winfo_children() if isinstance(w, gui.ttk.Button)) for card in primary.winfo_children()]
    assert all(title.startswith(expected) for title, expected in zip(titles, ('编辑网站', '预览网站', '生成更新包')))
    assert len(manager.advanced.winfo_children()[0].tabs()) == 4
    assert not manager.advanced.winfo_manager()
    manager.toggle_advanced(); assert manager.advanced.winfo_manager() == 'pack'
    assert not manager.primary_actions.winfo_manager()
    manager.toggle_advanced(); assert not manager.advanced.winfo_manager()
    assert manager.primary_actions.winfo_manager() == 'pack'
    for geometry in ('1000x720', '760x540'):
        root.geometry(geometry); root.deiconify(); root.update()
        assert manager.primary_actions.winfo_width() <= root.winfo_width()
        assert all(card.winfo_width() >= 180 for card in manager.primary_actions.winfo_children())
    root.withdraw()
    calls = []
    local_action = manager._local_action
    manager._local_action = lambda name: calls.append(name)
    main_buttons[0].invoke(); main_buttons[1].invoke()
    assert calls == ['editor', 'web']
    manager._local_action = local_action
    calls.clear()
    manager.full = lambda: calls.append('full')
    with patch.object(gui.filedialog, 'askdirectory', return_value=str(output)), patch.object(gui.messagebox, 'showinfo'):
        main_buttons[2].invoke()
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
    manager.settings['full'] = str(baseline.parent)
    manager.refresh()
    assert any(manager.table.set(item, 'version') == 'v1' for item in manager.table.get_children())
    with patch.object(manager, '_require_version', return_value=None) as require_version:
        manager.full_button.invoke()
    assert require_version.called
    manager.toggle_advanced()
    tabs = manager.advanced.winfo_children()[0]
    assert len(tabs.tabs()) == 4
    with patch.object(gui.messagebox, 'showerror') as error:
        manager.confirm_button.invoke()
    assert error.called
    with patch.object(gui.messagebox, 'showerror') as error:
        data_tab = tabs.nametowidget(tabs.tabs()[2])
        first_data_button = next(w for row in data_tab.winfo_children() for w in row.winfo_children() if isinstance(w, gui.ttk.Button))
        first_data_button.invoke()
    assert error.called  # The test environment pins WEIKA_DATA_ROOT; the selection entry is connected.
    services_tab = tabs.nametowidget(tabs.tabs()[1])
    service_buttons = [w for row in services_tab.winfo_children() for w in row.winfo_children() if isinstance(w, gui.ttk.Button)]
    manager._local_action = lambda name: calls.append(name)
    for button in service_buttons: button.invoke()
    assert calls[-4:] == ['editor', 'stop_editor', 'web', 'stop_web']
    manager._local_action = local_action
    manager.toggle_advanced()
    # A pending release blocks another package before any build starts.
    state = gui.resource_state_dir(resource)
    state.mkdir(parents=True, exist_ok=True)
    (state / 'pending.json').write_text('{"version":"v2"}', encoding='utf-8')
    manager.refresh()
    assert 'v2' in manager.pending_badge.get() and manager.pending_button.winfo_manager() == 'pack'
    with patch.object(gui.messagebox, 'showerror') as error:
        manager.generate()
    assert error.called and calls[:2] == ['full', 'delta'] and len(calls) == 6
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
