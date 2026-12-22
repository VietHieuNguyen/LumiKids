# Chuẩn bị mở rộng Playwright — TC2.5

Trạng thái triển khai và bảng truy vết được ghi tại [E2E TC2.5 — phạm vi và truy vết](E2E_TC2_5_TRUY_VET.md). Nội dung dưới đây giữ baseline của lượt chuẩn bị để đối chiếu phạm vi.

## Phạm vi và baseline

- Yêu cầu từ ảnh: “E2E | Mở rộng Playwright cho sinh game AI, giáo án, phụ huynh và đánh giá trẻ | TC2.5 | P0”. Đây là tiêu đề phạm vi; ảnh không có acceptance criteria chi tiết.
- Rà soát trên `origin/dev` tại `5517bc7dda6f1191c33a77ea4e483c480e743715` sau khi fetch/pull. Nhánh làm việc vẫn là `feat/system-reviews-and-surveys` và đã fast-forward tới cùng SHA.
- Bản này chuẩn bị triển khai, chưa bổ sung test hay thay đổi mã sản phẩm; chưa chạy browser E2E hoặc xác nhận CI hiện tại đạt.
- Jira liên quan: [SCRUM-71](https://lumikid.atlassian.net/browse/SCRUM-71), “Nghiệm thu E2E các luồng nghiệp vụ bốn vai trò”, hiện To Do. Nội dung yêu cầu giao bài → chơi → CDP/Adaptive → nhận xét → phụ huynh; thêm gia đình độc lập, quyền chia sẻ, mất mạng, gửi lại và dữ liệu rỗng. Đây là phiếu liên quan, chưa xác nhận là phiếu trong ảnh. Browser/responsive được phiếu này dẫn sang SCRUM-96.
- Không có `graphify-out/graph.json` hoặc wiki tại thời điểm rà soát nên đọc mã trực tiếp.

## Những gì đã có

| Nhóm | Mã hiện tại | Assertion thực tế |
|---|---|---|
| UI đăng nhập | `qa/e2e/login.spec.ts` | 6 kịch bản: chuyển vai trò/validation, hiện mật khẩu, xóa thông tin trên máy chung, chuẩn hóa mã trẻ, timeout và thử lại cho hai vai trò. Có mock request trong browser. |
| Landing | `qa/e2e/landing-static.spec.ts`, `landing-pairing.spec.ts` | 4 kịch bản: hai cảnh reduced motion, thử lại 3D, tương tác ghép bóng. |
| Lớp học | `qa/journey/classroom.spec.ts` | Giáo viên giao CLOCK_TIME → trẻ chơi hai câu → API trả COMPLETED → giáo viên thấy hoàn thành sau reload. Nội dung game được seed sẵn. |
| Giáo án | `qa/journey/lesson-family.spec.ts:22` | Tạo nháp thủ công, sửa tiêu đề, PUT 200, reload giữ tiêu đề và mở trình chiếu; kiểm tra tràn ngang ở ba kích thước. |
| Phụ huynh | `qa/journey/lesson-family.spec.ts:43` | Đăng nhập, thêm trẻ, mở chi tiết và thấy tên; kiểm tra nút submit ban đầu và tràn ngang. |
| Runner | `playwright.config.ts`, `qa/journey/run.sh` | Tách UI và journey bằng LUMI_JOURNEY; journey dùng PostgreSQL tạm, migration và API thật; UI có matrix browser/viewport. |
| CI | `.github/workflows/ci.yml` | UI matrix và journey đã nằm trong job application; thu JUnit/HTML và tổng hợp bằng `qa/quality/results.py`. |

Kiểm kê runner đã chạy thành công bằng `--list`:

- Mặc định: **30 lượt thực thi / 3 file**, tương ứng 10 kịch bản × 3 viewport Chromium.
- `PLAYWRIGHT_MATRIX=1`: **90 lượt thực thi / 3 file**, tương ứng 10 × 3 viewport × Chrome/Edge/Firefox.
- `LUMI_JOURNEY=1`: **3 kịch bản / 2 file**, project `classroom`.

Đây là kết quả phát hiện test, không phải số test đã chạy đạt. `qa/README.md` và một số tài liệu Chương 6 vẫn mô tả baseline cũ hai ca login/một journey; cần cập nhật cùng PR triển khai.

## Khoảng trống cần xử lý

1. **Sinh game AI:** chưa có Playwright mở trang tạo game, sinh nội dung, chơi thử, xác nhận đã duyệt, lưu rồi mở lại. CLOCK_TIME hiện tại không kiểm chứng AI; source `game-generation.service.ts` cho thấy loại này được dựng deterministic. Chọn COUNTING cho luồng AI của giáo viên.
2. **Giáo án:** chưa đi qua “Soạn với AI”, viết lại một phần, áp dụng/hoàn tác, gắn version trò chơi, lưu đủ nội dung và chuyển COMPLETE. Mã UC-AI trong tên test hiện tại không chứng minh đã gọi AI.
3. **Phụ huynh:** chưa có browser kiểm chứng bài chơi gia đình, lịch sử, nhận xét đã duyệt, xin vào lớp/consent hoặc từ chối quyền với trẻ khác.
4. **Đánh giá trẻ:** journey hiện chỉ kiểm tra trạng thái bài hoàn thành; chưa đối chiếu performance/criterion/profile/trend hay nhận xét giáo viên và việc phụ huynh nhìn thấy chúng.
5. **Ca lỗi và biên:** thiếu browser regression cho timeout/hạn mức AI, lưu khi chưa duyệt, trạng thái rỗng, quyền khác chủ sở hữu và gửi lại event trong các luồng trên.

Các test HTTP/DB hiện hữu là nguồn fixture/oracle để tái sử dụng, không được tính thay browser E2E: `apps/api/test/game-generation.e2e-spec.ts`, `family-lesson.e2e-spec.ts`, `lesson-plans.integration.ts`, `assessment-profile.integration.ts`, `teacher-assessments.integration.ts`.

## Ma trận triển khai đề xuất

Các ID dưới đây là ID kế hoạch, chưa phải acceptance criteria đã được nghiệm thu.

| ID | Luồng qua UI | Kết quả cần chứng minh |
|---|---|---|
| GAME-01 | Giáo viên sinh COUNTING → preview → duyệt → lưu → mở lại | Gateway test nhận request; ảnh hiển thị; chưa duyệt thì không lưu; lưu đúng nội dung/version/nhóm tuổi và đọc lại được. |
| GAME-02 | Sinh game gặp lỗi/timeout hoặc đầu ra không hợp lệ → thử lại | UI báo lỗi đúng, hết loading, không tự tạo version; lần thử hợp lệ sau đó dùng được. Giữ rate limit thật. |
| LESSON-01 | Soạn giáo án AI → sửa và gắn game → lưu → reload | Đủ các phần/hoạt động, đúng versionId; bản nháp AI chỉ được lưu sau thao tác người lớn. |
| LESSON-02 | AI viết lại một phần → thay nội dung → hoàn tác/lưu | Chỉ phần được chọn thay đổi; hủy/hoàn tác đúng; reload phản ánh đúng bản đã lưu. |
| LESSON-03 | Hoàn tất giáo án thiếu dữ liệu rồi bổ sung | Không cho COMPLETE khi thiếu; bổ sung đủ và mở lại vẫn đúng trạng thái/nội dung. |
| FAMILY-01 | Phụ huynh chọn trò FAMILY → giao con chơi → xem lịch sử | Bài chơi/kết quả được lưu đúng trẻ; hoạt động luyện tập FAMILY không thay đổi điểm đánh giá trường/CDP/Adaptive. |
| FAMILY-02 | Xin vào lớp qua mã mời → đồng ý chia sẻ → giáo viên duyệt | Đúng quan hệ gia đình/lớp và quyền xem sau duyệt; từ chối hoặc thiếu consent không tạo quyền. |
| FAMILY-03 | Phụ huynh khác mở URL hồ sơ/lịch sử/nhận xét | Không lộ dữ liệu của trẻ không liên kết; kiểm tra response chính xác và thông báo UI. |
| ASSESS-01 | Trẻ hoàn thành bài LIBRARY → giáo viên mở hồ sơ | Đối chiếu sự kiện, performance, CriterionEvaluation và hồ sơ với tập kết quả tính tay; đọc profile qua UI/API thật. |
| ASSESS-02 | Nhiều lượt chơi theo quy tắc hồ sơ → xem trạng thái/trend | Đủ bằng chứng thì đúng mức; thiếu bằng chứng thì hiện trạng thái chưa đủ, không tự suy “đạt”. |
| ASSESS-03 | Giáo viên viết nháp → duyệt nhận xét → phụ huynh xem | Nháp không hiện cho phụ huynh; bản đã duyệt hiển thị đúng; nhận xét thủ công không làm thay đổi điểm tính từ gameplay. |
| RESILIENCE-01 | Mất mạng/gửi lại batch event khi chơi | Không nhân đôi event hoặc kết quả; UI phục hồi và cùng session chỉ hoàn tất một lần. |

## Dữ liệu và hạ tầng test

- Mỗi lần chạy dùng DB tạm riêng như runner hiện tại. Thêm giáo viên thứ hai, hai gia đình, trẻ có liên kết lớp và trẻ FAMILY độc lập; có fixture consent mới/cũ và lịch sử chơi đủ/thiếu bằng chứng.
- Seed ảnh ACTIVE và metadata tối thiểu cho COUNTING. Runner hiện chỉ đặt S3_ENDPOINT ở cổng 4499, không khởi động storage; cần storage test/MinIO riêng và ảnh fixture để browser preview thật. Không dựa vào kho ảnh hay DB đang sử dụng.
- CI mặc định dùng HTTP gateway test tại biên Nest → AI, phản hồi hợp lệ theo contract cùng kịch bản lỗi có kiểm soát; UI → Nest → DB và kiểm tra metadata vẫn thật. Không mock response generate/save ngay trên browser trong luồng thành công chính.
- Gateway giả chứng minh luồng tích hợp ứng dụng, không chứng minh FastAPI/Gemini hoặc chất lượng model. Nếu cần nghiệm thu AI ngoài hệ thống, bổ sung run smoke riêng với dịch vụ/provider thật và ghi rõ phạm vi, chi phí, kết quả; không trộn với CI ổn định.
- `qa/journey/run.sh` hiện xóa AI_SERVICE_TOKEN và không khởi động AI gateway; phải bổ sung lifecycle/startup/readiness/cleanup cho gateway test. Secret tạo riêng từng run, không ghi vào log.
- Đánh giá thực tế tại baseline: `PrismaPlaySessionRepository.commitAppend()` gọi refresh snapshot sau transaction; `PendingAssessmentSweeper` xử lý refresh lỗi và dữ liệu hết hạn. Không giả định đã có BullMQ worker chỉ từ mô tả kiến trúc. Dùng polling theo trạng thái mong đợi, không sleep cố định hay tăng timeout để che lỗi.
- Lấy oracle điểm/số lượt tối thiểu/cửa sổ thời gian từ quy tắc đã xác minh; kỳ vọng tính tay bằng fixture độc lập, không gọi chính hàm tính sản phẩm để tạo expected.
- Mỗi test có tên/tài khoản/dữ liệu riêng; tách browser context theo vai trò. Không dùng thứ tự file để truyền dữ liệu; không để nhiều worker tranh cùng tài khoản có limiter AI.
- Giữ cô lập refresh trong ca UI login hiện có; journey vẫn kiểm tra đăng nhập/cookie thật.

## Các file dự kiến

- Giữ regression hiện có trong `qa/journey/classroom.spec.ts` và `lesson-family.spec.ts`.
- Thêm lần lượt `qa/journey/game-generation.spec.ts`, `lesson-ai.spec.ts`, `family.spec.ts`, `assessment-profile.spec.ts` và helper/fixture dùng chung khi cần.
- Mở rộng `qa/journey/seed.mjs`, `run.sh`; thêm gateway test và dữ liệu ảnh trong `qa/journey/fixtures/`.
- Cập nhật `playwright.config.ts` và `.github/workflows/ci.yml` khi thêm project/artifact; đưa journey vào report có tên phản ánh đủ phạm vi thay vì chỉ classroom/login.
- Giữ trace ở chế độ tắt cho journey đăng nhập thật như hiện tại cho tới khi có cơ chế loại thông tin phiên. SCRUM-71 yêu cầu trace khi lỗi: cần chọn cách thu trace sau bước login và kiểm tra trace không chứa cookie/token/password trước khi upload; nếu chưa bảo đảm thì ghi rõ khoảng trống minh chứng.
- Cập nhật `qa/README.md` và bảng truy vết test → FR/AC đã xác minh. Không chỉnh SRS hay schema DB để phục vụ test này.

## Thứ tự thực hiện và điều kiện hoàn thành

1. Chuẩn bị helper vai trò, fixture độc lập, gateway/storage và runner; chạy lại 3 journey hiện hữu.
2. Làm GAME-01/02 và LESSON-01/02/03.
3. Làm FAMILY-01/02/03 và ASSESS-01/02/03; bổ sung RESILIENCE-01 sau khi có oracle và batch fixture.
4. Chạy local, xử lý lỗi và chạy lại; đưa đủ suite bắt buộc vào CI cùng SHA, lưu HTML/JUnit và bằng chứng an toàn.

Điều kiện hoàn thành: tất cả ca bắt buộc đạt ở cùng commit; không skip hoặc dùng retry để che lỗi; có bằng chứng UI và dữ liệu/API tương ứng, truy vết ca thuận/âm/biên; report tách kịch bản logic khỏi số lượt chạy browser. Hạng mục này đóng góp bằng chứng TC2.5, không tự chứng minh toàn bộ ngưỡng coverage/tự động hóa/0 Critical–Blocker của TC2.5.

## Kiểm tra đã thực hiện trong lượt chuẩn bị

- `git fetch origin dev`, `git pull --ff-only origin dev`: thành công; HEAD và origin/dev cùng `5517bc7`.
- Ba lệnh `pnpm exec playwright test --list` tương ứng mặc định, matrix và journey: thành công, số liệu như trên. Không khởi chạy web/API/DB hay provider AI.
- Công cụ sẵn có: Node 22.20.0, pnpm 10.34.9, Docker CLI 29.7.2. Chưa kiểm tra Docker daemon/browser binaries/build readiness trong lượt này.
- Máy Windows có `C:\WINDOWS\system32\bash.exe`; chưa xác nhận WSL chạy được runner Linux. Helper cũ `output/chuong6-preparation/run_local_e2e.py` có thể tham khảo nhưng chỉ theo dõi baseline cũ; cần cập nhật danh mục/hash test và launcher trước khi dùng cho suite mở rộng.
- Sandbox Windows lỗi khởi tạo tiến trình; các lệnh Git/đọc mã/kiểm kê đã chạy bằng cơ chế escalation được công cụ chấp thuận. Không cài thêm dependency.
- Các tài liệu và file chưa commit của người dùng được giữ nguyên. Thay đổi duy nhất do lượt chuẩn bị tạo ra là tài liệu này.
