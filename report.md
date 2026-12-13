# Báo cáo đánh giá tiến độ LumiKids

**Cập nhật ngày 13/12/2026.** Xem [kết quả kiểm tra mới](#10-ba-giai-đoạn-kiểm-tra-dữ-liệu-và-phục-hồi) và [luồng đang áp dụng](flow.md). Các mục 1–7 là đánh giá tại mốc ghi trong từng mục. Giữ nguyên điểm số cũ để so sánh, chưa chấm lại sau thay đổi.

**Ngày rà soát** 05/12/2026 · **Mã nguồn đối chiếu** cây làm việc tại commit `7abd088`, gồm các thay đổi cục bộ tại thời điểm chạy kiểm thử.

**Phạm vi chức năng đã triển khai ước tính 61%.** LumiKids đã có luồng tạo trò chơi, giao bài, trẻ chơi, chấm điểm từ sự kiện và cập nhật hồ sơ năng lực. Khoảng trống lớn nhất là AI hỗ trợ giáo án và nhận xét, giao bài từ phiên bản giáo án, và minh chứng vận hành trên staging.

**Điểm ước tính theo hồ sơ hiện có là 24,5–32/60 ở TC1 và TC2**, tương đương khoảng 25–32 điểm khi làm tròn. 40 điểm của TC3–TC6 cần thêm minh chứng về thuyết trình, luận văn, vấn đáp và kết quả nổi bật. Phạm vi chức năng dùng SRS hiện tại làm mốc cho đến khi đối chiếu được bản cam kết Bước 3. [system.md](system.md#L116-L380) · [Rubric.md](docs/Rubric.md#L39-L54)

## 1. Cách tính tiến độ chức năng

Mỗi luồng của Chương 4 được tính **1 điểm** khi đã có luồng nghiệp vụ chính, **0,5 điểm** khi mới đáp ứng một phần quan trọng và **0 điểm** khi chưa tìm thấy triển khai. Các luồng được tính ngang nhau. Nhãn **Có luồng chính** dựa trên mã, đường gọi qua các tầng và kiểm thử hiện có. Các tiêu chí định lượng và việc nghiệm thu đầu cuối được ghi riêng.

| Nhóm chức năng | Tổng luồng | Có luồng chính | Một phần | Chưa thấy | Điểm triển khai |
| --- | ---: | ---: | ---: | ---: | ---: |
| 4.1 Người dùng và lớp học | 9 | 4 | 5 | 0 | 6,5/9 |
| 4.2 Giáo án và AI | 7 | 0 | 2 | 5 | 1/7 |
| 4.3 Đánh giá năng lực | 6 | 3 | 2 | 1 | 4/6 |
| 4.4 CDP, Adaptive và gia đình | 4 | 4 | 0 | 0 | 4/4 |
| 4.5 Kho trò chơi và giao bài | 5 | 2 | 3 | 0 | 3,5/5 |
| **Tổng** | **31** | **13** | **12** | **6** | **19/31 = 61,3%** |

Mốc 3,23% của bản rà soát trước dùng phép đếm luồng được xác thực đủ qua UI/API/dịch vụ/DB. Lần này dùng thang triển khai nêu trên và đối chiếu lại CDP, Adaptive, lịch sử chơi tại nhà, thông báo và kho trò chơi gia đình với mã hiện tại. Các mốc ở Chương 5 và phần Hybrid RAG ở Chương 6 được theo dõi riêng.

## 2. Đối chiếu 31 luồng chức năng

### 2.1. Người dùng và lớp học

| Luồng | Trạng thái | Hiện trạng và phần còn thiếu |
| --- | --- | --- |
| FR-1.1 Đăng nhập và phân quyền | Một phần | Có đăng ký/xác minh, đăng nhập theo vai trò, khóa tài khoản, kiểm tra quyền tại API và thu hồi phiên. Chưa thấy luồng cấp vai trò Admin qua ứng dụng hoặc số đo chuyển dashboard trong ≤2 giây. [Auth API](apps/api/src/modules/auth/auth.controller.ts) · [JWT guard](apps/api/src/modules/auth/guards/jwt-auth.guard.ts#L84-L91) |
| FR-1.2 Hồ sơ trẻ | Có luồng chính | Tạo/sửa hồ sơ với lớp tùy chọn, giữ định danh khi chuyển lớp và phân quyền theo quan hệ. Hợp nhất hồ sơ tách thành FR-1.9. [Classrooms service](apps/api/src/modules/classrooms/classrooms.service.ts#L374) · [Family API](apps/api/src/modules/family/family.controller.ts#L35-L51) |
| FR-1.3 Quản lý lớp | Có luồng chính | Admin tạo lớp với giáo viên hợp lệ, giữ ít nhất một giáo viên phụ trách và có chặn lưu trữ lớp còn trẻ. Vòng đời lớp hiện dùng trạng thái lưu trữ. [Classrooms service](apps/api/src/modules/classrooms/classrooms.service.ts#L265-L337) |
| FR-1.4 Tài khoản phụ huynh | Một phần | Hồ sơ do phụ huynh tạo có liên kết người chăm sóc và kiểm tra quyền đọc. Chưa thấy luồng mời/xác nhận thêm người chăm sóc cho hồ sơ có sẵn. [Family repository](apps/api/src/modules/family/family.repository.ts#L86-L113) |
| FR-1.5 Mã đăng nhập trẻ | Có luồng chính | Có cấp, khóa, mở khóa và cấp lại theo quyền, phiên trẻ riêng và nhật ký thao tác quản trị. [Child Auth](apps/api/src/modules/auth/child-auth.controller.ts) · [Classrooms service](apps/api/src/modules/classrooms/classrooms.service.ts#L340-L371) |
| FR-1.6 Danh mục | Một phần | Có quản lý nhóm tuổi, kỹ năng, chỉ số và chủ đề. Cần xác nhận mức đáp ứng của quản lý lĩnh vực, mẫu hoạt động và quy trình thay đổi phiên bản quy tắc. [Curriculum API](apps/api/src/modules/curriculum/admin-curriculum.controller.ts#L38-L137) |
| FR-1.7 Dashboard quản lý | Một phần | Có tổng quan vận hành và đã loại dữ liệu gia đình độc lập khỏi thống kê trường. Endpoint chưa nhận bộ lọc lớp/độ tuổi. Cần minh chứng về phân phạm vi trường và tổng hợp kết quả đánh giá. [Dashboard API](apps/api/src/modules/admin-overview/admin-overview.controller.ts#L5-L15) · [Quy tắc lọc dữ liệu](apps/api/src/modules/admin-overview/admin-overview.repository.ts#L11-L18) |
| FR-1.8 Vào lớp qua liên kết mời | Có luồng chính | Giáo viên tạo/thu hồi mời. Phụ huynh chọn hồ sơ và xác nhận chia sẻ. Duyệt yêu cầu tạo liên kết lớp và xác nhận chia sẻ trong cùng giao dịch. [API lời mời](apps/api/src/modules/family/teacher-class-invites.controller.ts) · [Giao dịch duyệt](apps/api/src/modules/family/family.repository.ts#L218-L260) |
| FR-1.9 Hợp nhất và kết thúc liên kết | Một phần | Đã có rời lớp và thu hồi chia sẻ. Chưa thấy hợp nhất hồ sơ có đồng xác nhận, ánh xạ mã cũ, khử trùng sự kiện và tổng hợp lại kết quả có phiên bản. [Rời lớp](apps/api/src/modules/family/family.repository.ts#L262) |

### 2.2. Giáo án và AI

| Luồng | Trạng thái | Hiện trạng và phần còn thiếu |
| --- | --- | --- |
| UC-AI-01 Sinh giáo án bằng AI | Chưa thấy | Dịch vụ AI hiện cung cấp endpoint sinh nội dung trò chơi. Còn thiếu bản nháp giáo án có bốn phần và tham chiếu trò chơi theo chuẩn đầu ra. [FastAPI](services/ai/app/main.py#L80-L99) |
| UC-AI-02 Chỉnh sửa và hoàn thiện | Một phần | Có editor bốn phần, kéo thả/di chuyển bằng nút, gắn trò đã lưu, lưu nháp/hoàn chỉnh và chặn xung đột revision. Còn thiếu viết lại từng phần bằng AI, sinh trò ngay trong khối và bản chụp giáo án khi giao. [Editor](apps/web/src/features/lesson-plans/lesson-plan-editor.tsx) · [Lưu revision](apps/api/src/modules/lesson-plans/lesson-plans.repository.ts#L143-L164) |
| UC-AI-03 Gợi ý học liệu | Chưa thấy | Kho asset và chọn trò đã có. Chưa thấy gợi ý học liệu dựa trên tuổi, chủ đề, mục tiêu và thao tác gắn học liệu do AI đề xuất vào giáo án. [Lesson Plans API](apps/api/src/modules/lesson-plans/lesson-plans.controller.ts) |
| UC-AI-04 Thư viện giáo án | Một phần | Có danh sách, tìm kiếm/lọc, xem và nhân bản. Còn thiếu gắn lịch dạy với lớp phụ trách và ngày cụ thể. [Thư viện giáo án](apps/web/src/features/lesson-plans/lesson-plans-page.tsx) |
| UC-AI-05 Phản hồi gợi ý AI | Chưa thấy | Còn thiếu chấm 1–5 sao, ghi chú và cập nhật một phản hồi theo `suggestionId`. [Tiêu chí chấp nhận](system.md#L244-L252) |
| UC-AI-06 Chatbot giáo viên | Chưa thấy | Còn thiếu hội thoại nhiều lượt, truy xuất lớp/trẻ theo quyền, ẩn định danh và dẫn bằng chứng. [Tiêu chí chấp nhận](system.md#L254-L270) |
| UC-AI-07 Nhập giáo án có sẵn | Chưa thấy | Còn thiếu nhập DOCX/văn bản, trích xuất an toàn, đối chiếu bốn phần và giữ nguồn nhập để sửa hoặc thử lại. [Tiêu chí chấp nhận](system.md#L272-L288) |

### 2.3. Đánh giá năng lực trẻ

| Luồng | Trạng thái | Hiện trạng và phần còn thiếu |
| --- | --- | --- |
| FR-3.1 Nhận xét chuyên môn | Có luồng chính | Giáo viên tạo và phát hành nhận xét riêng, sửa có lịch sử và lý do khi sửa nhận xét đã công bố. Phụ huynh thấy nhận xét đã phát hành. [Teacher Assessments service](apps/api/src/modules/classrooms/teacher-assessments.service.ts#L117-L183) |
| FR-3.2 AI hỗ trợ viết nhận xét | Chưa thấy | Còn thiếu luồng tạo gợi ý từ bằng chứng được phép, kiểm tra nguồn và duyệt trước khi phát hành. [Tiêu chí chấp nhận](system.md#L296-L302) |
| FR-3.3 Dấu hiệu cần luyện thêm | Một phần | Có cửa sổ bằng chứng, phân biệt LEVEL_0 với điểm 0 và ưu tiên tiêu chí yếu khi đề xuất luyện tập. Cần đối chiếu cách hiển thị trạng thái cần luyện thêm với điều kiện LEVEL_1/LEVEL_2 và khả năng truy vết từng bằng chứng. [Quy tắc đánh giá](apps/api/src/modules/evaluation-profile/domain/assessment-profile-rules.ts#L39-L69) · [Gợi ý luyện tập](apps/api/src/modules/adaptive/domain/recommendations.ts#L118) |
| FR-3.4 Lịch sử đánh giá | Một phần | Có lịch sử chơi và nhận xét, bộ lọc lịch sử và chi tiết kết quả qua nhiều màn hình. Cần nghiệm thu truy vết từ kết quả tới cấu hình lượt, log, người xác nhận và lịch sử sửa, cũng như phạm vi đọc sau khi thu hồi chia sẻ. [Lịch sử phụ huynh](apps/web/src/features/family/family-child-page.tsx#L86-L98) · [API lịch sử giáo viên](apps/api/src/modules/classrooms/teacher-classrooms.controller.ts#L52-L75) |
| FR-3.5 Trẻ tham gia | Có luồng chính | Giao diện trẻ dùng mã đăng nhập, kiểm tra lượt giao và phiên bản, có game runtime. Chưa đo tải màn ≤3 giây và truyền sự kiện ≤1 giây. [Gameplay API](apps/api/src/modules/gameplay/presentation/gameplay.controller.ts) · [Game runtime](apps/web/src/features/game-runtime/game-runtime.tsx) |
| FR-3.6 Thu thập tương tác | Có luồng chính | Có phiên và sự kiện riêng, máy chủ đối chiếu thao tác, theo dõi trạng thái và bối cảnh trường/nhà, theo dõi thời gian hoạt động và xử lý đánh giá sau hoàn thành. Cần nghiệm thu các ca mất mạng, thoát bất thường và mốc tổng hợp ≤5 phút. [Replay sự kiện](apps/api/src/modules/gameplay/domain/session-replay.ts#L175) · [Lưu phiên và cập nhật kết quả](apps/api/src/modules/gameplay/infrastructure/prisma-play-session.repository.ts#L285-L308) |

### 2.4. CDP, Adaptive và gia đình

| Luồng | Trạng thái | Hiện trạng và phần còn thiếu |
| --- | --- | --- |
| FR-4.1 Tổng hợp CDP | Có luồng chính | Đã có CriterionState, SkillState, CDP và xu hướng. Quy tắc và phạm vi theo tuổi có phiên bản. Chưa có kết quả đo mốc cập nhật ≤5 giây trên môi trường nghiệm thu. [API hồ sơ năng lực](apps/api/src/modules/evaluation-profile/presentation/assessment-profile.controller.ts) · [Bộ tính và ghi kết quả](apps/api/src/modules/evaluation-profile/infrastructure/prisma-assessment-snapshots.ts) |
| FR-4.2 Gợi ý cá nhân hóa | Có luồng chính | Đã có ADAPT-1, tối đa ba gợi ý theo chỉ số, độ tuổi và độ khó mục tiêu, có bước xem trước và xác nhận giao bài. [ADAPT-1](apps/api/src/modules/adaptive/domain/adaptive-rules.ts#L6-L21) · [API giao theo năng lực](apps/api/src/modules/adaptive/presentation/adaptive-assignments.controller.ts) |
| FR-4.3 Chia sẻ kết quả và thông báo | Có luồng chính | Phụ huynh có kết quả, nhận xét đã phát hành, thông báo trong web và đánh dấu đã đọc. Có khóa chống trùng. Cần đo ≤5 phút và thử ca ghi thông báo thất bại/gửi lại. [Thông báo](apps/api/src/modules/notifications/notifications.service.ts#L43-L116) · [Thông báo trên Web](apps/web/src/features/family/family-child-page.tsx) |
| FR-4.4 Gia đình độc lập | Có luồng chính | Phụ huynh tạo hồ sơ, mở bài, xem kết quả và nhận gợi ý khi chưa có lớp. Giữ hồ sơ khi vào/rời lớp. Cần đối chiếu khả năng chọn sở thích như đầu vào riêng của lộ trình nếu tiêu chí này giữ nguyên khi nghiệm thu. [Family API](apps/api/src/modules/family/family.controller.ts) · [Gợi ý cho gia đình](apps/api/src/modules/adaptive/presentation/recommendations.controller.ts#L30) |

### 2.5. Kho trò chơi và giao bài

| Luồng | Trạng thái | Hiện trạng và phần còn thiếu |
| --- | --- | --- |
| FR-5.1 Kho trò chơi | Có luồng chính | Có kho chung, mẫu đã hỗ trợ, phiên bản, liên kết tiêu chí/tuổi, kiểm tra tài nguyên và xem trước. Cần bộ dữ liệu nghiệm thu đại diện đủ ba nhóm tuổi. [Game Library service](apps/api/src/modules/learning-content/game-library.service.ts) |
| FR-5.2 Sinh trò chơi | Một phần | Có sinh nội dung theo schema và kiểm tra asset. Một số mẫu được cấu hình theo quy tắc, các lượt gọi LLM có luồng xác thực riêng. Hiện kho gia đình dùng mẫu không gọi LLM. Cần chốt yêu cầu sinh trò bằng AI trong ngữ cảnh gia đình, tích hợp vào khối giáo án và đo thời gian 20/30 giây. [Game Generation service](apps/api/src/modules/game-generation/game-generation.service.ts#L94-L180) |
| FR-5.3 Giao hoạt động | Một phần | Có bài giao cố định và theo năng lực, phân bổ phiên bản theo trẻ, thời điểm mở và hạn. Còn thiếu liên kết tới phiên bản giáo án, bản chụp khối và đủ tham số thời lượng khuyến nghị, số lượt tối đa, giới hạn hỗ trợ như BR-19. [Mô hình lượt giao](apps/api/prisma/schema.prisma#L883-L912) · [Quy tắc BR-19](system.md#L108) |
| FR-5.4 Dashboard hoạt động | Một phần | Có danh sách bài giao, tiến độ và lịch sử chơi. Cần xác nhận tổ hợp bộ lọc lớp/trẻ/kỹ năng/bối cảnh/trạng thái, thời điểm cập nhật và mốc ≤30 giây. [Assignments service](apps/api/src/modules/learning-content/assignments.service.ts) |
| FR-5.5 Kho trò chơi gia đình | Có luồng chính | Có trò riêng theo người tạo, xem trước, giao trong phạm vi chăm sóc và lịch sử luyện tập riêng. Máy chủ loại trò `FAMILY` khỏi chấm chỉ số và cập nhật thích ứng. [Kho gia đình trên Web](apps/web/src/features/family/guardian-family-games-tab.tsx) · [Lọc phạm vi chấm](apps/api/src/modules/gameplay/infrastructure/prisma-play-session.repository.ts#L305-L309) |

## 3. Quy tắc nghiệp vụ, AI và yêu cầu phi chức năng

- **Đánh giá định lượng.** `ce-score-v3` tính điểm ở lần đúng đầu, lần sửa đúng thứ hai/thứ ba và sau gợi ý theo trọng số. Hồ sơ áp dụng cửa sổ 30 ngày, tối thiểu 3 phiên, 2 ngày, 2 bộ nội dung và 15 nhiệm vụ chấm điểm, cùng ngưỡng 40/60/85%. CS 49 nằm ngoài phạm vi 3–4 tuổi. CS 50, CS 52 và Chuẩn 18 nằm ngoài phạm vi chấm tự động hiện tại. [Công thức điểm phiên](apps/api/src/modules/gameplay/domain/criterion-evaluation.ts#L8-L24) · [Quy tắc và phạm vi](apps/api/src/modules/evaluation-profile/domain/assessment-profile-rules.ts#L1-L53) · [Ma trận SRS](system.md#L439-L488)
- **Hybrid RAG.** Chưa tìm thấy luồng tạo gói bằng chứng theo quyền, kho tri thức đã duyệt, bộ truy xuất hoặc bộ kiểm tra đầu ra LLM cho hồ sơ/nhận xét. SRS cho phép bắt đầu bằng metadata và tìm kiếm toàn văn. Khi nghiệm thu cần kiểm tra độ liên quan tài liệu, độ bám bằng chứng, tính hợp lệ của đề xuất, độ trễ và chi phí. [Thiết kế Hybrid RAG](system.md#L548-L576)
- **Nhật ký AI.** Sản phẩm đã có số liệu token/chi phí và mã yêu cầu cho sinh trò chơi. Cần đối chiếu đủ trường của BR-07, thử quyền truy cập và xác minh chính sách lưu 90 ngày. Nhật ký sử dụng AI của nhóm phát triển phục vụ TC2.3 là hồ sơ riêng. [Token Usage](apps/api/src/modules/token-usage/token-usage.service.ts) · [BR-07 và BR-08](system.md#L96-L97)

| Yêu cầu | Minh chứng hiện có và phần cần đo |
| --- | --- |
| NFR-1 và NFR-3 · Hiệu năng và tải | Chưa thấy số đo p95 API không AI ≤2 giây ở 50 người đồng thời hoặc đối chiếu mức tăng ≤20% giữa 10 và 50 người trong cùng kịch bản. |
| NFR-2 · Độ trễ AI | Có luồng sinh trò và xử lý lỗi AI. Chưa có báo cáo p50, p95, tỷ lệ đạt ≤20 giây và timeout 30 giây trên tập nghiệm thu. Luồng sinh giáo án còn thiếu. |
| NFR-4 · Tính khả dụng | Chưa thấy nhật ký uptime ≥99% theo dõi mỗi phút trong 14 ngày liên tiếp trên môi trường phục vụ. |
| NFR-5 · Xác thực và TLS | Có Argon2id với 19 MiB, time cost 2 và parallelism 1. Cần kiểm chứng TLS ≥1.2 trên endpoint triển khai và chạy lại kiểm thử đăng xuất/phân quyền. [Cấu hình băm mật khẩu](apps/api/src/modules/auth/password.service.ts#L6-L12) |
| NFR-6 · Mã hóa dữ liệu | Có AES-256-GCM ở tầng ứng dụng cho dữ liệu hồ sơ trẻ được niêm phong. Cần hồ sơ chứng minh phạm vi gồm kết quả đánh giá, bản sao lưu, quản lý khóa và phục hồi. [Mã hóa dữ liệu trẻ](apps/api/src/common/crypto/child-data-cipher.ts) |
| NFR-7 · Ổn định AI | Chưa có số đo <1% lỗi kỹ thuật trên ≥200 yêu cầu giáo án hợp lệ, tách tỷ lệ lỗi lần đầu và retry. |
| NFR-8 · Tương thích | Báo cáo UX có 26 mẫu tuyến trên Chromium ở 1440×900 và 390×844. Cần kiểm tra các kích thước 360×800, 768×1024, 1280×720 trên Chrome, Edge và Firefox theo test plan, kèm phiên bản thực tế. [Báo cáo UX](ux_ui_report.md#L1-L16) |
| Mục 5.1 · Lưu trữ và phục hồi | Cần minh chứng lưu log tương tác/kiểm toán tối thiểu 12 tháng, cấu hình lưu log AI 90 ngày, sao lưu hằng ngày và ít nhất một lần phục hồi có đối chiếu toàn vẹn. |

Các chỉ tiêu và cỡ mẫu lấy theo [Chương 5 của SRS](system.md#L382-L409).

## 4. Kết quả build và kiểm thử

| Kiểm tra | Kết quả lần rà soát | Giới hạn |
| --- | --- | --- |
| `pnpm build` | **4/4 tác vụ thành công.** | Build được trên máy rà soát. Cần kiểm lại từ đúng commit nộp với môi trường sạch để phục vụ G8. |
| `pnpm test` · API mặc định | **667/667 ca qua, 85/85 tệp.** | Bộ HTTP E2E và bộ integration PostgreSQL chạy bằng cấu hình riêng. |
| `pnpm test` · Web | **33/34 ca qua ở nhóm tạo trò chơi**, sau đó chuỗi test Web dừng. | Assertion kỳ vọng chuỗi “Tạo trò chơi từ mô tả” trong khi giao diện hiện render “Tạo trò chơi”. Các nhóm sau chưa chạy trong lượt này. [Test lỗi](apps/web/tests/game-creation.test.mjs#L101-L119) |
| API HTTP E2E | **42/90 ca qua, 48 ca lỗi.** | Các ca lỗi trả `401`. Các bộ test bị ảnh hưởng tự ký JWT người lớn thiếu `sid`, trong khi guard yêu cầu `sid` trỏ tới phiên còn hiệu lực. Cần cập nhật fixture và chạy lại để kiểm chứng từng hành vi HTTP. [Fixture lớp học](apps/api/test/classrooms.e2e-spec.ts#L118-L129) · [JWT guard](apps/api/src/modules/auth/guards/jwt-auth.guard.ts#L84-L91) |
| FastAPI · `python -m pytest -q services/ai/tests` | **35/35 ca qua.** | Các kiểm thử dùng SDK giả lập, chưa đo độ trễ và độ ổn định trên Gemini thật. [README FastAPI](services/ai/README.md#L13) |
| Integration PostgreSQL | Chưa chạy mới trong lượt rà soát. | Biến `TEST_DATABASE_URL` chưa đặt trong shell. Cần DB kiểm thử riêng và áp migration trước khi chạy. [Cấu hình integration](apps/api/vitest.config.integration.ts) · [Test hồ sơ năng lực](apps/api/test/assessment-profile.integration.ts) |

Báo cáo coverage tuần 12 ghi **99,77% dòng** cho ba thư mục domain được chọn của gameplay, hồ sơ năng lực và adaptive. Cần xuất lại coverage theo đúng commit nộp và ghi rõ phạm vi khi trình bày. [Minh chứng coverage tuần 12](.audit/weekly-reports/logs/12-coverage/coverage-summary.json)

## 5. Đối chiếu rubric

Khoảng điểm dưới đây là ước lượng theo hồ sơ tìm thấy trong workspace. Hồ sơ do nhóm hoặc giảng viên lưu ở ngoài repo cần được đối chiếu trước khi chốt mức. Theo rubric, thiếu minh chứng thì tiêu chí tương ứng chưa được xếp từ Mức 4. [Nguyên tắc chấm](docs/Rubric.md#L4-L19) · [Hồ sơ minh chứng bắt buộc](docs/Rubric.md#L345-L359)

| Tiêu chí | Ước tính | Minh chứng hiện có và phần còn thiếu |
| --- | ---: | --- |
| TC1 · Tính thực tiễn | 4–5/10 | Có bối cảnh, người dùng, phạm vi Nhận thức và mục tiêu sản phẩm trong SRS. Chưa thấy biên bản phỏng vấn/khảo sát thật, bảng so sánh giải pháp hoặc KPI nghiệp vụ đã ký ở Bước 3. [Rubric TC1](docs/Rubric.md#L56-L72) |
| TC2.1 · Phân tích và thiết kế | 6–7/10 | Có BR, AC, 8 NFR định lượng, từ điển sơ bộ và tài liệu kiến trúc. Cần bổ sung ba hình đang chỉ có chú thích trong SRS, cập nhật sơ đồ kỹ thuật theo mã, chốt SDD và truy vết từ AC đến triển khai. [Rubric TC2.1](docs/Rubric.md#L75-L92) |
| TC2.2 · Hoàn thiện sản phẩm | 4,5–5,5/10 | Luồng trò chơi–giao bài–đánh giá đã có. Còn các phần chức năng ở Mục 2, test hiện còn đỏ và chưa có link staging công khai hay log demo nghiệm thu. Cần đối chiếu theo chức năng và khối lượng ở cam kết Bước 3. [Rubric TC2.2](docs/Rubric.md#L93-L109) |
| TC2.3 · Làm chủ việc dùng AI | 1,5–2,5/5 | Có tài liệu bàn giao và log AI của sản phẩm. Chưa thấy nhật ký phát triển đối chiếu prompt, phần mã AI sinh, phần sửa của sinh viên và commit. Thiếu cả nhật ký lẫn cam kết phù hợp thì áp G3, tối đa 2,75 điểm. [Rubric TC2.3](docs/Rubric.md#L110-L130) |
| TC2.4 · Chất lượng mã nguồn | 5,5–7/10 | Có phân mô-đun, cấu hình môi trường, README và lịch sử Git/PR. Cần báo cáo lint/phân tích tĩnh mới, độ trùng lặp, quét secret, tỷ lệ PR được review và danh mục nợ kỹ thuật. [Rubric TC2.4](docs/Rubric.md#L131-L150) |
| TC2.5 · Kiểm thử | 3–3,5/5 | Có unit, mã test HTTP và integration, coverage cục bộ và báo cáo kiểm tra UX. Còn thiếu bộ test theo AC, báo cáo coverage theo phạm vi chốt, danh sách lỗi, kiểm thử phi chức năng và lần CI đạt. [Rubric TC2.5](docs/Rubric.md#L151-L167) |
| TC2.6 · CI/CD và vận hành | 0–1,5/5 | Có Compose cho PostgreSQL/MinIO và health endpoint. Chưa thấy tệp pipeline chạy được, lịch sử deploy, staging, rollback, log tập trung hoặc cảnh báo. [Rubric TC2.6](docs/Rubric.md#L168-L182) |
| TC2.7 · Thực nghiệm người dùng | 0/5 theo hồ sơ hiện có | Báo cáo UX cung cấp bằng chứng kiểm tra kỹ thuật. Chưa thấy thực nghiệm có người dùng đúng đối tượng, kịch bản, dữ liệu ẩn danh, tỷ lệ hoàn thành/SUS và vòng cải tiến đo lại. [Rubric TC2.7](docs/Rubric.md#L183-L197) |
| **Tổng TC1 + TC2** | **24,5–32/60** | Ước lượng theo minh chứng đã kiểm tra. |
| TC3 · Thuyết trình | Chưa ước tính /10 | Cần slide, kịch bản demo, thời lượng diễn tập và cách trình bày số liệu. [Rubric TC3](docs/Rubric.md#L198-L211) |
| TC4 · Luận văn | Chưa ước tính /10 | Có SRS và tài liệu kỹ thuật. Cần luận văn hoàn chỉnh, phần thực nghiệm/bàn luận, tài liệu tham khảo được vận dụng và báo cáo trùng lặp. [Rubric TC4](docs/Rubric.md#L212-L230) |
| TC5 · Vấn đáp | Chưa ước tính /15 | Cần đánh giá trực tiếp khả năng giải thích lựa chọn kiến trúc, mã nguồn, phép tính, quyền truy cập, kiểm thử và triển khai. [Rubric TC5](docs/Rubric.md#L231-L244) |
| TC6 · Kết quả nổi bật | Chưa ước tính /5 | Chưa thấy minh chứng đủ để ghi nhận kết quả nổi bật theo rubric. [Rubric TC6](docs/Rubric.md#L245-L254) |

## 6. Thứ tự hoàn thiện trước bảo vệ

1. **Đối chiếu hồ sơ Bước 3 với giảng viên.** Xác nhận bản cam kết sản phẩm cuối và bộ metric chốt trước mốc 50%, sổ tiến độ có xác nhận, phiếu đăng ký, phân công và quyền truy cập repo cho hội đồng. G1 chi phối điều kiện bảo vệ. G2 và G8 có thể làm giảm mức của TC2.2 và TC2.4. [Quy tắc chặn điểm](docs/Rubric.md#L332-L344)
2. **Khép kín luồng demo từ giáo án đến kết quả.** Ưu tiên sinh giáo án nháp, liên kết phiên bản giáo án với bài giao, lưu bản chụp khối và cấu hình, rồi demo giáo viên → trẻ → phụ huynh. Chốt với giảng viên phạm vi các hạng mục đang thiếu như chatbot, nhập DOCX, gợi ý học liệu, nhận xét AI và Hybrid RAG theo cam kết đã ký.
3. **Làm xanh kiểm thử và đưa staging lên sớm.** Chạy lại Web, HTTP E2E và integration PostgreSQL sau khi xử lý các lỗi đã ghi nhận. Đóng gói và thiết lập CI/CD, sau đó thu dữ liệu tải, TLS, backup/restore và uptime 14 ngày. G5 và G6 ảnh hưởng trực tiếp điểm kiểm thử và vận hành. [Rubric kiểm thử và CI/CD](docs/Rubric.md#L151-L182)
4. **Thu minh chứng người dùng và hoàn thiện hồ sơ nộp.** Dùng người dùng đúng nhóm mục tiêu và dữ liệu ẩn danh, đo tác vụ và phản hồi, triển khai cải tiến rồi đo lại. Hoàn thiện nhật ký AI gắn commit, SDD/sơ đồ, ma trận AC–test, báo cáo coverage và quét secret, luận văn, slide và kịch bản vấn đáp. [Chỉ tiêu minh chứng](docs/Rubric.md#L255-L313) · [Danh mục hồ sơ](docs/Rubric.md#L345-L359)



| Nhóm | Tiến độ ước tính | Phần còn thiếu |
|---|---:|---|
| Người dùng và lớp học | 6,5/9 | Liên kết thêm người chăm sóc vào hồ sơ có sẵn, hợp nhất hồ sơ trùng có xác nhận và truy vết, bộ lọc lớp/độ tuổi và phạm vi trường trên dashboard quản lý. FR-1.1–1.9 |
| Giáo án và AI | 1/7 | Đã soạn, kéo thả, gắn trò và nhân bản giáo án. Còn thiếu sinh bản nháp bằng AI, viết lại từng phần, gợi ý học liệu, chấm sao phản hồi AI, chatbot giáo viên, nhập DOCX/văn bản và gắn lịch dạy. UC-AI-01–07 |
| Đánh giá năng lực | 4/6 | Đã có nhận xét thủ công, phát hành, lưu lịch sử sửa và chấm điểm từ phiên chơi. Còn thiếu AI hỗ trợ viết nhận xét, cần đối chiếu nốt cách hiển thị “cần luyện thêm” và truy vết từ lịch sử tới bằng chứng. Chưa thấy triển khai Hybrid RAG ở Chương 6. FR-3.1–3.6 · Hybrid RAG |
| CDP, Adaptive và gia đình | 4/4 luồng chính | Đã có Score/LEVEL, hồ sơ theo độ tuổi, gợi ý theo ADAPT-1, thông báo bài giao và sử dụng độc lập tại nhà. Còn cần đo thời gian cập nhật CDP ≤5 giây, thông báo ≤5 phút và kiểm chứng ca gửi thông báo thất bại. FR-4.1–4.4 |
| Kho trò chơi và giao bài | 3,5/5 | Đã có kho chung, kho riêng gia đình và phân bổ độ khó theo trẻ. Khoảng trống lớn là giao từ giáo án và lưu bản chụp phiên bản giáo án, các khối, thời lượng và giới hạn lượt. Cũng cần chốt phạm vi sinh trò bằng AI tại nhà: mã hiện tại cho phụ huynh tạo trò theo mẫu không gọi LLM. FR-5.1–5.5 |

## Việc cần ưu tiên trước bảo vệ

1. Xác nhận hồ sơ Bước 3 trước. Workspace chưa có minh chứng cho bản cam kết sản phẩm và bộ metric đã ký đúng mốc, hoặc sổ tiến độ có xác nhận. Nếu bản cam kết chưa được chốt đúng hạn, G1 ảnh hưởng trực tiếp đến điều kiện bảo vệ. Dùng bản cam kết đã ký làm mẫu số chính thức khi tính mức hoàn thành. Quy tắc G1–G10 và hồ sơ bắt buộc
2. Khép kín luồng demo và làm xanh kiểm thử. pnpm build qua 4/4 tác vụ, bộ test API mặc định qua 667/667, FastAPI qua 35/35. Bộ HTTP riêng qua 42/90. Cả 48 ca rớt đều nhận 401, và các bộ test đó tạo JWT thiếu sid mà guard hiện yêu cầu. Bộ Web dừng ở một assertion về nội dung màn tạo trò chơi, nên các nhóm test Web phía sau chưa chạy trong lượt đó. Cần chạy lại với DB kiểm thử riêng và demo xuyên suốt từ giáo án → giao bài → trẻ chơi → giáo viên/phụ huynh xem kết quả. JWT guard · Test màn tạo trò
3. Đưa staging lên sớm để thu số liệu. Chưa thấy cấu hình CI/CD và lịch sử deploy trong workspace. Cần đo p95 với 50 người đồng thời, uptime trong 14 ngày, độ ổn định AI trên ít nhất 200 yêu cầu hợp lệ, và lưu minh chứng TLS, mã hóa dữ liệu, sao lưu/phục hồi. Báo cáo UX đã có kiểm tra Chromium ở hai kích thước, còn thiếu ma trận trình duyệt và viewport quy định trong SRS. NFR-1–8 · Báo cáo UX
4. Bổ sung minh chứng chấm điểm. Chưa thấy hồ sơ khảo sát/phỏng vấn và so sánh giải pháp cho TC1, thực nghiệm người dùng thật có số liệu trước–sau cho TC2.7, hoặc AI Usage Log của nhóm gắn với commit cho TC2.3. Tài liệu thiết kế cũng cần bổ sung các sơ đồ đang chỉ có chú thích hình và cập nhật sơ đồ theo kiến trúc hiện tại. Chuẩn bị kèm ma trận tiêu chí chấp nhận → test, báo cáo coverage, quét secret, danh sách lỗi, luận văn và slide demo. Hồ sơ bắt buộc · Sơ đồ trong SRS

## 7. Rà soát luồng web giáo viên (Codex, chỉ đọc)

Ngày 10/12/2026. Codex rà mã nguồn, không chạy trình duyệt, không sửa file. Bảng dưới đây giữ nguyên phát hiện ở thời điểm rà soát. Xem mục 9 để biết các thay đổi sau đó.

| # | Mức | Vấn đề | Vị trí |
|---|---|---|---|
| 1 | Cao | Chuyển lớp không kiểm tra lại đồng ý chia sẻ; lớp mới ghi nhận xét được, lớp cũ vẫn đọc được dữ liệu (BR-15, BR-16) | classrooms.repository.ts:504; teacher-assessments.service.ts:53 |
| 2 | Cao | Giáo viên lớp mới phát hành/sửa/xóa bản nháp của lớp cũ; API lọc theo trẻ, không theo lớp | child-assessments-panel.tsx:192; teacher-assessments.service.ts:59; teacher-assessments.repository.ts:39 |
| 3 | Cao | Bài đã giao vẫn hiện tên và tiến độ của trẻ sau khi gia đình thu hồi đồng ý | assignment-detail-page.tsx:274; assignments.service.ts:443 |
| 4 | Cao | Tab Xu hướng hiện lượt chơi trước khi trẻ vào lớp (không lọc theo ngày ghi danh) | prisma-assessment-profile-reader.ts:396; assessment-trend.tsx:281 |
| 5 | Cao | Giáo viên được khóa/mở khóa đăng nhập trẻ; FR-1.5 và CLAUDE.md chỉ cho Admin khóa | teacher-child-page.tsx:322; teacher-classrooms.controller.ts:155; system.md:137 |
| 6 | Trung bình | Giao bài cho một trẻ có thể thành giao cả lớp khi trẻ không còn trong danh sách | assignment-new-page.tsx:61, :102 |
| 7 | Trung bình | Gợi ý nhận xét ghi kỳ kết thúc = windowEnd (có thể không phải ngày hiện tại) | assessment-drafts.service.ts:97; assessment-profile.ts:235 |
| 8 | Trung bình | Giao bài theo năng lực có thể khác bản đã xem trước (API tính lại phân bổ) | assignment-new-page.tsx:150; adaptive-assignments.service.ts:80 |
| 9 | Trung bình | Thử lại sau khi mất phản hồi có thể tạo hai bài giao (không có idempotency key, trái BR-20) | assignment-new-page.tsx:165; assignments.service.ts:251; assignment.ts:37 |
| 10 | Trung bình | Gợi ý nhận xét vượt 20 giây của trình duyệt: gọi AI tuần tự, mỗi tiêu chí tối đa 2 lần, mỗi lần tới 10 giây. Trình duyệt báo 'không thể kết nối máy chủ' nhưng bản nháp đã lưu trên máy chủ, tải lại mới thấy | assessment-drafts.service.ts:54; http-draft-writer.ts:16; child-assessments-panel.tsx:130; api.ts:107 (timeout 20 s) |
| 11 | Trung bình | Câu mẫu 'đang tiến bộ dần' không có dữ liệu so sánh kỳ trước (FR-3.2) | assessment-draft-text.ts:43; system.md:304 |
| 12 | Trung bình | Lỗi quyền khi tải lại Lịch sử chơi vẫn để bảng cũ trên màn hình | use-resource.ts:20; teacher-child-page.tsx:244 |
| 13 | Trung bình | Chuyển tab Xu hướng làm mất nội dung nhận xét đang soạn, không cảnh báo | child-assessments-panel.tsx:31, :161; teacher-child-page.tsx:281 |
| 14 | Trung bình | Nhật ký nhận xét thiếu người viết, ngày phát hành, người xác nhận; lịch sử sửa thiếu chỉ số và kỳ cũ; bản nháp không có lý do sửa (FR-3.1, FR-3.4) | child-assessments-panel.tsx:68, :90, :196 |
| 15 | Trung bình | Yêu cầu vào lớp bị giới hạn 100 bản ghi, không phân trang, không báo | family.repository.ts:196; family-requests-panel.tsx:36 |
| 16 | Trung bình | Duyệt yêu cầu vào lớp không làm mới danh sách trẻ đã tải | family-requests-panel.tsx:60, :109; teacher-classroom-page.tsx:101 |
| 17 | Trung bình | API trả email tài khoản phụ huynh cả khi yêu cầu đã từ chối (BR-15); cần xác minh có cần cho yêu cầu đang chờ | family-requests-panel.tsx:162; class-invites.service.ts:97 |
| 18 | Trung bình | Có thể duyệt lưu phiên bản trò chơi khi xem thử hình ảnh thất bại | game-preview.tsx:133; game-creator.tsx:623; save-game-panel.tsx:228 |
| 19 | Trung bình | Bộ lọc 'Ở lớp' bỏ sót các phiên cũ có context null (CLAUDE.md coi null là trường) | play-history-table.tsx:51; classrooms.repository.ts:688 |
| 20 | Trung bình | Biểu đồ Chỉ số chỉ hiện nhóm tuổi đầu tiên, không có điều khiển chọn nhóm tuổi | teacher-child-page.tsx:224; assessment-profile-panel.tsx:25 |
| 21 | Trung bình | Tạo trò chơi Vị trí trong không gian: không có nút thử lại khi lỗi tải ảnh, không giải thích khi danh mục trống | game-creator.tsx:196, :469 |
| 22 | Trung bình | Danh mục nhóm tuổi trống làm khóa nút Lưu mà không có giải thích | save-game-panel.tsx:52, :175 |
| 23 | Thấp | Trẻ đã chuyển lớp vẫn hiện nút Gợi ý/Thêm nhận xét mà API sẽ từ chối | teacher-child-page.tsx:130; child-assessments-panel.tsx:149 |
| 24 | Thấp | Gợi ý & Độ khó hiện nút giao bài cho giáo viên không có quyền ASSIGN_ACTIVITIES; chữ 'chưa được giao bài' gây hiểu nhầm | teacher-child-page.tsx:260; assignment-new-page.tsx:48 |
| 25 | Thấp | Trẻ chưa có bằng chứng: gợi ý chỉ hiện 'Đã tạo 0 bản nháp', không giải thích (FR-3.2) | assessment-drafts.service.ts:82; child-assessments-panel.tsx:164 |

Nguyên nhân 'Không thể kết nối máy chủ' khi bấm Gợi ý nhận xét (mục 10): trình duyệt hủy sau 20 giây, trong khi máy chủ vẫn xử lý tiếp và lưu bản nháp. Log `services/ai` cho thấy mỗi lượt gọi Gemini mất khoảng 1–16 giây, nên tổng thời gian dễ vượt 20 giây. Cách sửa: trả kết quả ngay và tạo bản nháp nền, hoặc gọi song song có giới hạn.

## 8. Ghi chú tổng hợp của trợ lý (12/12/2026)

Phần này gom những gì đã rà trong các phiên làm việc gần đây: điểm mạnh, điểm yếu, và chỗ yêu cầu, tài liệu và mã nguồn đang mâu thuẫn. Nhãn: **[Đã kiểm]** = chạy hoặc đọc mã trong phiên này; **[Từ báo cáo]** = lấy từ các mục trên, chưa chạy lại; **[Suy luận]** = chưa đủ bằng chứng.

### 8.1 Điểm mạnh

- **Phân quyền theo lớp và theo bối cảnh.** Giáo viên chỉ thấy lớp mình phụ trách. Lượt chơi ở nhà chỉ hiện khi phụ huynh còn đồng ý chia sẻ (`homeHidden`, `sharesPlayResults`). [Đã kiểm]
- **Chấm điểm ở máy chủ.** Trình duyệt không ghi kết quả. Máy chủ phát lại sự kiện bằng engine dùng chung để tính điểm, và từ chối kết quả lệch. [Đã kiểm, đọc `gameplay.service.ts` và `session-replay.ts`]
- **Dữ liệu trẻ được bảo vệ.** Tên và ngày sinh mã hóa AES-256-GCM. Mã đăng nhập trẻ chỉ lưu HMAC và hiện một lần. Mật khẩu băm bằng Argon2id. [Đã kiểm, đọc mã]
- **Nhật ký kiểm toán chỉ thêm.** Các thao tác nhạy cảm (cấp mã, khóa, quyền hỗ trợ, xem dữ liệu ở nhà) đều được ghi. [Đã kiểm, đọc mã]
- **Kiểm thử đơn vị đang xanh.** Lần chạy hôm nay: `pnpm --filter api test` đạt **675/675 ca trên 86 tệp**, typecheck API đạt. Con số 667/85 trong mục 4 là lần chạy trước. [Đã kiểm]
- **Tài liệu nghiệp vụ chi tiết.** `system.md` có BR-01..BR-20 và FR. `flow.md` mô tả từng luồng bằng tiếng Việt, có file và dòng tham chiếu. [Đã kiểm]

### 8.2 Những hạn chế cần theo dõi

Các kiểm thử cục bộ chưa cung cấp số đo độ trễ thực tế của Gemini, thực nghiệm với giáo viên và phụ huynh hay kết quả vận hành trên staging. Cần đánh giá độc lập các luồng sinh trò chơi, giáo án và truy xuất tài liệu.

### 8.3 Quyết định nghiệp vụ

- Hồ sơ do trường tạo không bổ sung trường người giám hộ hành chính. Yêu cầu này đã được loại khỏi phạm vi.
- Chuyển lớp nội bộ giữ quyền đang chia sẻ theo trường. Gia đình đã đồng ý theo lớp phải xác nhận lại trước khi chuyển.
- Khóa đăng nhập và ngưng hoạt động hồ sơ là hai thao tác riêng của Admin. Rời lớp không tự động ngưng hồ sơ.
- Lịch sử đã phát hành được giữ. Nháp và bằng chứng gốc không đi theo trẻ sang lớp mới.

### 8.4 Việc đã làm trong các phiên gần đây

- Sửa BR-03: nháp nhận xét chỉ thao tác được trong lớp chứa nó. Commit `35ced33` trên `dev`. Đã xử lý xung đột với `publish()` do bản cập nhật bên trên (giữ thông báo, đổi lời gọi sang chữ ký có `classId`). Typecheck đạt; test nhận xét 12/12 đạt. [Đã kiểm]
- Thử chặn chuyển lớp cho trẻ có phụ huynh rồi gỡ lại theo quyết định của bạn. Không còn thay đổi nào ở `classrooms.service.ts`. [Đã kiểm, git diff trống]
- Viết `flow.md` chi tiết. Chưa commit.
- Kéo `dev` về; `origin/dev` đi trước 28 commit. [Đã kiểm]

### 8.5 Trạng thái repo lúc viết ghi chú

- Nhánh `dev`, đã đồng bộ `origin/dev`, có commit `35ced33` chưa push.
- Chưa commit: `flow.md`, `.audit/`, `claymorphism/`, `design-preview/`, `Mau_Giao_An_LumiKids_CT_GDMN.docx`.
- Chưa push. Chưa đọc được trạng thái PR trên GitHub.

## 9. Kết quả kiểm tra ngày 12/12/2026

| Phạm vi | Kết quả đối chiếu với mục 7 | Cách kiểm tra |
|---|---|---|
| Chia sẻ, chuyển lớp, yêu cầu vào lớp (#1, #4, #15–17) | Xác nhận v2 nêu rõ quyền xem lịch sử trường và nhà ở lớp mới. Xác nhận v1 cần được gia hạn bởi đúng phụ huynh. Danh sách yêu cầu phân trang, loại email và thu gọn lịch sử đã xử lý. | [Luồng chuyển lớp](flow.md#4-chuyển-lớp-trẻ-đang-học-một-lớp) và [kiểm thử PostgreSQL](apps/api/test/classrooms.integration.ts) |
| Đăng nhập và trạng thái (#5) | Admin ghi lý do khi khóa, mở khóa, ngưng và kích hoạt lại. Phiên bị thu hồi không dùng lại được. Có tùy chọn hủy mã bị lộ. | [Kiểm thử quyền HTTP](apps/api/test/classrooms.e2e-spec.ts) và [quản lý phiên](apps/api/src/modules/auth/child-auth.service.ts) |
| Giao bài (#3, #6, #8, #9) | Lọc theo quyền hiện tại, chặn chuyển đích cá nhân thành cả lớp, đối chiếu người nhận và phân bổ. Khóa yêu cầu chống lặp. Có thể lưu giáo án hoàn tất kèm phiên bản và các khối. | [Kiểm thử giao bài](apps/api/test/assignments.integration.ts) |
| Nhận xét (#2, #7, #11, #13, #14, #23–25) | Tách nháp theo lớp, chọn nhóm tuổi, so hai kỳ ngày Việt Nam, giữ LEVEL_0. Lưu bằng chứng gốc, kiểm tra quyền khi mở. Giữ biểu mẫu khi đổi tab. Hiện tác giả, ngày và kỳ trước khi sửa. | [Kiểm thử hồ sơ](apps/api/test/assessment-profile.integration.ts) và [kiểm thử nháp](apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.spec.ts) |
| Sự kiện BR-13 | Lưu số thứ tự và thời gian giữa thao tác nếu hợp lệ. Lấy trẻ và hoạt động qua phiên. Dữ liệu cũ không được suy diễn thời lượng. | [Ghi sự kiện](apps/api/src/modules/gameplay/infrastructure/prisma-play-session.repository.ts) |
| Kho trò chơi và hồ sơ (#18–22) | Web chặn duyệt và lưu khi ảnh xem thử chưa sẵn sàng. Có hướng dẫn khi thiếu nhóm tuổi và nút tải lại học liệu vị trí. Tab Chỉ số dùng chung bộ chọn tuổi với Tổng quan. Bộ lọc ở lớp bao gồm phiên cũ có context rỗng. | Đối chiếu mã Web và truy vấn lịch sử. Cần thử thêm lỗi mạng trên trình duyệt với tài khoản thật. |
| Giao diện (#12, #13) | Xóa dữ liệu cũ khi tải lỗi, giảm lề và khoảng trống trong khung dùng chung, thu gọn điều hướng máy tính bảng. | Render Chromium với dữ liệu mẫu ở các chiều rộng 320, 390, 768, 1024 và 1440 px. |

### Phạm vi xác minh

Kết quả cục bộ gồm 737 kiểm thử API, 91 HTTP, 38 tích hợp PostgreSQL trên cơ sở dữ liệu tạm có áp dụng migration, 107 kiểm thử hợp đồng dùng chung, 302 Web và 7 kiểm thử tạo nháp AI đều đạt. Các bài kiểm thử AI dùng phản hồi mô phỏng. Chưa triển khai lên cơ sở dữ liệu vận hành. Khi triển khai cần đồng bộ Web, API, dịch vụ AI và các migration, bao gồm cột bằng chứng và khóa yêu cầu. Web gửi `requestKey`, `expectedChildIds` và thêm `expectedRows` cho bài thích ứng. Phiên trẻ cũ thiếu sid cần làm mới hoặc đăng nhập lại.

### Giới hạn còn lại

- Kiểm tra ngôn ngữ theo mẫu chỉ chặn các nhóm diễn đạt đã nhận diện. Giáo viên vẫn duyệt nhận xét. Chưa xác nhận SLA 10 giây khi dùng Gemini thật (#10).
- Chưa xác minh toàn bộ nhật ký người xác nhận riêng với tác giả (#14), toàn bộ luồng lưu trò chơi trên trình duyệt, tính năng AI tại nhà hoặc Hybrid RAG.
- BR-19 có bản chụp giáo án tùy chọn. Giới hạn lượt được bổ sung trong đợt 2 bên dưới. Các cấu hình hỗ trợ riêng ngoài giới hạn lượt cần nghiệm thu độc lập.

## 10. Ba giai đoạn kiểm tra dữ liệu và phục hồi

Ngày 13/12/2026. Mã số dưới đây thuộc đợt rà soát 18 phát hiện trên cây mã nguồn tương ứng với dev tại `f237c99`. Các số mục 7–9 thuộc các đợt rà soát trước.

| Giai đoạn | Phát hiện | Kết quả triển khai |
|---|---|---|
| 1 | #02, #05, #13 | Nhận xét có bằng chứng giữ nguyên phạm vi và kỳ. Khi sửa hoặc duyệt, API đối chiếu trạng thái cùng phiên bản `expectedUpdatedAt`. Mỗi lần ghi tăng mốc phiên bản ít nhất 1 ms. Lưu người duyệt và phiên bản được duyệt trong giao dịch phát hành. Dữ liệu cũ thiếu người duyệt vẫn hiển thị chưa ghi nhận. |
| 1 | #01 | Vẫn kiểm tra đủ danh sách xem trước. Chỉ tạo người nhận có trò. Lưu trẻ bỏ qua cùng lý do trong `skippedAllocations`. Loại người nhận rỗng cũ khỏi tiến độ và danh sách chơi. |
| 1 | #03, #06, #12 | Dùng khóa chống trùng cho cả hai cách giao tại nhà. Đồng bộ lưu trữ và ghi danh bằng khóa dòng lớp. Kiểm tra trạng thái trẻ khi xếp đơn, xếp hàng loạt, chuyển lớp và duyệt yêu cầu. |
| 2 | #04 | Giao bài của giáo viên, phát hành nhận xét và chuyển lớp ghi sự kiện vào `NotificationOutbox` cùng giao dịch. Worker nhận tối đa 50 sự kiện mỗi lượt, giữ quyền xử lý 60 giây và giãn khoảng thử lại. Theo dõi `attempts`, `lastError` và `availableAt`. Thông báo chống trùng theo người nhận. |
| 2 | #11 | Đổi trạng thái trẻ, khóa hoặc mở đăng nhập và cấp mã ghi nhật ký trong giao dịch nghiệp vụ. Chỉ thêm mã vào danh sách đã cấp sau khi ghi thành công. |
| 2 | #14, #15 | Dùng chung ngân sách 8,5 giây cho các lần gọi viết nháp, chuyển sang mẫu khi hết thời gian. Hàng đợi hồ sơ giãn thời gian thử theo từng phiên. Sau 6 lần lỗi, tách phiên ra để kiểm tra qua `assessmentError` có tiền tố `MANUAL_REVIEW`. Log `ASSESSMENT_OLDEST_READY_MS` đo tuổi phiên chờ đủ điều kiện lâu nhất. |
| 3 | #07, #08, #09, #10 | Đối chiếu `expectedRows` khi giao thích ứng tại nhà. Tính trạng thái theo người nhận, giữ hạn muộn nhất. Đọc trực tiếp theo mã bài sau khi tạo. Phân trang theo `after`, hỗ trợ lọc trạng thái, khoảng ngày mở và năm học. Mỗi trang lớp hiển thị 20 bài. |
| 3 | #16, #17, #18 | Không suy diễn bối cảnh phiên cũ. Phiên thiếu bối cảnh hoặc độ khó bị loại khỏi bằng chứng. Tính tuổi tại ngày mở bài theo giờ Việt Nam. Phân biệt nguồn viết nháp AI, mô phỏng và mẫu. |

### Kiểm tra ngày 13/12/2026

Đã qua 743 kiểm thử đơn vị API, 91 kiểm thử HTTP, 44 kiểm thử tích hợp trên PostgreSQL 16 tạm, 108 kiểm thử hợp đồng dùng chung và 53 kiểm thử Web chọn lọc. TypeScript API và Web cùng kiểm tra schema Prisma đã qua.

Các ca tích hợp gồm tranh chấp sửa với duyệt nhận xét, lưu trữ với chuyển lớp hoặc duyệt vào lớp, hai yêu cầu giao bài cùng khóa, gia hạn đồng thời, thử lại thông báo và hoàn tác trạng thái khi ghi audit lỗi.

### Điều kiện triển khai và giới hạn

Áp dụng hai migration `20261213000000_data_consistency` và `20261213000001_assessment_publisher` trước khi chạy API mới. Phát hành Web đồng bộ vì API yêu cầu khóa và phiên bản mới. Kiểm tra hàng đợi khi triển khai. Các sự kiện chưa từng được lưu trước migration không được tái tạo tự động.

Chưa đo thời gian toàn luồng với Gemini thật và tải thực tế. Chưa nghiệm thu thao tác trình duyệt trên staging. RAG được hoãn đến sau nghiệm thu.

## Rà soát lần hai ngày 13/12/2026

Bảng này cập nhật các nhận định cũ về cùng chức năng. Số thứ tự áp dụng riêng cho đợt 2.

| Mục | Thay đổi | Kết quả cần nghiệm thu |
|---|---|---|
| 01 | Giới hạn lượt tùy chọn | Mỗi trò của mỗi trẻ có số lượt riêng trong bài. Mặc định không giới hạn. Chỉ trừ lượt hoàn thành. |
| 02 | Sửa bản đã phát hành | Giáo viên phụ trách ghi lý do, lưu trực tiếp. Giữ người phát hành ban đầu và lịch sử. |
| 03 | Đồng bộ bằng chứng | Tổng số phiên, ngày và nhiệm vụ gồm cả chỉ số có dữ liệu nhưng chưa đủ xếp mức. Giữ LEVEL_0. |
| 04 | Trẻ xin chơi lại | Xin lượt, thời gian hoặc cả hai. Gia hạn riêng giải quyết yêu cầu chỉ xin thời gian. |
| 05 | Bài hẹn giờ | Gia đình xem được bài sắp mở từ thông báo, chưa chơi được. |
| 06 | Mở trò đồng thời | Khóa theo trẻ khi mở phiên. Không sửa hàng loạt các phiên cũ. |
| 07 | Tuổi phiên bản | Chụp nhóm tuổi khi giao, từ chối đổi tuổi phiên bản đã giao hoặc đã chơi. |
| 08 | Giáo án kèm bài | Xác minh bộ phiên bản cố định hoặc bộ hoạt động thích ứng khi tạo bài. |
| 09 | Hồ sơ hết hạn | Tách lỗi theo trẻ và nhóm tuổi, giãn lần thử lại, chuyển kiểm tra thủ công sau sáu lỗi. |
| 10 | Lưu nháp từng phần | Báo mục chưa lưu, hỗ trợ thử lại và dò trùng. Lỗi quyền vẫn dừng yêu cầu. |
| 11 | Quyền hỗ trợ | Cấp, thu hồi và ghi nhật ký trong cùng giao dịch. Không cắt danh sách gia đình ở 20 quyền. |
| 12 | Người sửa nhận xét | Phụ huynh thấy tác giả và người cập nhật gần nhất cùng thời điểm sửa. Khi thông báo gửi trễ, dẫn đến bản hiện tại. Không công khai lý do hoặc bản cũ. |
| 13 | Nhật ký AI | Phân biệt hết thời gian với lỗi kết nối. Lưu phiên bản prompt nếu dịch vụ nhận xét hoặc giáo án trả về. |
| 14 | Danh sách giáo án | Phân trang 50 mục bằng con trỏ. Web tải các trang và cho tìm theo tên khi giao bài. |
| 15 | Vận hành thông báo | Ghi số chờ, tuổi hàng đợi, số thử lại và P95 một giờ. Sau 10 lần thử, sự kiện chưa xử lý vẫn nằm trong outbox để kiểm tra. |

Áp dụng migration `20261213000002_review_followup` sau hai migration đợt 1. Triển khai đồng bộ shared, API, Web và dịch vụ AI. Với nhận xét cũ chỉ khôi phục thông tin cập nhật nếu lịch sử chứng minh bản trước đã phát hành. Không suy đoán với dữ liệu còn thiếu.

Giám sát `NOTIFICATION_QUEUE` và `CriterionState.expiryError`. Sau khi khắc phục nguyên nhân, người vận hành có thể đưa đúng sự kiện hoặc bản ghi lỗi trở lại hàng chờ bằng cách đặt lại số lần thử và mốc thử tiếp. P95 đo đến khi worker xử lý xong, chưa chứng minh người dùng nhận thông báo trong 5 phút ở tải thực. Hybrid RAG vẫn để sau nghiệm thu.
