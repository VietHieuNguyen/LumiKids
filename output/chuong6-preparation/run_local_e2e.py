"""Run existing browser suites with disposable PostgreSQL and isolated service processes."""
from pathlib import Path
from datetime import datetime
import os,subprocess,time,json,uuid,base64,socket,urllib.request,shutil
import re,hashlib

ROOT=Path(__file__).resolve().parents[2]
suffix=os.environ.get('E2E_RUN_SUFFIX','')
assert re.fullmatch(r'[a-z0-9-]*',suffix)
OUT=Path(__file__).resolve().parent/('e2e-local'+('-'+suffix if suffix else ''))
OUT.mkdir(exist_ok=True)
if (OUT/'results.json').exists():
 raise RuntimeError('Run already exists; choose a new E2E_RUN_SUFFIX to preserve evidence')
report={'startedAt':datetime.now().astimezone().isoformat(),'runs':[],
        'scope':'Existing login and CLOCK_TIME classroom journey only; not all 114 AC or AI KPIs',
        'commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip()}
report['testSourceHashes']={p:hashlib.sha256((ROOT/p).read_bytes()).hexdigest() for p in ['qa/e2e/login.spec.ts','qa/journey/classroom.spec.ts','playwright.config.ts']}
runtime_files=['apps/api/dist/app.module.js','apps/api/dist/common/http/configure-http.js','apps/api/dist/modules/users/users.service.js','apps/api/dist/modules/auth/guards/jwt-auth.guard.js','apps/api/dist/modules/classrooms/classrooms.repository.js','apps/api/dist/modules/lesson-plans/lesson-plans.repository.js','apps/api/dist/prisma/prisma.service.js','apps/api/dist/prisma/statement-names.js','qa/journey/api.mjs','qa/performance/profile.mjs','qa/performance/teacher.js','qa/performance/teacher-steady.js','qa/performance/teachers.mjs']
report['runtimeSourceHashes']={}
for relative in runtime_files:
 source=ROOT/relative
 if not source.is_file():continue
 report['runtimeSourceHashes'][relative]=hashlib.sha256(source.read_bytes()).hexdigest()
 snapshot=OUT/'runtime-snapshot'/relative
 snapshot.parent.mkdir(parents=True,exist_ok=True)
 shutil.copyfile(source,snapshot)
secrets=[]; processes=[]; handles=[];container=None
def save(): (OUT/'results.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
def clean(text):
 for value in secrets:
  text=text.replace(value,'<redacted-fixture-secret>')
 return text
def run(name,args,cwd=ROOT,env=None,timeout=180):
 start=datetime.now().astimezone().isoformat()
 r=subprocess.run(args,cwd=cwd,env=env,capture_output=True,text=True,encoding='utf-8',errors='replace',timeout=timeout,creationflags=subprocess.CREATE_NO_WINDOW)
 (OUT/(name+'.log')).write_text(clean(r.stdout+'\n'+r.stderr),encoding='utf-8')
 report['runs'].append({'name':name,'command':args,'cwd':str(cwd),'startedAt':start,'finishedAt':datetime.now().astimezone().isoformat(),'exitCode':r.returncode})
 save()
 if r.returncode: raise RuntimeError(name+' failed; see sanitized log')
 return r
def start(name,args,env,cwd=ROOT):
 f=(OUT/(name+'.log')).open('w',encoding='utf-8');handles.append(f)
 p=subprocess.Popen(args,cwd=cwd,env=env,stdout=f,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
 processes.append((name,p));return p
def wait_http(url,process,seconds=80):
 stop=time.monotonic()+seconds
 opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
 while time.monotonic()<stop:
  if process.poll() is not None:raise RuntimeError('Service stopped before ready')
  try:
   with opener.open(url,timeout=2) as r:
    if r.status==200:return
  except Exception:pass
  time.sleep(.5)
 raise RuntimeError('Local HTTP readiness timed out')

try:
 for port in [3415,4415,8000]:
  s=socket.socket()
  try:s.bind(('127.0.0.1',port))
  finally:s.close()
 env=dict(os.environ)
 for key in ['SEED_TEACHER_PASSWORD','SEED_ADMIN_PASSWORD','SEED_CHILD_PASSWORD','SEED_GUARDIAN_PASSWORD','JWT_ACCESS_SECRET','CHILD_LOGIN_CODE_SECRET','AI_SERVICE_TOKEN']:
  env[key]=uuid.uuid4().hex+uuid.uuid4().hex;secrets.append(env[key])
 env['CHILD_DATA_KEY']=base64.b64encode(os.urandom(32)).decode();secrets.append(env['CHILD_DATA_KEY'])
 env.update(NODE_ENV='test',APP_MODE='standard',PORT='4415',AUTH_ALLOWED_ORIGINS='http://127.0.0.1:3415',AUTH_COOKIE_SECURE='false',
            NEXT_PUBLIC_API_URL='http://127.0.0.1:4415',AI_SERVICE_URL='http://127.0.0.1:8000',
            EMAIL_HOST='127.0.0.1',S3_ACCESS_KEY='test',S3_SECRET_KEY='test',S3_ENDPOINT='http://127.0.0.1:4499',S3_BUCKET='lumikids-test',S3_REGION='us-east-1')
 name='lumikids-e2e-'+uuid.uuid4().hex[:10];password=uuid.uuid4().hex;secrets.append(password)
 # Do not retain secret-bearing docker arguments in command metadata.
 r=subprocess.run(['docker','run','--pull=never','--rm','-d','--name',name,'-p','127.0.0.1::5432','--tmpfs','/var/lib/postgresql/data','-e','POSTGRES_DB=lumikids_db','-e','POSTGRES_PASSWORD='+password,'postgres:16'],capture_output=True,text=True,creationflags=subprocess.CREATE_NO_WINDOW)
 if r.returncode:raise RuntimeError('Temporary PostgreSQL failed to start')
 container=name
 for _ in range(40):
  r=subprocess.run(['docker','exec',name,'pg_isready','-U','postgres','-d','lumikids_db'],capture_output=True,creationflags=subprocess.CREATE_NO_WINDOW)
  if r.returncode==0:break
  time.sleep(.5)
 port=subprocess.check_output(['docker','port',name,'5432/tcp'],text=True).strip().rsplit(':',1)[-1]
 assert port.isdigit() and port!='5432'
 env['DATABASE_URL']=f'postgresql://postgres:{password}@127.0.0.1:{port}/lumikids_db';secrets.append(env['DATABASE_URL'])
 env.pop('TEST_DATABASE_URL',None)
 run('migration',['pnpm.cmd','--filter','api','exec','prisma','migrate','deploy'],env=env)
 run('seed-accounts',['node','dist/modules/auth/seed-development.js'],cwd=ROOT/'apps/api',env=env)
 run('seed-classroom',['node','qa/journey/seed.mjs'],env=env)
 if suffix.startswith('catalog-'):
  run('seed-catalog',['node','qa/metrics/seed-catalog.mjs'],env={**env,'DISPOSABLE_C6':'1'})
  run('library',['node','qa/metrics/library.mjs'],env={**env,'DISPOSABLE_C6':'1'})
 if 'c6-' in suffix:
  report['scope']='Local login, classroom, lesson and family, seeded test catalog only'
  report['testSourceHashes'].update({str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in (ROOT/'qa/journey').glob('*.spec.ts')})
  run('library',['node','qa/metrics/library.mjs'],env={**env,'DISPOSABLE_C6':'1'})
 ai_env={**env,'NODE_ENV':'development'}
 ai=start('fastapi',[str(ROOT/'services/ai/.venv/Scripts/python.exe'),'-m','uvicorn','app.main:app','--app-dir',str(ROOT/'services/ai'),'--host','127.0.0.1','--port','8000','--log-level','warning'],ai_env)
 wait_http('http://127.0.0.1:8000/health',ai)
 api=start('nestjs',['node','../../qa/journey/api.mjs'],env,cwd=ROOT/'apps/api')
 wait_http('http://127.0.0.1:4415/api/v1',api)
 report['servicesReady']={'fastapi':True,'nestjs':True,'web':'Managed by original Playwright webServer config per run','isolatedDB':True};save()
 schedule=[('chrome-classroom-diagnostic','chrome',True)] if suffix.startswith('diagnostic') else [('chrome-login','chrome',False),('edge-login','msedge',False),('chrome-classroom','chrome',True)]
 if suffix.startswith('diagnostic-combined'): schedule=[('chrome-login','chrome',False),('edge-login','msedge',False),('chrome-classroom-diagnostic','chrome',True)]
 if suffix.startswith('full-matrix'): schedule=[('login-matrix','chrome',False),('chromium-login',None,False),('chrome-classroom','chrome',True)]
 if suffix.startswith('classroom-fresh'): schedule=[('chrome-classroom','chrome',True)]
 if suffix.startswith('performance'):
  schedule=[]
  report['scope']='Local k6. Three read endpoints, shared synthetic teacher'
  for vus in [1,10,50]:
   try:run('k6-'+str(vus),['k6','run','--quiet','qa/performance/teacher.js'],env={**env,'VUS':str(vus),'K6_NO_USAGE_REPORT':'true'})
   except RuntimeError:
    report.setdefault('failedRuns',[]).append(str(vus))
    if vus==1:break
 if suffix.startswith('teachers-'):
  schedule=[]
  report['scope']='k6 local, distinct seeded teachers, 3 GETs, auth outside timing'
  run('k6-teachers',['node','qa/performance/teachers.mjs'],env={**env,'DISPOSABLE_C6':'1'},timeout=260)
 if suffix.startswith('catalog-'): schedule=[]
 if suffix.startswith('db-probe-'):
  schedule=[]
  run('db-probe',['node','qa/performance/db-probe.mjs'],env={**env,'DISPOSABLE_C6':'1'})
 for label,channel,journey in schedule:
  report_json=OUT/(label+'.json')
  testenv={**env,'CI':'1','PLAYWRIGHT_CHANNEL':channel,'LUMI_JOURNEY':'1' if journey else '0',
           'PLAYWRIGHT_MATRIX':'0','PLAYWRIGHT_JSON_OUTPUT_NAME':str(report_json),'PLAYWRIGHT_HTML_OUTPUT_DIR':str(OUT/(label+'-html'))}
  if label=='login-matrix':testenv['PLAYWRIGHT_MATRIX']='1'
  if channel is None:testenv.pop('PLAYWRIGHT_CHANNEL',None)
  testenv.pop('NODE_ENV',None) # Next start uses its production default; build already uses test API URL.
  config='output/chuong6-preparation/diagnostic/diagnostic.config.cjs' if suffix.startswith('diagnostic') and journey else 'playwright.config.ts'
  try:run(label,['pnpm.cmd','exec','playwright','test','--config='+config,'--reporter=list,json,html','--output='+str(OUT/(label+'-artifacts'))],env=testenv,timeout=240)
  except RuntimeError:
   report.setdefault('failedRuns',[]).append(label);save()
  if report_json.exists():
   data=json.loads(report_json.read_text(encoding='utf-8'))
   report.setdefault('browserResults',[]).append({'run':label,'channel':channel,'stats':data.get('stats',{})});save()
except Exception as error:
 report['error']={'type':type(error).__name__,'message':clean(str(error))}
finally:
 for name,p in reversed(processes):
  if p.poll() is None:
   subprocess.run(['taskkill','/PID',str(p.pid),'/T','/F'],capture_output=True,creationflags=subprocess.CREATE_NO_WINDOW)
   try:p.wait(timeout=15)
   except subprocess.TimeoutExpired:pass
 for f in handles:f.close()
 if container:
  r=subprocess.run(['docker','stop',container],capture_output=True,timeout=45,creationflags=subprocess.CREATE_NO_WINDOW)
  report['temporaryContainerStopped']=r.returncode==0
 for p in OUT.glob('*.log'):
  p.write_text(clean(p.read_text(encoding='utf-8',errors='replace')),encoding='utf-8')
 report['finishedAt']=datetime.now().astimezone().isoformat();save()
print(json.dumps(report,ensure_ascii=False,indent=2))
