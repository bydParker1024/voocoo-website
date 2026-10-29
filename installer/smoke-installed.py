"""Run B9 release smoke checks using the Python and scripts in an installed copy."""
import importlib.util
import json
import os
import queue
import subprocess
import sys
import zipfile
from pathlib import Path

program = Path(sys.argv[1]).resolve()
test = Path(sys.argv[2]).resolve()
assert Path(sys.executable).resolve() == program / 'runtime/python/python.exe'
assert (program / 'runtime/node/node.exe').is_file()
assert not test.exists(), f'test output already exists: {test}'
test.mkdir(parents=True)
sys.path.insert(0, str(program / 'scripts'))
from customer_data import initialize

resource = test / 'resource'
resource.mkdir()
initialize(resource)
(resource / 'public/sitemap.xml').write_text('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://www.wkcheyi.com/</loc></url></urlset>', encoding='utf-8')
os.environ.update(WEIKA_OFFLINE='1', WEIKA_DATA_ROOT=str(resource), LOCALAPPDATA=str(test / 'local'), APPDATA=str(test / 'roaming'))
os.environ['PATH'] = os.pathsep.join((os.environ['SystemRoot'] + r'\System32', os.environ['SystemRoot'], os.environ['SystemRoot'] + r'\System32\WindowsPowerShell\v1.0'))
spec = importlib.util.spec_from_file_location('installed_gui', program / 'scripts/release-manager-gui.py')
gui = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gui)
full, delta = test / 'full', test / 'delta'
full.mkdir(); delta.mkdir()
manager = gui.Manager.__new__(gui.Manager)
manager.settings = {'full': str(full), 'delta': str(delta)}
manager.events = queue.Queue()
manager.process = None
manager.roots = lambda: (full, delta)
message, _ = manager._build('v1', False)
assert '完整部署包已生成' in message
with zipfile.ZipFile(full / 'v1.zip') as z:
    assert z.testzip() is None and 'index.html' in z.namelist()
node = str(program / 'runtime/node/node.exe')
subprocess.run([node, 'scripts/incremental-release.mjs', 'baseline', 'v1', '--confirmed', str(full / 'v1')], cwd=program, check=True, env=os.environ.copy(), capture_output=True)
state = resource / '.weika/release-state'
deployed = json.loads((state / 'deployed.json').read_text(encoding='utf-8'))
assert deployed['version'] == 'v1'
manager.server_proof = (deployed['version'], deployed['manifestSha256'])
message, _ = manager._build('v2', True)
assert '覆盖式更新包已验证' in message
with zipfile.ZipFile(delta / 'v2-update/v2-update.zip') as z:
    assert z.testzip() is None and 'index.html' in z.namelist()
assert json.loads((state / 'deployed.json').read_text(encoding='utf-8'))['version'] == 'v1'
assert json.loads((state / 'pending.json').read_text(encoding='utf-8'))['version'] == 'v2'
print('PASS: installed Python and Node, full ZIP, overlay ZIP, pending state')
