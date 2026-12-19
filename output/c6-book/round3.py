from pathlib import Path
import subprocess, shutil, json, os
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/c6-round3';OUT.mkdir(exist_ok=True)
def run(name,args,timeout=300,env=None):
 p=subprocess.run(args,cwd=ROOT,env=env,capture_output=True,text=True,encoding='utf8',errors='replace',timeout=timeout)
 (OUT/(name+'.log')).write_text(p.stdout+'\n'+p.stderr,encoding='utf8')
 print(name,p.returncode,flush=True)
 if p.returncode:raise RuntimeError(name+' failed')
for name in ['web.log','shared.log','ai-client.log','pytest.xml','db-attempt1.json']:
 shutil.copyfile(ROOT/'output/c6-round2'/name,OUT/name)
run('build',['pnpm.cmd','--filter','api','build'])
run('unit',['pnpm.cmd','--filter','api','exec','vitest','run','--maxWorkers=2','--coverage','--coverage.include=src/modules/gameplay/**/*.ts','--coverage.include=src/modules/evaluation-profile/**/*.ts','--coverage.include=src/modules/adaptive/**/*.ts','--coverage.thresholds.lines=70','--coverage.reporter=json-summary','--coverage.reporter=html','--coverage.reportsDirectory='+str(OUT/'core'),'--reporter=json','--outputFile='+str(OUT/'unit.json')])
run('http',['pnpm.cmd','--filter','api','exec','vitest','run','--config','vitest.config.e2e.ts','--maxWorkers=1','--reporter=json','--outputFile='+str(OUT/'http.json')])
run('typecheck',['pnpm.cmd','typecheck']);run('lint',['pnpm.cmd','lint'])
db=sorted((ROOT/'output').glob('c6-db-*'),reverse=True)[0]
ready=json.loads((db/'readiness.json').read_text('utf8'))
counts=ready['checks']['postgres']['runnerCounts']
assert counts['success'] and counts['numPassedTests']==counts['numTotalTests']==177 and ready['checks']['postgres']['temporaryContainerStopped']
for name in ['db-integration-results.json','readiness.json']:shutil.copyfile(db/name,OUT/name)
for suffix in ['teachers-atomic10-01','teachers-atomic10-02','teachers-atomic10-03','full-matrix-c6-r3']:
 run(suffix,[str(ROOT/'services/ai/.venv/Scripts/python.exe'),'output/chuong6-preparation/run_local_e2e.py'],timeout=360,env={**os.environ,'E2E_RUN_SUFFIX':suffix,'DATABASE_POOL_MAX':'10','C6_PROFILE':'1'})
 folder=ROOT/'output/chuong6-preparation'/('e2e-local-'+suffix)
 r=json.loads((folder/'results.json').read_text('utf8'))
 assert not r.get('error') and not r.get('failedRuns') and r['temporaryContainerStopped']
 samples=[]
 for line in (folder/'nestjs.log').read_text('utf8').splitlines():
  if line.startswith('{'):
   try:
    v=json.loads(line)
    if v.get('kind')=='c6-process':samples.append(v)
   except ValueError:pass
 (folder/'process-metrics.json').write_text(json.dumps(samples,indent=2)+'\n',encoding='utf8')
