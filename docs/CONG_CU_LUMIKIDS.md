# LumiKids · Tra cứu nhanh công cụ và tài khoản

Mở các link `127.0.0.1` trên máy đang chạy Docker. Bảng ghi tên biến để bạn tìm mật khẩu trên máy. Không đưa mật khẩu thật, token hoặc file `.env` lên GitHub.

## Giao diện và tài khoản

| Công cụ | Dùng để làm gì | Tài khoản | Mật khẩu / nơi lấy |
|---|---|---|---|
| [SonarQube](http://127.0.0.1:19000/dashboard?id=lumikids) | Xem lỗi code, điểm cần xem xét về bảo mật, code trùng và độ phủ test | `admin` mặc định | `admin` khi cài mới. Nếu đã đổi, dùng mật khẩu đã đặt. Chưa xác minh mật khẩu hiện tại |
| [Grafana](http://127.0.0.1:13001/d/lumikids) | Xem CPU, RAM, tình trạng dịch vụ và log | `admin` | Ban đầu dùng `GRAFANA_PASSWORD` trong `infra/monitoring/.env`. Nếu đã đổi, dùng mật khẩu mới |
| [Prometheus](http://127.0.0.1:19090/targets) | Kiểm tra nguồn metrics và [quy tắc cảnh báo](http://127.0.0.1:19090/alerts) | Không cần | Không cần |
| [Alertmanager](http://127.0.0.1:19093) | Xem cảnh báo đang hoạt động | Không cần | Không cần |
| [MinIO Console dev](http://127.0.0.1:9001) | Quản lý bucket, ảnh và tệp của môi trường dev | `MINIO_ROOT_USER` | `MINIO_ROOT_PASSWORD`. Cả hai nằm trong `infra/.env` |
| [LumiKids Web](http://127.0.0.1:13000/login) | Đăng nhập ứng dụng Docker | Tài khoản trong DB của stack | Stack mới không tự tạo tài khoản mẫu |
| [NestJS API](http://127.0.0.1:14000/api/v1/site-settings) | Kiểm tra API trả cấu hình trang | Không cần cho link này | Các API riêng dùng phiên đăng nhập |

**Dev và Docker toàn hệ thống dùng hai bộ dữ liệu riêng.** Cổng 9001 là MinIO Console của dev. [MinIO của stack](http://127.0.0.1:19010/minio/health/ready) chỉ trả trạng thái sẵn sàng ở link này.

- **Tài khoản mẫu** chỉ có sau khi [seed đúng database](SEED.md). Quản trị viên dùng `admin@lumikids.local` với mật khẩu đã đặt qua `SEED_ADMIN_PASSWORD`. Giáo viên dùng `teacher1@lumikids.local` với `SEED_TEACHER_PASSWORD`.
- **PostgreSQL dev** mở bằng DBeaver tại `127.0.0.1:5433`. Tra `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` trong `infra/.env`.
- **Loki và Vector** lưu và chuyển log. Vào Grafana → Explore → LumiKids Logs, nhập `{job="lumikids"}`. Xem [cách bật chuyển log](../infra/monitoring/README.md).
- **Node Exporter và Blackbox Exporter** đo tài nguyên máy và kiểm tra kết nối dịch vụ. Xem trên Grafana. Trong Prometheus, truy vấn `probe_success` để biết dịch vụ nào lỗi. Giá trị 1 là thành công, 0 là thất bại.

## Lệnh thường dùng

Chạy từ thư mục gốc dự án. Các lệnh Python cần môi trường đã cài dependencies của AI Service.

| Công cụ | Mục đích | Lệnh |
|---|---|---|
| Docker Compose | Build và bật ứng dụng | `./infra/stack/up.sh` |
| Monitoring | Bật sau khi ứng dụng chạy | `(cd infra/monitoring && ./init.sh && docker compose up -d)` |
| SonarQube | Bật máy chủ phân tích local | `docker compose -f infra/compose.sonar.yml up -d` |
| Prisma Studio | Xem và sửa DB theo cấu hình API | `pnpm --filter api exec prisma studio` |
| Playwright | Chạy test giao diện trực quan | `pnpm test:ui` |
| Playwright Report | Mở báo cáo HTML đã tạo | `pnpm test:report` |
| Vitest | Chạy unit test API và đo độ phủ | `pnpm --filter api test:cov` |
| Integration test | Kiểm tra PostgreSQL, cần `TEST_DATABASE_URL` trỏ đến DB thử riêng có tên kết thúc bằng `_test` | `pnpm --filter api test:integration` |
| Pytest | Kiểm thử AI Service | `(cd services/ai && python -m pytest -q)` |
| Oxlint | Kiểm tra mã API | `pnpm --filter api lint` |
| Ruff | Kiểm tra mã Python | `(cd services/ai && ruff check app tests)` |
| k6 | Đo tải 10 và 50 người dùng ảo trên DB tạm | `bash qa/journey/run.sh --teacher-load` |
| Graphify | Cập nhật sơ đồ quan hệ mã nguồn | `graphify update .` |
| Backup & Restore | Thử mã hóa và khôi phục PostgreSQL, MinIO bằng dữ liệu giả | `./infra/backup/test-seal.sh && ./infra/backup/test.sh` |

## GitHub và vận hành

Dùng tài khoản GitHub của bạn.

- [Website công khai](https://lumikids.cv/login) dùng tài khoản ứng dụng được cấp riêng. [GitHub Actions](https://github.com/VietHieuNguyen/LumiKids/actions) cung cấp log của từng lần chạy. Xem `secrets` cho Gitleaks, `ai` cho Pytest, `application` cho kiểm thử ứng dụng, `sonar` cho phân tích tĩnh, `stack` cho kiểm tra container. PR #62 tách thêm `coverage`.
- [Nhật ký triển khai](CI_CD_DEPLOYMENT.md) đối chiếu job `publish` và `staging` với SHA trên VPS. [Giám sát VPS](../infra/monitoring/README.md#vps-và-thông-báo) cần kết nối SSH để xem dashboard từ laptop.
- [Issues](https://github.com/VietHieuNguyen/LumiKids/issues) theo dõi công việc, [Milestones](https://github.com/VietHieuNguyen/LumiKids/milestones) nhóm việc theo giai đoạn, [Pull Requests](https://github.com/VietHieuNguyen/LumiKids/pulls) dùng để review và merge code.
- [Nginx trên VPS](../infra/deploy/README.md) xử lý HTTPS và chuyển tiếp yêu cầu. [Systemd và backup](../infra/backup/README.md) đặt lịch sao lưu mã hóa AES-256-GCM lúc 02:15 giờ Việt Nam sau khi cài và bật timer.

[Xem chi tiết kiểm thử](../qa/README.md) · [Docker toàn hệ thống](../infra/stack/README.md) · [Nhật ký AI](ai-usage/AI_USAGE_LOG.md)
