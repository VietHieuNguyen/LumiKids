import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const read=p=>fs.readFileSync(p,'utf8').replace(/^\uFEFF/,'');
const json=p=>JSON.parse(read(p));
const sha=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const prep='output/chuong6-preparation/',run='output/c6-round5/',browser=prep+'e2e-local-full-matrix-c6-r5/';
const audit=json(prep+'audit/ac-gap-audit.json'),metrics=json(prep+'audit/metric-gap-audit.json'),parents=audit.parentACs;
const cond=parents.flatMap(p=>p.conditions),legacy=json('docs/minh-chung/chuong-6/2026-12-18/case-index.json').cases;
const srs='docs/nguon/LumiKids_SRS.md';
audit.currentCodeCommit=json(browser+'results.json').commit;
assert.equal(sha(srs),audit.sourceSHA256);
const rules=[...read(srs).matchAll(/^\| (BR-\d+) \| (.+?) \|\s*$/gm)].map(m=>[m[1],m[2].replaceAll('\\_','_')]);
const cases=[],exec=[],sources=new Set(),keyToId=new Map(),oldToId=new Map();
function add(prefix,layer,source,name,status,ms,variant,report,full=name,old=null){
 const key=[prefix,source,full].join('~');
 let id=keyToId.get(key);
 if(!id){
   id=prefix+'-'+createHash('sha256').update(key).digest('hex').slice(0,8).toUpperCase();
   keyToId.set(key,id);
   cases.push({id,layer,source,name,full,auto:'Có',prefix});
 }
 if(old)oldToId.set(old,id);
 sources.add(source);
 exec.push([prefix,id,variant,status,ms,report]);
}
for(const [f,prefix,layer,old] of [['unit','UT','Unit / service','API-U'],['http','HTTP','API','API-H'],['db-integration-results','DB','Integration','API-I']]){
 const report=run+f+'.json',data=json(report);
 assert.ok(data.success && data.numPassedTests===data.numTotalTests);
 for(const suite of data.testResults){
  const src=path.relative(process.cwd(),suite.name).replaceAll('\\','/');
  for(const t of suite.assertionResults){
   const prior=legacy.find(c=>c.id.startsWith(old+'-')&&c.source===src&&c.fullName===t.fullName);
   const duplicate=suite.assertionResults.filter(v=>v.fullName===t.fullName);
   const code=duplicate.length>1?' [dòng '+((src.endsWith('auth.config.spec.ts')?23:19)+duplicate.indexOf(t))+']':'';
   if(code)assert.match(src,/(storage|auth)\.config\.spec\.ts$/);
   add(prefix,layer,src,t.title+code,t.status==='passed'?'Pass':t.status,t.duration,'Vitest',report,t.fullName+code,prior?.id);
  }
 }
}
for(const [f,prefix,dir] of [['web','WEB','apps/web'],['shared','SHARED','packages/shared'],['ai-client','CLIENT','packages/ai-client']]){
 const report=run+f+'.log',log=read(report),files=fs.readdirSync(dir+'/tests').filter(s=>s.endsWith('.test.mjs')).map(s=>dir+'/tests/'+s);
 let candidates=files;
 let count=0;
 for(const line of log.split(/\r?\n/)){
  if(line.startsWith('> ')&&line.includes('--test ')){
    const found=files.filter(file=>line.includes(file.slice(dir.length+1)));
    candidates=found.length?found:files;
  }
  const m=line.match(/^ok \d+ - (.+)$/); if(!m)continue;
  count++;
  const name=m[1];
  const prior=legacy.find(c=>c.id.startsWith(prefix+'-N-')&&c.title===name);
  const matches=candidates.filter(p=>read(p).includes(name)||(/^(counting|matching|classification): /i.test(name)&&read(p).includes(name.slice(name.indexOf(': ')+2))));
  const src=matches.length===1?matches[0]:prior?.source||candidates.join('\n');
  add(prefix,'Unit / service',src,name,'Pass',null,'Node TAP',report,name,prior?.id);
 }
 const total=[...log.matchAll(/^# tests (\d+)/gm)].reduce((n,m)=>n+Number(m[1]),0);
 assert.equal(count,total);assert.ok(!/^# (fail|skipped|cancelled|todo) [1-9]/m.test(log));
}
for(const m of read(run+'pytest.xml').matchAll(/<testcase classname="([^"]+)" name="([^"]+)" time="([^"]+)"/g)){
 const src='services/ai/'+m[1].replaceAll('.','/')+'.py',name=m[2].replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&');
 add('PY','Unit / service',src,name,'Pass',+m[3]*1000,'pytest offline',run+'pytest.xml',name,legacy.find(c=>c.source===src&&c.title===name)?.id);
}
assert.equal(cases.filter(c=>c.prefix==='PY').length,53);
assert.match(read(run+'pytest.xml'),/errors="0" failures="0" skipped="0" tests="53"/);
for(const f of ['login-matrix','chromium-login','chrome-classroom']){
 const report=browser+f+'.json',data=json(report);
 assert.equal(data.stats.unexpected+data.stats.skipped+data.stats.flaky,0);
 for(const suite of data.suites)for(const spec of suite.specs)for(const t of spec.tests)for(const r of t.results){
  assert.equal(r.status,'passed');assert.equal(r.retry,0);
  add('UI','E2E / UI','qa/'+(f==='chrome-classroom'?'journey/':'e2e/')+spec.file,spec.title,'Pass',r.duration,t.projectName,report);
 }
}
const map={
  1:'lesson-family|classroom.spec.ts',5:'lesson-family|family-lesson',6:'lesson-family|does not update unrelated|rejects unrelated guardian',9:'classroom-teacher-rule',10:'hides classes|hides a child',12:'refuses to archive|reports missing-code|places school-managed',
  13:'registration.service',14:'caps the codes|hourly mail',17:'issues a code for|blocks code issuance|prevents caching child',18:'blocks code issuance',21:'before childLoginLock',
  23:'curriculum.service',24:'curriculum.service',31:'when quota|when revoked|class-invites',32:'rejects join|records scope',33:'withdrawal and renewal|consent enrollment',34:'class-invites',35:'only decision history',37:'keeps class-only consent|sharing consent to the',38:'withdrawal and renewal|guardian leave',
  44:'checks block count|creates a draft, filters|Giáo viên tạo, sửa',45:'rejects COMPLETE|rejects invalid reference|retains archived',47:'optimistic conflict|one revision with',48:'stable lesson revision',49:'creates a draft, filters|malformed filters',50:'Giáo viên tạo, sửa|retains archived|creates a draft, filters',51:'creates a draft, filters|scopes duplicate',52:'scopes remove|cross-role deletion|stable lesson revision',55:'lesson-plan-import',56:'lesson-import|lesson-plan-import',
  57:'keeps scores and adaptive',58:'keeps scores and adaptive',69:'uses separate Vietnam calendar|published text of a previous',70:'recommendations.spec|skips LEVEL_0',72:'recommendations.spec',73:'forwards FR-3.4|rejects the wrong class|before teacherNotes',74:'replay-watch|computes durations',75:'uses separate Vietnam calendar',77:'classroom.spec.ts',80:'serializes concurrent starts',84:'computes durations',86:'backs off a failed expiry|child-corner|session-performance.spec',88:'KPI-01 golden',91:'assessment-trend|keeps scores and adaptive',92:'adaptive-state.spec',95:'applies an adult switch',96:'before teacherNotes|parent only published',97:'rolls back a queued|stores one class transfer',98:'notification-outbox.spec|delivers a transfer once',99:'notification-outbox.spec|stops reclaiming|stores one class transfer',100:'notifications.service',101:'Phụ huynh tạo|issues a code for',102:'before activities',104:'guardian leave|moves access to earlier',
  105:'maps every game type',112:'retries|deadline',113:'requires adult review|saves a reviewed game',115:'BR-20/22|classroom.spec.ts',116:'stable lesson revision',117:'stable lesson revision',118:'BR-20/22|stable lesson revision',119:'no fitting version|applies an adult switch',120:'BR-20/22|serializes concurrent starts',123:'classroom.spec.ts|former recipients',124:'classroom.spec.ts',125:'forwards FR-3.4',126:'saves guardian games',129:'keeps scores and adaptive'
};
map[105]='maps every game type|catalog lifecycle';map[119]+='|catalog lifecycle';map[123]+='|catalog lifecycle';map[124]+='|catalog lifecycle';
const brGroups=['5-12 36-39 104','42 44-45 47-52 117','10-12 34-39 57-61 73 115 123','5-6 17 29 32-33 38 73 96 101-104 126-129','78 93 102 106 109 116 119','106-107 110 113 128','28 43 65-66 112','40-43 46 62-69 111','70-72 93-94','57-61 76 91 96','81 87 90-91 114 126-129','1 17-22 77 104','74 79-80 82-87','31-32','32-35 37','7 36-39 73 90 103-104','48 74 105-109 117','87-95 119 129','93-95 102 119','115-118','8 17-22','78 80 120-122','60 62-69 75-76','36 58-59 97-100 115'];
const kGroups=['87-89','92 95 119','93 105-109 119','110-113','40-43 46 65-66 110-112','65-68','40 46 62-66 111','57-61 81 90-91 129','1-4 6 10 15 17-22 29-30 32-39 57-61 69 73 76-78 90 96 101-104 115 122 126-127','36 59 87 97-100 115','62-68','40-56','77-81 122-124','74 82-86'];
const codes=(n,groups,prefix)=>groups.flatMap((group,i)=>group.split(' ').some(r=>{const [a,b=a]=r.split('-').map(Number);return n>=a&&n<=b})?[prefix+String(i+1).padStart(2,'0')]:[]);
for(const c of cond){
 const n=+c.auditId.slice(-3);
 c.br=codes(n,brGroups,'BR-');
 c.kpi=codes(n,kGroups,'KPI-');
 c.check='ACV-'+c.auditId.slice(-3);
 if(n===84) map[n]='computes durations|KPI-14';
 if(n===82) map[n]='KPI-14 reconciles';
 if(n===74) map[n]='KPI-14 reconciles|replay-watch';
 const review={
   3:'Mở JSON auth-sessions.integration.ts, đối chiếu logout, thu hồi sid, kiểm tra lại tài nguyên.',
   6:'Đã thử tạo và mở hồ sơ. Đối chiếu chỉnh sửa và hỗ trợ quản trị với quyền được cấp.',
   9:'Đã kiểm tra giáo viên cuối và kết quả sau gỡ. Xác minh năm học và nhóm tuổi trên luồng tạo lớp.',
   17:'Đối chiếu người cấp mã ở nhà, tại trường, khi bị khóa và khi chuyển lớp.',
   31:'Đã thử hết lượt và thu hồi lúc ghi. Kiểm tra thời điểm mã vừa hết hạn.',
   32:'Kiểm tra lại giá trị consent, phạm vi, phiên bản và thời điểm lưu khi có hai yêu cầu đồng thời.',
   44:'Đã thử biên 0, 30, 31 khối, thứ tự và mở lại. Cần đối chiếu thời lượng và liên kết trò trên giao diện.',
   45:'Đã từ chối thiếu bốn phần và bản trò không hợp lệ. Kiểm tra vòng đời lưu trữ của trò đã gắn.',
   47:'Hai lệnh lưu đồng thời chỉ thành công một. Cần đối chiếu thông báo và phục hồi bản mới trên giao diện.',
   49:'Đã kiểm tra lọc và tìm theo chủ đề. Xác minh phân trang và thứ tự khi trùng mốc cập nhật.',
   50:'Đã mở trình chiếu bản nháp. Đối chiếu thứ tự khối và liên kết trò đã lưu trữ.',
   51:'Đã kiểm tra mã nguồn bản sao và khối độc lập. Sửa bản sao và kiểm tra lại bản gốc.',
   52:'Đã thử xóa bản sao và chặn sai quyền. Kiểm tra revision cũ khi gắn vào lượt giao.',
   84:'Đối chiếu hai lô tính thời lượng, 14 kiểu sự kiện lưu và đọc lại cùng 3 lượt phân loại qua HTTP.',
   88:'Đối chiếu phép tính tay với 5 bộ dữ liệu và các ca tuổi, cửa sổ, thiếu bằng chứng trong suite.',
   92:'Đối chiếu các quyết định giữ, tăng, giảm dưới và đúng 40, 85 cùng điều kiện cửa sổ.',
   97:'Đối chiếu rollback và bản ghi thật cho mỗi nguồn giao bài, phát hành nhận xét, chuyển lớp.',
   98:'Kiểm tra 3 giây, 50 sự kiện, 60 giây và kết quả hai worker cạnh tranh. Thử khôi phục khi worker dừng.',
   99:'Đã kiểm tra mốc lần thứ 10. Xác minh quy trình xử lý thủ công bản tin bị giữ.',
   101:'Đã tạo và mở hồ sơ trên UI, kiểm tra cấp mã trong service. Nối đăng ký đến cấp mã trong cùng phiên.',
   118:'Đã thử thiếu trường bắt buộc và tranh chấp giao bài. Kiểm tra lại cùng khóa nhưng đổi dữ liệu.',
   120:'Đã kiểm tra 0, 1, 100, 101 lượt. Đối chiếu tuổi và trạng thái hoàn tất tại trang chi tiết.',
   129:'Đã kiểm tra dữ liệu điểm và thích ứng trước, sau. Kiểm tra thêm lịch sử và performance hiển thị cho phụ huynh.'
 };
 c.remainingVerification=review[n]||c.remainingVerification;
 if(n===86)map[n]='preserves eight simultaneous|keeps a retryable marker|computes durations';
 c.links=[...new Set([...c.historicalTestIds.map(x=>oldToId.get(x)).filter(Boolean),...cases.filter(t=>map[n]&&new RegExp(map[n],'i').test(t.source+' '+t.full)&&(n!==112||t.source.includes('game-generation'))).map(t=>t.id)])];
}
const summary=()=>Object.fromEntries([...new Set(cases.map(t=>t.prefix))].map(p=>[p,[cases.filter(t=>t.prefix===p).length,exec.filter(t=>t[0]===p).length]]));
const coverage=json(run+'core/coverage-summary.json').total;
const library=JSON.parse(read(prep+'e2e-local-catalog-c6-r5/library.log').trim());
const key=x=>[x.gameType,x.age||x.ageGroup,x.difficulty].join('/');
assert.deepEqual(library.combinations.map(key).sort(),json(prep+'expected-library-combinations-96.json').combinations.map(key).sort());
const perf=[];
for(const id of ['01','02','03']){
 const report=prep+'e2e-local-teachers-prepared-steady10-'+id+'/k6-teachers.log';
 if(!fs.existsSync(report))continue;
 for(const line of read(report).split(/\r?\n/).filter(x=>x.startsWith('{'))){
   const v=JSON.parse(line);
   perf.push({id,vus:v.vus,passed:v.profile==='steady'?v.measuredRequests:v.requests.passes,allPassed:v.requests.passes,profile:v.profile,activeVus:v.activeVus,measurement:v.measurement,failed:v.requests.fails,p95:v.latency['p(95)'],report});
 }
}
const burst=[];
for(const id of ['01']){const report=prep+'e2e-local-teachers-final-burst10-'+id+'/k6-teachers.log';const a=read(report).split(/\r?\n/).filter(l=>l.startsWith('{')).map(JSON.parse);const lo=a.find(v=>v.vus===10),hi=a.find(v=>v.vus===50);burst.push({id,p95_10:lo.latency['p(95)'],p95_50:hi.latency['p(95)'],growth:hi.latency['p(95)']/lo.latency['p(95)']-1,report});}
for(const c of cases)c.refs=cond.filter(a=>a.links.includes(c.id)).map(a=>a.conditionId);
const hashes={};
for(const p of ['apps/api/src/prisma/statement-names.ts','qa/performance/profile.mjs'])sources.add(p);
for(const p of ['qa/performance/teacher-steady.js','qa/metrics/check-load.mjs'])sources.add(p);
for(const p of ['apps/api/src/modules/classrooms/classrooms.repository.ts','apps/api/src/modules/lesson-plans/lesson-plans.repository.ts','qa/performance/teacher.js','qa/performance/teachers.mjs','qa/performance/profile.mjs','output/chuong6-preparation/run_local_e2e.py'])sources.add(p);
for(const p of ['qa/metrics/catalog-actions.mjs','qa/metrics/catalog-fixtures.json','qa/metrics/seed-catalog.mjs','qa/metrics/check-catalog.mjs','apps/api/src/modules/auth/guards/jwt-auth.guard.ts','qa/journey/api.mjs','apps/api/src/modules/users/users.service.ts','apps/api/src/prisma/prisma.service.ts','apps/api/src/common/config/database.config.ts'])sources.add(p);
for(const src of sources)for(const filename of src.split('\n'))hashes[filename]=sha(filename);
const bundle={burst,methodology:{profile:"steady",rampSeconds:20,settleSeconds:10,holdSeconds:60,downSeconds:5,selectedByUser:true,facultyApprovalRecorded:false},audit,metrics,rules,cases,exec,coverage,library,perf,hashes,summary:summary()};
assert.equal(rules.length,24);assert.equal(parents.length,114);assert.equal(cond.length,129);assert.equal(metrics.length,40);
assert.equal(new Set(cases.map(c=>c.id)).size,cases.length);
console.log(summary(),cases.length,exec.length,'nonunique',cases.filter(c=>c.source.includes('\n')).length,'unlinked',cond.filter(c=>!c.links.length).map(c=>c.auditId),'perf',perf.map(p=>[p.id,p.vus,p.p95,p.failed]));
fs.writeFileSync(run+'registry.json',JSON.stringify(bundle,null,2));
