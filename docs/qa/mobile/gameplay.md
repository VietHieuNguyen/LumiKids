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

Nút loa đọc lại yêu cầu hiện tại. Nút nốt nhạc điều khiển nhạc nền. Ứng dụng ưu tiên bản đọc MP3 tiếng Việt khớp nguyên câu. Khi thiếu tệp hoặc phát lỗi, trình duyệt thử giọng Việt có sẵn trên thiết bị. Câu mới chưa có bản đọc và máy không có giọng Việt sẽ dùng chữ. Các câu đồng hồ, vị trí và nhật ký có thêm hỗ trợ trực quan. Việc nghe lại không tạo lượt trả lời.

Để thêm câu dự phòng, chuẩn bị JSONL chỉ chứa nội dung kho chung đã rà soát, mỗi dòng gồm `content` và `difficulty`. Không đưa thông tin trẻ hoặc bài riêng vào bộ phát hành công khai. Cài FFmpeg và piper-tts 1.9.2 trong môi trường Python 3.12. Tải [giọng VAIS1000](https://huggingface.co/rhasspy/piper-voices/tree/main/vi/vi_VN/vais1000/medium) gồm tệp .onnx và .onnx.json vào cùng thư mục. Bản đọc tổng hợp bằng Piper với hệ số độ dài 1,18. Mô hình sử dụng [VAIS-1000 Vietnamese Speech Synthesis Corpus](https://ieee-dataport.org/documents/vais-1000-vietnamese-speech-synthesis-corpus) theo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Sau khi build shared, chạy từ apps/web.

```sh
node scripts/game-voices.mjs /path/to/public-library.jsonl /path/to/vi_VN-vais1000-medium.onnx
```

Script sinh bảng tra src/lib/game-voices.ts và bổ sung tệp còn thiếu trong public/audio/vi. Có thể thay đúng tệp MP3 bằng bản thu của người thật đã được phép sử dụng. Nghe thử trước khi phát hành. Tệp cũ được giữ lại khi chạy lại script.
