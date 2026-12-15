# Kiểm tra LumiKids

Chạy từ thư mục gốc với Node 22, pnpm theo package.json và Docker trên Linux.

## Playwright

```bash
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm test:ui
```

Chọn từng test trong UI để chạy và xem thao tác. Dùng `pnpm test:browser` để chạy toàn bộ hoặc `pnpm test:browser --headed` để xem trình duyệt. Sau khi chạy, mở báo cáo bằng `pnpm test:report`.

Playwright dùng web ở localhost:3000 nếu có, hoặc tự chạy Next.js dev. CI dùng bản build production trên 127.0.0.1:3415. Hai kịch bản kiểm tra chuyển vai trò, mã trẻ chưa đủ ký tự và nút hiện/ẩn mật khẩu trên Chromium ở 360×800, 768×1024 và 1280×720. Đây là kiểm tra một phần NFR-8. Chưa kiểm tra đăng nhập thành công, toàn bộ ứng dụng hay Chrome, Edge và Firefox theo SRS.

## k6

Chạy API local ở cổng 4000 với dữ liệu thử nghiệm. `pnpm test:load` kiểm tra GET /api/v1/site-settings trong 5 giây. Kết quả JSON ở `test-results/k6/`. Chỉ chạy `pnpm test:load compare` trên môi trường test dành riêng cho đo tải. Lệnh dùng Docker host network và chạy lần lượt 10 rồi 50 người dùng ảo, mỗi mức 60 giây, nghỉ 1 giây giữa các yêu cầu.

Mỗi mức yêu cầu phản hồi thành công và p95 ≤ 2 giây. Nếu cả hai đạt, script kiểm tra p95 ở 50 người tăng tối đa 20% so với 10 người. Lưu hai báo cáo cùng SHA, cấu hình máy và dữ liệu mẫu trước lần chạy kế tiếp. Một endpoint chưa đại diện cho NFR-1 và NFR-3 toàn hệ thống.

## CI

Xem [workflow](../.github/workflows/ci.yml) trên PR, khi push main/dev hoặc khi chạy thủ công. Các job kiểm tra lịch sử Git, AI và ứng dụng chạy độc lập. Mỗi lần chạy có PostgreSQL 16 riêng. Không đặt TEST_DATABASE_URL trỏ vào cơ sở dữ liệu đang sử dụng.

- AI dùng Python 3.13. Trong services/ai, cài `python -m pip install -r requirements-dev.txt`, chạy `ruff check app tests` và `python -m pytest -q`.
- Tải artifact ai-results để xem JUnit và quality-reports để xem coverage API, Playwright HTML và trace nếu test trình duyệt lỗi. Coverage theo cấu hình Vitest hiện tại, chưa xác nhận phạm vi core.
- Gitleaks dùng các ngoại lệ cụ thể trong .gitleaks.toml. Kiểm tra nguồn từng cảnh báo trước khi thêm ngoại lệ.
- Không đính kèm dữ liệu khảo sát gốc, phiên đăng nhập hoặc dữ liệu trẻ thật vào issue, trace hay log.
