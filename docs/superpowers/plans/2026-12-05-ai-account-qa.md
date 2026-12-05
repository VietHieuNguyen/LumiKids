# Kết quả QA: thống kê AI và tài khoản

## Thay đổi đã kiểm chứng

- Trang cá nhân và bảo mật dùng cùng header, container và thanh tab. Cố định gutter scrollbar để trang dài không làm dịch bố cục.
- Quên mật khẩu dùng cùng layout, font và CSS đăng nhập. Ô mã xác nhận dùng `lg-codeInput`, giống ô đăng nhập của trẻ.
- Đã bỏ thông báo nhận mã dài, gạch chân ở các khu vực thay đổi và hướng dẫn mật khẩu thường trực. Hướng dẫn xuất hiện khi vi phạm.
- Gửi lại mã có cooldown 60 giây; đổi email xóa mã/mật khẩu cũ, mở lại ô email và trả focus. Đã sửa việc focus mã bị gọi hai lần.
- Chi phí gồm hai cột USD/VND. Nguồn và thời gian tỷ giá nằm trên một dòng; thông tin chi tiết thu gọn. Chỉ nút đồng bộ gọi nguồn tỷ giá bên ngoài.
- Tổng hợp theo model/ngày dùng toàn bộ dữ liệu trong phạm vi quyền và bộ lọc, độc lập với phân trang lịch sử. Giá và tỷ giá được lưu theo từng lần gọi mới; dữ liệu cũ không bị tự tính lại.

## Rate limit backend

| Luồng | Giới hạn |
| --- | --- |
| Route private thông thường | 120 yêu cầu/phút/tài khoản/route; dùng IP khi chưa có principal |
| Báo cáo AI của tôi / giáo viên | 30 yêu cầu/phút/tài khoản/route |
| Đổi mật khẩu | 5 yêu cầu/15 phút theo tài khoản và IP |
| Đồng bộ tỷ giá | 3 yêu cầu/phút/IP, cần đăng nhập và CSRF header |
| Yêu cầu mã quên mật khẩu | 10 yêu cầu/giờ/IP; tối đa 5 yêu cầu/giờ/email; cooldown phát mã 60 giây trong PostgreSQL |
| Đặt lại mật khẩu | 20 yêu cầu/15 phút/IP; mã hết hạn sau 15 phút và khóa sau 5 lần sai |

Storage của Nest throttler hiện nằm trong một API process. Cần storage chia sẻ nếu chạy nhiều instance. Khôi phục mật khẩu vẫn cần SMTP đã cấu hình; không gửi email thật trong các bài kiểm thử này.

## Bằng chứng kiểm thử

| Kiểm tra | Kết quả |
| --- | --- |
| Build production mới, bỏ cache (`pnpm build --force`) | 4/4 tác vụ đạt |
| API unit suite | 85 tệp, 667 kiểm thử đạt |
| HTTP xác thực offline | 21/21 đạt, gồm thu hồi access/refresh sau kết thúc phiên |
| PostgreSQL riêng biệt, tạo và xóa DB test tạm | 6/6 đạt: phát mã đồng thời, dùng mã một lần, thu hồi phiên, ngăn đăng nhập bằng hash cũ, ngày Việt Nam |
| TypeScript API và web | Đạt |
| ESLint phần giao diện sửa | Đạt |
| Oxlint phần backend sửa | Không có lỗi; còn 3 cảnh báo unbound-method trong fixture kiểm thử |
| SSR biểu đồ và số tiền | 2/2 đạt; React không báo lỗi semantic title |
| Chromium | Đối chiếu border, bo góc, padding, font và panel đăng nhập/quên mật khẩu ở 390/768/1024/1440px |
| Chromium: tab tài khoản | Tọa độ x/y/width/height khớp giữa hai trang ở cả 4 kích thước, cho admin và phụ huynh |
| Chromium: tương tác | Validation email trống, OTP giống đăng nhập trẻ, Tab/focus, hướng dẫn chỉ khi sai, đổi email, chờ đủ 60 giây và gửi lại mã, đặt lại thành công |
| Chromium: thống kê | Mở trang không sync FX; nút sync tạo đúng 1 request; mở bảng số liệu; lọc model; trạng thái rỗng/lỗi; mobile không tràn ngang; không có exception chưa xử lý |
| Graphify | Đã chạy `graphify update .` sau các thay đổi |

### Lỗi có sẵn trong bộ test chung

`pnpm test` vẫn dừng ở bài kiểm thử `creator renders eleven choices, prompt limit, samples, disabled empty submission and draft notice` trong `apps/web/tests/game-creation.test.mjs`. Test yêu cầu copy `Tạo trò chơi từ mô tả` và thông báo bản nháp đã không còn trên giao diện tạo trò chơi hiện tại. Không thay đổi giao diện tạo trò chơi hoặc sửa assertion để che lỗi này. Các tệp web khác đã được chạy riêng, loại trừ đúng bài test trên; 26 tệp kết thúc thành công.

Đã sửa hai fixture kiểm thử không ổn định được phát hiện khi chạy suite: test mã hóa thay đổi trực tiếp một byte thay vì sửa padding base64; URL ảnh trong fixture tham khảo dùng hạn tương đối thay vì ngày cố định đã qua.

## Gate UI / Antislop

- R-03 PASS: 4 breakpoint, không tràn ngang; tab ổn định giữa hai route.
- R-25 PASS: ink/paper 12,62:1 và ink-soft/paper 6,05:1; giữ hệ màu đăng nhập hiện có.
- R-26/R-27 PASS: form, nút gửi lại/đổi email/sync, lọc model, bảng mở rộng và trạng thái lỗi/rỗng đã chạy trên trình duyệt.
- R-32/R-39 PASS: nhãn hiển thị, điều hướng native, focus OTP, thứ tự Tab và lỗi bằng chữ.
- R-35 PASS: build thật, kiểm thử thao tác và ảnh chụp đã xem trực tiếp.
- R-17/R-36/R-38 PASS: không thêm số liệu thật giả định; ảnh kiểm thử dùng API giả lập và tài khoản `example.test`; chi phí không đủ dữ liệu vẫn hiển thị chưa có giá.
- R-37 PASS: dùng nhận diện LumiKids hiện có; ENERGY 1 / RHYTHM 2 / MOTION 1. Không tạo ảnh hay logo mới.

Ảnh và log: [thư mục kiểm chứng](../../../.audit/ai-account-2026-12-05/). Hướng dẫn vận hành và các quyết định dữ liệu: [operations](2026-12-05-ai-usage-operations.md), [ledger](2026-12-05-ai-usage-account-ux.md).
