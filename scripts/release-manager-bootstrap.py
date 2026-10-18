"""Capture startup failures that occur before the GUI's main() can run."""
import json
import runpy
import sys
import traceback
from pathlib import Path

gui, startup = map(Path, sys.argv[1:3])
try:
    sys.argv = [str(gui), str(startup)]
    runpy.run_path(str(gui), run_name='__main__')
except BaseException as error:
    (Path(__file__).resolve().parent.parent / 'release-manager-error.log').write_text(traceback.format_exc(), encoding='utf-8')
    startup.write_text(json.dumps({'status': 'error', 'message': str(error)}, ensure_ascii=False), encoding='utf-8')
    raise
