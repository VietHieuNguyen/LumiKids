from pathlib import Path
import os,json,subprocess,time
ROOT=Path(__file__).resolve().parents[2];out=ROOT/'output/c6-round4'
status=ROOT/'output/chuong6-preparation/e2e-local-full-matrix-c6-r4/results.json'
deadline=time.monotonic()+600
while True:
 try:r=json.loads(status.read_text('utf8'))
 except (FileNotFoundError,json.JSONDecodeError):r={}
 if r.get('finishedAt'):
  assert not r.get('error') and not r.get('failedRuns') and r.get('temporaryContainerStopped')
  break
 if time.monotonic()>deadline:raise RuntimeError('Previous cycle did not finish')
 time.sleep(2)
for suffix in ['teachers-steady10-01','teachers-steady10-02','teachers-steady10-03']:
 p=subprocess.run([str(ROOT/'services/ai/.venv/Scripts/python.exe'),'output/chuong6-preparation/run_local_e2e.py'],cwd=ROOT,env={**os.environ,'E2E_RUN_SUFFIX':suffix,'DATABASE_POOL_MAX':'10','C6_PROFILE':'1','C6_LOAD_PROFILE':'steady'},capture_output=True,text=True,encoding='utf8',errors='replace',timeout=360)
 (out/(suffix+'.log')).write_text(p.stdout+'\n'+p.stderr,encoding='utf8')
 folder=status.parent.parent/('e2e-local-'+suffix)
 r=json.loads((folder/'results.json').read_text('utf8'))
 assert p.returncode==0 and not r.get('error') and not r.get('failedRuns') and r.get('temporaryContainerStopped'),suffix
 rows=[json.loads(l) for l in (folder/'k6-teachers.log').read_text('utf8').splitlines() if l.startswith('{')]
 for v in rows:
  assert v['profile']=='steady' and v['requests']['fails']==0 and v['measuredRequests']>0
  assert v['activeVus']['min']==v['activeVus']['max']==v['vus'],v
 low=next(v for v in rows if v['vus']==10);high=next(v for v in rows if v['vus']==50)
 growth=high['latency']['p(95)']/low['latency']['p(95)']-1
 print(suffix,'growth',growth,'passed',growth<=.2,flush=True)
 samples=[]
 for line in (folder/'nestjs.log').read_text('utf8').splitlines():
  if line.startswith('{'):
   try:
    v=json.loads(line)
    if v.get('kind')=='c6-process':samples.append(v)
   except ValueError:pass
 (folder/'process-metrics.json').write_text(json.dumps(samples,indent=2)+'\n',encoding='utf8')
