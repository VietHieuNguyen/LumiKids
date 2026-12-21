# Chạy LumiKids bằng Docker Compose trên máy cá nhân

[Tra cứu công cụ và tài khoản](../../docs/CONG_CU_LUMIKIDS.md) · [Tổng quan LumiKids](../../Readme.md)

Từ thư mục gốc của repo, chạy lệnh sau với Docker Compose v2 trở lên, OpenSSL và curl. Máy dùng Podman qua lệnh `docker` cần thêm Python 3 và Compose provider. Lần build đầu cần mạng để tải image, thư viện, Prisma engine và Google Fonts.

```sh
./infra/stack/up.sh
```

Sau khi khởi động, chạy `./infra/stack/smoke.sh` để kiểm tra lại kết nối. Có thể bật [monitoring](../monitoring/README.md) và [diễn tập phục hồi](../backup/README.md) riêng. Dừng monitoring trước khi gỡ mạng của stack ứng dụng.

Mở [trang đăng nhập](http://127.0.0.1:13000/login). Giữ nguyên địa chỉ 127.0.0.1 vì API kiểm tra origin. Database mới chưa có tài khoản, lớp học hay học liệu. Bộ lệnh này không chạy seed phát triển và không đọc dữ liệu từ `infra/docker-compose.yml`.

| Thành phần | Địa chỉ trên máy |
| --- | --- |
| Web | http://127.0.0.1:13000 |
| API | http://127.0.0.1:14000/api/v1/site-settings |
| MinIO | http://127.0.0.1:19010/minio/health/ready |
| PostgreSQL, FastAPI | Chỉ truy cập qua mạng Compose |

## Kiểm tra và vận hành

```sh
# Khởi động nhanh với image hiện có
./infra/stack/up.sh --no-build
docker compose -f infra/stack/compose.yaml ps -a
./infra/stack/smoke.sh

# Sau khi cài dependency của repo và Chromium
LUMI_STACK=1 pnpm exec playwright test
LUMI_STACK=1 pnpm exec playwright test --ui

# Dừng, giữ volume PostgreSQL và MinIO
docker compose -f infra/stack/compose.yaml down
```

Trong [PR #62](https://github.com/VietHieuNguyen/LumiKids/pull/62), `migrate` dùng [manifest riêng](https://github.com/VietHieuNguyen/LumiKids/blob/15a0e966b9986a2381895e94297b22250871fef9/packages/migrate/package.json) để chạy Prisma migrations. Khi nâng phiên bản CLI, cập nhật cả manifest API và lockfile. [Quy trình phát hành](../../docs/CI_CD_DEPLOYMENT.md) dùng cùng bốn target build của Compose. `storage-init` tạo bucket riêng và cấp quyền theo `../minio/game-assets-policy.json`. Cả hai phải kết thúc với mã 0 trước khi API chạy. Năm dịch vụ còn lại cần ở trạng thái healthy. Smoke test kiểm tra HTTP, kết nối từ API tới FastAPI và thao tác ghi, đọc, xóa một object tạm bằng tài khoản ứng dụng.

## Cấu hình

- `init.sh` sinh `infra/stack/.env` lần đầu. Giữ file này cùng vòng đời dữ liệu. Mất `CHILD_DATA_KEY` sẽ khiến dữ liệu trẻ đã mã hóa không đọc được. Giữ bản sao an toàn ngoài repo. Biến môi trường shell cùng tên có thể ghi đè giá trị trong file.
- Có thể điền `GEMINI_API_KEY` để gọi Gemini và `EMAIL_USER`, `EMAIL_PASSWORD` để gửi thư Gmail. Chạy lại `./infra/stack/up.sh --no-build` sau khi đổi các giá trị này. Endpoint health của AI chỉ xác nhận tiến trình hoạt động.
- Khi đổi mã hoặc `NEXT_PUBLIC_API_URL`, chạy lại `./infra/stack/up.sh` vì Next.js nhúng địa chỉ API trong lúc build.
- Đây là môi trường HTTP local. `API_MODE=local` cho phép cookie HTTP và có thể ghi mã xác minh vào log. Chỉ dùng dữ liệu giả. Không chia sẻ log hoặc kết quả lệnh `docker compose config` chứa bí mật.
- Trước khi triển khai VPS cần cấu hình HTTPS, `API_MODE=production`, các origin công khai tương ứng, khóa riêng, phân quyền PostgreSQL, sao lưu và quy trình phục hồi. Tài khoản database của bản local có quyền quản trị. Bản dev tại 272ef51 dùng image migration có cả công cụ build của workspace. PR #62 tách các thư viện cần cho migration để giảm dung lượng.
