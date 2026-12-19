from pathlib import Path
import subprocess, shutil, json, os
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/c6-round2'
OUT.mkdir(exist_ok=True)
def run(name,args,timeout=300,env=None):
    p=subprocess.run(args,cwd=ROOT,env=env,capture_output=True,text=True,encoding='utf8',errors='replace',timeout=timeout)
    (OUT/(name+'.log')).write_text(p.stdout+'\n'+p.stderr,encoding='utf8')
    print(name,p.returncode,flush=True)
    if p.returncode: raise RuntimeError(name+' failed')
for name in ['web.log','shared.log','ai-client.log','pytest.xml']:
    shutil.copyfile(ROOT/'output/c6-run'/name,OUT/name)
if os.environ.get('C6_RESUME')!='1':
 run('build',['pnpm.cmd','--filter','api','build'])
 run('unit',['pnpm.cmd','--filter','api','exec','vitest','run','--maxWorkers=2','--coverage',
    '--coverage.include=src/modules/gameplay/**/*.ts','--coverage.include=src/modules/evaluation-profile/**/*.ts','--coverage.include=src/modules/adaptive/**/*.ts',
    '--coverage.thresholds.lines=70','--coverage.reporter=json-summary','--coverage.reporter=html',
    '--coverage.reportsDirectory='+str(OUT/'core'),'--reporter=json','--outputFile='+str(OUT/'unit.json')])
if os.environ.get('C6_SKIP_HTTP')!='1':
 run('http',['pnpm.cmd','--filter','api','exec','vitest','run','--config','vitest.config.e2e.ts','--maxWorkers=1','--reporter=json','--outputFile='+str(OUT/'http.json')])
run('typecheck',['pnpm.cmd','typecheck'])
run('lint',['pnpm.cmd','lint'])
for suffix,pool in [('teachers-joined10-01','10'),('teachers-joined10-02','10'),('catalog-c6-02','10'),('full-matrix-c6-r2','10')]:
    run(suffix,[str(ROOT/'services/ai/.venv/Scripts/python.exe'),'output/chuong6-preparation/run_local_e2e.py'],timeout=360,env={**os.environ,'E2E_RUN_SUFFIX':suffix,'DATABASE_POOL_MAX':pool})
    result=json.loads((ROOT/'output/chuong6-preparation'/('e2e-local-'+suffix)/'results.json').read_text('utf8'))
    assert not result.get('error') and not result.get('failedRuns') and result.get('temporaryContainerStopped')
if os.environ.get('C6_SKIP_HTTP')=='1':
 run('http',['pnpm.cmd','--filter','api','exec','vitest','run','--config','vitest.config.e2e.ts','--maxWorkers=1','--reporter=json','--outputFile='+str(OUT/'http.json')])
