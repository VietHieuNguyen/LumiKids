# Rà soát đủ 40 metric — cách đo và minh chứng còn thiếu

Các dòng dưới là đánh giá trạng thái hồ sơ đã đọc, không khẳng định không tồn tại hồ sơ bên ngoài repository. Không gọi AI thật, đo tải, truy cập staging hay khảo sát trong đợt audit. TC22-03 có bằng chứng cấu trúc; các số đo sản phẩm còn cần thu hoặc xác nhận trên RC.

Các đường dẫn có nhãn **đề xuất** là file cần tạo, chưa phải test/harness đang chạy. Ngưỡng cam kết giữ nguyên; Mức 5 rubric lưu riêng, không hạ yêu cầu theo lịch10 ngày.

## KPI-01 — Ca có ScoreCE/CS/SS/CDP và LEVEL khớp oracle tính tay / tổng ca đối chiếu

**Cam kết:** 100%.

**Hiện có:** Có domain smoke79; chưa có báo cáo golden độc lập toàn tầng cùng RC.

**File/công cụ:** [apps/api/src/modules/gameplay/domain/session-performance.spec.ts](../../apps/api/src/modules/gameplay/domain/session-performance.spec.ts), [apps/api/src/modules/evaluation-profile/domain/assessment-profile.spec.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-profile.spec.ts), [apps/api/test/assessment-profile.integration.ts](../../apps/api/test/assessment-profile.integration.ts).

**Còn phải thu/đo:** Golden cases CE/CS/SS/CDP/LEVEL, expected tính tay và actual chưa làm tròn; đủ trẻ/tuổi/scope/window/zero/null.

**Lịch:** W06, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## KPI-02 — Quyết định tăng/giảm/giữ đúng BR-18 / tổng ca

**Cam kết:** 100%.

**Hiện có:** Có smoke domain; chưa đủ bằng chứng DB tách tuổi/chỉ số/nhận xét.

**File/công cụ:** [apps/api/src/modules/adaptive/domain/adaptive-state.spec.ts](../../apps/api/src/modules/adaptive/domain/adaptive-state.spec.ts), [apps/api/src/modules/adaptive/domain/adaptive-replay.spec.ts](../../apps/api/src/modules/adaptive/domain/adaptive-replay.spec.ts), [apps/api/src/modules/adaptive/infrastructure/prisma-adaptive-states.spec.ts](../../apps/api/src/modules/adaptive/infrastructure/prisma-adaptive-states.spec.ts).

**Còn phải thu/đo:** Decision table 40/85, decrease-first, ladder, changedAt/30day/dedup và DB sources.

**Lịch:** W06, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## KPI-03 — Khóa tổ hợp kỳ vọng có ≥1 bản LIBRARY/ACTIVE hợp lệ / 96

**Cam kết:** 100%, 96/96.

**Hiện có:** Chưa có suite chuyên biệt/report96 được xác nhận.

**File/công cụ:** `apps/api/test/library-coverage.integration.ts` (**đề xuất, chưa có**).

**Còn phải thu/đo:** 96 expected keys từ expected-library-combinations-96.json, match DB ACTIVE LIBRARY và schema/assets hợp lệ; duplicate versions không tăng numerator.

**Lịch:** W08, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## KPI-04 — Yêu cầu COUNTING hợp lệ thực sự gọi AI trả nội dung qua hậu kiểm / tổng yêu cầu hợp lệ gọi AI

**Cam kết:** ≥90%.

**Hiện có:** Mock tests có; chưa có tập COUNTING live đo ≥90%.

**File/công cụ:** `qa/metrics/ai-live.mjs` (**đề xuất, chưa có**), [services/ai/tests/test_generation.py](../../services/ai/tests/test_generation.py).

**Còn phải thu/đo:** Manifest valid requests, calledAI, final validation, attempt errors/retries và numerator/denominator; chốt cỡ mẫu trước đo.

**Lịch:** W09, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## KPI-05 — Đầu cuối gửi yêu cầu→hiển thị kết quả hợp lệ, p50/p95/tỉ lệ đạt hạn/timeout

**Cam kết:** Giáo án/trò ≤20s; nhận xét ≤10s.

**Hiện có:** Có test percentiles provider-duration; chưa có thời gian end-to-end.

**File/công cụ:** `qa/metrics/ai-live.mjs` (**đề xuất, chưa có**), [apps/api/src/modules/token-usage/token-usage.service.spec.ts](../../apps/api/src/modules/token-usage/token-usage.service.spec.ts).

**Còn phải thu/đo:** t0 UI/API→t1 valid displayed, p50/p95, deadline-hit trên toàn request, timeout/errors; ≤20s lesson/game và ≤10s notes.

**Lịch:** W09, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## KPI-06 — Bản nháp nhận xét vi phạm hậu kiểm / tổng bản nháp kiểm tra

**Cam kết:** 0%, ≥30 bản.

**Hiện có:** Có validator/mock; chưa có ≥30 nhận xét live được rà độc lập.

**File/công cụ:** `qa/metrics/ai-review.json` (**đề xuất, chưa có**), [apps/api/src/modules/evaluation-profile/domain/assessment-draft-validator.spec.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-draft-validator.spec.ts).

**Còn phải thu/đo:** ≥30 final drafts cùng raw/rejected attempts, checklist/no unsupported claims, source AI/MOCK/TEMPLATE và reviewer; chốt đơn vị vi phạm.

**Lịch:** W09, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## KPI-07 — Payload còn định danh trực tiếp / tổng payload trong tập kiểm tra

**Cam kết:** 0%.

**Đo local 19/12/2026:** 0/27 payload mock còn định danh giả trong các trường đã kiểm tra. [9 đầu vào](../../apps/api/test/prompt-privacy.fixtures.ts) gồm tên nhiều từ trong lớp, email, điện thoại, ngày sinh có nhãn. Mỗi đầu vào đi qua 3 luồng, gồm [tạo game](../../apps/api/src/modules/game-generation/game-generation.spec.ts), [soạn và viết lại giáo án](../../apps/api/src/modules/lesson-plans/lesson-ai.service.spec.ts). Chạy `pnpm --filter api exec vitest run game-generation.spec.ts lesson-ai.service.spec.ts`.

**Giới hạn:** Kết quả tại biên gọi client và writer. [Kiểm tra allowlist nhận xét](../../apps/api/src/modules/evaluation-profile/infrastructure/http-draft-writer.spec.ts) tính riêng. Còn thiếu đo trên toàn bộ HTTP outbound, metadata tài sản, tên ngoài lớp và tên một từ. Không suy ra tỷ lệ rò rỉ thực tế.

## KPI-08 — Số ca FAMILY hoặc thao tác nhận xét làm đổi điểm/thích ứng

**Cam kết:** 0 ca.

**Hiện có:** Có no-criterion service và repository LIBRARY filter; chưa có invariant DB chuyên biệt.

**File/công cụ:** `apps/api/test/assessment-isolation.integration.ts` (**đề xuất, chưa có**).

**Còn phải thu/đo:** Before/after CE/CS/SS/CDP/AdaptiveState khi FAMILY complete và create/edit/publish/delete nhận xét; HOME+LIBRARY positive control.

**Lịch:** W04, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## KPI-09 — Truy cập trái quyền bị từ chối đúng status/code / tổng ca trái quyền

**Cam kết:** 100%.

**Hiện có:** Có nhiều permission tests rời rạc; thiếu manifest matrix quyền toàn endpoint/phạm vi.

**File/công cụ:** `apps/api/test/family.e2e-spec.ts` (**đề xuất, chưa có**), [apps/api/test/auth.e2e-spec.ts](../../apps/api/test/auth.e2e-spec.ts), [apps/api/test/assessment-profile.integration.ts](../../apps/api/test/assessment-profile.integration.ts).

**Còn phải thu/đo:** Role×owner×class×consent×grant×status, exact HTTP/code, side effects=0; link từng ca tới AC.

**Lịch:** W02, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## KPI-10 — Cập nhật hồ sơ/thông báo đúng đối tượng/nội dung / tổng lượt cần xử lý

**Cam kết:** 100%.

**Hiện có:** Có create/dedupe và transfer flush lỗi1→thành công2 với Delivery; chưa đủ max10/claim-race/rollback và SLA end-to-end.

**File/công cụ:** `apps/api/test/notification-outbox.integration.ts` (**đề xuất, chưa có**), [apps/api/test/assessment-profile.integration.ts](../../apps/api/test/assessment-profile.integration.ts), [apps/api/test/classrooms.integration.ts](../../apps/api/test/classrooms.integration.ts).

**Còn phải thu/đo:** Expected recipients/content, eventual terminal state, count/dedup, timestamps; profile≤5min, display≤5s, dashboard≤30s, notification≤5min theo SRS.

**Lịch:** W05, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## KPI-11 — Trung vị của từng cặp `(thủ công−có AI)/thủ công`

**Cam kết:** ≥30%.

**Hiện có:** Chưa có biên bản/timing pairs thực tế trong hồ sơ đọc.

**File/công cụ:** [docs/BIEU_MAU_THUC_NGHIEM_CHUONG_8.md](../../docs/BIEU_MAU_THUC_NGHIEM_CHUONG_8.md).

**Còn phải thu/đo:** Paired manual/AI times (>0 baseline), same task/quality, gồm review/sửa, median của từng pair saving≥30%; giữ order/trợ giúp.

**Lịch:** W10, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## KPI-12 — Lượt giáo viên tạo–lưu–mở lại giáo án đầy đủ/gắn đúng trò / tổng lượt thử

**Cam kết:** ≥80%.

**Hiện có:** Chưa có browser lesson chain hoặc kết quả tác vụ GV thật.

**File/công cụ:** `qa/journey/lesson-plan.spec.ts` (**đề xuất, chưa có**), [docs/BIEU_MAU_THUC_NGHIEM_CHUONG_8.md](../../docs/BIEU_MAU_THUC_NGHIEM_CHUONG_8.md).

**Còn phải thu/đo:** Số lượt tạo–lưu–mở lại đủ nội dung/gắn đúng trò / mọi lượt thực nghiệm; ≥80%, log trợ giúp và product validity.

**Lịch:** W10, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## KPI-13 — Lượt trẻ tự mở đúng bài và hoàn thành / tổng lượt giao được quan sát

**Cam kết:** ≥80%.

**Hiện có:** Journey tự động không đo trẻ tự hoàn thành; chưa có quan sát thật.

**File/công cụ:** [qa/journey/classroom.spec.ts](../../qa/journey/classroom.spec.ts), [docs/BIEU_MAU_THUC_NGHIEM_CHUONG_8.md](../../docs/BIEU_MAU_THUC_NGHIEM_CHUONG_8.md).

**Còn phải thu/đo:** Lượt giao được quan sát, trẻ mở đúng bài/complete và trợ giúp; ≥80%; ẩn danh và biên bản thực tế.

**Lịch:** W10, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## KPI-14 — Lượt tương tác khớp kịch bản chuẩn / tổng lượt kiểm tra

**Cam kết:** 100%.

**Hiện có:** Replay có; mapping duration/sequence DB cần bổ sung.

**File/công cụ:** `apps/api/src/modules/gameplay/infrastructure/prisma-play-session.repository.spec.ts` (**đề xuất, chưa có**), [apps/api/src/modules/gameplay/domain/session-replay.spec.ts](../../apps/api/src/modules/gameplay/domain/session-replay.spec.ts).

**Còn phải thu/đo:** Canonical event stream và DB event/performance actual, duplicate/conflict/order/time bounds; match100% trên tập chốt.

**Lịch:** W04, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## TC1-01 — Nhu cầu thực tế có biên bản hợp lệ

**Cam kết:** ≥3 bên liên quan **hoặc** ≥30 phiếu.

**Hiện có:** Chưa có bộ nhu cầu phỏng vấn/khảo sát được xác minh trong hồ sơ đọc.

**File/công cụ:** [docs/BIEU_MAU_THUC_NGHIEM_CHUONG_8.md](../../docs/BIEU_MAU_THUC_NGHIEM_CHUONG_8.md).

**Còn phải thu/đo:** ≥3 bên liên quan hoặc≥30 phiếu hợp lệ, raw data/biên bản/ngày thật; user test không tự thay khảo sát nhu cầu.

**Lịch:** W10, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## TC1-02 — So sánh giải pháp theo cùng tiêu chí nghiệp vụ

**Cam kết:** ≥3 giải pháp.

**Hiện có:** Danh mục tài liệu không thay bảng so sánh3 giải pháp theo cùng tiêu chí.

**File/công cụ:** [docs/TAI_LIEU_THAM_KHAO_CHUONG_2.md](../../docs/TAI_LIEU_THAM_KHAO_CHUONG_2.md).

**Còn phải thu/đo:** ≥3 giải pháp, cùng tiêu chí nghiệp vụ, phiên bản/URL/ngày đối chiếu và gap có nguồn; cần tra web khi thực hiện.

**Lịch:** W10, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## TC1-03 — KPI có công thức, nguồn, ngưỡng được thống nhất

**Cam kết:** ≥5 KPI; có hồ sơ xác nhận.

**Hiện có:** Có14 KPI định nghĩa; chưa xác minh bản ký Bước3.

**File/công cụ:** [docs/ke-hoach-chuong-6/THIET_KE_9_SHEET.md](../../docs/ke-hoach-chuong-6/THIET_KE_9_SHEET.md).

**Còn phải thu/đo:** ≥5 KPI có công thức/evidence/target, bản ký hoặc xác nhận ngày thật; không hồi tố.

**Lịch:** W12, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## TC1-04 — Tác vụ hoàn thành độc lập / tổng tác vụ thực nghiệm

**Cam kết:** ≥80% theo ảnh; ngưỡng TC2.7 Mức 5 lưu riêng 90%.

**Hiện có:** Chưa có task log thật.

**File/công cụ:** [docs/BIEU_MAU_THUC_NGHIEM_CHUONG_8.md](../../docs/BIEU_MAU_THUC_NGHIEM_CHUONG_8.md).

**Còn phải thu/đo:** Independent completion / tất cả tác vụ được giao theo protocol, assistance separate; ≥80% cam kết,90% TC2.7M5.

**Lịch:** W10, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## TC1-05 — Tiết kiệm thời gian nhận xét thủ công/có AI

**Cam kết:** Giảm ≥30%, dẫn kết quả KPI-11 thay vì đo/đếm lặp.

**Hiện có:** Chưa có đo trước–sau.

**File/công cụ:** [docs/BIEU_MAU_THUC_NGHIEM_CHUONG_8.md](../../docs/BIEU_MAU_THUC_NGHIEM_CHUONG_8.md).

**Còn phải thu/đo:** Dẫn dữ liệu KPI11, không tính thành một thí nghiệm mới; giảm≥30%.

**Lịch:** W10, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## TC22-01 — CF đạt toàn AC và có biên bản /16

**Cam kết:** 100%.

**Hiện có:** Có16CF mapping; chưa CF nào được nghiệm thu đầy đủ trong audit.

**File/công cụ:** [docs/MA_TRAN_AC_CHUONG_3.md](../../docs/MA_TRAN_AC_CHUONG_3.md).

**Còn phải thu/đo:** Mọi AC thuộc CF đạt và có biên bản; acceptedCF/16.

**Lịch:** W12, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## TC22-02 — AC cha được nghiệm thu đầy đủ /114

**Cam kết:** 100%; AC ghép cần đủ mọi điều kiện.

**Hiện có:** 114 AC có dữ liệu nguồn; chưa có acceptance runs đầy đủ.

**File/công cụ:** [docs/TRUY_VET_KIEM_THU_CHUONG_6.md](../../docs/TRUY_VET_KIEM_THU_CHUONG_6.md).

**Còn phải thu/đo:** Mọi129 nội dung điều kiện được chứng minh; accepted parentAC/114, không đếm links/test pass thay AC.

**Lịch:** W12, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## TC22-03 — FR/UC có AC /28

**Cam kết:** 100%; đo cấu trúc đặc tả, khác với kết quả nghiệm thu.

**Hiện có:** Cấu trúc28/28 FR-UC có AC đã được validator xác nhận; không phải chức năng đạt.

**File/công cụ:** [output/chuong6-preparation/srs-baseline-114.json](../../output/chuong6-preparation/srs-baseline-114.json).

**Còn phải thu/đo:** Lưu validator/hash SRS; 28/28 ở phạm vi cấu trúc, xác nhận liên kết sau khi gen workbook.

**Lịch:** W12, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## TC22-04 — Lỗi nghiêm trọng trong demo trực tiếp

**Cam kết:** 0 lỗi; có log/biên bản demo.

**Hiện có:** Có script một journey; chưa có biên bản demo RC đầy đủ.

**File/công cụ:** [qa/journey/classroom.spec.ts](../../qa/journey/classroom.spec.ts).

**Còn phải thu/đo:** Demo chính trên staging, video/biên bản giờ/SHA và lỗi nghiêm trọng0; rehearsal không thay demo thật.

**Lịch:** W12, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## TC22-05 — Triển khai truy cập được từ bên ngoài

**Cam kết:** Staging công khai và chạy các luồng chính; rubric TC2.2 còn yêu cầu người dùng thật.

[Bản triển khai công khai](../CI_CD_DEPLOYMENT.md) tại `272ef51` trả HTTP 200 cho trang đăng nhập và API cấu hình.

**File/công cụ:** [.github/workflows/ci.yml](../../.github/workflows/ci.yml).

Cần lưu biên bản thao tác nghiệp vụ từ mạng bên ngoài với người dùng thật trên cùng phiên bản.

Đã xác minh truy cập HTTP. Chưa nghiệm thu các luồng chính.

## TC22-06 — Mẫu trò qua tạo–lưu–giao–chơi–đọc kết quả /11

**Cam kết:** 11/11; 96 tổ hợp của KPI-03 là phép đo khác.

**Hiện có:** Có unit/runtime nhiều mẫu; journey browser hiện chỉ CLOCK_TIME.

**File/công cụ:** `qa/journey/game-catalog.spec.ts` (**đề xuất, chưa có**).

**Còn phải thu/đo:** 11 mẫu mỗi mẫu create/save/assign/play/result, report matrix; khác KPI03 96 tổ hợp.

**Lịch:** W07, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## TECH-01 — p95 API không AI tại 50 VU

**Cam kết:** ≤2s, workload định trước, có lỗi/timeout.

**Hiện có:** k6 hiện chỉ GET site-settings.

**File/công cụ:** [qa/performance/api.js](../../qa/performance/api.js).

**Còn phải thu/đo:** Workload API nghiệp vụ khôngAI,50VU,p95≤2s, errors/throughput, machine/data/network/warmup/repeats.

**Lịch:** W08, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## TECH-02 — `(p95_50/p95_10−1)×100`

**Cam kết:** ≤20%, cùng kịch bản/dữ liệu/môi trường.

**Hiện có:** Có compare10/50 settings; chưa workload đại diện và kết quả mới.

**File/công cụ:** [qa/performance/run.sh](../../qa/performance/run.sh).

**Còn phải thu/đo:** Giữ raw10/50 cùng env; (p95_50/p95_10−1)≤20%, baseline>0.

**Lịch:** W08, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## TECH-03 — Availability trong cửa sổ 14 ngày, mỗi phút

**Cam kết:** ≥99%; thiếu cửa sổ ghi Insufficient data.

**Hiện có:** Chưa thấy log đủ14 ngày;10 ngày mới không đủ.

**File/công cụ:** `qa/metrics/uptime.mjs` (**đề xuất, chưa có**).

**Còn phải thu/đo:** 14 ngày liên tiếp/20160mốc phút, web/API/DB và missing; lấy log lịch sử thật nếu có, thiếu ghi Insufficient data.

**Lịch:** W11, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## TECH-04 — Lỗi kỹ thuật tạo giáo án / yêu cầu hợp lệ

**Cam kết:** <1%, tối thiểu 200; không gộp sai retry.

**Hiện có:** Chưa có ≥200 lesson requests hợp lệ.

**File/công cụ:** `qa/metrics/ai-live.mjs` (**đề xuất, chưa có**).

**Còn phải thu/đo:** First/retry/final results; final errors/n<1%; n200 cho tối đa1 lỗi, không bỏ timeout/schema/provider errors.

**Lịch:** W09, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## TECH-05 — Argon2id và TLS thực tế

**Cam kết:** ≥19MiB, timeCost≥2, parallelism=1, TLS≥1.2.

**Hiện có:** Cấu hình19MiB/2/1 có; test hiện kiểm hash/verify, chưa đủ assertion tham số hoặc TLS thật.

**File/công cụ:** [apps/api/src/modules/auth/password.service.spec.ts](../../apps/api/src/modules/auth/password.service.spec.ts), [apps/api/src/modules/auth/password.service.ts](../../apps/api/src/modules/auth/password.service.ts).

**Còn phải thu/đo:** Assert hash encoding params với test password, deployment TLS≥1.2/cookie/revocation; chỉ xác minh chức năng/cấu hình.

**Lịch:** W11, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## TECH-06 — Bảo vệ họ tên/ngày sinh khi lưu, quản lý khóa

**Cam kết:** AES-256-GCM; tách trạng thái kết quả/backup nếu chưa kiểm chứng.

**Hiện có:** Có test mã hóa và [kiểm tra bản ghi trên PostgreSQL tạm](../../apps/api/test/classrooms.integration.ts).

**File/công cụ:** [apps/api/src/common/crypto/child-data-cipher.spec.ts](../../apps/api/src/common/crypto/child-data-cipher.spec.ts), [apps/api/src/prisma/prisma.service.ts](../../apps/api/src/prisma/prisma.service.ts).

**Còn phải thu/đo:** Đối chiếu vận hành khóa trên VPS, mã hóa kết quả ngoài trường hồ sơ trẻ và bản sao ngoài máy.

**Lịch:** W11, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** [Diễn tập local](../../infra/backup/README.md) ngày 19/12 với 2 trẻ giả, 1 tệp. Phục hồi và đọc lại thành công qua Prisma. Sai khóa, sai tên tệp, ghép nhầm snapshot hoặc sửa dữ liệu đều bị từ chối.

## TECH-07 — Tổ hợp màn hình×viewport×browser đạt / tổng đã chốt

**Cam kết:** 100%; không thay mẫu số bằng riêng login.

**Hiện có:** Login có matrix; chưa đủ màn hình nghiệp vụ.

**File/công cụ:** `qa/e2e/responsive.spec.ts` (**đề xuất, chưa có**), [playwright.config.ts](../../playwright.config.ts).

**Còn phải thu/đo:** Main screens×3viewport×3browser, screenshot/overflow/buttons thao tác, version; denominator chốt trước.

**Lịch:** W08, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## TECH-08 — Dòng core được thực thi / tổng dòng thực thi được

**Cam kết:** ≥70%, công bố phạm vi và report cùng SHA.

[Báo cáo local](CHUONG_6_KET_QUA_LOCAL.md) ghi nhận 1.265/1.572 dòng lõi (80,47%). CI đặt ngưỡng tối thiểu 70% cho ba mô-đun.

**File/công cụ:** [apps/api/vitest.config.ts](../../apps/api/vitest.config.ts), [.github/workflows/ci.yml](../../.github/workflows/ci.yml).

**Còn phải thu/đo:** Fresh RC line covered/total cả3module, HTML/JSON/lcov, include/exclude manifest và threshold≥70%.

Đã có phép đo local. Khi nộp cần đính kèm artifact của bản nghiệm thu.

## TECH-09 — Ca tự động / tổng ca logic trong kế hoạch

**Cam kết:** ≥70%, không bỏ manual/UAT để tăng tỉ lệ.

**Hiện có:** Chưa có registry TC logic đã chốt mẫu số.

**File/công cụ:** [docs/ke-hoach-chuong-6/THIET_KE_9_SHEET.md](../../docs/ke-hoach-chuong-6/THIET_KE_9_SHEET.md).

**Còn phải thu/đo:** Automation implemented/runnable logicalTC / mọi plannedTC≥70%; gồm manual/UAT, không nhân browser/rerun.

**Lịch:** W12, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## TECH-10 — Ca đạt / tổng ca bắt buộc theo kế hoạch

**Cam kết:** 100%; thêm gate CI cuối cùng SHA.

[CI trên PR #62](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50653065036) qua các job kiểm tra. Chưa đối chiếu tất cả ca của bản nghiệm thu.

**File/công cụ:** [.github/workflows/ci.yml](../../.github/workflows/ci.yml).

**Còn phải thu/đo:** CI RC mọi required instances pass, no hook errors/skip bị che, JSON từng suite + job conclusions; pass/planned=100%.

**Lịch:** W01, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## TECH-11 — Lint và defect Critical/Blocker còn mở

**Cam kết:** 0; phân tích tĩnh và product defect có nguồn riêng.

**Hiện có:** Có cấu hình scan/lint; chưa có snapshot tracker/static analysis hiện tại được xác minh.

**File/công cụ:** [qa/sonar-ci.py](../../qa/sonar-ci.py), [.github/workflows/ci.yml](../../.github/workflows/ci.yml).

**Còn phải thu/đo:** Fresh lint/sonar artifacts và tracker severity/fix/regression/retest; product defects tách issue tĩnh, Critical/Blocker0.

**Lịch:** W11, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## TECH-12 — Chặng pipeline hoạt động

**Cam kết:** ≥4 theo ảnh; Mức 5 TC2.6 yêu cầu ≥6 và deploy tự động, các metric lịch sử deploy/build/lead time.

Đã xác minh sáu chặng từ build đến triển khai tự động. Xem [số liệu và cách tính](../CI_CD_DEPLOYMENT.md).

**File/công cụ:** [.github/workflows/ci.yml](../../.github/workflows/ci.yml).

Mục tiêu Mức 5 còn cần tỷ lệ xanh ≥90%, ≥10 lần deploy tự động, thời gian ≤15 phút và minh chứng vận hành.

Ngày 21/12 ghi nhận 1 deployment thành công trong 17 phút. Chưa có thời gian CD sau tối ưu.

## TECH-13 — Giáo viên/phụ huynh tham gia thực nghiệm

**Cam kết:** ≥5 theo ảnh; Mức 5 TC2.7 cần ≥10 người đúng đối tượng.

**Hiện có:** Có biểu mẫu trống; chưa có danh sách người thật.

**File/công cụ:** [docs/BIEU_MAU_THUC_NGHIEM_CHUONG_8.md](../../docs/BIEU_MAU_THUC_NGHIEM_CHUONG_8.md).

**Còn phải thu/đo:** ≥5 GV/PH theo cam kết; nếu M5≥10 đúng đối tượng, danh sách ẩn danh/ngày/biên bản; người chơi trẻ không thay mẫu người lớn SUS.

**Lịch:** W10, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## TECH-14 — SUS trung bình

**Cam kết:** ≥68/100 theo ảnh; Mức 5 TC2.7 cần ≥80; không phải % hài lòng.

**Hiện có:** Chưa có10 đáp án/người và score thật.

**File/công cụ:** [docs/BIEU_MAU_THUC_NGHIEM_CHUONG_8.md](../../docs/BIEU_MAU_THUC_NGHIEM_CHUONG_8.md).

**Còn phải thu/đo:** Đủ10 câu1–5 từng người, odd x−1/even5−x,sum×2.5; mean≥68cam kết/80M5; không phải%hài lòng.

**Lịch:** W10, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.

## TECH-15 — Vòng cải tiến theo phản hồi

**Cam kết:** ≥1; Mức 5 cần đo lại và so sánh định lượng.

**Hiện có:** Chưa có feedback→fix→vòng 2 đã đo được xác minh.

**File/công cụ:** [docs/BIEU_MAU_THUC_NGHIEM_CHUONG_8.md](../../docs/BIEU_MAU_THUC_NGHIEM_CHUONG_8.md).

**Còn phải thu/đo:** ≥1vòng cải tiến, issues/commit và trước–sau cùng protocol; nếu M5 phải đo lại, không chỉ nêu đã sửa.

**Lịch:** W10, xem [backlog](BACKLOG_KIEM_THU_10_NGAY.md). **Kết quả:** chưa điền số đo mới.
