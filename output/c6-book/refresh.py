from pathlib import Path
import shutil
root=Path(__file__).resolve().parent
def edit(name,changes):
 p=root/name
 old=p.read_text('utf8')
 backup=root/(name+'.baseline')
 if not backup.exists():backup.write_text(old,encoding='utf8')
 else:old=backup.read_text('utf8')
 for a,b in changes:
  assert a in old,(name,a)
  old=old.replace(a,b)
 p.write_text(old,encoding='utf8')
edit('collect.mjs',[
 ("run='output/c6-run/',browser=prep+'e2e-local-full-matrix-c6-02/'","run='output/c6-round2/',browser=prep+'e2e-local-full-matrix-c6-r2/'"),
 ("const library=JSON.parse(read(browser+'library.log').trim());","const library=JSON.parse(read(prep+'e2e-local-catalog-c6-02/library.log').trim());"),
 ("'e2e-local-teachers-'+id", "'e2e-local-teachers-joined10-'+id"),
 ("const brGroups=", "map[105]='maps every game type|catalog lifecycle';map[119]+='|catalog lifecycle';map[123]+='|catalog lifecycle';map[124]+='|catalog lifecycle';\nconst brGroups="),
])
edit('tables.mjs',[
 ("'output/c6-run/registry.json'","'output/c6-round2/registry.json'"),
 ("src='output/c6-run/'","src='output/c6-round2/'"),
 ("e2e-local-full-matrix-c6-02/","e2e-local-full-matrix-c6-r2/"),
 ("['Thiếu dữ liệu','Kho E2E có CLOCK_TIME 5–6 EASY. Không đại diện kho triển khai.',evidence+'library.log',library.covered,96]","['Đạt trên mẫu','96 tổ hợp dữ liệu giả hợp lệ. Chưa duyệt tính phù hợp sư phạm hoặc kho staging.',prep+'e2e-local-catalog-c6-02/library.log',library.covered,96]"),
 ("3 lượt phân loại qua HTTP có 0, 1 và 2 lần thử lại. So sánh toàn bộ sự kiện lưu trong PostgreSQL. Tách riêng 14 ca kiểm tra lưu trữ.","96 lượt qua HTTP cho 11 loại trò, hoàn thành và chống gửi trùng. Thêm 3 ca phân loại có thử lại và 14 ca lưu trữ."),
 ("['TC22-06':['", "['TC22-06':['") if False else ("'TC22-06':['Một phần','Đã giao và chơi CLOCK_TIME từ dữ liệu dựng trước. Còn thiếu 11 chuỗi từ bước tạo trên UI.',evidence+'chrome-classroom.json']", "'TC22-06':['Một phần','11/11 loại hoàn thành qua HTTP và PostgreSQL, 96 tổ hợp. Cần 11 luồng soạn và duyệt học liệu trên UI.',src+'db-integration-results.json',11,11]"),
 ("Lần 02, 50 tài khoản, 2.940 yêu cầu thành công. Chỉ 3 GET, dữ liệu nhỏ.","Lần 02 sau gộp truy vấn quyền, pool 10. Chỉ 3 GET, dữ liệu nhỏ."),
 ("Lần 02. Cột E là p95 tại 50 VU, cột F là p95 tại 10 VU, cùng đơn vị ms.","Lần 02 sau tối ưu. E là p95 50 VU, F là p95 10 VU. Đơn vị ms, giữ ngưỡng 20%."),
 ("Chạy 10 và 50 VU trên cùng ba API. Chưa xác định nguyên nhân tăng.","Baseline pool 10 và pool 50 đều tăng trên 20%. Đường xác thực đọc nhiều quan hệ."),
 ("Tách thời gian theo route, đo tài nguyên và truy vấn, tối ưu rồi đo lại cùng tải.","Gộp đọc quyền thành 1 SQL không cache. Có test thu hồi vai trò, tài khoản khóa và hai lượt đo lại. Xem kết quả mới."),
 ("Kho thử chỉ có 1/96 tổ hợp.","Baseline chỉ có 1/96 tổ hợp."),
 ("Cần đối chiếu kho được phê duyệt, bổ sung bản hợp lệ và chạy lại.","Đã dựng 96 tổ hợp và kiểm tra vòng đời HTTP/DB. Còn phê duyệt sư phạm và thao tác soạn trên UI."),
 ("'Mở',evidence+'library.log'", "'Đã thử lại',prep+'e2e-local-catalog-c6-02/library.log'"),
 ("export const checks={end,exe,", "export const checks={failedRuns:exec.filter(e=>e[3]==='Fail').length,coverageRatio:coverage.lines.covered/coverage.lines.total,end,exe,"),
])
edit('build.mjs',[
 ("G12:2", "G12:checks.failedRuns"),('C17:2','C17:checks.failedRuns'),('C15:1265/1572','C15:checks.coverageRatio'),
 ("H32:'Chưa đạt',",''),
])
print('Updated one builder and its source tables')
