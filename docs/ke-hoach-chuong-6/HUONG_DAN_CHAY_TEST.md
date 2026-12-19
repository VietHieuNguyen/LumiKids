# Hướng dẫn chạy test và lưu minh chứng Chương 6

Các lệnh dưới là runbook cho đợt tiếp theo. Đợt chuẩn bị mới chỉ chạy smoke 79 ca trong README. Chạy từ `D:\Mobile_dev\TLCN-KLTN\LumiKids`, trừ chỗ ghi khác. Thời gian chuẩn bị còn **10 ngày**.

## 1. Kiểm tra môi trường và tạo Run ID

```powershell
Set-Location D:\Mobile_dev\TLCN-KLTN\LumiKids
git rev-parse HEAD
git status --short
node --version
pnpm --version
$RepoRoot = (Get-Location).Path
$EvidenceRoot = Join-Path $RepoRoot ('output/chuong6-runs/' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
if (Test-Path -LiteralPath $EvidenceRoot) { throw 'Dùng thư mục Run ID mới.' }
New-Item -ItemType Directory -Path $EvidenceRoot | Out-Null
Get-FileHash docs/nguon/LumiKids_SRS.md -Algorithm SHA256
```

Manifest yêu cầu Node ≥22.12, pnpm 10.x, khóa pnpm 10.34.9. Dùng dependency hiện có. Nếu thiếu interpreter/gói/browser, xác định phương án cài trước khi triển khai; không tự đổi version trong lúc đo. Git SHA không bao gồm SRS chưa commit, nên lưu thêm hash và trạng thái working tree. Không xuất `.env`, token hoặc dữ liệu trẻ thật vào log.

Mỗi lệnh lưu: Run ID, câu lệnh, thư mục làm việc, giờ đầu/cuối có timezone, commit, hash SRS, exit code, report, môi trường và mức mock. Ví dụ ghi một lần chạy:

```powershell
$startedAt = Get-Date
pnpm --filter api exec vitest run src/modules/adaptive/domain/adaptive-state.spec.ts `
  --maxWorkers=1 --reporter=default --reporter=json `
  "--outputFile=$EvidenceRoot/adapt.json" *> "$EvidenceRoot/adapt.log"
$runExitCode = $LASTEXITCODE
[ordered]@{
  runId = Split-Path $EvidenceRoot -Leaf
  startedAt = $startedAt.ToString('o')
  finishedAt = (Get-Date).ToString('o')
  commit = (git rev-parse HEAD)
  srsSHA256 = (Get-FileHash docs/nguon/LumiKids_SRS.md -Algorithm SHA256).Hash
  command = 'pnpm --filter api exec vitest run src/modules/adaptive/domain/adaptive-state.spec.ts --maxWorkers=1 --reporter=default --reporter=json --outputFile=<adapt.json>'
  exitCode = $runExitCode
} | ConvertTo-Json | Set-Content -Encoding utf8 "$EvidenceRoot/adapt-run.json"
Get-Content "$EvidenceRoot/adapt.log" -Tail 16
```

Lưu `$LASTEXITCODE` ngay sau lệnh native, trước khi chạy lệnh khác. Chương trình không khởi tạo được là Blocked/Error. Không ghi đè log cũ khi rerun. Mọi mẫu số và số ca lấy từ runner/registry; số dòng `it(` không đếm đúng `it.each`.

## 2. Build, typecheck, lint và package tests

```powershell
pnpm exec turbo run build --force
pnpm exec turbo run typecheck --force
pnpm exec turbo run lint --force
pnpm exec turbo run test --force --filter=!api --output-logs=full
```

Thu log/exit riêng từng lệnh theo mẫu mục 1. `--force` tránh dùng cache khi cần kết quả mới. Không chạy `lint --fix` trong baseline. Script API build shared/client và `prisma generate`; generate không phải áp migration DB. Build web phụ thuộc URL môi trường.

Lệnh package test chạy Web/shared/ai-client. Node web có logic, render tĩnh và source assertions; chưa phải browser E2E. Đếm TAP theo package/lệnh con, không cộng lại các dòng tổng của Turbo. `pnpm test` ở root **không chạy đầy đủ** HTTP, DB integration, browser và pytest.

File `apps/web/tests/assessment-note-body.test.mjs` chưa thấy được gọi trong script tổng. Có thể chạy regression riêng, lưu Run ID riêng:

```powershell
Push-Location apps/web
try {
  node --import ./tests/register-tsx.mjs --test tests/assessment-note-body.test.mjs
} finally { Pop-Location }
```

## 3. Unit/service và coverage core

Chạy các file để học trước khi bảo vệ:

```powershell
pnpm --filter api exec vitest run src/modules/gameplay/domain/session-performance.spec.ts --maxWorkers=1
pnpm --filter api exec vitest run src/modules/evaluation-profile/domain/assessment-profile.spec.ts --maxWorkers=1
pnpm --filter api exec vitest run src/modules/adaptive/domain/adaptive-state.spec.ts src/modules/adaptive/domain/adaptive-replay.spec.ts --maxWorkers=1
```

Smoke chuẩn bị của bốn file: **21 + 46 + 8 + 4 = 79 passed**, không coverage, không DB/live AI. Muốn chạy một tình huống, thêm `-t 'từ khóa tên ca'`; không dùng một ca được chọn thay full suite khi báo tổng kết.

Full API unit/service kèm coverage phạm vi đề xuất:

```powershell
pnpm --filter api test:cov --maxWorkers=1 `
  --reporter=default --reporter=json "--outputFile=$EvidenceRoot/api-unit.json" `
  '--coverage.include=src/modules/gameplay/**/*.ts' `
  '--coverage.include=src/modules/evaluation-profile/**/*.ts' `
  '--coverage.include=src/modules/adaptive/**/*.ts' `
  --coverage.reporter=text --coverage.reporter=html --coverage.reporter=json-summary `
  --coverage.reporter=json --coverage.reporter=lcov `
  "--coverage.reportsDirectory=$EvidenceRoot/coverage-core" --coverage.reportOnFailure
$unitExitCode = $LASTEXITCODE
```

Phạm vi là **toàn source trong ba thư mục**, gồm domain/application/infrastructure/presentation được công cụ nhận, không chỉ file đã import. Chốt danh sách và exclusions trước khi nghiệm thu; không thu hẹp để tăng %. Lệnh chưa tự gate 70%; đối chiếu `coverage-summary.json`, rồi bổ sung gate CI khi triển khai.

Mở `coverage-core/index.html`, chỉ ra file và dòng chưa chạy. `lines.covered/lines.total×100`; gộp bằng tổng covered/tổng total, không trung bình % từng file. Báo riêng lines/statements/branches/functions. Coverage xuất nhờ `reportOnFailure` không biến suite lỗi thành pass.

Lần 18/12 lỗi hook route-protection. Nếu tái diễn, giữ report, chạy chẩn đoán riêng:

```powershell
pnpm --filter api exec vitest run src/common/security/route-protection.spec.ts --maxWorkers=1
```

Rerun có ID riêng, không cộng bốn ca lặp hoặc ghi đè baseline. Một worker là cấu hình được công bố, không trộn kết quả với baseline nhiều worker.

## 4. HTTP/API

```powershell
pnpm --filter api test:e2e --maxWorkers=1 `
  --reporter=default --reporter=json "--outputFile=$EvidenceRoot/api-http.json"
$httpExitCode = $LASTEXITCODE
```

`vitest.config.e2e.ts` chọn `*.e2e-spec.ts`. Trong test, mở `.overrideProvider(...).useValue(...)` để chỉ dependency đang giả. Nest/Supertest có HTTP route thật; DB/storage/provider có thể mock. Ca âm đạt khi đúng **status + mã lỗi + tác dụng phụ** theo hợp đồng, không phải bất kỳ 4xx/5xx. HTTP mock không xác nhận ghi PostgreSQL/MinIO thật.

## 5. PostgreSQL integration thật

`TEST_DATABASE_URL` phải trỏ DB test localhost/127.0.0.1 tên kết thúc `_test`. Không có biến này, `describe.skipIf` bỏ qua: exit 0 với toàn skipped chưa phải DB đạt. Guard của suite không tự tạo hoặc migrate DB.

Ví dụ chuẩn bị container riêng trong PowerShell, nếu Docker và image postgres:16 đã có. **Chưa chạy trong đợt chuẩn bị này**; cần cổng 55432 trống. Container mới không gắn volume dữ liệu đang dùng:

```powershell
$qaContainer = 'lumikids-ch6-' + ([guid]::NewGuid().ToString('N').Substring(0,8))
docker run --rm -d --name $qaContainer -p 127.0.0.1:55432:5432 `
  --tmpfs /var/lib/postgresql/data `
  -e POSTGRES_DB=lumikids_ch6_test -e POSTGRES_PASSWORD=qa-local-only postgres:16
# Chỉ tiếp tục khi accepting connections; chạy lại lệnh kiểm tra nếu chưa sẵn sàng:
docker exec $qaContainer pg_isready -U postgres -d lumikids_ch6_test
$savedDatabaseUrl = $env:DATABASE_URL
$savedTestDatabaseUrl = $env:TEST_DATABASE_URL
try {
  $env:DATABASE_URL = 'postgresql://postgres:qa-local-only@127.0.0.1:55432/lumikids_ch6_test'
  $env:TEST_DATABASE_URL = $env:DATABASE_URL
  pnpm --filter api exec prisma migrate deploy
  if ($LASTEXITCODE -ne 0) { throw 'Migration DB test lỗi; dừng.' }
  pnpm --filter api test:integration `
    --reporter=default --reporter=json "--outputFile=$EvidenceRoot/api-integration.json"
  $integrationExitCode = $LASTEXITCODE
} finally {
  $env:DATABASE_URL = $savedDatabaseUrl
  $env:TEST_DATABASE_URL = $savedTestDatabaseUrl
}
# Sau khi thu report, dừng đúng container vừa tạo trong cửa sổ này:
docker stop $qaContainer
```

Mật khẩu fixture chỉ dành DB cục bộ tạm. Không thay bằng URL đang dùng, không reset/migrate dev/seed DB phát triển. Các test tạo/dọn fixture khi chạy thật. Lỗi thiếu danh mục phải xử lý trên DB thử, không né bằng mock rồi giữ nhãn DB integration. Đọc assertionResults passed/failed/skipped, không chỉ trạng thái file.

Học trước: `assignments.integration.ts` kiểm tra cạnh tranh số lượt/roster/revision; `assessment-profile.integration.ts` kiểm tra phiên→hồ sơ/quyền/retry; `teacher-assessments.integration.ts` kiểm tra sửa/phát hành/outbox; `classrooms.integration.ts` kiểm tra lớp/consent. Inventory có đủ tám file.

## 6. Python AI offline

```powershell
pnpm --filter '@lumikids/ai-client...' run build
Push-Location services/ai
try {
  python --version
  python -m pytest --version
  python -m ruff check app tests
  python -m pytest tests -q -rA -p no:cacheprovider "--junitxml=$EvidenceRoot/ai-pytest.xml"
  $pythonExitCode = $LASTEXITCODE
} finally { Pop-Location }
```

Chọn interpreter có dependency sẵn; CI khai báo Python 3.13. Hồ sơ 18/12 dùng interpreter khác vì launcher venv hỏng; không mặc định đường dẫn lịch sử còn đúng. Lưu exit Ruff và pytest riêng. Tests mock SDK, không cần Gemini key thật và không đo provider thật. Thiếu gói/interpreter là Blocked môi trường.

## 7. Playwright UI và journey

```powershell
Remove-Item Env:LUMI_JOURNEY -ErrorAction SilentlyContinue
pnpm exec playwright test --list
pnpm test:browser --headed
pnpm test:report
```

Mặc định hai kịch bản login × ba viewport, tự chạy Next dev hoặc dùng server sẵn có. Các test hiện không đăng nhập tài khoản thật. Ma trận khi Chrome/Edge/Firefox đã có:

```powershell
$env:PLAYWRIGHT_MATRIX = '1'
try { pnpm test:browser } finally { Remove-Item Env:PLAYWRIGHT_MATRIX -ErrorAction SilentlyContinue }
```

**2 kịch bản × 3 browser × 3 viewport = 18 lần thực thi**, chưa phải 18 chức năng khác nhau. NFR-8 cần mở rộng thêm các màn hình chính và giữ ảnh/phiên bản browser/biên bản thao tác. Không suy toàn UI đạt từ login.

Journey có script Bash hướng tới Linux; dùng runner Linux CI hoặc WSL/Linux đã chuẩn bị Node/pnpm/Docker/OpenSSL. Không trộn đường dẫn Windows vào lệnh Linux:

```bash
pnpm test:journey --headed
# Hoặc khi đã build đúng URL 3415/4415 của journey:
pnpm test:journey --built
pnpm exec playwright show-report playwright-report-classroom
```

Script build, tạo PostgreSQL tạm, migration/seed fixture, chạy API/Web thật và dừng container. Dừng web dev trước build; URL API được nhúng nên cần build lại khi đổi môi trường. Đây là **một** ca CLOCK_TIME giáo viên→trẻ→giáo viên, chưa có live AI/đủ hồ sơ/thích ứng/phụ huynh. Journey hiện tắt trace; không thay fixture bằng tài khoản thật.

## 8. Hiệu năng và các phép đo cần bổ sung

Trong Linux test riêng, API local cổng 4000 và Docker host networking hoạt động:

```bash
pnpm test:load
pnpm test:load compare
```

`qa/performance/run.sh` lưu `test-results/k6/{smoke,baseline,load}.json`; sao lưu theo Run ID trước lần sau. Mỗi mức 10/50 VU có 60 giây, sleep 1 giây; ngưỡng success=100%, p95≤2000ms và tăng p95≤20%. Mới đo site-settings. NFR-1/3 còn cần workload endpoint nghiệp vụ, cùng DB/máy/mạng, warmup/thời lượng/tỷ trọng và các vòng đo. **50 VU không bằng 50 request/s.** Tách AI khỏi API không AI; báo lỗi/timeout và throughput.

AI live chưa có harness hoàn chỉnh được xác nhận trong các file đọc. Chuẩn bị input manifest, oracle độc lập, operation/request ID, model thực, promptVersion, t0/t1 tại UI/API và nhãn AI/MOCK/TEMPLATE:

- COUNTING: đầu ra hợp lệ qua hậu kiểm / yêu cầu hợp lệ thực sự gọi AI; không cộng nhánh deterministic.
- Giáo án ≥200 yêu cầu hợp lệ, lỗi cuối `<1%`: n=200 chỉ tối đa **1** lỗi; 2/200=1% là không đạt. Giữ riêng first-attempt/retry/final.
- Nhận xét ≥30 bản: giữ raw model bị chặn và đầu ra cuối riêng. Template/fallback không phải thành công Gemini. Người đánh giá rà cả các quy tắc ngoài validator tự động.
- Latency đầu cuối: báo p50/p95 cho kết quả hợp lệ và tỉ lệ đạt hạn trên tổng yêu cầu, giữ cả lỗi/timeout. `AiTokenUsage.durationMs` không bao gồm toàn UI→API→lưu→UI. Cam kết ≤20/≤10 giây không được đổi thành “p95 đạt nghĩa là mọi yêu cầu đạt”.

Dùng dữ liệu tổng hợp; không chạy live hàng loạt ngẫu nhiên hoặc đưa định danh thật vào provider. Các mẫu và quota cần được chuẩn bị trước khi chạy đợt live.

Test password/cipher kiểm tra hành vi chức năng/cấu hình: Argon2id 19.456 KiB=19 MiB, timeCost=2, parallelism=1; test password hiện chưa assert đủ tham số hash. TLS≥1.2/cookie/thu hồi phiên phải kiểm tra trên staging thực. Mã hóa fullName/dob không chứng minh toàn kết quả/backup đã mã hóa.

**Uptime:** còn 10 ngày, nên cần log lịch sử đáng tin để đủ 14 ngày, hoặc ghi “chưa đủ cửa sổ”. Mỗi phút trong 14 ngày có **20.160 mốc**. Probe web/API/DB, timestamp/status/latency/missing, không dùng `/health` FastAPI đơn lẻ đại diện hệ thống. Missing không tự tính up; số probe đạt/tổng mốc là sampled availability theo giao thức đo, không chứng minh không gián đoạn giữa hai probe. Không rút ngắn mục tiêu 14 ngày trong cam kết cho vừa lịch.

## 9. CI cuối và bài tập bảo vệ

Workflow `.github/workflows/ci.yml` có bốn job; chưa thấy deploy ứng dụng tự động. Chạy trên release candidate sau sửa lỗi, lưu URL/Run ID/headSha/job/step/timestamp và artifact trước retention 14 ngày. JSON unit/HTTP/integration, TAP và NFR cần thu thêm nếu workflow chưa upload; coverage core cần cùng phạm vi đã công bố. Job đỏ ở lint trước test làm các bước test sau đó Not Run, không phải pass.

Chỉ chốt 100% khi toàn ca bắt buộc trong kế hoạch có bằng chứng đạt trên commit chốt, không lỗi hook/suite. Skip/Blocked/Not Run không được tính pass; giữ lần lỗi đầu và cờ flaky nếu retry. Tỉ lệ đạt theo kế hoạch và tỉ lệ đạt trên ca đã thực thi là hai chỉ số khác nhau.

Trước hội đồng, tự thực hành: mở một AC có (a)/(b) → tra mã cũ → chỉ test/assertion → chạy file → mở JSON/coverage/Playwright report → nói rõ điều gì chưa được chứng minh. Không học thuộc con số mà không mở được bằng chứng.
