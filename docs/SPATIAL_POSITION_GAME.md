# SPATIAL_POSITION — giao diện snap zones (CS 47)

## Phạm vi hiện tại

Nhánh `feat/spatial-position-game`, triển khai theo yêu cầu chỉ làm frontend. Chưa có `SPATIAL_POSITION` trong GameContent canonical, engine shared, generation hoặc Prisma. Chưa đăng ký GameType giả vào registry và chưa gửi event/API mới.

Xem thử tại `/admin/game-preview/spatial-position`, hoặc nút trên `/admin/game-preview`. Trang dùng quyền `READ_GAME_ASSETS` và các API đọc GameAsset hiện có. Giáo viên hiện không có quyền đọc kho học liệu thô; không mở thêm quyền này để nối tạm. Bản thử không lưu kho, không tạo PlaySession và không chấm ScoreCE.

Mỗi phiên là một câu hỏi, tối đa 5 câu hỏi trong một phiên bản. Form có nút thêm/xóa phiên, chọn con vật, chọn quan hệ và câu prompt mẫu theo dữ liệu đã chọn, ví dụ: “Hãy dùng học liệu Con sư tử, sắp xếp vị trí của nó ở phía trước vật chuẩn.” Prompt hiện là gợi ý hiển thị, chưa gửi LLM hoặc generation. Giáo viên chọn một độ khó chung cho phiên bản sau khi tạo và chơi thử; chưa thêm thao tác lưu khi backend chưa hỗ trợ.

## Hình học và thao tác

`game-runtime/model/spatial-zones.ts` định nghĩa 7 vùng TOP, BOTTOM, LEFT, RIGHT, FRONT, BEHIND, INSIDE. Mỗi vùng có bounding region, anchor nhận thả, render position, scale và layer. Tọa độ chuẩn hóa 0–1, đổi từ pointer theo `getBoundingClientRect()` hiện tại. Bố cục giữ tỉ lệ 4:3; không lưu pixel.

- Vùng nhận thả độc lập với đáp án. Hover màu tím trung tính; không đánh dấu vùng đúng.
- Ngoài vùng: giữ vị trí trước; sai vùng vẫn được đặt.
- Kéo chỉ cập nhật trạng thái UI. Nút Hoàn thành gọi callback với đúng zoneId đã chọn. Chưa có logic đánh giá trong callback bản thử.
- Pointer capture, cancel/lost capture, reset, chạm vùng và bàn phím được hỗ trợ. Không có hint.
- Đổi câu hỏi remount scene bằng key; render lại cùng câu không mất vị trí. URL học liệu được resolver hiện có làm mới và thử lại khi lỗi.

TOP đặt chân trên nắp hộp đóng. BOTTOM là phía dưới trong bố cục màn hình, không mô phỏng con vật chui dưới đáy hộp. FRONT dùng lớp con vật phía trước hộp. LEFT/RIGHT luôn theo hướng nhìn trẻ.

BEHIND dùng một ảnh con vật ở layer 1, hộp ở layer 2; anchor nâng đầu con vật khỏi mép nắp, che thân. Tay nắm kéo trong suốt ở layer cao hơn giúp kéo lại được khi thân bị che; chỉ có một ảnh con vật.

INSIDE dùng hộp mở: ảnh hộp đầy đủ làm nền, con vật ở giữa, rồi vẽ lại riêng thành trước/nắp trước bằng SVG clipPath lấy từ metadata. Không tạo ảnh ghép mới. Polygon và ảnh dùng cùng hệ tọa độ ảnh gốc; viewBox dùng visualBounds, giữ tỉ lệ ảnh. Thiếu polygon hoặc bounds thì khóa vùng INSIDE và báo thiếu thông tin, không hiển thị sai.

## Metadata hai hộp

Đã cập nhật đúng hai học liệu hiện có trong DB dev theo quyền người dùng cho phép, giữ nguyên objectType và metadata cũ:

- `OPEN_CARDBOARD_BOX`: `boxState: OPEN`, `spatialRole: REFERENCE_BOX`, `visualBounds`, `spatialFrontPolygon`.
- `CLOSE_CARDBOARD_BOX`: `boxState: CLOSED`, `spatialRole: REFERENCE_BOX`, `visualBounds`.

Trạng thái hộp được đọc từ metadata thực, không suy ra từ tên/objectType. ID và URL không hardcode trong mã frontend. Dữ liệu con vật lọc ACTIVE, `category: ANIMAL`, `variant: NORMAL`; không dùng ảnh bóng thay con vật.

Bản sao metadata trước khi sửa: `tmp/spatial-position/box-metadata-before.csv`. Ảnh gốc và hình kiểm tra lưu trong `tmp/spatial-position/`, không commit. Không chạy migration/seed/reset. Metadata dev không tự có trên máy khác; cần bổ sung qua công cụ quản lý học liệu hiện có.

Đã đối chiếu trực quan với ảnh sư tử thật trong kho. Các dáng động vật có khoảng trắng, chiều cao hoặc vị trí đầu khác biệt cần kiểm tra thêm; backend nên trả visualBounds và có thể cần anchor riêng theo học liệu. Không khẳng định mọi động vật đã được kiểm tra trực quan.

## Phần cần Claude/backend bổ sung

1. Contract shared chính thức cho nội dung 1–5 câu hỏi: học liệu con vật, hộp chuẩn, quan hệ trong 7 giá trị, instruction từng câu. Tái sử dụng contract khi có; kiểu props hiện tại chỉ là presentation/form state.
2. Action/event xác nhận mang zoneId (hoặc ánh xạ targetId thống nhất); server phát lại để tính result/attemptIndex, chống event trùng và giả kết quả. Drag không thành event. Không có REQUEST_HINT cho trò này.
3. Generation từ cấu hình/prompt giáo viên, endpoint lấy học liệu dành cho quyền GENERATE_GAME_CONTENT, phân biệt hộp bằng metadata. INSIDE dùng hộp mở; các quan hệ còn lại ưu tiên hộp đóng.
4. GameType, InteractionEventType, Activity catalog CS 47, migration và tính SessionPerformance theo câu hỏi; giữ công thức ScoreCE.
5. Nối form vào luồng tạo → preview → chọn độ khó → lưu → giao → trẻ chơi. Dùng cơ chế voice và batch events hiện có khi nối GameContent chính thức; bản thử chỉ đọc instruction bằng SpeechSynthesis, không ghi kết quả.
6. Chốt nhóm tuổi: system.md 6.1.2 yêu cầu bản thân ở 3–4, người khác ở 4–5, vật chuẩn ở 5–6. Trò hộp hiện là bản thử cho vật chuẩn, chưa đủ căn cứ nhận đáp ứng hai nhóm nhỏ.

## Kiểm chứng

- Test mới `apps/web/tests/spatial-position.test.mjs`: hình học 360/768/1280, thả ngoài vùng, đổi vùng sai, metadata hộp, lựa chọn con vật, render câu hỏi và giới hạn 5 phiên.
- VERIFIED/RUN: `pnpm --filter web test:spatial-position`: 5/5 pass. Suite đã được nối vào `pnpm --filter web test`.
- VERIFIED/RUN: toàn bộ các suite web hiện có pass; web typecheck pass; lint 0 lỗi, còn cảnh báo `ARCTIC_HOLDS` có sẵn.
- VERIFIED/RUN: Chromium chạy fixture với component thật và ảnh thật: 7 vùng, chuột, cảm ứng, thả ngoài vùng, touch cancel, reset, submit và giữ trạng thái khi render lại. Đã xem ảnh desktop và mobile 360px cho vùng sau/trong; ảnh TOP/FRONT/BEHIND/INSIDE nằm trong tmp. Đây là kiểm tra component, chưa phải luồng đăng nhập → tạo/lưu/giao/chấm end-to-end.
- VERIFIED/RUN: production build Next.js (webpack) pass trong bản sao tạm, có route `/admin/game-preview/spatial-position`. Không ghi đè `.next` của dev server. Build còn cảnh báo `metadataBase` của dự án.
