from pathlib import Path
import json
r=json.loads(Path('output/c6-round2/registry.json').read_text('utf8'))
summary=r['summary']; functional=len(r['exec']); unique=len(r['cases']); auto=unique+2; planned=auto+155
unit=sum(summary[k][0] for k in ['UT','WEB','SHARED','CLIENT','PY'])
perf=r['perf']; series=[(p,next(b for b in perf if b['id']==p['id'] and b['vus']==10)) for p in perf if p['vus']==50]
passed=all(p['p95']/b['p95']<=1.2 and not p['failed'] and not b['failed'] for p,b in series)
failed=sum(p['p95']/b['p95']>1.2 for p,b in series)
fmt=lambda v:f'{v:,.2f}'.replace(',','_').replace('.',',').replace('_','.')
cov=r['coverage']; coverage=cov['lines']['covered']/cov['lines']['total']
rows='\n'.join(f'| {p["id"]} | {b["passed"]} | {fmt(b["p95"])} | {p["passed"]} | {fmt(p["p95"])} | {fmt((p["p95"]/b["p95"]-1)*100)}% |' for p,b in series)
text=f'''# CHƯƠNG 6. KIỂM THỬ PHẦN MỀM

Ngày 19/12/2026, vòng bổ sung ghi nhận {functional} lượt kiểm thử chức năng đạt, bao gồm 96 tổ hợp thuộc 11 loại trò. Độ phủ dòng của ba mô-đun lõi là {fmt(coverage*100)}%. Hai lượt đo tải sau tối ưu {'đạt' if passed else 'chưa đồng thời đạt'} ngưỡng tăng p95 tối đa 20%. Kết quả thuộc môi trường local với dữ liệu giả.

## 6.1. Kế hoạch kiểm thử

### 6.1.1. Phạm vi và căn cứ

Căn cứ gồm [SRS hiện hành](../nguon/LumiKids_SRS.md), [rubric](../Rubric.md) và 40 chỉ số trong bản cam kết. SRS tổ chức thành 16 CF, 28 FR/UC và 114 AC. Có 15 AC ghép gồm hai điều kiện, tạo 129 dòng cần kiểm tra. [Bảng chuyển đổi](DOI_CHIEU_129_114_AC.md) giữ đủ nội dung ban đầu. Một AC ghép chỉ được nghiệm thu khi cả hai điều kiện có minh chứng.

Phạm vi kiểm thử gồm tài khoản và quyền, lớp học, giáo án, kho trò, giao bài, chơi và ghi sự kiện, đánh giá hồ sơ, thích ứng, thông báo và gia đình. Kế hoạch 10 ngày được quản lý trong Test Plan. Phần bổ sung ưu tiên hiệu năng và kho trò. AI thật, staging và thực nghiệm người dùng tiếp tục nằm ngoài đợt chạy theo quyết định của người dùng.

### 6.1.2. Môi trường, dữ liệu và điều kiện hoàn tất

Windows, Node.js 22.20.0, pnpm 10.34.9, Python 3.12, PostgreSQL 16, Vitest 4.1.12, Playwright 1.56.1 và k6. Các bài tích hợp dùng PostgreSQL tạm với tên DB kết thúc bằng _test. Hành trình và tải dùng container độc lập, cổng loopback cấp động và khóa ngẫu nhiên. Các container đã dừng sau khi kiểm tra. Không sử dụng dữ liệu trẻ thật hoặc gọi nhà cung cấp AI.

Nguồn mã nằm trên nhánh codex/test/qa/chapter-6-offline-evidence với các thay đổi mới chưa commit. Commit 861ca68 là điểm bắt đầu của vòng này. [Registry](../../output/c6-round2/registry.json) lưu mã băm tệp nguồn và đường dẫn báo cáo được chọn. Unit, API, DB và browser được chạy lại, cùng 11 ca render/runtime mới. 316 ca web Node cùng các bộ shared, AI client và pytest giữ kết quả vòng trước vì các nguồn tương ứng không thay đổi. Kết quả này là tập minh chứng local, chưa phải một lượt CI thống nhất.

Điều kiện kết thúc TC2.5 mức 5 gồm ít nhất bốn tầng, độ phủ dòng lõi và tự động hóa từ 70%, toàn bộ test ở lần CI cuối đạt, không còn Critical/Blocker, truy vết tới AC và có ca âm, biên. Các yêu cầu chưa đo hoặc chưa có biên bản vẫn được giữ trong danh mục.

## 6.2. Các tầng kiểm thử

| Tầng | Công cụ | Ca riêng biệt | Lượt chạy | Lượt đạt |
|---|---|---:|---:|---:|
| Unit và dịch vụ | Vitest, node:test, pytest offline | {unit} | {unit} | {unit} |
| Tích hợp | Vitest, PostgreSQL, Prisma, HTTP | 172 | 172 | 172 |
| API | Supertest, phụ thuộc mô phỏng | 106 | 106 | 106 |
| E2E/UI | Playwright | 5 | 27 | 27 |
| Phi chức năng | k6 và so sánh p95 | 2 | 4 | {4-failed} |
| **Tổng** | | **{auto}** | **{functional+4}** | **{functional+4-failed}** |

Unit và dịch vụ gồm 806 ca Vitest, {summary['WEB'][0]} ca web, 108 ca shared, 14 ca AI client và 53 ca Python. Trong đó 11 ca web mới kiểm tra render bằng React và hoàn thành runtime cho 11 loại trò. Hai biểu mẫu đăng nhập chạy trên 4 trình duyệt và 3 kích thước, tạo 24 lượt. Ba hành trình còn lại kiểm tra giao bài đồng hồ, giáo án và hồ sơ gia đình. Bộ [browser mới](../../output/chuong6-preparation/e2e-local-full-matrix-c6-r2/results.json) được đối chiếu riêng với lần baseline.

## 6.3. Truy vết và ma trận 96 tổ hợp

Traceability Matrix giữ 129 dòng điều kiện dưới 114 AC. Có {sum(len(t['refs']) for t in r['cases'])} liên kết từ ca tự động tới điều kiện. Test Cases ghi đường dẫn và tên ca. Test Execution ghi báo cáo thực thi. Requirements giữ quyết định và mã biên bản của người duyệt. Liên kết không tự động tạo kết luận nghiệm thu.

96 tổ hợp gồm 10 loại × 3 nhóm tuổi × 3 độ khó, cộng CLOCK_TIME × 2 nhóm tuổi × 3 độ khó. CLOCK_TIME không áp dụng nhóm 3–4. Nội dung mẫu được xuất từ demo có sẵn. Các tổ hợp dùng metadata tuổi và độ khó tương ứng. Riêng đo lường điều chỉnh số đơn vị theo ngưỡng EASY, MEDIUM, HARD. Những nội dung mẫu này chưa được đánh giá phù hợp sư phạm theo từng tuổi.

Mỗi ca catalog lifecycle trong [assessment-profile.integration.ts](../../apps/api/test/assessment-profile.integration.ts) thực hiện các bước sau.

1. Kiểm tra schema, tạo phiên bản mới trong PostgreSQL và đọc lại nội dung.
2. Đưa phiên bản vào bài giao có trẻ nhận, nhóm tuổi lớp và ngày sinh giả phù hợp.
3. Bắt đầu phiên qua HTTP, dùng kịch bản đáp án trong catalog-actions.mjs để sinh thao tác.
4. Kiểm tra từng thao tác được chấm đúng, gửi sự kiện qua HTTP và nhận COMPLETED.
5. Gửi lặp, đối chiếu số sự kiện trùng và toàn bộ dữ liệu đọc lại.
6. Kiểm tra bản ghi đánh giá và mở kết quả phiên qua HTTP.

96/96 ca đạt, đủ 11 loại. Bộ [kiểm kê](../../output/chuong6-preparation/e2e-local-catalog-c6-02/library.log) đồng thời có 96/96 khóa hợp lệ và ACTIVE thuộc LIBRARY. [Bộ kiểm tra độc lập](../../qa/metrics/check-catalog.mjs) đối chiếu đúng tập khóa kỳ vọng, kết quả thực thi và số loại.

Các phiên bản và liên kết bài giao được dựng trực tiếp bằng Prisma để cô lập runtime, lưu trữ và tính điểm. Vòng này chưa chứng minh 11 chuỗi thao tác soạn, xem trước, duyệt học liệu và lưu từ giao diện giáo viên. Các ca GAME-01 đến GAME-11 tiếp tục chờ kiểm tra UI, không được đổi sang Pass dựa trên ma trận DB. Độ phủ kho triển khai và chất lượng học liệu cũng cần nghiệm thu riêng.

## 6.4. Kết quả kiểm thử so với cam kết

### 6.4.1. Hiệu năng và thay đổi mã nguồn

Baseline pool 10 ghi nhận p95 57,03 ms ở 10 VU và 79,93 ms ở 50 VU, tăng 40,14%. Lần baseline này có tác vụ kiểm thử DB chạy trong một phần cửa sổ quan sát nên chỉ dùng chẩn đoán. Thử pool 50 khi các test khác đã dừng cho kết quả 62,61 và 86,55 ms, tăng 38,24%. Việc tăng pool chưa giải quyết ngưỡng 20%.

Thay đổi chính trong UsersService.requireActivePrincipal gộp đọc tài khoản, vai trò và quyền thành một SELECT có tham số với LEFT JOIN và tập giá trị phân biệt. Trạng thái ACTIVE được kiểm tra tại DB mỗi yêu cầu. Không cache quyền. Kiểm tra phiên đăng nhập vẫn được thực hiện trước bước đọc tài khoản. Hai ca PostgreSQL mới đối chiếu với kết quả ORM, người dùng không có vai trò, người dùng không tồn tại, tài khoản bị khóa, quyền trùng và thu hồi vai trò ngay lập tức.

DATABASE_POOL_MAX là cấu hình tùy chọn từ 1 đến 100. Khi không khai báo, adapter tiếp tục dùng mặc định của pg. Hai lượt xác nhận dưới đây dùng pool 10, cùng 50 tài khoản giả và ba đường dẫn GET như baseline. Mỗi mức tải chạy 60 giây, nghỉ một giây giữa các yêu cầu. Đăng nhập và seed nằm ngoài phép đo. Không chạy bộ test khác đồng thời.

| Lần sau tối ưu | Yêu cầu đạt 10 VU | p95 10 VU (ms) | Yêu cầu đạt 50 VU | p95 50 VU (ms) | Mức tăng |
|---|---:|---:|---:|---:|---:|
{rows}

Mức tăng bằng (p95 tại 50 VU / p95 tại 10 VU − 1) × 100%. Kịch bản ghi thêm p95 theo từng API. Các tài khoản tải có danh sách lớp và giáo án nhỏ hoặc rỗng. Kết quả hiện tại chỉ áp dụng cho workload này. Tải có dữ liệu lớn, API ghi và năng lực máy chủ triển khai cần đo riêng. Không dùng kết quả này để suy luận năng lực người dùng đồng thời của toàn sản phẩm.

### 6.4.2. Tổng hợp theo rubric

| Chỉ số | Cam kết | Kết quả |
|---|---|---|
| Tầng kiểm thử | ≥4 | 5 |
| Độ phủ dòng lõi | ≥70% | {cov['lines']['covered']}/{cov['lines']['total']} = {fmt(coverage*100)}% |
| Tự động hóa | ≥70% | {auto}/{planned} = {fmt(auto/planned*100)}% |
| Đạt theo toàn kế hoạch | 100% | {auto-(0 if passed else 1)}/{planned} = {fmt((auto-(0 if passed else 1))/planned*100)}% |
| Kho fixture ACTIVE/LIBRARY | 96/96 | 96/96, dữ liệu tổng hợp |
| Loại trò hoàn thành HTTP/DB | 11/11 | 11/11, chưa nghiệm thu soạn trên UI |
| API p95 tại 50 VU | ≤2 giây | Xem hai lượt đo phía trên |
| Mức tăng p95 | ≤20% | {'Đạt cả hai lượt mới' if passed else 'Chưa đạt đồng thời cả hai lượt mới'} |
| Pass CI cuối | 100% | Chưa chạy CI cho thay đổi mới |
| Critical/Blocker còn mở | 0 | Chưa đối chiếu tracker phiên bản chốt |

Phạm vi coverage gồm gameplay, evaluation-profile và adaptive. Tổng dòng được thực thi chia tổng dòng có thể thực thi, không lấy trung bình phần trăm từng tệp. Mẫu số {planned} là đề xuất của phụ lục, gồm {auto} ca tự động, 129 bước đối chiếu điều kiện, 11 hành trình UI và 15 quy trình đo hoặc thực nghiệm. Mọi thay đổi danh mục phải tính lại tỷ lệ. Build, API, unit, DB, lint và typecheck được lưu kèm báo cáo. Lint API có 9 cảnh báo và 0 lỗi.

### 6.4.3. Phần chưa đủ điều kiện nghiệm thu

Chưa có biên bản duyệt 114 AC, lượt CI cuối và bản đối chiếu tracker. Bộ cam kết và ngưỡng đã cung cấp được dùng làm căn cứ, kết quả thực thi cần minh chứng riêng. AI thật, staging, khảo sát và thực nghiệm người dùng, SUS, vòng cải tiến sau phản hồi và quan sát uptime 14 ngày tiếp tục chưa đo theo phạm vi đã thống nhất. Mười ngày không tự tạo đủ cửa sổ theo dõi 14 ngày.

Vì vậy, bộ kết quả hiện tại chưa đủ xác nhận tuân thủ toàn bộ 40 metric hoặc TC2.5 mức 5. Các trạng thái còn thiếu được giữ trong Commitment Metrics và Defect Log. Công cụ Graphify chưa có trên máy nên chưa cập nhật được graph.

[Phụ lục F gồm 9 sheet](../../outputs/01a28c7e-bcd3-70e2-b0b7-d7d127b0435c/LumiKids-Chuong-6.xlsx) và [hướng dẫn chạy lại](HUONG_DAN_MINH_CHUNG_LOCAL.md).
'''
Path('docs/ke-hoach-chuong-6/CHUONG_6_KET_QUA_LOCAL.md').write_text(text,encoding='utf8')
print('Report',functional,unique,auto,planned,failed,coverage)
