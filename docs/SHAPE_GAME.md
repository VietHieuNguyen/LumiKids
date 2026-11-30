# Trò chơi Nhận biết hình — SHAPE_RECOGNITION (Chuẩn 16, Chỉ số 45)

Mỗi câu hiện **một đồ vật quen thuộc**, trẻ chạm vào **hình phẳng** (tròn, vuông, tam giác, chữ nhật) hoặc **hình khối** (cầu, lập phương, trụ, hộp chữ nhật, nón) giống đồ vật đó.

Trạng thái (01/12/2026):
- Backend, engine, sinh trò, đánh giá và contract đã xong.
- Web mới có **renderer tạm chơi được** (`apps/web/src/features/game-runtime/components/shape-recognition-game.tsx`), form có 3 thẻ prompt mẫu (không chọn độ khó trước khi tạo).
- Giao diện hoàn chỉnh dành cho Codex, theo mục 7.
- Migration enum (`20261201000100_shape_recognition`) **chưa chạy**.

## 1. Nội dung trò

Schema: `packages/shared/src/game-content/shape-recognition.schema.ts` (`shapeRecognitionSchema`).

```ts
{
  schemaVersion: 1, gameType: "SHAPE_RECOGNITION",
  instruction, instructions?,
  mode: "FLAT_SHAPE" | "SOLID_SHAPE" | "MIXED",
  questions: Question[1..20],            // thứ tự đã chốt khi tạo, không xáo khi chơi/xem lại
  completionRule: "ALL_QUESTIONS_COMPLETED",
}
Question = {
  id, questionMode: "FLAT_SHAPE" | "SOLID_SHAPE",
  objectAssetId,                          // đồ vật cần quan sát
  focus?,                                 // bộ phận cần nhìn (ảnh PART), vd "mặt biển báo"
  options: { id, shape, assetId }[3],     // ảnh hình chuẩn; cùng nhóm 2D hoặc 3D với câu
  correctOptionId,
  instruction,                            // lời riêng của câu, không chứa tên hình
}
```

- **Mỗi câu luôn 3 hình** (`SHAPE_OPTION_COUNT`): đáp án và 2 hình khác cùng nhóm, chọn ngẫu nhiên.
- **Nội dung không có độ khó** (cập nhật 01/12/2026). Giáo viên chơi thử rồi mới chọn độ khó ở bước lưu (như COUNTING/MATCHING); độ khó chỉ là nhãn của phiên bản, không đổi nội dung.
- **MIXED là một danh sách**, không chia màn:
  - Từ 2 câu trở lên thì có đủ cả hai loại.
  - Thứ tự được trộn ngẫu nhiên, không có 3 câu liền cùng loại khi tránh được.
- **Không có gợi ý** (`getHintTargets` trả `[]`). Nghe lại lời hướng dẫn không tạo event.
- **Tên hình tiếng Việt:** `SHAPE_LABELS`.

## 2. Sinh trò (AI đọc, server dựng)

`POST /api/v1/game-generation/generate`:

```json
{ "gameType": "SHAPE_RECOGNITION", "prompt": "<mô tả tự do của giáo viên>" }
```

- **Request chỉ có prompt.** Số câu = số đồ vật nêu trong prompt.
- **AI (Gemini, qua FastAPI)** chỉ trả bản nháp `shapeRecognitionDraftSchema`:
  - `mode`, `objectAssetIds` (thứ tự câu), `requestedQuestionCount?`, `unavailableRequests` (tên đồ vật kho không có).
  - `objectFocus` cho ảnh PART.
  - Ứng viên gửi AI **chỉ là đồ vật**; hình chuẩn không bao giờ gửi.
- **Nest** (`apps/api/src/modules/game-generation/shape-composition.ts`) kiểm tra bản nháp. Vi phạm thì gửi mã lỗi cho AI để thử lại một lần.
  - Mode phải khớp từ khóa trong prompt: "hình phẳng"/"hình tròn"… → FLAT, "hình khối"/"khối cầu"… → SOLID, có cả hai → MIXED. Prompt không có từ khóa thì theo AI.
  - Mọi đồ vật được nêu (khớp `aliases`, giữ dấu; tên dài nhất thắng, ví dụ "cửa sổ" không phải "cửa") phải có mặt.
  - Không trùng đồ vật.
  - Ảnh APPROXIMATE/PART chỉ dùng khi được nêu đích danh. Ảnh PART cần `focus` không chứa tên hình.
  - Mã lỗi: `SHAPE_MODE_MISMATCH`, `SHAPE_REQUESTED_OBJECT_MISSING`, `SHAPE_UNCLEAR_OBJECT_NOT_REQUESTED`, `SHAPE_FOCUS_INVALID`, `SHAPE_DUPLICATE_OBJECT`, `SHAPE_UNKNOWN_OBJECT`, `SHAPE_DRAFT_INVALID`.
- **Đáp án** = `attributes.shape` của ảnh đồ vật. **Lựa chọn** = ảnh hình chuẩn (`category: SHAPE`, EXACT) cùng nhóm.
  - Ảnh PART/APPROXIMATE không bao giờ có lựa chọn gây hiểu lầm: biển báo không có chữ nhật (cột), quả địa cầu không có trụ (chân đế), miếng pizza không có tròn (mép cong).
  - Không đủ lựa chọn rõ ràng thì **bỏ đồ vật đó** (`SHAPE_OBJECTS_SKIPPED`), không thay bằng vật khác.
- **Số câu:**
  - Có nêu đồ vật: mỗi đồ vật một câu. Nếu prompt ghi số câu lớn hơn thì bổ sung ảnh EXACT.
  - Không nêu đồ vật: lấy số câu trong prompt, không có thì 6.
  - Tối đa 20 câu.
- **MIXED mà chỉ nêu một loại:** thêm một câu loại còn lại (`SHAPE_MIXED_COMPLETED`).
- **Đồ vật kho không có** (ví dụ "xúc xắc"): cảnh báo `SHAPE_OBJECTS_UNAVAILABLE` + `generation.unavailableRequests: string[]` (tên như giáo viên viết). Không tự thêm học liệu.
- **Lời hướng dẫn theo mẫu:**
  - "Bé hãy chọn hình (khối) giống với {tên} nhé!".
  - APPROXIMATE: "…gần giống với…".
  - PART: "Bé hãy nhìn {focus} rồi chọn hình giống với phần đó nhé!".
  - {tên} là alias đầu tiên không chứa từ chỉ hình.
- **Kiểm tra cuối:** đọc lại ảnh. Ảnh bị tắt, đổi `shape` hoặc ảnh hình chuẩn bị đổi thì 409 `ASSETS_CHANGED`.
- **Kho không đủ học liệu:** 422 `SHAPE_ASSETS_INSUFFICIENT`.
- **Lưu kho** (`POST /game-library`): chỉ Chỉ số 45; độ khó do giáo viên chọn sau khi chơi thử (không ràng buộc với nội dung).

## 3. Chơi (event)

```ts
{ actionType: "SELECT_SHAPE", sourceId: question.id, targetId: option.id }
```

- Chỉ câu hiện tại (câu đầu tiên chưa giải) được nhận. Event của câu khác hoặc option lạ bị bỏ qua: không tạo event, không tính lượt.
- Chọn sai thì INCORRECT và ở lại câu, được chọn lại. Chọn đúng thì sang câu sau. Câu cuối đúng thì hoàn thành.
- Server phát lại event bằng engine shared (`evaluateShapeRecognition`). Kết quả do client tự khai thì bị từ chối.
- Trạng thái: `ShapeRecognitionState { solvedQuestionIds }`. Tiến độ: `getGameProgress` (total = số câu).

## 4. Đánh giá

- Mỗi câu là một nhiệm vụ chấm. ScoreCE giữ nguyên: (F + 0,5R)/N × 100 (không có H vì không có gợi ý).
- `SessionPerformance` thêm:
  - `shapeAspects: ("PLANE" | "SOLID")[]`: phần của CS 45 thực sự được hỏi. Trò chỉ có một loại không coi là phủ toàn chỉ số.
  - `shapeModes[]`: `{ questionMode, total, firstTry, retried, unfinished }`.

## 5. Metadata học liệu

Bộ SHAPES_01 (`docs/ASSET_METADATA.md`) dùng các khóa:
- `shape`.
- `shapeDimension` (2D/3D, phải khớp `shape`; không khớp thì ảnh bị loại).
- `shapeFidelity` (EXACT / APPROXIMATE / PART).
- `category: SHAPE` cho hình chuẩn.

Tìm ứng viên bằng từ khóa `shapefidelity`. Muốn thêm đồ vật mới thì chỉ cần gắn đủ 3 khóa này và `aliases`, không cần sửa code. Riêng "xúc xắc" cần upload ảnh DICE.

## 6. Migration

`apps/api/prisma/migrations/20261201000100_shape_recognition`: thêm `GameType.SHAPE_RECOGNITION` và `InteractionEventType.SELECT_SHAPE`. Chạy khi được cho phép: `pnpm --filter api prisma migrate deploy` (hoặc quy trình migrate hiện dùng). Trước khi chạy, lưu trò/phiên chơi loại này sẽ lỗi ở DB.

## 7. Việc của Codex (giao diện)

1. **Form tạo trò** (`features/game-creation`), khi chọn "Nhận biết hình":
   - Ba thẻ gợi ý prompt: hình phẳng / hình khối / kết hợp (nội dung trong yêu cầu gốc). Bấm thẻ thì điền vào ô mô tả; giáo viên sửa tự do; không giới hạn đồ vật.
   - **Không** có ô chọn độ khó hay số câu lúc tạo. Độ khó chọn sau khi chơi thử, ở phần "Chọn độ khó phù hợp với bé".
   - Sau khi tạo: hiện `SHAPE_OBJECTS_UNAVAILABLE` kèm danh sách `generation.unavailableRequests`, `SHAPE_OBJECTS_SKIPPED`, `SHAPE_MIXED_COMPLETED`. Thông báo lỗi `SHAPE_ASSETS_INSUFFICIENT` đã có.
   - Lưu: Chỉ số 45 được chọn sẵn và khóa.
2. **Renderer** thay `shape-recognition-game.tsx`:
   - Câu hiện tại = `currentShapeQuestion(content, state)`. Hiện "Câu i/N" theo vị trí trong `content.questions`. Không có màn chuyển khi đổi giữa 2D và 3D.
   - Ảnh đồ vật to (dùng `assetBounds` nếu có). Các option là ảnh `assetId`, có thể kèm `SHAPE_LABELS[shape]`.
   - Chạm option thì gửi `SELECT_SHAPE`. Kết quả lấy từ engine (`state.lastInteraction`). **Không suy đáp án từ tên file hay objectType.**
   - Diễn hoạt đúng/sai; sai thì ở lại câu.
   - Lời đọc `currentVoiceInstruction(content, question.id)` qua `onDisplayedQuestion`. Có nút nghe lại; dừng lời cũ khi đổi câu.
   - Màn tổng kết khi xong. Responsive ở 360px và 1280px, chạm tốt trên máy tính bảng.
3. **Demo:** `demoContents.SHAPE_RECOGNITION` (`features/game-runtime/demo-content.ts`).
