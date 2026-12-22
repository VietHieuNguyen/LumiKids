# Nhật ký sử dụng AI · LumiKids

**Phạm vi** — Các lượt dùng Codex từ 15 đến 22/12/2026 theo giờ Việt Nam, gồm rà soát rubric, kiểm thử, Docker, bảo mật, hiệu năng, giám sát, backup và tài liệu. Nhật ký tổng hợp hội thoại, Git và GitHub Actions. Các phiên khác trong học kỳ chưa được kiểm kê. Sinh viên cần đối chiếu trước khi nộp.

[Đợt cập nhật gần nhất](#ci-staging) · [Công cụ và tài khoản](../CONG_CU_LUMIKIDS.md) · [Mẫu ghi lần tiếp theo](#mẫu-bổ-sung)

**Nguồn** — [Rubric TC2.3](../Rubric.md#L110) · [Báo cáo tuần](../progress/2026-W51.md) · [Lịch sử dev](https://github.com/VietHieuNguyen/LumiKids/commits/dev/) · Phụ lục riêng `LumiKids-evidence/2026-12-15_16-Codex.md` bên cạnh thư mục repo. Mã T01–T11 chỉ các lượt trao đổi trong phụ lục.

Công cụ hỗ trợ là Codex. Graphify hỗ trợ tìm quan hệ trong mã nguồn. SonarQube, Vitest, Playwright, Pytest và GitHub Actions cung cấp kết quả kiểm chứng. Gemini trong sản phẩm là một thành phần nghiệp vụ riêng. Không suy luận công cụ sinh mã từ tên tác giả Git.

## Nhật ký theo nhiệm vụ

| Ngày và lượt | Prompt chính, trích hoặc tóm tắt | Đầu ra của Codex | Phần sinh viên thực hiện hoặc quyết định trong hội thoại | Minh chứng |
|---|---|---|---|---|
| 15/12 · T01–T03 | Đọc rubric, đánh giá hiện trạng và lập kế hoạch Mức 5 | Đối chiếu SRS, test, Git và rubric. Đề xuất công cụ, ước tính điểm theo giả định | Xác nhận đã có SRS, GitHub, Vitest. Đặt mục tiêu Mức 5, đề xuất Playwright có UI | [SRS](../../system.md), [rubric](../Rubric.md). Chưa có chấm điểm chính thức |
| 15/12 · T04 | “giờ trước mắt bổ sung các công nghệ bạn có thể trước đi” | Viết mẫu GitHub, thiết lập Ruff, Gitleaks, workflow CI, Playwright và k6. Sửa hai lỗi lint giao diện | Bổ sung file khảo sát và yêu cầu thực hiện. Chưa có căn cứ ghi nhận sinh viên tự sửa các file trên | [PR #38](https://github.com/VietHieuNguyen/LumiKids/pull/38), nhóm commit A. Bản CI đầu lỗi ở hai job |
| 15/12 · T05–T07 | “commit đi chi nhỏ đi” | Tách một commit local thành 10 commit theo chức năng, kiểm tra hai cây Git giống nhau | Yêu cầu chia nhỏ và kiểm tra tên nhánh | Nhóm A. Commit tạm `d9f9f2d` trong hội thoại đã được thay thế, không dùng làm bằng chứng trên dev |
| 15/12 · T08 | Người dùng báo hai job lỗi sau khi push, yêu cầu sửa CI và mở rộng Playwright | Tái hiện lỗi trong môi trường sạch, sửa job AI, đổi runner, viết test lớp học và cấu hình SonarQube | Tự báo đã push và phát hiện hai job đỏ. Chọn ưu tiên CI, SonarQube và Playwright, hoãn Cloudflare, đồng ý mở PR vào dev | [PR #39](https://github.com/VietHieuNguyen/LumiKids/pull/39), nhóm B, [CI sau sửa](https://github.com/VietHieuNguyen/LumiKids/actions/runs/49596431699) |
| 16/12 · T08 | Tiếp tục hoàn thiện Playwright và SonarQube | Mở rộng 3 trình duyệt × 3 kích thước, sửa cảnh báo tĩnh, thiết lập quét Community trên runner | Tiếp tục phạm vi đã chọn tại T08. Chưa có đoạn mã sinh viên tự sửa được xác nhận | [PR #40](https://github.com/VietHieuNguyen/LumiKids/pull/40), nhóm C, [CI dev](https://github.com/VietHieuNguyen/LumiKids/actions/runs/49597499655) |
| 16/12 · T09–T10 | Phân biệt Graphify và SonarQube, kiểm tra tiến độ | Giải thích mục đích từng công cụ, kiểm tra GitHub Actions và dịch vụ local | Yêu cầu đối chiếu giá trị minh chứng theo rubric | Không đổi mã sản phẩm. [Run #40](https://github.com/VietHieuNguyen/LumiKids/actions/runs/49597393282) có artifact sonar-metrics và quality-reports |
| 16/12 · T11 | “Thêm quản lí tiến độ được không, ghi AI usage log lại cho tôi” | Tạo 4 mốc, 10 issue, báo cáo tuần, mẫu theo dõi, nhật ký và phụ lục | Chọn GitHub Milestones và Issues, giữ báo cáo và nhật ký ở máy local | [Milestones](https://github.com/VietHieuNguyen/LumiKids/milestones), [bảng theo dõi](../progress/README.md). Tại T11 còn ở local. Sau đó đã tích hợp qua PR #51, chưa có xác nhận gửi GVHD |

### Các nhiệm vụ tiếp sau T11 · 16/12/2026

Bảng này tóm tắt hội thoại tiếp theo và lịch sử Git. Phụ lục T01–T11 chỉ bao phủ phần trước. Các quyết định của sinh viên được ghi riêng với phần mã và tài liệu do Codex viết.

| Nhiệm vụ và prompt chính | Codex thực hiện | Sinh viên quyết định hoặc cung cấp | Bằng chứng và giới hạn |
|---|---|---|---|
| D1 · “hiện có gì chưa push”, “push đi” | Kiểm tra thay đổi, chia commit, đẩy nhánh hồ sơ tiến độ | Yêu cầu push cả phần đang có trong workspace | [PR #51](https://github.com/VietHieuNguyen/LumiKids/pull/51) vào dev tại `bd8a1c6`. Hai commit hồ sơ do Codex soạn là `c5a8358` và `06957a7` |
| D2 · Có cần Keycloak, đóng gói có tăng tốc CD, phản biện lựa chọn Docker nếu sáu tháng sau thất bại | Giải thích trách nhiệm vận hành, systemd, managed services, nguy cơ thiếu RAM, mất VPS, rollback khi đổi schema và cách thiết kế benchmark | Chọn Docker trên VPS, xác nhận chưa benchmark, đề xuất giảm worker hoặc tăng swap khi thiếu RAM | [Quyết định tuần](../progress/2026-W51.md). Chưa thay cơ chế xác thực hay chạy benchmark. Chưa có bằng chứng tăng tốc |
| D3 · “Triển khai như tôi và bạn vừa trao đổi đi” | Viết Dockerfile, Compose, khởi tạo secret và bucket, migration, smoke test, Playwright và workflow container | Đồng ý hướng Compose. Chưa ghi nhận dòng mã sinh viên tự sửa hoặc xác nhận đã review | #44, nhóm D bên dưới. Đã chạy local bằng Podman. Chưa triển khai VPS |
| D4 · “Update readme + AI Usage log” và checklist theo rubric | Đọc mục 3–8, đếm FR, UC, AC, kiểm tra Git, lịch sử CI, đếm phản hồi XLSX cục bộ và viết tài liệu | Yêu cầu báo cáo phần trăm và tiến độ. Chưa xác nhận đánh giá của GVHD | `0af723c` và [bảng đo](../progress/RUBRIC_CHECKLIST.md). Nhật ký này được cập nhật ở commit tài liệu riêng. Chỉ đưa thống kê tổng hợp vào repo |

### Kiểm tra đầu ra #44

- [x] Codex đã đối chiếu hướng dẫn standalone trong bộ tài liệu Next.js cài cùng dự án, kiểm tra quy tắc HTTPS của API và giữ cấu hình thử nghiệm riêng. File môi trường sinh ở máy cá nhân có quyền 600 và được Git bỏ qua.
- [x] Đã kiểm tra 56 migration trên DB trống, chạy lại không còn migration chờ, 5 dịch vụ healthy. Smoke test gọi FastAPI và ghi, đọc, xóa object tạm dưới quyền API. Chromium đạt 6/6 ca đăng nhập. [Lệnh tái kiểm tra](../../infra/stack/README.md).
- [ ] Sinh viên đối chiếu diff, ghi thay đổi tự làm và lý do giữ hoặc bỏ. Xác minh giấy phép của tài sản, thư viện và nguồn tham khảo. Lưu bằng chứng CI cho cùng SHA.
- [ ] Thử giải thích cách Next.js nhận URL lúc build, điều kiện API khởi động, giới hạn quyền MinIO, vòng đời khóa mã hóa và lý do Playwright bỏ webServer khi kiểm tra stack. Đây là câu hỏi ôn tập, chưa phải kết quả vấn đáp.

**Hai lỗi đóng gói do Codex tự phát hiện khi build local**

| Hiện tượng | Nguyên nhân và xử lý | Kiểm chứng |
|---|---|---|
| Podman báo không có mục khớp khi COPY packages | Quy tắc lọc build context loại thư mục cha. Chuyển sang sao chép riêng manifest, tsconfig và src của từng package | Hai package đã biên dịch, NestJS khởi động |
| Next.js báo thiếu năm tệp JSON mẫu trò chơi | Dockerfile chưa đưa thư mục examples/game-content vào bước build Web. Mở đúng phạm vi trong .dockerignore và sao chép vào web-build | Web build thành công, mở được trang đăng nhập và chạy Playwright |

Hai bản nháp lỗi chưa có commit riêng. `e5dc232` chứa phiên bản đã sửa. Không tính hai trường hợp này vào số lỗi sinh viên tự phát hiện.

### Đối chiếu mã do Codex viết

| Nhóm | Commit | Phạm vi |
|---|---|---|
| A | `a16c1f4`, `89679b8` | Mẫu issue, PR và quy tắc bỏ qua file khảo sát |
| A | `45223ff`, `79b5f00` | Hạn yêu cầu chơi lại và phân trang lịch sử AI |
| A | `d93e20f`, `71c1e70` | Ruff và ngoại lệ Gitleaks cho dữ liệu mẫu đã đối chiếu |
| A | `ddb0b35`, `c9c531a`, `7d9957f`, `c9243d6` | Playwright, k6, CI và tài liệu QA |
| B | `d5f0734`, `d6b4e8a`, `0a97562` | Khắc phục CI, test giao bài với PostgreSQL tạm và cấu hình SonarQube |
| C | `1facb76`, `a1adf35` | Giữ phản hồi chung khi khôi phục mật khẩu và chỉ định thứ tự sắp xếp |
| C | `c019731`, `9632723`, `03b5cdb` | Kiểm tra trình duyệt, job Community và hướng dẫn vận hành |
| D | `e5dc232` | [.dockerignore](../../.dockerignore), [Node Dockerfile](../../infra/stack/node.Dockerfile), [AI Dockerfile](../../infra/stack/ai.Dockerfile), bật standalone riêng cho bản đóng gói trong [next.config.ts](../../apps/web/next.config.ts) |
| D | `8af311a` | [Compose](../../infra/stack/compose.yaml#L17) gồm database, migrate, bucket, AI, API, Web và các script [init](../../infra/stack/init.sh), [up](../../infra/stack/up.sh), [smoke](../../infra/stack/smoke.sh) |
| D | `71e6816` | [LUMI_STACK](../../playwright.config.ts#L5), tắt webServer khi thử container, [workflow](../../.github/workflows/stack.yml) và [hướng dẫn](../../infra/stack/README.md) |

Dùng `git show <SHA>` để mở diff. Các thay đổi có sẵn ở `assessment-note-body.tsx`, file test liên quan, thư mục `qa/lumikids-review` và các dòng riêng của người dùng trong `.gitignore` không được quy cho Codex trong bảng này.

## Hai sự cố CI có bằng chứng

Cả hai sự cố cùng xuất hiện trong [lần chạy lỗi](https://github.com/VietHieuNguyen/LumiKids/actions/runs/49593317239) và cùng được sửa trong [d5f0734](https://github.com/VietHieuNguyen/LumiKids/commit/d5f0734). Sinh viên báo hai job thất bại. Codex đọc log, xác định nguyên nhân và viết bản sửa. Việc công nhận hai trường hợp này theo tiêu chí “tự phát hiện” cần dựa trên giải trình của sinh viên.

| Sự cố | Nguyên nhân trong phần AI tạo | Sửa và kiểm chứng |
|---|---|---|
| Job AI lỗi ở Pytest | Workflow chỉ cài Python. Test sinh game gọi Node để đọc schema trong dist của shared và ai-client. Bản local trước đó đã có dist nên bỏ sót phụ thuộc | Cài Node và pnpm, build hai package trước Pytest. Tái hiện bằng Python 3.13 trong thư mục sạch, sau sửa đạt 53 test và job AI xanh |
| Job ứng dụng dừng trước khi chạy Playwright | Workflow dùng ubuntu-latest. Runner chuyển sang Ubuntu 26.04 mà Playwright 1.56.1 chưa hỗ trợ cài Chromium | Cố định Ubuntu 24.04 và dùng Chrome có sẵn. Sau đó mở rộng Edge và Firefox. GitHub ghi nhận 18 lượt đăng nhập cùng 1 luồng giao bài thành công |

**Chưa đủ cơ sở xác nhận 5 lỗi AI do sinh viên tự phát hiện.** Không đếm các cảnh báo SonarQube là lỗi AI nếu chưa xác minh nguồn gốc. Không dùng bản chat để suy ra sinh viên tự viết đoạn mã chưa đối chiếu.

## 19/12 · Chuẩn bị CD và Nginx

**Prompt** — Sinh viên hỏi về ngân sách VPS khoảng 8 USD/tháng, DNS, định tuyến /admin và /login, sau đó yêu cầu “Làm tiếp cho tôi”. Codex đề xuất dùng một origin cho Web và API, tách assets để giữ URL ký. Chưa có căn cứ xác nhận sinh viên đã tự sửa hoặc duyệt từng thay đổi.

| Bằng chứng | Đầu ra, lỗi và cách kiểm tra của Codex |
|---|---|
| [Run đầu](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50465039388), `0ad4216` | Script có quyền thực thi tại máy nhưng Git lưu 100644. Codex sửa mode sang 100755 và kiểm tra [run Docker](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50465091351) thành công |
| `95f4201` | Gitleaks nhận nhầm tham chiếu biến môi trường. Đã đọc dòng 16 của smoke.sh tại commit gốc, giới hạn ngoại lệ đúng biểu thức và đường dẫn rồi quét lại lịch sử |
| `ac7ab03`, `cafdba6` | Codex tạo [bộ triển khai](../../infra/deploy/README.md), [CI](../../.github/workflows/ci.yml), kiểm thử cấu hình và phục hồi. [Báo cáo tuần](../progress/2026-W51.md) phân biệt phép thử local với staging |

Lần chạy tiếp theo quét thêm nhánh test/gameplay/offline-catalog-and-performance. Codex tính lại SHA-256 của file test tại commit tương ứng, đối chiếu đủ 16 cảnh báo ở hai registry. [Ngoại lệ lịch sử](../../.gitleaksignore) chỉ ghi fingerprint tại `861ca683` và `4f671e42`, không loại cả thư mục khỏi lần quét sau.

Các sự cố do Codex phát hiện, chưa ghi nhận vào chỉ tiêu sinh viên tự phát hiện. Sinh viên cần tự kiểm tra điều kiện publish, quyền SSH, sự khác nhau giữa rollback image với phục hồi dữ liệu và quyền truy cập object qua Nginx.

## Quy trình rà soát mỗi lần dùng AI

- [ ] Trước khi gửi prompt, loại thông tin trẻ, dữ liệu khảo sát có thể nhận dạng, token và cấu hình bí mật.
- [ ] Ghi công cụ, prompt, mục tiêu, FR/AC hoặc issue. Đánh dấu file và đoạn do AI tạo.
- [ ] Sinh viên đọc diff, ghi phần giữ, bỏ hoặc tự sửa, lý do và phương án thay thế. Gắn SHA hoặc dòng mã.
- [ ] Kiểm tra tài liệu chính thức, nguồn mã, giấy phép thư viện và tài sản liên quan. Lưu đường dẫn cùng kết luận.
- [ ] Chạy test phù hợp, gồm ca lỗi và trường hợp biên. Lưu kết quả, CI, báo cáo và người kiểm tra.
- [ ] Tự giải thích tối thiểu 5 vị trí ngẫu nhiên về mục đích, phụ thuộc, cách kiểm chứng và ảnh hưởng nếu bỏ.

Đây là checklist cho lần rà soát, không tự xác nhận các bước đã hoàn tất. Tài liệu tham khảo cho đợt này gồm [Playwright CI](https://playwright.dev/docs/ci), [runner Ubuntu 24.04](https://github.com/actions/runner-images/blob/main/images/ubuntu/Ubuntu2404-Readme.md) và [SonarQube Scan Action](https://github.com/SonarSource/sonarqube-scan-action).

## 19/12/2026 · Bảo mật và tải API sau khi cập nhật dev

Sinh viên xác nhận đã nộp hồ sơ Bước 3 bên ngoài repo và đồng ý triển khai ưu tiên bảo mật, hiệu năng sau audit. Codex viết thay đổi và test trên nhánh `fix/ai-privacy-and-load`. Chưa ghi nhận sinh viên tự sửa hoặc duyệt diff ở lượt này.

| Phạm vi | Thay đổi do Codex thực hiện | Minh chứng và giới hạn |
|---|---|---|
| BR-08, KPI-07 | `c4a0208`, `c170402`, `16f76b8` dùng chung PromptRoster và redactIdentifiers cho game, soạn và viết lại giáo án. Codex sửa lỗi thiếu import PrismaModule sau khi test HTTP thất bại. | [9 đầu vào giả](../../apps/api/test/prompt-privacy.fixtures.ts) × 3 luồng. Cả 27 payload mock khớp trường kỳ vọng. Chưa kiểm tra AI thật, tên một từ và tên ngoài danh sách lớp. |
| Mã hóa trẻ | `86d02c6` bổ sung mã hóa cho set, createManyAndReturn và updateManyAndReturn trong PrismaService | [Test PostgreSQL](../../apps/api/test/classrooms.integration.ts) tái hiện bản ghi rõ trên DB tạm trước sửa, kiểm tra tiền tố và giải mã sau sửa. Chưa kiểm kê DB đang dùng. |
| Phiên đăng nhập | `bfb9b72` gộp kiểm tra phiên và quyền tài khoản trong UsersService | [Test phiên](../../apps/api/test/auth-sessions.integration.ts) kiểm tra phiên đã thu hồi, hết hạn và sai chủ sở hữu. |
| LOAD-02 | `0bf8995` thêm chế độ --teacher-load | [Ba lượt đo](../../qa/performance/results/2026-12-19/README.md). Một trong hai lượt sau sửa vượt ngưỡng tăng 20%. |

Codex chạy lại API local với 826 unit, 106 HTTP và 177 integration đều qua. TypeScript qua, Oxlint còn 9 cảnh báo. PostgreSQL dùng container tạm. Không suy rộng các số này cho CI hay production.

## 19/12/2026 · Giám sát sau đóng gói

Sinh viên yêu cầu tiếp tục triển khai sau đợt bảo mật và hiệu năng. Codex viết [stack giám sát](../../infra/monitoring/README.md) tại `764d9a7` và kiểm thử tự động tại `fb7cf77`. Chưa có xác nhận sinh viên tự sửa hay duyệt diff.

- Codex chạy trên Linux với Podman và Docker Compose. Cả năm probe thành công, PostgreSQL chỉ kiểm tra TCP. Grafana trả về dashboard và datasource. Prometheus trả số liệu CPU và RAM. Trước khi thêm Loki và Vector, năm container dùng khoảng 141 MB ở một lần đo với giới hạn cộng dồn 704 MiB.
- Codex phát hiện log báo thiếu thư mục provisioning khi mount cả thư mục Grafana, sau đó chỉ mount dashboards và datasources. Không tính đây là lỗi sinh viên tự tìm.
- `./check.sh --fresh` qua, gồm năm quy tắc với dữ liệu giả. `python3 test-webhook.py` nhận LumiTest HTTP 200 trên loopback. Tại thời điểm thử local, chưa chạy workflow trên GitHub, gửi ra kênh thật hay đo uptime VPS. TC2.6 còn thiếu log tập trung và minh chứng vận hành thực tế.

## 19/12/2026 · Log tập trung cho TC2.6

Sinh viên yêu cầu tiếp tục sau monitoring. Codex chọn lưu các trường giới hạn để giảm nguy cơ chuyển định danh vào Grafana, viết cấu hình Loki, Vector, Nginx, trình đọc log và unit systemd tại `7b7102c`. Codex bổ sung kiểm thử và bước CI ở `270be68`. Chưa ghi nhận sinh viên tự sửa hoặc duyệt diff.

- [Bài thử local](../../infra/monitoring/test-logs.py) dùng Nginx tạm, 5 sự kiện giả và một container in WARNING. Loki trả về đủ ba nhóm tuyến HTTP, các mức lỗi theo dịch vụ và cảnh báo từ trình đọc. Không thấy email giả trong kết quả truy vấn đã kiểm tra.
- Codex chạy check.sh --fresh, nginx-test.sh, deploy/check.sh và systemd-analyze verify thành công. Grafana có panel nhật ký. Một mẫu podman stats ghi nhận khoảng 221 MB cho bảy container. Tại thời điểm thử local, chưa đo tải dài hạn, cài unit trên VPS hoặc chạy GitHub Actions. Xem [giới hạn thu log](../../infra/monitoring/README.md).

## 19/12/2026 · PR #55 và diễn tập backup #47

Sinh viên yêu cầu fetch, sửa conflict và push nhánh nguồn [PR #55](https://github.com/VietHieuNguyen/LumiKids/pull/55), giữ quyết định merge. Codex xử lý bốn file ở `83ca607`, giữ cả hai cấu hình k6 và kiểm tra thời hạn phiên bằng đồng hồ PostgreSQL. TypeScript, 830 unit, 106 HTTP và 189 integration qua ở lần kiểm tra local.

Codex sửa quyền thực thi hai script monitoring ở `fef105e`, tính lại SHA-256 để đối chiếu 38 phát hiện Gitleaks với tệp mã nguồn hoặc snapshot runtime trước khi thêm ngoại lệ chính xác tại `63bb403`. Codex tái hiện curl 56 và kiểm tra lại chờ HTTP có giới hạn ở `f6b2ed1`. Các commit này thuộc nhánh nguồn PR #55.

Trên nhánh riêng cho #47, Codex viết `9302bfa` và `5152503` để sao lưu mã hóa, đặt lịch và kiểm tra khôi phục trên container tạm. [Biên bản và giới hạn](../../infra/backup/README.md). Chưa có xác nhận sinh viên tự sửa, duyệt diff hoặc cài timer trên VPS. Các lỗi CI do Codex phân tích không tính vào số lỗi AI do sinh viên tự phát hiện.

Sau khi đồng bộ với dev `20f3fa6`, Codex tái hiện trường hợp bucket vẫn tồn tại nhưng thiếu tệp ACTIVE. Script đã công bố bản sao thiếu tệp vì chỉ kiểm tra các object MinIO liệt kê. Codex bổ sung đối chiếu với GameAsset trước khi công bố và test hồi quy trong `infra/backup/test.sh`. Bài thử phục hồi lại qua trên dữ liệu giả. Hai nguồn vẫn được đọc tuần tự, cần kiểm soát ghi trong cửa sổ sao lưu.

## Đối chiếu sau merge và cập nhật tài liệu

Ngày 19/12/2026 · Công cụ hỗ trợ là Codex và Graphify. Mốc đối chiếu mã nguồn là `dev@4feacdd`. Các liên kết CI dưới đây xác nhận kết quả của từng commit được ghi, chưa bao gồm đợt chỉnh tài liệu này.

| Yêu cầu và quyết định của sinh viên | Phần Codex thực hiện | Minh chứng và giới hạn |
|---|---|---|
| Sửa conflict #55, push nhánh nguồn và để sinh viên tự merge | Kết hợp kiểm tra phiên và hai chế độ k6, sửa quyền chạy script, xác minh cảnh báo Gitleaks và chờ HTTP sẵn sàng | [PR #55](https://github.com/VietHieuNguyen/LumiKids/pull/55) vào dev ở `20f3fa6`. [CI sau merge](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50476001858) qua bốn job kiểm tra |
| Tiếp tục #47, push nhánh riêng và mở PR vào dev. Sinh viên yêu cầu PR dùng tiếng Anh và báo đã tự merge | Viết script, kiểm thử, tài liệu backup, sửa lỗi thiếu tệp ACTIVE ở `d1d78ed`. Đổi tiêu đề và mô tả PR sang tiếng Anh | [PR #56](https://github.com/VietHieuNguyen/LumiKids/pull/56) vào dev ở `4feacdd`. [Runner Docker](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50476960962) qua kiểm tra monitoring, webhook giả, log và phục hồi. [CI sau merge](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50477089860) qua secrets, ai, application và SonarQube. Publish và staging bị bỏ qua |
| “các công nghệ dùng như thế nào” và “ghi ra 1 file md cho tôi đi” | Kiểm tra địa chỉ local, phân biệt dịch vụ dev và Docker, viết [bảng tra cứu](../CONG_CU_LUMIKIDS.md) với tên biến cấu hình | Tám địa chỉ trả HTTP 200 sau chuyển hướng khi kiểm tra. Chưa xác minh đăng nhập bằng mật khẩu hiện tại |
| “update lại các readme + ai usage log” | Cập nhật [tổng quan](../../Readme.md), hướng dẫn Web, API, AI, [QA](../../qa/README.md), hạ tầng và [tiến độ](../progress/README.md). Sửa cách đếm 114 AC và 129 điều kiện, tách kết quả tải ổn định và khởi động đồng loạt | Đối chiếu với [báo cáo Chương 6](../ke-hoach-chuong-6/CHUONG_6_KET_QUA_LOCAL.md), cấu hình workflow và script. Không chạy lại benchmark trong lượt viết tài liệu |

**Phần sinh viên cần bổ sung khi rà soát** — Ghi các đoạn đã tự sửa, giữ hoặc bỏ, lý do và commit tương ứng. Yêu cầu đổi ngôn ngữ PR và thao tác merge là quyết định của sinh viên. Chưa có bằng chứng để tính các lỗi kỹ thuật Codex tìm thấy vào số lỗi AI do sinh viên tự phát hiện.

## 19/12/2026 · Quy ước nhánh và kế hoạch sau PR #56

Sinh viên yêu cầu tách nhánh, commit tài liệu và bổ sung cách đặt tên theo module bên cạnh cách đặt tên ngắn. Codex tạo nhánh `docs/project/update-guides` từ `dev@4feacdd`, ghi [hai cách đặt tên](../../Readme.md#cách-đặt-tên-nhánh-git) và [bốn phase đề xuất](../progress/README.md#các-phase-tiếp-theo). Các mốc staging, vận hành và UAT là mục tiêu cần kiểm chứng.

## Mẫu bổ sung

| Ngày, công cụ, issue | Prompt đã làm sạch | File và đoạn AI tạo | Phần sinh viên giữ, sửa hoặc bỏ và lý do | Lỗi do ai phát hiện, nguyên nhân | Commit sửa, test, kết quả và người kiểm tra |
|---|---|---|---|---|---|
| | | | | | |

## 19/12/2026 · Kiểm tra kiểu dữ liệu trên CI sau khi hợp nhất tài liệu

Sinh viên yêu cầu xử lý CI, chuẩn bị triển khai khi chưa có VPS và tự hợp nhất PR. Codex phân tích [lần chạy lỗi](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50480757302), viết kiểm tra và tách lệnh build, typecheck của ứng dụng khỏi các bước biên dịch thư viện do Turbo điều phối. Các lệnh chạy riêng Web và API vẫn chuẩn bị thư viện trước.

- [Kiểm tra kế hoạch Turbo](../../qa/workspace-build.test.mjs) phát hiện cả hai lệnh cũ biên dịch lại thư viện dùng chung. Sau sửa đạt 2/2. Việc ghi đồng thời vào dist là giả thuyết giải thích lỗi thiếu kiểu, chưa tái hiện chính xác thời điểm đọc file trên runner.
- Codex kiểm tra trên bản sao sạch, cài theo lockfile. Build đạt 4/4 tác vụ, typecheck đạt 6/6 cả lần đầu và khi chạy lại với --force. Kiểm tra cấu hình triển khai, mô phỏng rollback và kiểm tra cú pháp Nginx đạt tại máy phát triển. Chưa triển khai VPS. Sinh viên cần đối chiếu thay đổi và kết quả trên GitHub trước khi hợp nhất.

## 20–21/12/2026 · Triển khai, giám sát và tối ưu CI/CD

| Nội dung | Quyết định của sinh viên | Phần Codex hỗ trợ | Kiểm tra và giới hạn |
|---|---|---|---|
| Đưa ứng dụng lên VPS | Chọn VPS Ubuntu, tên miền, Docker Compose, DNS Cloudflare và HTTPS. Sinh viên thao tác quản trị VPS, DNS và GitHub theo hướng dẫn | Hướng dẫn cấu hình SSH, Nginx, Certbot, phát hành theo SHA và kiểm tra kết nối | [Deployment ngày 20/12](../CI_CD_DEPLOYMENT.md) thành công trong 17 phút. Sinh viên yêu cầu bật lại CD cho dev |
| Theo dõi dịch vụ | Chọn truy cập Grafana qua SSH và chỉ cho chủ bot xem menu Telegram | Chuẩn bị đường hầm SSH, kiểm tra dịch vụ giám sát, thiết lập cảnh báo và quy trình phục hồi ứng dụng trên VPS | Đã kiểm tra cấu hình và dịch vụ chạy. Cần diễn tập nhận cảnh báo, phục hồi và xác minh backup ngoài máy. Các file bot và autoheal nằm ngoài PR #62 |
| Giảm thời gian triển khai | Yêu cầu giữ các kiểm tra, tách nhánh, mở PR tiếng Anh và tự quyết định merge | Codex phân tích log, tách dependency Prisma (`2a1607c`), sửa workflow và Bake (`0148f77`), viết cách đo (`4da9e08`) | [PR #62](https://github.com/VietHieuNguyen/LumiKids/pull/62) chưa merge tại thời điểm ghi. Image migration local giảm từ 2,41 GB còn 537 MB. PostgreSQL tạm áp dụng 56 migration và chạy lại không còn migration chờ |
| Đồng bộ tài liệu | Yêu cầu cập nhật CI/CD, deployment và các tài liệu liên quan | Codex đối chiếu GitHub Actions, trạng thái VPS, README, tài liệu kiểm thử và checklist. Tách lần chạy PR khỏi lịch sử CD | Số liệu chốt ngày 21/12. Sinh viên cần rà lại nội dung và bổ sung kết quả sau merge |

**Lỗi phát hiện khi kiểm tra mã do AI tạo.** [Job container đầu tiên](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50652987377/job/156298517580) trả mã 126. Codex đã thử chạy script trên máy nhưng chưa kiểm tra quyền được Git lưu. Hai script Bake có mode 100644 sau checkout. Codex sửa thành 100755 tại `15a0e96` và kiểm tra lại [CI](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50653065036) cùng [container](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50653065018). Sự cố này do runner phát hiện và Codex xử lý. Chưa tính vào số lỗi sinh viên tự phát hiện ở TC2.3.

**Kiểm soát thông tin nhạy cảm.** Nhật ký chỉ mô tả yêu cầu đã lược bỏ bí mật. Khi khóa hoặc token bị chia sẻ nhầm, thu hồi bản cũ, tạo lại và lưu trên hệ thống đích. Không chép giá trị vào minh chứng. Cần đối chiếu danh sách khóa còn hiệu lực khi bàn giao.

## 21/12/2026 · Triển khai Blue-Green và ghi nhận kết quả

- Nhóm yêu cầu diễn tập trước, đo trên VPS thật, giữ tài khoản vận hành hiện có và tự quyết định merge PR.
- OpenAI Codex hỗ trợ cấu hình Compose, Nginx, kiểm tra sức khỏe, rollback, Telegram, backup và CI. Codex đối chiếu GitHub Deployments với log HTTPS để lập [báo cáo](../progress/2026-12-21-blue-green.md) và [nhật ký triển khai](../CI_CD_DEPLOYMENT.md).
- Điểm cần kiểm tra khi review [PR #68](https://github.com/VietHieuNguyen/LumiKids/pull/68) gồm lỗi static khi đổi phiên bản, giới hạn rollback khi dùng chung dữ liệu và kiểm tra header tại runner sau merge. Lượt đo trên VPS chưa thử gây lỗi. Nhóm cần tự xác nhận cảnh báo nhận được và đối chiếu số liệu trước khi nộp.

## 21/12/2026 · Trang chủ 3D và giám sát Discord

- Yêu cầu của nhóm là thử 3D khi vào trang, giảm chất lượng trước khi chuyển sang ảnh tĩnh và cho hai thành viên xem tình trạng vận hành.
- OpenAI Codex đối chiếu trạng thái trình duyệt, sửa cách xử lý cờ phiên cũ và bổ sung kiểm thử trong [PR 73](https://github.com/VietHieuNguyen/LumiKids/pull/73). Lần sửa trước chưa xử lý hết phần bố cục khi cuộn. Kiểm tra lại bằng Chromium với GPU, SwiftShader, mất ngữ cảnh WebGL và Playwright.
- Nhóm tạo ứng dụng Discord, cấu hình các kênh riêng, nhập token trực tiếp trên VPS và xác nhận tài khoản thứ hai. Codex hỗ trợ mã bot, phân quyền và thử logic menu. Phần Discord ở nhánh riêng và VPS, ngoài phạm vi commit tối ưu CI. Chưa dùng kiểm thử mô phỏng làm bằng chứng tin nhắn thực tế.

<a id="ci-staging"></a>
## 22/12/2026 · Tối ưu thời gian từ commit đến staging

- **Yêu cầu của nhóm.** Đối chiếu sáu chặng TC2.6 và giảm thời gian lên staging. Nhóm chọn mở PR vào dev và tự quyết định merge.
- **Công cụ và phạm vi.** OpenAI Codex đọc thời gian từng job của [run 50964722050](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50964722050). Tại commit `87ce9e8`, Codex chỉnh `.github/workflows/ci.yml` để chia Playwright journey lên ba runner và cập nhật cách gọi pnpm trong `qa/journey/run.mjs`. Mỗi nhóm có báo cáo riêng và chặn phát hành khi thiếu báo cáo hoặc có ca lỗi, bị bỏ qua.
- **Kiểm tra và giới hạn.** Lần chạy đầu trên laptop lỗi vì Node đọc binary pnpm như JavaScript. Launcher đã phân biệt file JS với chương trình thực thi. Build đạt 4/4 tác vụ, actionlint đạt, danh sách ba nhóm có 7, 4 và 4 ca, khớp 15 ca gốc. [Cách đo trước và sau](../CI_CD_DEPLOYMENT.md) phân biệt dự báo với kết quả triển khai thật.
- **Quyết định còn chờ nhóm.** Kiểm tra báo cáo từng nhóm, chi phí runner và đo thời gian trên dev sau merge. Chưa ghi nhận phần mã sinh viên tự sửa trong lượt này. Codex cũng tư vấn Cloudflare Turnstile cho luồng người lớn, chưa tích hợp vào sản phẩm.
- **Kiểm tra bổ sung.** Cả 15 hành trình đạt trên laptop. [Run PR lần đầu](https://github.com/VietHieuNguyen/LumiKids/actions/runs/51113547788) đạt cả ba nhóm journey nhưng UI chỉ đạt 89/90. Trace Edge desktop ghi nhận thao tác mở ghép bóng bắt đầu khi trang còn loading, sau đó cảnh chuyển sang live. Codex cập nhật `qa/e2e/landing-pairing.spec.ts` để đặt giảm chuyển động trên trang và đợi chế độ tĩnh trước khi bấm. Giữ nguyên timeout, số lần retry và thao tác kéo thả. Chạy lặp hai lần trên Edge và Firefox ở ba kích thước, đạt 12/12 lượt local.

## 23/12/2026 · Trang chủ, trò chơi trên màn hình cảm ứng và Turnstile

- Nhóm yêu cầu giữ cảnh 3D, điều chỉnh bố cục trên điện thoại và iPad, chỉ kiểm tra người dùng khi đăng ký phụ huynh hoặc gửi lại mã. Nhóm tự nhập khóa và quyết định merge.
- OpenAI Codex dùng hướng dẫn Impeccable, chỉnh góc nhìn mở đầu, khung chơi, lưới thẻ và nút cảm ứng. Xem [ảnh điện thoại](../qa/mobile/phone.jpg) và [ảnh máy tính bảng](../qa/mobile/tablet.jpg) chụp từ bản build local.
- Codex dùng một trang thử tạm để mở 11 bộ dữ liệu mẫu trong cùng hộp thoại. Trên Chromium ở 320×568, 390×844, 844×390, 768×1024, 834×1194, 1024×768 và 1366×768, không hộp thoại nào tràn ngang. Ở 390×844, độ tràn dọc của trò phân loại giảm từ 415 px xuống 0. Màn hình thấp vẫn có thể cuộn dọc. Dữ liệu mẫu vị trí không có ảnh sư tử và hộp tương ứng. Chưa kiểm tra thiết bị iOS thật hay hoàn thành mọi lượt chơi.
- Codex tích hợp Turnstile theo yêu cầu, thêm kiểm tra hostname, action và token tại API. Bộ test phát hiện thiếu endpoint trả Site Key trong danh sách công khai. Sau khi bổ sung danh sách và test chống lộ Secret Key, 834 test API, 26 test HTTP xác thực, 329 test web và 36 test Playwright Chromium đạt trên máy phát triển.
- Phản hồi Cloudflare được mô phỏng. Nhóm cần làm theo [hướng dẫn bật widget](../../infra/deploy/README.md#bật-cloudflare-turnstile-cho-phụ-huynh) và thử lại với hộp thư kiểm thử sau khi triển khai.
