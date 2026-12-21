# Vận hành Blue-Green trên một VPS

Áp dụng cho máy đã cài Compose production, PostgreSQL, MinIO và Nginx TLS. Tài khoản triển khai vẫn là `lumikids`. Dùng cùng project `lumikids-prod` để giữ nguyên network và volume. Chỉ có một bộ nhận traffic sau khi Nginx reload xong.

| Thành phần | Blue | Green |
|---|---|---|
| Web | web, 127.0.0.1:23000 | green-web, 127.0.0.1:23001 |
| API | api, 127.0.0.1:24000 | green-api, 127.0.0.1:24001 |
| AI nội bộ | ai:8000 | green-ai:8000 |
| Dùng chung | PostgreSQL, MinIO, Nginx, monitoring | Cùng hạ tầng |

## Chuyển đổi lần đầu

1. Chờ các lượt CD trước kết thúc, giữ khóa `.release.lock` khi cài. Kiểm tra bản sao mã hóa và SHA trong `.releases` trùng ba image hiện tại. Giữ image migrate của phiên bản này.
2. Cài các script trong deploy, backup và monitoring vào `/opt/lumikids/infra` từ phiên bản đã review. Giữ nguyên file môi trường, dữ liệu, cấu hình Alertmanager riêng và lịch sử phát hành. Không dùng lệnh up toàn project. Trước khi cài router, tạo `/var/lib/lumikids-static` quyền 0755 thuộc lumikids. Từ thư mục deploy, chạy `python3 -B -c 'import slots,os; os.umask(0o022); slots.assets("blue")'`. Xác minh www-data đọc được các tệp.
3. Dùng bản router.py đã kiểm tra, đặt trong thư mục do root kiểm soát. Chạy bằng root `python3 -I /root/lumikids-router.py install` đúng một lần. Script giữ bản cũ tại `/etc/nginx/lumikids/original`, thay hai location trong `/etc/nginx/conf.d/lumikids.conf`, giữ TLS, www và assets. Quyền sudo không mật khẩu chỉ dành cho hai lệnh chuyển slot với đối số cố định. Nginx không include cấu hình do user ứng dụng ghi được.
4. Tạo `.slots-enabled` trong thư mục deploy để chặn đường triển khai cũ nếu mất symlink. Khởi động lại dịch vụ user lumikids-logs. Kiểm tra header Blue, static và quyền sudo trước khi bật CD. CI không chép script, sửa Nginx hay cài quyền root.
5. Chạy lại phép đo ngoài VPS trước và sau cutover. Giữ các file cũ trong thư mục static cho những tab đang mở. Theo dõi dung lượng thư mục này vì script chưa tự xóa tài nguyên cũ.

## Mỗi lần phát hành

CI chạy kiểm thử và đẩy image lên GHCR. Job staging gọi release.sh qua SSH như trước. Giữ nguyên lệnh giới hạn của deploy key. Mặc định, nếu schema hoặc migration giữa hai image khác nhau, script dừng trước khi migrate. Ngoại lệ duy nhất được chuẩn bị cho [bốn migration của PR #74](PR74_RELEASE.md) cần đúng hai bộ file đã diễn tập và cặp SHA được duyệt trên máy chủ.

Script kiểm tra phiên bản đang phục vụ, khởi động riêng ba dịch vụ của bộ còn lại, kiểm tra Docker health và HTTP, giữ static theo đường dẫn và từ chối xung đột nội dung. Nginx kiểm tra cấu hình và reload. Prometheus đổi target, autoheal và backup theo slot đang hoạt động. Hậu kiểm trên máy chủ dùng HTTPS với tên miền thật trỏ về loopback. Trong 10 lượt cách nhau 4 giây nếu ứng dụng hoặc HTTPS lỗi, script quay lại bộ trước. Chỉ sau khi qua hậu kiểm mới ghi lịch sử và dừng bộ cũ. Telegram dùng token và ID chủ bot đã có trên VPS. Thất bại gửi thông báo không được làm gián đoạn traffic.

Kiểm tra từ runner GitHub là bước độc lập sau khi host đã hoàn tất. Sự cố mạng bên ngoài hoặc lỗi sau cửa sổ hậu kiểm không tự kích hoạt rollback. Autoheal chỉ xử lý container unhealthy. Đây vẫn là một VPS duy nhất.

## Kiểm tra và quay lại bản trước

```bash
cd /opt/lumikids/infra/deploy
readlink /etc/nginx/lumikids/active.conf
cat .releases
curl -sSI https://lumikids.cv/ | grep -i x-lumi-slot
docker ps --filter name=lumikids-prod --format '{{.Names}} {{.Status}}'
# Chỉ chạy khi cần khôi phục bản trước
./release.sh rollback
```

Rollback khởi động lại image cũ từ cache, kiểm tra rồi chuyển Nginx. Không hạ schema. Nếu SSH bị ngắt đột ngột, đối chiếu symlink, header, SHA image và .releases trước khi thử lại. Không dọn image của hai phiên bản gần nhất.

Từ máy bên ngoài, chạy `python3 qa/blue-green/observe.py lumikids.cv --seconds 180`. Mỗi dòng ghi UTC, đường dẫn, mã HTTP (0 khi lỗi mạng), slot và thời gian mili giây. Mỗi giây lấy một mẫu cho từng đường dẫn. Các mẫu thành công không loại trừ gián đoạn ngắn hơn khoảng đo.

## Đo chuyển phiên bản thật ngày 21/12/2026

[Run dev 50726845551](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50726845551) gọi script đã cài trên VPS bằng lệnh SSH hiện có. Bản workflow kiểm tra thêm X-Lumi-Slot ở runner sẽ áp dụng khi PR được merge. Lượt cũ 50726584197 bị khóa triển khai chặn tại staging khi chuẩn bị chuyển đổi, chưa thay container.

- Blue `f603c5a` sang Green `9d7a040`. Telegram API trả 200 khi bắt đầu và hoàn tất. Không có migration chờ. Cả ba container Green healthy, Blue dừng sau hậu kiểm. Đã xác minh 126 tệp tĩnh qua HTTPS trên máy chủ và đối chiếu nội dung với cây static. Kiểm tra backup, 5 probe và timer autoheal thành công sau khi chuyển.
- [900 mẫu HTTPS ngoài VPS](../../qa/blue-green/results/2026-12-21-public.txt) trong 300 vòng đầu, 11:27:49–11:32:50 giờ Việt Nam. Mỗi đường dẫn có 150 phản hồi Blue và 150 phản hồi Green. Mẫu Green đầu tiên lúc 11:30:20. Toàn bộ 900 phản hồi HTTP 200, p95 200 ms, tối đa 1.230 ms. Khoảng cách lớn nhất giữa hai phản hồi liên tiếp cùng đường dẫn là 2,10 giây khi làm tròn lên.
- Phép đo không ghi nhận 503 trong cửa sổ trên. Các mẫu không đo lưu lượng toàn hệ thống. Không cố tình gây lỗi production. Đường rollback được kiểm tra bằng unit test giả lập lỗi và diễn tập [trong lab](../../qa/blue-green/README.md).
