# Backlog kiểm thử 10 ngày sau rà soát 114 AC và 40 metric

Đọc [rà soát114 AC](RA_SOAT_114_AC.md) và [40 metric](RA_SOAT_40_METRIC.md) để biết từng điều kiện. File dưới là kế hoạch thực thi; chưa tạo test mới, chưa sửa code/SRS hoặc chạy live trong đợt audit. Ngày 1 là ngày bắt đầu triển khai, không tự gán lịch hoàn thành giả.

## 1. Thứ tự ưu tiên và dependency

Ngày 1: W01 chạy baseline + W10 hẹn người thật + W11 bắt đầu monitor/tìm log lịch sử. Ngày 2: triage assertion/CI/DB và đóng registry. Ngày 3–4: W02–W06 sửa/bổ sung P0. Ngày 4–6: W07–W08 sau khi API/DB/fixture ổn định. Ngày 5–7: W09/W10 đo vòng 1. Ngày 7–8: sửa lỗi, đo vòng 2 và regression. Ngày 9: freeze RC, full CI và đóng report. Ngày 10: buffer lỗi, hoàn thiện chương 6 và luyện mở minh chứng.

Khối lượng có thể vượt năng lực một người trong10 ngày. Đây là danh mục đầy đủ và thứ tự ưu tiên, không cam kết mọi gate sẽ đạt. Nếu DB/CI hoặc người dùng bị chậm, giữ trạng thái thiếu và ưu tiên P0; không giảm mẫu số/ẩn yêu cầu. Không có log lịch sử thì uptime14 ngày chắc chắn chưa đủ khi chỉ thu mới10 ngày.

## 2. Gói công việc cụ thể

| ID | Ngày | Ưu tiên | Gói việc | File đích | Thực hiện / điều kiện hoàn tất | Dependency |
|---|---|---|---|---|---|---|
| W01 | 1–2 | P0 | Chạy baseline thật và registry | apps/api/test/*.integration.ts; .github/workflows/ci.yml | Chạy lại existing suites; thu JSON/JUnit/TAP/exit/suite-hook/skip; build/typecheck/lint; thêm core coverage gate và upload reports. Report đúng RC, assertion đủ tình huống và không suy từ tên file. | DB localhost _test; dependency có sẵn; không cài gói hoặc sửa DB đang dùng. |
| W02 | 3 | P0 | Quyền, trẻ, invitation/consent | apps/api/src/modules/family/family.service.spec.ts; apps/api/test/family.e2e-spec.ts; apps/api/src/modules/family/class-invites.service.spec.ts | Hai file đầu đề xuất mới; mở rộng matrix chủ sở hữu/role/grant/invite/consent và reuse classrooms.integration. Report đúng RC, assertion đủ tình huống và không suy từ tên file. | Fixture riêng cho school/family, consent-v1/v2, ACTIVE/DISABLED. |
| W03 | 3–4 | P0 | Giáo án đầy đủ | apps/api/src/modules/lesson-plans/lesson-plans.service.spec.ts; apps/api/test/lesson-plans.e2e-spec.ts; apps/api/test/lesson-plans.integration.ts | Ba file đề xuất mới; CRUD/list/filter/COMPLETE/duplicate/delete/owner/revision/race/snapshot. Mở rộng lesson-import.spec và shared import tests. Report đúng RC, assertion đủ tình huống và không suy từ tên file. | PDF/DOCX/MD/TXT fixture tổng hợp, DB chuyên test. |
| W04 | 3–4 | P0 | Cô lập FAMILY/nhận xét và event mapping | apps/api/test/assessment-isolation.integration.ts; apps/api/src/modules/gameplay/infrastructure/prisma-play-session.repository.spec.ts | Hai file đề xuất mới; DB before/after point/profile/adaptive, positive controls và durationMs/sequenceNo. Report đúng RC, assertion đủ tình huống và không suy từ tên file. | Tái dùng fixture gameplay/assessment, không seed vào DB thật. |
| W05 | 4 | P0 | Outbox và giao dịch | apps/api/src/modules/notifications/notification-outbox.spec.ts; apps/api/test/notification-outbox.integration.ts | Hai file đề xuất mới; fake timer/retry/max10/claim/lease; DB race/rollback/delivery. Tái dùng transfer flush trong classrooms.integration. Report đúng RC, assertion đủ tình huống và không suy từ tên file. | Clock điều khiển được, fixture outbox, không chờ60 giây thực trong unit. |
| W06 | 3–4 | P0 | Giao bài, chơi và thích ứng | apps/api/test/classrooms.e2e-spec.ts; apps/api/test/assignments.integration.ts; apps/api/src/modules/adaptive/application/adaptive-assignments.service.spec.ts | Mở rộng required fields/preview stale/maxPlays/boundary; chạy các race đã có; sửa test swallow-error nếu cần. Report đúng RC, assertion đủ tình huống và không suy từ tên file. | Full matrix nghiệp vụ, golden oracle tách khỏi hàm tính sản phẩm. |
| W07 | 4–6 | P1 | Browser luồng đầy đủ | qa/journey/lesson-plan.spec.ts; qa/journey/assessment-family.spec.ts; qa/journey/game-catalog.spec.ts; qa/journey/family-lifecycle.spec.ts; qa/journey/role-access.spec.ts | Năm file đề xuất mới + mở rộng seed/run; role login/branding; giáo án→giao→chơi→hồ sơ→nhận xét→PH; đủ11 mẫu, family lifecycle. Report đúng RC, assertion đủ tình huống và không suy từ tên file. | Fixture độc lập mỗi ca; fixture đủ3 phiên/2 ngày/2version/15task khi cần CS; tránh chia state test. |
| W08 | 4–6 | P1 | Kho96, tương thích UI và performance | apps/api/test/library-coverage.integration.ts; qa/e2e/responsive.spec.ts; qa/performance/api.js | Hai file đầu đề xuất mới; dùng96expected keys và UI main screens; mở rộng k6 workload có auth test, không chỉ settings. Report đúng RC, assertion đủ tình huống và không suy từ tên file. | Cùng máy/DB/mạng, browser đã có, workload và snapshot dữ liệu cố định. |
| W09 | 5–7 | P1 | Đo AI thật và payload | qa/metrics/ai-live.mjs; qa/metrics/ai-review.json | Hai đường dẫn đề xuất harness/checklist; ≥200 lesson requests, COUNTING manifest, ≥30 nhận xét; latency, validity, retries/fallback, định danh outbound tổng hợp. Report đúng RC, assertion đủ tình huống và không suy từ tên file. | Model/quota/endpoint đã cấu hình, không cần key thật cho unit; người review nội dung. |
| W10 | 1; 5–8 | P1 | Thực nghiệm người dùng và cải tiến | docs/BIEU_MAU_THUC_NGHIEM_CHUONG_8.md | Tuyển/hẹn từ ngày 1; vòng 1 ngày 5–7, sửa và đo vòng 2 ngày 7–8; ≥10 đúng đối tượng nếu hướngMức 5; paired time, task success, SUS. Report đúng RC, assertion đủ tình huống và không suy từ tên file. | Người thật và biên bản ẩn danh, không tạo đáp án/số liệu thay người tham gia. |
| W11 | 1–10 | P1 | Vận hành, an toàn cấu hình và rubric mở rộng | qa/metrics/uptime.mjs; .github/workflows/ci.yml; qa/sonar-ci.py | Uptime probe đề xuất mới + log lịch sử; TLS/Argon params/encryption thực; static analysis/tracker; đối chiếu deploy/image/rollback nếu hướngTC2.6Mức 5. Report đúng RC, assertion đủ tình huống và không suy từ tên file. | Staging và quyền xem log; 10 ngày không tạo đủ14 ngày mới. |
| W12 | 9–10 | P0 | Đóng hồ sơ Chương 6 | docs/ke-hoach-chuong-6/THIET_KE_9_SHEET.md | Chốt RC, full CI, link reports/defects, gen9sheet và viết6.1–6.4/Phụ lụcF; giữ mọi NotRun/Blocked và giới hạn. Report đúng RC, assertion đủ tình huống và không suy từ tên file. | W01–W11 có kết quả thật hoặc ghi rõ thiếu; ngày 10 làm buffer/luyện bảo vệ. |

## 3. File đề xuất mới, chưa tạo

Ưu tiên mở rộng file có sẵn; các file mới sau gom nhóm hành vi để tránh một file/AC. Tên file có thể đổi lúc triển khai nhưng phải cập nhật traceability. Test integration mới phải tuân guard local `_test` và cleanup theo fixture của repo. Browser journey cần runner/seed hỗ trợ các ca mới, không chỉ thả file vào rồi giả định fixture đủ.

| File dự kiến | Gói | Mục đích |
|---|---|---|
| `apps/api/src/modules/family/family.service.spec.ts` | W02 | Quyền, trẻ, invitation/consent |
| `apps/api/test/family.e2e-spec.ts` | W02 | Quyền, trẻ, invitation/consent |
| `apps/api/src/modules/lesson-plans/lesson-plans.service.spec.ts` | W03 | Giáo án đầy đủ |
| `apps/api/test/lesson-plans.e2e-spec.ts` | W03 | Giáo án đầy đủ |
| `apps/api/test/lesson-plans.integration.ts` | W03 | Giáo án đầy đủ |
| `apps/api/test/assessment-isolation.integration.ts` | W04 | Cô lập FAMILY/nhận xét và event mapping |
| `apps/api/src/modules/gameplay/infrastructure/prisma-play-session.repository.spec.ts` | W04 | Cô lập FAMILY/nhận xét và event mapping |
| `apps/api/src/modules/notifications/notification-outbox.spec.ts` | W05 | Outbox và giao dịch |
| `apps/api/test/notification-outbox.integration.ts` | W05 | Outbox và giao dịch |
| `qa/journey/lesson-plan.spec.ts` | W07 | Browser luồng đầy đủ |
| `qa/journey/assessment-family.spec.ts` | W07 | Browser luồng đầy đủ |
| `qa/journey/game-catalog.spec.ts` | W07 | Browser luồng đầy đủ |
| `qa/journey/family-lifecycle.spec.ts` | W07 | Browser luồng đầy đủ |
| `qa/journey/role-access.spec.ts` | W07 | Browser luồng đầy đủ |
| `apps/api/test/library-coverage.integration.ts` | W08 | Kho96, tương thích UI và performance |
| `qa/e2e/responsive.spec.ts` | W08 | Kho96, tương thích UI và performance |
| `qa/metrics/ai-live.mjs` | W09 | Đo AI thật và payload |
| `qa/metrics/ai-review.json` | W09 | Đo AI thật và payload |
| `qa/metrics/uptime.mjs` | W11 | Vận hành, an toàn cấu hình và rubric mở rộng |

## 4. Những việc không cần viết test lại

- Gắn lại và chạy curriculum required/duplicate/non-cognitive/reference; AI sinh trò retry/config/quota/post-assets; auth rotation; assignment race/replay/revision; profile expiry/pending. Hồ sơ cũ chưa gắn không có nghĩa source chưa có.
- Smoke79 cũ chỉ bốn file domain; không đổi nhãn thành full CI. Lần full18/12 có hook error và integration skip, phải tái chạy riêng trên RC.
- Outbox đã có transfer integration tạo NotificationOutbox, flush lỗi lần 1 rồi thành công lần 2, assert attempts/lastError/Delivery/dedupe. Phần mới cần bổ sung là timer/lease/race/max10/backoff/manual/rollback đầy đủ; không viết lại ca retry một lần đã có.
- Khi rà một mục E mà thấy assertion đã đủ trong source hiện có, đổi việc sang R; giữ bằng chứng tênca/dòng/assertion. Không tăng test count bằng ca trùng chỉ để gắnAC.

## 5. Phát hiện cụ thể cần xử lý

1. `apps/web/tests/assessment-note-body.test.mjs` chưa được nối vào chuỗi test trong `apps/web/package.json`; thêm vào script hiện có và CI chạy package web, giữ hai ca hiện có.
2. `classroom-teacher-rule.spec.ts` ca cho phép gỡ giáo viên dùng `.catch(() => undefined)` trước kiểm side effect; cần bỏ swallow và assert promise resolves để không che lỗi sau mutation. Đây là rủi ro chất lượng test, chưa kết luận bug sản phẩm.
3. Ma trận cũ đặt `users.service.ts` làm đầu mối Child là chưa sát: file đó chủ yếu User/auth; CRUD trẻ cần FamilyService/ClassroomsService và repository tương ứng. Audit đã sửa đầu mối riêng, không sửa mã sản phẩm.
4. Workflow có coverage nhưng chưa gate scope core đã chốt, chưa upload đầy đủ JSON unit/HTTP/DB; bổ sung report và fail rõ nếu suite bắt buộc không chạy.
5. Không tìm thấy test trực tiếp LessonPlansService hoặc suite outbox chuyên biệt trong phạm vi tìm `*.spec.ts`, `*.e2e-spec.ts`, `*.integration.ts`; source có triển khai. Đây là cơ sở đề xuất file mới, không kết luận các hành vi hoàn toàn chưa được chạm gián tiếp.
6. Chưa kiểm tra GitHub Actions/staging/bug tracker trực tiếp trong audit này. Muốn kết luận CI cuối100%,0Critical/Blocker hoặc triển khai công khai phải thu từ hệ thống thật.

## 6. Điều kiện đóng từng loại công việc

- Code test: input/kỳ vọng độc lập, assertion đúng tác dụng phụ, có ca âm/biên liên quan; chạy report, exit0, không hook lỗi/skip bị che; links AC/TC/Run tồn tại.
- DB: dữ liệu test riêng và guard, chạy assertion thật; kết quả before/after/transaction/concurrency, không lấy mock làm chứng cứ DB.
- Browser: report/screenshot trên browser/viewport đã chốt; test fixture không chứa dữ liệu thật; đầy đủ assertion nghiệp vụ, không chỉ HTTP200.
- Metric: mẫu số/cỡ mẫu/cửa sổ/nguồn đo đủ; rawdata không loại lỗi/timeout; report computed trace được tới input. Không đủ điều kiện thì Insufficient/Blocked.
- Human/ops: người/biên bản/ngày thực, deploy/log/TLS/monitoring thật; code không thay thế được.
- Chương 6/9sheet: nhập đủ114 AC,129condition,40 metric và các test/runs/defects; không ghi toànACPass khi chỉ TCpass; ghi source baseline/SHA và giới hạn kết luận.

## 7. Đóng gói minh chứng cho báo cáo

Mỗi run lưu metadata `{runId,startedAt,finishedAt,timeZone,commit,workingTree,SRSHash,command,toolVersions,environment,exitCode,reports}`. Mỗi ca có TC/variant/attempt/status/expected/actual/evidence/defect. Mỗi metric có manifest/input/đơn vị/tử-mẫu số/threshold và kết quả tính được. Hash source/test của audit ở JSON giúp phát hiện source thay đổi sau rà soát.

6.1 lấy Plan/phạm vi/dữ liệu/gates. 6.2 lấy reports và phân tầng/mock. 6.3 lấy traceability từng điều kiện. 6.4 lấy40 metric và kết quả so cam kết; defect dẫn tracker/regression/retest. Phụ lụcF chứa registry đầy đủ; vận hành và thực nghiệm dẫn Chương 7/8, không đếm lại một phép đo.
