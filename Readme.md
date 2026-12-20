# LumiKids – Nền tảng giáo dục mầm non thông minh tích hợp AI

LumiKids giúp giáo viên thiết kế hoạt động dạy học, tổ chức trò chơi và theo dõi sự phát triển nhận thức của trẻ **3–6 tuổi**. Hệ thống tập trung vào lĩnh vực nhận thức trong Chương trình Giáo dục mầm non. Giáo viên có thể dùng AI để soạn bản nháp, chỉnh sửa nội dung trước khi giao bài và xem kết quả của từng trẻ theo tiêu chí, kỹ năng.

[Trải nghiệm LumiKids](https://lumikids.cv/) · [Đăng nhập](https://lumikids.cv/login) · [Chạy trên máy cá nhân](#cài-đặt-và-khởi-chạy) · [Xem một buổi học mẫu](#thử-luồng-giáo-viên-và-trẻ) · [Đặc tả yêu cầu](system.md)

![Trang chủ LumiKids với thông điệp Học qua chơi, khám phá mỗi ngày](apps/web/public/og/landing.jpg)

## Mục lục

1. [Người dùng và luồng nghiệp vụ](#người-dùng-và-luồng-nghiệp-vụ)
2. [Cài đặt và khởi chạy](#cài-đặt-và-khởi-chạy)
3. [Công nghệ và kiến trúc triển khai](#công-nghệ-và-kiến-trúc-triển-khai)
4. [Cấu trúc mã nguồn](#cấu-trúc-mã-nguồn)
5. [Phát triển và kiểm thử](#phát-triển-và-kiểm-thử)
6. [Cách đặt tên nhánh Git](#cách-đặt-tên-nhánh-git)
7. [Nợ kỹ thuật và kế hoạch xử lý](#nợ-kỹ-thuật-và-kế-hoạch-xử-lý)
8. [Tài liệu bàn giao](#tài-liệu-bàn-giao)

## Người dùng và luồng nghiệp vụ

Ví dụ, với hoạt động **xem giờ**, giáo viên chọn trò chơi, kiểm tra các câu hỏi rồi giao cho trẻ. Trẻ đăng nhập bằng mã và chọn đáp án trên mặt đồng hồ. Khi trẻ hoàn thành, giáo viên có thể mở lại bài giao để xem kết quả.

| Người dùng | Công việc chính | Đặc tả liên quan |
|---|---|---|
| Giáo viên | Quản lý lớp và nhóm trẻ, soạn hoặc nhập giáo án, tạo trò chơi, giao phiên bản cụ thể, theo dõi và nhận xét | FR-1, UC-AI, FR-3, FR-5 |
| Trẻ | Vào bằng mã, chọn bài được giao, chơi, nhận phản hồi và thực hiện lượt chơi lại được phép | FR-1.5, FR-3.5–3.6, FR-5.3 |
| Phụ huynh | Liên kết với lớp, xem báo cáo được chia sẻ và tổ chức hoạt động gia đình | FR-1.8–1.9, FR-4.3–4.4, FR-5.5 |
| Quản trị | Quản lý tài khoản, danh mục, học liệu, cấu hình, theo dõi mức sử dụng AI và hỗ trợ | FR-1.4, FR-1.6–1.7 |

### Từ hoạt động dạy học đến hồ sơ năng lực

1. **Thiết kế hoạt động.** Giáo viên xác định độ tuổi, chủ đề và mục tiêu. Giáo viên có thể tự soạn hoặc dùng AI để tạo [bản nháp giáo án](docs/LESSON_PLAN_AI.md) và [nội dung trò chơi](docs/GAME_GENERATION.md).
2. **Duyệt và giao bài.** Hệ thống kiểm tra cấu trúc nội dung theo [luật từng loại trò chơi](docs/GAME_CONTENT.md). Giáo viên xem trước và chọn phiên bản sẽ giao cho lớp hoặc nhóm trẻ.
3. **Ghi nhận tương tác.** Trong mỗi phiên chơi, API kiểm tra dữ liệu trẻ gửi lên, ghi nhận câu trả lời và kết quả theo hoạt động đã giao.
4. **Đánh giá và cá nhân hóa.** Hệ thống tổng hợp bằng chứng theo tiêu chí và kỹ năng trong hồ sơ từng trẻ. Giáo viên đối chiếu với quan sát tại lớp, rà soát nhận xét do AI gợi ý và lựa chọn hoạt động tiếp theo.

[Đặc tả phần mềm](system.md) trình bày yêu cầu chức năng, tiêu chí chấp nhận, quy tắc đánh giá và từ điển dữ liệu. Mục 10 tách riêng định hướng phát triển dài hạn.

## Cài đặt và khởi chạy

**Để chạy toàn bộ hệ thống trên máy mới, dùng Docker Compose.** Web, API và dịch vụ AI chạy trong container. Máy chủ không cần cài riêng Node.js, pnpm hay Python nếu dùng Docker Engine. Nếu cần sửa mã và chạy từng dịch vụ, xem [môi trường phát triển](#phát-triển-và-kiểm-thử).

### 1. Chuẩn bị môi trường

- Linux, Git, Docker Engine đang chạy, Docker Compose v2 trở lên, OpenSSL và curl. Nếu dùng Podman qua lệnh `docker`, cài thêm Python 3 và Compose provider.
- Để trống các cổng `13000`, `14000` và `19010`. Lần build đầu cần Internet để tải image, thư viện, Prisma engine và phông chữ.
- Nếu đã có mã nguồn, mở terminal ở thư mục chứa `package.json` và bỏ qua hai lệnh đầu. Khi nghiệm thu, chọn đúng phiên bản bàn giao và ghi lại SHA.

```bash
git clone --branch dev https://github.com/VietHieuNguyen/LumiKids.git
cd LumiKids
git rev-parse HEAD
docker version
docker compose version
openssl version
curl --version
```

### 2. Khởi động ứng dụng

```bash
./infra/stack/up.sh
```

[Script khởi động](infra/stack/up.sh) tạo `infra/stack/.env` nếu chưa có, kiểm tra cấu hình, build image và khởi động các dịch vụ. Compose áp dụng migration PostgreSQL, khởi tạo bucket riêng trên MinIO và cấp quyền cho ứng dụng. Cuối cùng, script tự kiểm tra kết nối và in đường dẫn đăng nhập.

| Thành phần | Địa chỉ trên máy cá nhân | Kết quả mong đợi |
|---|---|---|
| Web | [Trang đăng nhập](http://127.0.0.1:13000/login) | Hiện giao diện chọn vai trò |
| API | [Cấu hình website](http://127.0.0.1:14000/api/v1/site-settings) | HTTP 200 và dữ liệu JSON |
| MinIO | [Kiểm tra lưu trữ](http://127.0.0.1:19010/minio/health/ready) | HTTP 200 |
| PostgreSQL và FastAPI | Mạng nội bộ Compose | Container ở trạng thái `healthy` |

Dùng đúng `127.0.0.1` khi mở Web vì API kiểm tra nguồn gửi yêu cầu. Để xem trạng thái và chạy lại phép kiểm tra kết nối.

```bash
docker compose -f infra/stack/compose.yaml ps -a
./infra/stack/smoke.sh
```

Khi khởi động thành công, `web`, `api`, `ai`, `postgres` và `minio` đều báo `healthy`. Hai tác vụ `migrate` và `storage-init` chạy một lần và kết thúc với `Exited (0)`. Smoke test còn kiểm tra API gọi được FastAPI và thực hiện ghi, đọc, xóa một tệp tạm trên MinIO.

### 3. Đăng nhập lần đầu

**Cơ sở dữ liệu mới chưa có tài khoản, lớp học hoặc học liệu mẫu.** Chọn cách phù hợp với mục đích sử dụng.

| Mục đích | Cách thực hiện |
|---|---|
| Xem giao diện phụ huynh trên máy cá nhân | Mở [Đăng ký](http://127.0.0.1:13000/register), điền dữ liệu thử và xác minh email. Nếu chưa cấu hình gửi thư, xem mã trong log API của bản local. |
| Xem giáo viên giao bài và trẻ hoàn thành bài | Chạy [kịch bản Playwright](#thử-luồng-giáo-viên-và-trẻ) bên dưới. Kịch bản tự tạo tài khoản và dữ liệu riêng. |
| Tạo tài khoản theo vai trò khi phát triển | Làm theo [hướng dẫn seed](docs/SEED.md) trên database phát triển đã kiểm tra. Chỉ chạy seed với dữ liệu thử. |
| Trải nghiệm website công khai | Dùng tài khoản demo do nhóm bàn giao riêng tại [lumikids.cv/login](https://lumikids.cv/login). |

Trên máy cá nhân, dùng lệnh sau ngay sau khi gửi yêu cầu đăng ký. Chỉ xem mã của tài khoản thử của mình và không chia sẻ đầu ra.

```bash
docker compose -f infra/stack/compose.yaml logs --since 5m api | grep 'Mã xác minh'
```

### Thử luồng giáo viên và trẻ

Để quan sát một hoạt động trọn vẹn, dùng máy có giao diện đồ họa, Node.js 22.12 trở lên thuộc dòng 22, pnpm 10.34.9, Docker và OpenSSL. Dừng Web đang chạy bằng `pnpm dev` và để trống cổng `3415`, `4415`. Chạy từ thư mục gốc.

```bash
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm test:journey --headed
```

[Playwright](qa/journey/classroom.spec.ts) mở hai phiên trình duyệt. Giáo viên giao bài xem giờ, trẻ đăng nhập và trả lời hai câu, sau đó giáo viên tải lại trang để kiểm tra trạng thái hoàn thành. Script dùng PostgreSQL tạm và dọn database này khi kết thúc. Tài khoản tạo trong bài kiểm thử chỉ dùng cho lần chạy đó.

Trên máy không có giao diện, dùng `pnpm test:journey`. Kịch bản dùng nội dung cố định, không cần gọi Gemini. Xem [hướng dẫn kiểm thử](qa/README.md) để mở báo cáo hoặc chạy từng bước.

### Cấu hình tùy chọn và dừng hệ thống

| Nhu cầu | Thao tác |
|---|---|
| Sinh nội dung bằng Gemini | Đặt `GEMINI_API_KEY` trong `infra/stack/.env`. Kiểm tra health chỉ xác nhận dịch vụ AI đang chạy. |
| Gửi email xác minh | Điền `EMAIL_USER` và `EMAIL_PASSWORD` theo [hướng dẫn Compose](infra/stack/README.md). |
| Áp dụng thay đổi khóa AI hoặc email | Chạy `./infra/stack/up.sh --no-build`. |
| Đổi mã nguồn hoặc `NEXT_PUBLIC_API_URL` | Chạy lại `./infra/stack/up.sh` để build lại Web. |
| Kiểm tra khi khởi động lỗi | Chạy `docker compose -f infra/stack/compose.yaml logs --tail 60 migrate storage-init api` trên máy local. Che thông tin nhạy cảm trước khi chia sẻ log. |

Giữ riêng `infra/stack/.env` cùng vòng đời dữ liệu. Nếu mất `CHILD_DATA_KEY`, ứng dụng có thể không đọc được dữ liệu trẻ đã mã hóa. Chỉ dùng dữ liệu giả trên bản HTTP local.

Để dừng ứng dụng và giữ các volume dữ liệu, dừng bộ giám sát trước nếu đã bật, sau đó chạy lệnh bên dưới.

```bash
docker compose -f infra/stack/compose.yaml down
```

## Công nghệ và kiến trúc triển khai

| Thành phần | Công nghệ | Trách nhiệm |
|---|---|---|
| Quản lý dự án | pnpm workspaces, Turborepo | Quản lý thư viện dùng chung và thứ tự build các ứng dụng TypeScript |
| Web | Next.js, React, TypeScript | Giao diện theo vai trò, trình soạn giáo án, trò chơi và báo cáo |
| API | NestJS, Prisma | Xác thực, phân quyền, quản lý lớp, giao bài, tiếp nhận sự kiện và tổng hợp đánh giá |
| Dịch vụ AI | FastAPI, Pydantic, Gemini | Kiểm tra cấu trúc yêu cầu và phản hồi, sinh bản nháp theo ngữ cảnh do API cung cấp |
| Lưu trữ | PostgreSQL 16, MinIO | Lưu dữ liệu nghiệp vụ và học liệu trong bucket riêng |
| Triển khai | GitHub Actions, GHCR, Docker Compose, Nginx, Certbot | Kiểm thử, phát hành image theo phiên bản, định tuyến và phục vụ HTTPS |
| Vận hành | Prometheus, Grafana, Loki, Vector, Alertmanager | Thu thập số liệu, tra cứu log và gửi cảnh báo |

### Sơ đồ triển khai trên VPS

```mermaid
flowchart TB
    User["Trình duyệt của giáo viên, trẻ, phụ huynh và quản trị viên"]
    subgraph VPS["VPS Ubuntu"]
        Nginx["Nginx · HTTPS 443"]
        subgraph App["Docker Compose · lumikids-prod"]
            Web["Next.js"]
            API["NestJS"]
            AI["FastAPI"]
            DB[("PostgreSQL 16")]
            Store[("MinIO")]
            Migrate["Prisma migrate deploy"]
            Init["Khởi tạo bucket và quyền"]
        end
        Nginx -->|"Trang web · 23000"| Web
        Nginx -->|"/api/ · 24000"| API
        Nginx -->|"Học liệu · 29010"| Store
        API -->|Prisma| DB
        API -->|S3| Store
        API -->|"HTTP nội bộ"| AI
        Migrate --> DB
        Init --> Store
    end
    User -->|"lumikids.cv"| Nginx
    User -->|"assets.lumikids.cv · URL có chữ ký"| Nginx
    AI -->|"Khi bật sinh nội dung"| Gemini["Gemini API"]
```

Các cổng `23000`, `24000` và `29010` chỉ phục vụ kết nối từ Nginx trên VPS. Trình duyệt gọi API qua HTTPS. NestJS kiểm tra quyền và dữ liệu nghiệp vụ trước khi gọi FastAPI. Dịch vụ AI không ghi trực tiếp vào PostgreSQL.

**Lưu ý khi hợp nhất mã.** Khi CD được bật, một lần push vào `dev` vượt qua các bước kiểm tra có thể cập nhật trực tiếp [website công khai](https://lumikids.cv/). GitHub gọi môi trường đó là `staging`. Xem [quy trình phát hành](docs/CI_CD_DEPLOYMENT.md) và [hướng dẫn rollback](infra/deploy/README.md) trước khi thay đổi hạ tầng.

## Cấu trúc mã nguồn

```text
LumiKids/
├── apps/
│   ├── web/              Giao diện và trò chơi
│   └── api/              Nghiệp vụ, Prisma schema và migrations
├── services/ai/          Dịch vụ sinh nội dung bằng AI
├── packages/
│   ├── shared/           Kiểu dữ liệu và quy tắc kiểm tra nội dung
│   └── ai-client/        Thư viện TypeScript gọi dịch vụ AI
├── infra/
│   ├── stack/            Chạy toàn bộ hệ thống trên máy cá nhân
│   ├── deploy/           Cấu hình VPS, Nginx và quy trình phát hành
│   ├── monitoring/       Thu số liệu, log và cảnh báo
│   └── backup/           Sao lưu và phục hồi
├── qa/                   Kiểm thử trình duyệt, tích hợp và hiệu năng
├── .github/workflows/    Quy trình kiểm tra và phát hành tự động
├── docs/                 Tài liệu kỹ thuật, tiến độ và nhật ký AI
└── system.md             Đặc tả yêu cầu và thiết kế
```

## Phát triển và kiểm thử

### Chạy từng dịch vụ khi sửa mã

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

Web phát triển sử dụng cổng 3000, API dùng 4000. PostgreSQL được ánh xạ tới cổng 5433 trên máy cá nhân. Chạy AI ở terminal riêng từ gốc repo.

```sh
python3.13 -m venv services/ai/.venv
services/ai/.venv/bin/python -m pip install -r services/ai/requirements-dev.txt
services/ai/.venv/bin/python -m uvicorn app.main:app --app-dir services/ai --port 8000 --reload
```

### Các lệnh kiểm thử

| Mục đích | Lệnh từ gốc repo |
|---|---|
| Build, kiểm tra kiểu và lint | `pnpm build && pnpm typecheck && pnpm lint` |
| Unit API kèm coverage | `pnpm --filter api exec vitest run --coverage` sau build |
| AI sau khi build các package TypeScript | `(cd services/ai && .venv/bin/python -m pytest -q)` |
| Cài trình duyệt kiểm thử | `pnpm exec playwright install chromium` |
| Xem Playwright trên stack đang chạy | `LUMI_STACK=1 pnpm test:ui` |
| Chạy luồng lớp học với DB tạm | `pnpm test:journey --headed` theo [QA](qa/README.md) |
| Kiểm tra tải trên môi trường thử | `pnpm test:load`, sau đó `pnpm test:load compare` theo hướng dẫn QA |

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

## Nợ kỹ thuật và kế hoạch xử lý

| Hạng mục | Rủi ro | Cách xử lý và điều kiện hoàn tất |
|---|---|---|
| Triển khai trên một VPS | Có thể gián đoạn khi tạo lại container. Rollback ứng dụng không khôi phục dữ liệu. | Dùng migration tương thích ngược, giữ bản phát hành trước và diễn tập phục hồi PostgreSQL, MinIO từ bản sao ngoài máy. Đối chiếu dữ liệu sau phục hồi. |
| Giám sát cùng máy với ứng dụng | Khi VPS mất kết nối, cảnh báo nội bộ có thể không gửi được. | Bổ sung phép đo từ bên ngoài, kiểm tra thông báo sự cố và phục hồi, lưu đủ cửa sổ đo uptime theo SRS. |
| Dữ liệu và quyền truy cập | Có thể bỏ sót trường hợp truy cập chéo lớp hoặc gia đình. | Bổ sung ca bị từ chối theo từng vai trò và chạy lại trên CI khi thay đổi phân quyền. |
| Hiệu năng khi cả lớp bắt đầu cùng lúc | Độ trễ khi nhiều phiên khởi động đồng thời có thể cao hơn tải ổn định. | Đo riêng hai kịch bản bằng k6 với dữ liệu lớp đại diện, so sánh p95 và tỷ lệ lỗi trước và sau tối ưu. |
| Chất lượng đầu ra AI | Nội dung đúng cấu trúc vẫn có thể chưa phù hợp độ tuổi hoặc mục tiêu. | Đối chiếu schema Python và TypeScript, kiểm tra trên bộ đầu vào cố định và ghi nhận đánh giá của giáo viên trước khi thay mô hình. |

## Tài liệu bàn giao

| Nội dung cần tra cứu | Tài liệu |
|---|---|
| Yêu cầu, thiết kế và nghiệp vụ | [SRS và sơ đồ](system.md) · [Nội dung trò chơi](docs/GAME_CONTENT.md) · [Giáo án](docs/LESSON_PLAN_AI.md) |
| Cấu hình theo thành phần | [Web](apps/web/README.md) · [API](apps/api/README.md) · [AI](services/ai/README.md) · [Công cụ và tài khoản](docs/CONG_CU_LUMIKIDS.md) |
| Kiểm thử và đánh giá | [Hướng dẫn QA](qa/README.md) · [Kết quả kiểm thử local](docs/ke-hoach-chuong-6/CHUONG_6_KET_QUA_LOCAL.md) · [GitHub Actions](https://github.com/VietHieuNguyen/LumiKids/actions) |
| Cài đặt và vận hành | [Docker Compose](infra/stack/README.md) · [VPS](infra/deploy/README.md) · [Giám sát](infra/monitoring/README.md) · [Sao lưu](infra/backup/README.md) |
| Quản lý dự án | [Tiến độ](docs/progress/README.md) · [Nhật ký AI](docs/ai-usage/AI_USAGE_LOG.md) · [Đối chiếu rubric](docs/progress/RUBRIC_CHECKLIST.md) |
