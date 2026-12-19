from pathlib import Path
import json, shutil, hashlib
root=Path.cwd(); run=root/'output/c6-round2'
db=sorted((root/'output').glob('c6-db-*'),reverse=True)[0]
assert json.loads((db/'readiness.json').read_text('utf8'))['checks']['postgres']['runnerCounts']['numPassedTests']==172
for f in ['db-integration-results.json','readiness.json']:
 shutil.copyfile(db/f,run/f)
(run/'web.log').write_text((root/'output/c6-run/web.log').read_text('utf8')+'\n'+(run/'web-catalog.log').read_text('utf8'),encoding='utf8')
# Keep the previous deliverable available as history before rebuilding the current one.
book=root/'outputs/01a28c7e-bcd3-70e2-b0b7-d7d127b0435c/LumiKids-Chuong-6.xlsx'
if not (run/'baseline.xlsx').exists():shutil.copyfile(book,run/'baseline.xlsx')
registry=run/'registry.json'
print('Prepared raw reports; run collect.mjs next')
