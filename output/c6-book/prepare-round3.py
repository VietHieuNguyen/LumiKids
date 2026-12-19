from pathlib import Path
import shutil
root=Path(__file__).resolve().parent
def edit(name,changes):
 p=root/name
 backup=root/(name+'.round2')
 if not backup.exists():shutil.copyfile(p,backup)
 text=backup.read_text('utf8')
 for old,new in changes:
  assert old in text,(name,old)
  text=text.replace(old,new)
 p.write_text(text,encoding='utf8')
edit('collect.mjs',[
 ('output/c6-round2/','output/c6-round3/'),
 ('e2e-local-full-matrix-c6-r2/','e2e-local-full-matrix-c6-r3/'),
 ("['01','02']","['01','02','03']"),
 ('e2e-local-teachers-joined10-','e2e-local-teachers-atomic10-'),
 ("'apps/api/src/modules/users/users.service.ts'","'apps/api/src/modules/auth/guards/jwt-auth.guard.ts','qa/journey/api.mjs','apps/api/src/modules/users/users.service.ts'"),
])
edit('tables.mjs',[
 ('output/c6-round2/','output/c6-round3/'),
 ('e2e-local-full-matrix-c6-r2/','e2e-local-full-matrix-c6-r3/'),
 ('assert.equal(series.length,2);',"assert.equal(series.length,3);\nconst slowest=series.reduce((a,b)=>a.v.p95>b.v.p95?a:b);\nconst worstGrowth=series.reduce((a,b)=>a.v.p95/a.base.p95>b.v.p95/b.base.p95?a:b);"),
 ("'TECH-01':['Đạt trên mẫu','Lần 02 sau gộp truy vấn quyền, pool 10. Chỉ 3 GET, dữ liệu nhỏ.',series[1].v.report,series[1].v.p95]", "'TECH-01':['Đạt trên mẫu','p95 50 VU lớn nhất trong 3 lượt xác nhận. Pool 10, 3 GET, dữ liệu nhỏ.',slowest.v.report,slowest.v.p95]"),
 ("'TECH-02':['Chưa đạt','Lần 02 sau tối ưu. E là p95 50 VU, F là p95 10 VU. Đơn vị ms, giữ ngưỡng 20%.',series[1].v.report,series[1].v.p95,series[1].base.p95]", "'TECH-02':['Chờ đối chiếu','Cặp có mức tăng lớn nhất trong 3 lượt xác nhận, không chọn riêng lượt tốt nhất. E/F là p95 50/10 VU, đơn vị ms.',worstGrowth.v.report,worstGrowth.v.p95,worstGrowth.base.p95]"),
 ('Hai phép đo, mỗi phép đo thực hiện hai lần','Hai phép đo, mỗi phép đo thực hiện ba lần'),
 ('Hai đợt tải có tài khoản riêng','Ba đợt tải có tài khoản riêng'),
 ('Gồm biến thể Playwright và hai đợt k6.','Gồm biến thể Playwright và ba đợt k6.'),
 ('Ca tải chỉ đạt khi cả hai lần đều đạt.','Ca tải chỉ đạt khi cả ba lần đều đạt.'),
 ('PERF-02 ở hai lần đo.','PERF-02 theo ba lượt xác nhận.'),
 ('Gộp đọc quyền thành 1 SQL không cache. Có test thu hồi vai trò, tài khoản khóa và hai lượt đo lại. Xem kết quả mới.','Gộp trạng thái phiên, tài khoản và quyền thành một SQL không cache. Kiểm tra phiên hết hạn, thu hồi và sai chủ. Đo ba lượt cùng CPU và event loop.'),
])
print('Updated the existing workbook source pipeline for round 3')
