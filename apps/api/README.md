# LumiKids API · NestJS và Prisma

API quản lý tài khoản, lớp học, giáo án, kho trò chơi, phiên chơi và đánh giá. Web gọi API để sử dụng [dịch vụ AI](../../services/ai/README.md). PostgreSQL lưu dữ liệu nghiệp vụ, MinIO lưu học liệu.

[Tra cứu công cụ và tài khoản](../../docs/CONG_CU_LUMIKIDS.md) · [Xác thực](../../docs/AUTH.md) · [Trẻ đăng nhập](../../docs/CHILD_AUTH.md) · [Prisma](../../docs/PRISMA.md)

## Chạy từ gốc repo

Để chạy cả hệ thống, dùng [Docker Compose](../../infra/stack/README.md) và mở [API trên cổng 14000](http://127.0.0.1:14000/api/v1/site-settings).

Để sửa backend, làm theo [hướng dẫn phát triển](../../Readme.md#phát-triển-và-kiểm-thử), sau đó chạy riêng API bằng `pnpm --filter api dev`. Kiểm tra [API dev trên cổng 4000](http://localhost:4000/api/v1/site-settings). Prisma ưu tiên file theo môi trường như `apps/api/.env.development` trước `apps/api/.env`. Xác nhận đúng database trước khi chạy migration.

## Kiểm thử

| Mục đích | Lệnh |
|---|---|
| Kiểm tra kiểu và lint | `pnpm --filter api typecheck && pnpm --filter api lint` |
| Vitest và coverage | `pnpm --filter api test:cov` |
| Hợp đồng HTTP | `pnpm --filter api test:e2e` |
| Tích hợp PostgreSQL | `pnpm --filter api test:integration` |

Bài tích hợp cần `TEST_DATABASE_URL` trỏ tới PostgreSQL local riêng có tên kết thúc bằng `_test` và đã áp dụng migration. Nếu thiếu biến này, các bộ test phụ thuộc DB có thể bị bỏ qua. Xem [QA](../../qa/README.md) để chạy k6 và Playwright.

Trường `Child.fullName` và `Child.dob` dùng khóa ứng dụng riêng. Khi [diễn tập backup](../../infra/backup/README.md), cần phân biệt khóa giải mã bản sao với khóa giải mã dữ liệu trẻ.
