# Diễn tập Blue-Green trên máy phát triển

Thử chuyển phiên bản bằng Nginx và quay lại Blue khi k6 vẫn gửi yêu cầu. Không chạy script trên VPS. Script chỉ dùng Podman local, mạng nội bộ riêng không công bố cổng, PostgreSQL và MinIO dùng một lần, khóa ngẫu nhiên và dữ liệu giả. Các container mang nhãn ngẫu nhiên theo lượt chạy. Khi kết thúc, script dọn container, volume ẩn danh, network, thư mục tạm và slice vừa tạo. Các image còn trong cache.

## Chuẩn bị

Dùng Linux với Podman rootless, systemd user, cgroup v2 có CPU và memory controller, Bash, Python 3, busctl, OpenSSL và Git. Chạy từ thư mục gốc repo. Cần mạng cho bước tải và build image. Bài thử khóa phiên bản Blue tại dev ngày 21/12/2026 và Green tại PR #66. Cả hai dùng cùng API, AI và schema. Khi thay phiên bản cần đối chiếu lại các image, migration và đường dẫn static.

```bash
set -eo pipefail
release=f603c5ad959a91f396aecbb4fcc955813e0b5e1f
for service in api ai migrate web; do
  podman pull "ghcr.io/viethieunguyen/lumikids-$service:$release"
done
for image in docker.io/library/postgres:16 cgr.dev/chainguard/minio:latest docker.io/library/nginx:alpine docker.io/grafana/k6:1.4.2; do
  podman pull "$image"
done
git fetch origin refs/pull/66/head
candidate=b22c52560d05eda08ea6da27abd437843ff18f3b
(
  work=$(mktemp -d)
  trap 'rm -rf "$work"' EXIT
  git archive "$candidate" apps/web packages apps/api/package.json pnpm-lock.yaml pnpm-workspace.yaml package.json infra/stack/node.Dockerfile .dockerignore | tar xf - -C "$work"
  podman build --layers --target web --build-arg NEXT_PUBLIC_API_URL=https://lumikids.cv \
    --build-arg NEXT_PUBLIC_SITE_URL=https://lumikids.cv -t localhost/lk-lab-web:b22c525 \
    -f "$work/infra/stack/node.Dockerfile" "$work"
)
bash qa/blue-green/rehearse.sh
```

Hai URL công khai là tham số biên dịch của Next.js. k6 chỉ gọi `https://edge` trong mạng cô lập và bỏ qua xác minh chứng chỉ tự ký của lab. Không dùng cấu hình này làm virtual host thật. Endpoint kiểm tra AI chỉ có ở lab.

## Điều kiện kiểm thử

- Dựng schema ngay trước `20261214000000_replay_per_game`. Chèn yêu cầu gia hạn cũ, chạy migration mới, kiểm tra kết quả và chạy lại để xác nhận không có migration chờ. Ghi theo danh sách cột cũ, kiểm tra hai yêu cầu khác trò được phép, yêu cầu trùng bị từ chối. Thử tạo lại unique index cũ trên dữ liệu mới để xác định rủi ro hạ schema.
- Cụm Blue và Green đều có Web, API và AI riêng. API dùng role ứng dụng. Kiểm tra API kết nối AI và ghi, đọc, xóa tệp thử trên MinIO. Từ chối đổi sang Green chưa sẵn sàng.
- Ghép cây `/_next/static/` của hai bản trong thư mục chỉ đọc cho Nginx. Dừng nếu trùng đường dẫn nhưng khác nội dung. Khi chuyển xong, đối chiếu SHA-256 của mọi tệp bản trước qua HTTPS. Ở production cần giữ tệp cũ đủ lâu cho các tab đang mở.
- Hai lượt k6, mỗi lượt 45 giây tại 16 và 48 yêu cầu/giây, chia đều cho trang chủ, đăng nhập, site-settings và AI health. Lượt 48 chạy lại migrator và khởi động lại Green trong khi Blue phục vụ. Chỉ chuyển sau khi kiểm tra sẵn sàng. Nginx kiểm tra cấu hình trước khi reload. Đọc header X-Slot để xác nhận Green rồi Blue sau rollback.
- Ngưỡng của bài thử gồm p95 dưới 500 ms, không bỏ lượt, không lỗi HTTP, không sai nội dung, không 5xx hoặc 503, hai bộ đều nhận yêu cầu và không có OOM kill. Xem bản ghi JSON và mã thoát của script. Số yêu cầu của k6 không bao gồm các phép kiểm tra độc lập bằng curl.

## Quyết định rollback

Bản `f603c5a` và `b22c525` có cùng migration, API và AI. Rollback của cặp này chỉ đổi upstream về Blue, giữ nguyên PostgreSQL và MinIO. Không áp dụng lại schema cũ hoặc phục hồi bản sao khi chỉ đổi phiên bản Web.

Bài thử riêng với `20261214000000_replay_per_game` chứng minh có thể ghi theo danh sách cột cũ vì `requestKey` cho phép null. Một yêu cầu gia hạn đang chờ của bài đã mở lại chuyển thành APPROVED theo COMMON_DEADLINE. Hai yêu cầu PENDING khác trò của cùng người nhận cùng tồn tại. Vì thế PostgreSQL từ chối tạo lại unique index cũ trên recipientId. Không thể coi việc hạ schema là an toàn. Chưa chạy binary API trước migration này. Khi API thay đổi cần thử cả hai bản với cùng dữ liệu thật đã ẩn danh hoặc fixture đại diện trước khi duyệt.

## Giới hạn

Khởi động lại Green khi Blue đang phục vụ là diễn tập có kiểm soát. Bài thử chưa kiểm tra Green đột ngột chết khi đang nhận traffic, failover tự động, phiên đăng nhập kéo dài, gửi email, gọi mô hình AI thật hay ngắt kết nối giữa các máy qua Internet. Không thể dùng p95 mạng nội bộ làm p95 của người dùng. Môi trường này không chứa bộ monitoring trên VPS. Thử riêng candidate cuối cùng nếu thay đổi mã sau lượt đo.

## Kết quả ngày 21/12/2026

[Bản ghi lượt giới hạn tài nguyên](results/2026-12-21.txt) và [mẫu CPU, RAM](results/2026-12-21-cpu.txt). Dữ liệu CPU đo riêng từ cpu.stat của slice mỗi giây trong phần lớn khoảng k6 chạy, tính phần trăm trên quota 4 CPU. Ba cột lần lượt là giờ Việt Nam, % CPU và memory.current theo MiB. Dùng memory.peak cho đỉnh toàn lượt. Cả k6 và Nginx nằm trong giới hạn 4 CPU, 8 GiB RAM, không swap.

Thử sơ bộ khi chỉ chuyển proxy phát hiện 2/14 tài nguyên JS và CSS trang chủ trả 404 mỗi chiều khi lấy HTML của một bản rồi gọi URL trên bản kia. Bài thử cuối dùng cây static chung. Mỗi bản có 116 tệp, đã xác minh theo manifest sau đổi traffic và sau rollback. Đây là yêu cầu cần mang sang cấu hình triển khai thực tế.

| Mục tiêu | Yêu cầu | Blue | Green | p95 | HTTP 503 | Tổng 5xx | Bỏ lượt |
|---|---:|---:|---:|---:|---:|---:|---:|
| 16 yêu cầu/s | 721 | 496 | 225 | 3,12 ms | 0 | 0 | 0 |
| 48 yêu cầu/s | 2.160 | 1.489 | 671 | 2,85 ms | 0 | 0 | 0 |

Tổng 2.881 yêu cầu, 5.762 kiểm tra đúng nội dung và trạng thái. Trường http_req_failed là tỷ lệ của điều kiện thất bại, đọc trường rate bằng 0 cho cả hai lượt. Đỉnh bộ nhớ của slice 1.076.756.480 byte, khoảng 1,00 GiB. Mẫu CPU cao nhất 64,3% quota trong lúc khởi động lại Green. Không có OOM kill. Kết quả đủ để tiếp tục thiết kế triển khai thử có kiểm soát. Chưa chuyển traffic production.
