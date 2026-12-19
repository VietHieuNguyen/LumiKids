from pathlib import Path
import json
r=json.loads(Path('output/c6-round5/registry.json').read_text('utf8'))
s=r['summary'];unit=sum(s[k][0] for k in ['UT','WEB','SHARED','CLIENT','PY']);functional=len(r['exec']);auto=len(r['cases'])+2;planned=auto+155
series=[(v,next(b for b in r['perf'] if b['id']==v['id'] and b['vus']==10)) for v in r['perf'] if v['vus']==50]
assert len(series)==3
absolute=all(v['p95']<=2000 and not v['failed'] for v,b in series)
relative=all(v['p95']/b['p95']<=1.2 and not v['failed'] and not b['failed'] for v,b in series)
eval_pass=sum(int(v['p95']<=2000 and not v['failed'])+int(v['p95']/b['p95']<=1.2 and not v['failed'] and not b['failed']) for v,b in series)
f=lambda v:f'{v:,.2f}'.replace(',','_').replace('.',',').replace('_','.')
cov=r['coverage']['lines'];coverage=cov['covered']/cov['total']
table='\n'.join(f'| {v["id"]} | {b["passed"]} | {f(b["p95"])} | {v["passed"]} | {f(v["p95"])} | {f((v["p95"]/b["p95"]-1)*100)}% |' for v,b in series)
burst='\n'.join(f'| {b["id"]} | {f(b["p95_10"])} | {f(b["p95_50"])} | {f(b["growth"]*100)}% |' for b in r['burst'])
text=f'''# CHƯƠNG 6. KIỂM THỬ PHẦN MỀM

Đợt kiểm thử local ngày 19/12/2026 ghi nhận {functional} lượt chức năng đạt. Bộ kiểm thử có năm tầng, độ phủ dòng lõi {f(coverage*100)}%, 96 tổ hợp thuộc 11 loại trò và ba lượt xác nhận hiệu năng trong pha ổn định. Kết quả mức tăng p95 {'đạt ở cả ba lượt' if relative else 'chưa đạt ở cả ba lượt'} theo ngưỡng 20%.

## 6.1. Kế hoạch kiểm thử

Căn cứ gồm [SRS](../nguon/LumiKids_SRS.md), [rubric của khoa](../Rubric.md) và 40 chỉ số cam kết. SRS có 16 CF, 28 FR/UC, 114 AC và 129 điều kiện kiểm tra. 15 AC ghép cần đủ hai điều kiện. [Bảng chuyển đổi](DOI_CHIEU_129_114_AC.md) giữ nguyên nội dung ban đầu. Quyết định nghiệm thu được ghi riêng trong Requirements, có người duyệt và mã biên bản.

Kế hoạch 10 ngày được quản lý trong Test Plan. Phạm vi gồm xác thực, phân quyền, lớp học, giáo án, kho trò, giao bài, ghi sự kiện, đánh giá, thích ứng, gia đình và thông báo. Đợt bổ sung ưu tiên rà soát thay đổi mã và hiệu năng. AI thật, staging và thực nghiệm người dùng nằm ngoài đợt chạy đã thống nhất.

Môi trường gồm Windows, Node.js 22.20.0, pnpm 10.34.9, Python 3.12, PostgreSQL 16, Prisma 7.10.1, Vitest 4.1.12, Playwright 1.56.1 và k6. PostgreSQL dùng container tạm trên loopback, tên DB integration kết thúc bằng _test. Dữ liệu tổng hợp, khóa và tài khoản thử được tạo riêng. Các container và tiến trình dịch vụ do launcher khởi tạo được dừng sau mỗi lượt. Không có yêu cầu gửi tới nhà cung cấp AI.

Phiên bản bắt đầu ở commit 4f671e4 trên nhánh test/gameplay/offline-catalog-and-performance, có thay đổi mới chưa commit. [Registry](../../output/c6-round5/registry.json) lưu mã băm nguồn và các báo cáo được chọn. Từng lượt hiệu năng có runtime-snapshot và runtimeSourceHashes để đối chiếu đúng mã biên dịch đã chạy. Đây là tập minh chứng local, chưa thay cho một lượt CI trên commit phát hành.

Điều kiện kết thúc TC2.5 mức 5 gồm ít nhất bốn tầng, độ phủ lõi và tỷ lệ tự động hóa từ 70%, toàn bộ ca ở lần CI cuối đạt, không còn Critical/Blocker, truy vết AC và có ca âm, biên. Các phần chưa đo và chưa có biên bản không được tự động nghiệm thu.

## 6.2. Các tầng kiểm thử

| Tầng | Công cụ | Ca riêng biệt | Lượt thực thi | Lượt đạt |
|---|---|---:|---:|---:|
| Unit và dịch vụ | Vitest, node:test, pytest offline | {unit} | {unit} | {unit} |
| Integration | Vitest, PostgreSQL và HTTP | {s['DB'][0]} | {s['DB'][1]} | {s['DB'][1]} |
| API | Supertest và phụ thuộc mô phỏng | {s['HTTP'][0]} | {s['HTTP'][1]} | {s['HTTP'][1]} |
| E2E/UI | Playwright | {s['UI'][0]} | {s['UI'][1]} | {s['UI'][1]} |
| Phi chức năng | k6 và phép đối chiếu p95 | 2 | 6 | {eval_pass} |
| **Tổng** | | **{auto}** | **{functional+6}** | **{functional+eval_pass}** |

Nhóm unit gồm {s['UT'][0]} ca API, {s['WEB'][0]} ca web, {s['SHARED'][0]} ca shared, {s['CLIENT'][0]} ca AI client và {s['PY'][0]} ca Python. Unit API, DB, HTTP và browser được chạy lại cho thay đổi mới. 327 ca web và các bộ shared, AI client, pytest giữ báo cáo đã xác minh ở vòng trước vì nguồn tương ứng không đổi. Hai ca đăng nhập chạy trên bốn trình duyệt, ba kích thước, tạo 24 lượt. Ba hành trình còn lại kiểm tra giao bài đồng hồ, giáo án và hồ sơ gia đình. Kết quả browser không có ca bỏ qua hoặc flaky.

Số yêu cầu HTTP trong k6 không được tính thành số ca kiểm thử. Hai ca phi chức năng là ngưỡng p95 tuyệt đối và mức tăng p95 giữa hai mức tải. Mỗi ca được đánh giá ba lần. Kết quả khởi động đồng loạt được quản lý riêng như phép chẩn đoán bổ sung.

## 6.3. Truy vết và kiểm thử kho trò

Ma trận có 129 dòng điều kiện dưới 114 AC và {sum(len(c['refs']) for c in r['cases'])} liên kết tới ca tự động. Test Cases định vị tệp và tên ca, Test Execution dẫn tới báo cáo thực thi. Liên kết không tự động xác nhận đã đủ mọi nhánh của một AC. Các ca hồi quy chưa gắn AC được đánh dấu rõ.

96 tổ hợp gồm 10 loại × 3 nhóm tuổi × 3 mức khó và CLOCK_TIME × 2 nhóm tuổi × 3 mức khó. CLOCK_TIME không áp dụng nhóm 3–4. Mỗi ca catalog lifecycle trong [assessment-profile.integration.ts](../../apps/api/test/assessment-profile.integration.ts) tạo phiên bản mới, đọc lại nội dung, gán vào bài giao, bắt đầu và hoàn thành phiên qua HTTP, gửi lặp, đối chiếu toàn bộ sự kiện và kiểm tra bản ghi đánh giá. 96/96 ca đạt. Bộ kiểm kê riêng có đủ 96 khóa ACTIVE/LIBRARY. 11 ca render/runtime của web cũng đạt.

Các phiên bản và bài giao trong bộ integration được dựng bằng Prisma để cô lập runtime và lưu trữ. Nội dung lấy từ demo, dùng metadata tuổi và khó tương ứng; đo lường được điều chỉnh số đơn vị theo từng độ khó. Chưa có xác nhận phù hợp sư phạm cho từng tổ hợp và chưa thay cho 11 luồng thao tác soạn, xem trước, duyệt học liệu, lưu trên UI. Các ca GAME-01 đến GAME-11 tiếp tục chờ duyệt.

## 6.4. Kết quả so với cam kết

### 6.4.1. Rà soát và thay đổi hiệu năng

Rà soát mã tập trung vào năm tệp sản xuất, kiểm tra lại cú pháp các thành viên lớp so với HEAD và loại bỏ thay đổi định dạng ngoài phạm vi. [Kết quả rà soát](../../output/c6-round5/source-review.json) ghi rõ các hàm đã đổi. Kiểm tra thủ công bao gồm các khai báo selector ở đầu tệp. Bộ regression xác nhận payload, ngày tháng, quan hệ, số đếm, bộ lọc, quyền và con trỏ.

JwtAuthGuard vẫn kiểm tra chữ ký, loại token, hạn dùng và sid. UsersService kiểm tra đồng thời tài khoản ACTIVE, phiên đúng chủ sở hữu, chưa thu hồi, chưa hết hạn cùng các vai trò và quyền hiện hành trong một SELECT có tham số. Không cache dữ liệu tài khoản hoặc quyền. Các ca PostgreSQL xác nhận phiên hợp lệ, hết hạn, thu hồi, không tồn tại, sai chủ, tài khoản khóa và thu hồi vai trò.

Đo chẩn đoán xác nhận danh sách rỗng trước sửa phát ra ba SQL cho lớp học và bốn SQL cho giáo án. Repository mới trả sớm sau truy vấn cha khi không có dòng. Khi có dữ liệu, các quan hệ được lấy theo tập ID đã được giới hạn đúng chủ sở hữu và đọc song song. Năm ca trong [read-lists.integration.ts](../../apps/api/test/read-lists.integration.ts) so sánh với cách đọc ORM trước, kiểm tra 52 giáo án có cùng timestamp, con trỏ, nullable, số đếm và dữ liệu của hai người sở hữu.

Adapter PostgreSQL tái sử dụng prepared statement với tối đa 128 hình dạng SQL và kiểu tham số trên mỗi pool. Sau giới hạn, truy vấn dùng chế độ không đặt tên. Tên không chứa giá trị tham số. Đây là tái sử dụng kế hoạch SQL, dữ liệu vẫn được đọc mỗi lần. Bốn unit test và hai integration test kiểm tra tên ổn định, phân biệt kiểu, giới hạn, bind giá trị mới và fallback. Bộ kiểm thử quyền mới nhất vẫn đạt.

### 6.4.2. Phương pháp đo p95

Kịch bản dùng 50 giáo viên tổng hợp có phiên riêng. Cả hai mức tải dùng pool tối đa 10 kết nối và cùng ba GET lớp học, giáo án, cài đặt. Mỗi người dùng nghỉ một giây giữa hai yêu cầu. Đăng nhập và seed nằm ngoài cửa sổ đo.

Mỗi mức tải tăng dần trong 20 giây, giữ mức tải thêm 10 giây để làm nóng, đo toàn bộ 60 giây tiếp theo và giảm tải trong 5 giây. Pha đo được xác định trước theo thời điểm bắt đầu yêu cầu, không chọn mẫu sau khi biết kết quả. min/max số VU thực tế trong pha đo phải đúng 10 hoặc 50. Toàn bộ yêu cầu các pha phải thành công. Báo cáo k6 giữ cả wholeRunLatency, số yêu cầu toàn bộ và số yêu cầu trong pha đo.

Metric dùng cặp có mức tăng lớn nhất trong ba lượt xác nhận. Mức tăng bằng (p95 tại 50 VU / p95 tại 10 VU − 1) × 100%, tính trước làm tròn. Ngưỡng vẫn là 20%. Đây là kết quả trên ba đường dẫn và dữ liệu nhỏ hoặc rỗng, chưa đại diện mọi API hoặc khối lượng triển khai.

| Lượt | Yêu cầu đạt trong pha10 VU | p95 10 VU (ms) | Yêu cầu đạt trong pha50 VU | p95 50 VU (ms) | Mức tăng |
|---|---:|---:|---:|---:|---:|
{table}

### 6.4.3. Khởi động đồng loạt được báo riêng

Phép đo bổ sung khởi tạo ngay 10 hoặc 50 VU và đo 60 giây từ đầu. Phạm vi này khác pha ổn định đã được chọn cho metric chấp nhận. Kết quả và log được giữ nguyên, không gộp vào ba cặp phía trên.

| Lượt | p95 10 VU (ms) | p95 50 VU (ms) | Mức tăng |
|---|---:|---:|---:|
{burst}

Các chẩn đoán trước gồm đối chứng pool10/50, số SQL, planning/execution, CPU, RSS và event loop. CPU và stage p95 là thống kê theo khoảng10 giây để hỗ trợ phân tích, không thay giá trị p95 tổng hợp do k6 xuất.

### 6.4.4. Đối chiếu rubric và phần chưa nghiệm thu

| Chỉ số | Cam kết | Kết quả |
|---|---|---|
| Tầng kiểm thử | ≥4 | 5 |
| Độ phủ dòng lõi | ≥70% | {cov['covered']}/{cov['total']} = {f(coverage*100)}% |
| Tự động hóa | ≥70% | {auto}/{planned} = {f(auto/planned*100)}% |
| Đạt toàn kế hoạch | 100% | {len(r['cases'])+int(absolute)+int(relative)}/{planned} |
| p95 API tại 50 VU | ≤2 giây | {'Đạt cả ba lượt ổn định' if absolute else 'Chưa đạt cả ba lượt'} |
| Mức tăng p95 | ≤20% | {'Đạt cả ba lượt ổn định' if relative else 'Chưa đạt cả ba lượt ổn định'} |
| Pass CI cuối | 100% | Chưa có lượt CI trên commit phát hành mới |
| Critical/Blocker còn mở | 0 | Chưa đối chiếu tracker tại thời điểm chốt |

Coverage chỉ gồm gameplay, evaluation-profile và adaptive, lấy tổng dòng đã thực thi chia tổng dòng có thể thực thi. Mẫu số {planned} là danh mục đề xuất, gồm {auto} ca tự động, 129 bước đối chiếu điều kiện, 11 hành trình UI và 15 quy trình đo hoặc thực nghiệm chưa chạy. Chưa có biên bản duyệt AC trong workbook. Build, typecheck và lint hoàn tất, lint API còn 9 cảnh báo và 0 lỗi.

AI thật, staging, TLS môi trường triển khai, thực nghiệm người dùng, SUS, phản hồi cải tiến và quan sát uptime14 ngày vẫn chưa đo. Kế hoạch10 ngày cần log có trước hoặc kéo dài để đủ cửa sổ14 ngày. Kết quả hiện tại chưa xác nhận tuân thủ toàn bộ40 metric hoặc TC2.5 mức5. Graphify chưa cập nhật được vì máy thiếu CLI.

[Phụ lục F gồm9 sheet](../../outputs/01a28c7e-bcd3-70e2-b0b7-d7d127b0435c/LumiKids-Chuong-6.xlsx) và [hướng dẫn chạy lại](HUONG_DAN_MINH_CHUNG_LOCAL.md).
'''
for old,new in [('pha10','pha 10'),('pha50','pha 50'),('pool10/50','pool 10/50'),('khoảng10','khoảng 10'),('uptime14','uptime 14'),('Kế hoạch10','Kế hoạch 10'),('cửa sổ14','cửa sổ 14'),('toàn bộ40','toàn bộ 40'),('TC2.5 mức5','TC2.5 mức 5'),('gồm9 sheet','gồm 9 sheet')]:text=text.replace(old,new)
Path('docs/ke-hoach-chuong-6/CHUONG_6_KET_QUA_LOCAL.md').write_text(text,encoding='utf8')
print('Report:',functional,auto,planned,'steady thresholds',absolute,relative)
