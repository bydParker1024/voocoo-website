"""Copy only the program and default-template public files into an offline build."""
import re
import shutil
import sys
from pathlib import Path

source, target = (Path(arg).resolve() for arg in sys.argv[1:3])
template = (source / 'data-template/site-data.ts').read_text(encoding='utf-8')
needed = {f'public/{name}' for name in ('404.html', 'police-record.svg', 'favicon.png', 'robots.txt', 'sitemap.xml')}
needed.update('public' + url for url in re.findall(r'/assets/[A-Za-z0-9_./-]+', template))
needed.add('public/assets/paint.jpg')
for folder in ('app', 'components', 'lib', 'hooks'):
    for file in (source / folder).rglob('*'):
        if file.suffix not in ('.ts', '.tsx', '.js', '.jsx'):
            continue
        for name in re.findall(r'/assets/([^"\'`\s<>?#)]+)', file.read_text(encoding='utf-8')):
            needed.add('public/assets/' + name)
for rel in sorted(needed):
    if '..' in Path(rel).parts or '\\' in rel:
        raise ValueError(f'Unsafe public path: {rel}')
    original = source / rel
    if not original.is_file():
        raise FileNotFoundError(original)
    output = target / rel
    output.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(original, output)
print(f'Copied {len(needed)} required public files; excluded all other customer media')
