"""Verify the local snapshot and prepare a portable evidence archive. Run in repo root."""
from hashlib import sha256
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile, ZIP_DEFLATED
import json, re

dest = Path('outputs/01a28c7e-bcd3-70e2-b0b7-d7d127b0435c')
book = dest/'LumiKids-Chuong-6.xlsx'
archive = dest/'LumiKids-Minh-chung.zip'
prep = Path('output/chuong6-preparation')
run = Path('output/c6-run')
docs = Path('docs/ke-hoach-chuong-6')
srs = Path('docs/nguon/LumiKids_SRS.md')
registry = json.loads((run/'registry.json').read_text('utf-8'))
def digest(p):
    return sha256(p.read_bytes()).hexdigest()
assert digest(srs) == registry['audit']['sourceSHA256']
files = {book,srs,Path('docs/Rubric.md'),Path('.github/workflows/ci.yml'),Path('playwright.config.ts'),Path('apps/web/package.json')}
for name,h in registry['hashes'].items():
    p = Path(name)
    assert digest(p)==h, name
    files.add(p)
acs = registry['audit']['parentACs']
conds = {c['conditionId'] for a in acs for c in a['conditions']}
cases = registry['cases']
refs = [ref for t in cases for ref in t['refs']]
assert len(acs)==114 and len(conds)==129 and set(refs)==conds
assert len(refs)==477 and sum(bool(t['refs']) for t in cases)==332
assert len(registry['metrics'])==40 and len(registry['rules'])==24
assert len({t['id'] for t in cases})==len(cases)==1473
assert len(registry['exec'])==1495 and all(t[3]=='Pass' for t in registry['exec'])
assert {t[1] for t in registry['exec']}=={t['id'] for t in cases}
files.update(Path(t[5]) for t in registry['exec'])
for name in ['CHUONG_6_KET_QUA_LOCAL.md','HUONG_DAN_MINH_CHUNG_LOCAL.md']:
    p=docs/name
    files.add(p)
    for ref in re.findall(r'\]\(([^)]+)\)',p.read_text('utf8')):
        target=(docs/ref).resolve().relative_to(Path.cwd())
        assert target.is_file(),target
        files.add(target)
def include(folder,names):
    files.update(folder/name for name in names.split())
include(docs,'DOI_CHIEU_129_114_AC.md SUA_LOI_JOURNEY_E2E.md RA_SOAT_114_AC.md RA_SOAT_40_METRIC.md')
include(Path('qa'),'performance/teacher.js performance/teachers.mjs journey/seed.mjs journey/api.mjs metrics/library.mjs metrics/check-load.mjs')
include(prep,'run_c6_db.py run_local_e2e.py expected-library-combinations-96.json srs-baseline-114.json metric-registry.json srs-alignment-validation.json e2e-fix/verification.json')
include(run,'registry.json db-attempt1.json lint.log typecheck.log build.log readiness.json exits.txt load-results.jsonl graphify.log postgres-migrations.log')
files.update(p for p in (run/'core').rglob('*') if p.is_file())
include(prep/'e2e-local-full-matrix-c6-02','results.json library.log')
for n in ['01','02']:
    include(prep/('e2e-local-teachers-'+n),'results.json k6-teachers.log')
include(prep/'e2e-local-performance-01','results.json k6-10.log k6-50.log')
names = ['Test Plan','Commitment Metrics','Requirements','Business Rules','Test Cases','Traceability Matrix','Test Execution','Defect Log','Test Summary']
with ZipFile(book) as z:
    assert z.testzip() is None
    assert [e.get('name') for e in ET.fromstring(z.read('xl/workbook.xml')).findall('.//{*}sheet')]==names
    for i in range(1,10):
        root=ET.fromstring(z.read(f'xl/worksheets/sheet{i}.xml'))
        assert not root.findall('.//{*}c[@t="e"]'),i
        assert len(root.findall('.//{*}pane'))<=1
        if i==9: assert root.findall('.//{*}f')
for p in files:
    assert p.is_file() and p.resolve().is_relative_to(Path.cwd()) and 'node_modules' not in p.parts and '.env' not in p.name, p
    if p.suffix in ['.log','.json','.jsonl','.xml','.txt']:
        assert not re.search(rb'(?:sk-[a-zA-Z0-9_-]{30,}|AIza[\w-]{35}|postgresql://[^\s:]+:[^\s@]+@|eyJ[\w-]{12,}\.[\w-]{12,}\.[\w-]{10,})',p.read_bytes()), p
hashes={p.as_posix():digest(p) for p in sorted(files)}
with ZipFile(archive,'w',compression=ZIP_DEFLATED) as z:
    for name in hashes: z.write(name,name)
    z.writestr('SHA256SUMS.txt',''.join(h+'  '+n+'\n' for n,h in hashes.items()))
    z.writestr('BAT_DAU.txt','Mở docs/ke-hoach-chuong-6/CHUONG_6_KET_QUA_LOCAL.md và HUONG_DAN_MINH_CHUNG_LOCAL.md sau khi giải nén. Excel nằm trong outputs. Tài liệu RA_SOAT là kế hoạch trước khi chạy. Cần kho LumiKids cùng các phụ thuộc để chạy lại. Kết quả local chưa thay thế biên bản nghiệm thu và CI.\n')
with ZipFile(archive) as z:
    assert z.testzip() is None
    assert all(sha256(z.read(name)).hexdigest()==h for name,h in hashes.items())
print('Verified',len(files),'files, 9 sheets, 114 AC, 129 conditions, 477 links, 40 metrics, archive bytes',archive.stat().st_size)
