from pathlib import Path
import shutil
root=Path(__file__).resolve().parent
for name in ['collect.mjs','tables.mjs']:
 p=root/name;b=root/(name+'.pre5')
 if not b.exists():shutil.copyfile(p,b)
 text=b.read_text('utf8').replace('output/c6-round4/','output/c6-round5/').replace('e2e-local-full-matrix-c6-r4/','e2e-local-full-matrix-c6-r5/').replace('e2e-local-teachers-steady10-','e2e-local-teachers-prepared-steady10-').replace('e2e-local-catalog-c6-02/','e2e-local-catalog-c6-r5/')
 if name=='collect.mjs':
  head,tail=text.split('const burst=[];',1)
  tail=tail.replace("['01','02','03']","['01']",1).replace('e2e-local-teachers-lists10-','e2e-local-teachers-final-burst10-')
  text=head+'const burst=[];'+tail
  text=text.replace('const hashes={};',"const hashes={};\nfor(const p of ['apps/api/src/prisma/statement-names.ts','qa/performance/profile.mjs'])sources.add(p);")
 else:
  text=text.replace('assert.equal(unitCount,1308)','assert.equal(unitCount,1312)')
  text+='''
const obsBurst=rows[7].body.find(r=>r[0]==='OBS-PERF-BURST');
obsBurst[2]='Kết quả khởi động đồng loạt, ngoài pha chấp nhận đã chọn.';
obsBurst[3]=burst.map(b=>'Lượt '+b.id+': p95 10 VU '+b.p95_10.toFixed(2)+' ms, 50 VU '+b.p95_50.toFixed(2)+' ms, tăng '+(b.growth*100).toFixed(2)+'%').join('. ');
obsBurst[5]=burst.some(b=>b.growth>.2)?'Theo dõi':'Đã thử lại';
rows[7].body.find(r=>r[0]==='PERF-02')[4]+=' Bổ sung prepared statements tối đa 128 hình dạng SQL trên mỗi pool; dữ liệu và quyền được đọc mới mỗi lần. Có kiểm tra bind giá trị mới và fallback sau giới hạn.';
rows[0].body.find(r=>r[0]==='P06')[3]+=' Runtime và script từng lượt có snapshot kèm mã SHA-256.';
rows[0].details=rows[0].details.replace('Người dùng chọn pha ổn định để đo metric.','Pha chấp nhận là tải ổn định sau tăng tải và làm nóng.');
rows[7].body.find(r=>r[0]==='PERF-02')[3]='Rà soát phát hiện truy vấn quan hệ thừa và kiểm tra phiên tách rời. Kế hoạch đối chiếu metric trong pha ổn định sau tăng tải và làm nóng.';
'''
 p.write_text(text,encoding='utf8')
print('Final pipeline points to round 5, steady acceptance and separate final burst')
