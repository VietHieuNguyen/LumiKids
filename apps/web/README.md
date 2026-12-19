# LumiKids Web · Next.js

Giao diện cho giáo viên, trẻ, phụ huynh và quản trị viên. Xem [luồng nghiệp vụ](../../Readme.md#người-dùng-và-luồng-nghiệp-vụ) và [tài khoản mẫu](../../docs/SEED.md).

| Môi trường | Mở ứng dụng | Khởi động từ gốc repo |
|---|---|---|
| Docker toàn hệ thống | [127.0.0.1:13000/login](http://127.0.0.1:13000/login) | `./infra/stack/up.sh` |
| Phát triển Web | [localhost:3000/login](http://localhost:3000/login) | `pnpm --filter web dev` |

Khi phát triển, cài thư viện bằng `pnpm install --frozen-lockfile`, sao chép `apps/web/.env.example` thành `apps/web/.env.local` nếu chưa có và chạy [API](../api/README.md) ở cổng 4000. Chỉ đặt URL công khai trong `NEXT_PUBLIC_API_URL`. Sau khi thay URL trong Docker, build lại Web.

Ở bản Docker, giữ đúng tên máy `127.0.0.1` để khớp origin. Stack mới chưa có tài khoản. Dùng `pnpm test:journey --headed` để xem luồng giáo viên giao bài và trẻ hoàn thành trên dữ liệu tạm. Dừng web dev trước khi chạy vì bài thử build lại ứng dụng.

## Kiểm thử từ gốc repo

- `pnpm --filter web test` chạy bộ kiểm thử Web.
- `pnpm --filter web lint` chạy ESLint.
- `pnpm exec playwright install chromium` cài trình duyệt cho lượt chạy đầu.
- `pnpm test:ui` mở Playwright UI. Dùng `LUMI_STACK=1 pnpm test:ui` để trỏ tới stack Docker đang chạy.
- `pnpm test:report` mở báo cáo HTML đã tạo.

[Hướng dẫn QA](../../qa/README.md) · [Tra cứu công cụ](../../docs/CONG_CU_LUMIKIDS.md) · [Cấu hình VPS](../../infra/deploy/README.md)
