import fs from 'node:fs';
import assert from 'node:assert/strict';
const j=JSON.parse(fs.readFileSync('output/c6-round5/registry.json','utf8'));
const {audit,metrics,rules,cases,exec,coverage,library,perf,burst}=j;
const parents=audit.parentACs,conditions=parents.flatMap(p=>p.conditions);
const rows=[],format=[],forms=[];
export {rows,format,forms};
const table=(title,details,header,width,body,height=48)=>rows.push({title,details,header:header.split('|'),width,body,height});
const src='output/c6-round5/',prep='output/chuong6-preparation/';
const evidence=prep+'e2e-local-full-matrix-c6-r5/';
const content=x=>x.replaceAll('\\_','_').replaceAll('**','');
const count=(p)=>cases.filter(p).length;
const plans=[
['P01','Ngày 1','Chốt phạm vi','SRS-114AC-2026-12-19. 16 nhóm chức năng, 28 yêu cầu, 114 AC và 129 điều kiện.','Đối chiếu bản cam kết, không bỏ phần ghép.','Đã đối chiếu',audit.sourceSHA256],
['P02','Ngày 1–2','Môi trường','Windows, Node 22.20, pnpm 10.34.9, Python 3.12, PostgreSQL 16 tạm.','Build được. Chỉ dùng dữ liệu giả, DB trên loopback.','Đã chạy',src+'build.log, readiness.json'],
['P03','Ngày 2–4','Unit và service','Vitest, node:test, pytest. Dùng mô phỏng ở biên dịch vụ.','Tính điểm, phân quyền, gửi lại, biên 40 và 85. Độ phủ dòng lõi ≥70%.','Đã chạy',src+'core/coverage-summary.json'],
['P04','Ngày 3–4','API và tích hợp','NestJS, Supertest và Prisma. Tách HTTP có mock với PostgreSQL thật.','Xác thực, quyền, phiên bản, tranh chấp cập nhật và rollback.','Đã chạy',src+'http.json, db-integration-results.json'],
['P05','Ngày 4–6','Trình duyệt','Playwright 1.56.1, Chrome, Edge, Firefox và Chromium.','Đăng nhập, giao bài, xem kết quả, giáo án và gia đình. Cần thêm hành trình cho kho trò.','Một phần',evidence+'results.json'],
['P06','Ngày 5–7','Hiệu năng','k6, mỗi tài khoản giáo viên có một phiên. Đọc lớp, giáo án và cài đặt.','10 và 50 VU, 60 giây mỗi mức, nghỉ 1 giây. p95 ≤2 giây, tăng ≤20%.','Chưa đạt',prep+'e2e-local-teachers-02/k6-teachers.log'],
['P07','Ngày 5–7','AI','Chỉ dùng pytest và dịch vụ mô phỏng. Không gọi nhà cung cấp.','Tách dữ liệu thật về thời gian, độ hợp lệ, hậu kiểm, định danh và độ ổn định.','Chưa đo','KPI-04 đến KPI-07, TECH-04'],
['P08','Ngày 5–8','Thực nghiệm','Giáo viên, phụ huynh và quan sát trẻ theo kế hoạch thực nghiệm.','Biên bản ẩn danh, thời gian theo cặp, SUS và vòng cải tiến.','Ngoài đợt này','docs/BIEU_MAU_THUC_NGHIEM_CHUONG_8.md'],
['P09','Ngày 1–10','Vận hành','Staging, TLS, log uptime và lịch sử triển khai.','Cần cửa sổ 14 ngày. Đợt 10 ngày cần thêm log có trước hoặc kéo dài quan sát.','Chưa có','TECH-03, TECH-05, TECH-12'],
['P10','Ngày 8–9','Nghiệm thu','Nhóm kiểm thử đối chiếu từng ACV với mã ca và minh chứng. Người duyệt ghi quyết định.','Đủ điều kiện con và biên bản. Không suy ra nghiệm thu từ tên ca.','Chờ duyệt','Traceability Matrix, Requirements'],
['P11','Ngày 9–10','Chốt TC2.5','Ít nhất 4 tầng, tự động ≥70%, độ phủ ≥70%, CI cuối 100%, không còn Critical hoặc Blocker.','Chốt phiên bản, đối chiếu tracker và báo cáo âm, biên.','Chưa chốt','docs/Rubric.md và .github/workflows/ci.yml'],
['P12','19/12/2026','Phiên bản local','Nhánh dev có thay đổi chưa commit. Cột đường dẫn tính từ thư mục gốc dự án.','Đối chiếu mã băm của từng tệp và đầu ra gốc khi tái lập.','Đã lưu',audit.codeCommit],
];
table('Kế hoạch kiểm thử LumiKids','Chương 6. Lịch 10 ngày và tiến độ kiểm thử trên máy cục bộ ngày 19/12/2026','Mã|Thời gian|Công việc|Phạm vi và dữ liệu|Điều kiện hoàn tất|Tiến độ|Nguồn đối chiếu',[84,118,160,325,330,137,278],plans,78);
const planTests=conditions.map(c=>({id:c.check,auto:'Chưa',layer:'Nghiệm thu',name:c.remainingVerification,source:c.source,full:content(c.originalText),refs:[c.conditionId],prefix:'ACV'}));
for(const [i,type] of [...new Set(library.combinations.map(x=>x.gameType))].entries()){
 planTests.push({id:'GAME-'+String(i+1).padStart(2,'0'),layer:'E2E / UI',auto:'Chưa',name:type+' | Tạo, xem trước, lưu, giao, chơi, mở kết quả',full:'Trò đúng phiên bản và người nhận. Hoàn thành được ghi nhận. Đối chiếu lượt chơi, nhật ký và kết quả.',source:'qa/journey/seed.mjs',refs:['FR-5.1/AC-02','FR-5.3/AC-01','FR-5.4/AC-01'],prefix:'GAME'});
}
for(const id of ['KPI-04','KPI-05','KPI-06','KPI-07','KPI-11','KPI-12','KPI-13','TECH-03','TECH-04','TECH-05','TECH-06','TECH-07','TECH-14','TECH-15','TC22-05']){
 const m=metrics.find(x=>x.id===id);
 planTests.push({id:'OBS-'+id,auto:'Chưa',layer:'Thực nghiệm',name:m.definition,full:m.commitmentTarget+' — '+m.evidenceNeeded,source:m.evidenceProtocol,prefix:'OBS',refs:[id]});
}
const performanceTests=[['LOAD-01','Độ trễ API tại 50 VU','Mọi yêu cầu thành công và p95 ≤2.000 ms.'],['LOAD-02','So sánh 10 và 50 VU','Mức tăng tương đối của p95 ≤20%.']].map(([id,name,full],i)=>({id,name,full,layer:'Phi chức năng',prefix:'K6',auto:'Có',source:'qa/performance/teacher-steady.js',refs:['TECH-0'+(i+1)]}));
const series=perf.filter(p=>p.vus===50).map(v=>({v,base:perf.find(p=>p.id===v.id&&p.vus===10)}));
assert.equal(series.length,3);
const slowest=series.reduce((a,b)=>a.v.p95>b.v.p95?a:b);
const worstGrowth=series.reduce((a,b)=>a.v.p95/a.base.p95>b.v.p95/b.base.p95?a:b);
for(const {v,base} of series){
 for(const [idx,t] of performanceTests.entries()){
  const ok=idx===0?v.p95<=2000&&!v.failed:v.p95/base.p95<=1.2&&!v.failed&&!base.failed;
  exec.push(['K6-'+v.id,t.id,idx?'10 và 50 VU':'50 VU',ok?'Pass':'Fail',null,v.report]);
 }
}
const all=[...cases,...performanceTests,...planTests],end=all.length+5,exe=exec.length+5;
const formula=(i,cell,expr,fmt)=>{forms.push([i,cell,expr]);if(fmt)format.push([i,cell,fmt]);};
const rate='0.00%',ms='0.00" ms"';
const unitCount=count(c=>c.layer==='Unit / service');
const tails={
 'KPI-01':['Đạt trên mẫu','5 ca từ CE đến CDP, tuổi 3–4. Mỗi ca gồm 8 chỉ số, mức 0, 40, 60, 85 hoặc 100.','assessment-profile.spec.ts',5,5],
 'KPI-02':['Đạt trên mẫu','13 ca quyết định ADAPT-1, gồm biên 40, 85, mức sàn, trần và cửa sổ.','adaptive-state.spec.ts',13,13],
 'KPI-03':['Đạt trên mẫu','96 tổ hợp dữ liệu giả hợp lệ. Chưa duyệt tính phù hợp sư phạm hoặc kho staging.',prep+'e2e-local-catalog-c6-r5/library.log',library.covered,96],
 'KPI-07':['Một phần','Có kiểm tra hợp đồng offline. Thiếu tập payload đầu ra đủ ba nghiệp vụ.',src+'pytest.xml'],
 'KPI-08':['Đạt trên mẫu','Không đổi CE, CS, SS, CDP và ADAPT trong một chuỗi có lượt LIBRARY đối chứng, trò FAMILY và sửa nháp.','assessment-profile.integration.ts',0,1],
 'KPI-09':['Một phần','Kiểm tra 401, 403 và quyền hợp lệ với hai route. Cần ma trận tài nguyên và vai trò đầy đủ.','family-lesson.e2e-spec.ts'],
 'KPI-10':['Một phần','Đã kiểm tra cập nhật, tranh chấp, gửi lại và chống trùng. Chưa thống kê toàn bộ người nhận.',src+'db-integration-results.json'],
 'KPI-14':['Đạt trên mẫu','96 lượt qua HTTP cho 11 loại trò, hoàn thành và chống gửi trùng. Thêm 3 ca phân loại có thử lại và 14 ca lưu trữ.','assessment-profile.integration.ts',99,99],
 'TC1-02':['Chưa đo','Chương 1 còn để tên giải pháp A, B, C.','docs/BAO_CAO_CHUONG_1.md'],
 'TC1-03':['Chờ duyệt','Đã lập 14 KPI theo bản cam kết. Cần ghi nhận xác nhận ngưỡng.','Ảnh cam kết 3 và 4'],
 'TC22-01':['Chờ duyệt','Đã lập danh mục 16 CF. Chưa có biên bản nghiệm thu từng nhóm.','Requirements'],
 'TC22-02':['Chờ duyệt','114 AC có 129 điều kiện. Cần rà soát thủ công và ký xác nhận từng AC.','Traceability Matrix'],
 'TC22-03':['Đạt','Tất cả yêu cầu có ít nhất một tiêu chí. Đo cấu trúc SRS.','docs/nguon/LumiKids_SRS.md',new Set(parents.map(p=>p.requirementId)).size,28],
 'TC22-05':['Chưa triển khai','Đợt đo chỉ sử dụng localhost.','Test Plan P09'],
 'TC22-06':['Một phần','11/11 loại hoàn thành qua HTTP và PostgreSQL, 96 tổ hợp. Cần 11 luồng soạn và duyệt học liệu trên UI.',src+'db-integration-results.json',11,11],
 'TECH-01':['Đạt trên mẫu','p95 50 VU lớn nhất trong 3 lượt xác nhận. Pool 10, 3 GET, dữ liệu nhỏ.',slowest.v.report,slowest.v.p95],
 'TECH-02':['Chờ đối chiếu','Cặp có mức tăng lớn nhất trong 3 lượt xác nhận, không chọn riêng lượt tốt nhất. E/F là p95 50/10 VU, đơn vị ms.',worstGrowth.v.report,worstGrowth.v.p95,worstGrowth.base.p95],
 'TECH-03':['Thiếu dữ liệu','Chưa có 14 ngày quan sát liên tục.','Test Plan P09'],
 'TECH-05':['Một phần','Cấu hình 19 MiB, timeCost 2, parallelism 1. Chưa đo TLS môi trường triển khai.','password.service.ts'],
 'TECH-06':['Một phần','Kiểm tra mã hóa, giải mã, IV và khóa sai. Cần kiểm tra quản lý khóa khi triển khai.','child-data-cipher.spec.ts'],
 'TECH-07':['Một phần','24 lượt đăng nhập. Hai màn hình khác kiểm tra tràn ngang ở ba kích thước trên Chrome.',evidence+'results.json'],
 'TECH-08':['Đạt','Gộp dòng của gameplay, evaluation-profile và adaptive.',src+'core/coverage-summary.json',coverage.lines.covered,coverage.lines.total],
 'TECH-09':['Đạt trên mẫu','Phạm vi kế hoạch trong Test Cases. Một ca nghiệm thu cho mỗi điều kiện và một ca cho mỗi giao thức đo bổ sung.','Test Cases'],
 'TECH-10':['Chưa đạt','Đếm ca theo kế hoạch. Chưa có CI cuối. Các lượt lặp ở Test Execution không làm tăng số ca.','Test Summary'],
 'TECH-11':['Một phần','Lint chạy thành công, API có 9 cảnh báo. Chưa xác nhận tracker Critical và Blocker.',src+'lint.log'],
 'TECH-12':['Chưa xác nhận','Có cấu hình workflow. Chưa xác nhận số chặng hoạt động hoặc lịch sử deploy.','.github/workflows/ci.yml']
};
assert.equal(unitCount,1312);
assert.equal(count(c=>c.name.includes('KPI-14 reconciles')),3);
assert.equal(count(c=>c.name.includes('KPI-14 storage')),14);
assert.equal(count(c=>c.full.includes('KPI-01 golden')),5);
assert.equal(count(c=>c.source.endsWith('/adaptive-state.spec.ts')),13);
const met=metrics.map((m,i)=>{
 const [status,note,file,a,b]=tails[m.id]||['Chưa đo',m.evidenceNeeded,m.id.startsWith('KPI-0')||m.id==='TECH-04'?'AI thật ngoài đợt này':'Thực nghiệm hoặc biên bản'];
 const r=6+i;
 if(b!=null&&m.id!=='KPI-08')formula(1,'G'+r,'=IF(OR(COUNT(E'+r+':F'+r+')<2,F'+r+'=0),"n.a.",E'+r+'/F'+r+(m.id==='TECH-02'?'-1':'')+')',rate);
 if(['TECH-01','KPI-08'].includes(m.id))formula(1,'G'+r,'=IF(COUNT(E'+r+')=0,"n.a.",E'+r+')',m.id==='TECH-01'?ms:'0" ca"');
 if(m.id==='TECH-09'||m.id==='TECH-10'){
   formula(1,'E'+r,"='Test Summary'!"+(m.id==='TECH-09'?'D12':'E12'));
   formula(1,'F'+r,"='Test Summary'!C12");
   formula(1,'G'+r,'=IF(F'+r+'=0,"n.a.",E'+r+'/F'+r+')',rate);
 }
 return [m.id,content(m.definition),content(m.commitmentTarget),a??null,b??null,null,status,note,file,m.evidenceProtocol];
});
table('Đối chiếu 40 chỉ số','Ảnh cam kết 3–6 và rubric của khoa. Trạng thái phản ánh phạm vi đo ngày 19/12/2026.','Mã|Phép đo|Mục tiêu|Tử số hoặc p95|Mẫu số hoặc p95 gốc|Kết quả|Kết luận|Phạm vi và giới hạn|Minh chứng|Phương pháp kiểm tra',[110,293,210,111,116,111,143,336,245,276],met,100);
table('Danh mục 114 tiêu chí chấp nhận','SRS-114AC-2026-12-19. Mỗi tiêu chí ghép cần đạt đồng thời cả hai điều kiện.','AC hiện hành|Nhóm|Yêu cầu|Nghiệp vụ|Điều kiện đầy đủ|Mã trước khi gộp|Số điều kiện|Nghiệm thu|Người duyệt và biên bản',[169,85,110,240,500,182,97,155,212],parents.map(p=>[p.id,p.cfId,p.requirementId,p.conditions[0].requirementTitle,p.conditions.map(c=>(c.subcondition?'('+c.subcondition+') ':'')+content(c.originalText)).join('\n'),p.conditions.map(c=>c.legacyId).join('\n'),p.conditions.length,'Chờ duyệt',null]),90);
table('Quy tắc nghiệp vụ','Nguồn LumiKids_SRS.md. Mã ACV chỉ đến từng điều kiện trong ma trận truy vết.','Quy tắc|Nội dung đặc tả|Yêu cầu liên quan|Ca đối chiếu|Đầu mối mã nguồn',[110,520,235,250,335],rules.map(([id,text])=>{
 const list=conditions.filter(c=>c.br.includes(id));return [id,text,[...new Set(list.map(c=>c.requirementId))].join(', '),list.map(c=>c.check).join(', '),[...new Set(list.map(c=>c.source))].join('\n')];
}),120);
const deps={UT:'Vitest, phụ thuộc được mô phỏng theo từng tệp',HTTP:'NestJS và Supertest, dịch vụ mô phỏng',DB:'PostgreSQL 16 tạm, migrate, dọn fixture',WEB:'Node, logic hoặc render tĩnh',CLIENT:'Node, hợp đồng AI',SHARED:'Node, dữ liệu schema',PY:'pytest, AI offline',UI:'Playwright. Biểu mẫu mô phỏng refresh. Hành trình dùng API thật.',K6:'k6 và PostgreSQL tạm',ACV:'Cần đối chiếu thủ công',GAME:'Cần kho trò đầy đủ',OBS:'Cần dữ liệu nghiệm thu'};
const kind=t=>t.auto!=='Có'?'Theo kế hoạch':/boundar|limit|threshold|maximum|minimum|exact|zero|above|below|at least|last available|block count|expired|after \d|stale|revision|biên/i.test(t.name)?'Biên':/reject|refus|den(y|ies)|invalid|fail|forbid|block|wrong|cannot|unauthor|missing|prevents|not |doesn|unrelated|unknown|malformed|timeout|error|khóa|thiếu/i.test(t.name)?'Âm':'Khác';
table('Danh mục ca kiểm thử','Mã ổn định theo tệp và tên ca. Phân loại âm và biên theo tên để lọc sơ bộ. Chi tiết đầu vào và assertion nằm tại tệp nguồn.','Mã ca|Tầng|Tự động|Loại sơ bộ|Kịch bản hoặc thao tác|Môi trường|Tệp hoặc quy trình|Điều kiện và chỉ số|Kỳ vọng hoặc tên đầy đủ trong runner',[151,153,97,109,391,239,338,245,430],all.map(t=>[t.id,t.layer,t.auto,kind(t),content(t.name),deps[t.prefix],t.source,t.refs.join(', ')||'Hồi quy, chưa gắn AC',content(t.full)]),58);
table('Ma trận truy vết 129 điều kiện','Mỗi dòng là một điều kiện. Các mã ca chạy là liên kết hỗ trợ cần duyệt. ACV là bước kiểm tra độc lập còn mở.','Mã kiểm tra|Điều kiện|Mã cũ|Quy tắc|Chỉ số|Ca tự động liên quan|Phạm vi lịch sử hoặc căn cứ|Việc phải đối chiếu khi duyệt|Mã nguồn',[109,183,171,149,148,362,282,380,302],conditions.map(c=>[c.check,c.conditionId,c.legacyId,c.br.join(', ')||'Theo SRS',c.kpi.join(', ')||'TC22-02',c.links.join(', '),c.historicalEvidenceScope||'Đối chiếu tên ca, tệp và assertion mới',c.remainingVerification,c.source]),95);
table('Kết quả từng lượt thực thi','Một dòng cho mỗi lần chạy trong bộ kết quả đã chọn. Ba đợt tải có tài khoản riêng được trình bày tách biệt.','Bộ chạy|Mã ca|Biến thể|Kết quả|Thời gian (ms)|Báo cáo gốc|Ngày local|Mã lỗi',[118,163,198,107,132,437,126,136],exec.map(e=>[...e,'19/12/2026',e[3]==='Fail'?'PERF-02':null]),37);
table('Nhật ký lỗi và quan sát','Mã nội bộ của đợt kiểm thử. Chưa có bản trích xuất danh sách lỗi Critical hoặc Blocker của bản phát hành.','Mã|Loại|Hiện tượng|Cách tái hiện và nguyên nhân|Xử lý hoặc kiểm tra lại|Trạng thái|Nguồn',[129,155,298,355,320,154,278],[
 ['OBS-E2E-001','Kiểm thử','Hành trình trở lại trang đăng nhập.','Chạy liên tiếp kiểm tra biểu mẫu trước khi đăng nhập thật. Refresh nhận 429.','Tách refresh ẩn danh trong bài kiểm tra biểu mẫu. Giữ giới hạn thật của hệ thống.','Đã thử lại','docs/ke-hoach-chuong-6/SUA_LOI_JOURNEY_E2E.md'],
 ['DB-01','Dữ liệu test','PATCH nhận 400 khi sửa nhận xét.','Bỏ expectedUpdatedAt trong dữ liệu thử.','Gửi phiên bản từ bản nháp. Kiểm tra nội dung và điểm trước, sau. 74 ca DB đạt.','Đã thử lại',src+'db-attempt1.json'],
 ['PERF-01','Thiết kế tải','Dùng chung một tài khoản làm sai phép đo đồng thời.','Chỉ 120 lần thành công mỗi route riêng ở 50 VU. Cấu hình private giới hạn 120 lần/phút theo người.','Dùng 50 giáo viên riêng. Không đổi giới hạn API. Giữ log cũ để đối chiếu.','Đã thử lại',prep+'e2e-local-performance-01/k6-50.log'],
 ['PERF-02','Hiệu năng','Tăng p95 vượt 20% trong cả hai lần.','Baseline pool 10 và pool 50 đều tăng trên 20%. Đường xác thực đọc nhiều quan hệ.','Gộp kiểm tra phiên và quyền, trả sớm khi danh sách rỗng, đọc quan hệ song song khi có dữ liệu. Có test payload, 52 giáo án, phân trang và cách ly người dùng. Ba lượt tải giữ nguyên 60 giây.','Mở',series[1].v.report],
 ['DATA-03','Dữ liệu thử','Baseline chỉ có 1/96 tổ hợp.','Chạy qa/metrics/library.mjs trên dữ liệu hành trình.','Đã dựng 96 tổ hợp và kiểm tra vòng đời HTTP/DB. Còn phê duyệt sư phạm và thao tác soạn trên UI.','Đã thử lại',prep+'e2e-local-catalog-c6-r5/library.log'],
 ['QA-04','Chất lượng test','Ca gỡ giáo viên từng nuốt lỗi sau ghi. Hai ca hiển thị nhận xét thiếu trong lệnh web.','Kiểm tra kết quả trả về và danh sách tệp Node.','Đã kiểm tra danh sách sau khi gỡ và nối file vào script.','Đã thử lại',src+'unit.json, web.log'],
],98);
const layers=['Unit / service','Integration','API','E2E / UI','Phi chức năng','Chưa chạy'];
const summary=layers.map((layer,i)=>{
 const n=6+i;
 const list=all.filter(t=>i===5?t.auto!=='Có':t.layer===layer&&t.auto==='Có');
 const keyset=new Set(list.map(t=>t.id));
 const runs=exec.filter(e=>keyset.has(e[1]));
 const passed=list.filter(t=>runs.some(e=>e[1]===t.id)&&runs.filter(e=>e[1]===t.id).every(e=>e[3]==='Pass')).length;
 return [layer,list.length,i===5?0:list.length,passed,runs.length,runs.filter(e=>e[3]==='Fail').length,['Vitest, Node, pytest offline','PostgreSQL tạm, gồm HTTP có DB','Supertest, phụ thuộc mô phỏng','5 kịch bản, nhiều trình duyệt và kích thước','Hai phép đo, mỗi phép đo thực hiện ba lần','129 bước đối chiếu, 11 hành trình và 15 giao thức bổ sung'][i]];
});
summary.push(['Tổng kế hoạch',null,null,null,null,null,'Ca logic được đếm một lần. Ca tải chỉ đạt khi cả ba lần đều đạt.']);
for(const col of 'CDEFG')formula(8,col+'12','=SUM('+col+'6:'+col+'11)');
for(const [label,expr,fmt,note] of [
 ['Tự động hóa',"='Commitment Metrics'!G39",rate,'Mẫu số là số ca logic theo kế hoạch trong workbook.'],
 ['Đạt theo kế hoạch',"='Commitment Metrics'!G40",rate,'Bao gồm phần chưa chạy. Chưa thay cho CI cuối.'],
 ['Độ phủ dòng lõi',"='Commitment Metrics'!G38",rate,'Tổng dòng được chạy chia tổng dòng có thể chạy.'],
 ['Lượt thực thi',"=COUNTA('Test Execution'!C6:C"+exe+")",'0','Gồm biến thể Playwright và ba đợt k6.'],
 ['Lượt không đạt',"=COUNTIF('Test Execution'!E6:E"+exe+',"Fail")','0','PERF-02 theo ba lượt xác nhận.'],
 ['AC có biên bản',"=COUNTIFS(Requirements!I6:I119,\"Đạt\",Requirements!J6:J119,\"<>\")",'0','Chỉ đếm AC ghi Đạt kèm người duyệt và biên bản.'],
 ['Ca đã lập',"=COUNTA('Test Cases'!B6:B"+end+")",'0','Đối chiếu với tổng kế hoạch.'],
 ['Ca tự động',"=COUNTIF('Test Cases'!D6:D"+end+',"Có")','0','Đối chiếu với cột tự động.']
]){
 formula(8,'C'+(summary.length+6),expr,fmt);
 summary.push([label,null,null,null,null,null,note]);
}
summary.push(['TC2.5',null,null,null,null,null,'Chưa đủ điều kiện chốt. Thiếu CI cuối, biên bản nghiệm thu và tracker.']);
table('Tổng hợp kiểm thử và quyết định nghiệm thu','Kết quả local ngày 19/12/2026. Cột ca đếm kịch bản riêng biệt. Cột lượt bao gồm các biến thể.','Tầng hoặc phép đo|Ca kế hoạch|Ca tự động|Ca đạt|Lượt chạy|Lượt lỗi|Diễn giải',[204,122,121,108,107,107,414],summary,50);
for(const [i,[col,first,last]] of [[1,['H',6,45]],[2,['I',6,119]],[6,['E',6,exe]],[7,['G',6,11]]])rows[i].status=col+first+':'+col+last;
format.push([6,'F6:F'+exe,'#,##0.00'],[1,'E31:F32',ms]);
const caseTab=rows[4],executionTab=rows[6];
rows[5].header[6]='Phạm vi cũ ngày 18/12, trước đợt chạy mới';
rows[5].header[7]='Điểm cần đối chiếu với báo cáo mới';
rows[5].width[6]=325;
rows[5].body.forEach((r,i)=>{
 if(!conditions[i].historicalEvidenceScope) r[6]='Chưa có đối chiếu cũ. Xem các mã ca liên quan trong lần chạy ngày 19/12.';
});
rows[3].width[4]=446;
rows[4].header[7]='AC hoặc chỉ số liên quan';
rows[4].details='Cột loại dùng từ khóa trong tên ca để gợi ý. Dữ liệu và điều kiện kiểm tra cụ thể nằm trong tệp nguồn.';
rows[4].width[6]=425;
rows[6].header[6]='Ngày chạy';
rows[6].body.forEach(r=>r[6]=new Date('2026-12-19T00:00:00Z'));
format.push([6,'H6:H'+exe,'dd/mm/yyyy']);
for(const [i,m] of metrics.entries()){
 const rr=i+6;
 const target={'KPI-01':1,'KPI-02':1,'KPI-08':0,'KPI-14':1,'TC22-03':1,'TECH-01':2000,'TECH-02':0.2,'TECH-08':0.7,'TECH-09':0.7,'TECH-10':1}[m.id];
 if(target===undefined)continue;
 const op=['TECH-01','TECH-02'].includes(m.id)?'<=':m.id==='KPI-08'?'=':'>=';
 const ok=m.id==='TECH-10'?'Cần CI cuối':m.id==='TECH-08'||m.id==='TC22-03'?'Đạt':'Đạt trên mẫu';
 formula(1,'H'+rr,'=IF(COUNT(G'+rr+')=0,"Thiếu dữ liệu",IF(G'+rr+op+target+',"'+ok+'","Chưa đạt"))');
}
caseTab.header.push('Kết quả gộp');
caseTab.width.push(127);
executionTab.header.push('Tầng');
executionTab.width.push(147);
const byId=new Map(all.map(t=>[t.id,t]));
for(const e of executionTab.body)e.push(byId.get(e[1]).layer);
for(const record of caseTab.body){
  const attempts=exec.filter(x=>x[1]===record[0]);
  record.push(attempts.length?attempts.every(x=>x[3]==='Pass')?'Pass':'Fail':'Chưa chạy');
}
caseTab.status='K6:K'+end;
const tc=col=>"'Test Cases'!"+col+'6:'+col+end;
const ex=col=>"'Test Execution'!"+col+'6:'+col+exe;
for(let r=6;r<=10;r++){
  formula(8,'C'+r,'=COUNTIFS('+tc('C')+',B'+r+','+tc('D')+',"Có")');
  formula(8,'D'+r,'=C'+r);
  formula(8,'E'+r,'=COUNTIFS('+tc('C')+',B'+r+','+tc('K')+',"Pass")');
  formula(8,'F'+r,'=COUNTIF('+ex('J')+',B'+r+')');
  formula(8,'G'+r,'=COUNTIFS('+ex('J')+',B'+r+','+ex('E')+',"Fail")');
}
formula(8,'C11','=COUNTIF('+tc('D')+',"Chưa")');
export const checks={failedRuns:exec.filter(e=>e[3]==='Fail').length,coverageRatio:coverage.lines.covered/coverage.lines.total,end,exe,expected:all.length,auto:all.filter(t=>t.auto==='Có').length,passed:summary.slice(0,6).reduce((n,t)=>n+t[3],0),count:exec.length};
const fixed=series.every(({v,base})=>v.p95/base.p95<=1.2&&!v.failed&&!base.failed);
const perfDefect=rows[7].body.find(r=>r[0]==='PERF-02');
perfDefect[5]=fixed?'Đã thử lại':'Mở';
rows[0].body.find(r=>r[0]==='P06')[5]=fixed?'Đạt trên mẫu':'Chưa đạt';
rows[0].body.find(r=>r[0]==='P06')[6]=series.at(-1).v.report;
rows[0].body.find(r=>r[0]==='P12')[3]='Nhánh test/gameplay/offline-catalog-and-performance có thay đổi mới chưa commit. Báo cáo cũ được giữ để đối chiếu.';
rows[0].body.find(r=>r[0]==='P12')[6]=audit.currentCodeCommit;
rows[0].body.find(r=>r[0]==='P05')[3]+=' Đã thêm 96 ca HTTP/PostgreSQL cho 11 loại. Thao tác soạn và duyệt nội dung trên UI còn cần xác minh.';
rows[8].body.find(r=>r[0]==='Lượt không đạt')[6]='Số lượt không đạt của bộ kết quả hiện hành. Các baseline cũ lưu trong Defect Log và tài liệu.';

const loadPlan=rows[0].body.find(r=>r[0]==='P06');
loadPlan[3]='k6, pool 10. Ba GET như baseline. Mỗi mức tăng tải 20 giây, làm nóng 10 giây, đo 60 giây, giảm tải 5 giây.';
loadPlan[4]='p95 trong pha đo ổn định ≤2 giây, tăng ≤20%. Đủ 10/50 VU tại thời điểm bắt đầu từng yêu cầu. Toàn bộ yêu cầu các pha phải thành công.';
rows[0].details+=' Người dùng chọn pha ổn định để đo metric. Kết quả khởi động đồng loạt được báo riêng.';
const perfRow=rows[7].body.find(r=>r[0]==='PERF-02');
perfRow[2]='Mức tăng p95 trong các lượt đo trước chưa đạt.';
perfRow[3]='Rà soát đã phát hiện truy vấn quan hệ thừa và kiểm tra phiên tách rời. Người dùng chọn pha ổn định sau tăng tải và làm nóng để đối chiếu metric.';
perfRow[4]='Gộp phiên và quyền, trả sớm khi danh sách rỗng, giữ payload và phân trang. Đo ba lượt ổn định. Báo riêng khởi động đồng loạt, không hạ ngưỡng 20%.';
rows[7].body.push(['OBS-PERF-BURST','Chẩn đoán bổ sung','Khởi động đồng loạt vẫn tăng p95 trên 20%.',burst.map(b=>'Lượt '+b.id+': '+(100*b.growth).toFixed(2)+'%').join('. '),'Giữ log nguyên vẹn. Ngoài pha đo ổn định người dùng đã chọn. Chưa kết luận đạt giới hạn cho tải đồng loạt.','Theo dõi',burst.map(b=>b.report).join('\n')]);
rows[7].status='G6:G'+(5+rows[7].body.length);
const tech2=rows[1].body.find(r=>r[0]==='TECH-02');
tech2[8]='Pha đo ổn định 60 giây sau 20 giây tăng tải và 10 giây làm nóng. Dùng cặp có mức tăng lớn nhất của ba lượt. Khởi động đồng loạt báo riêng trong Defect Log.';
rows[6].details='Bộ kết quả chấp nhận gồm chức năng và ba lượt đo ổn định. Các lượt khởi động đồng loạt được lưu riêng trong Defect Log và báo cáo.';

const obsBurst=rows[7].body.find(r=>r[0]==='OBS-PERF-BURST');
obsBurst[2]='Kết quả khởi động đồng loạt, ngoài pha chấp nhận đã chọn.';
obsBurst[3]=burst.map(b=>'Lượt '+b.id+': p95 10 VU '+b.p95_10.toFixed(2)+' ms, 50 VU '+b.p95_50.toFixed(2)+' ms, tăng '+(b.growth*100).toFixed(2)+'%').join('. ');
obsBurst[5]=burst.some(b=>b.growth>.2)?'Theo dõi':'Đã thử lại';
rows[7].body.find(r=>r[0]==='PERF-02')[4]+=' Bổ sung prepared statements tối đa 128 hình dạng SQL trên mỗi pool; dữ liệu và quyền được đọc mới mỗi lần. Có kiểm tra bind giá trị mới và fallback sau giới hạn.';
rows[0].body.find(r=>r[0]==='P06')[3]+=' Runtime và script từng lượt có snapshot kèm mã SHA-256.';
rows[0].details=rows[0].details.replace('Người dùng chọn pha ổn định để đo metric.','Pha chấp nhận là tải ổn định sau tăng tải và làm nóng.');
rows[7].body.find(r=>r[0]==='PERF-02')[3]='Rà soát phát hiện truy vấn quan hệ thừa và kiểm tra phiên tách rời. Kế hoạch đối chiếu metric trong pha ổn định sau tăng tải và làm nóng.';
