# Thử nghiệm trang chủ và kiểm tra VPS trước Blue-Green

Ngày 21/12/2026, bản đối chiếu `f603c5a`. Chưa bật Green, chưa đổi Nginx hoặc chạy kiểm thử tải trên máy chủ thật.

## Hai cảnh trang chủ

Playwright Chromium chạy WebGL2 bằng ANGLE Vulkan trên NVIDIA RTX 2050, viewport 1366 × 768. Mỗi cảnh dùng một phiên trình duyệt mới. Chặn phản hồi site-settings trong trình duyệt để chọn cảnh, giữ nguyên cấu hình website. Tài nguyên và mã trang lấy từ từng môi trường. Bản sửa chạy Next dev trên máy local.

Sau khi cảnh sẵn sàng, chờ một giây rồi cuộn hai chiều cao màn hình trong 4,5 giây. Trong 5 giây, lấy thời điểm gọi WebGL2 clear, bỏ những lần cách nhau dưới 6 ms để ước lượng nhịp render. Mô phỏng máy chậm bằng cách thêm 85 ms công việc trên luồng chính trước mỗi callback requestAnimationFrame trong trang thử. Đo từ lúc bắt đầu gây chậm tới khi root có data-mode static.

| Môi trường | Cảnh | FPS ước lượng | p95 khoảng khung hình | Chuyển sang ảnh tĩnh |
|---|---|---:|---:|---:|
| Production | Thung lũng | 60 | 17,0 ms | 7,49 s |
| Production | Bắc Cực | 60 | 17,1 ms | 7,30 s |
| Local trước sửa | Thung lũng | 60 | 17,1 ms | 8,82 s |
| Local trước sửa | Bắc Cực | 60 | 17,1 ms | 7,40 s |
| Local sau sửa | Thung lũng | 60 | 17,1 ms | 3,43 s |
| Local sau sửa | Bắc Cực | 60 | 17,1 ms | 3,25 s |

Một lượt mỗi tổ hợp. Số đo phản ánh nhịp gửi lệnh vẽ sau tải trên một laptop. Cần đo riêng điện thoại thật, độ trễ tải lần đầu, mạng chậm và khung hình hiển thị thực tế. Hai cửa sổ đo một giây dưới 20 FPS là quy tắc của nhóm. Thời gian chuyển có thể dài hơn khi luồng chính bị chặn.

Kiểm tra hồi quy bằng `pnpm --filter web test:landing` và `pnpm exec playwright test landing-static`. Chế độ giảm chuyển động phải hiển thị ảnh đúng cảnh và ẩn canvas. Thử mất WebGL khi đang cuộn, kiểm tra có thể bấm thẻ nhân vật và tải lại vẫn dùng ảnh tĩnh trong tab đó.

## Khả năng chạy song song trên VPS

Prometheus trong 18 giờ gần nhất, lấy mẫu mỗi phút. CPU tính theo trung bình 2 phút bằng `100*(1-avg(rate(node_cpu_seconds_total{mode="idle"}[2m])))`. Trung vị 17,5%, p95 30,7%, đỉnh 92,2%. RAM khả dụng thấp nhất khoảng 5,55 GiB theo mẫu 30 giây. Còn 43 GiB ổ đĩa. Bộ đếm oom_kill từ lúc khởi động bằng 0.

Giới hạn Web, API và AI cộng lại là 2.560 MiB mỗi bộ. Nếu Green dùng hết giới hạn trên nền mức RAM khả dụng thấp nhất đã thấy, còn khoảng 3,05 GiB trước khi tính tải phát sinh khác. Đây là ước lượng. CPU từng gần bão hòa, chưa đo hai bộ chạy cùng lúc.

Trước khi chuyển traffic, thử hai bộ trên môi trường cô lập với dữ liệu giả. Kiểm tra migration tương thích ngược, tránh chạy tác vụ nền hai lần và so sánh CPU, RAM, p95, HTTP 5xx khi khởi động, chuyển và quay lại Blue. Chỉ cân nhắc chuyển khi cả hai bộ khỏe, không OOM, không phát sinh 5xx và kiểm tra rollback thành công.
