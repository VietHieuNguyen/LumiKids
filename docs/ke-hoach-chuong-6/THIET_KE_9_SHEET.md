# Thiết kế bộ chín sheet cho hồ sơ Chương 6

Đây là đặc tả để gen workbook ở bước tiếp theo, theo đúng chín tab trong ảnh 7. Chưa tạo workbook hoặc điền kết quả nghiệm thu giả. Baseline hiện hành: **16 CF, 28 FR/UC, 114 AC cha**, giữ đủ 129 nội dung điều kiện qua AC đơn/(a)/(b). Chỉ dùng bản cam kết thực tế để xác nhận ngày ký và người duyệt.

## 1. Chín tab và cấu trúc dữ liệu

| Thứ tự / tên tab | Mỗi dòng đại diện | Các cột cần có | Nguồn nhập |
|---|---|---|---|
| 1. **Test Plan** | Một mục kế hoạch hoặc một hạng mục công việc | Plan ID, baseline, mục tiêu/rubric, phạm vi, tầng, ưu tiên, môi trường, dữ liệu, công cụ/version, điều kiện vào/ra, người chạy/người duyệt, ngày dự kiến/thực tế, rủi ro, dependency | README kế hoạch 10 ngày, SRS, manifest/config; vai trò do nhóm điền |
| 2. **Commitment Metrics** | Một metric thuộc ảnh 3–6 | Metric ID, nhóm/TC, tên, định nghĩa, tử số, mẫu số, đơn vị, chiều so sánh, mục tiêu cam kết, ngưỡng rubric riêng, cỡ mẫu tối thiểu, cửa sổ, tác vụ/phạm vi, nguồn đo/Run ID, giá trị thực, trạng thái, giới hạn | 40 metric trong ảnh; SRS NFR; protocol và raw data thật |
| 3. **Requirements** | Một AC cha trong bảng chính; thêm bảng CF và FR/UC ở bên dưới hoặc bên phải | Baseline, CF ID, FR/UC ID, tiêu đề, AC ID, nội dung đầy đủ gồm (a)/(b), mã cũ, ưu tiên/rủi ro, nguồn/section/hash, người nghiệm thu, kết luận | `srs-baseline-114.json`, SRS, ma trận AC hiện hành |
| 4. **Business Rules** | Một BR | BR ID, nội dung nguyên văn, version, tham số/ngưỡng, FR/AC liên quan, tình huống quyết định, source file/function, test liên quan, ngoại lệ/giới hạn | BR-01–BR-24, code thực tế |
| 5. **Test Cases** | Một ca logic ổn định với một bộ input/kỳ vọng xác định | TC ID, version, tên, tầng, loại thuận/âm/biên, ưu tiên, automation Yes/No/Planned, trạng thái thiết kế, tiền điều kiện, dữ liệu/fixture, bước, oracle/kết quả kỳ vọng, cleanup, source path/function/line, lệnh/selector, dependency thật/mock, owner | Test có sẵn được review; ca bổ sung thiết kế từ điều kiện chưa được chứng minh |
| 6. **Traceability Matrix** | Một liên kết điều kiện AC ↔ TC ↔ BR/metric | Baseline, CF, FR/UC, AC ID, condition ID, legacy baseline/ID, BR ID, Metric ID, TC ID, phạm vi assertion, loại ca, trạng thái review bao phủ, khoảng trống | Ánh xạ 129→114 + test đã đọc; nhiều–nhiều bằng nhiều dòng |
| 7. **Test Execution** | Một TC/biến thể/môi trường/lần thử trong một run; bảng manifest run riêng trên cùng tab | Run ID, TC ID/version, scenario/variant, browser/viewport nếu có, attempt, first/final, planned/required, commit+dirty/hash, SRS baseline, start/end/timezone, actual, status, exit/suite status, evidence URL/path, defect ID, executor | Vitest JSON, TAP đã parse, pytest JUnit, Playwright report, k6 JSON, raw AI/UAT |
| 8. **Defect Log** | Một defect hoặc quan sát cần phân loại | Defect ID, tracker URL, loại Product/Test/Environment/Documentation, tiêu đề, mức độ, priority, môi trường/SHA, TC/AC, bước tái hiện, expected/actual, evidence, trạng thái, owner, nguyên nhân đã xác nhận/giả thuyết, commit sửa, regression TC, retest run, reviewer | Tracker thật + lỗi baseline được tái hiện; không tự tạo issue đã đóng |
| 9. **Test Summary** | Một tổng hợp theo run/release/module/tầng và một cổng nghiệm thu | Release/SHA/SRS, ngày chốt, ca kế hoạch/đã chạy/pass/fail/skip/blocked/not-run, automation, coverage core, AC/CF được nghiệm thu, defect mở, số tầng đã chạy, CI cuối/run URL, 40 metric trạng thái, quyết định/ngoại lệ/người duyệt | Công thức tham chiếu các tab trên; kết quả không nhập lại bằng tay |

Giữ đúng chín tab; raw report nằm ngoài workbook và được link. Không nhét raw log lớn, secrets hoặc thông tin cá nhân vào ô. Không thêm tab thứ mười cho danh sách CF: đặt bảng 16 CF và bảng 28 FR/UC trong Requirements. Có thể đặt bảng input 96 tổ hợp ở vùng riêng của Commitment Metrics hoặc đính kèm JSON.

## 2. Khóa và quy tắc truy vết

- Dùng `SRS-114AC-2026-12-19` + `FR-1.1/AC-03(a)` để xác định điều kiện. ID cũ `FR-1.1/AC-04` luôn phải kèm baseline 129. Một ID trùng chuỗi nhưng khác baseline có thể mang nội dung khác.
- TC ID logic giữ ổn định qua rerun; runtime variants có `Variant ID` riêng. `API-U-xxxx` trong index cũ là ID bản ghi lịch sử, không tự trở thành TC ID ổn định của mọi lần chạy.
- Khóa Execution: `Run ID + TC ID + Variant ID + Environment ID + Attempt`. Cùng test chạy lại hoặc cùng TC được dẫn bởi nhiều AC không tăng số ca logic trong kế hoạch.
- Một TC có thể chứng minh nhiều AC nhưng phải ghi phạm vi assertion cho từng liên kết. Một AC nhiều điều kiện chỉ đạt khi tất cả điều kiện cần thiết có bằng chứng hợp lệ. Liên kết source hoặc có tên test chưa phải bao phủ đầy đủ.
- Quyền nghiệm thu độc lập kết quả runner: có thể TC Pass nhưng AC vẫn Partial vì chưa kiểm tra browser/DB hoặc điều kiện còn lại.

Ví dụ chuyển baseline: `FR-1.1/AC-03(a)` giữ AC-03 cũ về phiên/sid; `(b)` giữ AC-04 cũ về refresh/cookie/quyền. Test logout đạt chưa đủ kết luận AC-03 mới đạt nếu refresh/cookie chưa kiểm chứng.

## 3. Danh mục 40 metric cần nhập đủ

### 3.1. KPI nghiệp vụ — 14 dòng

| ID | Nội dung/phép đo | Mục tiêu cam kết | Loại bằng chứng cần có |
|---|---|---|---|
| KPI-01 | Ca có ScoreCE/CS/SS/CDP và LEVEL khớp oracle tính tay / tổng ca đối chiếu | 100% | Golden fixtures do tính độc lập; không gọi chính hàm đang test làm expected |
| KPI-02 | Quyết định tăng/giảm/giữ đúng BR-18 / tổng ca | 100% | Decision table có biên 40/85 và điều kiện tuổi/chỉ số/mức/thời gian |
| KPI-03 | Khóa tổ hợp kỳ vọng có ≥1 bản LIBRARY/ACTIVE hợp lệ / 96 | 100%, 96/96 | 96 khóa cụ thể + truy vấn DB, không đếm tổng phiên bản |
| KPI-04 | Yêu cầu COUNTING hợp lệ thực sự gọi AI trả nội dung qua hậu kiểm / tổng yêu cầu hợp lệ gọi AI | ≥90% | Live input manifest, request/attempt, validation/final status; deterministic không vào mẫu |
| KPI-05 | Đầu cuối gửi yêu cầu→hiển thị kết quả hợp lệ, p50/p95/tỉ lệ đạt hạn/timeout | Giáo án/trò ≤20s; nhận xét ≤10s | UI/API timing và operation ID, không chỉ duration provider |
| KPI-06 | Bản nháp nhận xét vi phạm hậu kiểm / tổng bản nháp kiểm tra | 0%, ≥30 bản | Rà nội dung + validator, định nghĩa rõ raw bị chặn và final được cung cấp |
| KPI-07 | Payload còn định danh trực tiếp / tổng payload trong tập kiểm tra | 0% | Thu payload tổng hợp tại outbound; lớp lọc tên/email/điện thoại và hợp đồng tối thiểu |
| KPI-08 | Số ca FAMILY hoặc thao tác nhận xét làm đổi điểm/thích ứng | 0 ca | Snapshot trước/sau DB; positive control LIBRARY vẫn góp điểm |
| KPI-09 | Truy cập trái quyền bị từ chối đúng status/code / tổng ca trái quyền | 100% | Matrix vai trò×quan hệ×scope×trạng thái×endpoint; xác nhận không có tác dụng phụ |
| KPI-10 | Cập nhật hồ sơ/thông báo đúng đối tượng/nội dung / tổng lượt cần xử lý | 100% | DB/outbox/delivery, poll tới terminal state, thời gian SLA riêng |
| KPI-11 | Trung vị của từng cặp `(thủ công−có AI)/thủ công` | ≥30% | Thử nghiệm ghép cặp, chất lượng đầu ra tương đương, giữ thời gian review/sửa |
| KPI-12 | Lượt giáo viên tạo–lưu–mở lại giáo án đầy đủ/gắn đúng trò / tổng lượt thử | ≥80% | Người thật, phiếu tác vụ và kết quả độc lập; E2E chỉ là hỗ trợ kỹ thuật |
| KPI-13 | Lượt trẻ tự mở đúng bài và hoàn thành / tổng lượt giao được quan sát | ≥80% | Quan sát có người chăm sóc/giáo viên và dữ liệu ẩn danh; ghi mức trợ giúp |
| KPI-14 | Lượt tương tác khớp kịch bản chuẩn / tổng lượt kiểm tra | 100% | Replay sự kiện và đối soát eventId/sequence/attempt/hint/duration theo contract |

### 3.2. Tính thực tiễn — 5 dòng

| ID | Metric | Mục tiêu |
|---|---|---|
| TC1-01 | Nhu cầu thực tế có biên bản hợp lệ | ≥3 bên liên quan **hoặc** ≥30 phiếu |
| TC1-02 | So sánh giải pháp theo cùng tiêu chí nghiệp vụ | ≥3 giải pháp |
| TC1-03 | KPI có công thức, nguồn, ngưỡng được thống nhất | ≥5 KPI; có hồ sơ xác nhận |
| TC1-04 | Tác vụ hoàn thành độc lập / tổng tác vụ thực nghiệm | ≥80% theo ảnh; ngưỡng TC2.7 Mức 5 lưu riêng 90% |
| TC1-05 | Tiết kiệm thời gian nhận xét thủ công/có AI | Giảm ≥30%, dẫn kết quả KPI-11 thay vì đo/đếm lặp |

### 3.3. Hoàn thiện và khối lượng — 6 dòng

| ID | Metric | Mục tiêu |
|---|---|---|
| TC22-01 | CF đạt toàn AC và có biên bản /16 | 100% |
| TC22-02 | AC cha được nghiệm thu đầy đủ /114 | 100%; AC ghép cần đủ mọi điều kiện |
| TC22-03 | FR/UC có AC /28 | 100%; đo cấu trúc đặc tả, khác với kết quả nghiệm thu |
| TC22-04 | Lỗi nghiêm trọng trong demo trực tiếp | 0 lỗi; có log/biên bản demo |
| TC22-05 | Triển khai truy cập được từ bên ngoài | Staging công khai và chạy các luồng chính; rubric TC2.2 còn yêu cầu người dùng thật |
| TC22-06 | Mẫu trò qua tạo–lưu–giao–chơi–đọc kết quả /11 | 11/11; 96 tổ hợp của KPI-03 là phép đo khác |

### 3.4. Kỹ thuật và vận hành — 15 dòng

| ID | Metric | Mục tiêu cam kết / điều kiện |
|---|---|---|
| TECH-01 | p95 API không AI tại 50 VU | ≤2s, workload định trước, có lỗi/timeout |
| TECH-02 | `(p95_50/p95_10−1)×100` | ≤20%, cùng kịch bản/dữ liệu/môi trường |
| TECH-03 | Availability trong cửa sổ 14 ngày, mỗi phút | ≥99%; thiếu cửa sổ ghi Insufficient data |
| TECH-04 | Lỗi kỹ thuật tạo giáo án / yêu cầu hợp lệ | <1%, tối thiểu 200; không gộp sai retry |
| TECH-05 | Argon2id và TLS thực tế | ≥19MiB, timeCost≥2, parallelism=1, TLS≥1.2 |
| TECH-06 | Bảo vệ họ tên/ngày sinh khi lưu, quản lý khóa | AES-256-GCM; tách trạng thái kết quả/backup nếu chưa kiểm chứng |
| TECH-07 | Tổ hợp màn hình×viewport×browser đạt / tổng đã chốt | 100%; không thay mẫu số bằng riêng login |
| TECH-08 | Dòng core được thực thi / tổng dòng thực thi được | ≥70%, công bố phạm vi và report cùng SHA |
| TECH-09 | Ca tự động / tổng ca logic trong kế hoạch | ≥70%, không bỏ manual/UAT để tăng tỉ lệ |
| TECH-10 | Ca đạt / tổng ca bắt buộc theo kế hoạch | 100%; thêm gate CI cuối cùng SHA |
| TECH-11 | Lint và defect Critical/Blocker còn mở | 0; phân tích tĩnh và product defect có nguồn riêng |
| TECH-12 | Chặng pipeline hoạt động | ≥4 theo ảnh; Mức 5 TC2.6 yêu cầu ≥6 và deploy tự động, các metric lịch sử deploy/build/lead time |
| TECH-13 | Giáo viên/phụ huynh tham gia thực nghiệm | ≥5 theo ảnh; Mức 5 TC2.7 cần ≥10 người đúng đối tượng |
| TECH-14 | SUS trung bình | ≥68/100 theo ảnh; Mức 5 TC2.7 cần ≥80; không phải % hài lòng |
| TECH-15 | Vòng cải tiến theo phản hồi | ≥1; Mức 5 cần đo lại và so sánh định lượng |

SUS tính cho từng người từ đủ 10 đáp án 1–5: câu lẻ lấy `x−1`, câu chẵn lấy `5−x`, cộng và nhân 2,5; sau đó tính trung bình người. Không thay người thiếu đáp án bằng điểm 0 hoặc tự điền. Nguồn phương pháp: [MeasuringU](https://measuringu.com/sus/); bản phiếu/bản dịch cần chốt trước thực nghiệm. Không dùng SUS cho trẻ 3–6 tuổi như bảng tự điền của người lớn.

## 4. Cách tính tránh kết luận sai

**Tự động hóa:** numerator = số TC logic đã triển khai tự động có selector/script chạy được; denominator = toàn TC logic thuộc kế hoạch chốt, gồm manual/UAT. Automation Planned không thuộc numerator. Rerun, retry và matrix browser không tự làm tăng số TC logic. Báo riêng execution instances khi cần. Automation rate là chỉ số triển khai, pass rate là chỉ số kết quả.

**Pass theo kế hoạch:** `Pass_required / Planned_required`; Planned gồm Pass+Fail+Error+Skip+Blocked+NotRun sau khi quy về một kết quả được chọn cho mỗi TC/variant/môi trường bắt buộc. Nếu chỉ báo `Pass/(Pass+Fail)` sẽ bỏ mất phần chưa chạy; được báo phụ kèm tên rõ. Baseline rỗng phải ghi “Chưa có dữ liệu”, không 0%/100% tùy tiện.

**AC:** không cộng số link test; đếm AC cha nghiệm thu đủ mọi điều kiện. **CF:** chỉ đạt khi mọi AC thuộc CF đạt và có biên bản tương ứng. `FR có AC` chỉ xác nhận SRS đầy đủ tiêu chí, không xác nhận chức năng đã chạy.

**Coverage:** source là report core cùng run/SHA; số covered và total lấy từ công cụ. Coverage là bằng chứng thực thi code, không thay oracle đúng nghiệp vụ hoặc tỉ lệ AC đạt.

**AI:** một operation có thể nhiều attempt và nhiều nhận xét. Chốt đơn vị từng metric, giữ liên kết operation→request→attempt. Timeout/lỗi/đầu ra không hợp lệ không được mất khỏi raw data. Count AI/MOCK/TEMPLATE riêng.

## 5. Công thức mẫu khi gen XLSX

Khi tạo workbook, dùng table/named ranges nếu engine hỗ trợ; dưới đây là quy ước công thức, chưa phải địa chỉ ô đã tồn tại:

```text
AutomationRate = IF(PlannedLogicalCases=0,"Chưa có dữ liệu",AutomatedLogicalCases/PlannedLogicalCases)
PlannedPassRate = IF(PlannedRequiredInstances=0,"Chưa có dữ liệu",PassedRequiredInstances/PlannedRequiredInstances)
ACAcceptanceRate = AcceptedParentACs/114
CFAcceptanceRate = AcceptedCoreFunctions/16
VersionCoverage = ValidExpectedCombinations/96
LoadGrowth = IF(P95_10<=0,"Chưa đủ dữ liệu",P95_50/P95_10-1)
LessonTechnicalErrorRate = IF(ValidLessonRequests<200,"Chưa đủ mẫu",FinalTechnicalErrors/ValidLessonRequests)
```

Ô Actual trống khác 0. Mục tiêu/đơn vị/so sánh tách cột để không viết một công thức so sánh chuỗi “≥70%”. Trạng thái metric gồm `Not measured`, `Insufficient data`, `Pass`, `Fail`, `Blocked`; chỉ xét Pass sau khi đủ mẫu/cửa sổ, có source và điều kiện đo hợp lệ. Không dùng IFERROR(...,0) làm thiếu dữ liệu trông như không lỗi.

## 6. Quy tắc trình bày và kiểm tra workbook sắp tạo

Giữ nguyên thứ tự/tên chín tab; freeze dòng nhãn/cột ID, filter, wrap các cột văn bản, rộng đủ đọc và hyperlink tới file/report. Ô cần người nhập có màu riêng; kết quả tính bằng công thức. Màu trạng thái kèm chữ, không chỉ đỏ/xanh. Kết quả cũ gắn `Historical` và đúng baseline; không prefill Pass cho 114 AC.

Kiểm tra trước bàn giao: đúng 16 CF/28 FR/114 AC cha, đủ 129 nội dung, 24 BR và 40 metric; tất cả khóa ngoại tồn tại; không TC/Run ID trùng ngoài biến thể hợp lệ; không cộng rerun; không có Pass thiếu evidence; không Critical/Blocker chưa phân loại bị ẩn; không lỗi công thức hoặc mẫu số rỗng bị biến thành 100%; mọi sheet đọc được ở zoom thường.

Hồ sơ gốc và [ISTQB về truy vết](https://istqb.org/wp-content/uploads/2024/11/ISTQB_CTFL_Syllabus_v4.0.1.pdf) là căn cứ thiết kế. Các ngưỡng nghiệm thu do ảnh/rubric/SRS của dự án quy định, không phải ngưỡng chung do ISTQB ban hành.
