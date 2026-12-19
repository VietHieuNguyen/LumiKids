"""Local readiness checks. Never print configuration values or raw provider exceptions."""
from pathlib import Path
import os,sys,json,subprocess,time,uuid,importlib,hashlib,socket
from datetime import datetime

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output'/('c6-db-'+datetime.now().strftime('%Y%m%d-%H%M%S'))
OUT.mkdir(exist_ok=False)
print(OUT)
sys.path.insert(0,str(ROOT/'services/ai'))
from dotenv import dotenv_values

report={'startedAt':datetime.now().astimezone().isoformat(),'checks':{},'scope':'Local preflight, not final acceptance/AI KPI benchmark'}
def save():
 (OUT/'readiness.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
def run(args,cwd=ROOT,env=None,timeout=90):
 return subprocess.run(args,cwd=cwd,env=env,capture_output=True,text=True,encoding='utf-8',errors='replace',timeout=timeout)
api={}
for p in [ROOT/'apps/api/.env',ROOT/'apps/api/.env.development']:
 if p.exists():api.update(dotenv_values(p))
for k in ['AI_SERVICE_URL','AI_SERVICE_TOKEN','TEST_DATABASE_URL']:
 if os.environ.get(k):api[k]=os.environ[k]
testurl=api.get('TEST_DATABASE_URL') or ''
from urllib.parse import urlsplit,unquote
try:
 parsed=urlsplit(testurl)
 safe=parsed.hostname in ['localhost','127.0.0.1','::1'] and unquote(parsed.path).endswith('_test')
except Exception:safe=False
report['checks']['testDatabaseConfig']={'configured':bool(testurl),'passesLocalTestNameGuard':safe,'existingDatabaseTouched':False}
report['checks']['runtime']={}
for name,args in [('node',['node','--version']),('pnpm',['pnpm.cmd','--version'])]:
 r=run(args);report['checks']['runtime'][name]={'exitCode':r.returncode,'version':r.stdout.strip()}

# Verify package resolution, not just presence of browser executables.
r=run(['node','--input-type=module','-e',"import {createRequire} from 'node:module';const r=createRequire(process.cwd()+'/package.json');try{const p=r('@playwright/test');console.log(JSON.stringify({available:true,chromiumExecutable:p.chromium.executablePath()}))}catch{console.log(JSON.stringify({available:false}))}"])
try:report['checks']['playwrightPackage']=json.loads(r.stdout.strip())
except Exception:report['checks']['playwrightPackage']={'available':False,'probeExit':r.returncode}
if report['checks']['playwrightPackage'].get('available'):
 r=run(['node','--input-type=module','-e',"import {createRequire} from 'node:module';const r=createRequire(process.cwd()+'/package.json');const {chromium}=r('@playwright/test');try{const b=await chromium.launch({headless:true});const p=await b.newPage();await p.setContent('<title>LumiKids preflight</title>');console.log(JSON.stringify({launched:true,title:await p.title()}));await b.close()}catch{console.log(JSON.stringify({launched:false}))}"])
 try:report['checks']['browserLaunch']=json.loads(r.stdout.strip())
 except Exception:report['checks']['browserLaunch']={'launched':False}
save()

# A temporary PostgreSQL container: only an existing image, no external pull/volume.
name='lumikids-preflight-'+uuid.uuid4().hex[:10]
password=uuid.uuid4().hex
container=None
try:
 r=run(['docker','run','--pull=never','--rm','-d','--name',name,'-p','127.0.0.1::5432','--tmpfs','/var/lib/postgresql/data','-e','POSTGRES_DB=lumikids_preflight_test','-e','POSTGRES_PASSWORD='+password,'postgres:16'])
 if r.returncode:report['checks']['postgres']={'containerStarted':False,'exitCode':r.returncode}
 else:
  container=name
  for _ in range(30):
   ready=run(['docker','exec',name,'pg_isready','-U','postgres','-d','lumikids_preflight_test'])
   if ready.returncode==0:break
   time.sleep(0.5)
  port=run(['docker','port',name,'5432/tcp']).stdout.strip().rsplit(':',1)[-1]
  assert port.isdigit()
  url=f'postgresql://postgres:{password}@127.0.0.1:{port}/lumikids_preflight_test'
  env={**os.environ,'DATABASE_URL':url,'TEST_DATABASE_URL':url,'NODE_ENV':'test','PYTHONIOENCODING':'utf-8'}
  # Output from Prisma is retained only after removing the generated connection string/password.
  migration=run(['pnpm.cmd','--filter','api','exec','prisma','migrate','deploy'],env=env)
  log=(migration.stdout+'\n'+migration.stderr).replace(url,'<isolated-test-db>').replace(password,'<redacted>')
  (OUT/'postgres-migrations.log').write_text(log,encoding='utf-8')
  report['checks']['postgres']={'containerStarted':True,'pgIsReady':ready.returncode==0,'migrationExit':migration.returncode,'isolatedDatabase':True}
  save()
  if migration.returncode==0:
   target=OUT/'db-integration-results.json'
   result=run(['pnpm.cmd','--filter','api','exec','vitest','run','--config','vitest.config.integration.ts','--reporter=json','--outputFile='+str(target)],env=env,timeout=180)
   # Test output is synthetic fixture output; still scrub generated credentials.
   (OUT/'db-integration.log').write_text((result.stdout+'\n'+result.stderr).replace(url,'<isolated-test-db>').replace(password,'<redacted>'),encoding='utf-8')
   report['checks']['postgres']['integrationExit']=result.returncode
   if target.exists():
    data=json.loads(target.read_text(encoding='utf-8-sig'))
    report['checks']['postgres']['runnerCounts']={k:data.get(k) for k in ['numTotalTests','numPassedTests','numFailedTests','numPendingTests','success']}
except Exception as error:
 report['checks']['postgresError']={'type':type(error).__name__}
finally:
 if container:
  stopped=run(['docker','stop',container],timeout=45)
  report['checks'].setdefault('postgres',{})['temporaryContainerStopped']=stopped.returncode==0
 save()

assert report['checks'].get('postgres',{}).get('integrationExit')==0
assert report['checks']['postgres']['temporaryContainerStopped']
counts=report['checks']['postgres']['runnerCounts']
assert counts['success'] and counts['numTotalTests']>0 and counts['numTotalTests']==counts['numPassedTests']

