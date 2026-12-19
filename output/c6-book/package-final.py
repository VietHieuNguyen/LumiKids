from pathlib import Path
import json
p=Path(__file__).with_name('package-round2.py')
source=p.read_text('utf8').replace('output/c6-round2','output/c6-round5')
old="['teachers-pool10-01','teachers-pool50-01','teachers-joined10-01','teachers-joined10-02','catalog-c6-02','full-matrix-c6-r2']"
folders=['teachers-prepared-steady10-'+i for i in ['01','02','03']]+['full-matrix-c6-r5','teachers-final-burst10-01','catalog-c6-r5','db-probe-empty-final-01','db-probe-empty-01','db-probe-plan-01','teachers-profile10-01']+[prefix+i for prefix in ['teachers-atomic10-','teachers-atomic50-','teachers-lists10-','teachers-steady10-'] for i in ['01','02','03']]
assert old in source
source=source.replace(old,repr(folders))
source=source.replace("files.add(folder/'results.json')",'''files.add(folder/'results.json')
 files.update(p for p in (folder/'runtime-snapshot').rglob('*') if p.is_file())
 for name,expected in result.get('runtimeSourceHashes',{}).items():
  assert digest(folder/'runtime-snapshot'/name)==expected,(suffix,name)
 if suffix.startswith('teachers-prepared-steady10-'):
  rows=[json.loads(l) for l in (folder/'k6-teachers.log').read_text('utf8').splitlines() if l.startswith('{')]
  for row in rows:
   assert row['profile']=='steady' and row['requests']['fails']==0
   assert row['activeVus']['min']==row['activeVus']['max']==row['vus']
   assert row['measuredRequests']>0
   if row['vus']!=1:assert row['measurement']['holdSeconds']==60
''')
source=source.replace("['library.log','k6-teachers.log','seed-catalog.log']","['library.log','k6-teachers.log','seed-catalog.log','db-probe.log']")
source=source.replace("files.update(p for p in Path('qa/metrics').glob('*') if p.is_file())","files.update(p for p in Path('qa/metrics').glob('*') if p.is_file())\nfiles.update(p for p in Path('qa/performance').glob('*') if p.is_file() and p.suffix in ['.mjs','.js'])")
source=source.replace('Kết quả mới trong output/c6-round5.','Kết quả mới trong output/c6-round5. Metric hiệu năng đo pha ổn định đã thống nhất; khởi động đồng loạt báo riêng.')
exec(compile(source,str(p),'exec'))
