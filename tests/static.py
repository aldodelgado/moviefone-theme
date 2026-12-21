"""Portable preflight for each milestone, independent of the browser lab."""
import base64
from pathlib import Path
import re
import struct
import xml.etree.ElementTree as ET

def require(ok, clue):
    if not ok:
        raise SystemExit('Check failed: ' + clue)

version=Path('VERSION').read_text().strip()
css=Path('dist/moviefone.css').read_text()
require(version in css[:100] and f"--mf-version: '{version}'" in css, 'version')
require(version in Path('CHANGELOG.md').read_text() and Path(f'docs/releases/{version}.md').is_file(), 'release notes')
source = re.sub(r'/\*.*?\*/','',css,flags=re.S)
require(source.count('{')==source.count('}') and source.count('(')==source.count(')'), 'delimiters')
require(not re.search(r'@import|javascript:|</?style|@font-face|\!important|@\w+@|https?://',source,re.I), 'unexpected CSS dependency or escape')
require(not re.search(r'\bcontent\s*:\s*[\'"][^\'"]',source), 'generated label')
require(not re.search(r'(?<![-\w])(video|::cue|canvas|#dashboardPage)\b',source), 'unsafe overlay or admin scope')
values=dict(re.findall(r'--mf-([a-z-]+):\s*(#[a-f\d]{6});',source))
declared=set(re.findall(r'(--mf-[\w-]+)\s*:',source))
require(set(re.findall(r'var\((--mf-[\w-]+)',source)) <= declared, 'unresolved properties')
for item in re.findall(r'url\(([^)]*)\)',source):
    value=item.strip('"\'')
    require(value.startswith('data:image/svg+xml;base64,'),'non-embedded asset')
    data=base64.b64decode(value.split(',')[1],validate=True)
    require(data in [p.read_bytes() for p in Path('assets/brand').glob('*.svg')], 'unknown SVG')
for path in Path('assets').rglob('*.svg'):
    doc=ET.parse(path)
    for node in doc.iter():
        require(node.tag.split('}')[-1] not in ['script','foreignObject'], str(path))
        for key,value in node.attrib.items():
            require(not key.startswith('on') and (not key.endswith('href') or value.startswith('#')),str(path))
for name in ['movies','tv-shows','live-tv','collections']:
    data=Path('assets/libraries/'+name+'.png').read_bytes()
    require(data[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',data[16:24])==(1280,720),name)
require(len(list(Path('docs/concepts').glob('*.jpg')))==6,'concepts')
splash=Path('assets/backgrounds/storefront.jpg').read_bytes()
require(splash[:2]==b'\xff\xd8' and struct.pack('>HH',1080,1920) in splash[:1000], 'storefront')
def lum(name):
    comp=[int(c,16)/255 for c in re.findall('..',values[name][1:])]
    return sum(w*(c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4) for w,c in zip([.2126,.7152,.0722],comp))
pairs=[(fg,bg) for bg in ['background','surface','panel'] for fg in ['text','text-muted','secondary','gold','primary']]+[('ink','primary'),('ink','secondary')]
ratios=[]
for a,b in pairs:
    lo,hi=sorted((lum(a),lum(b)))
    ratios.append((hi+.05)/(lo+.05))
    require(ratios[-1]>=4.5, a+' / '+b)
required=[['--mf-background','--jf-palette-primary-main','.MuiAppBar-root',':focus-visible'],['#loginPage','#homeTab','--mf-storefront'],['#moviesPage','#searchPage','.cardImageContainer','.itemLinearProgress'],['#itemDetailPage','#videoOsdPage','.tvguide','.toast'],['.layout-tv','.layout-mobile','prefers-reduced-motion','forced-colors']]
milestone=5 if version.startswith('1.') else int(version.split('.')[1])
for group in required[:milestone]:
    for marker in group:
        require(marker in source,marker)
for rule,block in re.findall(r'([^{}]+)\{([^{}]*)\}',source):
    if '.tvguide' in rule:
        require(not re.search(r'(?:width|height|position|margin|padding|inset|transform|left|right|display)\s*:',block), 'guide reflow')
print(f'{version}: {len(css.encode())} CSS bytes, {len(ratios)} solid color pairs (minimum {min(ratios):.2f}:1), assets and scope OK')
