# Trò chơi Đo lường — NON_STANDARD_MEASUREMENT (Chỉ số 44)

Đo chiều dài, chiều cao và dung tích bằng đơn vị đo ước lệ (khối vuông, cốc nước). Backend, engine, sinh nội dung, metadata, đánh giá và giao diện đã xong (30/11/2026): renderer `apps/web/src/features/game-runtime/components/measurement-game.tsx` (hình học/tự căn ở `model/measurement-layout.ts`), form chọn màn + học liệu `features/game-creation/measurement-options.tsx`. Chưa kiểm tra bằng mắt trên trình duyệt thật ở 360px/1280px.

## 1. Nội dung trò chơi

Schema: `packages/shared/src/game-content/measurement.schema.ts` (`measurementContentSchema`).

```ts
{
  schemaVersion: 1,
  gameType: "NON_STANDARD_MEASUREMENT",
  instruction: string,             // lời chung
  instructions?: string,
  difficulty: "EASY" | "MEDIUM" | "HARD",
  unitAssetId: uuid,               // khối vuông đo lường
  stages: Stage[1..3],             // thứ tự cố định, không trùng
  completionRule: "ALL_QUESTIONS_COMPLETED",
}
LengthStage   = { id, kind: "HORIZONTAL_LENGTH" | "VERTICAL_HEIGHT", instruction, label?, objectAssetId, units: 1..10, options: [3 số] }
CapacityStage = { id, kind: "CAPACITY", instruction, label?, containerAssetId, cupAssetId, capacityCups: 1..10, options: [3 số] }
```

- Thứ tự màn: `HORIZONTAL_LENGTH` → `VERTICAL_HEIGHT` → `CAPACITY` (`MEASUREMENT_STAGE_KINDS`). Một trò có 1–3 màn, mỗi màn **một câu**, trạng thái độc lập.
- Phạm vi theo độ khó (`MEASUREMENT_RANGE`): EASY 2–4, MEDIUM 5–7, HARD 8–10. `options` gồm đáp án và 2 số gần, tăng dần, trong 1–10.
- Đáp án (`units`, `capacityCups`) thuộc câu hỏi, **không** thuộc ảnh. `measurementAnswer(stage)` trả đáp án.
- Không có gợi ý (`getHintTargets` = []). Nghe lại lời hướng dẫn không ảnh hưởng điểm.
- Lời hướng dẫn từng màn: `currentVoiceInstruction(content, stageId)` (dùng hệ thống voice hiện có). Lời không chứa số đo.

## 2. Tạo trò (giáo viên)

`POST /api/v1/game-generation/generate`:

```json
{ "gameType": "NON_STANDARD_MEASUREMENT", "prompt": "Đo lường",
  "measurement": { "stages": ["HORIZONTAL_LENGTH", "CAPACITY"], "difficulty": "MEDIUM",
                   "stageAssets": { "HORIZONTAL_LENGTH": "<uuid>", "CAPACITY": "<uuid>" } } }
```

- `stageAssets` (tùy chọn): giáo viên chọn **vật cần đo** (ngang/dọc) hoặc **bình** (dung tích) cho từng màn. Chỉ được có khóa của màn nằm trong `stages` (sai → 400). Màn không có khóa → server tự chọn. Cốc và khối vuông luôn do server chọn.
- Id chọn phải nằm trong danh sách dưới đây; nếu ảnh đã tắt, sai vai trò, là bóng (SHADOW) hoặc id lạ → 422 `MEASUREMENT_ASSET_NOT_ALLOWED` (tải lại danh sách rồi chọn lại).

Danh sách học liệu để chọn — `GET /api/v1/game-generation/measurement-assets` (quyền `GENERATE_GAME_CONTENT`, Teacher/Admin; 30 lần/phút):

```ts
{
  HORIZONTAL_LENGTH: Choice[], VERTICAL_HEIGHT: Choice[], CAPACITY: Choice[]   // tối đa 24 mỗi màn
}
Choice = { id: uuid, name: string, objectType: string,
           image: { url, expiresIn, expiresAt, visualBounds } | null }      // null: chưa ký được URL, vẫn hiện tên
```

- Chỉ liệt kê ảnh ACTIVE có `measurementRoles` phù hợp, không có bóng; cùng luật với bộ sinh (`measurementChoices`).
- **Danh sách rỗng = màn đó chưa tạo được** (thiếu vật, hoặc thiếu khối vuông cho mọi màn, thiếu cốc cho dung tích) → UI khóa nút thêm màn đó và báo nhờ quản trị viên bổ sung.
- `image` parse bằng `parseAssetReadUrl` (web) như mọi URL ảnh khác. URL hết hạn sau `expiresIn` giây → gọi lại endpoint để làm mới. Không lưu URL.

- `stages`: 1–3 phần tử, đúng thứ tự, không trùng (`measurementOptionsSchema`, `packages/ai-client`). Nút "+" thêm màn kế tiếp theo thứ tự; không cho thêm khi đủ 3.
- Sinh **xác định, không gọi AI** (`apps/api/src/modules/game-generation/measurement-composition.ts`): dùng vật giáo viên chọn (nếu có) hoặc chọn học liệu có `measurementRoles`, bốc số trong phạm vi độ khó, tạo lựa chọn và lời theo mẫu. Mỗi lần gọi ra trò khác (seed theo requestId). Thiếu học liệu → 422 `MEASUREMENT_ASSETS_INSUFFICIENT`.
- Khi lưu (`POST /game-library`): phải chọn **Chỉ số 44** và `difficulty` của bản lưu phải bằng `content.difficulty` (nếu không → 400). Dùng được cho cả 3 nhóm tuổi.

## 3. Hiển thị (không phụ thuộc ảnh)

- **Hệ tọa độ đơn vị**: 1 = một khối vuông. Đặt `unitPx` = kích thước khối trên màn hình (responsive). Vật được đo vẽ trong khung dài/cao đúng `units × unitPx`.
- Ảnh vật: cắt theo `visualBounds` {left, top, right, bottom} (0..1) để phần hình thật lấp đúng khung, không để khoảng trắng làm lệch phép đo. Không suy đáp án từ kích thước ảnh.
  - Nguồn: mọi API đọc ảnh của trò (chơi thử, kho trò đã lưu, trẻ chơi — đều qua `GameAssetService` → `pictureReadUrl`) trả `{ url, expiresIn, expiresAt, visualBounds }`; `visualBounds` lấy từ `attributes.visualBounds` qua `parseVisualBounds` (shared), `null` nếu chưa có hoặc sai dạng. Chỉ trả đúng trường này, không lộ metadata khác.
  - Web: `AssetReadUrl.visualBounds` (`features/game-assets/types.ts`), đã chuẩn hóa trong `parseAssetReadUrl`. Hiện `PreviewAssetSnapshot`/`ResolvedAssetUrls` mới chỉ chuyển `url` xuống renderer — cần nối thêm `visualBounds`.
  - `null` → vẽ cả ảnh vào khung (`object-fit: contain`), không đoán khung.
- Vật giữ đúng tỉ lệ phần hình thật: chiều được đo = `units × unitPx`, chiều kia theo tỉ lệ (kích thước gốc của ảnh × `visualBounds`, `visibleAspect`). Không vừa khung thì thu nhỏ `unitPx`, không kéo méo ảnh.
- Không bao giờ hiển thị sẵn hàng khối đã xếp thành đáp án.

## 4. Màn đo ngang / dọc

Trạng thái cục bộ (không gửi server) là danh sách khối trẻ đang đặt: `MeasurementBlock[] = { along, across }[]` (đơn vị khối).

- `along`: mép đầu khối tính từ **mép đầu vật** — mép trái (ngang) hoặc mép đáy (dọc). Khối đầu tiên đúng vị trí có `along ≈ 0`, khối kế tiếp `≈ 1`, ...
- `across`: độ lệch tâm khối so với đường đo (vuông góc trục).
- Trẻ tự kéo/đặt/di chuyển/bỏ khối. **Được tự căn** (từ 30/11/2026, theo yêu cầu): khi thả khối gần đường đo, UI đưa `across` về 0 và `along` về số nguyên gần nhất (ô trống gần nhất) — việc này không dùng đáp án nên vẫn được phép. Vẫn **không** tự thêm khối, không tự lấp đủ, không tự dừng ở mép cuối: trẻ quyết định đặt bao nhiêu khối, có thể để hở hoặc thừa.
- Bỏ khối: kéo vào biểu tượng thùng rác (hoặc kéo ra ngoài bảng).
- Phản hồi không lộ đáp án: `inspectBlockMeasurement(blocks)` → `{ status, blockCount, extent }`, `status` ∈
  - `EMPTY` chưa có khối · `OFF_AXIS` khối lệch khỏi đường đo · `NOT_AT_START` khối đầu chưa sát mép đầu · `OVERLAP` khối chồng nhau · `GAP` có khoảng hở · `CONTINUOUS` liền mạch.
- Dung sai chạm (`MEASUREMENT_TOLERANCE`): 0,3 khối theo trục, 0,5 khối lệch ngang.
- Đo đúng (`isBlockMeasurementExact(blocks, units)`) = `CONTINUOUS`, đủ `units` khối, khối cuối khớp mép cuối. **Chỉ dùng phía server/engine**; UI không nên báo "đúng/sai" trước khi trẻ xác nhận.
- Sau khi xếp, trẻ chọn một số trong `options` rồi bấm xác nhận.
- Xác nhận chỉ **qua màn** khi CORRECT: đúng số khối liền mạch từ mép đầu tới mép cuối **và** chọn đúng số. Sai → ở lại màn, giữ nguyên khối để trẻ chỉnh và xác nhận lại. Vì vậy vật phải được vẽ dài/cao đúng `units × unitPx` và gốc đo trùng mép đầu vật; nếu lệch, trẻ xếp "đúng theo mắt" vẫn bị chấm sai.

## 5. Màn dung tích

Reducer thuần (`packages/shared/src/game-runtime/measurement.ts`):

| Hàm | Tác dụng | `lastEvent` |
| --- | --- | --- |
| `createPouringState(capacityCups)` | bình rỗng | `null` |
| `pourCup(s)` | chưa đầy: `pouredCups + 1` | `POURED`, hoặc `FULL` khi vừa đầy |
| `pourCup(s)` khi đã đầy | `pouredCups` giữ nguyên, `overflowCount + 1` | `OVERFLOW` (diễn hoạt nước tràn) |
| `undoPour(s)` | bớt cốc cuối | `UNDONE` |
| `resetPours(s)` | đổ hết, `resetCount + 1` | `RESET` |
| `waterLevel(s)` | `min(pouredCups / capacityCups, 1)` | — |
| `pouringSummary(s)` | payload `pours` khi xác nhận | — |

- Mỗi lần rót = đúng 1 đơn vị. Mực nước không quá 100%. Không tự dừng khi đầy; trẻ vẫn chọn số rồi xác nhận. Cốc thứ 11 với bình 10 cốc chỉ tạo `OVERFLOW`.
- `adjustmentCount` của state tăng sau mỗi thao tác (rót, bớt, đổ hết).

## 6. Xác nhận (event duy nhất gửi server)

`GameAction` cho `applyGameAction` (runtime) và event `CONFIRM_MEASUREMENT` (`confirmMeasurementInteractionSchema`):

```ts
{ actionType: "CONFIRM_MEASUREMENT", sourceId: stage.id, selectedAnswer: 1..10,
  blocks?: MeasurementBlock[≤15],       // màn ngang/dọc (bắt buộc), không kèm pours
  pours?: { pouredCups, overflowCount, resetCount },  // màn dung tích (bắt buộc), không kèm blocks
  adjustmentCount: number }             // số thao tác chỉnh trước khi xác nhận (ghi nhận, không chấm)
```

Chuyển trạng thái (`evaluateMeasurement`, engine dùng chung Web + server):

```
màn hiện tại = màn đầu tiên chưa giải
CONFIRM sai màn / payload sai loại  → bị bỏ qua (không tạo event, không tính lượt)
ngang/dọc: đo đúng && selectedAnswer == units          → CORRECT, sang màn sau
dung tích: pouredCups == capacityCups && chọn đúng      → CORRECT (tràn trước đó chỉ ghi nhận)
ngược lại                                               → INCORRECT, ở lại màn, làm lại được
màn cuối CORRECT                                        → completed (ALL_QUESTIONS_COMPLETED)
```

- Kéo thả, rót, bớt trước khi xác nhận **không** tạo event và không tính sai.
- Server phát lại event bằng cùng engine và từ chối kết quả client tự khai.
- `MeasurementState` = `{ solvedStageIds }` (+ các trường chung). Tiến độ: `getGameProgress` (total = số màn).

## 7. Đánh giá

- Mỗi màn = 1 nhiệm vụ chấm (N = 1–3). ScoreCE theo `ce-score-v3` (02/12/2026): (F + 0,5R₂ + 0,25R₃)/N × 100, đúng từ lần xác nhận thứ 4 không có điểm (không có H vì không có gợi ý).
- Từ 30/11/2026 bỏ điều kiện "≥ 5 nhiệm vụ/phiên" cho mọi trò (`MIN_SCORED_ITEMS = 1`); hồ sơ chỉ số vẫn cần ≥ 3 phiên, ≥ 2 ngày, ≥ 2 bộ nội dung, ≥ 15 nhiệm vụ trong 30 ngày.
- `SessionPerformance` thêm (chỉ cho trò này):
  - `measuredAspects`: `LENGTH` | `HEIGHT` | `CAPACITY` — phần của Chỉ số 44 đã thực sự đánh giá (trò một phần không coi là phủ toàn bộ chỉ số).
  - `measurementStages[]`: `{ stageId, kind, attempts, adjustmentCount, overflowCount, outcome: F | R | UNFINISHED, finalAnswer }`.

## 8. Giao diện (đã làm)

1. Form tạo trò trong `features/game-creation`: chọn màn bằng nút "+" theo thứ tự (tối đa 3, bỏ được màn); mỗi màn chọn vật/bình từ `GET /game-generation/measurement-assets` (ảnh nhỏ + tên, có lựa chọn "Để hệ thống chọn"), gửi trong `measurement.stageAssets`; chọn độ khó; truyền `content.difficulty` làm độ khó mặc định khi lưu và chọn sẵn Chỉ số 44.
2. Renderer thay placeholder: bảng đo ngang (trái → phải), đo dọc (dưới → trên), kéo thả khối có bản chạm thay thế bằng nút, dùng `inspectBlockMeasurement` để gợi ý trung tính, chọn số trong `options`, nút xác nhận gửi `CONFIRM_MEASUREMENT`.
3. Màn dung tích: kéo cốc rót, `waterLevel` cho mực nước, diễn hoạt `OVERFLOW`, nút bớt/đổ hết, chọn số, xác nhận với `pouringSummary`.
4. Chuyển màn, phát lại lời từng màn, màn tổng kết sau màn cuối; cắt ảnh theo `visualBounds`.
5. Kiểm thử ở 360px và 1280px; demo dữ liệu: `demoContents.NON_STANDARD_MEASUREMENT` (`features/game-runtime/demo-content.ts`).
