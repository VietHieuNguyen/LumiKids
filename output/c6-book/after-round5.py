from pathlib import Path
import os,json,subprocess,time
ROOT=Path(__file__).resolve().parents[2];out=ROOT/'output/c6-round5'
status=ROOT/'output/chuong6-preparation/e2e-local-full-matrix-c6-r5/results.json'
deadline=time.monotonic()+2400
while True:
 try:r=json.loads(status.read_text('utf8'))
 except (FileNotFoundError,json.JSONDecodeError):r={}
 if r.get('finishedAt'):
  assert not r.get('error') and not r.get('failedRuns') and r.get('temporaryContainerStopped')
  break
 if time.monotonic()>deadline:raise RuntimeError('Validation cycle did not finish')
 time.sleep(2)
for suffix,extra in [('teachers-final-burst10-01',{}),('catalog-c6-r5',{}),('db-probe-empty-final-01',{'C6_COMPLEX_PROBE':'1','C6_EMPTY_PLAN':'1'})]:
 env={**os.environ,'E2E_RUN_SUFFIX':suffix,'DATABASE_POOL_MAX':'10','C6_PROFILE':'1','C6_LOAD_PROFILE':'abrupt',**extra}
 p=subprocess.run([str(ROOT/'services/ai/.venv/Scripts/python.exe'),'output/chuong6-preparation/run_local_e2e.py'],cwd=ROOT,env=env,capture_output=True,text=True,encoding='utf8',errors='replace',timeout=360)
 (out/(suffix+'.log')).write_text(p.stdout+'\n'+p.stderr,encoding='utf8')
 folder=status.parent.parent/('e2e-local-'+suffix);r=json.loads((folder/'results.json').read_text('utf8'))
 assert p.returncode==0 and not r.get('error') and not r.get('failedRuns') and r.get('temporaryContainerStopped'),suffix
 print(suffix,'complete',flush=True)
