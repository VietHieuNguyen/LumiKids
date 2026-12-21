# Thực nghiệm LumiKids · TC2.7

Mở [index.html](index.html) trên laptop của người quan sát bằng cách nhấp đúp hoặc chạy `xdg-open qa/uat/index.html` từ thư mục dự án. Dùng bản HTML tải về, không dùng màn hình xem mã GitHub. Sổ chạy offline trên trình duyệt, còn người tham gia thao tác trên [LumiKids](https://lumikids.cv/login) ở thiết bị hoặc cửa sổ khác.

## Chốt trước buổi thử

- Mời tối thiểu 10 người thật thuộc nhóm mục tiêu. Ví dụ 5 giáo viên và 5 phụ huynh. Dùng mã GV01, PH01 theo đúng vai trò. Một người dùng một mã duy nhất suốt hai vòng. Nếu hai người cùng thu thập, chia dải số trước.
- Xác định bản đang chạy qua lịch sử deployment thành công và đối chiếu image trên VPS. Ghi SHA của website, không lấy SHA nhánh đang làm. Giữ cùng phiên bản trong một vòng đo.
- Chuẩn bị tài khoản thử, lớp mẫu, trẻ giả lập, trò chơi đã hoàn thành, kết quả và nhận xét đã công bố. Kiểm tra phụ huynh đã liên kết đúng trẻ. Tách dữ liệu giữa các lượt thử. Không đăng nhập tài khoản quản trị trên máy cho người khác dùng.
- Chốt đáp án đối chiếu từ lớp mẫu, thời gian, số tác vụ và cách tính trước khi đo. Ghi riêng thiết bị, phiên bản trình duyệt, điều kiện mạng và sự cố ảnh hưởng cả buổi. Không trộn phiếu chạy thử của nhóm với phiếu thực.
- Giải thích mục đích, xin đồng ý trước khi bắt đầu. Người tham gia có thể dừng bất kỳ lúc nào. Không lấy tên, ảnh, email, mật khẩu, thông tin thật của trẻ hoặc lời nhận xét nhận diện người tham gia.

## Kịch bản và tiêu chí hoàn thành

| Mã | Yêu cầu | Người quan sát kiểm tra |
|---|---|---|
| GV1 | Tạo trò chơi đếm bằng AI | Lưu được, mở bản xem trước và kiểm tra đáp án |
| GV2 | Giao trò chơi cho lớp mẫu | Xuất hiện trong danh sách đã giao đúng lớp |
| GV3 | Xem kết quả và nhận xét | Chỉ đúng kỹ năng cần hỗ trợ của trẻ mẫu |
| PH1 | Chọn hồ sơ đã liên kết | Xác định đúng lớp |
| PH2 | Xem bài đã hoàn thành | Nêu đúng kết quả mẫu |
| PH3 | Đọc nhận xét năng lực | Xác định đúng một kỹ năng cần hỗ trợ |

Đọc yêu cầu, bấm giờ và quan sát. Dừng khi đạt, khi người dùng dừng hoặc khi hết 5 phút. Đây là ngưỡng nhóm đề xuất cho buổi thử. Đếm một lỗi mỗi lần thao tác sai cần làm lại hoặc hệ thống trả lỗi. Nếu GV1 thất bại, chuyển sang trò chơi dự phòng cùng dạng cho GV2 và ghi chú. Tách biệt kết quả từng tác vụ. Đăng xuất sau mỗi người.

Tỷ lệ thành công bằng số lượt tự hoàn thành đúng trong tối đa 300 giây chia số lượt giao. Các lượt cần chỉ dẫn, quá giờ và thất bại vẫn ở mẫu số. Không loại người gặp lỗi. Công cụ yêu cầu đủ ba tác vụ và 10 câu SUS. Ghi riêng phiếu dở dang nếu người tham gia cho phép, báo số lượng, lý do và ảnh hưởng tới mẫu số. Không tự điền câu trả lời còn thiếu.

## Bảng hỏi và báo cáo

Để người tham gia tự chọn câu trả lời, hoặc đọc nguyên văn và ghi đúng lựa chọn, không gợi ý. Bản tiếng Việt trong sổ là bản diễn đạt cho buổi thử, chưa được chuẩn hóa riêng. Với thang 1–5, câu lẻ lấy điểm trừ 1, câu chẵn lấy 5 trừ điểm. Cộng 10 giá trị rồi nhân 2,5. SUS là điểm trên 100. Xem [cách chấm SUS](https://www.tobaccopreventioncessation.com/SuppFile/157598/7663/9fa833bab7a584ce8143659a74894cdb/#page=3).

1. Bấm **Lưu phiếu** sau mỗi người và kiểm tra mã vừa xuất hiện. Tải **Sao lưu JSON** ngay sau mỗi lượt. Dùng một tab cố định. Dữ liệu trình duyệt không mã hóa và có thể mất nếu đổi đường dẫn, đổi trình duyệt hoặc dùng chế độ riêng tư.
2. Để khôi phục hoặc gộp hai máy, bấm **Nhập JSON**. Trùng mã và vòng nhưng khác nội dung sẽ chặn cả lần nhập. Chỉ nhập bản sao của nhóm. Giữ dữ liệu trong thư mục riêng ngoài repo. Xóa bản sao cũ khi cần thu hồi phiếu.
3. Tải **CSV** để phân tích từng tác vụ, mỗi phiếu có ba dòng. Khi tính SUS chỉ lấy một dòng mỗi mã và vòng. Tải **Báo cáo Markdown** để xem tổng hợp, số lỗi, thời gian, kết quả theo vai trò và theo từng tác vụ.
4. Chọn vướng mắc xảy ra nhiều hoặc chặn hoạt động. Ghi vấn đề, thay đổi, PR và bản triển khai. Thử lại cùng người, mã, tác vụ, quy tắc chấm và điều kiện tương đương ở vòng 2. So sánh các cặp cùng người, nêu rõ người không quay lại và khả năng quen thao tác.
5. Đối chiếu [TC2.7](../../docs/Rubric.md#L183) với biên bản thực tế. Mục tiêu Mức 5 gồm ít nhất 10 người, tỷ lệ hoàn thành ≥90%, SUS ≥80 và ít nhất một vòng cải tiến có đo lại. Không suy ra đạt chỉ từ điểm trung bình.

Kiểm tra công cụ bằng `node qa/uat/check.mjs` với Playwright có Chromium và Firefox. Dữ liệu thử nằm trong phiên trình duyệt tạm riêng.
