# LumiKids

LumiKids hỗ trợ giáo viên mầm non thiết kế hoạt động, giao trò chơi và theo dõi sự phát triển nhận thức của trẻ 3–6 tuổi. Phụ huynh có thể đồng hành cùng trẻ ở nhà. AI hỗ trợ soạn nháp, người lớn rà soát trước khi sử dụng.

[Tra cứu công cụ, link và tài khoản](docs/CONG_CU_LUMIKIDS.md) · [Docker](infra/stack/README.md) · [SRS](system.md) · [Kiểm thử](qa/README.md) · [Tiến độ](docs/progress/README.md) · [AI Usage Log](docs/ai-usage/AI_USAGE_LOG.md)

## Trạng thái bản dev ngày 19/12/2026

Tại `4feacdd`, [CI trên dev](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50477089860) đã qua bốn job kiểm tra. Hai job `publish` và `staging` được bỏ qua. Chưa có minh chứng phát hành bản này lên VPS.

| Muốn làm gì? | Điểm bắt đầu | Đã kiểm tra |
|---|---|---|
| Mở ứng dụng | [Đăng nhập](http://127.0.0.1:13000/login) | [PR #56](https://github.com/VietHieuNguyen/LumiKids/pull/56) chạy Web, API, AI, PostgreSQL và MinIO trên runner riêng |
| Xem chất lượng mã | [SonarQube local](http://127.0.0.1:19000/dashboard?id=lumikids) · [Báo cáo Chương 6](docs/ke-hoach-chuong-6/CHUONG_6_KET_QUA_LOCAL.md) | CI chạy SonarQube Community riêng. Dashboard local cần quét lại để xem phiên bản mới |
| Xem lỗi và tài nguyên | [Grafana](http://127.0.0.1:13001/d/lumikids) · [Hướng dẫn giám sát](infra/monitoring/README.md) | [Kiểm thử container](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50476960962) đã kiểm tra probe, dashboard, cảnh báo giả và log tập trung |
| Thử phục hồi | [Quy trình backup](infra/backup/README.md) | Cùng lượt kiểm thử đã phục hồi dữ liệu giả trên container tạm. Lượt local mất 4 giây với 2 trẻ giả và 1 tệp |

## Phạm vi minh chứng

[Báo cáo local Chương 6](docs/ke-hoach-chuong-6/CHUONG_6_KET_QUA_LOCAL.md) ghi nhận độ phủ dòng lõi **80,47%** và **1.609/1.764** ca được tự động hóa. Ba lượt k6 ở pha ổn định đạt ngưỡng tăng p95 ≤20%. Khi khởi động đồng loạt, p95 tăng **48,12%**. Các phép đo dùng ba đường dẫn với dữ liệu nhỏ.

[Checklist rubric ngày 16/12](docs/progress/RUBRIC_CHECKLIST.md) là lần kiểm kê trước các PR mới. Chưa tính lại tỷ lệ đạt Mức 5 sau khi merge. Hồ sơ Bước 3 được sinh viên xác nhận đã nộp riêng.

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
# Nếu đã bật giám sát, chạy docker compose -f infra/monitoring/compose.yaml down trước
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

[SRS](system.md) có 24 yêu cầu chức năng, 4 use case giáo án, 114 tiêu chí chấp nhận (129 điều kiện kiểm tra) và 8 yêu cầu phi chức năng. Bảng trên mô tả phạm vi nghiệp vụ. [Luồng Playwright đã kiểm tra](qa/journey/classroom.spec.ts) đi từ giáo viên giao bài xem giờ, trẻ trả lời hai câu đến giáo viên xem kết quả hoàn thành.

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

- [x] [CI](.github/workflows/ci.yml) chạy build, lint, typecheck, Vitest, Pytest, HTTP, PostgreSQL, Playwright, Gitleaks và SonarQube.
- [x] [#44](https://github.com/VietHieuNguyen/LumiKids/issues/44) chạy local với 56 migrations, 5 dịch vụ healthy và hai tác vụ khởi tạo thành công. API gọi được health của AI, ghi, đọc và xóa tệp thử trên MinIO. Đăng nhập đạt 6/6 ca Chromium trên ba kích thước.
- [ ] Kiểm tra riêng Gemini thật và gửi email, hiện chỉ xác minh dịch vụ AI khởi động.
- [x] #41–43 đã lập ma trận cho 129 điều kiện, đo coverage core và so sánh tải 10/50 người dùng ảo.
- [ ] Đối chiếu các điều kiện còn thiếu nghiệm thu, kiểm tra tải khi nhiều người vào cùng lúc và lặp lại với lớp có dữ liệu đại diện.
- [ ] #45–47 đóng gói theo SHA lên GHCR, triển khai VPS qua HTTPS, kiểm tra rollback, cảnh báo, uptime ≥99% trong 14 ngày và thử khôi phục từ bản sao ngoài VPS.
- [ ] #48–50 xác thực khảo sát, đo lỗi AI tạo giáo án trên ≥200 đầu vào và UAT với ≥10 người dùng mục tiêu, sau đó cải tiến và đo lại.

Theo dõi [mốc và issue](docs/progress/README.md). Danh sách này tóm tắt đầu việc, tỷ lệ rubric chỉ tính theo [bảng đo chi tiết](docs/progress/RUBRIC_CHECKLIST.md).

## Các phase tiếp theo

Ưu tiên [staging và CD](infra/deploy/README.md) để bắt đầu đo uptime và thời gian triển khai. Song song, chuẩn bị kịch bản UAT và mời người tham gia. Xem [kế hoạch và điều kiện hoàn thành](docs/progress/README.md#các-phase-tiếp-theo).

## Cách đặt tên nhánh Git

Tạo nhánh từ `dev` đã cập nhật. Chọn một trong hai cách sau cho cùng một công việc.

| Cách | Cấu trúc | Ví dụ | Khi nào dùng |
|---|---|---|---|
| 1. Tên ngắn | `<loại>/<công-việc>` | `feat/create-lesson-plan` | Tên công việc đã rõ phạm vi |
| 2. Theo module | `<loại>/<module>/<công-việc>` | `feat/ai/create-lesson-plan` | Muốn phân biệt các thay đổi thuộc AI, Web, API hay hạ tầng |

Ví dụ tạo nhánh theo cách 2 khi thư mục làm việc sạch.

```bash
git switch dev
git pull --ff-only origin dev
git switch -c feat/ai/create-lesson-plan
```

Để dùng cách 1, thay dòng cuối bằng `git switch -c feat/create-lesson-plan`. Các loại nhánh khác cũng dùng được cả hai cách, ví dụ `fix/login-redirect`, `test/api/session-expiry` và `docs/project/update-guides`.

Có thể thêm số issue vào phần công việc như `feat/47-backup-restore`. Giữ commit nhỏ theo Conventional Commits, ví dụ `test(stack): verify storage access`. Mở PR vào `dev`, viết tiêu đề và mô tả bằng tiếng Anh, liên kết issue và ghi cách kiểm tra. Nêu thay đổi cấu hình, migration và lưu review trước khi merge. Xem [mẫu PR](.github/pull_request_template.md) và [quy ước dự án](docs/AGENTS.md).

## Nợ kỹ thuật

| Vấn đề | Rủi ro và hướng xử lý |
|---|---|
| Coverage và cảnh báo tĩnh | CI kiểm tra coverage dòng của gameplay, evaluation-profile và adaptive. Phân loại cảnh báo theo báo cáo SonarQube của đúng commit |
| Dữ liệu phiên chơi và phân quyền | Đo truy vấn khi tăng tải trước khi quyết định phân vùng. Thêm kiểm thử từ chối truy cập chéo lớp và gia đình |
| Hợp đồng AI và đánh giá | Đối chiếu schema giữa Python và TypeScript khi đổi API. Đo độ trễ, tỷ lệ lỗi và hiệu quả gợi ý trước khi thay mô hình |
| Môi trường local | Tài khoản DB có quyền quản trị, image migration còn chứa công cụ build. Tách quyền, giảm kích thước và xác minh khôi phục trước khi triển khai |
| Phạm vi dài hạn | Xem mục 10 SRS về RAG và chatbot. Đánh giá nhu cầu ứng dụng di động và mô hình cá nhân hóa sau khi có phản hồi thực tế |
