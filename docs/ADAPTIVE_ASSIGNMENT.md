# Giao bài theo năng lực (Activity khái niệm + ADAPT-1)

Chốt với người dùng ngày 02/12/2026. Liên quan: BR-19, FR-5.3 AC-01, 3.1 bước 2, BR-18 trong `system.md`; ADAPT-1 ở [ADAPTIVE_PLAN.md](ADAPTIVE_PLAN.md).

## Mô hình

| Thực thể | Ý nghĩa |
|---|---|
| `Activity` | Hoạt động khái niệm có sẵn trong hệ thống: tên + đúng **một** chỉ số, mỗi loại trò một Activity. Seed bằng migration, id cố định = `ACTIVITY_CATALOG` (`packages/shared/src/activity-catalog.ts`). Không có nhóm tuổi. |
| `ActivityVersion` | Trò cụ thể: nội dung bất biến, độ khó, nhóm tuổi, người tạo, ghi chú, trạng thái. `versionNumber` tự tăng trong Activity. Tên hiển thị `versionLabel()` = "Xem giờ (v3)", kèm "Tạo bởi …". |

Danh mục Activity:

| gameType | Activity | Chỉ số |
|---|---|---|
| COUNTING | Đếm số lượng | 42 |
| QUANTITY | Tách, gộp số lượng | 42 |
| QUANTITY_COMPARISON_CHANGE | So sánh, thêm, bớt | 43 |
| NON_STANDARD_MEASUREMENT | Đo lường | 44 |
| SHAPE_RECOGNITION | Nhận biết hình | 45 |
| PATTERN | Sắp xếp theo quy tắc | 46 |
| SPATIAL_POSITION | Vị trí trong không gian | 47 |
| TIME_SEQUENCE | Thứ tự thời gian | 48 |
| CLOCK_TIME | Xem giờ | 49 |
| MATCHING | Ghép đôi | 51 |
| CLASSIFICATION | Phân loại | 51 |

Lưu trò (`POST /game-library`):
- Không nhận tên hay chỉ số.
- Server tra Activity theo `gameType` (lỗi `GAME_TYPE_UNSUPPORTED` nếu thiếu), ghi `ActivityVersionCriterion` = chỉ số của Activity, rồi tạo version kế tiếp.
- Hai lần lưu tranh cùng số version: lần sau lấy số tiếp theo.

Lưu trữ (archive) và đổi nhóm tuổi theo **phiên bản**; chủ sở hữu là `ActivityVersion.createdBy`.

## Hai kiểu giao bài

- **FIXED** (giữ nguyên như cũ): người lớn chọn phiên bản cụ thể; mọi người nhận chơi cùng các phiên bản.
- **ADAPTIVE** (mới): người lớn chọn Activity; với mỗi người nhận, hệ thống chọn **một phiên bản cho mỗi Activity**.

### Quy tắc chọn phiên bản (`allocateVersion`, `adaptive/domain/version-allocation.ts`)

1. T = độ khó mục tiêu ADAPT-1 của (trẻ, nhóm tuổi hiện tại, chỉ số của Activity). Chưa có bằng chứng thì T = Dễ.
2. Ứng viên là các phiên bản ACTIVE của Activity có nhóm tuổi hợp tuổi trẻ vào ngày mở bài (R-01).
3. Chỉ lấy bản có độ khó = T. Không có thì hệ thống **không tự chọn** (không lấy bản khó hơn hay dễ hơn): dòng của trẻ ghi "Chưa có phiên bản … hợp tuổi", người lớn chọn bản khác cùng Activity hoặc không giao (đổi 03/12/2026: trước đó lấy bản cao hơn một bậc).
4. Đồng hạng: bản trẻ chưa chơi trong 30 ngày trước, rồi bản có số version cao hơn, rồi theo `versionId`.
5. Không có bản nào (hoặc người lớn để "Không giao"): `versionId = null`, trẻ không nhận Activity đó.

**Gợi ý luyện tập (FR-4.2)** dùng cùng luật: trả tối đa 3 **Activity** (chỉ số yếu nhất trước), mỗi Activity có ít nhất một bản đúng T hợp tuổi. Nút "Giao hoạt động này" / "Giao cả N hoạt động" (giáo viên: `/assignments/new?child=…&activities=…`; phụ huynh: hộp "Cho con luyện theo năng lực") mở luồng ADAPTIVE với Activity đã chọn sẵn.

**Dữ liệu dùng để tính T** giống trang gợi ý:
- Phụ huynh: phiên ở trường + ở nhà.
- Giáo viên: chỉ phiên ở trường khi phụ huynh chưa đồng ý chia sẻ (`PrismaAssessmentProfileReader.contexts`).

**Đổi tay:** người lớn được đổi sang phiên bản khác **cùng Activity** và hợp tuổi trẻ (kể cả bậc thấp hơn). Server kiểm tra lại (`ADAPTIVE_OVERRIDE_INVALID`) và ghi `chosenBy = ADULT`.

**Chốt lúc giao:** bảng `ActivityRecipientGame` (trẻ × Activity → phiên bản, bậc mục tiêu, lý do) được ghi một lần trong cùng transaction tạo bài giao. ADAPT-1 đổi sau đó chỉ áp dụng cho bài giao mới (BR-18, FR-3.5 AC-04). `ActivityAssignmentItem` vẫn chứa hợp các phiên bản đã giao, nên khóa `PlaySession(assignmentId, versionId)` giữ nguyên.

Không trẻ nào có phiên bản thì từ chối tạo bài (`ADAPTIVE_NO_VERSION`).

### Phía trẻ và tiến độ

- `forChild`, `playableVersionIds`, `requirePlayableAssignment` chỉ cho trẻ thấy và mở phiên bản của chính mình.
- Hoàn thành tính theo danh sách phiên bản của từng trẻ (`recipient.versionIds`). Trẻ không có phiên bản nào thì không tính là hoàn thành.

## API

| Người dùng | Endpoint |
|---|---|
| Mọi người lớn có `READ_GAMES` | `GET /game-library/activities`: danh mục kèm số phiên bản ACTIVE theo độ khó |
| Giáo viên | `POST /teacher/classrooms/:classId/adaptive-assignments/preview`: bảng phân bổ, không ghi |
| Giáo viên | `POST /teacher/classrooms/:classId/adaptive-assignments`: server tính lại, áp đổi tay, ghi bài |
| Phụ huynh | `POST /family/children/:childId/adaptive-activities/preview` |
| Phụ huynh | `POST /family/children/:childId/adaptive-activities` |

## Web

- **Giao bài** (`classrooms/assignment-new-page.tsx`):
  - bước 1 chọn "Chọn trò cụ thể" hoặc "Theo năng lực từng trẻ";
  - chế độ mới: chọn Activity rồi xem bảng "trẻ → phiên bản" (`adaptive/adaptive-assignment.tsx`), đổi tay, xác nhận.
- **Phụ huynh:** nút "Cho con luyện theo năng lực" trên trang con.
- **Kho trò:** nhóm thẻ theo Activity; màn lưu trò hiện Activity, chỉ số cố định, ô ghi chú phiên bản.

## Dữ liệu cũ

Migration `20261202000100_activity_catalog` yêu cầu kho trống. Trước khi migrate, chạy theo thứ tự:

```powershell
pnpm --filter api build
node apps/api/dist/scripts/reset-game-library.js --dry-run   # đếm
node apps/api/dist/scripts/reset-game-library.js --apply     # xóa
pnpm --filter api exec prisma migrate deploy
```

**Script xóa:** mọi trò, phiên bản, bài giao, lượt chơi (kèm event, điểm CE), snapshot hồ sơ và AdaptiveState.

**Giữ nguyên:** tài khoản, lớp, trẻ, mã đăng nhập, học liệu ảnh, AuditLog; khối giáo án giữ nội dung nhưng mất liên kết trò.

Sao lưu DB (`pg_dump -Fc`) trước khi chạy.

## Mục `system.md` cần chỉnh cho khớp (người dùng tự sửa)

- **BR-19, FR-5.3 AC-01, 3.1 bước 2:** cấu hình riêng từng trẻ = phiên bản của Activity theo độ khó mục tiêu ADAPT-1, chốt lúc giao, trong giới hạn các Activity người lớn chọn.
- **UC-AI-01 (ràng buộc trò chơi):** độ khó xác định lúc **giao** (không phải lúc bắt đầu lượt); lượt chơi chụp lại độ khó của phiên bản.
- **FR-5.1 / mô hình dữ liệu:** Activity là danh mục cố định (tên + một chỉ số); trò lưu là ActivityVersion có người tạo, nhóm tuổi, độ khó.
- **BR-18:** ghi ngưỡng ADAPT-1 sau khi chốt.
