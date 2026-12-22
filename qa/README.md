# Kiểm tra LumiKids

[Báo cáo chất lượng, kiểm thử, lịch sử deploy và nợ kỹ thuật](../docs/progress/2026-12-21-quality.md)

[Tra cứu công cụ và tài khoản](../docs/CONG_CU_LUMIKIDS.md) · [Tổng quan LumiKids](../Readme.md)

Chạy từ thư mục gốc với Node 22, pnpm theo package.json và Docker. Journey hỗ trợ Windows và Linux; các script Bash/k6 vẫn cần môi trường Linux.

## Thực nghiệm và phân tích tĩnh

[Sổ UAT ngoại tuyến và kịch bản](uat/README.md) · [Rà soát SonarQube](../docs/progress/2026-12-21-sonar-review.md)

## Playwright

```bash
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm test:ui
```

Chọn từng test trong UI để chạy và xem thao tác. Dùng `pnpm test:browser` để chạy toàn bộ hoặc `pnpm test:browser --headed` để xem trình duyệt. Sau khi chạy, mở báo cáo bằng `pnpm test:report`.

Playwright dùng web ở localhost:3000 nếu có, hoặc tự chạy Next.js dev. CI chạy bản build production trên 127.0.0.1:3415. Suite UI có 10 kịch bản: 6 ca đăng nhập và 4 ca landing, ở 360×800, 768×1024 và 1280×720. Mặc định Chromium tạo 30 lượt thực thi; matrix Chrome/Edge/Firefox tạo 90. Để chạy matrix trên máy đã có Chrome/Edge/Firefox, đặt `PLAYWRIGHT_MATRIX=1` rồi chạy `pnpm test:browser`. Đây không phải 90 luồng nghiệp vụ độc lập.

Các ca biểu mẫu cô lập request khôi phục phiên người lớn/trẻ bằng phản hồi chưa đăng nhập trong browser context của từng ca. Chúng không kiểm tra đăng nhập thật và không tiêu hao hạn mức refresh của backend đang chạy. Nếu để các ca này gọi API thật trên nhiều browser/viewport rồi chạy journey cùng API, refresh có thể trả 429 dù login vừa thành công. Không tăng/tắt rate limit để làm test xanh; luồng classroom bên dưới vẫn dùng login, cookie và refresh thật.

## Journey TC2.5: game AI, giáo án, gia đình và đánh giá

Dừng web dev trước khi build hoặc dùng một checkout riêng. Chạy `pnpm test:journey` để build, tạo PostgreSQL 16 và MinIO tạm trên loopback, migrate/seed dữ liệu tổng hợp, khởi động gateway AI fixture và API, rồi chạy 15 journey. Runner tự dọn các container/process do nó tạo, kể cả khi test thất bại. Mỗi lần chạy có DB và secret mới; không seed vào DATABASE_URL của người gọi.

- Cần Docker daemon, image `postgres:16`, `cgr.dev/chainguard/minio:latest` và browser Chromium (hoặc PLAYWRIGHT_CHANNEL=chrome). Cổng 3415/4415 phải trống; DB/storage dùng cổng ngẫu nhiên. Không cần Bash/OpenSSL cho journey.
- `pnpm test:journey:check` kiểm tra TypeScript và contract gateway/loại thông tin phiên khỏi trace. `pnpm test:journey --built` tái sử dụng build đã tạo với NEXT_PUBLIC_API_URL=http://127.0.0.1:4415; `--grep GAME-01` chạy ca chọn lọc. Thêm `--headed` để xem browser.
- GitHub Actions chia theo file với ba runner độc lập. Xem các artifact `journey-reports-1`, `journey-reports-2`, `journey-reports-3` và cộng kết quả JUnit của ba nhóm trong cùng run. Để chạy lại một nhóm tại máy đã build, dùng `pnpm test:journey --built --shard=1/3`. Chạy lần lượt nếu dùng chung máy vì web và API cần cổng cố định.
- Mỗi lượt có HTML, JSON, JUnit và artifact dưới `test-results/journey/runs/<run-id>/`; runner in đường dẫn. Mở bằng `pnpm exec playwright show-report <thư-mục-run>/html`. `journey.xml` ở root phục vụ script tổng hợp CI.
- Các ca dùng đăng nhập/API/DB/MinIO thật, gateway AI HTTP trả fixture sau Nest. Không gọi Gemini hay chứng minh chất lượng model. Không thay đổi rate limit: helper giãn lượt gọi theo cửa sổ thật; suite chạy một worker, không retry. Thời gian test có thể bao gồm chờ limiter.
- Khi lỗi, giữ screenshot và trace đã loại HTTP headers/bodies, token/password và resource blob. Trace phục vụ thao tác/DOM; không dùng để phân tích HTTP payload. File trace thô được xử lý trong thư mục tạm và xóa sau xử lý.
- Phủ COUNTING → preview/duyệt/lưu; lỗi AI/quota/timeout/đầu ra sai và thử lại; AI giáo án/gắn game/viết lại/hoàn tác/COMPLETE; FAMILY practice không tính điểm; mã mời/consent/duyệt/rút chia sẻ; từ chối người ngoài; gameplay/điểm/profile/trend/Adaptive; nhận xét nháp/phát hành; mất phản hồi sau commit và dedup event.
- Fixture đủ bằng chứng có hai session lịch sử 100 điểm, mỗi session 5 câu, ở hai ngày và hai version. Browser tạo lượt thứ ba 5 câu: kỳ vọng CS=100, Mức 4; CDP vẫn chưa đủ vì các chỉ số khác chưa có bằng chứng. Không seed snapshot kết quả.
- Xem [kế hoạch và truy vết TC2.5](../docs/KE_HOACH_E2E_TC2_5.md). Chưa suy kết quả suite này thành toàn bộ ngưỡng nghiệm thu TC2.5 hoặc mọi dạng trò chơi.

## k6 với 50 phiên giáo viên độc lập

Từ thư mục gốc trên Linux, để trống cổng 4415 và chạy

```bash
bash qa/journey/run.sh --teacher-load
```

Script build API, tạo PostgreSQL 16 tạm trên cổng ngẫu nhiên và áp dụng migration vào DB này. Script tạo tài khoản thử, chạy API trên loopback và dùng image k6 1.4.2 với mạng host. Sau khi khởi động thử 1 VU trong 5 giây, k6 lần lượt chạy 10 và 50 VU trong 60 giây mỗi lượt. Pool mặc định là 10 kết nối. Khi kết thúc, script dừng API và container PostgreSQL tạm.

Mỗi người dùng ảo luân phiên đọc danh sách lớp, danh sách giáo án và cài đặt trang, nghỉ 1 giây sau mỗi yêu cầu. Các tài khoản tải mới tạo chưa có lớp hoặc giáo án riêng. Bài đo này chưa đánh giá tài khoản có nhiều dữ liệu hay hoạt động ghi. Tránh chạy build hoặc test khác trong khi đo.

Đọc đường dẫn log được in sau `k6 report`. So sánh lại bằng `node qa/metrics/check-load.mjs <đường-dẫn-log>`. Script trả mã lỗi khi kiểm tra HTTP thất bại, p95 vượt 2 giây hoặc p95 tăng hơn 20% từ 10 lên 50 VU. Lưu cả lượt không đạt khi lập báo cáo.

Muốn đo pha ổn định, chạy `C6_LOAD_PROFILE=steady bash qa/journey/run.sh --teacher-load`. Mỗi mức 10 hoặc 50 VU tăng tải 20 giây, chờ 10 giây, đo 60 giây rồi hạ tải 5 giây. Ghi rõ profile khi báo cáo. Xem [kết quả từng lượt](../docs/ke-hoach-chuong-6/CHUONG_6_KET_QUA_LOCAL.md).

## k6 cho một endpoint

Chạy API local ở cổng 4000 với dữ liệu thử nghiệm. `pnpm test:load` kiểm tra GET /api/v1/site-settings trong 5 giây. Kết quả JSON ở `test-results/k6/`. Chỉ chạy `pnpm test:load compare` trên môi trường test dành riêng cho đo tải. Lệnh dùng Docker host network và chạy lần lượt 10 rồi 50 người dùng ảo, mỗi mức 60 giây, nghỉ 1 giây giữa các yêu cầu.

Mỗi mức yêu cầu phản hồi thành công và p95 ≤ 2 giây. Nếu cả hai đạt, script kiểm tra p95 ở 50 người tăng tối đa 20% so với 10 người. Lưu hai báo cáo cùng SHA, cấu hình máy và dữ liệu mẫu trước lần chạy kế tiếp. Một endpoint chưa đại diện cho NFR-1 và NFR-3 toàn hệ thống.

## CI

Xem [workflow](../.github/workflows/ci.yml) trên PR, khi push main/dev hoặc khi chạy thủ công. Các job kiểm tra lịch sử Git, AI và ứng dụng chạy độc lập. Mỗi lần chạy có PostgreSQL 16 riêng. Không đặt TEST_DATABASE_URL trỏ vào cơ sở dữ liệu đang sử dụng.

- AI dùng Python 3.13. Chạy `pnpm --filter "@lumikids/ai-client..." run build` ở root trước để có schema. Trong services/ai, cài `python -m pip install -r requirements-dev.txt`, chạy `ruff check app tests` và `python -m pytest -q`.
- Tải `ai-results` để xem JUnit. Với [dev 272ef51](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50641595869), báo cáo API và trình duyệt nằm trong `quality-reports`. Từ [PR #62](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50653065036), tải `api-coverage` cho `coverage/lcov.info`, `coverage-core/coverage-summary.json` và `unit.json`. Báo cáo HTTP, tích hợp, Playwright HTML và trace khi có lỗi vẫn ở `quality-reports`. CI đặt ngưỡng 70% dòng trên ba mô-đun `gameplay`, `evaluation-profile`, `adaptive`. Xem [cách thu minh chứng](../docs/CI_CD_DEPLOYMENT.md).
- Gitleaks dùng quy tắc trong `.gitleaks.toml` và các fingerprint lịch sử trong `.gitleaksignore`. Kiểm tra nguồn từng cảnh báo trước khi thêm ngoại lệ.
- Không đính kèm dữ liệu khảo sát gốc, phiên đăng nhập hoặc dữ liệu trẻ thật vào issue, trace hay log.

[Workflow container](../.github/workflows/stack.yml) kiểm tra riêng Docker, Nginx, monitoring và phục hồi. Để chạy phần backup sau khi build image local, dùng `./infra/backup/test-seal.sh && ./infra/backup/test.sh`. Xem [biên bản và giới hạn](../infra/backup/README.md).

## SonarQube

Chạy `docker compose -f infra/compose.sonar.yml up -d` và truy cập [dashboard local](http://127.0.0.1:19000/dashboard?id=lumikids). Máy mới cần đổi mật khẩu quản trị khi đăng nhập lần đầu, tạo project key `lumikids` và tạo project analysis token. Đặt token trong biến môi trường SONAR_TOKEN. Không dùng token local cho Cloud.

Từ checkout sạch, sau khi build API, chạy các lệnh sau. Script dùng mã đã commit ở HEAD và báo cáo coverage của lần chạy hiện tại. Chỉ gửi bản chụp mã vào SonarQube local.

```bash
pnpm --filter api exec vitest run --coverage --coverage.reporter=lcov
bash qa/sonar.sh
```

Dashboard local dùng cơ sở dữ liệu tích hợp cho phát triển. Dừng bằng `docker compose -f infra/compose.sonar.yml stop`. Giữ volume để bảo toàn tài khoản và lịch sử.

CI mặc định tạo SonarQube Community mới trên runner, công bố số liệu trong Step Summary và artifact sonar-metrics. Job thất bại nếu có Blocker, Critical hoặc trùng lặp vượt 3%. Coverage toàn repo hiện chỉ nhận LCOV của API, nên không thể dùng để kết luận độ phủ từng mô-đun theo rubric.

Nếu chuyển sang SonarQube Cloud, cấu hình secret SONAR_TOKEN cùng hai repository variables SONAR_ORGANIZATION và SONAR_PROJECT_KEY. Khi đó job sử dụng quality gate của Cloud. PR từ fork tiếp tục chạy Community.
