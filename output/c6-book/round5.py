from pathlib import Path
import os,json,subprocess,time
ROOT=Path(__file__).resolve().parents[2]
status=ROOT/'output/chuong6-preparation/e2e-local-teachers-steady10-03/results.json'
deadline=time.monotonic()+600
while True:
 try:r=json.loads(status.read_text('utf8'))
 except (FileNotFoundError,json.JSONDecodeError):r={}
 if r.get('finishedAt'):
  assert not r.get('error') and not r.get('failedRuns') and r.get('temporaryContainerStopped')
  break
 if time.monotonic()>deadline:raise RuntimeError('Previous steady cycle did not finish')
 time.sleep(2)
out=ROOT/'output/c6-round5';out.mkdir(exist_ok=True)
for label,args in [('format',['pnpm.cmd','--filter','api','exec','prettier','--write','src/prisma/prisma.service.ts','src/prisma/statement-names.ts','src/prisma/statement-names.spec.ts','test/prepared-statements.integration.ts']),('db-check',[str(ROOT/'services/ai/.venv/Scripts/python.exe'),'output/chuong6-preparation/run_c6_db.py'])]:
 p=subprocess.run(args,cwd=ROOT,capture_output=True,text=True,encoding='utf8',errors='replace',timeout=300)
 (out/(label+'.log')).write_text(p.stdout+'\n'+p.stderr,encoding='utf8');print(label,p.returncode,flush=True)
 if p.returncode:raise RuntimeError(label+' failed')
source=Path(__file__).with_name('round3.py').read_text('utf8')
source=source.replace("OUT=ROOT/'output/c6-round3'","OUT=ROOT/'output/c6-round5'").replace('==177','==184')
source=source.replace("['teachers-atomic10-01','teachers-atomic10-02','teachers-atomic10-03','full-matrix-c6-r3']","['teachers-prepared-steady10-01','teachers-prepared-steady10-02','teachers-prepared-steady10-03','full-matrix-c6-r5']")
source=source.replace("'C6_PROFILE':'1'","'C6_PROFILE':'1','C6_LOAD_PROFILE':'steady'")
exec(compile(source,str(Path(__file__).with_name('round3.py')),'exec'))
