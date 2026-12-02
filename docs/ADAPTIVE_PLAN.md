# Kế hoạch: Hồ sơ đánh giá gộp (v2) và Adaptive Learning Engine (v1)

Chốt với người dùng ngày 30/11/2026. Nguồn đặc tả: [system.md](../system.md) BR-18, FR-3.5 AC-04, FR-3.6 AC-02, FR-4.1, FR-4.2, FR-5.3, mục 6.3. Kế hoạch trước: [ASSESSMENT_PROFILE_PLAN.md](ASSESSMENT_PROFILE_PLAN.md).

## Vì sao

- Hồ sơ v1 tách theo bối cảnh (SCHOOL/HOME) và theo độ khó. Trẻ chơi 2 phiên ở trường + 2 phiên ở nhà vẫn ra LEVEL_0 ở cả hai hồ sơ. Điều này trái BR-18 và FR-4.1 ("một hồ sơ dùng chung").
- Adaptive cần **một** LEVEL cho mỗi chỉ số để quyết định chơi gì tiếp và độ khó bao nhiêu.
- `ActivityVersion.difficulty` gắn vào nội dung (EASY và HARD là hai trò khác nhau). Vì vậy Adaptive v1 **chọn trò** theo độ khó mục tiêu, không đổi tham số của trò.

## Quyết định đã chốt

| # | Quyết định |
| --- | --- |
| 1 | Hồ sơ v2: một hồ sơ / trẻ + ageGroup, gộp SCHOOL + HOME và mọi độ khó. Rule version `cs-score-v2`, `ss-score-v2`, `cdp-score-v2`, scope `cognitive-games-v3` (bỏ CS 50 khỏi chuẩn 17; snapshot v1/v2 giữ nguyên lịch sử). |
| 2 | Các phiên có trọng số bằng nhau (system.md 6.3.2 không đổi). |
| 3 | Giáo viên/Admin xem hồ sơ gộp khi trẻ trong lớp và có đồng ý chia sẻ còn hiệu lực (hoặc trẻ do trường tạo). Nếu không, tính bản chỉ gồm phiên SCHOOL lúc đọc, không lưu. |
| 4 | Adaptive v1 = gợi ý tối đa 3 trò theo độ khó mục tiêu. Giáo viên xác nhận khi giao cho lớp; phụ huynh xác nhận khi chọn ở nhà (FR-4.2 AC-03). Trẻ không có cổng chơi mới. |
| 5 | Độ khó khởi tạo khi chưa có bằng chứng: EASY. |

## Quy tắc ADAPT-1 (`adapt-v1`)

Tính cho mỗi trẻ + ageGroup + chỉ số thuộc phạm vi chấm tự động của nhóm tuổi.

- Thang độ khó: `EASY → MEDIUM → HARD`. Chưa có trạng thái: `EASY`.
- Bằng chứng xét: các phiên COMPLETED có CriterionEvaluation `ce-score-v2` hoặc `ce-score-v3` (từ 02/12/2026; v3 trừ điểm theo số lần sai nên quy tắc giảm < 40% xảy ra được cả ở trò không có gợi ý), `minimumItemsMet`, cùng ageGroup, **ở đúng độ khó mục tiêu hiện tại** và **kết thúc sau lần đổi độ khó gần nhất**, trong 30 ngày gần nhất.
- **Tăng một bậc:** ít nhất 3 phiên như trên, trung bình ScoreCE ≥ 85% (LEVEL_4).
- **Giảm một bậc:** ít nhất 2 phiên như trên, trung bình ScoreCE < 40% (LEVEL_1).
- Còn lại giữ nguyên. Đang ở HARD không tăng, đang ở EASY không giảm.
- Mỗi lần cập nhật đổi tối đa một bậc (BR-18). Chỉ phiên kết thúc sau lần đổi mới được xét, nên không dao động.
- Không dùng nhận xét giáo viên hay phản hồi AI làm đầu vào (FR-4.2).
- Kết quả lưu snapshot `AdaptiveState` chỉ thêm, không sửa: độ khó mục tiêu, độ khó trước, các phiên làm bằng chứng, lý do, `ruleVersion`, `computedAt`.
- Cập nhật ngay sau khi ghi snapshot hồ sơ của phiên vừa hoàn thành. Phiên đang chơi giữ cấu hình đã ghi lúc bắt đầu (FR-3.5 AC-04).

## Gợi ý hoạt động (FR-4.2 AC-01, AC-02)

Tính khi đọc, không lưu.

1. Lấy CriterionState v2 các chỉ số trong phạm vi nhóm tuổi của trẻ.
2. Ưu tiên: LEVEL_1 → LEVEL_2 → ScoreCS thấp nhất → chỉ số LEVEL_0 (cần thêm bằng chứng). Đồng hạng: chỉ số lâu chưa luyện hơn đứng trước, sau đó theo mã chỉ số.
3. Với mỗi chỉ số theo thứ tự: chọn trò ACTIVE, đúng nhóm tuổi, gắn chỉ số đó, độ khó = độ khó mục tiêu. Ưu tiên trò trẻ chưa chơi trong 30 ngày. Dừng khi đủ 3 gợi ý.
4. Mỗi gợi ý có `activityId` (kèm `versionCount` phiên bản đúng T hợp tuổi), chỉ số, độ khó, lý do (mẫu câu cố định, không gọi AI) và các phiên làm bằng chứng; khi xác nhận luyện sẽ phân bổ `versionId` qua luồng ADAPTIVE.

API: giáo viên `GET /teacher/classrooms/:classId/children/:childId/recommendations`, phụ huynh `GET /family/children/:childId/recommendations`. Không có API cho trẻ.

## Các phase

| Phase | Nội dung | Trạng thái |
| --- | --- | --- |
| 0 | Chốt tài liệu (file này, ASSESSMENT_PROFILE_PLAN.md, CLAUDE.md) | Xong |
| 1 | Hồ sơ gộp v2: rules, domain, schema + migration, ghi snapshot, đọc theo quyền, shared + web | Xong; đã migrate dev + test |
| 2 | Gán `CriterionEvaluation.level`; vòng quét phiên pending; sửa lịch sử HOME của phụ huynh | Code xong |
| 3 | Module `adaptive`: ADAPT-1, bảng `AdaptiveState`, cập nhật sau khi hoàn thành phiên | Xong; đã migrate dev + test |
| 4 | Gợi ý hoạt động: API giáo viên và phụ huynh, khối gợi ý trên web | Code xong |
| 5 | Backfill v2 + AdaptiveState (dry-run trước, chạy thật khi người dùng cho phép) | Dry-run dev = 0 (dev chưa có phiên chơi) |

Migration và backfill chỉ chạy khi người dùng cho phép trong phase đó.

## Ngoài phạm vi v1

- ~~Tự chọn bản theo trẻ trong một bài giao (FR-5.3 AC-01).~~ Đã làm 02/12/2026: giao ADAPTIVE, xem [ADAPTIVE_ASSIGNMENT.md](ADAPTIVE_ASSIGNMENT.md).
- Điều chỉnh số gợi ý mỗi câu.
- Mục tiêu kỹ năng do phụ huynh chọn (FR-4.4 AC-02).
- RAG/LLM giải thích gợi ý (system.md 6.5).

## Nhật ký 30/11/2026 (nhánh `feat/adaptive-profile`)

**Đã làm**
- Hồ sơ v2 gộp bối cảnh và độ khó; `evidenceBreakdown` lưu số phiên theo nơi chơi và độ khó. Bản chỉ SCHOOL được tính lúc đọc cho nhân viên khi không có đồng ý chia sẻ mà trẻ có phiên ở nhà.
- `CriterionEvaluation.level` gán khi chấm phiên; ngưỡng dùng chung `levelForScore` (`assessment-profile-rules.ts`).
- `PendingAssessmentSweeper` thử lại phiên còn cờ pending (sau 1 phút, mỗi 60 giây, tắt dưới Vitest).
- Lịch sử chơi: phụ huynh thấy cả phiên ở nhà; giáo viên/Admin thấy phiên ở nhà khi còn đồng ý `PLAY_RESULTS`; bảng ghi "· Ở nhà".
- Module `adaptive`: ADAPT-1 (`adaptive-state.ts`, phát lại theo thời gian ở `adaptive-replay.ts`), bảng `AdaptiveState`, cập nhật cùng transaction với hồ sơ; gợi ý (`recommendations.ts`), API giáo viên/phụ huynh, khối "Gợi ý luyện tập" trên web ("Giao bài này" mở form giao bài có sẵn trò; "Cho con chơi" tạo lượt chọn ở nhà).
- Migration mới (chưa chạy): `20261130000100_merged_assessment_profile`, `20261130000200_adaptive_state`.

**Kiểm chứng (VERIFIED/RUN, 30/11/2026)**
- `pnpm --filter api test`: 56 file, 451 test pass. `oxlint`: 0 lỗi (4 cảnh báo có sẵn ở file không sửa).
- `pnpm --filter web test`: 12 bộ, 189 test pass. `pnpm --filter web lint`: 0 lỗi (1 cảnh báo có sẵn). `tsc --noEmit` API và Web sạch.
- `pnpm --filter @lumikids/shared test`: 64 pass.

**Chưa chạy (cần DB test đã migrate):** `test:integration` (đã cập nhật `test/assessment-profile.integration.ts` theo v2 + ADAPT-1), `test:e2e`, backfill dry-run/apply.

## Nhật ký 30/11/2026 (đợt 2)

- Cửa sổ 30 ngày theo đúng 6.3.2: `windowEnd` tính từ phiên cũ nhất; `planScope` tự tính lại chỉ số đã quá hạn; tầng đọc tính lại nhóm tuổi có snapshot quá hạn; `PendingAssessmentSweeper` gọi thêm `refreshExpired` để lưu snapshot mới (kèm ADAPT-1).
- `lastSufficient` (mức, điểm, thời điểm) ở chỉ số, chuẩn và hồ sơ; null với bản chỉ SCHOOL.
- Gợi ý: `alreadyAssigned` (dùng `AssignmentsService.playableVersionIds`), trò chưa giao xếp trước. `targets` thêm `previousDifficulty`, `changedAt`, `evidenceSessionIds`.
- Kiểm chứng (VERIFIED/RUN): API 56 file / 456 test pass, oxlint 0 lỗi, tsc sạch; Web tsc + lint (0 lỗi) + test pass; shared 64 pass. Integration/e2e chưa chạy (cần migrate DB test).
- Ngưỡng ADAPT-1 (3 phiên ≥ 85% tăng, 2 phiên < 40% giảm) là đề xuất của Claude, chưa có trong system.md — chờ người dùng chốt.

## Nhật ký 30/11/2026 (đợt 3 — migrate và kiểm thử, người dùng cho phép)

- Sao lưu DB dev trước khi migrate (`pg_dump -Fc`, 180 KB, nằm trong scratchpad phiên Claude). Dev lúc đó: 5 trẻ, 0 phiên chơi.
- `prisma migrate deploy` trên `lumikids_db`: áp 9 migration còn thiếu (7 của nhóm từ 26/11 + 2 mới). `migrate diff` từ DB tới schema rỗng; index snapshot đúng `NULLS NOT DISTINCT`.
- Tạo DB riêng `lumikids_test` (cùng container, localhost) cho integration; migrate xong.
- Kết quả (VERIFIED/RUN): integration 7 file / 24 test pass trên DB sạch, không sót fixture; e2e 8 file / 89 test pass; unit API 456 pass; oxlint 0 lỗi.
- Sửa phát hiện khi chạy thật: dọn fixture thiếu `AdaptiveState`; hồ sơ tính lại lúc đọc chỉ liệt kê chỉ số từng có bằng chứng (nhất quán với bản lưu).
- Backfill dry-run trên dev: tất cả 0 (chưa có phiên chơi) nên không apply.
- `CHILD_DATA_KEY` (khóa chung của nhóm, do người dùng cung cấp và cho phép) đã thêm vào `apps/api/.env.development` (file bị gitignore). Sao lưu lại DB, chạy `encrypt-child-data` dry-run (5 cần mã hóa) rồi chạy thật (sealed 5); dry-run lại = 0. Kiểm tra giải mã 5/5 đúng dạng. API build khởi động được, route gợi ý đã đăng ký, gọi không token trả 401; đã tắt lại để trống cổng 4000.

## Nhật ký 02/12/2026 (nhánh `feat/adaptive-assignment`)

- Activity thành danh mục cố định (tên + một chỉ số, seed), trò lưu là ActivityVersion có version tự tăng, người tạo, nhóm tuổi.
- Giao bài ADAPTIVE cho giáo viên và phụ huynh: chọn Activity, hệ thống chọn phiên bản theo ADAPT-1 (chỉ đúng độ khó; 03/12/2026 bỏ bước lấy bản cao hơn một bậc), người lớn xem bảng và đổi tay trong cùng Activity, chốt lúc giao.
- Gợi ý luyện tập xét mọi phiên bản ACTIVE (trước đây chỉ bản mới nhất của mỗi Activity).
- Migration `20261202000100_activity_catalog` cần kho trống: chạy `reset-game-library --apply` trước (chỉ khi người dùng cho phép).
- Đã chạy (người dùng cho phép): sao lưu `pg_dump -Fc` vào `tmp/` (gitignore), `reset-game-library --apply` trên dev (xóa 5 trò/phiên bản cũ, không có lượt chơi hay bài giao), `prisma migrate deploy` trên `lumikids_db` và `lumikids_test`; 10 Activity đã seed, `migrate diff` rỗng.
- Kiểm chứng (VERIFIED/RUN): API unit 585 pass, integration 7 file / 24 pass, e2e 8 file / 89 pass; shared 91, ai-client 13; web typecheck + test pass.
