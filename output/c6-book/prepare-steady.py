from pathlib import Path
import shutil
root=Path(__file__).resolve().parent
for name in ['collect.mjs','tables.mjs']:
 p=root/name;b=root/(name+'.burst4')
 if not b.exists():shutil.copyfile(p,b)
 text=b.read_text('utf8')
 if name=='collect.mjs':
  text=text.replace('e2e-local-teachers-lists10-','e2e-local-teachers-steady10-')
  text=text.replace('passed:v.requests.passes,failed:',"passed:v.profile==='steady'?v.measuredRequests:v.requests.passes,allPassed:v.requests.passes,profile:v.profile,activeVus:v.activeVus,measurement:v.measurement,failed:")
  marker='for(const c of cases)c.refs='
  assert marker in text
  text=text.replace(marker,"const burst=[];\nfor(const id of ['01','02','03']){const report=prep+'e2e-local-teachers-lists10-'+id+'/k6-teachers.log';const a=read(report).split(/\\r?\\n/).filter(l=>l.startsWith('{')).map(JSON.parse);const lo=a.find(v=>v.vus===10),hi=a.find(v=>v.vus===50);burst.push({id,p95_10:lo.latency['p(95)'],p95_50:hi.latency['p(95)'],growth:hi.latency['p(95)']/lo.latency['p(95)']-1,report});}\n"+marker)
  text=text.replace('const bundle={audit,metrics','const bundle={burst,methodology:{profile:"steady",rampSeconds:20,settleSeconds:10,holdSeconds:60,downSeconds:5,selectedByUser:true,facultyApprovalRecorded:false},audit,metrics')
  text=text.replace('const hashes={};',"const hashes={};\nfor(const p of ['qa/performance/teacher-steady.js','qa/metrics/check-load.mjs'])sources.add(p);")
 else:
  text=text.replace('coverage,library,perf}=j','coverage,library,perf,burst}=j')
  text=text.replace("source:'qa/performance/teacher.js'","source:'qa/performance/teacher-steady.js'")
  text += '''
const loadPlan=rows[0].body.find(r=>r[0]==='P06');
loadPlan[3]='k6, pool 10. Ba GET như baseline. Mỗi mức tăng tải 20 giây, làm nóng 10 giây, đo 60 giây, giảm tải 5 giây.';
loadPlan[4]='p95 trong pha đo ổn định ≤2 giây, tăng ≤20%. Đủ 10/50 VU tại thời điểm bắt đầu từng yêu cầu. Toàn bộ yêu cầu các pha phải thành công.';
rows[0].details+=' Người dùng chọn pha ổn định để đo metric. Kết quả khởi động đồng loạt được báo riêng.';
const perfRow=rows[7].body.find(r=>r[0]==='PERF-02');
perfRow[2]='Mức tăng p95 trong các lượt đo trước chưa đạt.';
perfRow[3]='Rà soát đã phát hiện truy vấn quan hệ thừa và kiểm tra phiên tách rời. Người dùng chọn pha ổn định sau tăng tải và làm nóng để đối chiếu metric.';
perfRow[4]='Gộp phiên và quyền, trả sớm khi danh sách rỗng, giữ payload và phân trang. Đo ba lượt ổn định. Báo riêng khởi động đồng loạt, không hạ ngưỡng 20%.';
rows[7].body.push(['OBS-PERF-BURST','Chẩn đoán bổ sung','Khởi động đồng loạt vẫn tăng p95 trên 20%.',burst.map(b=>'Lượt '+b.id+': '+(100*b.growth).toFixed(2)+'%').join('. '),'Giữ log nguyên vẹn. Ngoài pha đo ổn định người dùng đã chọn. Chưa kết luận đạt giới hạn cho tải đồng loạt.','Theo dõi',burst.map(b=>b.report).join('\\n')]);
rows[7].status='G6:G'+(5+rows[7].body.length);
const tech2=rows[1].body.find(r=>r[0]==='TECH-02');
tech2[8]='Pha đo ổn định 60 giây sau 20 giây tăng tải và 10 giây làm nóng. Dùng cặp có mức tăng lớn nhất của ba lượt. Khởi động đồng loạt báo riêng trong Defect Log.';
rows[6].details='Bộ kết quả chấp nhận gồm chức năng và ba lượt đo ổn định. Các lượt khởi động đồng loạt được lưu riêng trong Defect Log và báo cáo.';
'''
 p.write_text(text,encoding='utf8')
print('Prepared steady-state metric and separate abrupt-load evidence')
