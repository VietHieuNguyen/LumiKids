# Giám sát LumiKids trên một máy Linux

Bật sau khi [stack ứng dụng](../stack/README.md) đã chạy. Cần Docker Compose, OpenSSL, Bash, Python 3, curl. Tại thư mục gốc chạy

```bash
cd infra/monitoring
./init.sh
docker compose up -d
./check.sh
```

Mở [Grafana](http://127.0.0.1:13001/d/lumikids), đăng nhập bằng `admin` và mật khẩu ban đầu ở `GRAFANA_PASSWORD` trong `infra/monitoring/.env`. Chỉ xem file trên máy của bạn. Đổi mật khẩu sau lần đăng nhập đầu tiên. Grafana lưu thay đổi trong volume, sửa biến môi trường không đặt lại mật khẩu. Script init giữ nguyên file đã tồn tại.

[Prometheus](http://127.0.0.1:19090/alerts) hiển thị quy tắc và trạng thái chờ. [Alertmanager](http://127.0.0.1:19093) hiển thị cảnh báo đang hoạt động. Hai giao diện này không yêu cầu đăng nhập, chỉ sử dụng trên máy tin cậy. Không mở cổng ra Internet.

## Phạm vi đo

| Thành phần | Kiểm tra mỗi 30 giây | Xử lý khi lỗi |
|---|---|---|
| Web | HTTP 200 tại /login | Kiểm tra container web và bản build |
| API | HTTP 200 tại /api/v1/site-settings | Xem log API và kết nối DB |
| AI | HTTP 200 tại /health | Kiểm tra gateway, kiểm thử nhà cung cấp riêng |
| MinIO | HTTP 200 tại /minio/health/ready | Xem dung lượng đĩa và log storage |
| PostgreSQL | Mở được cổng TCP 5432 | Chạy pg_isready, kiểm tra kết nối ứng dụng |
| Node Exporter | CPU, RAM, tải hệ thống từ Linux | Đối chiếu với free và docker stats trên host |

Cảnh báo sau 2 phút khi kiểm tra thất bại, khi Prometheus mất kết nối tới exporter hoặc khi kiểm tra HTTP thành công nhưng liên tục quá 2 giây. Cảnh báo sau 5 phút khi RAM khả dụng dưới 15% hoặc CPU trung bình trượt 5 phút vượt 85%. Biểu đồ phần trăm thành công theo giờ chỉ tính các mẫu đã thu. Mất kết nối exporter có thể tạo khoảng trống. Cần đo HTTPS từ ngoài VPS để phát hiện lỗi DNS, TLS hoặc cả máy ngừng hoạt động. Thời gian probe khác p95 của [kịch bản k6](../../qa/README.md).

Prometheus và Grafana mỗi dịch vụ tối đa 256 MiB. Node Exporter, Blackbox Exporter và Alertmanager mỗi dịch vụ tối đa 64 MiB. Tổng trần RAM là 704 MiB. Prometheus giữ tối đa 15 ngày hoặc khoảng 512 MB block dữ liệu. Cần dự trù thêm đĩa cho WAL, dữ liệu đang ghi, Grafana và log. Kiểm tra thực tế bằng `docker compose stats --no-stream`. Khi thiếu RAM có thể chạy `docker compose stop grafana` để giữ các phép đo và cảnh báo.

## VPS và thông báo

Chép thư mục bằng Git cùng hạ tầng. Chạy `./init.sh` trên VPS rồi đặt `APP_NETWORK=lumikids-prod_default` trong file .env của monitoring trước khi bật. Kiểm tra tên mạng qua `docker network ls`. Chuyển tiếp cổng từ máy cá nhân bằng SSH nếu các cổng này còn trống

```bash
ssh -N -L 13001:127.0.0.1:13001 -L 19090:127.0.0.1:19090 -L 19093:127.0.0.1:19093 user@host
```

Mặc định chỉ xem cảnh báo local. Để gửi thông báo, dùng endpoint HTTPS riêng nhận định dạng Alertmanager. Chạy bằng Bash trong thư mục monitoring sau khi stack giám sát đã chạy. URL được lưu trong volume của Alertmanager, không đưa vào Git.

```bash
read -rsp 'Webhook HTTPS: ' webhook
if [[ "$webhook" == https://* ]]; then
  printf '%s' "$webhook" | docker compose exec -T alertmanager sh -ec 'umask 077; cat > /alertmanager/.webhook'
fi
unset webhook
```

Sau khi lưu thành công, đặt `ALERT_CONFIG=webhook.yml` trong .env của monitoring rồi chạy `docker compose up -d alertmanager` và `./check.sh`. Kiểm tra log gửi và xác nhận bên nhận. Bỏ biến này và tạo lại container Alertmanager để trở về local. Chỉ bên nhận được duyệt mới được nhận thông tin hạ tầng.

## Kiểm thử và dừng

- `./check.sh` kiểm tra cấu hình, năm quy tắc với dữ liệu giả, cú pháp truy vấn dashboard và số liệu thật. Lần đầu có thể chờ khoảng một phút. CI dùng thêm `--fresh` để kiểm tra dashboard và datasource với mật khẩu khởi tạo.
- `python3 test-webhook.py` chạy Alertmanager tạm ở loopback, gửi cảnh báo giả cho máy nhận HTTP tạm. Cần Linux hỗ trợ Docker host networking. Không dùng URL thật.
- Chạy `docker compose down` trong **infra/monitoring** trước khi cần xóa mạng stack ứng dụng. Lệnh giữ các volume. Các lần cập nhật image ứng dụng thông thường không cần dừng giám sát.
