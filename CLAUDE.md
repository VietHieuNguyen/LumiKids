# LumiKids — chỉ dẫn cho Claude Code

## Bắt đầu
- Đọc [docs/AI_HANDOFF.md](docs/AI_HANDOFF.md), [docs/AGENTS.md](docs/AGENTS.md) và AGENTS.md áp dụng cho thư mục sắp sửa.
- Repository/Git là nguồn sự thật; README và roadmap có nhiều chức năng chưa triển khai.
- Kiểm tra `git status`, `git diff` và file untracked trước khi sửa. Không xóa/ghi đè công việc có sẵn.
- Cập nhật 13/11/2026: kho trò chơi, curriculum, CHILD Auth và gameplay (trẻ chơi + ghi log) đã commit trên nhánh `dev` (`136acc2`, `d7999de`).
- Cập nhật 26/11/2026: thao tác hàng loạt đầu năm (duyệt nhiều yêu cầu vào lớp, cấp mã lần đầu cho nhiều trẻ, Admin xếp lớp nhiều hồ sơ trường) và gắn phiên chơi với bài giao; xem nhật ký [docs/CLASSROOM_PLAN.md](docs/CLASSROOM_PLAN.md).
- Cập nhật 16/11/2026: lớp học, Child tách khỏi User và đăng nhập bằng mã đã commit trên `feat/classroom` (`aa720d9`, `b57e80b`, `eec6565`); GĐ 2 (giao bài, nhóm, xin chơi lại) và giao diện mới theo phong cách landing đang làm, chưa commit. Theo dõi ở [docs/CLASSROOM_PLAN.md](docs/CLASSROOM_PLAN.md), chi tiết đăng nhập trẻ ở [docs/CHILD_AUTH.md](docs/CHILD_AUTH.md).
- Môi trường local có thể được khôi phục từ gói bàn giao (DB dump + volume MinIO); không reset/seed lại để "làm sạch".

## Mục tiêu và stack thực tế
- Nền tảng giáo dục mầm non, trọng tâm nhận thức: giáo viên tạo trò từ prompt + học liệu, duyệt, chơi thử và lưu kho chung; trẻ chơi trò đã lưu và hệ thống ghi PlaySession/InteractionEvent làm dữ liệu cho đánh giá sau này.
- Monorepo pnpm Workspaces + Turborepo; Windows/PowerShell, Node >=22.12, pnpm 10.34.9.
- `apps/web`: Next.js 16, React 19, TypeScript, Tailwind 4; renderer trò chơi và UI soạn/quản lý.
- `apps/api`: NestJS 12 ESM + Express, Prisma 7/adapter-pg, CASL, JWT; nghiệp vụ và phân quyền.
- `services/ai`: Python FastAPI/Pydantic, Google GenAI SDK chính thức; chạy riêng, không thuộc pnpm workspace.
- `packages/shared`: Zod/types GameContent, interaction, kho, contracts gameplay và engine trò chơi thuần (`src/game-runtime`, dùng chung Web + API); `packages/ai-client`: HTTP client/contracts TS viết trong repo.
- `infra/docker-compose.yml`: PostgreSQL 16 và MinIO. Chưa có Redis/BullMQ/pgvector chạy trong kiến trúc hiện tại.

## Lệnh từ repository root
Các lệnh dưới đã đối chiếu scripts/entry point; phân biệt kết quả chạy trước đây và audit hiện tại tại handoff mục H.

```powershell
pnpm --filter api start:dev
pnpm --filter web dev
services/ai/.venv/Scripts/python.exe -m uvicorn app.main:app --app-dir services/ai --host 127.0.0.1 --port 8000 --reload --log-level info
pnpm build
pnpm --filter api typecheck
pnpm --filter web typecheck
pnpm --filter api lint
pnpm --filter web lint
pnpm --filter api test
pnpm --filter api test:e2e
pnpm --filter web test
pnpm --filter @lumikids/shared test
pnpm --filter @lumikids/ai-client test
services/ai/.venv/Scripts/python.exe -B -m pytest services/ai -p no:cacheprovider
```

- `pnpm dev` chạy API/Web qua Turbo, không tự chạy FastAPI hoặc Docker. Tránh server trùng cổng 3000/4000/8000.
- Không chạy Web production build vào `.next` khi Web dev đang dùng thư mục đó.
- Integration DB: `pnpm --filter api test:integration`, cần TEST_DATABASE_URL riêng, local, tên kết thúc `_test`; có ghi/xóa fixture.
- Migration/seed không phải lệnh kiểm tra vô hại. Chỉ chạy khi người dùng cho phép; full seed đổi mật khẩu/thu hồi session tài khoản test.

## Quy ước và kiến trúc
- TS strict, không `any`; camelCase cho biến, PascalCase cho class/type, file backend kebab-case.
- Backend ESM import tương đối đuôi `.js`; Python snake_case, type hints. Giữ conventions thực tế của file hiện hữu.
- API tests dùng Vitest/`vi`, Web dùng Node test runner/TSX loader, Python dùng pytest; không gọi chúng là Jest tests.
- CRUD dùng Controller → Service → Repository/Prisma; cross-module qua exported service.
- `apps/api/src/modules/gameplay` theo Clean Architecture (domain/application/infrastructure/presentation) như docs/AGENTS.md; domain không import Prisma/Nest. Module evaluation-profile chưa có.
- Nest config dùng `registerAs` + inject typed config; không đọc env trực tiếp trong service/controller.
- Web → Nest → FastAPI → Gemini; Web không gọi FastAPI/Gemini trực tiếp. Python không sở hữu DB nghiệp vụ.

## Business invariants
- SPATIAL_POSITION (CS 47): tạo trong luồng `/admin/games/create` và `/teacher/games/create`, 1–5 câu hỏi, 7 snap zones, không hint, generation xác định không Gemini. Hộp đọc `attributes.boxState`; INSIDE dùng hộp mở và polygon che thành trước; độ khó chọn sau preview. Shared engine + server replay chấm CS 47 theo công thức chung. Migration `20261203000200_spatial_position` chưa chạy. Xem [docs/SPATIAL_POSITION_GAME.md](docs/SPATIAL_POSITION_GAME.md).
- GameContent canonical ở shared; COUNTING/CLASSIFICATION hỗ trợ v1/v2, MATCHING v1, PATTERN v1 (Chỉ số 46, sinh xác định không gọi model; event `FILL_PATTERN`), NON_STANDARD_MEASUREMENT v1 (Chỉ số 44, 1–3 màn đo ngang/dọc/dung tích, sinh xác định từ học liệu có `measurementRoles`; event `CONFIRM_MEASUREMENT`; giáo viên chọn được vật đo từng màn qua `GET /game-generation/measurement-assets` + `stageAssets` — xem [docs/MEASUREMENT_GAME.md](docs/MEASUREMENT_GAME.md)), SHAPE_RECOGNITION v1 (Chỉ số 45, hình phẳng/hình khối qua đồ vật; AI chỉ đọc prompt ra mode + đồ vật, Nest dựng 3 lựa chọn/đáp án từ metadata `shape`/`shapeDimension`/`shapeFidelity`; nội dung không có độ khó, giáo viên chọn độ khó sau khi chơi thử; event `SELECT_SHAPE`; giao diện còn tạm — xem [docs/SHAPE_GAME.md](docs/SHAPE_GAME.md)), CLOCK_TIME v1 (Chỉ số 49, giáo viên nhập 1–5 giờ như 1:00/1:50/2:30 (phút bội 5), bé quay cả kim giờ + kim phút; sinh xác định không gọi model, không dùng ảnh; nội dung không có độ khó, giáo viên chọn sau khi chơi thử; event `SET_CLOCK` — xem [docs/CLOCK_GAME.md](docs/CLOCK_GAME.md)), TIME_SEQUENCE v1 (Chỉ số 48, danh sách màn WEEK_TRAIN (tàu bảy ngày, điền ngày thiếu) và DAILY_TIMELINE (xếp 3 tranh `DAILY_ACTIVITY` vào hôm qua/hôm nay/ngày mai); AI chỉ đọc prompt, Nest dựng thẻ/đáp án/lời đọc theo quy tắc; sửa/thêm/xóa/sắp xếp màn qua `/generate` + `timeSequence.stages` không gọi AI; nội dung không có độ khó; event `CONFIRM_TIME_SEQUENCE`; giao diện chưa có (Codex) — xem [docs/TIME_SEQUENCE_GAME.md](docs/TIME_SEQUENCE_GAME.md)), QUANTITY_COMPARISON_CHANGE v1 (Chỉ số 43, AI sinh từ prompt 1–5 màn COMPARE/ADD/REMOVE theo đúng thứ tự giáo viên mô tả, mặc định 3 màn So sánh → Thêm → Bớt, tối đa 5 loại hình, số lượng 0–10; nội dung không có độ khó, giáo viên chọn sau khi chơi thử). Không tạo contract song song.
- Asset ID UUID khác local item/group/choice ID; một ảnh được dùng nhiều instance.
- COUNTING trả đáp án số; v2 đếm đúng tập countedItemIds theo ALL/COLOR/OBJECT_TYPE, giữ hình gây nhiễu.
- MATCHING one-to-one đầy đủ; bóng dùng matchKey, trưởng thành/con non dùng familyKey + animalType + lifeStage.
- CLASSIFICATION v2 chấp nhận bất kỳ nhóm nào trong correctGroupIds; môi trường phải có bằng chứng metadata.
- Generation chỉ dùng asset ACTIVE/whitelist, kiểm tra lại metadata sau AI; tối đa hai lần gọi model/yêu cầu, không tự retry key/quota/config.
- Luôn cần người lớn duyệt. Skill = Chuẩn, AssessmentCriterion = Chỉ số, ActivityVersion = phiên bản trò chơi.
- Chỉ dùng Chuẩn 15–17/Chỉ số 42–52; Chỉ số 51 không có yêu cầu gọi tên nhóm. Từ 03/12/2026 (`scopeVersion` `cognitive-games-v3`) Chỉ số 50 ra khỏi phạm vi chấm tự động (chưa có trò; giáo viên nhận xét), Chuẩn 17 chỉ còn phần phân loại của CS 51 (k = 1). Độ khó do người lớn chọn.
- Kho chung Admin/Teacher. Từ 02/12/2026 `Activity` là **danh mục cố định** (seed, mỗi loại trò một Activity = tên + đúng một chỉ số, `ACTIVITY_CATALOG` ở shared); trò lưu là `ActivityVersion` (version tự tăng trong Activity, tên hiển thị "Xem giờ (v3)", người tạo, ghi chú, trạng thái, nhóm tuổi `ActivityVersion.ageGroupId`). Lưu trò không nhận tên/chỉ số. Owner (người tạo phiên bản) lưu trữ/đổi nhóm tuổi phiên bản của mình, Admin quản lý toàn kho; nội dung không sửa tại chỗ. Chỉ giao được cho trẻ có tháng tuổi trong [minAge×12, maxAge×12) tại ngày mở bài (R-01). Xem [docs/ADAPTIVE_ASSIGNMENT.md](docs/ADAPTIVE_ASSIGNMENT.md).
- Child là thực thể riêng, **không gắn User** (không email/mật khẩu, không `Child.userId`); PlaySession gắn Child. Trẻ đăng nhập bằng mã cá nhân do giáo viên lớp hiện tại cấp (chỉ lưu HMAC, hiện một lần, cấp mới thu hồi mã và phiên cũ); phiên riêng `ChildAuthSession`, cookie `lumikids_child_refresh`, JWT `tokenUse: child_access`. Route trẻ dùng `@ChildRoute()`; token sai loại nhận 403.
- Lớp: chỉ Admin tạo lớp (AgeGroup, năm học); mỗi lớp **bắt buộc có ít nhất một giáo viên phụ trách** (tạo lớp phải chọn, không gỡ giáo viên cuối cùng, `CLASSROOM_NEEDS_TEACHER`); hồ sơ trẻ có thể chưa thuộc lớp; nhiều giáo viên/lớp; mỗi trẻ đúng một lớp đang học, chuyển lớp giữ lịch sử `ClassroomEnrollment`. Giáo viên chỉ xem lớp mình và lượt chơi trong khoảng trẻ học lớp đó; lượt chơi ở nhà chỉ hiện khi đồng ý chia sẻ (`PLAY_RESULTS`) còn hiệu lực. Phụ huynh xem mọi lượt chơi của con, cả ở nhà.
- Trẻ chơi qua `/api/v1/gameplay/*` (PLAY_GAMES, SUBMIT_OWN_INTERACTIONS, READ_OWN_PLAY_SESSIONS) và **chỉ** mở được trò thuộc bài giao (`ActivityAssignment`) đang mở của lớp hiện tại hoặc được gia hạn, cùng bài phụ huynh chọn ở nhà; cổng duy nhất `AssignmentsService.playableVersionIds`/`requirePlayableAssignment`. PlaySession ghi `assignmentId`, `context` (SCHOOL/HOME), nhóm tuổi, độ khó, giới hạn gợi ý lúc bắt đầu; phiên cũ để NULL. Không cấp kho authoring/Library/generation cho trẻ.
- Giao bài (quyền `ASSIGN_ACTIVITIES`, Teacher): kiểu FIXED (chọn phiên bản cụ thể) hoặc ADAPTIVE (chọn Activity; mỗi trẻ nhận một phiên bản/Activity chỉ đúng độ khó mục tiêu ADAPT-1, thiếu thì hệ thống không tự chọn — người lớn chọn bản khác hoặc không giao; người lớn đổi tay được trong cùng Activity; chốt lúc giao ở `ActivityRecipientGame`; trẻ chỉ mở được bản của mình; phụ huynh cũng giao ADAPTIVE được). Cả lớp / nhóm cố định / trẻ chọn, người nhận chụp lúc giao; `opensAt`, `dueAt` tùy chọn. Hoàn thành không lưu — tính từ PlaySession COMPLETED của đúng bài giao (`assignmentId`; phiên cũ không có thì tính theo phiên bản trò từ `opensAt`), mỗi trò ≥ 1 lần (tính cả sau hạn). Sau hạn: trẻ xin chơi lại → giáo viên duyệt kèm hạn mới (`extendedUntil`), hoặc giao lại cho trẻ chọn.
- Admin xem **chỉ đọc** mọi lớp: `/admin/classrooms/:classId` (tab trẻ & giáo viên / bài đã giao), kết quả chơi của trẻ `…/children/:childId`, chi tiết bài `…/assignments/:assignmentId` (API `/admin/classrooms/:classId/{children/:childId[/play-sessions],assignments[/:id]}`, `MANAGE_CLASSROOMS`). Cấp mã, giao/gia hạn/duyệt/hủy bài vẫn chỉ giáo viên. Phụ huynh (`/family`, `MANAGE_FAMILY`) tự đăng ký + xác minh email, quản lý hồ sơ con qua `GuardianChild`, cấp mã chỉ khi con **chưa có lớp**; chọn trò ở nhà (`source=GUARDIAN`, `classId` NULL) cả khi con đã có lớp (26/11/2026) — màn lớp (giáo viên/Admin) chỉ hiện phiên `context=HOME` khi phụ huynh còn đồng ý chia sẻ; xin vào lớp bằng mã mời + đồng ý chia sẻ, giáo viên duyệt; rời lớp rút đồng ý và giáo viên không còn thấy lượt chơi.
- Admin: dashboard `/admin` (`GET /admin/overview`, `MANAGE_CLASSROOMS`) chỉ đọc, tính lúc gọi theo ngày giờ Việt Nam, không lưu; quản lý giáo viên `/admin/teachers` (`MANAGE_USERS`): mật khẩu tạm hiện một lần, khóa/đặt lại mật khẩu thu hồi phiên. Người lớn tự đổi mật khẩu `POST /auth/password` (thu hồi mọi phiên). Đăng nhập chung `/login`, tự về trang theo quyền.
- Teacher không có READ_GAME_ASSETS/MANAGE_GAME_ASSETS; ảnh preview/kho/trò chơi của trẻ dùng scope riêng, bucket private.
- Thời gian tương tác (FR-3.6 AC-05, 03/12/2026): web gửi `POST /gameplay/sessions/:id/presence` ACTIVE mỗi 10 giây khi trò đang hiện, PAUSED khi ẩn trang; server tự đo `PlaySession.activeMs` (lô event cũng là một nhịp), khoảng im lặng > 30 giây khi ACTIVE là mất kết nối (`syncGapCount`). Khi kết thúc ghi `dataCompleteness` COMPLETE/INTERRUPTED (phiên bị bỏ lại do bắt đầu phiên mới = INTERRUPTED) và `performance.activeDurationSeconds`; phiên cũ để NULL. Event sai schema bị từ chối và ghi log `INTERACTION_SCHEMA_REJECTED` (chỉ đường dẫn lỗi).
- Runtime PREVIEW không lưu kết quả. Mode PLAY ghi event theo batch có thứ tự; server phát lại event bằng engine shared để tự tính result/attemptIndex/hoàn thành, từ chối kết quả lệch; eventId chống trùng. Client không tự ghi kết quả.
- Mỗi ActivityVersion đánh giá **đúng một** chỉ số = chỉ số của Activity (MATCHING/CLASSIFICATION → 51, COUNTING/QUANTITY → 42; trò cũ nhiều chỉ số chấm theo mã nhỏ nhất). Khi PlaySession COMPLETED, server tính SessionPerformance từ InteractionEvent (lưu `PlaySession.performance`) và ghi **một** `CriterionEvaluation`/phiên trong cùng transaction: ScoreCE = (F + 0,5R₂ + 0,25R₃ + 0R₄₊ + 0,25H)/N × 100 (R₂/R₃/R₄₊ = sửa đúng ở lần trả lời thứ 2/3/từ 4; H = nhiệm vụ đúng sau khi xin gợi ý, mỗi nhiệm vụ một gợi ý, event `REQUEST_HINT` không có result), giữ số chưa làm tròn, `ruleVersion` `ce-score-v3` từ 02/12/2026 (`criterionPerformance` thêm `secondAttemptCorrectCount`/`thirdAttemptCorrectCount`; phiên `ce-score-v2` giữ điểm cũ, hồ sơ và ADAPT-1 đọc cả v2 lẫn v3 qua `sourceCriterionRuleVersions`; `ce-score-v1` giữ nguyên), cờ `minimumItemsMet` (N ≥ 1; điều kiện N ≥ 5 bỏ từ 30/11/2026, hồ sơ vẫn cần ≥ 15 nhiệm vụ trong 30 ngày). Phiên bỏ dở không chấm. Từ 30/11/2026 `level` của phiên được gán theo ngưỡng 40/60/85 (không có nhiệm vụ chấm → LEVEL_0; phiên cũ NULL); `summary` để NULL; giáo viên chỉ đọc điểm đã lưu. Phiên đã COMPLETED mà tính hồ sơ lỗi giữ cờ `assessmentProfilePending` và được vòng quét `PendingAssessmentSweeper` thử lại (`ASSESSMENT_PENDING_SWEEP_MS`, mặc định 60 giây).
- Hồ sơ đánh giá (module `evaluation-profile`): CriterionState → SkillState → ChildDevelopmentProfile là snapshot chỉ thêm, tính ngay sau khi phiên COMPLETED. Bản v1 tách theo bối cảnh và độ khó. Từ 30/11/2026 chuyển sang **v2: một hồ sơ / trẻ + ageGroup, gộp SCHOOL + HOME và mọi độ khó**, phiên trọng số bằng nhau; giáo viên/Admin xem hồ sơ gộp khi trẻ trong lớp và còn đồng ý chia sẻ, nếu không thì xem bản chỉ SCHOOL tính lúc đọc. Xu hướng theo thời gian (FR-4.1 AC-03, `GET …/assessment-profile/trend` cho giáo viên/Admin/phụ huynh): tính lúc đọc, mỗi ngày có lượt chơi trong 90 ngày là một điểm = hồ sơ tính đến cuối ngày đó bằng đúng hàm v2, chỉ từ bối cảnh người xem được thấy; không lưu. Adaptive v1 (ADAPT-1; gợi ý FR-4.2 trả tối đa 3 **Activity** có bản đúng độ khó mục tiêu, bấm giao thì sang luồng ADAPTIVE chọn phiên bản; người lớn xác nhận) — kế hoạch và trạng thái ở [docs/ADAPTIVE_PLAN.md](docs/ADAPTIVE_PLAN.md). RAG/LLM và worker/queue chưa triển khai.

- Tên và ngày sinh trẻ (`Child.fullName`, `Child.dob`) mã hóa AES-256-GCM bằng `CHILD_DATA_KEY` (32 byte base64, chỉ trong `.env`); cột lưu văn bản, `PrismaService` mã hóa khi ghi và giải mã khi đọc. Tìm theo tên và sắp xếp theo tên/ngày sinh chạy trong bộ nhớ. Thiếu khóa thì API không khởi động. Backfill: `apps/api/src/scripts/encrypt-child-data.ts`.

## Giới hạn thao tác AI
- Không tự cài thư viện, đổi schema/specification, chạy migration/seed/reset, xóa dữ liệu hoặc thay quyền ngoài phạm vi đã được cho phép.
- Không tự gọi Gemini/generation thật; quyền gọi thử phải được người dùng cho phép cụ thể. Các phép thử trước không cấp quyền lâu dài.
- Không in/copy secrets, password/hash, token, presigned URL hoặc giá trị env vào tài liệu/log/frontend. Không ghi đè env thật.
- Không đổi Auth/refresh, shared schema hoặc Runtime/Preview để lách lỗi thiếu học liệu/metadata.
- Không khẳng định test pass từ tên file hoặc báo cáo cũ; ghi rõ VERIFIED/CODE, VERIFIED/RUN, INFERRED, UNKNOWN.
- Không suy ra DB trống hoặc mất dữ liệu chỉ vì Docker/dịch vụ local đang tắt.

## Quyền riêng tư, hỗ trợ và nhật ký (29/11/2026)
- Trẻ tạo bởi phụ huynh (`Child.origin = FAMILY`) không thuộc dữ liệu trường: dashboard và danh sách Admin bỏ qua trẻ FAMILY chưa vào lớp và lượt chơi `PlaySession.context = HOME` (NULL = phiên cũ, tính là trường). FR-1.7 AC-02.
- Hỗ trợ kỹ thuật: phụ huynh cấp `SupportGrant` 1–72 giờ, thu hồi được; Admin chỉ xem hồ sơ/lượt chơi ở nhà khi quyền còn hiệu lực (`/admin/support/children/:childId`, danh sách `/admin/support/grants`). Mỗi lần xem ghi `AuditLog` (`SUPPORT_DATA_VIEWED`, `SUPPORT_GRANTS_LISTED`).
- `AuditLog` chỉ thêm, không sửa/xóa. Ghi các thao tác nhạy cảm: cấp mã đăng nhập trẻ (`CHILD_LOGIN_CODE_ISSUED`, kênh `CLASS_INITIAL`/`CLASS`/`GUARDIAN`/`ADMIN`; không lưu mã), mở khóa tài khoản (`ACCOUNT_LOCK_CLEARED`), quyền hỗ trợ.
- Cấp mã đăng nhập trẻ: trong lớp là Admin và giáo viên lớp hiện tại; ở nhà là phụ huynh (chỉ khi trẻ chưa có lớp) và Admin.
- Khóa đăng nhập trẻ (FR-1.5): Admin khóa khi trẻ đang học lớp, bắt buộc lý do; khóa chỉ chặn đăng nhập bằng mã và thu hồi phiên, không ẩn hồ sơ. Bảng `ChildLoginLock` giữ mọi lần khóa. Giáo viên lớp thấy danh sách trẻ bị khóa và lý do. Ghi `CHILD_LOGIN_LOCKED` / `CHILD_LOGIN_UNLOCKED`.
- Dev mode: `APP_MODE=dev` (mặc định `standard`) chỉ dùng trên máy local với DB local; Admin thấy dữ liệu ở nhà không cần quyền hỗ trợ, mỗi lượt xem ghi audit `devMode: true`. Server từ chối khởi động nếu `NODE_ENV=production` hoặc DB không phải localhost. Không bật trong `.env` dùng chung.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
