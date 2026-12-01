# Bàn giao cho Codex: adaptive, giao theo năng lực, hồ sơ đánh giá

Cập nhật 01/12/2026. Bản này tóm tắt đến commit `e14df3e`, nhánh `feat/profile-trend`.

**Đọc trước:**
- `CLAUDE.md`: quy ước dự án và các bất biến nghiệp vụ. Mục "Business invariants" đã cập nhật đến 03/12/2026.
- `docs/ADAPTIVE_ASSIGNMENT.md`, `docs/ADAPTIVE_PLAN.md`.

**Nguồn sự thật:** Git, sau đó tới `system.md` (SRS, đang sửa dở, chưa commit; xem mục 5).

## 1. Nhánh

Các nhánh tách nối tiếp nhau, nhánh sau tách từ nhánh trước:

```
feat/time-games ← feat/adaptive-assignment ← feat/active-play-time ← feat/recommend-activities ← feat/profile-trend
                   (19 commit, đã push)       (3, đã push)            (4, đã push)                (3, CHƯA push)
```

| Nhánh | Nội dung |
|---|---|
| `feat/adaptive-assignment` | `Activity` thành danh mục cố định (10 loại, mỗi loại 1 chỉ số). `ActivityVersion` mang độ khó, nhóm tuổi, người tạo. Giao bài ADAPTIVE cho giáo viên và phụ huynh |
| `feat/active-play-time` | FR-3.6 AC-04/05: thời gian tương tác thực, cờ `dataCompleteness`, log khi event sai định dạng |
| `feat/recommend-activities` | Chỉ chọn phiên bản đúng mức. Gợi ý FR-4.2 trả **Activity**, bấm giao thì mở luồng ADAPTIVE |
| `feat/profile-trend` | FR-4.1 AC-03: xu hướng hồ sơ theo thời gian (API + biểu đồ) |

**Quy ước git:**
- Commit theo Conventional Commits, viết tiếng Anh, trên nhánh `feat/*`.
- Không commit lên `dev` hoặc `main`. Chỉ push khi người dùng yêu cầu.
- Không commit `AGENTS.md`, `Rubric.md`, `report.md` (file untracked của người dùng).

## 2. Mô hình và luồng hiện tại

### Danh mục Activity
- Seed bằng migration `20261202000100_activity_catalog`.
- Id cố định lấy theo `ACTIVITY_CATALOG` trong `packages/shared/src/activity-catalog.ts`.
- Ánh xạ loại trò → chỉ số:
  - COUNTING, QUANTITY → 42
  - QUANTITY_COMPARISON_CHANGE → 43
  - NON_STANDARD_MEASUREMENT → 44
  - SHAPE_RECOGNITION → 45
  - PATTERN → 46
  - TIME_SEQUENCE → 48
  - CLOCK_TIME → 49
  - MATCHING, CLASSIFICATION → 51
- **CS 47 và CS 50 chưa có loại trò.**

### Lưu trò
- `POST /game-library` không nhận tên hay chỉ số.
- Server tra Activity theo `gameType` rồi tạo `ActivityVersion` với version tự tăng.
- Tên hiển thị dạng "Xem giờ (v3)", có "Tạo bởi …".

### ADAPT-1 (`adaptive/domain/adaptive-rules.ts`, `adaptive-state.ts`)
- Độ khó mục tiêu tính theo (trẻ, nhóm tuổi, chỉ số). Chưa có dữ liệu thì là EASY.
- **Tăng 1 bậc:** 3 phiên gần nhất ở mức hiện tại có trung bình ≥ 85%.
- **Giảm 1 bậc:** 2 phiên gần nhất ở mức hiện tại có trung bình < 40%.
- Xét giảm trước tăng.
- Chỉ đếm phiên đúng mức hiện tại, sau lần đổi bậc gần nhất, trong 30 ngày.
- Không yêu cầu điều kiện bằng chứng của hồ sơ.

### Giao ADAPTIVE
Code ở `adaptive/application/adaptive-assignments.service.ts` và `domain/version-allocation.ts`.
- Người lớn chọn Activity. Mỗi trẻ nhận **chỉ bản đúng mức mục tiêu**, đúng nhóm tuổi tại ngày mở bài.
- Thiếu bản đúng mức thì hệ thống **không tự chọn** (không lấy bản khó hơn hay dễ hơn). Người lớn chọn bản khác cùng Activity, lúc đó ghi `chosenBy = ADULT`, hoặc không giao.
- Kết quả chốt lúc giao trong bảng `ActivityRecipientGame`.
- Trẻ chỉ mở được bản của mình.
- Tiến độ tính theo danh sách bản của từng trẻ.

### Gợi ý (FR-4.2)
Code ở `adaptive/domain/recommendations.ts`.
- Trả tối đa 3 Activity, mỗi Activity có ≥ 1 bản đúng mức của trẻ.
- Thứ tự chỉ số: LEVEL_1, rồi LEVEL_2, rồi điểm thấp, LEVEL_0 xếp cuối. Bằng nhau thì xét chỉ số lâu chưa luyện, rồi mã chỉ số.
- Mỗi chỉ số lấy 1 Activity trước khi lấy Activity thứ hai.
- **Web, giáo viên:** link `/teacher/classrooms/:classId/assignments/new?child=…&activities=a,b`.
- **Web, phụ huynh:** mở `AdaptivePickDialog` đã chọn sẵn hoạt động.

### Hồ sơ v2
Code ở `evaluation-profile/`.
- Mỗi trẻ + nhóm tuổi có một hồ sơ, gộp SCHOOL + HOME và mọi độ khó.
- Đủ bằng chứng khi có ≥ 3 phiên, ≥ 2 ngày, ≥ 2 phiên bản, ≥ 15 nhiệm vụ trong 30 ngày.
- Snapshot chỉ thêm, không sửa.

### Quyền xem
- Trẻ vào lớp qua link mời luôn kèm đồng ý chia sẻ, và rút đồng ý nghĩa là rời lớp.
- Vì vậy giáo viên và phụ huynh thường thấy cùng dữ liệu.
- Nhánh "giáo viên chỉ thấy phiên ở trường" (`homeHidden`) chỉ là lớp bảo vệ dự phòng.

### Thời gian tương tác
Code ở `gameplay/domain/active-time.ts`.
- Web gửi `POST /gameplay/sessions/:id/presence` với ACTIVE mỗi 10 giây, và PAUSED khi ẩn trang.
- Server tự cộng `PlaySession.activeMs`. Im lặng quá 30 giây trong lúc ACTIVE thì tăng `syncGapCount`.
- Khi lượt kết thúc ghi `dataCompleteness` (COMPLETE hoặc INTERRUPTED).
- Migration: `20261203000100_play_session_active_time`.

### Xu hướng (FR-4.1 AC-03)
Code ở `evaluation-profile/domain/assessment-trend.ts`.
- Route `GET …/assessment-profile/trend` cho teacher, admin và family.
- Mỗi ngày có lượt chơi trong 90 ngày là một điểm, tính lúc đọc bằng đúng hàm v2, chỉ từ bối cảnh người xem được thấy.
- Web: `evaluation-profile/assessment-trend.tsx`, nằm dưới hồ sơ đánh giá.

## 3. Việc tiếp theo

### 3.1 Bỏ CS 47 / CS 50 khỏi phạm vi chấm tự động (đề xuất, CHƯA làm, chờ người dùng xác nhận)

**Vấn đề:**
- Mục 6.3.3 yêu cầu mọi chỉ số trong phạm vi của một Chuẩn đều phải có LEVEL.
- CS 47 và CS 50 chưa có trò, nên SkillState 16 và 17 luôn ở LEVEL_0.
- Do đó **CDP luôn ở LEVEL_0**.
- Người dùng thấy làm thêm trò cho hai chỉ số này là quá khó.

**Đề xuất:**
- Trong `apps/api/src/modules/evaluation-profile/domain/assessment-profile-rules.ts`, bỏ `'47'` khỏi Chuẩn 16 và bỏ `'50'` khỏi Chuẩn 17.
- Đổi `scopeVersion` thành `cognitive-games-v3`. Snapshot cũ giữ nguyên làm lịch sử.

| | Trước | Sau |
|---|---|---|
| Chuẩn 16, nhóm 3–4 tuổi | k = 4 | k = 3 (45, 46, 48) |
| Chuẩn 16, nhóm 4–6 tuổi | k = 5 | k = 4 (45, 46, 48, 49) |
| Chuẩn 17 | k = 2 | k = 1 (phần phân loại của CS 51) |

**Còn phải làm:**
- Sửa các test đang giả định k cũ: grep `'47'`, `'50'`, `criteriaByAgeGroup`, `scopeVersion` trong `apps/api/src`, `apps/api/test` và `apps/web/tests`. Test service gợi ý đang kỳ vọng danh sách `['42'…'51']`.
- Trang gợi ý tự động bỏ hai chỉ số này, vì nó lấy danh sách chỉ số từ rules.
- DB dev không có lượt chơi nào nên không cần backfill. Máy nào có dữ liệu thì chạy backfill trong `PrismaAssessmentSnapshots.backfill`.
- Spec cần sửa (chỉ khi người dùng đồng ý):
  - mục **6.3.3** (giá trị k);
  - ma trận **6.1.2** (CS 47 và CS 50 ghi là "giáo viên đánh giá");
  - mục **6.3.4**: thêm ghi chú mở rộng phạm vi bằng `scopeVersion` mới.

### 3.2 Các chỗ còn lệch nhỏ

| Lệch | Hướng xử lý |
|---|---|
| Bé đóng tab rồi không quay lại: lượt chơi treo ở IN_PROGRESS tới lần chơi sau | Vòng quét định kỳ: lượt im lặng quá N phút thì chuyển `ABANDONED` + `INTERRUPTED` (tham khảo `PendingAssessmentSweeper`) |
| FR-4.2 AC-01 / FR-4.4 AC-02: phụ huynh chọn mục tiêu và sở thích | Chưa có. Làm mới hoặc ghi vào phần giới hạn đề tài |
| FR-3.5 AC-01 (≤ 3 giây), AC-03 (≤ 1 giây) | Chưa có số đo. Đo bằng Lighthouse và log thời gian của API |
| Ngoài phạm vi hiện tại | `summary` của đánh giá (phụ thuộc RAG), gắn bài giao với khối giáo án, thông báo ≤ 5 phút |

### 3.3 Chưa xem bằng trình duyệt thật
Giao diện mới mới được kiểm bằng test render tĩnh:
- bảng phân bổ ADAPTIVE;
- thẻ gợi ý dạng Activity;
- cột "Thời gian tương tác";
- biểu đồ xu hướng.

## 4. Môi trường và lệnh

- Windows, pnpm monorepo. Lệnh đầy đủ có trong `CLAUDE.md`.
- **DB:** container Docker `lumikids-postgres`, cổng 5433. DB dev là `lumikids_db`, DB test là `lumikids_test`.
  - Docker Desktop nằm ở `D:\Docker\Docker Desktop\Docker Desktop.exe` và đôi khi bị tắt.
  - `TEST_DATABASE_URL` không có trong file env: tự dựng từ `DATABASE_URL` trong `apps/api/.env.development` bằng cách đổi tên DB thành `lumikids_test`. **Không in URL ra log.**
- Cả hai DB đã migrate đến `20261203000100_play_session_active_time`.
- DB dev đã reset kho trò: 0 phiên bản, 0 lượt chơi. Bản sao lưu nằm ở `tmp/lumikids_db-before-activity-catalog-20261201103547.dump`.

**Kiểm tra trước khi commit:**
```
pnpm --filter api typecheck && pnpm --filter api lint && pnpm --filter api test && pnpm --filter api test:e2e
pnpm --filter web typecheck && pnpm --filter web lint && pnpm --filter web test
pnpm --filter @lumikids/shared test
TEST_DATABASE_URL=<…_test> pnpm --filter api test:integration
```

**Kết quả lần chạy cuối:**

| Bộ test | Kết quả |
|---|---|
| API unit | 594 |
| e2e | 89 |
| integration | 24 |
| shared | 91 |
| web | toàn bộ pass |
| lint | 0 lỗi; cảnh báo cũ `ARCTIC_HOLDS` có từ trước |

**Ràng buộc** (theo `CLAUDE.md`):
- Không chạy migration, seed, reset hay xóa dữ liệu khi chưa được người dùng cho phép.
- Không gọi Gemini.
- Không in secret.
- Backend ESM, import tương đối có đuôi `.js`.
- Không dùng `any`.

**Mẹo:**
- Repo dùng CRLF lẫn LF. Script Python sửa file nên giữ nguyên kiểu xuống dòng của file gốc.
- Heredoc chứa `'''` trong bash dễ lỗi, nên ghi script ra file rồi chạy.

## 5. `system.md` đang sửa dở (CHƯA commit)

Đã sửa cho khớp code. Hỏi người dùng trước khi commit.
- **3.1 bước 2:** giao theo năng lực, gồm chọn Activity và phân bổ theo ADAPT-1, chốt lúc giao.
- **3.3 "Xác nhận và lịch sử":** kết quả tự động hiện ngay, không chờ giáo viên. Nhận xét giáo viên là bản riêng.
- **BR-18:** ngưỡng `adapt-v1`, không cần điều kiện bằng chứng của mục 6.3.2, và câu về đồng ý chia sẻ khi vào lớp.
- **BR-19:** chỉ chọn bản đúng mức. Thiếu thì người lớn chọn bản khác hoặc không giao.
- **UC-AI-01 (ràng buộc trò chơi):** độ khó xác định lúc giao.
- **FR-3.3 AC-01:** ghi đủ điều kiện bằng chứng (3 phiên, 2 ngày, 2 bộ nội dung, 15 nhiệm vụ).
- **FR-5.3 AC-01/AC-03:** chọn theo ADAPT-1. Trẻ thiếu bản được liệt kê ra, nhưng cả lượt giao chỉ bị từ chối khi không trẻ nào có bản.
