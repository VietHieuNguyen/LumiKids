# LumiKids

LumiKids hỗ trợ giáo viên mầm non thiết kế hoạt động, giao trò chơi và theo dõi sự phát triển nhận thức của trẻ 3–6 tuổi. Phụ huynh có thể đồng hành cùng trẻ ở nhà. AI hỗ trợ soạn nháp, người lớn rà soát trước khi sử dụng.

[Chạy bằng Docker](infra/stack/README.md) · [Đặc tả và sơ đồ](system.md) · [Kiểm thử](qa/README.md) · [Checklist rubric](docs/progress/RUBRIC_CHECKLIST.md) · [Nhật ký AI](docs/ai-usage/AI_USAGE_LOG.md) · [Tiến độ](docs/progress/README.md)

## Triển khai ngày 19/12/2026

- [x] [PR #52](https://github.com/VietHieuNguyen/LumiKids/pull/52) đã [chạy Compose thành công trên GitHub](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50465091351) tại `0ad4216`.
- [x] Có [hướng dẫn triển khai VPS](infra/deploy/README.md), Nginx HTTPS, giới hạn tài nguyên và rollback ứng dụng. Đã kiểm tra trên máy cá nhân với dữ liệu tạm.
- [x] Đã thử [giám sát local](infra/monitoring/README.md) với Prometheus, Grafana, Node Exporter, Blackbox Exporter và Alertmanager. Xem [dashboard](http://127.0.0.1:13001/d/lumikids) sau khi bật.
- [x] Kiểm tra [log tập trung bằng Vector và Loki](infra/monitoring/README.md#log-tập-trung-trong-grafana) với Nginx và container tạm trên local.
- [ ] Bật chuyển log trên VPS, gửi thông báo tới người trực và đo uptime từ bên ngoài.
- [x] [Diễn tập khôi phục PostgreSQL và MinIO](infra/backup/README.md) trên dữ liệu giả. Đã kiểm tra giải mã qua Prisma và checksum tệp.
- [ ] Cài lịch sao lưu 02:15 trên VPS, lưu bản sao và khóa tách biệt ngoài máy, đo phục hồi với dữ liệu đại diện.
- [ ] Chọn tên miền, kiểm chứng bốn image GHCR sau push dev, triển khai staging và lưu thời gian thực tế. Hai chặng publish và SSH chưa bật. Xem [báo cáo tuần](docs/progress/2026-W51.md).

## Mốc đo rubric ngày 16/12/2026

**Bản local đã chạy đủ 5 dịch vụ.** Bản Docker được kiểm tra tại `71e6816` trên nhánh `feat/44-compose-stack` bằng Podman và Docker Compose. [CI trên dev](https://github.com/VietHieuNguyen/LumiKids/actions/runs/49602013907) tại `bd8a1c6` đạt 4/4 job. Đây là hai phiên bản khác nhau.

| Phạm vi đo theo mục 5 của rubric | Đã có bằng chứng đạt ngưỡng Mức 5 |
|---|---:|
| Toàn bộ chỉ số áp dụng | **9/42 (21,4%)** |
| TC2 · Thiết kế, sản phẩm, kỹ thuật và người dùng | **8/31 (25,8%)** |
| Riêng TC2.4–2.6 · Mã nguồn, kiểm thử, vận hành | **5/16 (31,3%)** |

Các hàng lồng nhau. Tỷ lệ này đo số chỉ số đã có bằng chứng, chưa thể dùng để suy ra điểm trên 10 hay tỷ lệ chức năng hoàn thành. [Báo cáo chi tiết](docs/progress/RUBRIC_CHECKLIST.md) ghi từng ngưỡng, cách đếm và giới hạn, gồm việc mới kiểm tra số lượng phiếu khảo sát. Ưu tiên đối chiếu bản cam kết Bước 3 và sổ GVHD vì đây là điều kiện dự bảo vệ.

## Khởi động nhanh

Từ thư mục gốc trên Linux có Docker Compose, OpenSSL và curl, chạy lệnh sau. Nếu dùng Podman qua lệnh `docker`, cần thêm Python 3 và Compose provider.

```sh
./infra/stack/up.sh
```

Mở [trang đăng nhập](http://127.0.0.1:13000/login). Database mới chỉ có cấu trúc sau migration, chưa có tài khoản mẫu. Xem [hướng dẫn Compose](infra/stack/README.md) để cấu hình Gemini, email và khởi động lại. Dùng [kịch bản lớp học](qa/README.md) nếu cần xem một luồng có dữ liệu thử riêng.

```sh
# Xem trạng thái, kiểm tra kết nối và dừng mà vẫn giữ dữ liệu
docker compose -f infra/stack/compose.yaml ps -a
./infra/stack/smoke.sh
docker compose -f infra/stack/compose.yaml down
```

Bản local dùng HTTP trên loopback. Chỉ nhập dữ liệu giả vì mã xác minh có thể xuất hiện trong log. Giữ riêng `infra/stack/.env` do script sinh, đặc biệt khóa mã hóa dữ liệu trẻ. Khi thay mã hay địa chỉ API công khai cần build lại Web.

## Người dùng và luồng nghiệp vụ

| Người dùng | Công việc chính | Đặc tả liên quan |
|---|---|---|
| Giáo viên | Quản lý lớp và nhóm trẻ, soạn hoặc nhập giáo án, tạo trò chơi, giao phiên bản cụ thể, theo dõi và nhận xét | FR-1, UC-AI, FR-3, FR-5 |
| Trẻ | Vào bằng mã, chọn bài được giao, chơi, nhận phản hồi và thực hiện lượt chơi lại được phép | FR-1.5, FR-3.5–3.6, FR-5.3 |
| Phụ huynh | Liên kết với lớp, xem báo cáo được chia sẻ và tổ chức hoạt động gia đình | FR-1.8–1.9, FR-4.3–4.4, FR-5.5 |
| Quản trị | Quản lý tài khoản, danh mục, học liệu, cấu hình, theo dõi mức sử dụng AI và hỗ trợ | FR-1.4, FR-1.6–1.7 |

[SRS](system.md) có 24 yêu cầu chức năng, 4 use case giáo án, 129 tiêu chí chấp nhận và 8 yêu cầu phi chức năng. Bảng trên mô tả phạm vi nghiệp vụ. [Luồng Playwright đã kiểm tra](qa/journey/classroom.spec.ts) đi từ giáo viên giao bài xem giờ, trẻ trả lời hai câu đến giáo viên xem kết quả hoàn thành.

## Kiến trúc đang chạy

```mermaid
flowchart LR
  U[Trình duyệt] --> W[Web · Next.js · 13000]
  U --> A[API · NestJS · 14000]
  U -->|URL ký tạm thời| S[MinIO · 19010]
  A -->|Prisma| P[(PostgreSQL 16)]
  A -->|S3| S
  A -->|HTTP nội bộ| F[FastAPI]
  F -->|Khi có khóa| G[Gemini]
  M[Prisma migrate deploy] --> P
  I[Khởi tạo bucket và quyền] --> S
```

Các cổng trong hình là cổng máy local. PostgreSQL và FastAPI chỉ xuất hiện trong mạng Compose. Hai tác vụ khởi tạo thoát mã 0 khi hoàn tất. API đợi migration, quyền lưu trữ và FastAPI sẵn sàng trước khi Web khởi động.

| Thư mục | Trách nhiệm |
|---|---|
| [apps/web](apps/web) | Next.js, TypeScript, giao diện theo vai trò, trình chơi và màn hình báo cáo |
| [apps/api](apps/api) | NestJS quản lý quyền, lớp, nội dung, phiên chơi, đánh giá, gợi ý và thông báo. Prisma quản lý cấu trúc PostgreSQL |
| [services/ai](services/ai) | FastAPI kiểm tra hợp đồng bằng Pydantic và gọi Gemini cho giáo án, trò chơi, nháp nhận xét. Trình duyệt gửi yêu cầu qua NestJS |
| [packages/shared](packages/shared) và [ai-client](packages/ai-client) | Kiểu dữ liệu và schema dùng chung, mã giao tiếp với dịch vụ AI |
| [infra/stack](infra/stack) | Dockerfile, Compose, cấu hình local và kiểm tra kết nối |
| [qa](qa) và [workflows](.github/workflows) | Playwright, k6, SonarQube và GitHub Actions |

Khi trẻ chơi, API tiếp nhận sự kiện, kiểm tra dữ liệu và tổng hợp bằng chứng theo tiêu chí, kỹ năng và hồ sơ nhận thức. Xem [luật trò chơi](docs/GAME_CONTENT.md), [phạm vi AI](docs/GAME_GENERATION.md) và mục 5–6 trong SRS. Chọn Compose để tái tạo môi trường Node.js và Python, tách dịch vụ và quản lý phiên bản. Chưa benchmark với cách cài trực tiếp trên VPS.

## Phát triển và kiểm thử

Để sửa mã trực tiếp, dùng Node.js 22 theo CI, pnpm 10.34.9 và Python 3.13. Đây là cách chạy riêng với stack trên. Tạo các file cấu hình từ mẫu nếu máy chưa có.

```sh
pnpm install --frozen-lockfile
cp -n infra/.env.example infra/.env
cp -n apps/api/.env.example apps/api/.env
cp -n apps/web/.env.example apps/web/.env.local
cp -n services/ai/.env.example services/ai/.env.development
```

Điền khóa, URL, tài khoản DB và cấu hình lưu trữ theo [Prisma](docs/PRISMA.md), [MinIO](docs/MINIO.md) và [AI](services/ai/README.md). Hai phía NestJS và FastAPI dùng cùng token nội bộ. Kiểm tra DATABASE_URL trỏ tới database phát triển trước khi áp dụng migration.

```sh
docker compose -f infra/docker-compose.yml up -d postgres minio
pnpm --filter api prisma:generate
pnpm --filter api exec prisma migrate deploy
pnpm dev
```

Web phát triển sử dụng cổng 3000, API dùng 4000. Chạy AI ở terminal riêng từ gốc repo.

```sh
python3.13 -m venv services/ai/.venv
services/ai/.venv/bin/python -m pip install -r services/ai/requirements-dev.txt
services/ai/.venv/bin/python -m uvicorn app.main:app --app-dir services/ai --port 8000 --reload
```

| Mục đích | Lệnh từ gốc repo |
|---|---|
| Build, kiểm tra kiểu và lint | `pnpm build && pnpm typecheck && pnpm lint` |
| Unit API kèm coverage | `pnpm --filter api exec vitest run --coverage` sau build |
| AI sau khi build các package TypeScript | `(cd services/ai && .venv/bin/python -m pytest -q)` |
| Cài trình duyệt kiểm thử | `pnpm exec playwright install chromium` |
| Xem Playwright trên stack đang chạy | `LUMI_STACK=1 pnpm test:ui` |
| Chạy luồng lớp học với DB tạm | `pnpm test:journey --headed` theo [QA](qa/README.md) |
| Kiểm tra tải trên môi trường thử | `pnpm test:load`, sau đó `pnpm test:load compare` theo hướng dẫn QA |

## Checklist bàn giao

- [x] [CI](.github/workflows/ci.yml) chạy build, lint, typecheck, Vitest, Pytest, HTTP, PostgreSQL, Playwright, Gitleaks và SonarQube. Lịch sử đến ngày báo cáo có 6/8 lần xanh.
- [x] [#44](https://github.com/VietHieuNguyen/LumiKids/issues/44) chạy local với 56 migrations, 5 dịch vụ healthy và hai tác vụ khởi tạo thành công. API gọi được health của AI, ghi, đọc và xóa tệp thử trên MinIO. Đăng nhập đạt 6/6 ca Chromium trên ba kích thước.
- [ ] Kiểm tra riêng Gemini thật và gửi email, hiện chỉ xác minh dịch vụ AI khởi động.
- [ ] #41–43 lập ma trận AC–test, đo coverage core ≥70%, so tải 10/50 người với p95 ≤2 giây và mức tăng ≤20% cho API không AI.
- [ ] #45–47 đóng gói theo SHA lên GHCR, triển khai VPS qua HTTPS, kiểm tra rollback, cảnh báo, uptime ≥99% trong 14 ngày và thử khôi phục từ bản sao ngoài VPS.
- [ ] #48–50 xác thực khảo sát, đo lỗi AI tạo giáo án trên ≥200 đầu vào và UAT với ≥10 người dùng mục tiêu, sau đó cải tiến và đo lại.

Theo dõi [mốc và issue](docs/progress/README.md). Danh sách này tóm tắt đầu việc, tỷ lệ rubric chỉ tính theo [bảng đo chi tiết](docs/progress/RUBRIC_CHECKLIST.md).

## Git và nợ kỹ thuật

Tạo nhánh từ `dev`, ví dụ `feat/44-compose-stack`. Giữ commit nhỏ theo Conventional Commits như `test(stack): verify storage access`. Mở PR vào `dev`, liên kết issue, mô tả thay đổi cấu hình và migration, cách kiểm tra, lưu review trước khi merge. Dùng [mẫu PR](.github/pull_request_template.md) và [quy ước dự án](docs/AGENTS.md).

| Vấn đề | Rủi ro và hướng xử lý |
|---|---|
| Coverage và cảnh báo tĩnh | Phạm vi LCOV mới có API. Chốt module core, bổ sung ca biên và phân loại 35 bug, 39 code smell, 1 cảnh báo bảo mật của đợt quét đã lưu |
| Dữ liệu phiên chơi và phân quyền | Đo truy vấn khi tăng tải trước khi quyết định phân vùng. Thêm kiểm thử từ chối truy cập chéo lớp và gia đình |
| Hợp đồng AI và đánh giá | Đối chiếu schema giữa Python và TypeScript khi đổi API. Đo độ trễ, tỷ lệ lỗi và hiệu quả gợi ý trước khi thay mô hình |
| Môi trường local | Tài khoản DB có quyền quản trị, image migration còn chứa công cụ build. Tách quyền, giảm kích thước và xác minh khôi phục trước khi triển khai |
| Phạm vi dài hạn | Xem mục 10 SRS về RAG và chatbot. Đánh giá nhu cầu ứng dụng di động và mô hình cá nhân hóa sau khi có phản hồi thực tế |
