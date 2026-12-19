# Hướng dẫn chạy lại và trình bày minh chứng

## Kết quả hiện hành và pha đo ổn định

Kết quả cuối của vòng rà soát hiệu năng nằm trong output/c6-round5. Các đường dẫn c6-run, c6-round2 và các vòng chẩn đoán trước là lịch sử. Dùng Chương 6 hiện hành và đường dẫn báo cáo trong Excel để chọn đúng lượt chạy.

Pha chấp nhận đã được thống nhất gồm tăng tải 20 giây, làm nóng 10 giây, đo toàn bộ 60 giây tiếp theo rồi giảm tải 5 giây. Giới hạn tăng p95 vẫn là 20%. check-load.mjs xác nhận min/max VU thực tế trong cửa sổ đo đúng 10 hoặc 50. Mọi yêu cầu ở các pha đều được kiểm tra thành công; wholeRunLatency được giữ trong log. Kết quả khởi động đồng loạt được báo riêng, không dùng thay cho cửa sổ ổn định.

```powershell
$tag=Get-Date -Format 'yyyyMMdd-HHmmss'
$env:DATABASE_POOL_MAX='10'
$env:C6_LOAD_PROFILE='steady'
$env:C6_PROFILE='1'
$env:E2E_RUN_SUFFIX="teachers-verify-steady-$tag"
services/ai/.venv/Scripts/python.exe output/chuong6-preparation/run_local_e2e.py
node qa/metrics/check-load.mjs "output/chuong6-preparation/e2e-local-teachers-verify-steady-$tag/k6-teachers.log"
```

Để đo riêng khởi động đồng loạt, đổi C6_LOAD_PROFILE thành abrupt và dùng hậu tố mới. Mỗi lượt đều dùng DB tạm, dữ liệu giả và dịch vụ loopback. Không chạy build hoặc các bộ test khác đồng thời với k6. results.json phải không có error hoặc failedRuns và temporaryContainerStopped phải bằng true.

Các thay đổi cần giải thích khi bảo vệ gồm kiểm tra phiên và quyền trong cùng SQL, đọc danh sách cha trước để trả sớm khi rỗng, đọc quan hệ song song khi có dữ liệu, và tái sử dụng prepared statement tối đa 128 hình dạng. Chỉ kế hoạch SQL được lưu. Quyền và dữ liệu được đọc lại mỗi yêu cầu. Tệp statement-names.spec.ts cùng prepared-statements.integration.ts kiểm tra bind giá trị mới và fallback sau giới hạn. read-lists.integration.ts kiểm tra payload, dữ liệu rỗng, null, con trỏ 52 giáo án và hai chủ sở hữu. auth-sessions.integration.ts kiểm tra thu hồi, hết hạn và sai chủ phiên.

source-review.json ghi kết quả so sánh cú pháp các thành viên lớp với HEAD sau khi loại khác biệt định dạng. Từng lượt mới có runtimeSourceHashes và thư mục runtime-snapshot để kiểm tra đúng tệp biên dịch và script đã chạy. Các bước này hỗ trợ rà soát, không thay thế nghiệm thu từng AC hoặc CI trên commit phát hành.

## Vòng bổ sung kho trò và hiệu năng

Vòng bổ sung trước được tổng hợp tại output/c6-round2. Những đường dẫn c6-run ở các ví dụ phía dưới là baseline được giữ lại. Mở Chương 6 hiện hành và các cột báo cáo trong Excel để chọn đúng lượt chạy.

96 ca catalog lifecycle nằm trong apps/api/test/assessment-profile.integration.ts. Kịch bản đáp án nằm trong qa/metrics/catalog-actions.mjs, nội dung trong catalog-fixtures.json. Nội dung được xuất từ demo bằng export-demo.mjs. Đây là dữ liệu tổng hợp, các thuộc tính tuổi và độ khó chưa chứng minh chất lượng sư phạm. Test lưu và gán trực tiếp bằng Prisma, chơi và xem kết quả qua HTTP. Các hành trình soạn và duyệt học liệu trên UI vẫn cần kiểm tra riêng.

Chạy run_c6_db.py từ thư mục gốc để có PostgreSQL riêng và kết quả mới. Để dựng 96 bản đồng thời, chạy run_local_e2e.py với E2E_RUN_SUFFIX bắt đầu bằng catalog-. Để chạy tải, dùng hậu tố bắt đầu bằng teachers-. Luôn chọn hậu tố mới để giữ log cũ. Các ví dụ sau tiếp tục dùng dữ liệu giả và dịch vụ loopback.

```powershell
$tag=Get-Date -Format 'yyyyMMdd-HHmmss'
$env:E2E_RUN_SUFFIX="catalog-$tag"
services/ai/.venv/Scripts/python.exe output/chuong6-preparation/run_local_e2e.py
$env:DATABASE_POOL_MAX='10'
$env:E2E_RUN_SUFFIX="teachers-$tag"
services/ai/.venv/Scripts/python.exe output/chuong6-preparation/run_local_e2e.py
node qa/metrics/check-load.mjs "output/chuong6-preparation/e2e-local-teachers-$tag/k6-teachers.log"
```

Đối chiếu 96 tổ hợp bằng check-catalog.mjs với hai tham số là đường dẫn library.log của lượt catalog và db-integration-results.json của lượt DB. Lệnh này kiểm tra đủ khóa tuổi, độ khó, loại trò và đủ 96 ca đạt. results.json của mỗi lượt phải không có error hoặc failedRuns, và temporaryContainerStopped phải bằng true.

Hiệu năng được sửa tại UsersService.requireActivePrincipal bằng một truy vấn SQL có tham số, đọc trạng thái, vai trò và quyền mới nhất. Hai ca mới trong auth-sessions.integration.ts kiểm tra không có vai trò, tài khoản khóa, đối chiếu với ORM, loại quyền trùng và gỡ vai trò có hiệu lực ngay. Giới hạn tần suất và kiểm tra phiên không thay đổi. DATABASE_POOL_MAX chỉ là lựa chọn cấu hình, kết quả xác nhận dùng 10. Kịch bản k6 ghi p95 riêng cho từng API và p95 tổng hợp. Giữ nguyên ngưỡng tăng 20% khi đối chiếu.

## Mở hồ sơ

Mở [phụ lục Excel](../../outputs/01a28c7e-bcd3-70e2-b0b7-d7d127b0435c/LumiKids-Chuong-6.xlsx) ở Test Summary để xem tổng số ca. Mở Commitment Metrics và lọc cột H để xem ngưỡng chưa đạt, chưa đo hoặc chỉ đạt trên mẫu. Trong Requirements, cột I là kết luận của người duyệt, cột J dành cho người duyệt và mã biên bản. Chỉ ghi Đạt khi đã xem đủ điều kiện và có căn cứ. Không dùng biên bản cam kết ngưỡng làm kết quả nghiệm thu.

Khi có câu hỏi về một chức năng, tìm mã AC trong Requirements, chuyển sang Traceability Matrix và tìm theo cột C. Tra một mã ca ở cột G trong Test Cases, mở đường dẫn tại cột H và tìm tên ca hoặc mô tả nhóm. Dùng chính mã ca đó lọc cột C của Test Execution, mở tệp ở cột G. Nhật ký của lượt chạy là ảnh chụp dữ liệu tại một thời điểm. Sau khi chạy lại phải tổng hợp từ báo cáo mới, không sửa riêng một ô trạng thái để thay đổi lịch sử.

## Lệnh chạy trên PowerShell

Thực hiện từ thư mục gốc LumiKids, với Docker đang chạy, ảnh postgres:16, k6, trình duyệt và môi trường Python sẵn có. Không cần khai báo mật khẩu thật. Nếu chỉ chạy lại một bài unit thì chỉ cần các gói đã cài và thư viện dùng chung đã build.

```powershell
pnpm install --frozen-lockfile
$env:NEXT_PUBLIC_API_URL='http://127.0.0.1:4415'
pnpm build
pnpm typecheck
pnpm lint
pnpm --filter @lumikids/shared test
pnpm --filter @lumikids/ai-client test
pnpm --filter web test
Push-Location services/ai
.venv/Scripts/python.exe -m pytest -q
Pop-Location
```

### Unit, service và độ phủ

```powershell
pnpm --filter api exec vitest run --maxWorkers=2 --coverage `
  '--coverage.include=src/modules/gameplay/**/*.ts' `
  '--coverage.include=src/modules/evaluation-profile/**/*.ts' `
  '--coverage.include=src/modules/adaptive/**/*.ts' `
  --coverage.thresholds.lines=70 --coverage.reporter=text `
  --coverage.reporter=html --coverage.reporter=json-summary `
  --coverage.reportsDirectory=coverage-core
pnpm --filter api exec vitest run src/modules/evaluation-profile/domain/assessment-profile.spec.ts -t 'KPI-01 golden'
pnpm --filter api exec vitest run src/modules/adaptive/domain/adaptive-state.spec.ts
pnpm --filter api exec vitest run src/modules/notifications/notification-outbox.spec.ts
```

Mở [báo cáo HTML](../../output/c6-run/core/index.html). Chọn thư mục và tệp để xem dòng đã thực thi. Kết quả ba thư mục gồm gameplay 316/424, evaluation-profile 703/857, adaptive 246/291. Cộng ba tử và mẫu số trước khi chia. Phần giao diện, dịch vụ Python và các mô-đun API khác nằm ngoài mẫu số này.

### API và PostgreSQL

```powershell
pnpm --filter api exec vitest run --config vitest.config.e2e.ts --maxWorkers=1
pnpm --filter api exec vitest run --config vitest.config.e2e.ts test/classrooms.e2e-spec.ts -t 'BR-20/22'
services/ai/.venv/Scripts/python.exe output/chuong6-preparation/run_c6_db.py
```

Lệnh cuối tạo container tạm và một thư mục kết quả mới dưới output. Mở readiness.json và kiểm tra integrationExit, numPendingTests, numPassedTests, temporaryContainerStopped. Không dùng trực tiếp cơ sở dữ liệu phát triển. Với Vitest tích hợp, thiếu TEST_DATABASE_URL có thể dẫn tới bỏ qua các bài thử.

### Trình duyệt và tải

Dừng dịch vụ khác đang chiếm 3415, 4415 hoặc 8000 trước khi chạy. Chạy tuần tự. Để tránh ảnh hưởng số đo, không chạy đồng thời với build hoặc kiểm thử khác.

```powershell
$tag=Get-Date -Format 'yyyyMMdd-HHmmss'
$env:E2E_RUN_SUFFIX="full-matrix-c6-$tag"
services/ai/.venv/Scripts/python.exe output/chuong6-preparation/run_local_e2e.py
$env:E2E_RUN_SUFFIX="teachers-$tag"
services/ai/.venv/Scripts/python.exe output/chuong6-preparation/run_local_e2e.py
node qa/metrics/check-load.mjs "output/chuong6-preparation/e2e-local-teachers-$tag/k6-teachers.log"
```

Kiểm tra results.json trong từng thư mục theo hậu tố. Tìm error, failedRuns, exitCode của từng bước và temporaryContainerStopped. Kịch bản tải dùng tài khoản giả tạo ở DB tạm, không đo chi phí đăng nhập. Lệnh check-load trả mã 1 nếu vi phạm một trong hai ngưỡng. Với log gốc, k6 riêng từng mức tải trả 0, phép so sánh liên mức trả 1. Hai kết quả này cùng đúng vì kiểm tra hai điều kiện khác nhau.

### Mở nhanh đúng tệp kiểm tra mới

| Chủ đề | Tệp cần mở | Điểm trình bày |
|---|---|---|
| Quyền và đồng ý | [FamilyService](../../apps/api/src/modules/family/family.service.spec.ts), [hợp đồng HTTP](../../apps/api/test/family-lesson.e2e-spec.ts) | Khác chủ sở hữu, thiếu quyền, hết lượt, sai phiên bản đồng ý |
| Giáo án | [Unit](../../apps/api/src/modules/lesson-plans/lesson-plans.service.spec.ts), [giao dịch](../../apps/api/test/lesson-plans.integration.ts) | Thiếu dữ liệu COMPLETE, tranh chấp revision, mở lại và bản sao |
| Giao bài | [HTTP](../../apps/api/test/classrooms.e2e-spec.ts), [DB](../../apps/api/test/assignments.integration.ts) | requestKey, danh sách trẻ đã duyệt, biên 1 và 100, bản chụp giáo án |
| Điểm và độ khó | [Tính điểm](../../apps/api/src/modules/evaluation-profile/domain/assessment-profile.spec.ts), [ADAPT-1](../../apps/api/src/modules/adaptive/domain/adaptive-state.spec.ts) | Tính tay và so ngưỡng chính xác |
| Nhật ký, cô lập điểm | [Ghi tương tác](../../apps/api/src/modules/gameplay/infrastructure/prisma-play-session.repository.spec.ts), [PostgreSQL](../../apps/api/test/assessment-profile.integration.ts) | Tách 14 kiểu lưu trữ, 3 lượt qua HTTP và 1 ca cô lập FAMILY |
| Hàng chờ thông báo | [Đồng hồ giả lập](../../apps/api/src/modules/notifications/notification-outbox.spec.ts), [giao dịch thật](../../apps/api/test/lesson-plans.integration.ts) | Cạnh tranh, rollback và giới hạn thử 10 lần |
| UI | [Giáo án và gia đình](../../qa/journey/lesson-family.spec.ts), [giao bài](../../qa/journey/classroom.spec.ts) | Cơ sở dữ liệu riêng, không gọi AI thật |
| Kho và tải | [Tổ hợp](../../qa/metrics/library.mjs), [k6](../../qa/performance/teacher.js), [ngưỡng](../../qa/metrics/check-load.mjs) | Một bản hợp lệ cho một tổ hợp. Tách p95 tuyệt đối và tỷ lệ tăng |

## Việc cần hoàn tất trong thời gian còn lại

1. Ngày 1–2, xác nhận mẫu số kế hoạch với người duyệt. Chốt tài khoản, nhóm dữ liệu và các bản trò hợp lệ. Dùng 96 dòng kiểm kê trong library.log để xác định đúng tổ hợp còn thiếu.
2. Ngày 3–5, chạy vòng đời của 11 mẫu trò từ tạo đến báo cáo, bổ sung biên và quyền còn thiếu khi duyệt 129 dòng, lưu ảnh chụp đã ẩn dữ liệu. Đặc biệt kiểm tra chuyển lớp, hỗ trợ có thời hạn, tệp PDF/DOCX, học liệu MinIO và giao diện từng vai trò.
3. Ngày 6–7, tách phép đo hiệu năng theo API, đo thời gian truy vấn và tài nguyên. Kiểm tra lại hai ngưỡng với cùng cấu hình sau khi sửa. Chưa xác định được nguyên nhân tăng p95 chỉ từ hai báo cáo k6.
4. Ngày 8–10, đóng danh mục ca, lưu bằng chứng kiểm tra lại từng lỗi, chạy CI ở commit chốt, gắn mã lần chạy và bản xuất tracker. Không tuyên bố CI đạt khi mới có workflow trong kho.
5. Các mục ngoài đợt local gồm AI thật, staging và thực nghiệm người dùng. Không tạo số liệu thay thế. Dữ liệu theo dõi mới trong 10 ngày không thể tự đáp ứng cửa sổ 14 ngày.

Lệnh graphify update . không chạy được do máy thiếu CLI graphify. Kho chưa có graphify-out/graph.json tại lần kiểm tra này. Các tệp và báo cáo đã được kiểm tra trực tiếp.
