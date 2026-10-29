"""Capture startup failures that occur before the GUI's main() can run."""
import json
import os
import runpy
import sys
import traceback
from pathlib import Path

gui, startup = map(Path, sys.argv[1:3])
try:
    sys.argv = [str(gui), str(startup)]
    runpy.run_path(str(gui), run_name='__main__')
except BaseException as error:
    log = Path(os.environ.get('LOCALAPPDATA', str(Path.home() / 'AppData/Local'))) / 'VooCoo/Weika/logs/release-manager-error.log'
    log.parent.mkdir(parents=True, exist_ok=True)
    log.write_text(traceback.format_exc(), encoding='utf-8')
    startup.write_text(json.dumps({'status': 'error', 'message': str(error)}, ensure_ascii=False), encoding='utf-8')
    raise
