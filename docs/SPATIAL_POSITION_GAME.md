# Trò chơi Vị trí trong không gian — SPATIAL_POSITION (CS 47)

## Tạo và lưu trong luồng chính

Trang `/admin/games/create` và `/teacher/games/create` có loại **Vị trí trong không gian** trong cùng danh sách các trò khác. Chọn hình cần đặt (con vật, hoa quả hoặc đồ vật, chia nhóm trong ô chọn), vị trí cho từng câu; nút **+ Thêm phiên** thêm câu hỏi, tối đa **5 câu hỏi / phiên bản**. Mỗi câu có một con vật và một yêu cầu. Form hiển thị prompt mẫu theo cấu hình, ví dụ “Hãy dùng học liệu Con sư tử, sắp xếp vị trí của nó ở phía trước vật chuẩn.”

Bấm **Tạo trò chơi vị trí trong không gian** để server dựng nội dung xác định, không gọi Gemini. Nội dung được chơi thử ngay trong màn tạo trò. Giáo viên chọn độ khó sau khi ưng ý với preview, xác nhận duyệt và lưu phiên bản vào Activity **Vị trí trong không gian**, Chỉ số **47**. Độ khó là nhãn chung của ActivityVersion, không thay đổi đáp án hoặc gọi lại generation.

`/admin/game-preview/spatial-position` vẫn là bàn thử giao diện dành cho người có quyền đọc kho ảnh, không phải lối tạo/lưu chính.

## Contract canonical

Nguồn: `packages/shared/src/game-content/spatial-position.schema.ts`.

- `schemaVersion: 1`, `gameType: SPATIAL_POSITION`, `instruction`, `completionRule: ALL_QUESTIONS_COMPLETED`.
- `boxes.OPEN`: `assetId`, `bounds`, `frontPolygon`; `boxes.CLOSED`: `assetId`, `bounds`. Hình học hộp được chụp trong nội dung bất biến của phiên bản.
- `questions[1..5]`: `id`, `animal: { assetId, label }`, `zoneId`, `instruction`. ID câu hỏi duy nhất; nội dung không có difficulty.
- Quan hệ: `TOP`, `BOTTOM`, `LEFT`, `RIGHT`, `FRONT`, `BEHIND`, `INSIDE`.
- Event `CONFIRM_SPATIAL_POSITION`: `sourceId` là ID câu hỏi, `zoneId` là vị trí trẻ chọn, cùng identity/result/attemptIndex theo contract interaction chung.
- Không có hint. Nghe lại hoặc kéo đổi vị trí không tạo event.

Engine shared chỉ chấp nhận xác nhận cho câu hiện tại. Sai thì ở lại câu, đúng thì sang câu tiếp theo; câu cuối đúng thì hoàn thành. Server phát lại event để kiểm tra result và attemptIndex; cùng eventId nhưng zoneId khác bị từ chối. Mỗi câu là một nhiệm vụ chấm. ScoreCE giữ nguyên: `(F + 0,5R + 0,25H) / N × 100`, ở trò này H = 0. CE gắn CS 47; phạm vi hồ sơ và scopeVersion hiện có giữ nguyên.

## API và quyền

- `GET /api/v1/game-generation/spatial-position-assets`: danh sách `{ id, name, category }` các hình đặt được (con vật, hoa quả, đồ vật), dùng quyền GENERATE_GAME_CONTENT. Không cấp READ_GAME_ASSETS cho giáo viên.
- `POST /api/v1/game-generation/generate`: `{ gameType: "SPATIAL_POSITION", prompt: "Vị trí trong không gian", spatialPosition: { questions: [{ animalAssetId, zoneId }] } }`.
- Phản hồi theo generation chung: nội dung, `model: deterministic`, `attempts: 0`, preview proof. Dùng luồng đọc ảnh preview có chữ ký hiện có.
- Nest tìm hộp/con vật qua GameAssetService, kiểm tra ACTIVE, metadata vai trò, ảnh NORMAL; dựng lời đọc theo cấu hình rồi đọc lại học liệu trước khi cấp preview.
- Lưu/giao/chơi dùng API kho, FIXED/ADAPTIVE và gameplay hiện có. Không tạo API scoring riêng, không đổi công thức đánh giá.

## Snap zones và chiều sâu

`game-runtime/model/spatial-zones.ts` giữ bounding region, anchor nhận thả, render position, scale và layer cho từng vùng. Tọa độ chuẩn hóa 0–1 trong scene 4:3; đổi pointer theo kích thước scene thực. Các vùng nhận thả độc lập với đáp án.

- Hover tím trung tính; không đánh dấu đáp án. Thả ngoài vùng giữ vị trí trước. Đặt sai vùng vẫn được giữ lại.
- Pointer capture, cancel/lost capture, touch, chạm vùng, bàn phím và reset được hỗ trợ. Chỉ nút Hoàn thành gửi action.
- TOP đặt chân trên nắp hộp đóng. BOTTOM là phía dưới theo bố cục màn hình, không giả lập con vật chui xuyên đáy hộp. LEFT/RIGHT theo hướng nhìn trẻ.
- FRONT vẽ con vật trước hộp. BEHIND vẽ một ảnh con vật sau hộp, nâng đầu khỏi mép nắp; tay nắm kéo trong suốt ở lớp cao giúp kéo lại khi thân bị che.
- INSIDE dùng hộp mở: ảnh hộp nền → con vật → SVG clipPath vẽ lại riêng thành trước/nắp trước từ chính ảnh hộp. Không có ảnh ghép sẵn. Thiếu polygon/bounds thì không dựng cảnh “trong” sai.
- Câu hỏi yêu cầu INSIDE dùng hộp mở ngay từ đầu. Các câu khác ưu tiên hộp đóng; khi trẻ tự chọn vùng INSIDE vẫn mở hộp để biểu diễn đúng vùng mà trẻ đã đặt.

## Metadata học liệu

Đã bổ sung metadata đúng hai hộp trong DB dev theo quyền người dùng cho phép, giữ nguyên objectType:

- OPEN_CARDBOARD_BOX: `boxState: OPEN`, `spatialRole: REFERENCE_BOX`, `visualBounds`, `spatialFrontPolygon`.
- CLOSE_CARDBOARD_BOX: `boxState: CLOSED`, `spatialRole: REFERENCE_BOX`, `visualBounds`.

Không suy trạng thái hộp từ tên/objectType. Runtime không hardcode ID hoặc URL học liệu. Hình đặt được lọc ACTIVE, `variant: NORMAL`, `category` thuộc `SPATIAL_OBJECT_CATEGORIES` (ANIMAL, FRUIT, OBJECT, SCHOOL_SUPPLY, TOY, HOUSEHOLD, KITCHENWARE; 03/12/2026). Trường nội dung vẫn tên `animal` (schema v1).

Giao diện chơi (03/12/2026): khung nhỏ (tối đa 620px, vừa 58% chiều cao màn hình), nền trong suốt để thấy cảnh nền; không hiện chữ — yêu cầu được đọc (nút loa chung của runtime), chữ chỉ còn cho trình đọc màn hình; nút Làm lại / Xong là icon.

Sao lưu metadata trước sửa: `tmp/spatial-position/box-metadata-before.csv`. Ảnh và screenshot kiểm tra nằm trong tmp, không commit. Metadata dev không tự xuất hiện trên máy khác; cần bổ sung qua công cụ quản lý học liệu hiện có.

Đã kiểm tra trực quan với sư tử trong kho. Dáng con vật có khoảng trắng hoặc đầu/chân khác biệt cần kiểm tra thêm và có thể cần visualBounds/anchor riêng. Không khẳng định mọi con vật đã được kiểm tra trực quan.

## Migration và giới hạn

Migration mới `20261203000200_spatial_position` chỉ thêm hai enum và INSERT Activity UUID `a0000000-0000-4000-8000-00000000000b` gắn CS 47. Không yêu cầu kho trống, không reset dữ liệu. **Chưa chạy migration vì yêu cầu ban đầu cấm chạy khi chưa được phép.** Cần áp dụng trước khi lưu ActivityVersion SPATIAL_POSITION và ghi event gameplay vào DB.

Trò hộp biểu diễn vật chuẩn trên màn hình. Ma trận system.md 6.1.2 yêu cầu bản thân ở 3–4, người khác ở 4–5; không xem trò hộp là bằng chứng đã bao phủ hai yêu cầu đó. Quan sát trẻ tự di chuyển ngoài đời nằm ngoài phạm vi chấm của trò này. Không sửa system.md.

## Kiểm chứng

- Shared: 93 test pass, gồm schema/engine/voice/không hint; TypeScript narrowing pass.
- API: 601 unit test và 90 e2e test pass. Có kiểm tra tạo trò không gọi AI, quyền giáo viên, preview proof, lưu đúng Activity/CS 47, replay chống giả kết quả, round-trip zoneId và ScoreCE 75 cho một câu đúng đầu tiên + một câu sửa đúng.
- Web: toàn bộ suite pass, gồm 7 test spatial. Typecheck pass; lint không lỗi, còn cảnh báo ARCTIC_HOLDS có sẵn. API lint không lỗi, còn cảnh báo có sẵn.
- Chromium trên route `/admin/games/create` với API fixture: thấy thẻ trò, tạo 5 câu, mở preview, chọn độ khó và hiển thị CS 47 ở panel lưu. Không ghi DB trong phép thử này. Component cũng đã được kiểm tra kéo chuột/cảm ứng, thả ngoài vùng, touch cancel, reset và giữ trạng thái ở desktop/mobile.
- API build và production web build pass. Web build chạy trong bản sao tạm để không ghi đè `.next` của dev server. Smoke test chỉ đọc DB dev qua GameAssetRepository/GameAssetService thật tìm được 31 ảnh con vật, tạo hai câu FRONT/INSIDE với hộp thật, không ghi DB hoặc gọi model.
- Chưa kiểm tra lưu/giao/chơi với DB sau migration; không chạy migration/seed/reset hoặc gọi Gemini trong phiên này.
