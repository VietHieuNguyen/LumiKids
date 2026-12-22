# Triển khai LumiKids trên một VPS
> VPS LumiKids đã dùng [Blue-Green](BLUE_GREEN.md). Đọc hướng dẫn này trước khi cập nhật máy hiện có. Mục cài đặt một bộ ứng dụng bên dưới dành cho máy mới, trước khi cài bộ chuyển Nginx.

[Tra cứu công cụ và tài khoản](../../docs/CONG_CU_LUMIKIDS.md) · [Tổng quan LumiKids](../../Readme.md)

[Workflow](../../.github/workflows/ci.yml) chỉ phát hành với push vào `dev` khi đủ các job kiểm tra và đã đặt `STAGING_DOMAIN`. Sau smoke test, runner đẩy bốn image lên GHCR với tag SHA đủ 40 ký tự. Job SSH còn yêu cầu `STAGING_ENABLED=true`. PR và chạy thủ công chỉ kiểm tra. [Nhật ký và số liệu](../../docs/CI_CD_DEPLOYMENT.md) phân biệt workflow đã triển khai với phiên bản trên PR #62.

Bật [giám sát và log tập trung](../monitoring/README.md) sau khi stack ứng dụng tạo mạng và trước khi reload Nginx nếu cần thu access log qua Vector. Chép thêm thư mục `infra/monitoring` và chọn mạng `lumikids-prod_default`.

## Trước khi đưa dữ liệu thật lên VPS

Ngày 21/12/2026, môi trường GitHub `staging` trỏ tới [website công khai](https://lumikids.cv/login) trên VPS. [Run dev 272ef51](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50641595869) đã thành công. Trước khi dùng dữ liệu thật cần xác minh phân quyền, kênh nhận cảnh báo và khả năng phục hồi từ bản sao ngoài máy.

Để bật [backup](../backup/README.md), chép thêm `infra/backup`, chuẩn bị Node.js 22, Python 3 và khóa riêng trên host. Cài timer sau khi kiểm tra thủ công. Lệnh rollback ứng dụng không phục hồi DB hoặc MinIO.

## Đo thời gian từ commit đến staging

Mốc đối chiếu là [run 50641595869](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50641595869) trên `dev`. Commit lúc 15:06:57 UTC, GitHub ghi nhận deployment thành công lúc 15:23:57 UTC, tổng cộng 17 phút. Trong bước SSH, image cuối cùng tải xong là `migrate` lúc 15:22:42 UTC.

- Job `coverage` chạy song song với `application`. SonarQube đọc LCOV từ artifact `api-coverage`, cùng nơi lưu báo cáo core và unit. Artifact `quality-reports` lưu HTTP, integration và Playwright UI. Ba artifact `journey-reports-1` đến `journey-reports-3` lưu từng nhóm hành trình E2E.
- Job `publish` chờ toàn bộ kiểm tra. Buildx Bake dùng cache GitHub Actions riêng cho từng image. Các image đã qua smoke test được đẩy song song lên GHCR. Chỉ một lần push lỗi cũng chặn staging.
- Mở **Actions → LumiKids CI → Summary** để xem dung lượng image tính theo byte và thời gian từ timestamp của commit đến khi hai endpoint công khai trả thành công. Cảnh báo khi vượt 900 giây. GitHub có thể ghi nhận trạng thái deployment thành công muộn hơn vài giây.
- Khi lập báo cáo TC2.6, ghi SHA, link run, thời điểm commit và thời điểm deployment chuyển sang `success`. Đánh dấu lần tạo cache đầu tiên và so sánh với ít nhất ba lần thay đổi thực tế tiếp theo. Kiểm tra các dòng `CACHED` trong log Bake. Tách thời gian chờ runner, build, push và tải image nếu chưa đạt mục tiêu. Không tính lần chạy thử ở máy cá nhân là deployment.

Image `migrate` dùng manifest `packages/migrate/package.json` và lockfile chung. Khi nâng Prisma hoặc dotenv của API, cập nhật cả manifest này. CI kiểm tra phiên bản đồng bộ và cấu hình Bake trong workflow Container smoke test. Tối ưu này giữ nguyên lệnh deploy, tên image và đường dẫn SSH trên VPS.

## Kiểm tra trước khi mua máy

Từ gốc repo, chạy `./infra/deploy/check.sh` để kiểm tra cấu hình Compose, giả lập lỗi và rollback. Chạy `./infra/deploy/nginx-test.sh` để kiểm tra cú pháp với chứng chỉ tạm. Hai lệnh không triển khai dịch vụ công khai.

## Chuẩn bị VPS

1. Dùng Ubuntu x86_64 với Docker Engine, Compose v2.24.4 trở lên hỗ trợ `!override`, Bash, curl, openssl, flock, Nginx và Certbot. Cần quyền chạy Docker và đọc image GHCR. Giới hạn SSH cho tài khoản triển khai. Chỉ mở HTTP và HTTPS công khai cho ứng dụng. Không chạy stack local trên VPS.
2. Chọn một tên miền và trỏ bản ghi A của tên đó cùng `assets` về IPv4 VPS. Dùng DNS trực tiếp khi cấp chứng chỉ. Bỏ bản ghi AAAA nếu chưa cấu hình IPv6. Ví dụ dưới đây dùng tên giả, thay bằng tên thật trước khi chạy.
3. Chép các thư mục `infra/deploy`, `infra/stack`, `infra/minio` từ **Git** vào `/opt/lumikids/infra` trên VPS. Ví dụ từ máy cá nhân sau khi tạo thư mục đích thuộc user triển khai, dùng `git archive HEAD infra/deploy infra/stack infra/minio | ssh user@host 'tar -x -C /opt/lumikids'`. Lặp lại khi chỉnh hạ tầng. CD chỉ cập nhật image ứng dụng. Giữ cùng đường dẫn và quyền thực thi.
4. Trên VPS chạy các lệnh dưới đây một lần. Không ghi đè file môi trường cũ. Script tạo khóa, API chỉ đăng nhập DB bằng role lumiapp. Role được tạo khi PostgreSQL khởi tạo volume trống. Nếu dùng database có sẵn phải cấp quyền riêng trước khi triển khai.

```bash
cd /opt/lumikids/infra/deploy
domain=staging.example.org
./init.sh "$domain"
# Kiểm tra và điền GEMINI_API_KEY, EMAIL_USER và EMAIL_PASSWORD nếu cần
chmod 600 .env
```

Sao lưu riêng .env và dữ liệu trước khi triển khai. Không đưa khóa, mật khẩu hay log có URL ký vào Git. Nếu GHCR riêng tư, chạy `docker login ghcr.io` bằng user triển khai với token chỉ đọc package. Tên mặc định là `ghcr.io/viethieunguyen/lumikids-{web,api,ai,migrate}`. Điều chỉnh REGISTRY_PREFIX khi đổi chủ repo.

## Cấu hình Nginx

Ví dụ cho máy mới có site HTTP mặc định phục vụ thư mục /var/www/html ở cả hai tên miền. Xác minh đường dẫn ACME truy cập được trước khi cấp chứng chỉ.

```bash
sudo certbot certonly --webroot -w /var/www/html --cert-name "$domain" -d "$domain" -d "assets.$domain"
sed "s/__DOMAIN__/$domain/g" nginx.conf.template | sudo tee /etc/nginx/conf.d/lumikids.conf >/dev/null
sudo nginx -t && sudo systemctl reload nginx
sudo certbot renew --dry-run
```

Cấu hình reload Nginx sau khi gia hạn. Nginx giữ nguyên đường dẫn /api/ khi chuyển đến 24000, các trang như /login dùng 23000. Host assets chỉ cho đọc đường dẫn game-assets qua cổng 29010, giữ Host và query đã ký. Các cổng này bind trên loopback. Không mở console MinIO. Kiểm thử thêm các đường dẫn tài nguyên khác nếu mở rộng policy.

## Bật phát hành theo thứ tự

- Trong GitHub Actions, đặt repository variable `STAGING_DOMAIN` đúng bằng DOMAIN, chỉ tên máy chủ, không có giao thức hoặc dấu gạch chéo. Khi đổi tên miền cần build lại Web. Cấp workflow quyền ghi packages cho các gói của repo.
- Sau push dev, kiểm tra job publish và bốn tag cùng SHA. Đặt GitHub environment `staging` giới hạn dev. Đặt repository variable `STAGING_SSH_PORT` theo cổng SSH của VPS, ví dụ `26266`. Khi để trống, workflow dùng cổng 22. Chỉ nhập số từ 1 đến 65535, không thêm số 0 ở đầu.
- Trong environment `staging`, thêm secrets `STAGING_HOST` (chỉ hostname hoặc IPv4), `STAGING_USER`, `STAGING_SSH_KEY` (khóa riêng dành cho CD) và `STAGING_KNOWN_HOSTS`. Với cổng khác 22, dòng known_hosts phải khớp chính xác với máy đích, ví dụ `[vps.example.org]:26266 ssh-ed25519 <public-key>`. Xác minh fingerprint của khóa máy chủ qua console VPS trước khi lưu. Workflow kiểm tra nghiêm ngặt khóa máy chủ.
- Đặt repository variable `STAGING_ENABLED` thành `true` khi máy đã sẵn sàng. Lần push dev tiếp theo sẽ gọi release.sh. Không đặt biến này nếu chỉ muốn publish. Không cần gửi thông tin đăng nhập qua chat.
- Ghi lại URL run, thời điểm commit, SHA và thời điểm staging healthy. Đo mục tiêu 15 phút từ commit, gồm cả thời gian chờ CI. Kiểm tra đăng nhập, tài nguyên ký, gửi thư và tạo nháp trước khi mở UAT.

## Phục hồi

Trên VPS, chạy từ /opt/lumikids/infra/deploy. Với triển khai thủ công, thay SHA bằng tag đã phát hành và domain bằng giá trị của máy.

```bash
./release.sh "$SHA" "$domain"
# Khi cần quay về bản trước đã chạy tốt
./release.sh rollback
```

Với cấu hình hiện tại, tên project Compose là `lumikids-prod`. Dùng `docker ps -a --filter name=lumikids-prod` để kiểm tra trạng thái và `docker inspect -f '{{.Config.Image}}' lumikids-prod-web-1` để đối chiếu tag Web với SHA trên GitHub. Không in toàn bộ kết quả inspect vì có thể chứa biến môi trường nhạy cảm.

Script khóa bằng flock, kéo image trước khi đổi dịch vụ, đợi Compose và kiểm tra HTTPS nội bộ qua Nginx. Nếu cập nhật thất bại, script thử đưa ba image Web, API, AI về bản tốt gần nhất trong .releases và trả mã lỗi cho CI. Giữ image hai bản trên máy. Lần đầu chưa có bản để quay lại. Lỗi DNS hoặc kết nối bên ngoài sau khi VPS tự kiểm tra thành công sẽ làm job đỏ và cần xử lý riêng.

Rollback không hoàn tác migration, file cấu hình hay dữ liệu MinIO. Dùng migration tương thích ngược, kiểm tra bản sao ngoài VPS và thử khôi phục trước thay đổi phá vỡ tương thích. Đây là triển khai trên một máy, có thể gián đoạn lúc tạo lại container. Giới hạn bộ nhớ và CPU ban đầu cần kiểm chứng bằng k6. Trên VPS hiện tại, [Vector, Loki, Prometheus và Alertmanager](../monitoring/README.md) đã chạy. Khi đồng bộ hạ tầng, giữ nguyên cấu hình nhận cảnh báo riêng trên máy và kiểm tra lại sau khi cập nhật.

## Bật Cloudflare Turnstile cho phụ huynh

1. Trong Cloudflare → Turnstile → Add widget, chọn **Managed**, cho phép hostname của trang đăng ký (ví dụ `lumikids.cv`). Đảm bảo hostname này cũng thuộc `AUTH_ALLOWED_ORIGINS`. Không cần bật proxy DNS.
2. Đồng bộ `infra/stack/compose.yaml` và `infra/deploy/compose.slots.yaml` trên VPS từ bản đã review trước khi triển khai. CD chỉ đổi image. Sửa `/opt/lumikids/infra/deploy/.env` bằng trình soạn thảo trên VPS, giữ quyền 600. Thêm hai dòng sau và điền khóa tương ứng. Không đưa secret vào Git, biến NEXT_PUBLIC, ảnh chụp hay chat.

   ```dotenv
   TURNSTILE_SITE_KEY=
   TURNSTILE_SECRET_KEY=
   ```

3. Triển khai bản có hỗ trợ Turnstile bằng CD để container API mới nhận biến. Cả hai khóa trống sẽ tắt xác minh. Thiếu một khóa sẽ chặn hai thao tác. Khi rollback về container cũ, kiểm tra lại trạng thái vì container có thể còn cấu hình trước đó.
4. Mở `/api/v1/auth/turnstile` trên cùng tên miền. `data.siteKey` phải là khóa công khai. Mở DevTools → Network, vào `/register`, kiểm tra trình duyệt chỉ tải script Cloudflare sau khi gửi form hợp lệ. Thử đăng ký bằng hộp thư thử nghiệm và bấm **Gửi lại mã**. Mỗi thao tác cần token mới. Đăng nhập và chơi thử không gọi Turnstile.

Widget dùng [interaction-only](https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/widget-configurations/). API gọi [Siteverify](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/) và kiểm tra hostname cùng action. Khi xác minh lỗi, người dùng cần thử lại. Kiểm thử tự động dùng phản hồi mô phỏng.
