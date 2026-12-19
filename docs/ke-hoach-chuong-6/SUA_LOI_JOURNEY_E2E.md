# OBS-E2E-001 — sửa ảnh hưởng giữa UI login và classroom journey

Ngày xử lý: 19/12/2026. Mã nền `bd8a1c66b8b882db1b5010f35a041f289fbe33a3`, bản sửa đang ở working tree. Phạm vi là kiểm thử local; không phải kết luận toàn114AC hoặc CI cuối đã đạt.

## 1. Nguyên nhân đã tái hiện

Chạy hai ca UI login trên Chrome rồi Edge, mỗi browser ba viewport, sau đó chạy classroom journey trên **cùng tiến trình API**. Mỗi lượt mở login page tự gọi `/api/v1/auth/refresh-token` để khôi phục phiên dù ca chỉ kiểm tra biểu mẫu và không có phiên.

Các lượt này dùng chung địa chỉ loopback, tiêu hao hạn mức refresh. Khi journey đăng nhập đúng, login vẫn trả200; đến full navigation vào trang giao bài, refresh bị trả **429**, AuthProvider không khôi phục được session, nên trang quay về login. Test timeout chờ nút `Tiếp tục chọn trò` tại `qa/journey/classroom.spec.ts:14`. Cookie vẫn tồn tại; không có bằng chứng cookie hỏng.

Tái hiện có log: [metadata trước sửa](../../output/chuong6-preparation/e2e-local-diagnostic-combined-before-01/results.json), [network log trước sửa](../../output/chuong6-preparation/e2e-local-diagnostic-combined-before-01/chrome-classroom-diagnostic.log). Log chỉ chứa status/path và cookie metadata, không token.

Chuỗi quan sát trước sửa: UI Chrome6/6 → Edge6/6 → journey login200 → refresh429 → redirect/login → timeout. Đây là lỗi isolation của nhóm UI test gây ảnh hưởng journey, không phải thiếu thời gian chờ nút.

## 2. Thay đổi

Sửa [qa/e2e/login.spec.ts](../../qa/e2e/login.spec.ts): trước mỗi ca biểu mẫu, browser context trả phản hồi chưa đăng nhập cho endpoint khôi phục phiên người lớn/trẻ, có xử lý CORS/preflight. Không có request bootstrap này đi vào limiter thật của API. Các assertion biểu mẫu/viewport cũ được giữ nguyên.

Nhóm UI này vốn chỉ kiểm tra chuyển vai trò/mã ngắn/hiện mật khẩu/tràn ngang. Phản hồi giả được giới hạn vào refresh trong file đó; không gọi đây là kiểm thử đăng nhập hợp lệ hoặc refresh thật.

Journey gốc **không thay đổi**: vẫn đăng nhập bằng fixture thật, cookie/refresh thật, Web/Nest/PostgreSQL thật, giao CLOCK_TIME, trẻ hoàn thành và giáo viên đọc trạng thái. Không tăng/tắt limiter, không tăng timeout, không thêm retry, không thay assertions journey bằng mock. Cấu hình bảo mật ứng dụng được giữ nguyên.

[qa/README.md](../../qa/README.md) được bổ sung giải thích phạm vi này để các lần mở rộng UI sau không vô tình dùng backend chung cho bootstrap không thuộc mục tiêu test.

## 3. Kiểm chứng trước/sau đúng điều kiện

Chạy lại cùng thứ tự Chrome UI → Edge UI → journey diagnostic trên cùng API, DB tạm mới, cùng ngưỡng rate limit. Sau sửa UI12/12 và journey1/1 đều đạt; refresh có phiên trả **200**, không còn429. Phản hồi401 đầu tiên của journey là trạng thái chưa có cookie trước đăng nhập, không phải lỗi test.

[Metadata sau sửa](../../output/chuong6-preparation/e2e-local-diagnostic-combined-after-01/results.json), [network log sau sửa](../../output/chuong6-preparation/e2e-local-diagnostic-combined-after-01/chrome-classroom-diagnostic.log).

Diagnostic là bản sao có instrumentation nên không dùng thay kết quả test gốc bên dưới. Kết quả trước sửa được giữ nguyên, không xóa khi chạy lại.

## 4. Chạy toàn bộ E2E hiện có

| Bộ test gốc | Phạm vi | Kết quả |
|---|---|---|
| `qa/e2e/login.spec.ts` — matrix | 2kịch bản ×3viewport ×Chrome/Edge/Firefox | 18/18 đạt |
| Cùng file — Chromium mặc định | 2kịch bản ×3viewport | 6/6 đạt |
| `qa/journey/classroom.spec.ts` | Chạy sau24ca UI trên cùng API, không reset limiter giữa nhóm | 1/1 đạt |
| API `test/**/*.e2e-spec.ts` | Đủ8file, Nest/Supertest với dependency mock theo suite | 91/91 đạt |

Các bộ trên không có skipped, failed hoặc retry trong các report được chọn. Browser suite có **25 lượt thực thi**, không phải25kịch bản nghiệp vụ độc lập. Hai thư mục Playwright có tổng3kịch bản logic hiện hữu; ma trận tạo nhiều lần thực thi. Không cộng91ca HTTP vào browser E2E như cùng một tầng.

Minh chứng browser: [metadata full run](../../output/chuong6-preparation/e2e-local-full-matrix-fix-01/results.json), [matrix HTML](../../output/chuong6-preparation/e2e-local-full-matrix-fix-01/login-matrix-html/index.html), [Chromium HTML](../../output/chuong6-preparation/e2e-local-full-matrix-fix-01/chromium-login-html/index.html), [journey HTML](../../output/chuong6-preparation/e2e-local-full-matrix-fix-01/chrome-classroom-html/index.html).

Minh chứng HTTP: [JSON](../../output/chuong6-preparation/e2e-fix/api-http.json), [metadata lệnh](../../output/chuong6-preparation/e2e-fix/api-http-run.json). Trong đó vẫn có ca xác nhận rate limit login/refresh hoạt động.

## 5. Kiểm tra lặp journey

Ngoài journey sau toàn bộ nhóm UI, chạy lại đúng test/config gốc với DB/API mới cho từng lượt. Không dùng `--retries` hoặc sửa timeout. Kết quả được xác minh và tổng hợp trong [verification.json](../../output/chuong6-preparation/e2e-fix/verification.json); raw data ở [lượt lặp1](../../output/chuong6-preparation/e2e-local-classroom-fresh-fix-repeat-01/results.json) và [lượt lặp2](../../output/chuong6-preparation/e2e-local-classroom-fresh-fix-repeat-02/results.json).

Kết quả **3/3 lượt journey gốc độc lập đạt**: một lượt sau toàn bộ24ca UI của full run, cộng hai lượt trên fixture mới. Không tính diagnostic vào tổng này. Đã xác minh không còn process nghe3415/4415/8000 hoặc container test của helper sau hoàn tất.

Các lần lặp xác minh với fixture độc lập, không khẳng định đã kiểm tra nhiều journey đồng thời cùng một trẻ. Kết quả lặp là bằng chứng ổn định bổ sung, không tăng số TC logic hoặc automation rate.

## 6. Môi trường và cách tái chạy

- Node22.20.0, pnpm10.34.9, Playwright1.56.1; Chrome/Edge có sẵn, Firefox1495 và Chromium1194 đúng phiên bản Playwright đã được chuẩn bị. Không nâng dependency hoặc sửa lockfile.
- Web production tại3415 đã build cho API4415; FastAPI8000. PostgreSQL16 container mới, dữ liệu fixture tổng hợp; không dùng DB hiện hữu. Các ca này không gọi AI thật, không đo KPI AI.
- Dùng [helper local Windows](../../output/chuong6-preparation/run_local_e2e.py), đặt `E2E_RUN_SUFFIX` mới cho mỗi lượt. Prefix `full-matrix-...` chạy đủ18matrix+6Chromium+journey; prefix `classroom-fresh-...` chạy riêng journey với DB/API mới. Helper giữ log/JSON/HTML và dọn các process/container do nó tạo.
- Runner Bash chuẩn vẫn ở `qa/journey/run.sh`. Không cần đổi cách chạy CI; sửa isolation nằm trong file UI test nên CI cũng dùng bản sửa đó.

## 7. Kết luận có giới hạn

OBS-E2E-001 được xử lý bằng cách cô lập đúng phạm vi UI test; regression tái hiện trước/sau và test gốc full run đều có minh chứng. Có thể dùng dòng defect này trong Defect Log, liên kết test/đợt chạy và diff. Chưa tạo/đóng issue trên tracker bên ngoài hoặc commit thay người dùng.

Các khoảng trống chức năng/metric trong backlog còn nguyên: test hiện có chưa phủ mọi yêu cầu; local pass không thay CI cuối, staging hay thực nghiệm người dùng. Graphify CLI/graph không có trong checkout này nên không cập nhật được graph; không cài thêm công cụ để thay đổi môi trường ngoài nhiệm vụ.
