# Trò chơi Xem giờ — CLOCK_TIME (Chuẩn 16, Chỉ số 49)

Giáo viên **nhập giờ cho từng câu**, ví dụ 1:00, 1:50, 2:30. Bé xoay **kim phút** (dài) và **kim giờ** (ngắn) trên mặt đồng hồ rồi bấm xác nhận. Một trò có **1–5 câu**, mỗi câu có lời đọc riêng.

Trạng thái (01/12/2026):
- Backend, engine, sinh trò và đánh giá đã xong.
- Renderer kéo kim (`apps/web/src/features/game-runtime/components/clock-time-game.tsx`) và form nhập giờ (`features/game-creation/clock-options.tsx`) đã có.
- Migration `20261201000200_clock_time` **chưa chạy**.
- Cập nhật 01/12/2026: bỏ độ khó khỏi nội dung, bỏ bốc giờ ngẫu nhiên; giáo viên tự nhập giờ, có số phút.

## 1. Nội dung trò

Schema: `packages/shared/src/game-content/clock-time.schema.ts` (`clockTimeSchema`).

```ts
{
  schemaVersion: 1, gameType: "CLOCK_TIME",
  instruction, instructions?,
  questions: { id, hour: 1..12, minute: 0..55 (bội của 5), start: { hour: [0,12), minute: [0,60) }, instruction }[1..5],
  completionRule: "ALL_QUESTIONS_COMPLETED",
}
```

- **Không dùng ảnh học liệu**: mặt đồng hồ do giao diện tự vẽ (`getGameContentAssetIds` trả `[]`).
- **Nội dung không có độ khó.** Giáo viên chơi thử rồi mới chọn độ khó ở bước lưu, như trò Nhận biết hình. Độ khó chỉ là nhãn của phiên bản, không đổi nội dung.
- **Mỗi câu một giờ khác nhau** (so cả giờ lẫn phút: 1:00 và 1:50 là hai câu khác nhau).
- **Phút chỉ nhận bội của 5** (vạch trên mặt đồng hồ), nên đáp án của hai vạch liền nhau không bao giờ trùng nhau.
- **Vị trí kim lúc bắt đầu** (`start`): cả hai kim đều lệch khỏi đáp án, nên bé phải quay cả hai.
  - Kim phút ở vạch 5 phút, cách đáp án ít nhất 15 phút.
  - Kim giờ ở một số, cách số giờ và cách vị trí kim giờ thật ít nhất 2 số.
- **Lời đọc từng câu:** "Bé hãy quay kim giờ và kim phút để đồng hồ chỉ {hai giờ ba mươi phút}, rồi bấm xác nhận nhé!" (giờ chẵn đọc là "ba giờ đúng").
  - Số viết bằng chữ để giọng đọc tự nhiên (`clockTimeWords`).
  - Đọc bằng `currentVoiceInstruction(content, question.id)`.
- **Hàm tiện ích:**
  - `parseClockTime(text)`: nhận "1:50", "02:30", "2h30", "2 giờ 30", "3".
  - `formatClockTime(time)`: trả "2:30".
- **Không có gợi ý.** Nghe lại lời đọc không tạo event.

## 2. Tạo trò (không gọi AI)

`POST /api/v1/game-generation/generate`:

```json
{ "gameType": "CLOCK_TIME", "prompt": "Xem giờ", "clock": { "times": [{ "hour": 1, "minute": 0 }, { "hour": 1, "minute": 50 }, { "hour": 2, "minute": 30 }] } }
```

- `times` có 1–5 phần tử, không trùng nhau, phút là bội của 5. Không có độ khó.
- Server dựng trò xác định (`apps/api/src/modules/game-generation/clock-composition.ts`):
  - Mỗi giờ là một câu, giữ đúng thứ tự giáo viên nhập.
  - Chỉ vị trí kim lúc bắt đầu được bốc theo seed của `requestId`.
  - `attempts: 0`, `model: "deterministic"`.
- Preview token cấp được cho trò không có ảnh.
- **Lưu kho:** chỉ Chỉ số 49; độ khó do giáo viên chọn sau khi chơi thử.

## 3. Chơi (event)

```ts
{ actionType: "SET_CLOCK", sourceId: question.id, hands: { hour, minute }, adjustmentCount }
```

- **Chỉ gửi khi bấm xác nhận.** Quay kim trước đó là trạng thái cục bộ của UI.
- `hands.hour` là vị trí kim giờ theo giờ [0, 12) (số 12 là 0); `hands.minute` là vị trí kim phút theo phút [0, 60).
- `adjustmentCount` là số lần chỉnh kim: chỉ ghi nhận, không chấm.
- **Điều kiện đúng** (`clockShowsTime`, dung sai `CLOCK_TOLERANCE`):
  - **Kim phút** chỉ đúng số phút, lệch tối đa ±2,5 phút.
  - **Kim giờ** chỉ vào khoảng từ chính số giờ (cách dạy trẻ mầm non) đến vị trí của đồng hồ thật (lệch thêm phút/60), nới ±0,4 giờ ở hai đầu.
  - Ví dụ:

    | Giờ hỏi | Kim giờ được chấp nhận | Kim giờ không được chấp nhận |
    |---|---|---|
    | 1:50 | chỉ số 1 hoặc số 2 | — |
    | 2:30 | chỉ số 2 hoặc giữa 2 và 3 | chỉ số 3 (đọc thành 3 giờ 30) |

  - Kim bị đảo (kim dài chỉ số giờ, kim ngắn chỉ số phút) là sai.
- Renderer hiện tại bắt kim giờ vào số nguyên và kim phút vào vạch 5 phút. Bé được quay cả hai kim.
- Sai thì INCORRECT và ở lại câu, quay lại được. Đúng thì sang câu sau. Câu cuối đúng thì hoàn thành.
- **Event không hợp lệ:** xác nhận cho câu khác bị bỏ qua.
- **Phía server:** server phát lại event bằng engine shared (`evaluateClockTime`). Gửi lại cùng `eventId` mà vị trí kim khác thì bị từ chối.

## 4. Đánh giá

Mỗi câu là một nhiệm vụ chấm (N = 1–5). ScoreCE theo `ce-score-v3` (02/12/2026): (F + 0,5R₂ + 0,25R₃)/N × 100, đúng từ lần quay thứ 4 không có điểm. Không có H vì không có gợi ý.

## 5. Migration

`apps/api/prisma/migrations/20261201000200_clock_time`: thêm `GameType.CLOCK_TIME` và `InteractionEventType.SET_CLOCK`. Lệnh chạy: `pnpm --filter api prisma:migrate:deploy`. Nội dung trò nằm trong JSON nên đổi schema lần này không cần migration mới.

## 6. Giao diện

1. **Form tạo trò** (`features/game-creation/clock-options.tsx`), khi chọn "Xem giờ":
   - Không có ô mô tả và không chọn độ khó.
   - Mỗi câu một ô nhập giờ. Nút **+ Thêm câu** thêm ô, tối đa 5 câu (đến 5 thì nút bị khóa). Nút × xóa câu, luôn còn ít nhất 1 câu.
   - Ô sai định dạng hoặc trùng giờ thì báo lỗi dưới ô và không cho tạo.
   - Sau khi chơi thử, giáo viên chọn độ khó ở "Chọn độ khó phù hợp với bé". Khi lưu, Chỉ số 49 được chọn sẵn và khóa.
2. **Renderer:**
   - Câu hiện tại = `currentClockQuestion(content, state)`. Hiện "Câu i/N".
   - Hai kim kéo được bằng chuột và cảm ứng, có nút xoay từng nấc, hỗ trợ bàn phím.
   - Mở câu thì đặt kim theo `question.start`.
   - Nút xác nhận gửi `SET_CLOCK`; kết quả lấy từ engine.
   - Đọc lời từng câu qua `onDisplayedQuestion`.
3. **Demo:** `demoContents.CLOCK_TIME` (`features/game-runtime/demo-content.ts`): 3:00 và 9:30.
