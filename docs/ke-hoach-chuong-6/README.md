# Chuẩn bị Chương 6 — kế hoạch kiểm thử và hồ sơ minh chứng

**Kết quả mới** có tại [Chương 6](CHUONG_6_KET_QUA_LOCAL.md), [hướng dẫn chạy và bảo vệ](HUONG_DAN_MINH_CHUNG_LOCAL.md) và [phụ lục Excel 9 sheet](../../outputs/01a28c7e-bcd3-70e2-b0b7-d7d127b0435c/LumiKids-Chuong-6.xlsx). Các phần kế hoạch, audit và số liệu trước lần chạy này là tài liệu lịch sử.

Ngày rà soát: **19/12/2026**. Mã đang đọc: nhánh `dev`, commit `bd8a1c66b8b882db1b5010f35a041f289fbe33a3`. Người dùng đã cập nhật thời hạn còn **10 ngày** và cho phép chỉnh SRS khớp cam kết, giữ đầy đủ nội dung/chức năng. Đây là hồ sơ chuẩn bị theo bảy ảnh; chưa phải kết luận nghiệm thu hay bộ Excel đã chốt. Các thay đổi tài liệu đang ở working tree, chưa commit.

**Đã bổ sung kết quả audit từng mục:** [114 AC / 129 điều kiện](RA_SOAT_114_AC.md), [40 metric](RA_SOAT_40_METRIC.md), [backlog file test và minh chứng theo 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md). Ba tài liệu này là đầu vào để triển khai, chưa phải kết quả chạy test mới.

**Preflight local sau audit:** [Báo cáo môi trường](../../output/chuong6-preparation/local-readiness/REPORT.md). PostgreSQL tạm đã chạy **51/51 integration**, Python venv chạy **53/53 offline**, một request AI thật trả200; Chrome/Edge headless chạy được nhưng workspace đang thiếu package Playwright. Đây là kết quả local có phạm vi riêng, chưa phải CI cuối hoặc nghiệm thu114AC.

**Cập nhật sau cài dependency và E2E:** [Báo cáo khởi động/chạy E2E](../../output/chuong6-preparation/e2e-local/SUMMARY.md). Playwright đã sẵn sàng, Web/API build thành công, login Chrome6/6 và Edge6/6. Journey lỗi ở lượt đầu nhưng test gốc chạy riêng trên DB/API mới đã đạt; giữ OBS-E2E-001 về độ ổn định, chưa kết luận CI cuối100%.

**Kết quả mới nhất sau sửa OBS-E2E-001:** [Điều tra và xác nhận E2E](SUA_LOI_JOURNEY_E2E.md). Đã cô lập bootstrap phiên của UI test để không tiêu hao limiter thật; journey vẫn gọi API/DB thật. Xác nhận **25/25 lượt browser**, **91/91 HTTP/API** và **3/3 lượt journey gốc độc lập**, không skip/retry ở các report được chọn. Đây vẫn là kết quả local, không thay CI cuối hoặc nghiệm thu các AC chưa được bao phủ.

## Đọc theo thứ tự này

1. Tài liệu này: hiện trạng, các điểm lệch và thứ tự thực hiện.
2. [Bản đồ yêu cầu, KPI, mã nguồn và câu hỏi bảo vệ](BAN_DO_KIEM_THU_VA_BAO_VE.md).
3. [Hướng dẫn chạy và lưu bằng chứng](HUONG_DAN_CHAY_TEST.md).
4. [Thiết kế đúng chín sheet](THIET_KE_9_SHEET.md).

Đầu ra máy đọc được và smoke test mới nằm tại [output/chuong6-preparation](../../output/chuong6-preparation/). SRS và hai ma trận hiện hành đã được đồng bộ baseline mới; các chương 1/3/6 có thông báo chuyển baseline. Nội dung báo cáo cũ chưa được viết lại toàn bộ. **Raw log/JSON ngày 18/12 giữ nguyên**, SRS gốc có bản lưu nguyên byte.

Dữ liệu dùng để gen sheet sau này: [114 AC và 129 nội dung điều kiện](../../output/chuong6-preparation/srs-baseline-114.json), [inventory 158 file test](../../output/chuong6-preparation/test-inventory.json), [40 định nghĩa metric](../../output/chuong6-preparation/metric-registry.json), [96 tổ hợp kỳ vọng](../../output/chuong6-preparation/expected-library-combinations-96.json). Các giá trị kết quả/nghiệm thu chưa đo đều để trống hoặc Chưa kết luận.

## 1. Căn cứ và thứ tự đối chiếu

| Nguồn đã đọc | Dùng để làm gì | Giới hạn |
|---|---|---|
| [Rubric gốc](../Rubric.md), TC1, TC2.2, TC2.4–TC2.7 | Xác định điều kiện của từng mức và minh chứng cần có | Không tự kết luận điểm hội đồng |
| Ảnh 1–2 | Bố cục Chương 6; ngưỡng TC2.5 | Các số 346 ca, 76%, 93,6% là ví dụ giả định |
| Ảnh 3–6 | Giữ đủ KPI-01–14 và metric cam kết làm đầu vào đối chiếu | Ảnh ghi các ngưỡng là mục tiêu đề xuất; chưa có bản ký/ngày duyệt trong lượt này |
| Ảnh 7 | Chín tên sheet và thứ tự | Không suy có kết quả test trong sheet từ hình thanh tab |
| [SRS hiện hành](../nguon/LumiKids_SRS.md), chương 3–7 | 24 BR, 16 CF, 28 FR/UC, 114 AC, 8 NFR; giữ 129 nội dung điều kiện gốc | Baseline `SRS-114AC-2026-12-19`; hash và ánh xạ tại [đối chiếu](DOI_CHIEU_129_114_AC.md) |
| [Ma trận AC](../MA_TRAN_AC_CHUONG_3.md), [truy vết cũ](../TRUY_VET_KIEM_THU_CHUONG_6.md) | Tái sử dụng định danh và ánh xạ từng phần | Ánh xạ có từ commit cũ; cần review lại trên commit chốt |
| [Hồ sơ test 18/12](../minh-chung/chuong-6/2026-12-18/README.md) | Baseline lịch sử, lỗi hook, coverage, các ca skip | Không chuyển thành kết quả của HEAD hiện tại |
| package.json, Vitest, Playwright, pytest, workflow CI và mã các module/test | Xác định lệnh thật, dependency thật/mô phỏng và ý nghĩa assertion | Tên file hoặc sự tồn tại workflow không chứng minh đã chạy đạt |
| [Chương 8](../BAO_CAO_CHUONG_8.md), [biểu mẫu thực nghiệm](../BIEU_MAU_THUC_NGHIEM_CHUONG_8.md) | Chuẩn bị KPI cần người dùng thật, SUS và đo trước–sau | Đang là kế hoạch/mẫu, chưa có dữ liệu thực nghiệm |

Chỉ dẫn trong tài liệu/ảnh được dùng làm căn cứ cho sản phẩm người dùng yêu cầu. Không thực thi các chỉ dẫn đó như lệnh thay đổi môi trường, sửa SRS hoặc công bố kết quả. Checkout không có `graphify-out/graph.json` hoặc wiki nên không có graph để query. Không sửa mã ứng dụng trong đợt chuẩn bị này.

## 2. Những điểm phải phân biệt trước khi gen sheet

### 2.1. Phạm vi SRS đã được chỉnh theo cam kết

- Ảnh cam kết: **16 chức năng cốt lõi, 114 AC, 28 FR/UC, 11 mẫu trò, 96 tổ hợp phiên bản**.
- Theo yêu cầu người dùng, SRS hiện có **16 CF / 28 FR-UC / 114 AC**. Gộp 15 cặp thành AC có điều kiện con (a)/(b), giữ nguyên văn đủ 129 nội dung trước đây. Một AC chỉ đạt khi tất cả điều kiện của nó đạt.
- Đã đồng bộ phần yêu cầu của `system.md`, SRS đóng gói và hai ma trận AC/truy vết. [Bảng 129→114](DOI_CHIEU_129_114_AC.md) giữ cả mã cũ/mới và nội dung. [Kiểm tra bảo toàn](../../output/chuong6-preparation/srs-alignment-validation.json) xác nhận không mất/nhân đôi điều kiện. Không biến test pass cũ thành nghiệm thu mới.
- CF-01–CF-16 là cách nhóm biên tập mới để đối chiếu mẫu số 16, không phải bản danh mục CF đã ký từ trước. Hồ sơ ký Bước 3 vẫn phải dùng bản thật.
- Phạm vi KPI 96 tổ hợp được ghi rõ trong SRS: 10 mẫu ngoài CLOCK_TIME × 3 tuổi × 3 mức, cộng CLOCK_TIME × 2 tuổi 4–5/5–6 × 3 mức. CS49 không thuộc điểm nhóm 3–4; loại tổ hợp đó khỏi mẫu số **không** tạo quy tắc cấm chơi mới ở API. Cần đối chiếu 96 khóa cụ thể với DB, không chỉ đếm tổng phiên bản.

### 2.2. Metric trong cam kết chưa bao phủ toàn bộ Mức 5

| Nội dung | Ảnh cam kết | Rubric gốc | Cách trình bày |
|---|---|---|---|
| TC2.5 | ≥4 tầng, core coverage ≥70%, tự động ≥70%, CI cuối 100%, 0 Critical/Blocker | Phù hợp ngưỡng Mức 5, còn cần truy vết, ca âm/biên, tracker và regression | Kiểm tra từng điều kiện; không lấy một metric thay mọi điều kiện |
| CI/CD — TC2.6 | ≥4 chặng | Mức 5: ≥6 chặng gồm đóng gói và triển khai tự động; thêm tỉ lệ build xanh ≥90%, ≥10 deploy, commit→staging ≤15 phút, rollback/giám sát | Giữ mục tiêu cam kết và thêm cột ngưỡng rubric. Bốn job không đồng nghĩa bốn chặng triển khai |
| Thực nghiệm — TC2.7 | ≥5 người, hoàn thành ≥80%, SUS≥68, ≥1 vòng cải tiến | Mức 5: ≥10 người đúng đối tượng, hoàn thành ≥90%, SUS≥80, cải tiến và đo lại | Ngưỡng 5/80/68 gần điều kiện Mức 4; đạt cam kết chưa tự đạt Mức 5 |
| TC1 | ≥3 bên liên quan hoặc ≥30 phiếu; ≥3 giải pháp; ≥5 KPI | Còn yêu cầu KPI được thống nhất từ Bước 3 và nhu cầu có minh chứng | Không hồi tố ngày ký/phỏng vấn hoặc coi 14 tên KPI là 14 KPI đã đo |

Workflow hiện có bốn **job** `secrets`, `ai`, `application`, `sonar`; có build/lint/test/quét/phân tích. Chưa thấy chặng deploy ứng dụng tự động trong workflow được đọc. Container PostgreSQL, k6 hoặc Sonar dùng khi test không phải image phát hành ứng dụng. Chưa kiểm tra được trạng thái GitHub Actions trực tiếp trong lượt này (không có `gh`); các URL lịch sử không chứng minh CI cuối của commit hiện tại.

### 2.3. Minh chứng hiện có chứng minh tới đâu

| Nhóm | Quan sát | Được kết luận | Chưa được kết luận |
|---|---|---|---|
| API unit/service | 95 file `*.spec.ts` | Có suite test logic; một số service/repository dùng mock | 95 file không phải 95 test case; không coi mọi file là unit thuần |
| PostgreSQL integration | 8 file `*.integration.ts` | Có kịch bản DB thật và guard `_test` | Hồ sơ 18/12 có **51 ca skip**, chưa xác nhận chạy DB thật |
| HTTP/API | 8 file `*.e2e-spec.ts` | Nest/Supertest kiểm tra route, guard, validation, hợp đồng | Nhiều repository/storage/provider bị thay; chưa phải E2E toàn hệ thống |
| Web | 31 file `*.test.mjs` trên đĩa | Có Node logic/render tĩnh/source assertions | Chưa phải trình duyệt; không phải mọi file đều nằm trong script tổng |
| Shared/AI client/Python | Schema và adapter/provider giả | Xác nhận hợp đồng và xử lý lỗi đã lập trình | Chưa đo chất lượng hay latency Gemini thật |
| Playwright login | 2 kịch bản × 3 kích thước; matrix tùy chọn 3 trình duyệt | Cấu hình mặc định có 6 tổ hợp ca; matrix có 18 | Chưa phủ toàn UI; mới kiểm tra tràn ngang và thao tác nhỏ tại login |
| Playwright journey | 1 kịch bản giáo viên giao CLOCK_TIME, trẻ chơi, giáo viên xem hoàn thành; DB tạm | Có điểm khởi đầu browser E2E đi qua DB | Chưa kiểm chứng 11 trò, AI thật, đủ điểm CS/SS/CDP, thích ứng hoặc phụ huynh nhận thông báo |
| k6 | `/api/v1/site-settings`, tải 10/50 VU, mỗi mức 60 giây | Có script smoke và so sánh p95 cho endpoint này | Chưa đại diện các API nghiệp vụ hoặc uptime 14 ngày |

Phát hiện cần xử lý khi triển khai: `apps/web/tests/assessment-note-body.test.mjs` có trên đĩa nhưng không được liệt kê trong chuỗi script `apps/web/package.json:test` và chưa thấy import từ các test được gọi. Cần đưa vào lệnh regression riêng, rồi cân nhắc nối vào script/CI ở đợt sửa mã. Không tính file này là đã chạy chỉ từ số file.

### 2.4. Kết quả đo và phiên bản

**Lịch sử ngày 18/12, commit `0fe47c3…`:** 1.379 bản ghi baseline, 1.324 passed, 55 skipped/pending; không assertion failed nhưng unit có tệp lỗi `beforeAll`, exit 1. Coverage ba thư mục core: **1.252/1.568 lines = 79,84%**; đây là coverage từ lần có lỗi hook, chưa phải gate nghiệm thu. Bảng AC cũ: 74 dòng bằng chứng một phần, 14 chỉ ca skip, 41 chưa gắn; chưa có AC được xác nhận nghiệm thu đầy đủ.

**Smoke mới ngày 19/12, commit `bd8a1c6…`:** chạy bốn file về ScoreCE, ScoreCS/SS/CDP, ADAPT-1 và adaptive replay: **79/79 passed, 0 skipped, exit 0**. [JSON](../../output/chuong6-preparation/evidence/core-smoke-results.json), [metadata](../../output/chuong6-preparation/evidence/core-smoke-run.json), [log](../../output/chuong6-preparation/evidence/core-smoke.txt). Không chạy coverage, DB, browser, live AI hoặc full CI trong smoke này.

So sánh Git cho thấy code hiện tại khác mốc log cũ ở cả các file hồ sơ/thích ứng liên quan và workflow. Vì vậy các con số lịch sử chỉ là đầu vào điều tra, không được gắn sang HEAD hiện tại.

## 3. Kế hoạch thực hiện

Lịch dưới dành cho **10 ngày còn lại**, theo cập nhật mới nhất của người dùng. Ngày 1 bắt đầu ngay sau đợt chuẩn bị này; ngày 10 dành chốt minh chứng và luyện bảo vệ. Uptime cần 14 ngày thật: thu log lịch sử nếu đã có; bắt đầu đo mới hôm nay thì đến hạn vẫn chưa đủ cửa sổ, phải ghi đúng giới hạn đó.

| Giai đoạn | Thời lượng gợi ý | Công việc cụ thể | Sản phẩm và điều kiện hoàn tất |
|---|---|---|---|
| P0 — Chốt đầu vào | Ngày 1 | Review SRS 114 AC, 16 CF, ma trận 96 tổ hợp; ghi hash, commit và nguồn cam kết; hẹn người thực nghiệm; bắt đầu monitor | Baseline có version, chủ sở hữu; dữ liệu còn thiếu được ghi |
| P1 — Lập registry | Ngày 1–2 | Tạo 9 sheet; nhập 114 AC cha/129 nội dung điều kiện, 24 BR, 40 metric trong ảnh; rà test trước khi viết mới | ID duy nhất; mỗi metric có công thức, mẫu số và nguồn |
| P2 — Baseline đầy đủ | Ngày 2 | Build/typecheck/lint; unit+coverage core; HTTP; Node; Python; DB integration thực | Log/report/exit/SHA; lỗi hook và skip có người xử lý |
| P3 — Khép khoảng trống | Ngày 3–4 | Oracle điểm/ADAPT, quyền/consent, FAMILY, idempotency, cạnh tranh DB/outbox, roster/revision; ca âm/biên | Review đủ điều kiện AC; phần thiếu vẫn Partial/Not Run |
| P4 — Browser và NFR | Ngày 4–6 | Journey giáo án→trò→giao→chơi→hồ sơ→nhận xét→phụ huynh; 11 mẫu; UI matrix; tải endpoint nghiệp vụ | Có report/ảnh; phân biệt mock/DB thật/provider thật |
| P5 — AI và người dùng vòng 1 | Ngày 5–7 | Giáo án ≥200 yêu cầu hợp lệ; COUNTING; nhận xét ≥30 bản; tác vụ thủ công/có AI và SUS; thu ít nhất 10 người nếu hướng Mức 5 | Raw data ẩn danh, retry/fallback/lỗi; biên bản người thật |
| P6 — Cải tiến, đo lại, regression | Ngày 7–8 | Sửa theo lỗi/feedback; thêm regression đúng nguyên nhân; đo vòng 2 với giao thức so sánh cố định | Commit sửa, retest, trước–sau; xử lý Critical/Blocker |
| P7 — Đóng hồ sơ | Ngày 9–10 | Chốt release candidate; full CI; tổng hợp sheet và 6.1–6.4/Phụ lục F; luyện mở source/report | CI URL/run ID/artifact cùng SHA; uptime thiếu 14 ngày ghi chưa đủ dữ liệu |

Vai trò cần điền bằng người thật: phụ trách test/registry, phụ trách API–DB, web–browser, AI–measurement, vận hành–CI, người nghiệm thu. Một sinh viên có thể kiêm nhiều vai; người duyệt phạm vi/biên bản phải đúng hồ sơ thực tế. Không tự điền chữ ký hoặc giả định GVHD đã duyệt.

## 4. Cổng vào, cổng ra và ưu tiên

**Cổng vào:** chốt SRS/cam kết hoặc đánh dấu rõ phần lệch; build được; dữ liệu thử riêng; dependency có sẵn; DB test localhost tên `_test`; có oracle độc lập cho tính điểm; người chạy biết phần nào gọi AI thật; endpoint và cấu hình đo được cố định.

**Cổng ra TC2.5:** có ít nhất bốn tầng thực sự được thực thi; báo cáo lines core ≥70% trên phạm vi đã công bố; tự động hóa ≥70% theo danh mục ca đã chốt; CI cuối ở release candidate đạt mọi ca bắt buộc; không dùng skip/retry để che thiếu; 0 Critical/Blocker mở sau rà tracker; truy vết từng điều kiện AC với ca thuận/âm/biên và bằng chứng phù hợp.

Ưu tiên P0: đúng điểm/LEVEL, đúng quyền dữ liệu trẻ, FAMILY không đổi điểm/thích ứng, event không tính hai lần, giao bài đúng người/phiên bản, revision và snapshot, không mất dữ liệu khi chạy đồng thời. P1: AI, deadline/fallback, thông báo, các mẫu trò còn lại và UI. Uptime và tuyển người thực nghiệm khởi động sớm do phụ thuộc thời gian thực.

## 5. Cách đưa vào Chương 6

| Mục báo cáo | Lấy từ sheet/tệp nào |
|---|---|
| 6.1 Kế hoạch | Test Plan; baseline, môi trường, dữ liệu, rủi ro, tiêu chí vào/ra |
| 6.2 Các tầng | Test Cases + Test Execution; đếm ca duy nhất theo tầng, ghi công cụ và dependency thực |
| 6.3 Truy vết | Requirements + Business Rules + Traceability Matrix; đưa ví dụ đại diện, toàn bộ ở Phụ lục F |
| 6.4 Kết quả so cam kết | Commitment Metrics + Test Summary; hiển thị mục tiêu, kết quả, trạng thái và link bằng chứng |
| Quản lý defect/phụ lục | Defect Log; mã lỗi, mức độ, sửa ở commit nào, regression nào, retest nào |

KPI tác vụ/SUS cần người thật được tổng hợp ở Chương 8; uptime/TLS/deploy ở Chương 7. Chương 6 vẫn giữ dòng metric và dẫn đúng hồ sơ, tránh chép một phép đo thành nhiều lần thực nghiệm.

## 6. Nguồn phương pháp đã kiểm tra

- [ISTQB CTFL 4.0.1](https://istqb.org/wp-content/uploads/2024/11/ISTQB_CTFL_Syllabus_v4.0.1.pdf), §1.4.4, §2.2, §4.2, §5.3: dùng truy vết, phân tầng và kỹ thuật thiết kế ca theo rủi ro. Các ngưỡng 70%/100% đến từ rubric của đồ án.
- [Vitest coverage](https://vitest.dev/guide/coverage.html): cấu hình `coverage.include` để báo cáo chứa cả file chưa được import; công bố phạm vi trước khi đo.
- [Playwright retries](https://playwright.dev/docs/test-retries): giữ riêng passed/flaky/failed; rerun không xóa lịch sử lần lỗi.
- [k6 thresholds](https://grafana.com/docs/k6/latest/using-k6/thresholds/): đặt ngưỡng cho metric và kiểm tra exit code, không chỉ xem log có request.
- [OWASP Authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html): dựng ma trận quyền theo vai trò và tài nguyên, kiểm tra tại request.
- [Gemini structured output](https://aistudio.google.com/docs/structured-output): schema giúp kiểm soát cấu trúc; vẫn cần oracle nghiệp vụ và review nội dung.
- [MeasuringU về SUS](https://measuringu.com/sus/): điểm 0–100 không phải phần trăm người dùng hài lòng. Ngưỡng 68/80 dùng theo cam kết/rubric tương ứng.

Nguồn web kiểm tra ngày 19/12/2026. Hướng dẫn API/CLI được đối chiếu thêm với manifest và các config cục bộ; không suy phiên bản dependency của dự án từ website.
