# Kiểm tra màn hình chơi của trẻ

Ngày 27/12/2026, kiểm tra bản local so với 1e6740e.

## Phạm vi

Dùng Chromium mô phỏng cảm ứng, CSS bản build và GameRuntime ở chế độ PLAY mở rộng, luyện tập v2. Dữ liệu gồm 110 phiên bản kho chung thuộc 11 loại trò chơi. Kích thước vùng hiển thị tính theo pixel CSS gồm 320×568, 390×844, 568×320, 667×375, 844×390, 820×1180, 1024×768 và 1366×768.

| Kiểm tra ở đầu lượt | Trước | Sau |
|---|---:|---:|
| Khung có ít nhất một nút hoặc thanh trượt vượt màn hình | 155/880 | 0/880 |
| Phân loại | 38/96 | 0/96 |
| Quy luật | 26/80 | 0/80 |
| Hình khối | 24/96 | 0/96 |
| So sánh và thêm bớt | 21/80 | 0/80 |
| Ghép bóng và nối màu | 18/96 | 0/96 |
| Trình tự thời gian | 10/80 | 0/80 |
| Vị trí không gian | 10/80 | 0/80 |
| Đồng hồ | 8/64 | 0/64 |

Đếm, gộp tách và đo lường giữ nguyên 0 lượt vượt khung. Dùng getBoundingClientRect với sai số 1 px và elementFromPoint tại tâm. Khi hai kim trùng nhau, 16 khung có tâm hộp bao kim phút nằm trên kim giờ. Kiểm tra thêm hai đầu kim trong cả 64 khung đồng hồ và bốn nút xoay trên 8 mẫu. Ở 33 khung đo lường, hình nút cộng nhỏ hơn 44 px. CSS mở rộng vùng chạm và vẫn có nút lấy khối riêng.

Ở cửa sổ nhỏ hơn 320 px cạnh ngắn hoặc 568 px cạnh dài, kiểm tra thông báo, bảng bị khóa và khả năng tiếp tục sau khi đổi kích thước. Chạy `pnpm test:journey --built --grep FAMILY-04` sau khi chuẩn bị bản build journey. Thử thu nhỏ khi đã trả lời đúng câu đầu và kiểm tra chỉ lưu một kết quả sau ba câu.

Đây là kiểm tra giao diện đầu lượt. Cần thử thêm trên Safari, thiết bị thật và quan sát trẻ sử dụng với sự đồng ý của người giám hộ.

## Hướng dẫn tiếng Việt

Nút loa đọc lại yêu cầu hiện tại. Nút nốt nhạc điều khiển nhạc nền. Ứng dụng ưu tiên bản đọc MP3 tiếng Việt khớp nguyên câu. Khi chưa có bản đọc, tệp lỗi hoặc sau 5 giây vẫn chưa phát được, ứng dụng thử giọng tiếng Việt của trình duyệt. Khi đổi câu hoặc tạm nghỉ, ứng dụng hủy lượt phát đang chờ. Câu mới chưa có bản đọc và máy không có giọng Việt sẽ dùng chữ. Các câu đồng hồ, vị trí và nhật ký có thêm hỗ trợ trực quan. Việc nghe lại không tạo lượt trả lời.

### Tạo giọng trên máy phát triển

Các câu trong kho dùng giọng Mỹ Duyên của [VieNeu-TTS v3 Turbo](https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Turbo) qua ONNX trên CPU. VieNeu-TTS © 2025–2026 Pham Nguyen Ngoc Bao, [Apache 2.0](https://github.com/pnnbao97/VieNeu-TTS). Model chỉ cần trên máy tạo âm thanh. Website phục vụ MP3 tĩnh từ `/audio/vi/`.

Dùng Node 22.23.4, FFmpeg và Python 3.12 trong môi trường ảo riêng. Sau khi build shared, chạy từ `apps/web`. Lần đầu cần mạng để tải model.

```sh
python3 -m pip install vieneu==3.9.2
node --experimental-strip-types scripts/game-voices.mjs --existing
```

Để làm mới danh sách từ kho, thay `--existing` bằng đường dẫn JSONL đã duyệt. Mỗi dòng chứa `content` và `difficulty`. Chỉ dùng nội dung công khai. Không đưa thông tin trẻ hoặc trò chơi riêng vào bản phát hành.

Script bỏ qua tệp đã có trong `public/audio/vi` và cập nhật bảng tra `src/lib/game-voices.ts`. Khi đổi giọng hoặc cấu hình phát âm, đổi phiên bản khóa trong `scripts/render-voices.py` để trình duyệt lấy đúng bản mới. Nghe thử các câu có số đếm và giờ phút trước khi phát hành.
