#!/bin/sh
# Development/release only. Fixed timestamps and stored entries make ZIP bytes reproducible.
set -eu
cd "$(dirname "$0")/.."
./scripts/build.sh
python3 - <<'PY'
from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile, ZipInfo
v = Path('VERSION').read_text().strip()
out = Path('artifacts')
out.mkdir(exist_ok=True)
css = out / 'moviefone.css'
archive = out / f'moviefone-theme-{v}.zip'
if any(z != archive for z in out.glob('*.zip')):
    raise SystemExit('Archive from another release in artifacts/. Move it aside first.')
css.write_bytes(Path('dist/moviefone.css').read_bytes())
files = [Path(i) for i in ['README.md','LICENSE','VERSION','THIRD_PARTY.md','CHANGELOG.md','CONTRIBUTING.md']]
for folder in ['assets','docs']:
    files.extend(p for p in sorted(Path(folder).rglob('*')) if p.suffix in ('.jpg','.md','.png','.svg','.json'))
with ZipFile(archive,'w') as bundle:
    for f in [css, *files]:
        assert f.is_file() and not f.is_symlink() and f.resolve().is_relative_to(Path.cwd())
        entry=ZipInfo('moviefone.css' if f == css else f.as_posix())
        entry.create_system=3
        entry.external_attr=0o100644 << 16
        bundle.writestr(entry,f.read_bytes())
(out/'SHA256SUMS').write_text(''.join(sha256(f.read_bytes()).hexdigest()+'  '+f.name+'\n' for f in [css,archive]))
PY
./scripts/release-verify.sh artifacts "$(cat VERSION)" dist/moviefone.css
