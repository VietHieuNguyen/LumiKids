# ĐẶC TẢ YÊU CẦU PHẦN MỀM LUMIKIDS

## 1. Giới thiệu

### 1.1. Thông tin tài liệu

| Thuộc tính | Nội dung |
|---|---|
| Hệ thống | LumiKids – Nền tảng giáo dục mầm non hỗ trợ thiết kế hoạt động, đánh giá và cá nhân hóa bằng dữ liệu trò chơi |
| Giai đoạn đặc tả | Tiểu luận chuyên ngành (TLCN) |
| Phiên bản | SRS đối chiếu core TLCN, ngày 13/12/2026 |
| Mốc mã nguồn | Nhánh `dev`, commit `0fe2215` |
| Nguồn chính | Mã API, giao diện, hợp đồng shared, dịch vụ AI và Prisma schema trong repository |
| Định hướng phát triển | Khóa luận tốt nghiệp (KLTN), trình bày riêng tại mục 10 |

### 1.2. Mục đích và nguyên tắc đặc tả

Tài liệu mô tả yêu cầu chức năng, quy tắc nghiệp vụ, dữ liệu, kiến trúc và giới hạn của core đã được cài đặt tại mốc mã nguồn trên. Các tiêu chí chấp nhận (AC) dùng để kiểm tra hành vi tương ứng, không được hiểu là tất cả đã qua nghiệm thu.

Cách phân biệt trạng thái trong tài liệu:

- **Có triển khai** là đã đối chiếu được đường xử lý trong mã nguồn.
- **Mục tiêu chưa đo** là ngưỡng nghiệm thu cần kiểm chứng bằng thực nghiệm.
- **Giới hạn hiện tại** là điều chưa được cơ chế đang có bảo đảm hoặc còn bất nhất.
- **Dự kiến KLTN** là hướng phát triển, chưa thuộc chức năng TLCN được mô tả là đã có.

Mã nguồn và schema là căn cứ cho hành vi hiện tại. SRS không dùng mô hình dữ liệu cũ hoặc kế hoạch phát triển để khẳng định tính năng đã triển khai. Không suy ra độ ổn định, hiệu năng hoặc hiệu quả giáo dục chỉ từ việc có mã.

### 1.3. Phạm vi sản phẩm

LumiKids hiện là ứng dụng web tiếng Việt, dùng qua trình duyệt trên máy tính, máy tính bảng và điện thoại. Core TLCN gồm năm nhóm mục tiêu:

1. Giáo viên soạn, nhập, tạo nháp giáo án và viết lại từng phần có AI hỗ trợ; tổ chức các khối tiến trình, gắn trò chơi và lưu giáo án.
2. Trẻ thực hiện trò chơi theo mẫu thông qua bài giáo viên giao hoặc hoạt động phụ huynh chọn.
3. Máy chủ thu thập và xác minh tương tác, ghi kết quả, thời gian hoạt động, lượt hoàn thành và bỏ dở.
4. Hệ thống tổng hợp kết quả Nhận thức, hỗ trợ giáo viên đọc bằng chứng, lập và phát hành nhận xét cho phụ huynh.
5. Hệ thống điều chỉnh độ khó và đề xuất hoạt động theo quy tắc dữ liệu, phục vụ cả lớp học và gia đình độc lập.

App mobile độc lập và đánh giá bốn lĩnh vực ngoài Nhận thức chưa thuộc core TLCN hiện hành. RAG, chatbot hiểu ngữ cảnh và sửa/nâng cấp trò chơi bằng prompt thuộc định hướng KLTN tại mục 10.

### 1.4. Thuật ngữ và quy ước

| Thuật ngữ | Ý nghĩa trong phiên bản này |
|---|---|
| FR / UC / AC / BR / NFR | Yêu cầu chức năng / use case / tiêu chí chấp nhận / quy tắc nghiệp vụ / yêu cầu phi chức năng |
| Skill / AssessmentCriterion | Chuẩn / chỉ số trong danh mục của hệ thống |
| Activity | Loại hoạt động cố định, ánh xạ một GameType với một chỉ số |
| ActivityVersion | Trò chơi đã lưu thuộc Activity, có nội dung, tuổi, độ khó, số phiên bản và người tạo |
| ActivityAssignment | Một lượt giao bài, có nguồn, thời gian mở, hạn và người nhận |
| FIXED / ADAPTIVE | Giao phiên bản cụ thể / chọn Activity rồi phân bổ phiên bản theo từng trẻ |
| SCHOOL / HOME | Bối cảnh lượt chơi, hiện được gán từ nguồn giao TEACHER/GUARDIAN; không xác định bằng vị trí địa lý của thiết bị |
| LIBRARY / FAMILY | Kho trò chung / kho trò riêng của phụ huynh tạo. Phạm vi kho độc lập với bối cảnh lượt chơi |
| PlaySession / InteractionEvent | Một lượt chơi / sự kiện tương tác của lượt đó |
| SessionPerformance | Cấu trúc kết quả lưu JSON trong PlaySession, không phải bảng riêng |
| CDP | ChildDevelopmentProfile, kết quả Nhận thức tổng hợp từ trò chơi |
| LEVEL_0 | Không đủ bằng chứng để xác định mức, không phải điểm 0 |
| ADAPT-1 | Quy tắc độ khó phiên bản adapt-v1, độc lập với việc giáo viên viết nhận xét |
| Snapshot | Bản ghi kết quả hoặc bằng chứng tại một thời điểm, có phạm vi và phiên bản |
| NotificationOutbox | Hàng chờ thông báo lưu trong PostgreSQL, được bộ xử lý trong tiến trình API đọc và thử lại |
| RAG | Sinh nội dung có hỗ trợ truy xuất tri thức/ngữ cảnh, dự kiến KLTN |

Mã nhóm tuổi đánh giá là `3-4`, `4-5`, `5-6`. Mã bản ghi AgeGroup dùng cho danh mục và phiên bản trò có thể khác nhãn này. Khi kiểm tra tuổi giao bài, API dùng minAge/maxAge của nhóm tuổi phiên bản.

## 2. Tổng quan hệ thống

### 2.1. Tác nhân

| Tác nhân | Phạm vi chính |
|---|---|
| ADMIN | Quản lý tài khoản, lớp, hồ sơ trường, danh mục, học liệu, cấu hình, thống kê và hỗ trợ theo quyền |
| TEACHER | Lớp được phân công, giáo án của mình, kho chung, cấp mã trẻ, giao bài, bằng chứng và nhận xét thuộc quyền |
| GUARDIAN | Hồ sơ trẻ qua GuardianChild, hoạt động gia đình, xin vào/rời lớp, chia sẻ, nhận xét phát hành và quyền hỗ trợ |
| CHILD | Đăng nhập mã riêng, mở bài thuộc quyền, chơi, gửi tương tác và xin chơi lại |
| Dịch vụ AI | Nhận hợp đồng nội bộ để sinh trò, tạo/viết lại giáo án, soạn phần văn bản nhận xét |
| SMTP, PostgreSQL, MinIO | Gửi email theo cấu hình, lưu dữ liệu quan hệ và học liệu |

Vai trò hiện có là ROLE_ADMIN, ROLE_TEACHER, ROLE_GUARDIAN, ROLE_CHILD. Chưa có vai trò hiệu trưởng riêng. Quyền thực tế còn phụ thuộc permission, quan hệ với trẻ/lớp, trạng thái và xác nhận chia sẻ.

### 2.2. Quy trình nghiệp vụ chính

**Tại lớp.** Admin tạo lớp, phân công giáo viên và xếp trẻ hoặc giáo viên duyệt yêu cầu vào lớp → giáo viên chuẩn bị giáo án và trò → xem lại danh sách nhận/phân bổ → giao FIXED hoặc ADAPTIVE → trẻ chơi → máy chủ chấm và tổng hợp → giáo viên xem bằng chứng, tạo/sửa nháp → phát hành nhận xét → phụ huynh mở thông báo trong web.

**Tại gia đình.** Phụ huynh đăng ký, xác minh và tạo hồ sơ con → cấp mã khi con chưa có lớp → chọn trò LIBRARY hoặc tạo trò FAMILY → trẻ chơi → xem lịch sử và hồ sơ theo quyền. Trò FAMILY chỉ luyện tập, trò LIBRARY hợp lệ tại HOME có thể góp vào hồ sơ.

**Liên kết và chuyển lớp.** Giáo viên tạo lời mời → phụ huynh chọn trẻ thuộc quyền và chấp thuận chia sẻ → giáo viên duyệt → tạo enrollment và consent. Consent-v2 còn hiệu lực được chuyển cùng trẻ khi chuyển lớp nội bộ. Consent phiên bản cũ phải được xác nhận lại trước khi chuyển. Rời lớp qua luồng gia đình kết thúc enrollment và thu hồi chia sẻ.

### 2.3. Kiến trúc hiện hành

| Thành phần | Công nghệ/trách nhiệm |
|---|---|
| apps/web | Next.js App Router, React, TypeScript, Tailwind CSS, giao diện vai trò và renderer/preview trò |
| apps/api | NestJS, Prisma, PostgreSQL, API tiền tố /api/v1, xác thực, nghiệp vụ, điểm và các bộ xử lý nền |
| packages/shared | Zod, hợp đồng dữ liệu, danh mục mẫu và logic trò chơi dùng chung web/API |
| packages/ai-client | Client TypeScript và hợp đồng gọi AI sinh trò |
| services/ai | FastAPI, Pydantic, Google GenAI SDK, các tác vụ AI nội bộ |
| PostgreSQL 16 | Dữ liệu nghiệp vụ, snapshot, log AI, notification outbox |
| MinIO | Kho học liệu, cấp URL đọc theo quyền/ngữ cảnh |
| SMTP | Mã xác minh, khôi phục mật khẩu khi được cấu hình |

API là một ứng dụng NestJS chia module. CRUD chủ yếu theo controller–service–repository; gameplay, evaluation-profile và adaptive tách domain/application/infrastructure/presentation. Các bộ quét hồ sơ và notification outbox chạy trong tiến trình API. Chưa có Redis/BullMQ, worker RAG hoặc pgvector trong cấu hình Docker Compose hiện hành.

## 3. Quy tắc nghiệp vụ

| Mã | Quy tắc |
|---|---|
| BR-01 | Child tách User, dùng childId xuyên suốt. Tối đa một enrollment chưa kết thúc cho mỗi trẻ, giữ lịch sử chuyển lớp |
| BR-02 | Giáo án do giáo viên sở hữu, tạo/nhân bản ở DRAFT. COMPLETE cần đủ mục tiêu, chuẩn bị, đánh giá và ít nhất một khối tiến trình |
| BR-03 | Giáo viên chỉ thao tác lớp được phân công và trẻ hiện thuộc lớp. Ghi nhận xét còn kiểm tra trạng thái trẻ |
| BR-04 | Phụ huynh truy cập qua GuardianChild. Không tự suy quyền từ tên, ngày sinh hoặc mã trẻ gửi từ client |
| BR-05 | Tuổi giao/mở bài tính theo tháng tròn tại ngày opensAt theo lịch Việt Nam, kiểm tra minAge ×12 ≤ tuổi < maxAge ×12 |
| BR-06 | Preview trò cần sẵn sàng trước khi giao diện cho duyệt. Lưu kiểm tra schema, tuổi, học liệu, previewToken và reviewConfirmed |
| BR-07 | Lời gọi AI ghi requestId, attempt, tác vụ, trạng thái, thời lượng và model/token/chi phí/promptVersion khi có dữ liệu. Nhật ký sản phẩm độc lập với nhật ký AI của quá trình làm đồ án |
| BR-08 | Dữ liệu gửi AI chỉ lấy theo quyền và hợp đồng. Luồng giáo án có bộ lọc định danh; không khẳng định lọc tuyệt đối mọi định danh trong văn bản tự do |
| BR-09 | Cần luyện thêm dựa trên kết quả đủ bằng chứng LEVEL_1/2. LEVEL_0 không được đổi thành điểm 0 hoặc kết luận chẩn đoán |
| BR-10 | TeacherAssessment lưu riêng. Sửa, phát hành hoặc xóa nháp không làm đổi điểm trò chơi hay ADAPT-1 |
| BR-11 | Trò FAMILY không tạo CriterionEvaluation và không góp CDP/ADAPT-1. HOME từ trò LIBRARY hợp lệ vẫn có thể góp điểm |
| BR-12 | Trẻ dùng mã riêng, phiên/token riêng. Cấp mã mới thu hồi mã/phiên trước. Admin độc quyền khóa/mở khóa, khóa áp dụng theo childId |
| BR-13 | Máy chủ phát lại sự kiện, kiểm tra thứ tự, đáp án và hoàn thành. eventId trùng cùng nội dung không tính lại, cùng mã nhưng đổi nội dung bị từ chối |
| BR-14 | Mã mời lưu dạng digest, có hạn, số lượt và thu hồi. Mở mã chưa cấp quyền hồ sơ. Mặc định 7 ngày theo schema lời mời |
| BR-15 | Yêu cầu vào lớp ghi phiên bản, phạm vi và thời điểm đồng ý. Duyệt mới kích hoạt enrollment/consent. Consent-v2 còn hiệu lực theo trẻ sang lớp mới; không tự nâng consent cũ |
| BR-16 | Rời lớp kết thúc enrollment và thu hồi consent. Lớp cũ mất quyền trực tiếp. Nhận xét phát hành vẫn giữ, lớp tiếp nhận chỉ đọc nội dung lịch sử được phép |
| BR-17 | Nội dung ActivityVersion đã lưu không sửa tại chỗ. Metadata tuổi/trạng thái có thao tác quản lý theo quyền. Lượt giao và phiên chơi chốt cấu hình liên quan theo code |
| BR-18 | ADAPT-1 dùng phiên hoàn thành cùng tuổi/chỉ số, ở mức mục tiêu, sau lần đổi gần nhất, trong 30 ngày. Xét giảm trước tăng, tối đa một cấp |
| BR-19 | ADAPTIVE chọn Activity, hệ thống phân bổ phiên bản đúng mức/tuổi. Thiếu bản thì báo thiếu, người lớn có thể chọn bản khác cùng Activity trước khi xác nhận |
| BR-20 | Giao bài kiểm tra lại danh sách/tuổi/phân bổ và revision giáo án khi các thông tin đối chiếu được cung cấp. Cùng người tạo/requestKey/nội dung trả bài đã tạo, đổi nội dung với khóa cũ bị từ chối |
| BR-21 | Khóa đăng nhập và DISABLED là hai trạng thái độc lập. Khóa thu hồi phiên, chặn đăng nhập/cấp mã. DISABLED thu hồi phiên, chặn các luồng giao mới và ghi nhận xét được kiểm tra; kích hoạt lại không tự mở khóa |
| BR-22 | Lượt giao TEACHER có thể đặt maxPlays từ 1–100, đếm theo phiên COMPLETED của từng trẻ/bài/phiên bản. Gia hạn thời gian và cấp thêm lượt là hai quyền bổ sung riêng |
| BR-23 | Snapshot nháp nhận xét giữ hai kỳ, tuổi, phạm vi, phiên bản và phiên bằng chứng. Nguồn tạo phân biệt AI, MOCK, TEMPLATE. Không suy mức tổng quan/chuẩn từ một phần chỉ số |
| BR-24 | Giao bài giáo viên, phát hành nhận xét và chuyển lớp ghi sự kiện outbox trong giao dịch tương ứng. Thông báo có khóa chống trùng riêng |

## 4. Yêu cầu chức năng TLCN

Các AC có định danh ghép, ví dụ FR-1.5/AC-01. Toàn bộ mục 4 mô tả hành vi có đường triển khai. Kết quả nghiệm thu và giới hạn kiểm chứng được ghi riêng ở mục 9.

### 4.1. Người dùng, lớp và quyền dữ liệu

#### FR-1.1. Xác thực và phân quyền

- **AC-01.** Người lớn đăng nhập hợp lệ nhận phiên và giao diện theo quyền; token sai loại không dùng thay phiên trẻ.
- **AC-02.** Sai mật khẩu 5 lần trong 15 phút khóa tạm 15 phút theo AuthService.
- **AC-03.** Kiểm tra sid và trạng thái phiên ở tài nguyên bảo vệ. Đăng xuất/thu hồi phiên làm phiên đó mất hiệu lực.
- **AC-04.** Refresh token xử lý qua luồng và cookie HttpOnly riêng. Guard và service từ chối truy cập ngoài quyền.

#### FR-1.2. Quản lý hồ sơ trẻ

- **AC-01.** Hồ sơ có tên, ngày sinh, giới tính và trạng thái hợp lệ; lớp có thể chưa được gán.
- **AC-02.** Phụ huynh tạo/xem/sửa trẻ thuộc quyền. Admin quản lý dữ liệu trường và hỗ trợ gia đình theo phạm vi được cấp.
- **AC-03.** Liên kết/rời/chuyển lớp giữ childId và lịch sử. Không tự hợp nhất theo trùng tên/ngày sinh.
- **AC-04.** Admin thay ACTIVE/DISABLED có lý do, audit và xử lý phiên. Trạng thái này độc lập với khóa đăng nhập.

#### FR-1.3. Quản lý lớp, phân công và nhóm trẻ

- **AC-01.** Admin tạo lớp với năm học, tuổi và ít nhất một giáo viên hợp lệ. Không gỡ giáo viên cuối cùng.
- **AC-02.** Giáo viên chỉ quản lý lớp được phân công. Nhóm gồm trẻ thuộc lớp, thành viên đã chuyển đi không hiển thị như trẻ hiện tại.
- **AC-03.** Xếp/chuyển lớp kiểm tra trạng thái, liên kết hiện hành và điều kiện chia sẻ. Các thao tác cạnh tranh được bảo vệ bằng giao dịch/khóa và ràng buộc dữ liệu.
- **AC-04.** Thao tác hàng loạt báo kết quả từng hồ sơ. Lớp còn trẻ không được chuyển sang lưu trữ trái điều kiện của code.

#### FR-1.4. Tài khoản người lớn

- **AC-01.** Phụ huynh đăng ký với dữ liệu hợp lệ, chờ xác minh email. Mã xác minh hợp lệ, còn hạn và chưa vượt số lần thử mới kích hoạt tài khoản.
- **AC-02.** Phản hồi đăng ký không tiết lộ tài khoản đã tồn tại. Gửi lại mã có kiểm soát tần suất.
- **AC-03.** Admin quản lý giáo viên/phụ huynh theo permission, có luồng đặt lại mật khẩu và trạng thái tài khoản.
- **AC-04.** Có đổi mật khẩu bản thân và khôi phục mật khẩu phụ huynh qua email, kiểm tra mã và thu hồi phiên theo luồng tương ứng.

#### FR-1.5. Mã đăng nhập và khóa trẻ

- **AC-01.** Admin cấp/cấp lại mã; giáo viên cấp cho trẻ thuộc lớp hiện tại đang hoạt động; phụ huynh cấp cho trẻ thuộc quyền khi trẻ chưa có lớp. Chỉ lưu digest, mã nguyên văn trả lúc cấp.
- **AC-02.** Cấp lại thu hồi mã và phiên cũ. Trẻ DISABLED hoặc đang khóa không được cấp mã/đăng nhập. Đăng nhập còn cần lớp hoạt động hoặc người chăm sóc hoạt động theo kiểm tra repository.
- **AC-03.** Chỉ Admin khóa/mở khóa qua API quản trị, có lý do và audit. Khi khóa có thể chọn hủy mã, đồng thời thu hồi các phiên trẻ.
- **AC-04.** Khóa giữ theo childId qua chuyển/rời lớp và thay trạng thái. Mở khóa không khôi phục phiên cũ; mã đã hủy cần cấp lại.
- **AC-05.** Admin xem lý do và lịch sử. Giáo viên/phụ huynh chỉ xem trạng thái khóa qua luồng công khai theo quyền, không nhận lý do quản trị.
- **AC-06.** Có cấp mã lần đầu hàng loạt cho giáo viên, kiểm tra điều kiện từng trẻ. Phiên trẻ chỉ có quyền của trẻ đó, không vào chức năng quản lý.

#### FR-1.6. Danh mục, học liệu và cấu hình

- **AC-01.** Admin quản lý năm học, nhóm tuổi, chuẩn, chỉ số, chủ đề và cấu hình theo schema; trùng mã hoặc dữ liệu sai bị từ chối.
- **AC-02.** Chỉ kích hoạt danh mục lĩnh vực Nhận thức; ngừng dùng/xóa phải tuân kiểm tra tham chiếu và giữ lịch sử.
- **AC-03.** Upload học liệu ảnh PNG/JPEG/WebP hợp lệ vào MinIO, lưu metadata và trạng thái. Truy cập ảnh kiểm tra theo quyền kho/preview/lượt chơi.
- **AC-04.** SiteSetting phục vụ tên, logo, khẩu hiệu và cảnh giao diện. Thay danh mục không tự tạo renderer hay công thức mới.

#### FR-1.7. Dashboard, thống kê AI và hỗ trợ

- **AC-01.** Dashboard Admin lấy dữ liệu thực từ database, có trạng thái rỗng, không đưa gia đình độc lập vào số liệu trường trái phạm vi.
- **AC-02.** Admin xem lịch sử AI với bộ lọc/phân trang theo quyền; người dùng xem thống kê bản thân. Số token, giá và tỉ giá thiếu phải giữ trạng thái chưa xác định phù hợp.
- **AC-03.** Phụ huynh cấp SupportGrant 1–72 giờ và thu hồi. Kiểm tra hạn/quyền ở mỗi lần xem hỗ trợ, audit thao tác tương ứng.
- **AC-04.** Dev mode có ngoại lệ hỗ trợ local theo cấu hình và audit. Không xem ngoại lệ đó là quyền mặc định khi vận hành.

#### FR-1.8. Xin vào lớp và xác nhận chia sẻ

- **AC-01.** Giáo viên tạo/thu hồi mã mời có hạn và giới hạn lượt. Mã không hợp lệ, hết hạn, hết lượt hoặc thu hồi bị từ chối.
- **AC-02.** Phụ huynh chọn trẻ thuộc quyền, xác nhận consent-v2 và phạm vi PROFILE/PLAY_RESULTS/ASSESSMENT. Mở lời mời chưa cấp quyền dữ liệu.
- **AC-03.** Giáo viên duyệt/từ chối đơn lẻ hoặc hàng loạt của lớp mình. Duyệt hợp lệ tạo enrollment và consent trong giao dịch, gửi/duyệt lại không tạo liên kết trùng.
- **AC-04.** Danh sách duyệt chỉ cung cấp dữ liệu theo hợp đồng của trạng thái, không đưa email phụ huynh vào dữ liệu nhận diện cần thiết. Yêu cầu đã xử lý có thông tin lịch sử rút gọn.
- **AC-05.** Phụ huynh có luồng xác nhận lại consent-v1 thành phiên bản hiện tại. Yêu cầu tham gia ban đầu giữ nguyên dấu vết, không bị viết lại như một lần tham gia mới.

#### FR-1.9. Rời/chuyển lớp và bảo toàn dữ liệu

- **AC-01.** Chuyển lớp đóng enrollment cũ, mở enrollment mới, giữ childId và lịch sử. Consent còn hiệu lực phiên bản hiện tại được chuyển theo liên kết mới.
- **AC-02.** Chuyển khi còn consent cũ chưa xác nhận lại bị từ chối với điều kiện yêu cầu đồng ý lại. Không tự nâng consent trong thao tác chuyển.
- **AC-03.** Phụ huynh rời lớp qua luồng gia đình kết thúc enrollment và thu hồi consent. Hồ sơ do trường xếp trực tiếp được xử lý theo luồng quản trị.
- **AC-04.** Giáo viên lớp cũ mất quyền trực tiếp. Lớp tiếp nhận được đọc nhận xét lịch sử đã phát hành nhưng không được xem nháp, lịch sử sửa hoặc bằng chứng riêng của lớp cũ.

### 4.2. Soạn và quản lý giáo án

#### UC-AI-01. Tạo nháp giáo án bằng AI

**Tác nhân** là giáo viên. **Đầu vào** gồm chủ đề, nhóm tuổi, chuẩn 15/16/17, thời lượng 10–120 phút và ghi chú tùy chọn.

**Luồng chính** là nhập yêu cầu → API kiểm tra và lọc văn bản → gửi chủ đề/tuổi/chuẩn/thời lượng/các loại trò phù hợp tới AI → hậu kiểm nháp → giáo viên xem, chỉnh và chọn lưu.

- **AC-01.** Nháp có tiêu đề, mục tiêu, chuẩn bị, đánh giá và 1–8 khối. Thiếu dữ liệu/tuổi/chuẩn không hợp lệ bị từ chối.
- **AC-02.** GameType gợi ý thuộc danh sách của chuẩn được chọn. Gợi ý loại trò chưa phải trò đã lưu hoặc lượt giao.
- **AC-03.** Lời gọi tạo nháp không tự ghi LessonPlan. Khi giáo viên nhận và lưu, tạo DRAFT để tiếp tục biên tập.
- **AC-04.** Có nhãn AI cần xem xét, tối đa 2 lần gọi trong hạn yêu cầu 30 giây của API. Lỗi không tạo giáo án hoàn chỉnh giả, giáo viên có thể tiếp tục soạn thủ công.

#### UC-AI-02. Biên tập và viết lại một phần

- **AC-01.** Chủ sở hữu lưu mục tiêu, chuẩn bị, đánh giá và tiến trình tối đa 30 khối có thứ tự, thời lượng, trò liên kết.
- **AC-02.** Chuyển COMPLETE kiểm tra đủ nội dung theo BR-02. Trò mới gắn phải ACTIVE trong kho LIBRARY.
- **AC-03.** AI viết lại phần được chọn từ nội dung đang soạn; trả văn bản để người dùng nhận, không tự lưu hay sửa các phần khác.
- **AC-04.** Lưu kiểm tra revision; phiên bản sửa cũ bị báo xung đột. Ngoài quyền bị từ chối, lỗi AI không thay nội dung đã lưu.
- **AC-05.** Bản chụp giáo án đã gắn vào lượt giao được giữ. Sửa giáo án nguồn không sửa bản chụp lượt giao đó.

#### UC-AI-04. Thư viện, trình chiếu và nhân bản giáo án

- **AC-01.** Danh sách thuộc giáo viên tạo, có tìm tiêu đề/chủ đề, lọc trạng thái, tuổi, chuẩn và trạng thái rỗng.
- **AC-02.** Chi tiết/trình bày tiến trình giữ thứ tự khối và liên kết đúng phiên bản trò. Trò đã lưu trữ được hiển thị không khả dụng.
- **AC-03.** Nhân bản tạo DRAFT độc lập, có sourceLessonPlanId, sửa bản sao không thay bản gốc.
- **AC-04.** Có xóa giáo án theo quyền. Việc chọn giáo án cho lượt giao kiểm tra revision và nội dung theo FR-5.3. Chưa có chức năng lịch dạy riêng gắn giáo án vào ngày học.

#### UC-AI-07. Nhập giáo án từ tệp hoặc văn bản

- **AC-01.** Nhận PDF/DOCX/MD/TXT tối đa 10 MB, kiểm tra loại và nội dung theo luồng. Văn bản UTF-8, không rỗng, không vượt 50.000 ký tự.
- **AC-02.** PDF/DOCX kiểm tra chữ ký và đuôi tương ứng; tệp hỏng/không đọc được chữ bị báo lỗi. Chưa có OCR cho PDF scan.
- **AC-03.** Bộ tách xác định bốn phần và các bước, trả danh sách phần thiếu để giáo viên đối chiếu. Không tự khẳng định phần thiếu có trong tài liệu nguồn.
- **AC-04.** Luồng nhập/tách không gọi LLM. Phần văn bản tối đa 4.000 ký tự, tối đa 30 khối theo bộ tách; giáo viên rà lại nguồn trước khi lưu.

Các mã UC-AI-03 (gợi ý học liệu riêng), UC-AI-05 (chấm sao phản hồi AI), UC-AI-06 (chatbot) không nằm trong use case TLCN được xác nhận có triển khai của bản này.
### 4.3. Chơi, ghi log và nhận xét

#### FR-3.1. Nhận xét chuyên môn

- **AC-01.** Giáo viên lớp hiện tại tạo nhận xét DRAFT với kỳ, nội dung và đích OVERALL/SKILL/CRITERION hợp lệ. Trẻ DISABLED bị chặn luồng ghi.
- **AC-02.** Sửa/phát hành kiểm tra expectedUpdatedAt để phát hiện bản đã thay đổi. Phát hành ghi người duyệt và thời điểm, phụ huynh chỉ xem PUBLISHED.
- **AC-03.** Sửa giữ TeacherAssessmentRevision. Sửa bản đã phát hành cần lý do và lưu người sửa gần nhất/thời điểm.
- **AC-04.** Nháp tự động đã gắn bằng chứng không cho đổi kỳ hoặc đích sang phạm vi khác. Phải tạo nháp mới nếu thay các thông tin đó.
- **AC-05.** Chỉ xóa DRAFT. Nhận xét lớp trước chỉ đọc nội dung đã phát hành theo quyền, không nhận lịch sử sửa/bằng chứng riêng. Mọi thao tác nhận xét không ghi đè điểm trò chơi.

#### FR-3.2. Nháp nhận xét có AI hỗ trợ

- **AC-01.** Giáo viên chọn CRITERIA hoặc SUMMARY. Mặc định nhóm tuổi theo ngày Việt Nam của trẻ; có thể chỉ định nhóm khác được hệ thống hỗ trợ.
- **AC-02.** Dùng hai kỳ liên tiếp cùng nhóm tuổi/phạm vi để đối chiếu. Chỉ so mức/điểm khi bằng chứng và ruleVersion phù hợp; thiếu kỳ trước ghi chưa đủ dữ liệu.
- **AC-03.** CRITERIA bỏ qua chỉ số chưa đủ bằng chứng. SUMMARY tạo theo các chuẩn 15–17 và tổng quan, thể hiện nội dung thiếu. Không suy mức chuẩn/tổng quan từ một phần chỉ số khi tầng đó LEVEL_0.
- **AC-04.** Model chỉ viết opener/hint, API ghép kỳ, số liệu và kết quả. Chặn trường rỗng, quá dài, chứa chữ số hoặc khen mạnh không phù hợp theo bộ kiểm tra.
- **AC-05.** Mỗi phần có tối đa 2 lần gọi writer trong ngân sách hủy chung 8.500 ms, xử lý tối đa 3 phần đồng thời. Có nhánh mẫu xác định khi hết hạn/đầu ra không dùng được. Đây là cơ chế hạn lời gọi, không phải minh chứng tổng request luôn ≤10 giây.
- **AC-06.** Lưu snapshot bằng chứng hai kỳ, tuổi, contexts, scope/ruleVersion, LEVEL/điểm và phiên nguồn. Ghi source AI/MOCK/TEMPLATE khi tạo nháp.
- **AC-07.** Kiểm tra nháp gần trùng trong kỳ và draftKey khi lưu, trả rõ phần tạo được/bỏ qua. Không ghi nháp thành công giả nếu thao tác lưu lỗi.
- **AC-08.** Chỉ giáo viên lớp tạo nhận xét và còn quyền với nguồn mới xem bằng chứng chi tiết. Nháp không tự gửi như nhận xét chính thức.

#### FR-3.3. Nội dung cần luyện thêm

- **AC-01.** Chỉ số đủ cửa sổ bằng chứng và ở LEVEL_1/2 được dùng làm căn cứ cần luyện thêm.
- **AC-02.** LEVEL_0 ghi lý do thiếu bằng chứng; null không đổi thành điểm 0.
- **AC-03.** Kết quả có mã chỉ số và thông tin phiên/quy tắc để đối chiếu. Không suy chẩn đoán, cảm xúc hoặc tương tác xã hội từ điểm trò chơi.

#### FR-3.4. Lịch sử và bằng chứng

- **AC-01.** Phụ huynh xem trẻ thuộc quyền, giáo viên/Admin xem theo phạm vi lớp/chia sẻ/hỗ trợ. Lọc/phân trang theo hợp đồng lịch sử tương ứng.
- **AC-02.** Lượt chơi giữ phiên bản trò, bối cảnh, tuổi, mức khó, sự kiện và performance. Dữ liệu rỗng hoặc dữ liệu cũ thiếu cấu hình được thể hiện theo khả năng truy vết.
- **AC-03.** Snapshot nháp được đọc từ bằng chứng lúc tạo, không thay bằng kết quả tính ở thời điểm mở xem.
- **AC-04.** Quyền với bằng chứng và lịch sử sửa được kiểm tra riêng với quyền xem nội dung nhận xét PUBLISHED.

#### FR-3.5. Trẻ chơi bài thuộc quyền

- **AC-01.** Đăng nhập bằng mã riêng, trẻ chỉ mở bài của mình, không có giao diện/quyền quản trị hoặc soạn nội dung.
- **AC-02.** Bắt đầu kiểm tra người nhận, phân bổ, phiên bản, tuổi theo metadata đang được luồng đọc sử dụng, thời gian mở/hạn/gia hạn, số lượt còn lại và trạng thái trẻ.
- **AC-03.** Lượt mới tạo PlaySession với assignmentId/versionId; cùng startRequestId và cùng đầu vào trả lượt đã tạo. Phiên cũ đang dang dở được xử lý khi mở lượt mới.
- **AC-04.** Khóa theo trẻ khi tạo phiên và kiểm tra số lượt trong giao dịch để bảo vệ trường hợp nhiều tab. Chỉ phiên COMPLETED tiêu hao số lượt theo cơ chế maxPlays hiện tại.
- **AC-05.** TEACHER gán context SCHOOL, GUARDIAN gán HOME. Phiên đã mở trong hạn được xử lý hoàn tất theo cơ chế phiên, không suy rằng ở nhà vật lý thì luôn là HOME. Preview không ghi phiên/điểm nghiệp vụ.

#### FR-3.6. Thu thập và xác minh tương tác

- **AC-01.** Theo hợp đồng, lô gửi tối đa 50 sự kiện, phiên tối đa 500. Kiểm tra schema, thứ tự và quyền sở hữu.
- **AC-02.** Máy chủ phát lại bằng shared runtime theo nội dung lưu, từ chối kết quả không khớp. eventId lặp cùng payload không tính lại; đổi payload với mã cũ là xung đột.
- **AC-03.** sequenceNo được ghi theo attemptIndex đã chấp nhận. durationMs tính từ timestamp sự kiện trước, sự kiện đầu so với thời điểm bắt đầu; giá trị âm hoặc ngoài miền lưu được ghi null.
- **AC-04.** Web gửi ACTIVE mỗi 10 giây khi hoạt động, PAUSED khi ẩn/tạm dừng. Máy chủ tính activeMs, im lặng ACTIVE trên 30 giây ghi đứt nhịp.
- **AC-05.** Lưu trạng thái IN_PROGRESS/COMPLETED/ABANDONED, dataCompleteness và performance. Khoảng giữa sự kiện không thay thời gian hoạt động; không tự coi phiên bỏ dở là hoàn thành.

### 4.4. Tổng hợp, thích ứng và chia sẻ

#### FR-4.1. Hồ sơ Nhận thức

- **AC-01.** Phiên hoàn thành hợp lệ được chấm và kích hoạt cập nhật snapshot. Lỗi tổng hợp giữ dấu chờ để bộ quét thử lại.
- **AC-02.** ScoreCS/ScoreSS/ScoreCDP và LEVEL khớp công thức/phạm vi mục 5; giữ ruleVersion/scopeVersion và bằng chứng.
- **AC-03.** Thiếu dữ liệu trả LEVEL_0/null và lý do. Có trạng thái hết cửa sổ, không hiển thị kết quả cũ đủ bằng chứng như kết quả hiện tại.
- **AC-04.** Hồ sơ gộp SCHOOL/HOME và mức khó trong cùng tuổi, nhưng bộ đọc chỉ sử dụng contexts người xem được phép thấy.
- **AC-05.** Xu hướng tính theo ngày trong luồng 90 ngày hiện có, giữ phạm vi truy cập. Kết quả tự động không chờ giáo viên phát hành nhận xét.

#### FR-4.2. Thích ứng và gợi ý

- **AC-01.** Mức đích tuân ADAPT-1, tách theo trẻ, nhóm tuổi và chỉ số; không dùng nhận xét giáo viên làm đầu vào.
- **AC-02.** Trả tối đa 3 Activity có bản hợp tuổi/đúng mức đích, kèm reason, evidenceSessionIds và versionCount. Phiên bản được chọn khi phân bổ giao bài.
- **AC-03.** Ưu tiên LEVEL_1, LEVEL_2 rồi điểm các mức khác; LEVEL_0 xếp sau. Đồng hạng xét lần luyện xa nhất rồi mã chỉ số, các lựa chọn trò có quy tắc ưu tiên ổn định.
- **AC-04.** Người lớn xem và xác nhận giao; cập nhật hồ sơ hoặc mức đích không tự sửa lượt chơi/lượt giao đã có.

#### FR-4.3. Báo cáo và thông báo phụ huynh

- **AC-01.** Phụ huynh xem kết quả tự động và nội dung nhận xét PUBLISHED của trẻ thuộc quyền; không xem nháp/lịch sử sửa/bằng chứng riêng dành cho giáo viên.
- **AC-02.** Giao bài giáo viên, phát hành nhận xét và chuyển lớp tạo outbox trong các giao dịch tương ứng.
- **AC-03.** Bộ xử lý outbox chạy mỗi 3 giây, lấy tối đa 50 sự kiện đến hạn, nhận quyền xử lý bằng cập nhật có điều kiện, dùng thời gian giữ 60 giây.
- **AC-04.** Lỗi giao có thử lại và lưu attempts/lastError; đủ 10 lần thì chờ xem xét thủ công. Thành công xóa outbox và ghi NotificationDelivery để thống kê độ trễ.
- **AC-05.** Notification có dedupeKey, danh sách/đánh dấu đã đọc chỉ thuộc người nhận. Thông báo là trong web, chưa có push/email báo cáo và chưa có tự tạo nhận xét định kỳ.

#### FR-4.4. Gia đình độc lập

- **AC-01.** Phụ huynh đăng ký và tạo hồ sơ không bắt buộc lớp, tự cấp mã khi con chưa có lớp.
- **AC-02.** Chọn bài cố định hoặc thích ứng tạo ActivityAssignment source GUARDIAN, classId null, có requestKey chống gửi lặp.
- **AC-03.** Trẻ đã có lớp vẫn được phụ huynh chọn hoạt động tại nhà. Quyền giáo viên đối với HOME phụ thuộc consent.
- **AC-04.** Tham gia/rời lớp giữ childId và lịch sử. Trẻ không lớp vẫn đăng nhập được nếu có người chăm sóc hoạt động và đủ điều kiện tài khoản/mã.

### 4.5. Kho trò chơi và giao bài

#### FR-5.1. Kho và phiên bản trò

- **AC-01.** Activity cố định ánh xạ 11 GameType với chỉ số tại mục 5. Khi lưu không nhận tên Activity/chỉ số tùy ý từ client.
- **AC-02.** Lưu kiểm tra GameContent, tuổi tồn tại, độ khó, previewToken gắn nội dung và reviewConfirmed=true. Web chỉ mở duyệt khi preview đã sẵn sàng.
- **AC-03.** Kiểm tra lại học liệu khi lưu. Cùng saveRequestId và fingerprint trả trò đã lưu; cùng mã nhưng nội dung khác bị xung đột.
- **AC-04.** Kho có tìm/lọc/phân trang. Người tạo quản lý tuổi/trạng thái bản của mình, Admin quản lý kho chung; quyền FAMILY vẫn riêng theo người tạo.
- **AC-05.** Không sửa nội dung phiên bản tại chỗ. Mẫu dựng theo độ khó/tuổi có kiểm tra khớp cấu hình khi lưu.

#### FR-5.2. Tạo nội dung trò chơi

- **AC-01.** Admin/giáo viên tạo theo mẫu có schema/renderer. COUNTING hiện đi qua LLM, các nhánh còn lại dựng từ cấu hình và quy tắc.
- **AC-02.** Nội dung do LLM sinh chỉ được chấp nhận khi học liệu thuộc danh sách ứng viên. API kiểm tra schema, metadata/đáp án theo quy tắc mẫu, rồi đọc lại học liệu để phát hiện thay đổi/ngừng sử dụng sau lời gọi.
- **AC-03.** Tối đa 2 lần gọi model trong hạn yêu cầu sinh trò 30 giây. Chỉ thử lại lỗi được cho phép; sai cấu hình/quyền/hạn mức không được tự gọi lặp vô hạn.
- **AC-04.** Sinh xong chưa tự lưu hoặc giao trẻ. Người lớn xem trước, duyệt và lưu bằng luồng kho.
- **AC-05.** Phụ huynh chỉ dùng nhánh không gọi LLM để tạo FAMILY, nhánh COUNTING bị chặn trong luồng đó.

#### FR-5.3. Giao bài, đối chiếu và chơi lại

- **AC-01.** Giáo viên giao cả lớp, nhóm hoặc danh sách trẻ ACTIVE trong lớp mình. FIXED chọn versionId, ADAPTIVE chọn Activity và bảng phân bổ.
- **AC-02.** Kiểm tra lại tuổi và ACTIVE của bản trò, membership người nhận, bảng phân bổ đã preview khi được gửi, trước khi áp overrides của người lớn. Thay đổi làm bản xem trước không còn khớp được báo để xem lại.
- **AC-03.** Giao có thể gắn giáo án COMPLETE của người tạo cùng revision. Giao dịch kiểm tra tập trò/Activity khớp khối giáo án và lưu lessonSnapshot gồm các trường được chọn trong repository.
- **AC-04.** requestKey/requestHash bảo vệ yêu cầu gửi lặp. Hợp đồng giáo viên hiện để một số trường đối chiếu là tùy chọn; luồng web chuẩn gửi các trường này. Không khẳng định API bắt buộc mọi client đều cung cấp chúng.
- **AC-05.** ADAPTIVE thiếu bản đúng mức không tự chọn khó hơn/dễ hơn; người lớn có thể thay bản cùng Activity. Trẻ không nhận được bản nào được ghi bỏ qua, không tạo recipient rỗng; không ai nhận được thì từ chối cả lượt.
- **AC-06.** Lượt giao lưu người nhận, phiên bản và tuổi khi giao. maxPlays tùy chọn 1–100; completion lấy từ phiên COMPLETED đúng lượt giao, dữ liệu cũ theo cơ chế tương thích của code.
- **AC-07.** Có cập nhật/hủy bài, gia hạn, xin chơi lại theo trò và duyệt/từ chối. Duyệt có thể thêm hạn hoặc thêm lượt. Có luồng gia hạn thủ công, nguồn quyết định được lưu.
- **AC-08.** Danh sách bài có phân trang theo hợp đồng. Trẻ không mở được bài ngoài quyền, chưa mở, hủy, quá hạn chưa gia hạn hoặc hết lượt chưa được cấp thêm.

#### FR-5.4. Theo dõi hoạt động

- **AC-01.** Giáo viên/phụ huynh xem bài, số lượt và tiến độ từ dữ liệu máy chủ của trẻ thuộc quyền.
- **AC-02.** Danh sách/chi tiết giữ sự phân biệt trạng thái bài, trạng thái phiên và trạng thái hoàn thành; lượt chưa ghi hoàn thành không tính là COMPLETED.
- **AC-03.** Các bộ lọc lịch sử và dữ liệu rỗng tuân hợp đồng hiện có, cùng giới hạn chia sẻ với trường/nhà.

#### FR-5.5. Kho trò gia đình

- **AC-01.** Tài khoản chỉ có vai trò phụ huynh lưu trò scope FAMILY với createdBy. Trò không vào kho chung/lớp/gợi ý thích ứng.
- **AC-02.** Chỉ dùng mẫu không gọi LLM, kiểm tra học liệu/schema và duyệt trước khi lưu.
- **AC-03.** Phụ huynh tạo trò mới được truy cập/giao cho trẻ thuộc quyền. Tài khoản khác, kể cả Admin qua luồng kho, không xem/giao trò FAMILY đó.
- **AC-04.** Lượt chơi lưu lịch sử và kết quả luyện tập nhưng không tạo CriterionEvaluation, không cập nhật điểm hồ sơ hoặc ADAPT-1.
## 5. Trò chơi, đánh giá và cá nhân hóa

### 5.1. Danh mục mẫu đã có

| GameType | Hoạt động | Chỉ số | Cách tạo trong API hiện tại |
|---|---|---|---|
| COUNTING | Đếm số lượng | 42 | LLM và hậu kiểm |
| QUANTITY | Tách, gộp số lượng | 42 | Cấu hình và quy tắc |
| QUANTITY_COMPARISON_CHANGE | So sánh, thêm, bớt | 43 | Cấu hình các màn |
| NON_STANDARD_MEASUREMENT | Đo lường | 44 | Cấu hình và metadata học liệu |
| SHAPE_RECOGNITION | Nhận biết hình | 45 | Chế độ/hình và metadata |
| PATTERN | Sắp xếp theo quy tắc | 46 | Quy tắc dựng mẫu |
| SPATIAL_POSITION | Vị trí trong không gian | 47 | Cấu hình vị trí |
| TIME_SEQUENCE | Thứ tự thời gian | 48 | Cấu hình màn/thẻ |
| CLOCK_TIME | Xem giờ | 49 | Người lớn nhập giờ, API dựng nội dung |
| MATCHING | Ghép đôi | 51 | Cấu hình ghép, có biến thể ghép màu |
| CLASSIFICATION | Phân loại | 51 | Chọn đối tượng, nhóm và metadata |

Có 11 GameType trong ACTIVITY_CATALOG. Các mode trong mẫu không phải GameType mới. Schema nội dung ở packages/shared/src/game-content, bộ xử lý dùng chung ở game-runtime, renderer ở apps/web.

Một phiên bản mới hiện đánh giá đúng chỉ số của Activity. Mã học liệu khác mã item/group/choice cục bộ; một học liệu có thể xuất hiện nhiều instance. Nội dung phải có đáp án và quy tắc hoàn thành để máy chủ phát lại. Thêm một cơ chế chơi mới cần triển khai schema, sự kiện, renderer và quy tắc chấm tương ứng.

EASY/MEDIUM/HARD phục vụ lưu/giao thích ứng. Một số mẫu có nội dung gắn với độ khó hoặc tuổi và được kiểm tra khớp khi lưu. Không khẳng định đổi nhãn độ khó sẽ tự biến đổi mọi nội dung hoặc chứng minh mức khó sư phạm tương đương giữa các mẫu.

### 5.2. Phạm vi chỉ số theo tuổi

| Chuẩn | 3–4 tuổi | 4–5 tuổi | 5–6 tuổi |
|---|---|---|---|
| 15 | 42, 43, 44 | 42, 43, 44 | 42, 43, 44 |
| 16 | 45, 46, 47, 48 | 45, 46, 47, 48, 49 | 45, 46, 47, 48, 49 |
| 17 | 51 | 51 | 51 |
| Số chỉ số tổng hợp | 8 | 9 | 9 |

CS 51 nhận điểm từ ghép đôi và phân loại, chưa chấm việc trẻ tự gọi tên nhóm bằng lời. CS 50, CS 52 và CS 49 của nhóm 3–4 không tham gia mẫu số tương ứng. Chuẩn 18 không có trong danh sách tổng hợp điểm; API nhận xét thủ công vẫn cho mã 18, xem giới hạn ở mục 9.

Khoảng tuổi mục tiêu là 36 đến dưới 48, 48 đến dưới 60, 60 đến dưới 72 tháng. Kiểm tra tuổi giao dùng metadata AgeGroup; phạm vi tổng hợp dùng các nhóm tuổi trên. Gán nhóm tuổi cho một trò không tự chứng minh nội dung đã được kiểm định sư phạm theo nhóm đó.

Các mã và nhãn giáo dục được dự án quy chiếu theo tài liệu nhóm sử dụng gồm Chương trình GDMN (01/VBHN-BGDĐT ngày 13/04/2021) và Bộ chuẩn trẻ em 5 tuổi (4222/QĐ-BGDĐT ngày 27/12/2024). Bản SRS này xác nhận phạm vi cài đặt, không khẳng định mỗi trò đo đầy đủ một chỉ số hoặc kết quả là thang chẩn đoán.

### 5.3. Điểm của một phiên

Khi phiên COMPLETED thuộc LIBRARY có chỉ số, máy chủ tạo SessionPerformance và ghi một CriterionEvaluation duy nhất theo sessionId. ABANDONED không được tính là hoàn thành. FAMILY chỉ lưu luyện tập.

Công thức phiên mới là ce-score-v3.

```text
ScoreCE = (F + 0,5 × R₂ + 0,25 × R₃ + 0 × R₄₊ + 0,25 × H) / N × 100
```

| Biến | Ý nghĩa |
|---|---|
| N | Tổng nhiệm vụ chấm của chỉ số |
| F | Đúng lần đầu, chưa xin gợi ý |
| R₂ / R₃ / R₄₊ | Tự sửa đúng lần thứ hai / thứ ba / từ thứ tư, chưa xin gợi ý |
| H | Đúng sau khi xin gợi ý, không phụ thuộc số lần trả lời |

Các nhóm đóng góp loại trừ nhau. Xin gợi ý không phải trả lời. Nhiệm vụ chưa góp vào tử số vẫn ở N nếu thuộc tập nhiệm vụ chấm.

MIN_SCORED_ITEMS hiện là 1. N=0 trả null/LEVEL_0. Một số chú thích cũ còn nói 5 nhiệm vụ, nhưng không thay giá trị thực thi. Điểm cũ ce-score-v2 giữ nguyên, bộ tổng hợp nhận cả v2/v3; không tự chấm lại lịch sử bằng v3.

| LEVEL | Điều kiện |
|---|---|
| LEVEL_0 | Chưa có đủ bằng chứng hợp lệ, điểm tầng tổng hợp là null |
| LEVEL_1 | 0 ≤ Score <40 |
| LEVEL_2 | 40 ≤ Score <60 |
| LEVEL_3 | 60 ≤ Score <85 |
| LEVEL_4 | 85 ≤ Score ≤100 |

Ví dụ kỳ vọng để kiểm thử, không phải số liệu người dùng thực tế:

```text
N=6, F=4, R₂=1, H=1
ScoreCE=(4+0,5+0,25)/6×100≈79,17 → LEVEL_3
```

### 5.4. Cửa sổ bằng chứng và các tầng tổng hợp

Với ngày Việt Nam D, kỳ hiện tại bắt đầu 00:00 ngày D−29 và kết thúc thời điểm đánh giá ngày D. Khi tạo nháp so sánh, kỳ trước bắt đầu 00:00 ngày D−59 và kết thúc ngay trước 00:00 ngày D−29. Hai kỳ không chồng phiên, cùng tuổi và phạm vi được phép.

CriterionState cần đồng thời:

- Ít nhất 3 phiên hoàn thành hợp lệ.
- Ít nhất 2 ngày theo Asia/Ho_Chi_Minh.
- Ít nhất 2 versionId khác nhau.
- Tổng ít nhất 15 nhiệm vụ chấm.
- Đúng trẻ, chỉ số, nhóm tuổi, phiên bản điểm được nhận và cấu hình có thể truy vết.
- Context nằm trong nguồn được phép sử dụng.

```text
ScoreCS  = Tổng điểm phiên hợp lệ / số phiên hợp lệ
ScoreSS  = Tổng ScoreCS của chỉ số bắt buộc / k theo tuổi
ScoreCDP = (ScoreSS15 + ScoreSS16 + ScoreSS17) / 3
```

Mỗi phiên có trọng số bằng nhau, sessionId trùng chỉ tính một lần. Hồ sơ gộp SCHOOL/HOME và mọi độ khó trong cùng tuổi. Không trộn tuổi khác nhau vào một điểm.

k của chuẩn 15 là 3, chuẩn 16 là 4 ở nhóm 3–4 và 5 ở hai nhóm lớn hơn, chuẩn 17 là 1. Thiếu một chỉ số bắt buộc làm chuẩn LEVEL_0; thiếu một chuẩn bắt buộc làm CDP LEVEL_0. Các chỉ số ngoài phạm vi không góp mẫu số và không tạo nghĩa vụ bằng chứng cho phạm vi đó.

Tính trên số chưa làm tròn. Quy tắc tầng hiện hành là cs-score-v2, ss-score-v2, cdp-score-v2; phạm vi cognitive-games-v3. Snapshot giữ thời điểm, phiên bản và bằng chứng. Cửa sổ hết hạn không được trình bày như kết quả hiện tại đủ dữ liệu.

dataCompleteness/INTERRUPTED mô tả nhịp đồng bộ. Bộ chọn bằng chứng hiện không có điều kiện riêng loại mọi phiên INTERRUPTED; không thêm điều kiện đó vào đặc tả hành vi đã cài.

### 5.5. Thích ứng và gợi ý

ADAPT-1 (adapt-v1) dùng thang EASY → MEDIUM → HARD, khởi tạo EASY.

1. Xét phiên hoàn thành đã chấm cùng trẻ/tuổi/chỉ số, ở mức đích, sau lần đổi mức gần nhất và trong 30 ngày theo bộ quy tắc thích ứng.
2. Xét giảm trước nếu 2 phiên gần nhất có trung bình <40 và còn mức thấp hơn.
3. Nếu chưa giảm, tăng khi 3 phiên gần nhất trung bình ≥85 và còn mức cao hơn.
4. Còn lại giữ nguyên. Một lần tối đa một cấp; lưu lý do và sessionIds.

ADAPT-1 không yêu cầu đủ cửa sổ 3 phiên/2 ngày/2 nội dung/15 nhiệm vụ của CriterionState. Không dùng nhận xét giáo viên. Nếu người xem không có quyền HOME thì các đề xuất/phân bổ phải được tính từ phạm vi người đó được thấy.

Bộ gợi ý trả tối đa 3 Activity, không chốt activityVersionId. Mỗi Activity cần có bản hợp lệ đúng tuổi/mức đích. Khi giao, ưu tiên phiên bản chưa chơi trong 30 ngày, sau đó số phiên bản mới hơn và mã ổn định. Người lớn được thay bản cùng Activity trước khi xác nhận, việc thay không làm đổi mức đích ADAPT-1.

### 5.6. Cập nhật và thử lại đánh giá

Sau ghi kết thúc phiên, API gọi tổng hợp. Nếu lỗi, giữ assessmentProfilePending. PendingAssessmentSweeper mặc định chạy mỗi 60 giây, có cấu hình thay đổi/tắt; xử lý phiên còn chờ và snapshot hết cửa sổ.

Phiên có assessmentAttempts/assessmentRetryAt/assessmentError; snapshot chỉ số có expiryAttempts/expiryRetryAt/expiryError. Luồng thử lại có giới hạn 6 lần và thời gian lùi tăng dần, có trạng thái cần xem xét thủ công. Không khẳng định cứ có timer thì mọi lỗi sẽ tự phục hồi hoặc luôn cập nhật trong một hạn cố định.

## 6. AI hiện hành

### 6.1. Các tác vụ

| Tác vụ | Endpoint FastAPI nội bộ | Phạm vi |
|---|---|---|
| Sinh trò | POST /v1/game-generation | Nhánh COUNTING hiện đi qua LLM |
| Tạo nháp giáo án | POST /v1/lesson-plan-drafts | Nội dung có cấu trúc và loại trò được gợi ý |
| Viết lại phần giáo án | POST /v1/lesson-section-rewrites | Một phần văn bản, không tự lưu |
| Nhận xét | POST /v1/assessment-drafts | opener/hint, các số liệu do API ghép |

Web gọi NestJS. NestJS kiểm tra quyền và chuẩn bị payload, gọi FastAPI bằng token dịch vụ. FastAPI dùng Google GenAI SDK, không tự truy cập database nghiệp vụ hoặc tự quyết định quyền hồ sơ.

Model mặc định trong config.py là gemini-3.5-flash-lite, có thể đổi bằng cấu hình. Giá trị mặc định không chứng minh model mà một môi trường cụ thể đang dùng.

Hiện chưa có bước RAG tìm kho tài liệu hoặc chatbot hội thoại hiểu ngữ cảnh toàn hệ thống trong luồng này.

### 6.2. Hậu kiểm và giới hạn

- Sinh trò kiểm tra schema, whitelist học liệu, metadata/đáp án và trạng thái học liệu sau gọi.
- Giáo án lọc email, điện thoại và tên đầy đủ thuộc tập trẻ của giáo viên theo cơ chế hiện có. Không bảo đảm nhận diện mọi định danh ngoài tập lọc.
- Nhận xét chỉ nhận các trường model được phép viết, số liệu/LEVEL do API đưa vào bản cuối. Chữ số bằng chứng trong bản cuối không phải tự động là vi phạm.
- Nguồn AI/MOCK/TEMPLATE được lưu cho nháp. Khi thiếu cấu hình dịch vụ, module có thể chọn MockDraftWriter; mẫu dự phòng không được tính như thành công của nhà cung cấp LLM.
- Nội dung AI cần người lớn xem xét. Model không được ghi đè điểm, quyền hoặc quyết định thích ứng.

### 6.3. Nhật ký và đo lường

AiTokenUsage ghi từng lần gọi theo requestId/attempt, có tác vụ gameType, userId, trạng thái, model, durationMs, token, promptVersion và chi phí ước tính khi có dữ liệu. Giá/tỉ giá có cấu hình và dữ liệu nguồn, không đồng nghĩa số tiền đã thanh toán.

Tác vụ giáo án dùng LESSON_PLAN_DRAFT/LESSON_PLAN_REWRITE; nhận xét dùng ASSESSMENT_DRAFT. Trường promptVersion có thể null khi phản hồi không cung cấp. Không suy rằng mọi lời gọi đều có đủ token/phiên bản prompt.

OK của lần gọi không tự chứng minh đầu ra đã qua mọi hậu kiểm hoặc được lưu thành công. durationMs của lần gọi không phải toàn bộ thao tác. Một yêu cầu tạo nhiều nhận xét có thể có nhiều requestId và nguồn dự phòng. Khi đo cần mã thao tác/ca thử xuyên suốt và phân loại kết quả cuối.

## 7. Yêu cầu phi chức năng

### 7.1. Mục tiêu nghiệm thu và hiện trạng

Các ngưỡng dưới kế thừa định hướng đo của SRS trước và được giữ dưới dạng **mục tiêu chưa đo trong đợt rà soát này**. Chúng không phải kết quả đã đạt hoặc cam kết chất lượng được suy từ unit test.

| Mã | Mục tiêu | Cơ chế/giới hạn hiện tại và minh chứng cần có |
|---|---|---|
| NFR-1 | p95 API không AI ≤2 giây ở tải đến 50 người đồng thời | Cần kịch bản tải, cấu hình và báo cáo theo endpoint, gồm lỗi |
| NFR-2 | Giáo án/sinh trò hợp lệ ≤20 giây mỗi thao tác; nháp nhận xét ≤10 giây | Có deadline 30 giây cho giáo án/sinh trò, ngân sách writer chung 8,5 giây cho nhận xét. Cần đo cả đọc dữ liệu, lưu và phản hồi |
| NFR-3 | Tải 50 người, p95 không AI tăng ≤20% so với 10 người trên cùng kịch bản/dữ liệu/môi trường | Chưa có kết quả tải theo ngưỡng này |
| NFR-4 | Uptime ≥99% trong 14 ngày liên tiếp, thăm dò mỗi phút | Chưa có log đủ cửa sổ. /health của FastAPI không phải kiểm tra đầy đủ web/API/database |
| NFR-5 | Argon2id tối thiểu 19 MiB, timeCost 2, parallelism 1; TLS ≥1.2 khi triển khai | PasswordService đặt 19.456 KiB, 2, 1. Cần kiểm chứng hash thử, endpoint TLS, cookie và thu hồi phiên |
| NFR-6 | Bảo vệ dữ liệu khi lưu, khóa tách mã nguồn; mục tiêu bảo vệ cả kết quả và backup cần phương án cụ thể | Đã có AES-256-GCM cho Child.fullName/dob qua PrismaService. Chưa xác nhận mọi kết quả/backup đều mã hóa AES-256 hoặc đã có lịch sao lưu/khôi phục tự động |
| NFR-7 | Lỗi kỹ thuật tạo giáo án <1% trên ít nhất 200 đầu vào hợp lệ | Chưa đo. Công bố lỗi lần đầu, thử lại và cuối cùng, gồm dịch vụ/timeout/schema |
| NFR-8 | Không tràn ngang/che nút/cản thao tác tại 360×800, 768×1024, 1280×720 trên Chrome/Edge/Firefox | Cần ma trận màn hình và phiên bản trình duyệt thực tế, ảnh và biên bản kiểm tra |

Với các yêu cầu thời gian cập nhật kế thừa, giữ mục tiêu tổng hợp sau nhận đủ tương tác ≤5 phút, hiển thị CDP sau tổng hợp ≤5 giây, dashboard sau hoàn thành ≤30 giây và thông báo ≤5 phút sau phát hành. Cơ chế quét/outbox hỗ trợ xử lý nhưng chưa thay thế phép đo đầu cuối.

Báo cáo hiệu năng phải có commit, môi trường, mạng, thời điểm, cỡ mẫu, p50/p95, tỉ lệ đạt hạn, lỗi/timeout. Mẫu số rỗng hoặc chưa đủ mẫu ghi chưa đủ dữ liệu.

### 7.2. Dữ liệu và vận hành

| Nội dung | Hành vi xác nhận được |
|---|---|
| Quyền | Guard và kiểm tra quan hệ tại service/repository, có luồng 404 để không lộ tài nguyên ngoài quyền |
| Dữ liệu trẻ | fullName/dob được mã hóa/giải mã qua PrismaService, khóa CHILD_DATA_KEY ngoài mã nguồn, thiếu cấu hình khóa không khởi động bình thường |
| Học liệu | MinIO và URL đọc theo scope, kiểm tra loại tệp/metadata. Không tự biến URL đọc có hạn thành tài nguyên công khai lâu dài |
| Audit | Có thao tác cấp mã, khóa/mở, đổi trạng thái, hỗ trợ và các thao tác đã cài. Không khẳng định mọi lượt đọc đều có audit |
| Đăng nhập | Phiên trẻ tách người lớn. Mã xác minh có tùy chọn log trong môi trường phát triển, cần kiểm tra cấu hình khi vận hành |
| Outbox | Hàng chờ trong PostgreSQL, xử lý/thử lại trong tiến trình API, có thống kê số chờ/lỗi và độ trễ giao |
| Retention | Có dọn NotificationDelivery quá 30 ngày. Chưa xác nhận cơ chế tự động giữ/xóa toàn bộ log AI 90 ngày hoặc log tương tác 12 tháng như mô tả dự kiến trước |
| Backup | Chưa xác nhận lịch sao lưu tự động và bài thử phục hồi thành công chỉ từ mã nguồn repo |
| Triển khai | Compose cấp PostgreSQL/MinIO. Chưa có căn cứ xác nhận staging công khai, pipeline hoạt động, monitoring/alert và các NFR đã đạt |

## 8. Thiết kế sơ bộ và từ điển dữ liệu

Các sơ đồ sau được dựng từ cấu trúc mã hiện hành để phục vụ giải thích và truy vết. Chúng không xác nhận môi trường production đã triển khai.

### 8.1. Sơ đồ ngữ cảnh

```mermaid
flowchart LR
    A[Admin] --> L[LumiKids]
    T[Giáo viên] --> L
    G[Phụ huynh] --> L
    C[Trẻ đăng nhập bằng mã] --> L
    L --> M[SMTP]
    L --> S[MinIO]
    L --> D[(PostgreSQL)]
    L --> I[AI Gateway]
    I --> P[Nhà cung cấp LLM]
```

### 8.2. Sơ đồ thành phần

```mermaid
flowchart TD
    W[Trình duyệt - apps/web] --> A[NestJS - apps/api]
    SH[packages/shared - hợp đồng và game-runtime] -.-> W
    SH -.-> A
    A --> DB[(PostgreSQL)]
    A --> ST[(MinIO)]
    A --> MAIL[SMTP]
    A --> CL[packages/ai-client - sinh trò]
    CL --> AI[FastAPI - services/ai]
    A --> WR[HTTP writers - giáo án và nhận xét]
    WR --> AI
    AI --> LLM[Google GenAI]
    A --- BG[PendingAssessmentSweeper và NotificationOutbox]
    BG --> DB
```

### 8.3. Trình tự chơi và cập nhật đánh giá

```mermaid
sequenceDiagram
    participant W as Web của trẻ
    participant A as Gameplay API
    participant R as Shared runtime
    participant D as PostgreSQL
    participant P as Bộ tổng hợp
    W->>A: Mở lượt qua assignmentId/versionId
    A->>D: Kiểm tra quyền, bài, tuổi, số lượt
    A->>D: Khóa theo trẻ và tạo PlaySession
    W->>A: Lô sự kiện theo thứ tự
    A->>R: Phát lại theo nội dung trò
    R-->>A: Kết quả kiểm tra
    A->>D: Giao dịch ghi sự kiện và cập nhật phiên
    opt Hoàn thành trò LIBRARY có chỉ số
        A->>D: CriterionEvaluation và dấu tổng hợp chờ
        A->>P: Tổng hợp sau ghi phiên
        P->>D: Snapshot và trạng thái thích ứng
    end
    A-->>W: Trạng thái đã ghi
    Note over P,D: Bộ quét thử lại phần lỗi và làm mới cửa sổ hết hạn
```

### 8.4. Quan hệ dữ liệu cốt lõi

Sơ đồ này chỉ chọn các quan hệ chính. Danh sách model đầy đủ ở mục 8.5.

```mermaid
erDiagram
    Guardian ||--o{ GuardianChild : manages
    Child ||--o{ GuardianChild : belongs
    Classroom ||--o{ ClassroomEnrollment : enrollments
    Child ||--o{ ClassroomEnrollment : history
    Activity ||--o{ ActivityVersion : versions
    ActivityAssignment ||--o{ ActivityRecipient : recipients
    Child ||--o{ ActivityRecipient : receives
    ActivityAssignment ||--o{ ActivityRecipientGame : allocations
    ActivityAssignment ||--o{ PlaySession : scopes
    ActivityVersion ||--o{ PlaySession : plays
    Child ||--o{ PlaySession : sessions
    PlaySession ||--o{ InteractionEvent : events
    PlaySession ||--o| CriterionEvaluation : scores
    Child ||--o{ CriterionState : criterionSnapshots
    Child ||--o{ SkillState : skillSnapshots
    Child ||--o{ ChildDevelopmentProfile : profiles
    Child ||--o{ AdaptiveState : difficultySnapshots
    Child ||--o{ TeacherAssessment : notes
    TeacherAssessment ||--o{ TeacherAssessmentRevision : revisions
```

### 8.5. Danh mục model theo Prisma

Mốc đối chiếu có 58 model và 34 enum. Bảng dưới tóm tắt khóa và trách nhiệm. Kiểu trường, giá trị null, quan hệ, index và migration đầy đủ xem [schema.prisma](apps/api/prisma/schema.prisma). Khóa ghép được ghi bằng danh sách trường.

| Model | Khóa chính | Trách nhiệm |
|---|---|---|
| User | userId | Tài khoản người lớn, thông tin đăng nhập/liên hệ/trạng thái. |
| Teacher | userId | Hồ sơ giáo viên, nối User qua userId. |
| Guardian | userId | Hồ sơ phụ huynh, nối User qua userId. |
| GuardianChild | guardianId, childId | Quan hệ phụ huynh–trẻ dùng kiểm tra quyền. |
| EmailVerification | userId | Digest mã xác minh, hạn và số lần thử. |
| PasswordRecovery | userId | Digest mã khôi phục và điều kiện sử dụng. |
| AiTokenUsage | id | Từng lần gọi AI, tác vụ, promptVersion, token, thời lượng, giá/tỉ giá ước tính. |
| AiExchangeRate | id | Dữ liệu tỉ giá dùng tính chi phí. |
| NotificationDelivery | eventId | Kết quả xử lý outbox, số lần thử, latencyMs và finishedAt. |
| NotificationOutbox | eventId | Sự kiện chờ gửi, payload, attempts, availableAt, lastError và createdAt. |
| TeacherAssessment | assessmentId | Nhận xét theo trẻ/lớp/kỳ, scope, nội dung, evidence, draftKey, trạng thái, tác giả/người phát hành/người sửa. |
| TeacherAssessmentRevision | revisionId | Bản nội dung trước khi sửa, số revision, người/thời điểm/lý do sửa. |
| Child | childId | Hồ sơ trẻ tách User, tên/dob mã hóa, trạng thái và digest mã đăng nhập. |
| SchoolYear | schoolYearId | Danh mục năm học. |
| AgeGroup | ageGroupId | Tên, minAge, maxAge và thứ tự nhóm tuổi. |
| Classroom | classId | Lớp gắn năm học, nhóm tuổi và trạng thái. |
| ClassroomTeacher | classId, userId | Phân công giáo viên cho lớp. |
| ClassroomEnrollment | enrollmentId | Lịch sử trẻ vào/kết thúc lớp. |
| PlaySession | sessionId | Lượt chơi gắn trẻ/phiên bản/lượt giao, context, tuổi/mức, performance, nhịp hiện diện và các trường thử lại đánh giá. |
| InteractionEvent | eventId | Sự kiện, actionData, result, attemptIndex, sequenceNo, clientTimestamp, receivedAt và durationMs. |
| CriterionEvaluation | criterionEvaluationId | Kết quả một chỉ số của một phiên, score/level/minimumItemsMet/ruleVersion. |
| CriterionState | criterionStateId | Snapshot chỉ số, phiên bằng chứng, phạm vi, cửa sổ và thử lại khi hết hạn. |
| SkillState | skillStateId | Snapshot kết quả chuẩn theo trẻ và nhóm tuổi. |
| ChildDevelopmentProfile | profileId | Snapshot kết quả Nhận thức tổng hợp. |
| AdaptiveState | adaptiveStateId | Snapshot độ khó mục tiêu, quyết định, lý do và bằng chứng. |
| Skill | skillCode | Chuẩn trong danh mục, tên/mô tả, phiên bản, trạng thái. |
| AssessmentCriterion | criterionCode | Chỉ số thuộc chuẩn, mô tả/phiên bản/trạng thái. |
| CatalogTopic | topicId | Chủ đề trong danh mục. |
| Activity | activityId | Loại hoạt động cố định, GameType và chỉ số. |
| ActivityVersion | versionId | Nội dung trò JSON, số phiên bản, scope, tuổi, độ khó, người tạo và khóa lưu chống trùng. |
| ActivityVersionCriterion | versionId, criterionCode | Liên kết phiên bản trò với chỉ số. |
| GameAsset | id | ObjectKey và metadata ảnh, loại/thuộc tính/trạng thái/người tạo. |
| Role | roleId | Định nghĩa vai trò. |
| Permission | permissionId | Định nghĩa permission. |
| UserRole | userId, roleId | Gán vai trò cho tài khoản. |
| RolePermission | roleId, permissionId | Gán permission cho vai trò. |
| AuthSession | sessionId | Phiên người lớn, trạng thái thu hồi. |
| ChildAuthSession | sessionId | Phiên trẻ tách khỏi người lớn. |
| ChildRefreshToken | tokenId | Refresh token của phiên trẻ. |
| RefreshToken | tokenId | Refresh token người lớn. |
| ClassGroup | groupId | Nhóm trong lớp. |
| ClassGroupMember | groupId, childId | Thành viên nhóm. |
| ActivityAssignment | assignmentId | Nguồn/kiểu giao, người tạo, thời gian, maxPlays, requestKey/hash, lessonSnapshot và skippedAllocations. |
| ActivityAssignmentItem | assignmentId, versionId | Phiên bản và vị trí trong bài, assignedAgeGroupId lúc giao. |
| ActivityRecipient | recipientId | Trẻ nhận bài, thông tin gia hạn. |
| ActivityAssignmentActivity | assignmentId, activityId | Activity được chọn cho bài ADAPTIVE. |
| ActivityRecipientGame | assignmentId, childId, activityId | Phân bổ phiên bản cho từng trẻ/Activity, mức đích, người chọn/lý do. |
| ReplayRequest | requestId | Xin chơi lại theo bài/trò, quyết định, hạn và lượt bổ sung, nguồn quyết định. |
| ClassInvite | inviteId | Digest mã mời, hạn, giới hạn lượt và thu hồi. |
| ClassJoinRequest | requestId | Yêu cầu tham gia, trạng thái và xác nhận chia sẻ ban đầu. |
| SharingConsent | consentId | Phạm vi/phiên bản/thời điểm chia sẻ, gắn yêu cầu/enrollment/trẻ/lớp. |
| LessonPlan | lessonPlanId | Giáo án, các phần, tuổi/chuẩn, trạng thái, revision và nguồn nhân bản. |
| LessonBlock | blockId | Khối theo thứ tự, nội dung/thời lượng và versionId tùy chọn. |
| SiteSetting | id | Cấu hình tên/logo/khẩu hiệu/cảnh trang đầu. |
| SupportGrant | grantId | Quyền hỗ trợ, thời hạn và thu hồi. |
| AuditLog | auditId | Tác nhân, hành động, đích, chi tiết và thời điểm kiểm toán. |
| ChildLoginLock | lockId | Lịch sử khóa/mở, người thao tác, lý do khóa/mở. |
| Notification | notificationId | Thông báo trong web, người nhận, dedupeKey, đích và trạng thái đọc/gửi. |

### 8.6. Các cấu trúc và quan hệ cần phân biệt

- ActivityAssignment có assignmentId và allocation. ActivityRecipient có recipientId. Phân bổ ADAPTIVE nằm ở ActivityRecipientGame, không phải cột versionId đơn trên ActivityRecipient.
- SessionPerformance hiện dùng criterionCode/criterionPerformance của một chỉ số chính, lưu JSON trong PlaySession.performance.
- CriterionEvaluation lấy tuổi/bối cảnh và cấu hình qua PlaySession. Không tự thêm trường vào bảng vì mô hình khái niệm cũ có tên tương tự.
- scoreCS, scoreSS và scoreCDP là các tên trường điểm ở ba tầng tương ứng, không dùng một cột score chung cho mọi bảng.
- Nhận xét evidence là JSON theo draftSnapshotSchema, chứa current/previous, tuổi, contexts, ruleVersion, scopeVersion và nguồn tạo.
- NotificationOutbox/Delivery là dữ liệu hàng chờ/thống kê, không thay thế Notification dành cho người dùng hoặc AI Usage Log của quá trình phát triển.
- Child.dob lưu String mã hóa trong database, khi dùng nghiệp vụ/hiển thị được giải mã về ngày. Child không có userId để đăng nhập kiểu người lớn.

## 9. Truy vết, kiểm chứng và phần còn mở

### 9.1. Ma trận truy vết chính

Đường dẫn là mã thực tế trong repo. Một hàng có thể cần nhiều ca kiểm thử cho từng AC; sự tồn tại của tệp test chưa chứng minh mọi AC đã đạt.

| Nhóm yêu cầu | Mã nguồn chính | Nơi kiểm tra tiếp |
|---|---|---|
| FR-1.1, 1.4, 1.5 | [auth](apps/api/src/modules/auth), [child-login-lock.ts](packages/shared/src/child-login-lock.ts) | Unit auth/child-login-lock, auth-sessions.integration, password-recovery.integration |
| FR-1.2, 1.3 | [classrooms.service.ts](apps/api/src/modules/classrooms/classrooms.service.ts), [classrooms.repository.ts](apps/api/src/modules/classrooms/classrooms.repository.ts) | Unit lớp, enrollment-lock, classrooms.integration |
| FR-1.6, 1.7 | [curriculum](apps/api/src/modules/curriculum), [game-assets](apps/api/src/modules/game-assets), [site-settings](apps/api/src/modules/site-settings), [support-access](apps/api/src/modules/support-access), [token-usage](apps/api/src/modules/token-usage) | Unit module, quyền hỗ trợ, giao diện Admin |
| FR-1.8, 1.9, 4.4 | [family](apps/api/src/modules/family), [family.ts](packages/shared/src/family.ts) | Consent cũ/mới, chuyển/rời lớp, quyền dữ liệu và các ca cạnh tranh |
| UC-AI-01, 02, 04, 07 | [lesson-plans](apps/api/src/modules/lesson-plans), [lesson-plan.ts](packages/shared/src/lesson-plan.ts), [lesson-plan-ai.ts](packages/shared/src/lesson-plan-ai.ts), [lesson-plan-import.ts](packages/shared/src/lesson-plan-import.ts) | Unit nhập/AI, shared/web tests, Python test_lesson_plan |
| FR-3.1, 3.2 | [teacher-assessments.service.ts](apps/api/src/modules/classrooms/teacher-assessments.service.ts), [assessment-drafts.service.ts](apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.ts), [teacher-assessment.ts](packages/shared/src/teacher-assessment.ts) | Unit writer/validator/nháp, teacher-assessments.integration, phiên bản kỳ và quyền bằng chứng |
| FR-3.3, 3.4, 4.1 | [assessment-profile.ts](apps/api/src/modules/evaluation-profile/domain/assessment-profile.ts), [profile reader](apps/api/src/modules/evaluation-profile/infrastructure/prisma-assessment-profile-reader.ts), [snapshots](apps/api/src/modules/evaluation-profile/infrastructure/prisma-assessment-snapshots.ts) | Tính tay, cửa sổ Việt Nam, hết hạn, tổng hợp thử lại |
| FR-3.5, 3.6 | [gameplay](apps/api/src/modules/gameplay), [gameplay.ts](packages/shared/src/gameplay.ts), [assessment.ts](packages/shared/src/assessment.ts) | Replay, timestamp, trùng sự kiện, nhiều tab, active-time, giới hạn lượt |
| FR-4.2, 5.3 | [adaptive](apps/api/src/modules/adaptive), [assignments.service.ts](apps/api/src/modules/learning-content/assignments.service.ts), [assignments.repository.ts](apps/api/src/modules/learning-content/assignments.repository.ts), [assignment.ts](packages/shared/src/assignment.ts) | Phân bổ, preview thay đổi, idempotency, ảnh chụp giáo án, gia hạn/lượt |
| FR-4.3 | [notification-outbox.ts](apps/api/src/modules/notifications/notification-outbox.ts), [notifications.service.ts](apps/api/src/modules/notifications/notifications.service.ts) | Ghi cùng giao dịch, thử lại/chống trùng, sự kiện lỗi và phép đo đầu cuối |
| FR-5.1, 5.2 | [game-generation.service.ts](apps/api/src/modules/game-generation/game-generation.service.ts), [game-library.service.ts](apps/api/src/modules/learning-content/game-library.service.ts), [game-creator.tsx](apps/web/src/features/game-creation/game-creator.tsx) | Preview, học liệu đổi trạng thái, schema/đáp án, khóa lưu và quyền |
| FR-5.4, 5.5 | [family UI](apps/web/src/features/family), [learning-content](apps/api/src/modules/learning-content), [play-session repository](apps/api/src/modules/gameplay/infrastructure/prisma-play-session.repository.ts) | Lịch sử LIBRARY/FAMILY, quyền chéo, lượt FAMILY không tạo điểm |

### 9.2. Kết quả kiểm tra trong đợt viết SRS

Ngày 13/12/2026, tại commit 0fe2215, chạy lệnh sau từ thư mục gốc:

```powershell
pnpm --filter api exec vitest run src/modules/auth/child-login-lock.spec.ts src/modules/evaluation-profile/domain/assessment-profile.spec.ts src/modules/classrooms/teacher-assessments.service.spec.ts src/modules/learning-content/assignments.service.spec.ts src/modules/adaptive/application/guardian-preview.spec.ts
```

Kết quả quan sát của lượt trên là **5 tệp đạt, 98 ca đạt**. Tiếp tục kiểm tra bốn bộ về nguồn bằng chứng, nháp, snapshot và bộ quét:

```powershell
pnpm --filter api exec vitest run src/modules/evaluation-profile/application/assessment-drafts.service.spec.ts src/modules/evaluation-profile/infrastructure/prisma-assessment-profile-reader.spec.ts src/modules/evaluation-profile/infrastructure/prisma-assessment-snapshots.spec.ts src/modules/evaluation-profile/infrastructure/pending-assessment-sweeper.spec.ts
```

Lượt thứ hai có **4 tệp đạt, 29 ca đạt**. Tổng hai lượt là **9 tệp, 127 ca unit test đạt**. Phạm vi là các logic được chọn, không ánh xạ một-một số ca test với số AC. Đợt này chưa chạy toàn bộ API/web/AI, kiểm thử PostgreSQL integration, trình duyệt đầu cuối, tải, coverage hoặc thực nghiệm với người dùng. Không kế thừa số test pass của commit cũ làm kết quả code mới.

Cần có ma trận từng cặp yêu cầu–AC–ca kiểm thử, dữ liệu vào/kết quả kỳ vọng/kết quả quan sát, báo cáo lỗi và biên bản nghiệm thu. Tiêu chuẩn minh chứng tham khảo [docs/Rubric.md](docs/Rubric.md), không tự chấm mức đạt từ số lượng test hoặc sơ đồ.

### 9.3. Các giới hạn cần nhóm rà soát

| Mã | Hiện trạng và giới hạn |
|---|---|
| G-01 | Nhận xét SKILL vẫn chấp nhận mã 18, trong khi chấm tự động chỉ dùng 15–17. Nhãn chuẩn 18 trong teacher-assessment.ts cũng cần nhóm đối chiếu lại với cách quy chiếu giáo dục. Không khẳng định “không lưu TeacherAssessment chuẩn 18” |
| G-02 | API giáo viên để requestKey/expectedChildIds/expectedRows và giáo án là các trường tùy chọn. Luồng web chuẩn gửi thông tin đối chiếu; cần kiểm tra đủ các client/ca cạnh tranh trước khi khẳng định không thể bỏ bước xem lại |
| G-03 | assignedAgeGroupId được lưu khi giao; luồng mở bài hiện vẫn đọc metadata nhóm tuổi của ActivityVersion. Chưa khẳng định tuổi đã đóng băng được dùng xuyên suốt mọi màn hình và mọi lần mở lại |
| G-04 | dataCompleteness chưa là bộ lọc loại điểm riêng. Một phiên có nhịp gián đoạn không tự bị loại khỏi mọi phép tổng hợp chỉ vì cờ đó |
| G-05 | Bộ lọc định danh là cơ chế theo hợp đồng/biểu thức và tập tên được biết, chưa có chứng minh 0% lọt ở toàn bộ văn bản tự do |
| G-06 | promptVersion có cột và được ghi khi có phản hồi tương ứng, không bảo đảm mọi tác vụ/lỗi đều có đủ trường |
| G-07 | Bộ tách giáo án giới hạn độ dài phần và số khối, có thể cắt nội dung dài. Giáo viên cần đối chiếu nguồn |
| G-08 | Chưa có căn cứ xác nhận mã hóa mọi kết quả/backup, lịch sao lưu tự động, TLS triển khai, 14 ngày uptime và tải theo NFR |
| G-09 | Outbox phát hành nhận xét có triển khai. Chưa thấy tạo sự kiện mới khi sửa bản đã PUBLISHED trong TeacherAssessmentsRepository.update; không cam kết phụ huynh luôn nhận thông báo cập nhật sau mỗi lần sửa |
| G-10 | Xử lý outbox thành công không chứng minh phụ huynh đã đọc thông báo. Sự kiện không còn đối tượng hợp lệ có thể kết thúc mà không tạo thông báo mới |

Các giới hạn này không tự chuyển thành cam kết bổ sung tính năng. Khi nhóm quyết định xử lý hoặc thay phạm vi, cần cập nhật mã, kiểm thử và AC tương ứng.

## 10. Định hướng KLTN

Toàn bộ mục này là **dự kiến**, chưa thuộc phần mô tả core TLCN đã có. Thiết kế, công nghệ, cỡ mẫu và ngưỡng nghiệm thu KLTN cần được chốt khi thực hiện.

### 10.1. RAG và chatbot hiểu ngữ cảnh

Nhóm dự kiến xây trợ lý có thể truy xuất và tổng hợp dữ liệu liên quan tới lớp, trẻ, giáo án, trò chơi, kết quả và tài liệu chuyên môn được duyệt.

“Hiểu toàn bộ ngữ cảnh” được cụ thể hóa thành tìm đúng dữ liệu cần cho câu hỏi trong phạm vi quyền, kết hợp lịch sử hội thoại và nguồn tri thức có căn cứ. Chưa có cam kết đưa toàn bộ database vào một prompt hoặc trả lời đúng mọi câu hỏi.

Cần thiết kế các nguồn, chỉ mục, cách cập nhật, cách truy vấn dữ liệu cấu trúc và tài liệu, cách dẫn nguồn và báo thiếu dữ liệu. Full-text search, vector search/pgvector hoặc phương án kết hợp chưa được chốt. Điểm, LEVEL, quyền và ADAPT-1 tiếp tục do nghiệp vụ kiểm soát.

### 10.2. Sửa và nâng cấp trò chơi bằng prompt

Nhóm dự kiến cho người lớn mở một trò đã có, mô tả thay đổi về học liệu, cấu hình màn, số lượng hoặc mức yêu cầu và nhận bản nội dung đã sửa để xem trước.

Luồng đề xuất cần đọc đúng phiên bản/schema → hiểu yêu cầu → tạo thay đổi theo cấu trúc hỗ trợ → kiểm tra schema/đáp án/học liệu → xem trước → người lớn xác nhận lưu bản mới. Hướng lưu phiên bản mới giúp giữ trò đã giao/chơi. Chưa có cơ chế hội thoại chỉnh trò và lịch sử sửa tương ứng trong core.

Thay đổi cơ chế chơi hoặc dữ liệu vượt schema cần triển khai thêm renderer, hợp đồng sự kiện và chấm điểm. Chưa cam kết tạo cơ chế chơi bất kỳ bằng prompt.

### 10.3. Mở rộng system prompt

Nhóm dự kiến cung cấp cho LLM mô tả đầy đủ hơn về mẫu trò, schema, metadata học liệu và khả năng cấu hình, có thể kết hợp RAG hoặc công cụ truy vấn hợp đồng.

Mục tiêu là giảm trường hợp model không hiểu yêu cầu hoặc sinh nội dung không đúng khả năng hệ thống. Hiệu quả cần đo bằng cùng tập yêu cầu trước/sau, phân loại lỗi hiểu yêu cầu, schema, đáp án, thiếu học liệu và giới hạn renderer.

Mở rộng prompt là hướng cải thiện, chưa có cơ sở kết luận chỉ thay prompt sẽ giải quyết mọi lỗi. Các nhánh dựng theo quy tắc hiện tại không tự chuyển thành nhánh LLM.

### 10.4. Hướng kiểm chứng dự kiến

| Hạng mục | Phép đo cần thiết kế |
|---|---|
| Truy xuất | Mức liên quan/bao phủ trên tập câu hỏi có nguồn chuẩn, cập nhật và sai phạm vi quyền |
| Trả lời | Tỉ lệ nhận định có nguồn hỗ trợ, báo thiếu dữ liệu, không bịa hồ sơ/kết quả |
| Sửa trò | Tỉ lệ sửa đúng ý, qua schema/học liệu/đáp án, không đổi phiên bản đang được sử dụng |
| Prompt mới | So sánh cùng tập yêu cầu với phiên bản trước, phân loại lỗi và giới hạn |
| Vận hành | Độ trễ đầu cuối, token/chi phí, truy vết, kiểm tra chỉ dẫn vượt quyền qua dữ liệu truy xuất |

Chưa đặt ngưỡng đạt hoặc báo số liệu thực nghiệm cho các mục chưa triển khai.

## 11. Thay đổi và quản lý phiên bản

### 11.1. Những điều chỉnh chính so với SRS trước

| Nội dung | Điều chỉnh |
|---|---|
| RAG/chatbot trình bày như thành phần hiện hành | Chuyển sang định hướng KLTN, core chỉ mô tả các tác vụ AI đã có |
| Hiệu trưởng là actor riêng | Ghi đúng 4 vai trò hiện có, chức năng quản trị thuộc Admin |
| Hợp nhất hồ sơ, gắn lịch giáo án, AI chuẩn hóa tệp nhập | Không ghi là chức năng TLCN đã triển khai khi chưa có mã tương ứng |
| Giao bài chỉ chọn trò | Bổ sung requestKey/hash, kiểm tra preview, snapshot giáo án, bỏ qua trẻ thiếu bản, maxPlays và phân trang theo code mới |
| Khóa/mở trẻ do nhiều vai trò | Ghi đúng quyền Admin, phân biệt khóa và DISABLED, lý do/lịch sử và hủy mã |
| Consent chung chung | Ghi consent-v2, xác nhận lại bản cũ và chuyển consent cùng enrollment mới |
| Cửa sổ 30 ngày không rõ ranh giới | Ghi ngày lịch Việt Nam, hai kỳ tách biệt và snapshot lúc tạo nháp |
| Gợi ý trả phiên bản | Ghi Activity ở bước gợi ý, phiên bản chốt khi phân bổ |
| Bảng dữ liệu sơ bộ | Thay bằng 58 model đúng schema, phân biệt SessionPerformance JSON |
| Thông báo chỉ ghi trực tiếp | Bổ sung outbox/thử lại/Delivery, giữ rõ giới hạn ở sửa nhận xét phát hành |
| NFR trình bày lẫn với hiện trạng | Tách cơ chế có mã và mục tiêu chưa đo |

### 11.2. Quy tắc cập nhật

Khi thay đổi chức năng, dữ liệu, quyền hoặc công thức, cần cập nhật commit tham chiếu, nội dung yêu cầu, AC và nguồn kiểm thử. Không tự thay trạng thái dự kiến thành đã có hoặc lấy số liệu từ phiên bản khác để báo hoàn thành.

Mục 4 có 24 FR, 4 UC và 129 AC. Không dùng lại mẫu số của bản SRS cũ. Bản cam kết metric hoặc hồ sơ đã ký cần được nhóm đối chiếu lại nếu trước đó dùng phạm vi khác.

| Phiên bản | Ngày | Căn cứ |
|---|---|---|
| SRS core TLCN | 13/12/2026 | Đối chiếu 0fe2215, cập nhật chức năng mới, tách KLTN và ghi giới hạn kiểm chứng |
