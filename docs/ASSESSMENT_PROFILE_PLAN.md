# Kế hoạch triển khai hồ sơ đánh giá Nhận thức (hướng 2: cập nhật khi hoàn thành phiên)

Nguồn đặc tả: [system.md](../system.md) mục 6.2–6.4 (CriterionEvaluation, CriterionState, SkillState, ChildDevelopmentProfile), FR liên quan mục 6.x và Chương 6 AC-03.
Trạng thái hiện tại (theo CLAUDE.md): đã có SessionPerformance và CriterionEvaluation (ce-score-v2, một bản ghi mỗi phiên COMPLETED). Chưa có CriterionState, SkillState, ChildDevelopmentProfile, LEVEL tổng hợp.

## Quy ước chung cho mọi phase

- Chỉ làm đúng phase đang mở. Không làm phần của phase sau để "tiện tay".
- Mỗi phase kết thúc bằng: các lệnh kiểm tra xanh (typecheck, unit, integration liên quan) và ghi kết quả thực vào `docs/CLASSROOM_PLAN.md` nhật ký. Không ghi "pass" nếu chưa chạy lệnh.
- Migration và backfill trên DB dev/test: chỉ chạy sau khi người dùng cho phép trong phase đó. Không chạy seed/reset.
- Không commit, không push, không thêm dòng "Claude-Session" vào commit.
- Không in khóa, token, mật khẩu, hash. Không ghi đè `.env` thật.
- Không đổi shared schema GameContent, không đổi Runtime/Preview, không đổi Auth/refresh.
- Phần LEVEL, điểm và trọng số là cấu hình thử nghiệm (system.md). Phải đưa vào một file cấu hình có tên `ruleVersion`, không hard-code trong nhiều nơi.

## Phase 0 — Chốt đặc tả và quy tắc tính

**Mục tiêu:** Có một tài liệu đặc tả ngắn, không mâu thuẫn với system.md, để các phase sau không phải đoán.

**Việc cần làm:**
- Viết công thức ScoreCS = trung bình ScoreCE của các phiên hợp lệ trong cửa sổ 30 ngày, cùng ageGroup, giữ số chưa làm tròn (system.md 6.3.2).
- Viết điều kiện đủ bằng chứng của CriterionState: tối thiểu 3 phiên hợp lệ, trên ít nhất 2 ngày, ít nhất 2 bộ nội dung khác nhau, tổng ít nhất 15 nhiệm vụ được chấm (system.md 6.3.2).
- Viết quy tắc SkillState: trung bình ScoreCS của các chỉ số thuộc phạm vi chuẩn theo ageGroup; nếu bất kỳ chỉ số thuộc phạm vi còn LEVEL_0 thì SkillState là LEVEL_0 (system.md 6.3.3). Danh sách k theo chuẩn và ageGroup lấy từ system.md, không tự suy.
- Viết CDP: trung bình ba chuẩn tự động (15, 16, 17); Chuẩn 18 không tham gia (system.md 6.3.4).
- Viết bảng ngưỡng LEVEL (0–40, 40–60, 60–85, 85–100) và quy ước LEVEL_0 khi thiếu bằng chứng, Score để null.
- Liệt kê các điểm chưa chốt và ghi rõ là "chưa chốt", không tự quyết.

**Ngoài phạm vi:** Viết code, migration, nội dung diễn giải do AI.

**Tiêu chí hoàn thành (kiểm tra bằng tay):**
- Mở `docs/ASSESSMENT_PROFILE_PLAN.md`, mục "Quy tắc tính" có đủ công thức ScoreCS, ScoreSS, ScoreCDP, bảng LEVEL, điều kiện đủ bằng chứng.
- Mục "Chưa chốt" có danh sách, mỗi mục có người quyết định là bạn.
- Không có công thức nào khác với system.md (đối chiếu từng dòng với dòng 509–530 của system.md).

### Quy tắc tính

Nguồn đối chiếu: [`system.md` §6.1.2 và §6.2–6.4](../system.md#L439). Các trọng số, ngưỡng LEVEL và điều kiện đủ bằng chứng là cấu hình thử nghiệm để theo dõi kết quả Nhận thức qua trò chơi. Kết quả luôn gắn với nhóm tuổi đánh giá và phạm vi đo.

#### CriterionEvaluation — kết quả từng phiên

- `ScoreCE = (F + 0,5 × R + 0,25 × H) / N × 100`. `F` là số nhiệm vụ đúng ngay lần đầu không gợi ý, `R` là số nhiệm vụ sai rồi tự sửa đúng không gợi ý, `H` là số nhiệm vụ đúng sau gợi ý và `N` là tổng số nhiệm vụ chấm điểm của chỉ số trong phiên. Ba nhóm `F`, `R`, `H` loại trừ nhau. Nhiệm vụ không giải quyết đúng đóng góp 0 điểm và vẫn nằm trong `N` của phiên hợp lệ.
- Phiên hợp lệ phải hoàn tất đúng quy tắc, có ít nhất **5 nhiệm vụ được chấm** cho chỉ số, dùng nội dung khớp nhóm tuổi, có đủ sự kiện hợp lệ và có kết quả do máy chủ kiểm tra theo đúng phiên bản nội dung. Phiên bỏ dở không cung cấp điểm. Phiên không đủ điều kiện nhận `LEVEL_0` và lý do.

#### CriterionState — tổng hợp một chỉ số

- `ScoreCS = (ScoreCE₁ + … + ScoreCEₘ) / m`, với `m` là số phiên hợp lệ của **cùng trẻ, chỉ số và nhóm tuổi** trong cửa sổ tối đa **30 ngày gần nhất**. Bằng chứng phải có mức yêu cầu đủ tương đương. Mỗi phiên hợp lệ có trọng số bằng nhau. Loại phiên `LEVEL_0` khỏi cả tổng và mẫu số. Phiên hợp lệ có `ScoreCE = 0` vẫn được tính.
- Chỉ tính khi đạt đồng thời **ít nhất 3 phiên hợp lệ**, **trên ít nhất 2 ngày**, **ít nhất 2 bộ nội dung khác nhau** và **ít nhất 15 nhiệm vụ được chấm**. Thiếu bất kỳ điều kiện nào thì `ScoreCS = null`, `LEVEL_0` và ghi lý do. Giữ thông tin truy vết các phiên làm bằng chứng.
- Tổng hợp đầu vào cùng phiên bản quy tắc theo Phase 2–3. `ce-score-v1` giữ kết quả lịch sử và không đi vào lần tổng hợp lấy `ce-score-v2` làm đầu vào.

#### SkillState — tổng hợp một chuẩn

`ScoreSS = (Σ ScoreCSⱼ) / k`. Mỗi chỉ số trong phạm vi chấm tự động của chuẩn và nhóm tuổi có trọng số bằng nhau. Nếu một chỉ số trong phạm vi chưa có kết quả hoặc còn `LEVEL_0`, trả `ScoreSS = null` và `LEVEL_0`. Chỉ số ngoài phạm vi không đóng góp vào điểm, mẫu số hoặc điều kiện đủ bằng chứng.

| Chuẩn | 3–4 tuổi | 4–5 tuổi | 5–6 tuổi |
| --- | --- | --- | --- |
| 15 | CS 42, 43, 44 · `k = 3` | CS 42, 43, 44 · `k = 3` | CS 42, 43, 44 · `k = 3` |
| 16 | CS 45, 46, 47, 48 · `k = 4` | CS 45, 46, 47, 48, 49 · `k = 5` | CS 45, 46, 47, 48, 49 · `k = 5` |
| 17 | CS 50, CS 51 (phần phân loại) · `k = 2` | CS 50, CS 51 (phần phân loại) · `k = 2` | CS 50, CS 51 (phần phân loại) · `k = 2` |
| 18 | Giáo viên nhận xét | Giáo viên nhận xét | Giáo viên nhận xét |

CS 49 nằm ngoài phạm vi nhóm 3–4 tuổi. Phần gọi tên nhóm của CS 51 và toàn bộ CS 52 nằm ngoài phạm vi chấm tự động ở cả ba nhóm tuổi. Chuẩn 18 không tạo `SkillState` tự động.

#### ChildDevelopmentProfile — tổng hợp Nhận thức qua trò chơi

`ScoreCDP = (ScoreSS15 + ScoreSS16 + ScoreSS17) / 3`. Ba chuẩn tự động của **cùng nhóm tuổi** có trọng số bằng nhau. Nếu một trong ba chuẩn chưa có kết quả đủ bằng chứng, trả `ScoreCDP = null` và `LEVEL_0`. Chuẩn 18 và nhận xét của giáo viên hiển thị riêng, không tham gia tính điểm.

#### Quy đổi LEVEL và lưu dấu vết

| LEVEL | Điều kiện |
| --- | --- |
| `LEVEL_0` | Thiếu bằng chứng hợp lệ · `Score = null`, hiển thị “Chưa đủ dữ liệu” |
| `LEVEL_1` | 0% ≤ Score < 40% |
| `LEVEL_2` | 40% ≤ Score < 60% |
| `LEVEL_3` | 60% ≤ Score < 85% |
| `LEVEL_4` | 85% ≤ Score ≤ 100% |

Dùng điểm chưa làm tròn để tính tổng hợp và quy đổi LEVEL. Chỉ làm tròn khi hiển thị, khuyến nghị hai chữ số thập phân. Điểm 0% có đủ bằng chứng thuộc `LEVEL_1`. Các tầng kết quả lưu kèm `ageGroup` (`3-4`, `4-5`, `5-6`), `ruleVersion` và `scopeVersion` theo `system.md`. Cấu hình thử nghiệm phải tập trung và có `ruleVersion`.

### Quyết định đã chốt (bạn xác nhận)

1. **Mốc thời gian của phiên:** dùng thời điểm kết thúc phiên (completedAt). Phiên bỏ dở không được chấm.
2. ~~**windowEnd:** ngày bằng chứng gần nhất + 30 ngày. Sau ngày này, hồ sơ hiện LEVEL_0 với lý do "hết cửa sổ bằng chứng".~~ **Thay bằng (30/11/2026):** `windowEnd` = ngày (giờ Việt Nam) của **phiên cũ nhất đang dùng** + 30. Qua ngày đó, tầng đọc tính lại hồ sơ từ CriterionEvaluation và vòng quét lưu snapshot mới; chỉ khi không còn phiên nào trong 30 ngày mới hiện LEVEL_0 "hết cửa sổ bằng chứng". API trả thêm `lastSufficient` (lần đánh giá gần nhất đủ bằng chứng).
3. **Bộ nội dung:** mỗi ActivityVersion là một bộ. ~~Chỉ gộp các phiên cùng ageGroup và cùng mức độ khó đã chọn.~~ **Thay bằng (30/11/2026, v2):** gộp mọi độ khó cùng ageGroup, mỗi phiên trọng số bằng nhau; snapshot lưu số phiên theo độ khó để truy vết và để Adaptive dùng.
4. **Phiên bản quy tắc tổng hợp:** có `ruleVersion` riêng cho CriterionState, SkillState và CDP, không dùng chung `ce-score-v2`.
5. **Lịch sử:** lưu snapshot. Mỗi lần tính tạo bản ghi mới có `computedAt`; bản ghi cũ không bị ghi đè. Bản "hiện hành" là bản có `computedAt` mới nhất cho mỗi khóa.
6. ~~**Trường và nhà (hướng B):** hồ sơ trường chỉ tính phiên `SCHOOL`; hồ sơ nhà chỉ tính phiên `HOME`. Giáo viên và Admin chỉ xem hồ sơ trường. Phụ huynh xem cả hai.~~ **Thay bằng (30/11/2026, v2 — hồ sơ gộp):** một hồ sơ / trẻ + ageGroup, tính từ cả phiên `SCHOOL` và `HOME` (BR-18, FR-4.1). Phụ huynh và trẻ xem hồ sơ gộp. Giáo viên/Admin xem hồ sơ gộp khi trẻ đang trong lớp và có `SharingConsent` còn hiệu lực (hoặc trẻ do trường tạo); nếu không, server tính bản chỉ gồm phiên `SCHOOL` lúc đọc, không lưu. Snapshot v1 (tách bối cảnh/độ khó) giữ nguyên làm lịch sử.
7. **Sau khi hoàn thành phiên (hướng B):** lưu phiên trước. Cập nhật tổng hợp chạy ngay sau đó trong giao dịch riêng. Nếu lỗi, ghi log mã rõ ràng, đánh dấu bản ghi cần tính lại, và phiên vẫn COMPLETED.

**Mặc định đề xuất, chờ bạn xác nhận:**
- **Mục 3 (phiên cũ thiếu trường):** phiên thiếu `ageGroup` hoặc không xác định được nhóm tuổi thì không tính vào hồ sơ và ghi lý do "thiếu nhóm tuổi". Không suy đoán nhóm tuổi từ ngày sinh trong phase này.
- **Mục 4 (scopeVersion):** `scopeVersion` gắn với cấu hình phạm vi chấm (danh sách chỉ số theo chuẩn và nhóm tuổi) và được lưu cùng `ruleVersion` trong mỗi bản ghi tổng hợp.

### Chưa chốt

> **Cập nhật 30/11/2026:** bảng dưới là bản gốc của Phase 0. Mục 1, 4, 5, 7 đã được trả lời bởi "Quyết định đã chốt" ở trên (mục 1, 2, 4, 5, 7); mục 6 đã chốt theo hồ sơ gộp v2; mục 2 chốt một phần (bộ nội dung = ActivityVersion, gộp mọi độ khó). Còn mở: mục 3 (khôi phục nhóm tuổi cho phiên cũ — hiện vẫn loại và ghi lý do "thiếu nhóm tuổi"). Kế hoạch tiếp theo: [ADAPTIVE_PLAN.md](ADAPTIVE_PLAN.md).

| Mục | Quyết định còn thiếu | Người quyết định |
| --- | --- | --- |
| 1. Cửa sổ và hết hạn | **Chưa chốt.** Dùng mốc nào của phiên, cách xác định hai ngày theo múi giờ nào, biên ngày thứ 30 có tính hay không, và `windowEnd` biểu thị cuối khoảng được xét hay thời điểm kết quả mất đủ bằng chứng. | Bạn |
| 2. Hai bộ nội dung và mức yêu cầu tương đương | **Chưa chốt.** Đếm bộ nội dung theo `Activity`, `ActivityVersion` hay tập nhiệm vụ thực tế. Cần tiêu chí cụ thể để so sánh phiên bản, độ khó và mức yêu cầu giữa các phiên cùng nhóm tuổi. | Bạn |
| 3. Bằng chứng cũ thiếu trường | **Chưa chốt.** `CriterionEvaluation.level` hiện có thể `null`, và phiên cũ có thể thiếu `ageGroup`, cấu hình hoặc ngữ cảnh. Cần quy tắc xác nhận tính hợp lệ, nguồn được phép dùng để khôi phục nhóm tuổi và cách xử lý khi thiếu bằng chứng để xác minh. | Bạn |
| 4. Phiên bản quy tắc và phạm vi | **Chưa chốt.** Đặt phiên bản tổng hợp riêng hay dùng chung với `ce-score-v2`, lấy `scopeVersion` từ đâu và lưu/khóa theo phiên bản này ở các tầng nào. `system.md` yêu cầu truy vết theo `scopeVersion`; danh sách trường và khóa ở Phase 1 chưa mô tả nó. | Bạn |
| 5. Lịch sử và bản ghi hiện hành | **Chưa chốt.** Phase 1 yêu cầu giữ lịch sử và Phase 3 dùng upsert một bản ghi hiện hành. Cần chọn ghi snapshot riêng hay tái dựng từ bằng chứng để hỗ trợ xu hướng và giữ kết quả cũ khi đổi quy tắc. | Bạn |
| 6. Phạm vi dữ liệu trường và nhà | **Chưa chốt.** Xác định liệu cần kết quả riêng theo phạm vi người xem khi hồ sơ chung chứa cả `SCHOOL` và `HOME`. Làm rõ quyền Admin ở chế độ chuẩn, dữ liệu giáo viên được thấy theo đồng ý còn hiệu lực, và cách xử lý phiên cũ thiếu ngữ cảnh. Tuân theo BR-04, BR-15, BR-16 và FR-4.1. | Bạn |
| 7. Cách cập nhật sau khi hoàn thành phiên | **Chưa chốt.** Phase 3 mô tả cập nhật trong luồng hoàn thành phiên và vẫn trả thành công khi tổng hợp lỗi. `docs/AGENTS.md` yêu cầu xử lý nền. Cần xác nhận ranh giới giao dịch, cách thử lại và mô hình xử lý nền trước khi triển khai. | Bạn |

**Trạng thái:** Phase 0 đã ghi đặc tả và bàn giao các câu hỏi trên. Phase 1 chờ quyết định của bạn.

## Phase 1 — Schema và migration cho bản ghi tổng hợp

**Mục tiêu:** Có bảng để lưu CriterionState, SkillState và ChildDevelopmentProfile theo lịch sử, đủ khóa để truy vết.

**Việc cần làm:**
- Thêm model `CriterionState` (childId, criterionCode, ageGroup, ruleVersion, windowEnd, evidenceSessionCount, evidenceDayCount, evidenceTaskCount, scoreCS nullable, level, computedAt, và một cột `sessionIds` hoặc bảng nối để truy vết).
- Thêm model `SkillState` (childId, skillCode, ageGroup, ruleVersion, scoreSS nullable, level, criterionCount, computedAt).
- Thêm model `ChildDevelopmentProfile` (childId, ageGroup, ruleVersion, scoreCDP nullable, level, computedAt).
- Khóa duy nhất cho một bản ghi hiện hành: (childId, criterionCode, ageGroup, ruleVersion). Tương tự cho SkillState và CDP.
- Migration SQL viết tay, theo đúng thói quen repo.

**Ngoài phạm vi:** Viết logic tính, sửa API hiện có.

**Tiêu chí hoàn thành:**
- `prisma validate` không lỗi. `prisma migrate diff` từ schema sang DB dev sau migration trả về rỗng.
- Trên DB test: `migrate deploy` xong, bảng mới tồn tại (kiểm tra bằng `\dt` hoặc Prisma Studio).
- Thử tạo hai bản ghi CriterionState trùng khóa (childId, criterionCode, ageGroup, ruleVersion): lần thứ hai bị từ chối bằng lỗi unique.

## Phase 2 — Engine tính thuần, có kiểm thử đơn vị

**Mục tiêu:** Một hàm thuần nhận danh sách CriterionEvaluation và trả về ScoreCS, LEVEL, số bằng chứng và lý do thiếu bằng chứng nếu có. Không đụng DB.

**Việc cần làm:**
- Đặt hàm trong domain (không import Prisma hoặc Nest), theo Clean Architecture của module.
- Lọc phiên hợp lệ: cùng ageGroup, trong cửa sổ 30 ngày tính từ thời điểm tính, cùng criterionCode, cùng ruleVersion.
- Áp điều kiện đủ bằng chứng và trả về lý do cụ thể khi không đủ (ví dụ: "chỉ có 2 phiên", "chỉ 1 ngày", "12/15 nhiệm vụ").
- Tính SkillState và CDP từ CriterionState theo quy tắc Phase 0.
- Kiểm thử đơn vị: ít nhất các ca: đủ điều kiện, thiếu 1 phiên, đủ phiên nhưng cùng một ngày, phiên ngoài 30 ngày bị loại, ageGroup khác bị loại, một chỉ số LEVEL_0 làm SkillState LEVEL_0, Chuẩn 18 không đổi CDP.

**Ngoài phạm vi:** Ghi DB, API, giao diện.

**Tiêu chí hoàn thành:**
- `pnpm --filter api test` xanh, có các test nêu trên.
- Ghi rõ trong nhật ký số test mới và tên file test.

## Phase 3 — Ghi tổng hợp khi hoàn thành phiên

**Mục tiêu:** Khi một PlaySession chuyển sang COMPLETED và CriterionEvaluation được ghi, hệ thống cập nhật CriterionState của chỉ số đó, rồi SkillState, rồi CDP, trong cùng luồng.

**Việc cần làm:**
- Sau khi ghi CriterionEvaluation trong transaction hiện có, gọi phần cập nhật tổng hợp.
- Đảm bảo nếu phần tổng hợp lỗi thì lỗi được ghi log với mã rõ ràng, và việc hoàn thành phiên vẫn thành công (tổng hợp có thể tính lại sau). Quyết định cụ thể (cùng transaction hay không) là điểm phải ghi vào nhật ký Phase 3.
- Dùng upsert theo khóa Phase 1. Không tạo bản ghi trùng khi trẻ hoàn thành hai phiên gần nhau.
- Không tính lại cho phiên bỏ dở (không chấm, system.md 6.4).
- Không tính khi `ruleVersion` cũ (ce-score-v1) làm đầu vào; chỉ tổng hợp bản ghi cùng ruleVersion hiện hành.

**Ngoài phạm vi:** Đọc hồ sơ, giao diện, backfill dữ liệu cũ.

**Tiêu chí hoàn thành:**
- Unit/integration test: hoàn thành một phiên có 5 nhiệm vụ thì CriterionEvaluation được ghi (đã có) và một CriterionState được tạo/cập nhật.
- Test: làm lỗi bước tổng hợp (mock) thì phiên vẫn COMPLETED và có log lỗi.
- Test: hai phiên hoàn thành song song cho cùng trẻ và chỉ số thì chỉ có một bản ghi CriterionState, số phiên đếm đúng.

## Phase 4 — API đọc hồ sơ và kiểm tra hết hạn cửa sổ

**Mục tiêu:** Có API trả hồ sơ Nhận thức của trẻ, đúng phân quyền, và không hiển thị LEVEL cũ khi cửa sổ 30 ngày đã qua.

**Việc cần làm:**
- Endpoint đọc hồ sơ theo childId, có ageGroup và ruleVersion hiện hành.
- Khi đọc, nếu `windowEnd` của CriterionState đã qua thời điểm hiện tại mà không có phiên mới, trả LEVEL_0 với lý do "hết cửa sổ bằng chứng", không trả LEVEL cũ.
- Trả kèm: LEVEL, ScoreCS/SS/CDP (có thể null), ageGroup, ruleVersion, số bằng chứng, computedAt (system.md AC-03).
- Phân quyền: giáo viên lớp chỉ đọc trẻ trong lớp mình; Admin đọc được; phụ huynh chỉ đọc trẻ của mình và, với trẻ đã vào lớp, chỉ khi có đồng ý chia sẻ; trẻ chỉ đọc hồ sơ của chính mình (theo CHILD_AUTH, dùng `@ChildRoute()` nếu có).

**Ngoài phạm vi:** Giao diện, diễn giải AI, xu hướng theo thời gian (có thể để Phase 6).

**Tiêu chí hoàn thành:**
- Gọi API với giáo viên lớp: 200 và dữ liệu đúng trẻ đó.
- Gọi API với giáo viên lớp khác: 403 hoặc 404 theo quy ước có sẵn của repo.
- Gọi với phụ huynh không có quan hệ với trẻ: 403/404.
- Trẻ gọi API của trẻ khác: bị từ chối.
- Sửa dữ liệu test cho CriterionState có `windowEnd` quá khứ: API trả LEVEL_0 và lý do "hết cửa sổ bằng chứng".

## Phase 5 — Giao diện hiển thị hồ sơ

**Mục tiêu:** Giáo viên, Admin và phụ huynh thấy hồ sơ với đủ thông tin system.md yêu cầu, không mang nội dung chưa duyệt.

**Việc cần làm:**
- Trang hồ sơ trẻ: bảng ba chuẩn, mỗi chuẩn có LEVEL, ScoreSS, số chỉ số có bằng chứng, nhóm tuổi, ruleVersion.
- Trạng thái rỗng: "Chưa đủ dữ liệu" với lý do cụ thể, không hiện 0%.
- Với mỗi chỉ số: LEVEL, ScoreCS, số phiên và số ngày bằng chứng.
- Chuẩn 18: ghi chú "Giáo viên nhận xét, không tính tự động".
- Phụ huynh chỉ thấy phần được phép; màn lớp của giáo viên thấy đầy đủ theo quyền.
- Không dùng màu đỏ/xấu cho LEVEL_1 để gắn nhãn "yếu kém" (system.md AC-02 mục 6.x).

**Ngoài phạm vi:** Diễn giải AI, xuất báo cáo.

**Tiêu chí hoàn thành (kiểm tra trên trình duyệt):**
- Đăng nhập giáo viên, mở hồ sơ một trẻ có dữ liệu: thấy LEVEL và ScoreCS đúng với API Phase 4.
- Mở hồ sơ một trẻ không có dữ liệu: thấy "Chưa đủ dữ liệu", không thấy 0%.
- Đăng nhập phụ huynh: không thấy các chỉ số ngoài phần được phép.
- Kiểm tra ở chiều rộng điện thoại (390px): không cuộn ngang.

## Phase 6 — Backfill dữ liệu cũ và tính lại có kiểm soát

**Mục tiêu:** Dữ liệu CriterionEvaluation đã có (ví dụ 9 phiên cũ) được đưa vào hồ sơ mà không làm sai số.

**Việc cần làm:**
- Viết script tính lại có chế độ dry-run: chỉ in số trẻ, số phiên, số bản ghi sẽ tạo, không ghi DB.
- Chạy thật trên dev chỉ sau khi người dùng cho phép.
- Script idempotent: chạy hai lần cho ra cùng kết quả.
- Không in tên trẻ hay điểm chi tiết ra log, chỉ in số lượng.

**Tiêu chí hoàn thành:**
- Dry-run in số lượng khớp với đếm tay từ DB.
- Sau khi chạy thật, chạy lại lần hai: số bản ghi cập nhật bằng 0 (hoặc đúng bằng số thay đổi thật).
- Chọn một trẻ, tính ScoreCS bằng tay từ các CriterionEvaluation, so với giá trị trong CriterionState: khớp.

## Phase 7 — Kiểm thử tích hợp và rà soát bảo mật

**Mục tiêu:** Bảo đảm luồng hoàn chỉnh chạy đúng dưới tải nhỏ và đúng phân quyền.

**Việc cần làm:**
- Integration test: chuỗi đầy đủ phiên → CriterionEvaluation → CriterionState → API → UI.
- Kiểm thử song song nhỏ (5–10 phiên đồng thời cho cùng trẻ).
- Rà soát log: không có tên trẻ, điểm chi tiết, mã đăng nhập trong log lỗi tổng hợp.
- Chạy đầy đủ: `pnpm --filter api typecheck`, `pnpm --filter api lint`, `pnpm --filter api test`, `pnpm --filter api test:integration`, `pnpm --filter api test:e2e`, `pnpm --filter web typecheck`, `pnpm --filter web lint`, `pnpm --filter web test`.

**Tiêu chí hoàn thành:**
- Tất cả lệnh trên xanh, kết quả ghi trong nhật ký với số test đúng.
- Checklist test tay bên dưới đã làm đủ, ghi kết quả từng mục.

## Ngoài phạm vi của toàn bộ kế hoạch

- Diễn giải do AI sinh (RAG/LLM) và quy trình duyệt nội dung. Đây là kế hoạch riêng.
- Chuẩn 18 tự động hóa. Chuẩn 18 chỉ hiển thị nhận xét giáo viên.
- Nội dung trò chơi mới cho các chỉ số còn thiếu. Đây là công việc nội dung, không thuộc kế hoạch kỹ thuật này.
- Thông báo cho phụ huynh hoặc giáo viên khi hồ sơ đổi.

## Checklist test tay (dùng sau Phase 7)

1. Đăng nhập giáo viên, mở một trẻ đã chơi đủ 3 phiên trong 2 ngày: hồ sơ hiện LEVEL khác LEVEL_0 cho chỉ số đó.
2. Mở một trẻ mới chưa chơi: hiện "Chưa đủ dữ liệu", không có 0%.
3. Chơi thêm một phiên của trẻ đó, tải lại hồ sơ: số phiên tăng đúng 1.
4. Chơi một phiên bỏ dở (không hoàn thành), tải lại: số phiên không đổi.
5. Đăng nhập giáo viên lớp khác, cố mở trẻ này bằng đường dẫn trực tiếp: bị từ chối.
6. Đăng nhập phụ huynh của trẻ, mở hồ sơ: chỉ thấy phần được phép, không thấy điểm chi tiết của trẻ khác.
7. Đăng nhập bằng mã trẻ, mở hồ sơ của chính mình: thấy dữ liệu; thử đường dẫn trẻ khác: bị từ chối.
8. Giả lập cửa sổ hết hạn (sửa `windowEnd` trong dev, có thông báo cho người dùng trước): hồ sơ hiện LEVEL_0 với lý do "hết cửa sổ bằng chứng".
9. Admin mở hồ sơ trẻ: hiện đầy đủ ruleVersion, ageGroup, số bằng chứng.
10. Mở trang trên điện thoại (390px): không có cuộn ngang, chữ không bị cắt.
