# E2E TC2.5 — phạm vi triển khai và truy vết

## Kết quả xác nhận local

Ngày 22/12/2026, nhánh `codex/e2e-tc25`, HEAD nền `5517bc7` với phần triển khai chưa commit. Lượt journey cuối giữ nguyên 21 file test/config trong toàn bộ thời gian chạy, được đối chiếu bằng [source manifest](../test-results/journey/runs/2026-12-22T02-25-44-960Z-8d8e96b7/source-manifest.json).

| Kiểm tra | Kết quả |
|---|---|
| Production build (`pnpm build`, API URL test loopback) | Đạt, 4 task |
| TypeScript suite và Node test gateway/trace (`pnpm test:journey:check`) | Đạt, 2/2 Node test |
| Lint workspace (`pnpm lint`) | Đạt, 0 lỗi; API còn 9 cảnh báo ở mã hiện hữu |
| Toàn bộ journey (`pnpm test:journey --built`) | **15/15 đạt**, 0 skip, 0 flaky, 0 lỗi ngoài test, không test retry; 389,3 giây |
| UI matrix Chrome/Edge/Firefox × mobile/tablet/desktop | **90/90 đạt**, không skip/retry; khoảng 3,1 phút |
| Whitespace (`git diff --check`) | Đạt |

Bằng chứng journey: [HTML](../test-results/journey/runs/2026-12-22T02-25-44-960Z-8d8e96b7/html/index.html), [JSON](../test-results/journey/runs/2026-12-22T02-25-44-960Z-8d8e96b7/results.json), [JUnit](../test-results/journey/runs/2026-12-22T02-25-44-960Z-8d8e96b7/junit.xml). Các lượt điều tra trước đó được giữ riêng và không cộng vào số đạt của lượt này. PostgreSQL/MinIO tạm đã được runner dọn sau khi kết thúc.

Bằng chứng UI matrix: [HTML](../test-results/tc25-browser-matrix/html/index.html), [JUnit](../test-results/tc25-browser-matrix/junit.xml). Đây là 10 kịch bản UI × 9 tổ hợp browser/viewport, tách với 15 journey nghiệp vụ. Hai file JUnit đã được kiểm tra bằng chính `qa/quality/results.py` dùng trong CI; không có failure/error/skipped. Đây là kết quả local Windows, chưa xác nhận một run CI Linux từ xa.

`graphify update .` đã được gọi nhưng chưa thực thi được vì máy không có lệnh `graphify`; checkout cũng chưa có `graphify-out/graph.json`. Không cài thêm dependency hoặc thay đổi schema/SRS.

## Cách kiểm chứng

Suite có 15 kịch bản logic trong 6 file Playwright. Mỗi lần chạy launcher tạo PostgreSQL 16 và MinIO riêng, chạy migration/seed, khởi động NestJS và gateway HTTP fixture, sau đó chạy Next production và browser. Không sử dụng DB, bucket, tài khoản hay model bên ngoài của người dùng.

Gateway fixture thay biên Nest → AI; request từ browser, đăng nhập/cookie, phân quyền, validation, chấm điểm, lưu/đọc DB và đọc ảnh MinIO đều thật. Các lỗi quota, timeout và nội dung sai được tạo ở gateway, không trả response generate/save giả ngay trong browser. `RESILIENCE-01` cố ý làm mất phản hồi sau khi API đã commit.

Giới hạn rate của sản phẩm được giữ nguyên. Helper chờ trước điều hướng/lời gọi sinh game để dùng cửa sổ limiter thật; không trì hoãn request đang chạy, không tăng limiter. HTTP gateway timeout được cấu hình 1 giây trong môi trường test để kiểm chứng timeout thật của client; không tăng deadline để che lỗi. Suite chạy một worker và không retry. `--max-failures=1` chỉ phục vụ điều tra; một lượt dừng sớm không được tính là toàn bộ suite đạt.

## Truy vết assertion

Nguồn yêu cầu: [LumiKids_SRS.md](nguon/LumiKids_SRS.md). Liên kết dưới đây chỉ ra phần được kiểm chứng; một ca không mặc nhiên nghiệm thu toàn bộ AC ghép hoặc toàn bộ FR.

| Kịch bản | File | FR/UC và phần được kiểm chứng |
|---|---|---|
| GAME-01 | `qa/journey/game-generation.spec.ts` | FR-5.2 AC-01/02/04: COUNTING đi qua gateway, nội dung hợp lệ và preview ảnh; chơi sai/đúng rồi duyệt. FR-5.1 AC-02/03: UI và API từ chối lưu chưa duyệt, lưu/mở lại đúng version, nội dung, tuổi và độ khó. |
| GAME-02 (3 biến thể) | `qa/journey/game-generation.spec.ts` | FR-5.2 AC-02/03: quota, deadline thật của HTTP client, đầu ra không hợp lệ; không tạo version khi lỗi; người dùng có thể gửi yêu cầu hợp lệ tiếp theo. Không đo SLA model thật. |
| LESSON-01/03 | `qa/journey/lesson-ai.spec.ts` | UC-AI-01: form → AI draft → người lớn xem/gắn trò/lưu; sinh draft chưa tạo giáo án. UC-AI-02/04: sửa, chặn COMPLETE khi thiếu mục tiêu, hoàn thành và reload giữ đủ các phần/versionId. |
| LESSON-02 | `qa/journey/lesson-ai.spec.ts` | UC-AI-02, phần viết lại: gợi ý chưa thay bản gốc, giữ nội dung cũ, áp dụng/hoàn tác, chỉ lưu sau thao tác người dùng; các phần khác giữ nguyên. |
| FAMILY-01 | `qa/journey/family.spec.ts` | FR-4.4/FR-5.5: phụ huynh chọn game FAMILY cho đúng trẻ, trẻ chơi, xem lịch sử/chi tiết; không ghi CriterionEvaluation, không thay CDP/Adaptive. Bao gồm lịch sử rỗng ban đầu. |
| FAMILY-02 | `qa/journey/family.spec.ts` | FR-1.8 AC-01/02(a)/03: tạo mã, chọn con, thiếu consent bị chặn ở UI/API, đồng ý rồi giáo viên duyệt. FR-1.9 AC-02/03: rời lớp và giáo viên mất quyền đọc đánh giá. |
| FAMILY-03 | `qa/journey/family.spec.ts` | FR-3.4/FR-4.1/FR-4.3: guardian khác không đọc profile/trend/history/notes (404), UI không hiện tên trẻ; giáo viên ngoài lớp không đọc profile. |
| ASSESS-01 + RESILIENCE-01 | `qa/journey/assessment-profile.spec.ts` | FR-3.5/FR-3.6 AC-02/05: chơi qua UI, mất phản hồi sau commit, outbox gửi lại; replay thủ công cùng batch accepted=0; DB chỉ có 5 event và một kết quả. FR-4.1 AC-01/02/03: performance/điểm session đúng, profile chưa đủ bằng chứng trả LEVEL_0/null. |
| ASSESS-02 | `qa/journey/assessment-profile.spec.ts` | FR-4.1 AC-02/03/04/05: 3 lượt/3 ngày/2 bộ/15 câu → CS=100/Mức 4; CDP vẫn chưa đủ ở các chỉ số khác; profile guardian khớp giáo viên; trend có ba ngày. FR-4.2 AC-01: target chuyển EASY → MEDIUM. |
| ASSESS-03 | `qa/journey/assessment-profile.spec.ts` | FR-3.1 và FR-4.3 AC-01: nháp chưa hiện cho phụ huynh; phát hành rồi UI/API trả đúng nội dung; số đánh giá, điểm và Adaptive không đổi. |
| Journey lớp học cũ | `qa/journey/classroom.spec.ts` | FR-5.3/5.4: giáo viên giao CLOCK_TIME v1, trẻ hoàn thành hai câu, giáo viên reload thấy hoàn thành. Chọn rõ v1 để độc lập với các version fixture mới. |
| Giáo án/phụ huynh cũ | `qa/journey/lesson-family.spec.ts` | Regression tạo/sửa/lưu/mở lại nháp thủ công và thêm/mở hồ sơ trẻ; kiểm tra tràn ngang ở ba kích thước. |

## Fixture và oracle

- Các tài khoản theo nhóm test; browser context tách theo vai trò. Không chia sẻ phiên người lớn với trẻ.
- Hai session lịch sử của ASSESS-02 có 5 đáp án đúng ngay/session, 100 điểm, ở hai ngày và hai version. Không seed snapshot CS/SS/CDP/Adaptive. Browser tạo session thứ ba: phép tính kỳ vọng `(100 + 100 + 100) / 3 = 100`, tổng 15 câu, ba ngày và hai bộ. Expected không gọi hàm chấm điểm của sản phẩm.
- ASSESS-01 bắt đầu không có session. Sau khi chơi 5 câu đúng ngay, session được 100 nhưng profile chưa đủ 3 lượt/2 ngày/2 bộ/15 câu, nên CS=null/LEVEL_0.
- FAMILY dùng scope riêng và kiểm tra dữ liệu chấm điểm trước/sau. Nhận xét thủ công cũng được đối chiếu dữ liệu trước/sau.
- Chỉ đọc các trường nghiệp vụ cần làm bằng chứng qua `fixtures/evidence.mjs`; helper từ chối DB ngoài loopback/cổng tạm/tên DB journey.

## Chạy và đọc báo cáo

```text
pnpm test:journey:check
pnpm test:journey
pnpm test:journey --built --grep GAME-01
```

`--built` yêu cầu build sẵn với `NEXT_PUBLIC_API_URL=http://127.0.0.1:4415`. Launcher in đường dẫn `test-results/journey/runs/<run-id>/`. Mỗi run giữ JSON, HTML, JUnit và artifact riêng. `journey.xml` ở root phục vụ `qa/quality/results.py` của CI. Mở HTML bằng `pnpm exec playwright show-report <run-dir>/html`.

Khi lỗi có screenshot và trace đã loại HTTP headers/bodies, cookies, token/password và resource blob. Trace thô chỉ dùng trong quá trình xử lý, không đưa vào report. Hai Node test trong `qa/journey-fixtures.test.mjs` kiểm tra gateway contract/auth và loại dữ liệu phiên khỏi ZIP trace.

Workflow `application` chạy kiểm tra TypeScript/fixture và đầy đủ journey với PostgreSQL/MinIO tạm, thu report cùng các tầng kiểm thử hiện có. Kết quả local không xác nhận một run CI từ xa đã đạt.

## Giới hạn

Không nghiệm thu chất lượng Gemini/FastAPI thật, mọi loại trò, toàn bộ matrix quyền/consent-v1, mọi điều kiện biên của công thức hay mọi FR/AC. Không dùng 15 journey hoặc số lượt browser làm mẫu số tỷ lệ tự động hóa. Các điều kiện coverage lõi, CI cuối cùng và Critical/Blocker của TC2.5 cần bằng chứng riêng.
