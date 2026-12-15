# Nghiệm thu LumiKids trên dữ liệu mẫu

Bộ chạy độc lập dùng mã nguồn tại commit `68e3f77`. Bản này có giới hạn lượt chơi, lịch sử chỉnh sửa và outbox. Lệnh tạo bản sao trong `tmp/` bằng git archive, biên dịch shared và API, chạy migration rồi tạo dữ liệu trong PostgreSQL 16 tạm trên loopback. Dữ liệu chỉ sống đến khi container dừng. Tài khoản thử nghiệm không được tạo trong database chính.

## Chạy lại

Dùng Linux, Node 22, Docker, Python 3, Git, OpenSSL, thư mục node_modules của monorepo đã cài theo lockfile và Playwright có Chromium. Cần thư mục services/ai/.venv đã cài pytest khi chạy toàn bộ bộ kiểm thử. Các cổng 3414, 4414 và 55349 phải trống. Nếu đã có phiên đang chạy, có thể vào thẳng http://127.0.0.1:3414/login.

```bash
export PLAYWRIGHT_MODULE=/duong-dan-tuyet-doi/toi/node_modules/playwright
# Nếu dùng Chromium khác với trình duyệt Playwright cài, đặt CHROME_BIN tới tệp thực thi.
read -rsp 'Mật khẩu thử nghiệm cho giáo viên và phụ huynh ' UAT_PASSWORD
export UAT_PASSWORD
export UAT_ADMIN_PASSWORD="$(openssl rand -hex 20)"
FULL_TESTS=1 KEEP_RUNNING=1 bash qa/lumikids-review/run.sh
```

Hai tài khoản là `hieunguyen@lumikids.local` (giáo viên) và `viethieu@lumikids.local` (phụ huynh). Quản trị viên dùng `admin@lumikids.local` và biến UAT_ADMIN_PASSWORD. Mã của An là `ANAB-2342`. Không dùng bí mật thật. Mốc năm học 2026–2027 và ngày sinh năm 2021 phục vụ nghiệm thu tháng 12/2026. Khi đổi năm phải cập nhật ngày sinh, năm học và kỳ nhận xét tương ứng.

Thư mục tạo mới được in khi bắt đầu. Mở LumiKids-100.html trong đó để xem các ảnh gốc ngoại tuyến. Thư mục logs có kết quả thao tác theo vai trò. Nếu không cần tiếp tục dùng giao diện sau khi chụp, bỏ KEEP_RUNNING. Ctrl+C dừng phiên do run.sh tạo.

## Phạm vi

- Dữ liệu mẫu gồm hai lớp, sáu trẻ ban đầu, một trẻ được mời vào lớp, nhóm, ba phiên bản Xem giờ, một giáo án, bài cố định và thích ứng, bài gia đình, kỳ hẹn mở, hết hạn, hết lượt và bài không giới hạn.
- Giao diện có các ảnh trạng thái trước và sau thao tác. Một số bước chuẩn bị và chuyển trạng thái chạy qua API. Không coi mỗi ảnh là một test tự động riêng.
- Bài có cả hai điều kiện được mở trong 12 giây. Chỉ gửi yêu cầu sau khi đã hoàn thành và hết hạn. Duyệt thiếu thời gian phải bị từ chối.
- Bản nháp dùng mẫu khi chưa đủ dữ liệu. Không gửi email thật, gọi Gemini thật hay dùng kho tệp bên ngoài. Không có dữ liệu trẻ thật.
- clock.cjs đo kích thước hiển thị riêng và dùng bàn phím để kiểm tra lưu kết quả. Xem logs/clock.log kể cả khi bài đạt 2/2.
