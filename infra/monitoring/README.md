# Giám sát LumiKids trên một máy Linux

[Tra cứu công cụ và tài khoản](../../docs/CONG_CU_LUMIKIDS.md) · [Tổng quan LumiKids](../../Readme.md)

Bật sau khi [stack ứng dụng](../stack/README.md) đã chạy. Cần Docker Compose, OpenSSL, Bash, Python 3, curl. Tại thư mục gốc chạy

```bash
cd infra/monitoring
./init.sh
docker compose up -d
./check.sh
```

Mở [Grafana](http://127.0.0.1:13001/d/lumikids), đăng nhập bằng `admin` và mật khẩu ban đầu ở `GRAFANA_PASSWORD` trong `infra/monitoring/.env`. Chỉ xem file trên máy của bạn. Đổi mật khẩu sau lần đăng nhập đầu tiên. Grafana lưu thay đổi trong volume, sửa biến môi trường không đặt lại mật khẩu. Script init giữ nguyên file đã tồn tại.

[Prometheus](http://127.0.0.1:19090/alerts) hiển thị quy tắc và trạng thái chờ. [Alertmanager](http://127.0.0.1:19093) hiển thị cảnh báo đang hoạt động. Hai giao diện này không yêu cầu đăng nhập, chỉ sử dụng trên máy tin cậy. Không mở cổng ra Internet.

[Workflow của PR #56](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50476960962) đã kiểm tra dashboard, quy tắc, webhook loopback và luồng log với dữ liệu giả. Khi triển khai VPS, cần xác nhận riêng kênh nhận thật và đo uptime từ bên ngoài.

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

Prometheus và Grafana mỗi dịch vụ tối đa 256 MiB. Node Exporter, Blackbox Exporter và Alertmanager mỗi dịch vụ tối đa 64 MiB. Loki có giới hạn 256 MiB, Vector 96 MiB. Tổng giới hạn của 7 container là 1.056 MiB, chưa tính tiến trình đọc log trên host. Prometheus giữ tối đa 15 ngày hoặc khoảng 512 MB block dữ liệu. Cần dự trù thêm đĩa cho WAL, dữ liệu đang ghi, Grafana và log. Kiểm tra thực tế bằng `docker compose stats --no-stream`. Khi thiếu RAM có thể chạy `docker compose stop grafana` để giữ các phép đo và cảnh báo.

## Log tập trung trong Grafana

Mở bảng **Nhật ký HTTP và cảnh báo ứng dụng** cuối dashboard hoặc chọn Explore → LumiKids Logs. Nếu đang nâng cấp từ bản chỉ có Prometheus, chạy `docker compose up -d` rồi `docker compose restart grafana` để nạp nguồn dữ liệu mới. Loki chỉ có trên mạng Docker của bộ giám sát. Vector nhận UDP tại 127.0.0.1:1514.

| Nguồn | Trường tập trung | Truy vấn LogQL |
|---|---|---|
| Nginx HTTPS trên host | Dịch vụ, mã HTTP, thời gian xử lý tính bằng giây | `{job="lumikids",source="nginx",service="api"} \| json \| status >= 500` |
| Container | Dịch vụ và mức warn, error, fatal | `{job="lumikids",source="container"} \| json \| level="error"` |

Từ thư mục infra/monitoring, chạy `python3 -B forward.py lumikids-stack` để đọc dòng mới trên máy local. Nhấn Ctrl+C để dừng. Script cần quyền đọc Docker của người vận hành, không mount socket vào Vector. Script theo dõi đúng một container đang chạy cho mỗi dịch vụ của dự án. Mỗi lần kết nối, nó chỉ đọc dòng mới và nhận diện từ khóa ERROR, WARN, WARNING, FATAL viết hoa. Log khác định dạng có thể bị bỏ sót. Khi cần chi tiết, xem log gốc tại máy chủ theo thời điểm và dịch vụ. Không đưa log gốc vào tài liệu công khai.

Trên VPS, dùng [mẫu Nginx](../deploy/nginx.conf.template) trong cùng bản triển khai. Bật Vector trước khi reload Nginx. Mẫu chỉ chuyển thời gian và trạng thái theo nhóm tuyến, bỏ qua đường dẫn, query, IP, header và body. Cấu hình này thay access log thông thường của hai host HTTPS. Kiểm tra riêng quyền truy cập và lưu giữ error log gốc.

Để đọc cảnh báo container liên tục trên VPS Linux, kiểm tra `User=lumikids` trong [unit systemd](lumikids-logs.service) và thay bằng tài khoản triển khai đang có quyền chạy Docker. Kiểm tra lại đường dẫn làm việc. Sau đó từ infra/monitoring chạy

```bash
sudo install -m 0644 lumikids-logs.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now lumikids-logs.service
sudo systemctl status lumikids-logs.service
```

Unit giới hạn 192 MiB cho trình đọc và các tiến trình Docker CLI. Dừng bằng `sudo systemctl disable --now lumikids-logs.service`. Loki đặt retention 72 giờ, cần theo dõi dung lượng volume vì không có hạn mức đĩa cứng. UDP có thể mất bản tin khi quá tải, lúc cập nhật hoặc khi bộ giám sát dừng. Dữ liệu này chỉ dùng để quan sát vận hành.

Chạy `python3 -B test-logs.py` trên local hoặc CI để tạo sự kiện giả từ Nginx, bộ lọc và container tạm, sau đó kiểm tra lại Loki. Các sự kiện giả xuất hiện trong dashboard cho tới khi hết hạn. Không chạy bài thử này trên production.

## VPS và thông báo

**Trạng thái ngày 21/12/2026.** Trên VPS, Prometheus, Alertmanager, Grafana, Node Exporter, Blackbox Exporter, Vector và Loki đang chạy. Dịch vụ thu log và các timer giám sát ứng dụng, cập nhật số liệu Telegram đang hoạt động. [Nhật ký triển khai](../../docs/CI_CD_DEPLOYMENT.md) ghi nhận phạm vi đã kiểm chứng.

Bot Telegram chỉ đọc bản tổng hợp số liệu. Alertmanager gửi trực tiếp tới tài khoản riêng đã ghép. Các thành phần Telegram và autoheal được cài riêng trên máy, chưa nằm trong PR #62. Không ghi đè `alerts/alertmanager.yml` bằng cấu hình mặc định của repo trên máy đang chạy. Không đưa token hoặc ID người nhận vào Git. Kiểm tra riêng thông báo sự cố và phục hồi trên thiết bị nhận.

Trên VPS có thể xem trạng thái mà không xuất bí mật.

```bash
systemctl --user is-active lumikids-logs.service lumikids-autoheal.timer lumikids-telegram.timer
curl -fsS http://127.0.0.1:19093/-/ready
docker ps --filter name=lumikids-monitoring --format '{{.Names}} {{.Status}}'
```

### Cài mới và kết nối từ laptop

Chép thư mục bằng Git cùng hạ tầng. Chạy `./init.sh` trên VPS rồi đặt `APP_NETWORK=lumikids-prod_default` trong file .env của monitoring trước khi bật. Kiểm tra tên mạng qua `docker network ls`. Chuyển tiếp cổng từ máy cá nhân bằng SSH nếu các cổng này còn trống

```bash
ssh -N -p 26266 -L 13001:127.0.0.1:13001 -L 19090:127.0.0.1:19090 -L 19093:127.0.0.1:19093 user@host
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

## Cài lại Telegram và tự phục hồi

Chạy trong `/opt/lumikids/infra/monitoring` bằng tài khoản triển khai có UID 1000. Kiểm tra trước bằng `python3 -B -m unittest test-telegram test-autoheal`. Cấu hình bot cần hai tệp chỉ chủ sở hữu đọc được trong `~/.config/lumikids/` gồm `telegram.token` và `telegram.owner` chứa ID số của chủ bot đã xác minh trong chat riêng. Không đưa tệp sinh ra trên VPS vào Git.

- Sau khi Alertmanager chạy với cấu hình mặc định, dùng `bash enable-telegram.sh` để kiểm tra cấu hình, chuyển thông báo sang chat riêng và bật menu chỉ đọc. Nếu tạo lại volume Alertmanager cần nạp lại token. Menu không nhận lệnh shell.
- Kiểm tra quyền xem bổ sung bằng `./telegram-access status`. Dùng `add` hoặc `remove` thay cho `status` để cấp hoặc thu hồi quyền của một người xem. Người nhận cảnh báo vẫn là chủ bot.
- Cài hai tệp `lumikids-autoheal.{service,timer}` vào `~/.config/systemd/user/`, chạy `systemctl --user daemon-reload` rồi `systemctl --user enable --now lumikids-autoheal.timer`. Kiểm tra bằng `systemctl --user list-timers`. Chỉ Web, API và AI được xét khởi động lại sau ba lần liên tiếp báo unhealthy, cách nhau tối thiểu 55 giây. Giới hạn hai lần mỗi giờ cho mỗi dịch vụ, cách nhau ít nhất 15 phút. Không tự khởi động lại PostgreSQL hoặc MinIO.
