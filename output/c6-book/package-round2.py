from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile, ZIP_DEFLATED
from xml.etree import ElementTree as ET
import json,re
dest=Path('outputs/01a28c7e-bcd3-70e2-b0b7-d7d127b0435c')
archive=dest/'LumiKids-Minh-chung.zip'
with ZipFile(archive) as z: files={Path(n) for n in z.namelist() if Path(n).is_file()}
r=json.loads(Path('output/c6-round2/registry.json').read_text('utf8'))
digest=lambda p:sha256(p.read_bytes()).hexdigest()
for name,h in r['hashes'].items():
 p=Path(name);assert digest(p)==h,name;files.add(p)
assert len(r['audit']['parentACs'])==114 and len(r['metrics'])==40 and len(r['rules'])==24
conditions={c['conditionId'] for p in r['audit']['parentACs'] for c in p['conditions']}
assert len(conditions)==129 and {x for t in r['cases'] for x in t['refs']}==conditions
assert all(e[3]=='Pass' for e in r['exec'])
assert len({t['id'] for t in r['cases']})==len(r['cases'])
files.update(Path(e[5]) for e in r['exec'])
files.update(p for p in Path('output/c6-round2').rglob('*') if p.is_file() and p.suffix in ['.json','.jsonl','.log','.txt','.xml','.html','.css','.js','.png'])
files.update(p for p in Path('qa/metrics').glob('*') if p.is_file())
files.update(p for p in Path('output/c6-book').glob('*') if p.is_file() and p.suffix in ['.mjs','.py'])
for suffix in ['teachers-pool10-01','teachers-pool50-01','teachers-joined10-01','teachers-joined10-02','catalog-c6-02','full-matrix-c6-r2']:
 folder=Path('output/chuong6-preparation')/('e2e-local-'+suffix)
 result=json.loads((folder/'results.json').read_text('utf8'))
 assert not result.get('error') and not result.get('failedRuns') and result.get('temporaryContainerStopped'),suffix
 files.add(folder/'results.json')
 files.update(p for p in folder.glob('*') if p.suffix=='.json' or p.name in ['library.log','k6-teachers.log','seed-catalog.log'])
for p in [Path('docs/ke-hoach-chuong-6/CHUONG_6_KET_QUA_LOCAL.md'),Path('docs/ke-hoach-chuong-6/HUONG_DAN_MINH_CHUNG_LOCAL.md')]:
 files.add(p)
 for ref in re.findall(r'\]\(([^)]+)\)',p.read_text('utf8')):
  target=(p.parent/ref).resolve().relative_to(Path.cwd()); assert target.is_file(),target;files.add(target)
with ZipFile(dest/'LumiKids-Chuong-6.xlsx') as z:
 assert z.testzip() is None
 assert len(ET.fromstring(z.read('xl/workbook.xml')).findall('.//{*}sheet'))==9
 for i in range(1,10):
  sheet=ET.fromstring(z.read(f'xl/worksheets/sheet{i}.xml'))
  assert not sheet.findall('.//{*}c[@t="e"]')
  assert len(sheet.findall('.//{*}pane'))<=1
for p in files:
 assert p.is_file() and p.resolve().is_relative_to(Path.cwd()) and 'node_modules' not in p.parts and not p.name.startswith('.env'),p
 if p.suffix in ['.json','.log','.txt','.xml','.jsonl']:
  assert not re.search(rb'(?:sk-[a-zA-Z0-9_-]{30,}|AIza[\w-]{35}|postgresql://[^\s:]+:[^\s@]+@|eyJ[\w-]{12,}\.[\w-]{12,}\.[\w-]{10,})',p.read_bytes()),p
files.discard(archive)
hashes={p.as_posix():digest(p) for p in sorted(files)}
with ZipFile(archive,'w',compression=ZIP_DEFLATED) as z:
 for name in hashes:z.write(name,name)
 z.writestr('SHA256SUMS.txt',''.join(h+'  '+n+'\n' for n,h in hashes.items()))
 z.writestr('BAT_DAU.txt','Mở docs/ke-hoach-chuong-6/CHUONG_6_KET_QUA_LOCAL.md. Kết quả mới trong output/c6-round2. c6-run và các audit trước đó là lịch sử. Dữ liệu giả 96 tổ hợp chưa được duyệt sư phạm và chưa thay cho soạn 11 trò trên UI.\n')
with ZipFile(archive) as z:
 assert z.testzip() is None
 assert all(sha256(z.read(n)).hexdigest()==h for n,h in hashes.items())
print('Verified',len(files),'files, 9 sheets, 114 AC, 40 metrics, bytes',archive.stat().st_size)
