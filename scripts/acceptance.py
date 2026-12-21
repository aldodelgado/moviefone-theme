"""Refuse stable publication until the non-automated checks have evidence."""
from pathlib import Path
import hashlib
import json
import re
import sys

v = Path('VERSION').read_text().strip()
if not re.fullmatch(r'\d+\.\d+\.\d+',v) or v.startswith('0.'):
    sys.exit(0)
record = Path('docs/acceptance') / (v + '.json')
if not record.is_file():
    sys.exit('No manual approval record for ' + v)
evidence = json.loads(record.read_text())
actual = hashlib.sha256(Path('dist/moviefone.css').read_bytes()).hexdigest()
if evidence.get('sha256') != actual or evidence.get('version') != v:
    sys.exit('Approval is for a different version or CSS build')
for flow in ('fresh-install','upgrade-rollback','branding-restore','admin-recovery',
             'keyboard','zoom','contrast-on-artwork','low-power','recovery-pin','subtitle-legibility'):
    item=evidence.get('checks',{}).get(flow,{})
    if item.get('passed') is not True or not str(item.get('observation','')).strip():
        sys.exit('Missing successful manual evidence for ' + flow)
if not evidence.get('reviewer') or not evidence.get('date') or not evidence.get('environment'):
    sys.exit('Manual review must identify reviewer, date and test environment')
if not list(Path('docs/screenshots').glob('*.png')):
    sys.exit('No approved fixture screenshots')
print('Manual evidence matches candidate CSS. Automated gates still required.')
