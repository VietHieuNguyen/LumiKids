# Trò chơi Thứ tự thời gian — TIME_SEQUENCE (Chuẩn 16, Chỉ số 48)

Phân biệt hôm qua, hôm nay, ngày mai và gọi tên các ngày trong tuần theo thứ tự. Một trò là **danh sách màn** (phiên) theo thứ tự, gồm hai loại:

- **WEEK_TRAIN — Chuyến tàu bảy ngày:** bảy toa cố định Thứ Hai → Chủ Nhật, một số toa bị ẩn. Bé kéo thẻ ngày vào các toa còn thiếu.
- **DAILY_TIMELINE — Nhật ký ba ngày:** ba tranh hoạt động. Bé nghe câu chuyện rồi đặt từng tranh vào Hôm qua / Hôm nay / Ngày mai.

Trạng thái (01/12/2026):
- Backend xong: schema, engine, sinh trò, dựng lại màn, phát lại event, đánh giá, lưu kho.
- Web mới có **renderer giữ chỗ** (`apps/web/src/features/game-runtime/components/time-sequence-placeholder.tsx`); giao diện là việc của Codex (mục 8).
- Migration `20261201000300_time_sequence` **chưa chạy**.

**Nguyên tắc:**
- Đáp án luôn do quy tắc cố định quyết định: thứ tự tuần và mapping đã lưu. LLM chỉ đọc prompt.
- **Nội dung không có độ khó.** Giáo viên chơi thử rồi mới chọn độ khó khi lưu. Độ khó chỉ là nhãn của phiên bản, không đổi nội dung, không gọi lại AI.

## 1. Nội dung trò

Schema: `packages/shared/src/game-content/time-sequence.schema.ts` (`timeSequenceSchema`).

```ts
{
  schemaVersion: 1, gameType: "TIME_SEQUENCE", instruction, instructions?,
  stages: Stage[1..20],                       // thứ tự màn = thứ tự mảng
  completionRule: "ALL_QUESTIONS_COMPLETED",
}
WeekTrainStage = {
  id, mode: "WEEK_TRAIN", instruction,
  missingDays: WeekDay[1..6],                 // toa bị ẩn, theo thứ tự tuần; luôn còn ≥ 1 toa hiện
  cards: WeekDay[],                           // thẻ theo thứ tự hiển thị: mọi ngày thiếu + thẻ nhiễu (≤ 7, không trùng)
}
DailyTimelineStage = {
  id, mode: "DAILY_TIMELINE", instruction,
  cards: { id, assetId }[3],                  // thứ tự hiển thị (không bao giờ trùng thứ tự đáp án)
  answer: { YESTERDAY: cardId, TODAY: cardId, TOMORROW: cardId },
}
WeekDay = "MONDAY" | … | "SUNDAY"
```

**Hằng số dùng chung** (import từ `@lumikids/shared`):

| Hằng số | Nội dung |
|---|---|
| `WEEK_DAYS` | Thứ tự toa |
| `WEEK_DAY_LABELS` | "Thứ Hai" … "Chủ Nhật" |
| `TIME_SLOTS` | YESTERDAY, TODAY, TOMORROW |
| `TIME_SLOT_LABELS` | "Hôm qua", "Hôm nay", "Ngày mai" |
| `TIME_SEQUENCE_MODES` | Hai loại màn |

**Thẻ và tranh:**
- Thẻ ngày và toa tàu do giao diện tự vẽ. Chỉ tranh hoạt động của DAILY_TIMELINE là asset (`getGameContentAssetIds`).
- Tranh được tìm theo `category: DAILY_ACTIVITY` (bộ DAILY_ROUTINE_01). Metadata ảnh không gắn ngày; ngày thuộc từng màn.

**Lời đọc** (`currentVoiceInstruction(content, stage.id)`):
- WEEK_TRAIN: "Bé hãy tìm Thứ Tư và Thứ Sáu để hoàn thành chuyến tàu nhé!" Không nói vị trí.
- DAILY_TIMELINE: "Hôm qua bé tưới cây, hôm nay bé đọc sách, ngày mai bé sẽ đá bóng. Bé hãy xếp tranh vào đúng ngày nhé!"
  - Tối đa 30 từ, đủ để bé làm mà không cần đọc chữ.
- Lời đọc sinh trực tiếp từ mapping nên luôn khớp. Giáo viên không sửa tay.
- Nghe lại nhiều lần không tạo event và không ảnh hưởng điểm.
- **Không có gợi ý** (`getHintTargets` trả `[]`).

## 2. Sinh trò từ prompt (gọi AI)

`POST /api/v1/game-generation/generate`

```json
{ "gameType": "TIME_SEQUENCE", "prompt": "Tạo trò chơi Tàu lửa 7 ngày còn thiếu thứ 2 và chủ nhật, đưa ra 5 đáp án" }
```

- **Không có độ khó trong request.**
- **AI chỉ trả bản nháp** `timeSequenceDraftSchema`:
  ```ts
  { stages: { mode, missingDays, cardCount?, activityAssetIds }[], unavailableRequests }
  ```
  Ứng viên gửi AI chỉ là tranh hoạt động.
- **Nest** (`apps/api/src/modules/game-generation/time-sequence-composition.ts`) kiểm tra theo quy tắc cố định. Vi phạm thì gửi mã lỗi cho AI để thử lại một lần.
  - **Phiên đánh số** ("phiên 1 …, phiên 2 …", "màn thứ ba …"): prompt được tách theo phiên (`promptStageTexts`). Mỗi phần chỉ ràng buộc đúng màn của nó: loại màn, ngày thiếu, số thẻ, hoạt động được nêu và mapping hôm qua/hôm nay/ngày mai.
    - Một hoạt động có thể xuất hiện ở nhiều phiên, ở các ngày khác nhau.
    - Số phần phải bằng số màn AI trả (`TIME_SEQUENCE_STAGE_COUNT_MISMATCH`).
  - **Prompt không đánh số:** kiểm tra trên cả prompt như mô tả dưới; mapping chỉ áp dụng khi chỉ có một màn nhật ký.
  - **Ngày thiếu:** đọc từ prompt ("thứ hai/thứ 2/t2 … chủ nhật/cn"; bỏ qua "phiên thứ hai", "thứ tự"). Hợp ngày thiếu của mọi màn tàu phải đúng tập đó (`TIME_SEQUENCE_DAYS_MISMATCH`).
    - Prompt không nêu ngày thì lấy ngày AI chọn, hoặc server bốc 2 ngày.
  - **Số thẻ:** "N đáp án/thẻ/lựa chọn" trong prompt (một màn tàu) hoặc `cardCount` của AI. Mặc định số ngày thiếu + 3.
    - Ít hơn số ngày thiếu thì nâng lên; quá 7 thì hạ xuống 7 (`TIME_SEQUENCE_CARD_COUNT_ADJUSTED`).
    - Thẻ nhiễu lấy từ các ngày còn hiện.
  - **Hoạt động:**
    - Mọi hoạt động được nêu (khớp `aliases`, giữ dấu, tên dài nhất thắng) phải có mặt (`TIME_SEQUENCE_REQUESTED_ACTIVITY_MISSING`).
    - Không dùng ảnh lạ (`TIME_SEQUENCE_UNKNOWN_ACTIVITY`).
    - Ba hoạt động trong một màn phải khác nhau (`TIME_SEQUENCE_DUPLICATE_ACTIVITY`).
    - Hai hoạt động gần nhau, ví dụ "đọc sách" với "đọc sách cùng gia đình", chỉ được ở cùng một màn khi giáo viên nêu cả hai trong phần của màn đó; AI tự thêm thì bị từ chối (`TIME_SEQUENCE_AMBIGUOUS_ACTIVITIES`). Khi giáo viên tự chọn tranh ở bước sửa màn thì được phép.
  - **Mapping ghi rõ** ("hôm qua bé X, hôm nay bé Y…") phải giữ đúng (`TIME_SEQUENCE_MAPPING_MISMATCH`).
    - Prompt chỉ liệt kê hoạt động thì theo thứ tự AI trả: hôm qua, hôm nay, ngày mai.
  - **Loại màn** phải khớp từ khóa: "tàu", "bảy ngày", tên thứ → WEEK_TRAIN; "nhật ký", "hôm qua/hôm nay/ngày mai" → DAILY_TIMELINE (`TIME_SEQUENCE_MODE_MISMATCH`).
- **Thiếu hoạt động:** prompt nêu ít hơn 3 thì server bổ sung (`TIME_SEQUENCE_ACTIVITIES_COMPLETED`).
- **Hoạt động kho không có:** `TIME_SEQUENCE_ACTIVITIES_UNAVAILABLE` + `generation.unavailableRequests: string[]`.
- **Lỗi:**
  - Kho ít hơn 3 tranh: 422 `TIME_SEQUENCE_ASSETS_INSUFFICIENT`.
  - Ảnh bị tắt giữa chừng: 409 `ASSETS_CHANGED`.
  - AI không sửa được: `AI_OUTPUT_INVALID`.
- **Phản hồi** giống các trò khác: `{ gameType, gameContent, generation: { requestId, model, attempts, warnings, unavailableRequests?, preview: { token, … }, … } }`.

## 3. Sửa màn trước khi lưu (không gọi AI)

Thêm, sửa, xóa và sắp xếp màn đều làm trên bản nháp rồi gửi lại cùng endpoint:

```json
{
  "gameType": "TIME_SEQUENCE",
  "prompt": "Thứ tự thời gian",
  "timeSequence": {
    "stages": [
      { "id": "s1", "mode": "WEEK_TRAIN", "missingDays": ["WEDNESDAY", "FRIDAY"], "cardCount": 5, "cards": ["FRIDAY", "TUESDAY", "WEDNESDAY", "SUNDAY", "THURSDAY"] },
      { "mode": "WEEK_TRAIN", "missingDays": ["TUESDAY", "SUNDAY"], "cardCount": 4 },
      { "id": "s3", "mode": "DAILY_TIMELINE", "activities": { "YESTERDAY": "<assetId>", "TODAY": "<assetId>", "TOMORROW": "<assetId>" }, "cardOrder": ["<assetId>", "<assetId>", "<assetId>"] }
    ]
  }
}
```

- **`StageSpec`** (`timeSequenceStageSpecSchema`):
  - WEEK_TRAIN: `{ id?, mode, missingDays (1–6), cardCount?, cards? }`.
  - DAILY_TIMELINE: `{ id?, mode, activities: {YESTERDAY, TODAY, TOMORROW}, cardOrder? }`.
- **Giữ nguyên màn không sửa:** lấy spec của màn đã có bằng `timeSequenceStageSpec(stage)`. Spec này có `id`, `cards`/`cardOrder` hiện tại, nên màn đó được dựng lại y hệt.
- **Màn mới:** không gửi `id` thì server cấp `sN`. Không gửi `cards`/`cardOrder` thì server bốc thẻ và thứ tự.
- **Kết quả:** `model: "deterministic"`, `attempts: 0`, preview token mới. Lỗi spec trả 422 `TIME_SEQUENCE_STAGES_INVALID`.
- **Lời đọc** luôn được sinh lại từ spec.
- **Danh sách tranh để chọn:** `GET /api/v1/game-generation/time-sequence-assets` → `[{ id, name, objectType, phrase, image: { url, expiresAt } | null }]`. Quyền `GENERATE_GAME_CONTENT`.

## 4. Độ khó và lưu kho

- **Bản nháp** có `difficulty: null`. Giáo viên chơi thử rồi chọn ở "Chọn độ khó phù hợp với bé".
- **Đổi độ khó:** không gọi API, không đổi nội dung, preview token vẫn hợp lệ.
- **Lưu:** `POST /api/v1/game-library` theo luồng hiện có, gồm `difficulty` (bắt buộc khi lưu), `criterionCodes: ["48"]` (bắt buộc, chỉ số khác trả 400), nhóm tuổi và preview token.
- **Phiên bản đã lưu không sửa tại chỗ.** Muốn sửa thì tạo bản mới.

## 5. Chơi (event)

```ts
{ actionType: "CONFIRM_TIME_SEQUENCE", sourceId: stage.id, placements: { slotId, cardId }[] }
```

**Ý nghĩa `slotId`/`cardId`:**

| Màn | `slotId` | `cardId` |
|---|---|---|
| WEEK_TRAIN | ngày bị thiếu, ví dụ `"WEDNESDAY"` | giá trị ngày trên thẻ |
| DAILY_TIMELINE | `YESTERDAY` / `TODAY` / `TOMORROW` | `card.id` |

- **Chỉ gửi khi bé bấm xác nhận.** Kéo, đặt sai, đổi chỗ hay đặt lại trước đó là trạng thái cục bộ, không tính là sai.
- **Engine bỏ qua** (không tạo event, không tính lượt) khi:
  - xác nhận cho màn khác màn hiện tại;
  - chưa phủ đủ mọi ô;
  - một ô có hai thẻ;
  - một thẻ dùng hai lần;
  - thẻ không thuộc màn.
- Giao diện chỉ nên bật nút xác nhận khi mọi ô đã có thẻ.
- **Kết quả:**
  - Đúng: mọi ô khớp đáp án, sang màn sau.
  - Sai: INCORRECT, ở lại màn, giữ nguyên bảng để bé sửa.
  - Màn cuối đúng: hoàn thành.
- **Hàm cho giao diện:**
  - Màn hiện tại = `currentTimeSequenceStage(content, state)`.
  - Tiến độ: `getGameProgress` (`total` = số màn).
  - Kết quả lấy từ `state.lastInteraction`.
- **Phía server:** phát lại event bằng engine shared (`evaluateTimeSequence`). Kết quả client tự khai bị từ chối; gửi lại cùng `eventId` mà bảng khác thì bị từ chối.
- **Lộ đáp án:** content gửi cho client có đáp án, vì engine chạy ở cả hai phía (giới hạn chung của mọi trò). Đáp án WEEK_TRAIN vốn suy ra từ thứ tự tuần; đáp án DAILY_TIMELINE chính là lời đọc. **Không được suy đáp án** từ tên ảnh hay thứ tự thẻ.
- **Gameplay dùng endpoint sẵn có:**
  1. `GET` playable detail: `content` + `difficulty`.
  2. `POST` start.
  3. `POST` events (batch).
  4. `GET` session.

## 6. Đánh giá

- Mỗi màn là một nhiệm vụ chấm (N = số màn). ScoreCE giữ nguyên: (F + 0,5R)/N × 100 (không có H vì không có gợi ý).
- Ghi `CriterionEvaluation` với Chỉ số 48 khi phiên COMPLETED.
- `SessionPerformance.timeSequenceModes[]`: `{ mode: "WEEK_TRAIN" | "DAILY_TIMELINE", total, firstTry, retried, unfinished }`.

## 7. Migration

`apps/api/prisma/migrations/20261201000300_time_sequence`: thêm `GameType.TIME_SEQUENCE` và `InteractionEventType.CONFIRM_TIME_SEQUENCE`. Nội dung event lưu trong `actionData` (JSONB). Chạy khi được cho phép: `pnpm --filter api prisma:migrate:deploy`.

## 8. Việc của Codex (giao diện)

1. **Form tạo trò** (`features/game-creation`), loại "Thứ tự thời gian":
   - Ô prompt, có thể kèm thẻ gợi ý. **Không** chọn độ khó trước.
   - Request `{ gameType: "TIME_SEQUENCE", prompt }`. Hiện cảnh báo:
     - `TIME_SEQUENCE_ACTIVITIES_UNAVAILABLE` kèm `generation.unavailableRequests`;
     - `TIME_SEQUENCE_ACTIVITIES_COMPLETED`;
     - `TIME_SEQUENCE_CARD_COUNT_ADJUSTED`.
2. **Sửa màn sau khi tạo:**
   - Danh sách màn với nút **+** (thêm WEEK_TRAIN hoặc DAILY_TIMELINE), sửa, xóa, kéo đổi thứ tự.
   - WEEK_TRAIN: chọn 1–6 ngày thiếu và số thẻ.
   - DAILY_TIMELINE: chọn 3 tranh từ `GET time-sequence-assets` cho Hôm qua / Hôm nay / Ngày mai.
   - Mỗi lần đổi thì gửi `timeSequence.stages` (mục 3), dùng `timeSequenceStageSpec` cho các màn giữ nguyên, rồi thay bản nháp và preview token.
3. **Độ khó:** chọn sau khi chơi thử, như trò Nhận biết hình. Khi lưu, Chỉ số 48 được chọn sẵn và khóa.
4. **Renderer** thay `time-sequence-placeholder.tsx`:
   - **WEEK_TRAIN:** 7 toa theo `WEEK_DAYS`, toa trong `missingDays` để trống. Thẻ `cards` theo thứ tự lưu, nhãn `WEEK_DAY_LABELS`.
   - **DAILY_TIMELINE:** 3 ô `TIME_SLOT_LABELS` và 3 tranh `cards` theo thứ tự lưu.
   - **Kéo thả** (chuột và cảm ứng): một ô một thẻ, một thẻ một ô, đổi chỗ được. Nút xác nhận gửi `CONFIRM_TIME_SEQUENCE`.
   - **Kết quả:** sai thì rung nhẹ và giữ bảng; đúng thì hiệu ứng vui rồi sang màn sau. Hết màn thì hiện màn tổng kết.
   - **Lời đọc:** `onDisplayedQuestion(stage.id)` phát lời từng màn. Có nút nghe lại; dừng lời cũ khi sang màn.
   - Responsive ở 360px và 1280px, có `aria-label`.
5. **Demo:** `demoContents.TIME_SEQUENCE` (`features/game-runtime/demo-content.ts`, hiện chỉ có một màn tàu).
