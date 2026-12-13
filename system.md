1. GIỚI THIỆU
1.1. Mục đích
Tài liệu đặc tả yêu cầu chức năng, phi chức năng và thiết kế sơ bộ của “Nền tảng giáo dục mầm non thông minh tích hợp AI”, làm cơ sở thống nhất giữa sinh viên và giảng viên hướng dẫn, làm căn cứ thiết kế chi tiết, cài đặt và kiểm thử.
1.2. Phạm vi
Trong giai đoạn TLCN, hệ thống là ứng dụng web responsive hỗ trợ giáo dục mầm non, với ba nhóm hoạt động 3-4, 4-5 và 5-6 tuổi được quy định tại mục 3.3. Phạm vi tập trung vào lĩnh vực Nhận thức, gồm 5 trụ cột:
    1. Thiết kế hoạt động dạy học có AI hỗ trợ: giáo viên soạn, nhập giáo án có sẵn hoặc sinh bản nháp, sắp xếp các khối hoạt động bằng thao tác kéo thả và gắn trò chơi phù hợp.
    2. Trẻ trải nghiệm hoạt động/trò chơi tương tác trực tiếp trên nền tảng tại lớp hoặc tại gia đình.
    3. Thu thập dữ liệu học tập tự động từ tương tác của trẻ: kết quả từng câu, thời gian tương tác thực tế, số lần thử, số lần dùng gợi ý, lượt bỏ dở và độ khó.
    4. Tổng hợp kết quả thực hiện các kỹ năng thuộc lĩnh vực Nhận thức; giáo viên xem log và kết quả để nhận xét, đánh giá chuyên môn.
    5. Cá nhân hóa hồ sơ năng lực (Child Development Profile) và tự động điều chỉnh độ khó, đề xuất hoạt động tiếp theo từ nhật ký tương tác.
Giáo viên điều phối hoạt động, xem xét nội dung AI và lập nhận xét chuyên môn dựa trên log, kết quả của các phiên chơi trong hệ thống. Hệ thống hỗ trợ phụ huynh sử dụng độc lập hoặc liên kết với lớp học trên cùng một hồ sơ trẻ. Trạng thái thích ứng được cập nhật tự động từ dữ liệu tương tác, không chờ giáo viên xác nhận và không sử dụng nhận xét của giáo viên làm đầu vào. Các lĩnh vực Thể chất, Ngôn ngữ, Tình cảm-Kỹ năng xã hội và Thẩm mỹ được định hướng phát triển sau TLCN.
1.3. Định nghĩa, từ viết tắt, thuật ngữ
Thuật ngữ	Giải thích
SRS	Software Requirements Specification - Đặc tả yêu cầu phần mềm
AI / LLM	Artificial Intelligence / Large Language Model
UC	Use Case
AC	Acceptance Criteria - Tiêu chí chấp nhận
BR	Business Rule - Quy tắc nghiệp vụ
NFR	Non-functional Requirement - Yêu cầu phi chức năng
CT GDMN	Chương trình Giáo dục mầm non (Văn bản hợp nhất số 01/VBHN-BGDĐT ngày 13/04/2021) áp dụng cho toàn dải mẫu giáo 3-6 tuổi, kết hợp Bộ chuẩn phát triển trẻ em 5 tuổi (Quyết định số 4222/QĐ-BGDĐT ngày 27/12/2024) làm mốc chuẩn đầu ra bậc 5-6 tuổi.
CDP	Child Development Profile - Hồ sơ phát triển cá nhân của trẻ; trong TLCN theo dõi kỹ năng Nhận thức trên một hồ sơ dùng chung ở lớp và gia đình
Hoạt động (Activity)	Một bài học/thử thách cụ thể do giáo viên hoặc phụ huynh thiết kế (qua AI hoặc thủ công), được lựa chọn/giao cho trẻ thực hiện trên nền tảng
Trò chơi tương tác (Interactive Game)	Dạng hoạt động có cơ chế chơi được lập trình sẵn như chạm chọn, kéo thả/ghép cặp và lật thẻ để trẻ thao tác trực tiếp trên thiết bị
Lượt tương tác (Interaction Log)	Bản ghi dữ liệu thô khi trẻ thực hiện hoạt động: kết quả từng câu, thời gian tương tác, số lần thử, dùng gợi ý, bỏ dở, độ khó và phiên bản nội dung
Adaptive Learning Engine	Mô-đun xử lý log tương tác có cấu trúc theo quy tắc xác định để cập nhật mức độ phù hợp (LEVEL_0-LEVEL_4) và phối hợp cùng Hybrid RAG đề xuất hoạt động tiếp theo; không dùng nhận xét giáo viên làm đầu vào.
5 lĩnh vực phát triển	Theo Chương trình GDMN: Thể chất, Nhận thức, Ngôn ngữ, Tình cảm và Kỹ năng xã hội, Thẩm mỹ. Giai đoạn TLCN triển khai lĩnh vực Nhận thức cho trẻ 3-6 tuổi; các lĩnh vực khác thuộc định hướng mở rộng.
Khối hoạt động (LessonBlock)	Đơn vị trong tiến trình giáo án, có vị trí, hướng dẫn, thời lượng và liên kết trò chơi tùy chọn; hỗ trợ sắp xếp bằng kéo thả
Mẫu trò chơi (GameTemplate)	Cơ chế chơi được lập trình sẵn, kèm schema dữ liệu, giới hạn tham số và quy tắc chấm; AI sinh nội dung theo mẫu
Trạng thái kỹ năng (SkillState)	Mức khó phù hợp, chỉ số kết quả, bằng chứng và độ đầy đủ dữ liệu của một kỹ năng Nhận thức theo từng trẻ, nhóm tuổi
Nhận xét giáo viên (TeacherAssessment)	Nhận xét, đánh giá chuyên môn do giáo viên lập từ log và căn cứ được phép; lưu riêng, không là đầu vào của adaptive
Phiên bản hoạt động (ActivityVersion)	Nội dung, đáp án, tài nguyên và cấu hình có phiên bản; bản đã dùng để giao hoặc chơi được giữ bất biến
Chuẩn (Skill / Standard)	Đơn vị năng lực cốt lõi thuộc một lĩnh vực phát triển theo quy định của Bộ GD&ĐT (trong lĩnh vực Nhận thức gồm Chuẩn 15, Chuẩn 16, Chuẩn 17, Chuẩn 18; ánh xạ với thực thể Skill trong hệ thống).
CS - Chỉ số (AssessmentCriterion)	Viết tắt của "Chỉ số" - các biểu hiện hành vi, kiến thức hoặc kỹ năng cụ thể, đo lường được nằm bên trong mỗi Chuẩn (ví dụ: CS 42, CS 43, CS 44 thuộc Chuẩn 15; ánh xạ với thực thể AssessmentCriterion).
Hệ số k (Mẫu số của Chuẩn)	Số lượng Chỉ số (CS) thuộc phạm vi chấm điểm tự động của một Chuẩn đối với từng nhóm tuổi (ageGroup), dùng làm mẫu số khi tính điểm trung bình Chuẩn: ScoreSS = (Σ ScoreCSⱼ) / k (ví dụ: Chuẩn 15 có 3 chỉ số chấm tự động nên k = 3).
QĐ 4222/QĐ-BGDĐT	Bộ chuẩn phát triển trẻ em 5 tuổi ban hành ngày 27/12/2024 của Bộ GD&ĐT; cung cấp hệ thống Chuẩn 15-18 và Chỉ số 42-54 làm mốc chuẩn đầu ra bậc 5-6 tuổi.
Assessment Engine	Thành phần tính toán xác định duy nhất đối với Score, LEVEL (LEVEL_0-LEVEL_4) và kiểm tra điều kiện đủ bằng chứng cho từng phiên và chuỗi phiên.
Hybrid RAG	Kiến trúc kết hợp truy xuất dữ liệu có cấu trúc của trẻ (Nguồn A) và kho tri thức chuẩn GDMN/rubric đã duyệt (Nguồn B) để LLM diễn giải kết quả và gợi ý hoạt động có căn cứ.
CriterionEvaluation / CriterionState	CriterionEvaluation là kết quả đánh giá một Chỉ số (CS) trong một phiên chơi (ScoreCE); CriterionState là trạng thái tổng hợp nhiều phiên hợp lệ của Chỉ số đó trong cửa sổ bằng chứng 30 ngày (ScoreCS).
ageGroup (AgeGroup)	Nhãn/thực thể phân tầng nhóm tuổi đánh giá ('3-4', '4-5', '5-6'), bảo đảm không trộn dữ liệu và áp dụng đúng chuẩn mực từng độ tuổi.
1.4. Tài liệu tham khảo
1. Bộ Giáo dục và Đào tạo (2021), Văn bản hợp nhất số 01/VBHN-BGDĐT ngày 13/04/2021 - Thông tư ban hành Chương trình Giáo dục mầm non (hợp nhất Thông tư số 17/2009/TT-BGDĐT, Thông tư số 28/2016/TT-BGDĐT và Thông tư số 51/2020/TT-BGDĐT).
2. Bộ Giáo dục và Đào tạo (2024), Quyết định số 4222/QĐ-BGDĐT ngày 27/12/2024 về việc ban hành Bộ chuẩn phát triển trẻ em 5 tuổi.

2. MÔ TẢ TỔNG QUAN
2.1. Bối cảnh sản phẩm
Giáo viên mầm non hiện tốn nhiều thời gian soạn giáo án thủ công, đánh giá trẻ thiếu hệ thống, khó cá nhân hóa hoạt động theo từng trẻ. Hệ thống ứng dụng AI để giảm tải soạn giáo án, hỗ trợ đánh giá có căn cứ dữ liệu, và gợi ý cá nhân hóa các hoạt động cho trẻ.
Bên cạnh hoạt động tại trường, phụ huynh có thể sử dụng hệ thống độc lập để lựa chọn lộ trình, tổ chức trò chơi và theo dõi tiến trình của con. Khi gia đình liên kết với lớp, dữ liệu học tập được thống nhất trên một hồ sơ trẻ; giáo viên có thể sử dụng các bằng chứng trong phạm vi chia sẻ đã được xác nhận để tổ chức hoạt động phù hợp.
2.2. Sơ đồ ngữ cảnh hệ thống

Hình 1. Sơ đồ hệ thống
2.3. Actor
Actor	Vai trò / Quyền hạn chính
Giáo viên mầm non	Thiết kế hoạt động dạy học (AI hỗ trợ), nhập giáo án, kéo thả khối, gắn/giao trò chơi; xem log và CDP của trẻ thuộc quyền để nhận xét; xác nhận liên kết lớp và tương tác với chatbot AI trợ lý
Trẻ mầm non (3-6 tuổi)	Người dùng trực tiếp: đăng nhập duy nhất bằng một mã đăng nhập riêng (loginCode) gắn với hồ sơ trẻ (không dùng email, mật khẩu hay phương thức đăng nhập khác); thực hiện hoạt động tại lớp và gia đình. Giao diện tối giản, nhiều hình ảnh, hạn chế chữ
Cán bộ quản lý / Hiệu trưởng	Giám sát hoạt động dạy học toàn trường, xem báo cáo tổng hợp, dashboard theo lớp/độ tuổi
Phụ huynh	Sử dụng độc lập để tạo hồ sơ con, chọn lộ trình/hoạt động, tùy chỉnh trò chơi, xem CDP và log; có thể tham gia lớp, xác nhận chia sẻ dữ liệu, nhận thông báo và tổ chức luyện tập tại nhà
Quản trị viên hệ thống (Admin)	Quản lý tài khoản, phân quyền, danh mục (độ tuổi, tiêu chí, chủ đề, dạng hoạt động)
Hệ thống/Dịch vụ AI (actor phụ)	Sinh bản nháp giáo án, nội dung trò chơi theo mẫu, gợi ý học liệu, hội thoại và diễn đạt nhận xét; không tự quyết định quyền hoặc cập nhật mức khó. Adaptive xử lý log theo quy tắc xác định
2.4. Môi trường vận hành
    • Ứng dụng web responsive, chạy trên trình duyệt hiện đại.
    • TLCN chỉ triển khai và nghiệm thu ứng dụng web responsive trên trình duyệt máy tính, máy tính bảng và điện thoại. App mobile độc lập không thuộc phạm vi TLCN. Sang KTLN, nhóm dự kiến tiếp tục phát triển web và bổ sung mobile sử dụng API backend chung; phạm vi và nền tảng mobile sẽ được xác định riêng trong giai đoạn đó.
    • Kiến trúc client - server; backend gọi API dịch vụ AI/LLM qua Internet.
    • Công nghệ đã được nhóm lựa chọn: NestJS cho backend và PostgreSQL cho cơ sở dữ liệu quan hệ. Modular monolith hiện là đề xuất kiến trúc: một ứng dụng backend chia module nghiệp vụ rõ ràng, chưa phải quyết định đã được phê duyệt. ADR sẽ so sánh với monolith phân lớp thông thường và microservices trước khi chốt.
2.5. Ràng buộc thiết kế và triển khai
    • Ngôn ngữ giao diện chính: Tiếng Việt.
    • Dữ liệu trẻ em là dữ liệu nhạy cảm, áp dụng bảo mật nghiêm ngặt hơn dữ liệu thông thường.
    • Nội dung AI dùng trong giáo án, hoạt động giao cho lớp và nhận xét chuyên môn phải được giáo viên xem xét trước khi phát hành. Nội dung gia đình tự tạo được phụ huynh xem trước, xác nhận; cập nhật adaptive từ log không phụ thuộc bước duyệt này.
    • Giới hạn chi phí/số lượt gọi API AI của bên thứ ba.
2.6. Giả định và phụ thuộc
    • Giáo viên và phụ huynh có thiết bị và kết nối Internet để nhận nội dung mới, đồng bộ dữ liệu.
    • Phụ thuộc tính khả dụng và độ trễ của dịch vụ AI/LLM bên thứ ba.
    • Tiêu chí đánh giá và danh mục kỹ năng Nhận thức do quản trị viên/chuyên gia nhập trước khi vận hành, dựa theo Chương trình GDMN. Mẫu trò chơi, quy tắc chấm và ánh xạ độ khó phải được cấu hình trước khi sử dụng.
Hệ thống chỉ ghi nhận thao tác trong ứng dụng, không xác thực được việc trẻ có hỗ trợ ngoài ứng dụng và không yêu cầu trường khai báo bắt buộc về hỗ trợ. Dữ liệu tương tác được dùng để ước lượng mức phù hợp của hoạt động; không được xem là bằng chứng chắc chắn về năng lực độc lập hoặc bảo đảm adaptive luôn tự khôi phục đúng năng lực thực tế.


3. QUY TRÌNH NGHIỆP VỤ VÀ QUY TẮC NGHIỆP VỤ
3.1. Mô hình quy trình nghiệp vụ chính
Hệ thống vận hành theo vòng lặp giáo dục thông minh khép kín, gồm 7 bước:
    1. Thiết kế: Giáo viên xác định chủ đề, kỹ năng Nhận thức mục tiêu và lớp phụ trách. Có thể soạn thủ công, nhập giáo án có sẵn (UC-AI-07), dùng AI sinh bản nháp (UC-AI-01), kéo thả các khối để chỉnh sửa/hoàn thiện (UC-AI-02), gắn học liệu (UC-AI-03) và trò chơi. Chatbot AI (UC-AI-06) hỗ trợ trao đổi theo ngữ cảnh lớp/trẻ.
    2. Giao hoạt động: Giáo viên chọn/tạo trò chơi theo mẫu trong kho hoạt động (Module 5), quản lý thời lượng, thời hạn và số lượt chơi. Giáo án dùng chung mục tiêu của lớp. Khi giao theo năng lực, người lớn chọn hoạt động (Activity) và hệ thống chọn cho từng trẻ một phiên bản theo độ khó mục tiêu ADAPT-1 của chỉ số đó; phân bổ được chốt tại thời điểm giao.
    3. Trẻ trải nghiệm: Trẻ truy cập giao diện riêng tối giản, nhiều hình ảnh, thực hiện hoạt động tại lớp hoặc tại nhà bằng mã đăng nhập duy nhất được cấp riêng cho trẻ (FR-3.5).
    4. Thu thập: Hệ thống tự động ghi nhận kết quả từng câu, thời gian tương tác thực tế, số lần thử, trạng thái hoàn thành/bỏ dở và độ khó vào nhật ký tương tác (FR-3.6); thời gian tạm dừng được tách riêng.
    5. Phân tích và đánh giá: Hệ thống tổng hợp dữ liệu hợp lệ theo kỹ năng Nhận thức. Giáo viên xem log và kết quả để lập nhận xét, đánh giá chuyên môn theo FR-3.1; AI hỗ trợ diễn đạt nhận xét. Nhận xét được lưu riêng, không được chuyển thành đầu vào của adaptive.
    6. Cá nhân hóa: Hệ thống cập nhật Child Development Profile (FR-4.1); Adaptive Learning Engine điều chỉnh độ khó và đề xuất hoạt động tiếp theo theo quy tắc tại mục 3.3 (FR-4.2). Dữ liệu tại lớp và tại nhà cùng đóng góp cho trạng thái kỹ năng khi hợp lệ, không chờ giáo viên xác nhận. Kết quả mới hỗ trợ chu kỳ thiết kế và luyện tập tiếp theo.
    7. Chia sẻ: Phụ huynh xem kết quả học tập, nhận hoạt động luyện tập tại nhà và báo cáo có nhận xét giáo viên khi được phát hành (FR-4.3). Quản lý nhà trường xem số liệu tổng hợp trong phạm vi được cấp quyền.
Luồng gia đình độc lập: Phụ huynh đăng ký, tạo hồ sơ trẻ và lựa chọn lộ trình do hệ thống gợi ý hoặc tự chọn hoạt động phù hợp. Gia đình không bắt buộc có giáo viên, lớp hoặc trường. Trẻ chơi, lưu log, nhận kết quả và cập nhật thích ứng theo cùng quy tắc của hệ thống.
Luồng liên kết lớp: Quản trị viên tạo lớp và phân công giáo viên phụ trách; giáo viên tạo liên kết mời có mã bí mật cho lớp được phân công; phụ huynh đăng nhập, chọn hồ sơ trẻ và gửi yêu cầu. Sau khi kiểm tra quan hệ, giáo viên xác nhận liên kết phụ huynh-trẻ-lớp. Phụ huynh xác nhận phạm vi chia sẻ dữ liệu học tập trước khi quyền truy cập có hiệu lực. Hồ sơ hiện có được tiếp tục sử dụng; hồ sơ trùng chỉ hợp nhất khi các bên có quyền xác nhận, không tự ghép theo tên hoặc ngày sinh.
3.2. Quy tắc nghiệp vụ 
Mã	Quy tắc nghiệp vụ
BR-01	Một trẻ có một childId chuẩn; có thể không thuộc lớp hoặc thuộc tối đa một lớp đang hoạt động tại một thời điểm. Lịch sử chuyển lớp được bảo toàn.
BR-02	Giáo án tạo thủ công, nhập từ nguồn có sẵn hoặc sinh bằng AI đều bắt đầu ở trạng thái “Nháp”. Chỉ giáo viên sở hữu mới được xác nhận chuyển sang “Hoàn chỉnh” sau khi kiểm tra đủ bốn phần và liên kết khối hợp lệ; sửa sau khi phát hành không được làm thay đổi phiên bản đã giao.
BR-03	Chỉ giáo viên đang phụ trách lớp và có quyền truy cập hồ sơ mới được lập, sửa và phát hành nhận xét chuyên môn cho trẻ thuộc lớp đó. Giáo viên tự kiểm tra nháp trước khi phát hành. Khi sửa bản đã phát hành, giáo viên ghi lý do và lưu trực tiếp. Phụ huynh thấy tác giả, người phát hành, người cập nhật gần nhất và thời điểm sửa. Lý do và lịch sử sửa nằm trong hồ sơ nội bộ.
BR-04	Phụ huynh chỉ được truy cập hồ sơ trẻ thuộc quan hệ chăm sóc đã xác nhận; quan hệ chờ hoặc bị từ chối không cấp quyền.
BR-05	Một tiêu chí đánh giá chỉ áp dụng cho đúng nhóm độ tuổi đã được cấu hình khi tạo tiêu chí.
BR-06	Nội dung AI dùng trong giáo án, hoạt động của lớp và nhận xét mang tên giáo viên phải được giáo viên xem xét trước phát hành. Nội dung gia đình tự tạo do phụ huynh xem trước, xác nhận. Khi tạo phiên bản trò chơi, giao diện chỉ cho duyệt và lưu sau khi bản xem trước đã tải đủ hình ảnh cần thiết và có nhóm tuổi hợp lệ. Cập nhật thích ứng từ log không chờ duyệt.
BR-07	Mọi lượt gọi AI ghi requestId, userId, model, promptVersion, thời gian, trạng thái, thời lượng, số token/chi phí nếu dịch vụ cung cấp. Input/output phải được lọc thông tin nhạy cảm trước khi lưu. Quyền truy cập và thời hạn lưu log AI được cấu hình theo mục 5.1; log AI sản phẩm không thay thế AI Usage Log của quá trình phát triển.
BR-08	Không gửi họ tên đầy đủ hoặc thông tin định danh trực tiếp của trẻ cho dịch vụ AI bên thứ ba. Chỉ gửi mã thay thế theo tác vụ cùng dữ liệu tối thiểu cần thiết; bảng ánh xạ giữ trong hệ thống và được phân quyền. Dữ liệu gắn mã vẫn cần bảo vệ, không mặc định đã vô danh hoàn toàn.
BR-09	Thông tin cần luyện thêm (FR-3.3) chỉ được sinh khi đủ điều kiện dữ liệu và quy tắc tại mục 3.3; phản ánh kết quả hoạt động trong hệ thống, không phải kết luận chẩn đoán.
BR-10	TLCN chỉ tổng hợp kết quả thuộc Nhận thức. Nhận xét giáo viên lưu riêng; không chuyển thành điểm, không ghi đè và không là đầu vào trực tiếp của adaptive. Thiếu bằng chứng hiển thị “Chưa đủ dữ liệu”.
BR-11	Mỗi hoạt động trong kho chung (scope = LIBRARY) gắn tiêu chí và nhóm tuổi hợp lệ thuộc Nhận thức. Chỉ câu hỏi/bằng chứng từ trò chơi thuộc kho chung được ánh xạ mới đóng góp cho kỹ năng tương ứng; không chuyển kết quả giữa kỹ năng chỉ vì cùng lĩnh vực. Trò chơi riêng do phụ huynh tạo trong Kho trò chơi gia đình (scope = FAMILY) chỉ lưu hành nội bộ trong gia đình để luyện tập bổ trợ, không gắn chỉ số chấm điểm và hoàn toàn không tham gia tính ScoreCE, ScoreCS, ScoreSS, ScoreCDP hay cập nhật thích ứng (ADAPT-1).
BR-12	Trẻ đăng nhập hệ thống duy nhất bằng mã đăng nhập riêng (loginCode) gắn với một hồ sơ trẻ (không sử dụng email, mật khẩu hay hình thức đăng nhập khác); chỉ truy cập hoạt động được giao hoặc được người lớn lựa chọn hợp lệ cho đúng hồ sơ. Không được thay đổi liên kết hoặc quyền; gọi AI tuân thủ BR-08.
BR-13	Sự kiện học tập ghi eventId, sessionId, childId, activityId, activityVersion, questionId khi có, occurredAt, receivedAt, sequenceNo, eventType, isCorrect khi có, durationMs, attemptCount, hintCount, difficulty và completionStatus. eventId chống ghi trùng; chơi lại tạo sessionId mới. Giữ log tương tác tối thiểu 12 tháng, lưu cấu hình thực tế và bối cảnh SCHOOL/HOME; thời gian tạm dừng được tách khỏi thời gian tương tác.
Quy ước triển khai BR-13. Mỗi sự kiện có sequenceNo theo thứ tự đã chấp nhận trong phiên. durationMs là số mili giây từ sự kiện liền trước, tính từ lúc bắt đầu phiên với sự kiện đầu tiên. Mốc không hợp lệ hoặc thiếu dữ liệu cũ được ghi là chưa xác định. Không dùng khoảng này thay cho thời gian chơi tích cực. Truy vết trẻ, hoạt động và phiên bản qua sessionId và versionId để tránh nhiều bản sao mâu thuẫn.
BR-14	Liên kết mời có thời hạn, giới hạn lượt và khả năng thu hồi; mã được lưu dạng băm. Mở liên kết không làm lộ dữ liệu trẻ hoặc tự cấp quyền.
BR-15	Phụ huynh xác nhận phạm vi chia sẻ dữ liệu học tập gồm lịch sử trường/nhà và kết quả tổng hợp khi gửi yêu cầu tham gia lớp; nội dung và phiên bản xác nhận được lưu. Quyền truy cập của giáo viên chỉ phát sinh sau khi yêu cầu được duyệt và xác nhận còn hiệu lực. Thu hồi đồng ý phải chặn quyền xem dữ liệu chia sẻ cho đến khi có xác nhận hợp lệ mới. Thông tin tài khoản riêng không phục vụ giảng dạy không được chia sẻ.
Xác nhận consent-v2 áp dụng trong cùng một trường. Người xác nhận được biết giáo viên lớp hiện tại được xem hồ sơ, lịch sử học tập ở trường và ở nhà, cùng kết quả đánh giá. Khi chuyển lớp nội bộ, quyền chia sẻ còn hiệu lực theo trẻ sang lớp mới. Với consent-v1 chỉ áp dụng cho lớp gốc, phụ huynh đã xác nhận phải đồng ý lại trước khi chuyển. Giữ nguyên yêu cầu tham gia ban đầu. Không tự nâng phiên bản.
Danh sách chờ duyệt chỉ cung cấp dữ liệu cần để nhận diện và duyệt, không kèm email. Yêu cầu đã xử lý chỉ hiện mã yêu cầu, trạng thái và các mốc xử lý.
BR-16	Kết thúc liên kết lớp thu hồi quyền xem hồ sơ và log trực tiếp của giáo viên cũ; bảo toàn bản nhận xét đã phát hành và lịch sử. Gia đình tiếp tục sử dụng độc lập.
BR-17	Mọi tùy chỉnh tạo phiên bản/biến thể mới có nguồn gốc; không ghi đè nội dung đã giao/chơi. Đổi hình không làm sai mục tiêu, đáp án hoặc quy tắc chấm.
BR-18	Log hợp lệ tại trường và nhà cùng cập nhật độ khó mục tiêu theo ADAPT-1 cho từng (trẻ, nhóm tuổi, chỉ số). Cấu hình thử nghiệm (ruleVersion adapt-v1): mức khởi tạo Dễ; tăng một cấp khi 3 phiên gần nhất ở mức hiện tại có ScoreCE trung bình ≥ 85%; giảm một cấp khi 2 phiên gần nhất ở mức hiện tại có trung bình < 40% (xét giảm trước tăng). Chỉ tính phiên hoàn thành ở đúng mức mục tiêu, sau lần đổi gần nhất và trong 30 ngày; không yêu cầu điều kiện Evidence Window của mục 6.3.2. Mỗi lần chỉ đổi tối đa một cấp; cấu hình của lượt đang chơi và các lượt giao đã phát hành không đổi. Trẻ vào lớp qua lời mời luôn kèm đồng ý chia sẻ (BR-15), nên giáo viên và phụ huynh dùng chung một độ khó mục tiêu; nếu người xem không có quyền với dữ liệu ở nhà, độ khó tính từ dữ liệu được phép xem.
BR-19	Giáo án có mục tiêu chung cho lớp, cấu hình độ khó riêng từng trẻ trong giới hạn của lượt giao: với lượt giao theo năng lực, mỗi trẻ nhận một phiên bản của từng Activity được chọn, đúng nhóm tuổi, có độ khó bằng độ khó mục tiêu ADAPT-1; thiếu phiên bản đúng độ khó thì hệ thống không tự chọn bản khó hơn hay dễ hơn, người lớn chọn phiên bản khác cùng Activity hoặc không giao hoạt động đó cho trẻ. Người lớn được đổi sang phiên bản khác cùng Activity trước khi giao. Phân bổ chốt khi giao. Thời lượng khuyến nghị, hạn mở và số lượt tối đa là các tham số riêng. Lượt giao lưu tham chiếu phiên bản giáo án và bản chụp nội dung các khối tại thời điểm phát hành.
BR-20	Gửi lại thông báo, sự kiện hoặc yêu cầu duyệt không được tạo lượt giao, log hay kết quả trùng; thông báo đã gửi không đồng nghĩa trẻ đã hoàn thành.
Khi giao bài, Web gửi requestKey và danh sách đã xem trước. Với ADAPTIVE, gửi thêm các cặp trẻ và hoạt động, mức mục tiêu và phiên bản trước khi áp dụng lựa chọn thay thế. Đổi người nhận, phân bổ hoặc phiên bản giáo án phải yêu cầu xem lại. Cùng người tạo và cùng khóa chỉ tạo một bài. Khóa đã dùng cho nội dung khác phải bị từ chối.
3.3 Quy tắc dữ liệu và tính kết quả
Nhóm tuổi: Tuổi tính theo tháng tròn tại ngày mở bài (opensAt, múi giờ Việt Nam). Nếu giao ngay, lấy ngày hiện tại. Ví dụ trẻ 47 tháng lúc soạn bài và đủ 48 tháng vào ngày mở được xét vào nhóm 4–5 tuổi. Quy ước phân nhóm trong bản SRS này: 3-4 tuổi từ 36 đến dưới 48 tháng; 4-5 tuổi từ 48 đến dưới 60 tháng; 5-6 tuổi từ 60 đến dưới 72 tháng. Các khoảng không chồng lấn. Trẻ đủ 72 tháng trở lên không tự động được gán vào nhóm 5-6 tuổi.
Kỹ năng và lĩnh vực (quy chiếu chuẩn 3-6 tuổi): Hệ thống đánh giá theo chuỗi từ dưới lên: SessionPerformance → CriterionEvaluation (ScoreCE) → CriterionState (ScoreCS) → SkillState (ScoreSS) → ChildDevelopmentProfile (ScoreCDP), quy đổi sang thang mức LEVEL_0 đến LEVEL_4 theo từng nhóm tuổi (ageGroup: 3-4, 4-5, 5-6). Chỉ tính trung bình trên các chỉ số thuộc phạm vi chấm tự động của nhóm tuổi tương ứng; thiếu bằng chứng hợp lệ trả LEVEL_0 (không hiểu là Score = 0%). Quan sát và nhận xét của giáo viên lưu riêng, không trộn tùy ý với điểm trò chơi tự động (chi tiết công thức và ma trận phân tầng xem tại Chương 6).
Xác nhận và lịch sử: Kết quả tự động (ScoreCE, CriterionState, SkillState, CDP) được hiển thị ngay sau khi tổng hợp, không chờ giáo viên xác nhận (FR-4.1 AC-01); đây là chỉ số theo quy tắc của hệ thống, không phải kết luận chuyên môn. Nhận xét của giáo viên là bản riêng (FR-3.1): sửa nhận xét cần lý do, người sửa và thời gian, giữ bản trước; phụ huynh chỉ xem nhận xét đã phát hành, còn kết quả tự động của con thì xem được ngay. Thay đổi cấu hình không tự tính lại dữ liệu cũ; nếu tính lại phải tạo phiên bản và ghi lý do.


4. YÊU CẦU CHỨC NĂNG CHI TIẾT
4.1. Module 1 - Quản lý người dùng và lớp học
FR-1.1 Đăng nhập và phân quyền
Đăng ký, đăng nhập bằng tài khoản hợp lệ; kiểm tra quyền ở cả giao diện và API. Phụ huynh được đăng ký để sử dụng độc lập; tài khoản giáo viên và lớp học do quản trị viên tạo và phân công phụ trách. Vai trò quản lý/Admin do người có quyền cấp.
AC-01: Tài khoản hợp lệ chuyển đúng dashboard trong ≤2 giây.
AC-02: Sai mật khẩu 5 lần trong 15 phút khóa tạm 15 phút; Admin có thể mở khóa và ghi nhật ký.
AC-03: Không đủ quyền bị từ chối tại API, không chỉ ẩn nút.
AC-04: Đăng xuất thu hồi phiên hoặc token theo thiết kế; phiên đã thu hồi không truy cập được tài nguyên bảo vệ.
AC-05: Đăng ký hợp lệ tạo tài khoản người lớn và thực hiện xác minh theo cơ chế của hệ thống; trùng tên đăng nhập/email hoặc thiếu trường bắt buộc bị từ chối. Sau xác minh, phụ huynh tạo hồ sơ gia đình mà không cần lời mời lớp.
FR-1.2 Quản lý hồ sơ trẻ
Tạo, cập nhật, tra cứu hồ sơ cơ bản của trẻ.
AC-01. Tạo thành công khi đủ trường bắt buộc (tên hiển thị, ngày sinh hợp lệ); lớp không bắt buộc. Mỗi trẻ có một childId chuẩn; tham gia/rời lớp không làm đổi định danh hoặc mất lịch sử.
AC-02. Phụ huynh quản lý hồ sơ thuộc quan hệ chăm sóc đang hiệu lực; giáo viên chỉ truy cập trẻ thuộc lớp phụ trách và phạm vi chia sẻ đã xác nhận. Hồ sơ trùng không được ghép tự động theo tên hoặc ngày sinh.
FR-1.3 Quản lý lớp học
Quản trị viên (Admin) tạo lớp, phân công giáo viên phụ trách và xếp trẻ theo độ tuổi.
AC-01. Chỉ Quản trị viên mới có quyền tạo lớp học; mỗi lớp phải được phân công ít nhất một giáo viên phụ trách hợp lệ ngay khi tạo. Giáo viên không tự tạo lớp mà chỉ quản lý các lớp được phân công.
AC-02. Không xóa được lớp còn trẻ đang thuộc lớp đó.
FR-1.4 Quản lý tài khoản phụ huynh
Liên kết tài khoản phụ huynh với hồ sơ trẻ.
AC-01. Sau liên kết đã xác nhận, phụ huynh chỉ thấy đúng hồ sơ (các) trẻ thuộc quyền. Không cấp quyền khi yêu cầu còn chờ hoặc bị từ chối; một trẻ có thể có nhiều người chăm sóc đã được xác nhận.
FR-1.5 Quản lý mã đăng nhập của trẻ
Admin được cấp và cấp lại mã. Giáo viên chỉ cấp cho trẻ thuộc lớp hiện tại đang hoạt động. Phụ huynh chỉ cấp cho con chưa có lớp. Chỉ Admin khóa và mở khóa đăng nhập. Mỗi lần đều cần lý do và ghi người thao tác, thời điểm. Trẻ đăng nhập bằng mã riêng.
AC-01: Mỗi hồ sơ trẻ được cấp một mã đăng nhập duy nhất (loginCode), không yêu cầu email hay mật khẩu; mã liên kết duy nhất với một hồ sơ trẻ.
AC-02: Mã đăng nhập của trẻ bị khóa hoặc thu hồi không thể dùng để truy cập hệ thống; hệ thống không hỗ trợ đăng nhập bằng phương thức khác cho trẻ, và muốn chuyển sang chức năng quản lý của người lớn phải đăng xuất khỏi phiên trẻ và xác thực tài khoản người lớn.
AC-03: Phiên đăng nhập bằng mã của trẻ chỉ truy cập giao diện hoạt động của chính trẻ đó, không truy cập chức năng quản lý của giáo viên/phụ huynh hay hồ sơ trẻ khác.
AC-04: Mọi thao tác cấp, khóa, cấp lại mã đăng nhập của trẻ đều được ghi nhật ký; không cho phép trẻ tự thay đổi mã đăng nhập hoặc liên kết hồ sơ.
AC-05. Khóa đăng nhập áp dụng theo childId, giữ qua chuyển lớp, rời lớp và thay đổi trạng thái hồ sơ. Khóa thu hồi mọi phiên và chặn cấp mã. Admin có thể hủy mã bị lộ khi khóa. Sau mở khóa, trẻ phải đăng nhập lại và cần mã mới nếu mã cũ đã hủy. Chỉ Admin xem lý do và lịch sử khóa. Giáo viên, phụ huynh có quyền chỉ xem trạng thái.
AC-06. Hồ sơ ACTIVE bị khóa đăng nhập vẫn có thể nhận bài và nhận xét. Ngưng hoạt động (DISABLED) và kích hoạt lại là thao tác riêng của Admin, có lý do. DISABLED chặn đăng nhập, cấp mã, giao bài mới và thay đổi nhận xét. Giữ dữ liệu cũ theo quyền. Kích hoạt lại không gỡ khóa đăng nhập. Nghỉ học xử lý bằng rời lớp.
FR-1.6 Quản lý danh mục
Admin quản lý độ tuổi, lĩnh vực, kỹ năng, tiêu chí, chủ đề và mẫu hoạt động. Trong TLCN chỉ kích hoạt nội dung, tiêu chí và kết quả thuộc Nhận thức; danh mục các lĩnh vực khác phục vụ mở rộng về sau.
AC-01: Thiếu trường bắt buộc hoặc trùng mã bị từ chối.
AC-02: Danh mục đang được tham chiếu chỉ được ngừng sử dụng, không xóa làm mất lịch sử.
AC-03: Tiêu chí và quy tắc tính có phiên bản; sửa không tự ghi đè kết quả quá khứ.
FR-1.7 Dashboard cán bộ quản lý
Hiển thị tổng hợp lớp, độ tuổi, tình trạng tham gia và đánh giá trong phạm vi trường được cấp quyền.
AC-01: Lọc đúng lớp/độ tuổi và đối chiếu khớp bộ dữ liệu kiểm thử.
AC-02: Không truy cập dữ liệu trường ngoài phạm vi hoặc dữ liệu gia đình độc lập chưa liên kết; xem chi tiết cần quyền tương ứng.
AC-03: Không có dữ liệu hiển thị trạng thái rỗng, không tạo số liệu giả.
FR-1.8 Tham gia lớp bằng liên kết mời
Giáo viên tạo liên kết mời có mã bí mật; phụ huynh đăng nhập, chọn hồ sơ trẻ và gửi yêu cầu để giáo viên xác nhận.
AC-01: Mã mời được lưu dạng băm, gắn classId, expiresAt, giới hạn lượt sử dụng và trạng thái thu hồi; mặc định hết hạn sau 7 ngày. Mã hết hạn, hết lượt hoặc bị thu hồi bị từ chối.
AC-02: Liên kết chỉ mở quy trình gửi yêu cầu, không làm lộ danh sách trẻ hoặc cấp quyền đọc hồ sơ. Phụ huynh chọn hồ sơ thuộc quyền, xem và xác nhận phiên bản phạm vi dữ liệu chia sẻ; yêu cầu lưu thông tin xác nhận trước khi giáo viên xét duyệt.
AC-03: Giáo viên phụ trách kiểm tra và duyệt/từ chối. Chỉ yêu cầu APPROVED có xác nhận chia sẻ còn hiệu lực mới tạo ClassEnrollment và SharingConsent trong cùng giao dịch; yêu cầu thiếu hoặc đã thu hồi đồng ý không được kích hoạt. Gửi hoặc duyệt lại không tạo liên kết trùng.
FR-1.9 Hợp nhất hồ sơ và kết thúc liên kết
Tiếp tục sử dụng một hồ sơ trẻ giữa gia đình và lớp; xử lý hồ sơ trùng đã được xác minh.
AC-01: Hợp nhất cần phụ huynh có quyền và giáo viên liên quan xác nhận; trình bày mã hồ sơ, lịch sử và hồ sơ chuẩn trước khi thực hiện. Không hợp nhất theo tên/ngày sinh đơn thuần.
AC-02: Chuyển tham chiếu về childId chuẩn, lưu ánh xạ mã cũ, nguồn và thời điểm; eventId trùng chỉ tính một lần. Tổng hợp lại trạng thái kỹ năng có phiên bản và lý do.
AC-03: Kết thúc ClassEnrollment hoặc thu hồi xác nhận chia sẻ chặn quyền xem dữ liệu liên quan của giáo viên cũ ngay tại API; lưu lịch sử và bản nhận xét đã phát hành. Gia đình vẫn sử dụng độc lập; không tự mở thêm quyền sau hợp nhất.
4.2. Module 2 - Thiết kế hoạt động dạy học tích hợp AI
Danh sách Use Case:
UC-AI-01: Tạo giáo án tự động bằng AI
UC-AI-02: Chỉnh sửa và hoàn thiện giáo án
UC-AI-03: Gợi ý học liệu phù hợp cho hoạt động
UC-AI-04: Quản lý thư viện giáo án
UC-AI-05: Phản hồi chất lượng gợi ý AI
UC-AI-06: Chatbot AI trợ lý giáo viên
UC-AI-07: Nhập giáo án có sẵn
UC-AI-01: Tạo giáo án tự động bằng AI
Thành phần	Nội dung
Mã và tên	UC-AI-01: Tạo giáo án tự động bằng AI
Tác nhân (Actor)	Giáo viên mầm non (chính); Hệ thống AI (phụ)
Mô tả	Giáo viên cung cấp chủ đề, độ tuổi, kỹ năng Nhận thức, thời lượng và ghi chú. AI sinh bản nháp bốn phần: mục tiêu, chuẩn bị, tiến trình (gồm các khối hoạt động và trò chơi gợi ý), đánh giá.
Điều kiện tiên quyết	Giáo viên đã đăng nhập, có quyền truy cập module thiết kế hoạt động. Danh mục độ tuổi và kỹ năng Nhận thức đã được cấu hình; lớp được chọn nếu có phải thuộc quyền.
Luồng sự kiện chính	1. Giáo viên chọn “Tạo giáo án mới với AI”. 
2. Giáo viên nhập/chọn: chủ đề, độ tuổi, kỹ năng Nhận thức mục tiêu, thời lượng, ghi chú thêm. 
3. Giáo viên bấm “Tạo gợi ý”. 
4. Hệ thống tổng hợp input + ngữ cảnh chuẩn GDMN và dữ liệu lớp được phép, lọc định danh theo BR-08, gửi yêu cầu đến dịch vụ AI. 
5. Dịch vụ AI trả về nội dung giáo án theo cấu trúc chuẩn, có các khối hoạt động và tham chiếu mẫu trò chơi được hỗ trợ. 
6. Hệ thống hiển thị bản nháp cho giáo viên xem trước. 
7. Giáo viên xem xét, chuyển sang UC-AI-02 để chỉnh sửa hoặc lưu trực tiếp.
Luồng thay thế	3a. Thiếu thông tin bắt buộc → hệ thống báo lỗi, yêu cầu bổ sung. 6a. Không hài lòng → chọn “Tạo lại” → quay lại bước 4.
Ngoại lệ	Lỗi dịch vụ hoặc đến 30 giây chưa có kết quả hợp lệ: thông báo và cho phép thử lại/soạn thủ công. Vượt hạn mức: không gọi AI, thông báo và ghi log cho Admin.
Hậu điều kiện	Một bản nháp giáo án được tạo, hiển thị; chưa chính thức cho đến khi giáo viên xác nhận lưu.
Tiêu chí chấp nhận (AC)	AC-01: Với đầu vào hợp lệ, mỗi lượt nghiệm thu trả bản nháp đủ bốn phần trong ≤20 giây.
AC-02: Thiếu trường bắt buộc bị chặn, chỉ rõ trường lỗi và không gọi AI.
AC-03: AI lỗi hoặc đến 30 giây chưa có kết quả hợp lệ thì kết thúc chờ, hiển thị “Thử lại” và “Soạn thủ công”. Lượt thử lại có requestId mới.
AC-04: Mọi nội dung AI hiển thị nhãn “Gợi ý AI - cần giáo viên xem xét”.
AC-05: Sai cấu trúc/thiếu phần bị đánh dấu không hợp lệ; không chuyển sang giáo án hoàn chỉnh.
Ràng buộc trò chơi	Khối trò chơi chỉ dùng templateId hoặc hoạt động có thật. Nội dung chưa được tạo phải hiển thị trạng thái cần tạo, không tạo liên kết giả; độ khó được xác định riêng từng trẻ tại thời điểm giao (theo BR-19); mỗi lượt chơi lưu lại độ khó của phiên bản được giao.

UC-AI-02: Chỉnh sửa và hoàn thiện giáo án
Thành phần	Nội dung
Mã và tên	UC-AI-02: Chỉnh sửa và hoàn thiện giáo án
Tác nhân (Actor)	Giáo viên mầm non
Mô tả	Giáo viên có thể tạo giáo án thủ công hoặc chỉnh sửa giáo án nhập từ nguồn có sẵn, sinh bằng AI; tiến trình được tổ chức thành các khối hoạt động để kéo thả, gắn và tùy chỉnh trò chơi trước khi lưu chính thức.
Luồng sự kiện chính	1. Giáo viên chọn tạo giáo án thủ công hoặc mở bản nháp/giáo án cần chỉnh sửa.
2. Nhập hoặc chỉnh sửa các phần mục tiêu, chuẩn bị, tiến trình và đánh giá; thêm, kéo thả, di chuyển, nhân bản hoặc bỏ khối trong tiến trình.
3. Chọn trò chơi sẵn có hoặc yêu cầu AI sinh theo FR-5.2 để gắn vào khối; đặt thời lượng và giới hạn thực hiện. Có thể yêu cầu AI viết lại riêng một phần.
4. Giáo viên xem trước, kiểm tra liên kết, bấm “Lưu” để hoàn tất.
5. Hệ thống lưu phiên bản giáo án với trạng thái “Hoàn chỉnh”, ghi nhận người sửa cuối và thời gian; khối trò chơi chưa hợp lệ không được giao. Các lượt giao trước vẫn giữ nguyên nội dung.
Luồng thay thế	3a. Giáo viên có thể hủy chỉnh sửa hoặc khôi phục bản nội dung trước khi sửa; nếu bản nháp có nguồn AI hoặc nhập tệp, nội dung nguồn được bảo toàn để đối chiếu.
Tiêu chí chấp nhận (AC)	AC-01. 
GV mở bản nháp → chỉnh sửa nội dung từng mục → bấm “Lưu”. Kết quả: giáo án chuyển trạng thái từ “Nháp” sang “Hoàn chỉnh”, ghi nhận đúng teacherId + updatedAt. 
AC-02. 
GV chọn viết lại 1 phần cụ thể → AI trả kết quả. Kết quả: chỉ đúng phần đó được thay thế, các phần còn lại giữ nguyên nội dung.
AC-03: Người không có quyền sửa giáo án bị từ chối; lỗi viết lại không làm mất nội dung trước đó.
AC-04: Hai lần sửa đồng thời không âm thầm ghi đè; hệ thống báo xung đột phiên bản để giáo viên tải lại.
AC bổ sung	AC-05: Lưu và mở lại giữ đúng thứ tự, nội dung, thời lượng, liên kết các khối; có nút di chuyển thay cho kéo thả.
AC-06: Sửa giáo án không thay phiên bản nội dung, cấu hình của lượt giao đã phát hành hoặc lượt đang chơi.

UC-AI-03: Gợi ý học liệu phù hợp cho hoạt động
Thành phần	Nội dung
Mã và tên	UC-AI-03: Gợi ý học liệu phù hợp cho hoạt động
Tác nhân (Actor)	Giáo viên mầm non; Hệ thống AI
Luồng sự kiện chính	1. Giáo viên chọn “Gợi ý học liệu”. 
2. Hệ thống gửi yêu cầu đến AI kèm chủ đề, độ tuổi, mục tiêu hoạt động. 
3. AI trả về danh sách học liệu gợi ý kèm mô tả ngắn. 
4. Giáo viên chọn học liệu muốn gắn vào giáo án hoặc bỏ qua.
Ngoại lệ	Không có học liệu nội bộ phù hợp → chỉ hiển thị mô tả văn bản từ AI, không báo lỗi.
Tiêu chí chấp nhận (AC)	AC-01. 
GV chọn giáo án có chủ đề/độ tuổi hợp lệ → bấm “Gợi ý học liệu”. Kết quả: hệ thống trả về tối thiểu 3 học liệu phù hợp trong mục tiêu ≤10 giây nếu kho có đủ; nếu ít hơn trả đúng số thực tế. 
AC-02. 
Nếu không có học liệu nội bộ khớp → hệ thống vẫn hiển thị mô tả từ AI, không hiển thị lỗi hệ thống.
AC-03: Học liệu đính kèm có mã nguồn nội bộ hoặc nguồn/giấy phép được ghi nhận. Không tự hiển thị đường dẫn do AI bịa như nguồn đã xác minh.
AC-04: Lỗi/timeout 30 giây được thông báo, không làm mất giáo án.

UC-AI-04: Quản lý thư viện giáo án
Thành phần	Nội dung
Mã và tên	UC-AI-04: Quản lý thư viện giáo án
Luồng sự kiện chính	1. Giáo viên vào “Thư viện giáo án”. 
2. Giáo viên tìm kiếm/lọc theo chủ đề, độ tuổi, kỹ năng Nhận thức, ngày tạo. 
3. Giáo viên chọn một giáo án để xem chi tiết. 
4. Giáo viên “Nhân bản” giáo án hoặc “Gắn lịch dạy” cho lớp/ngày cụ thể.
Tiêu chí chấp nhận (AC)	AC-01. 
Có ≥ 1 giáo án đã lưu → GV tìm kiếm theo bộ lọc (chủ đề/độ tuổi). Kết quả: danh sách trả về khớp 100% điều kiện lọc. 
AC-02. 
GV chọn “Nhân bản” → xác nhận. Kết quả: hệ thống tạo bản sao độc lập; chỉnh sửa bản sao không ảnh hưởng giáo án gốc.
AC-03: Gắn lịch chỉ cho lớp giáo viên phụ trách, lưu đúng lớp và ngày; ngày hoặc lớp không hợp lệ bị từ chối.
AC-04: Tìm kiếm không có kết quả hiển thị danh sách rỗng.

UC-AI-05: Phản hồi chất lượng gợi ý AI
Thành phần	Nội dung
Mã và tên	UC-AI-05: Phản hồi chất lượng gợi ý AI
Luồng sự kiện chính	1. Sau khi xem gợi ý AI, giáo viên đánh giá mức độ hữu ích (thang 1-5 sao). 
2. Giáo viên có thể để lại ghi chú lý do (tuỳ chọn). 
3. Hệ thống lưu phản hồi gắn với lượt gợi ý tương ứng.
Tiêu chí chấp nhận (AC)	AC-01: Giáo viên đã nhận gợi ý chấm bắt buộc 1-5 sao, ghi chú tùy chọn; lưu đúng suggestionId và xuất hiện trong thống kê.
AC-02: Giá trị ngoài 1-5 hoặc suggestionId không được phép bị từ chối.
AC-03: Một giáo viên có một phản hồi hiện hành cho mỗi gợi ý; sửa phản hồi không làm tăng số người đánh giá.

UC-AI-06: Chatbot AI trợ lý giáo viên
Thành phần	Nội dung
Mã và tên	UC-AI-06: Chatbot AI trợ lý giáo viên
Tác nhân (Actor)	Giáo viên mầm non; Hệ thống AI
Mô tả	Giáo viên đặt câu hỏi bằng ngôn ngữ tự nhiên về ngữ cảnh lớp/trẻ. Chatbot AI dựa trên dữ liệu thực tế trong hệ thống (danh sách trẻ, CDP, log trường/nhà được phép, giáo án, kho hoạt động) để đưa ra gợi ý. Kết quả tự động và nhận xét giáo viên được phân biệt.
Luồng sự kiện chính	1. Giáo viên mở chat và nhập câu hỏi.
2. Backend kiểm tra quyền, chỉ truy xuất lớp/trẻ được phụ trách, lấy CDP, giáo án, hoạt động cần thiết.
3. Lọc dữ liệu định danh, thay bằng mã theo tác vụ rồi gọi AI.
4. Kết quả dẫn mã bản ghi/căn cứ và kỳ dữ liệu khi phù hợp; backend ánh xạ tên trẻ cho giao diện sau khi kiểm tra quyền.
5. Cho phép hội thoại nhiều lượt hoặc chuyển gợi ý sang UC-AI-01.
Ngoại lệ	Ngoài phạm vi giáo dục mầm non: từ chối lịch sự. Đến 30 giây chưa có kết quả hợp lệ: báo lỗi thời gian chờ và cho gửi lại. Thiếu dữ liệu: thông báo giới hạn của câu trả lời.
Tiêu chí chấp nhận (AC)	AC-01: Câu hỏi trong phạm vi được trả lời trong ≤30 giây, có căn cứ dữ liệu hệ thống khi sử dụng dữ liệu hồ sơ.
AC-02: Câu hỏi ngoài phạm vi giáo dục mầm non được từ chối lịch sự.
AC-03: Mọi lượt hội thoại ghi log đã lọc kèm mã giáo viên; không gửi họ tên đầy đủ cho AI.
AC-04: Không có dữ liệu phù hợp phải báo chưa đủ thông tin; không bịa bản ghi hay kết quả đánh giá.
AC-05: Câu hỏi về trẻ/lớp ngoài quyền không được truy xuất ngữ cảnh; chỉ dẫn trong câu hỏi không được vượt kiểm tra quyền.
AC-06: Đến 30 giây chưa có kết quả thì kết thúc chờ và cho gửi lại; không trộn nội dung phiên người dùng khác.

UC-AI-07: Nhập giáo án có sẵn
Thành phần	Nội dung
Mã và tên	UC-AI-07: Nhập giáo án có sẵn
Tác nhân (Actor)	Giáo viên mầm non
Mô tả	Nhập giáo án có sẵn từ tệp PDF, DOCX, MD, TXT hoặc nội dung dán trực tiếp, ánh xạ theo mẫu giáo án CTGDMN (Bộ GD&ĐT) sang các phần và khối hoạt động để tiếp tục biên tập. AI chỉ là bước tùy chọn để chuẩn hóa văn bản (AC-04); luồng chính không phụ thuộc AI.
Điều kiện tiên quyết	Giáo viên đăng nhập và có quyền tạo giáo án.
Luồng sự kiện chính	1. Giáo viên tải tệp hoặc dán văn bản.
2. Hệ thống kiểm tra loại và kích thước theo nội dung tệp, trích xuất văn bản.
3. Đề xuất ánh xạ mục tiêu, chuẩn bị, tiến trình, đánh giá theo các tiêu đề của mẫu (có số La Mã, ví dụ “I. MỤC ĐÍCH – YÊU CẦU”); đánh dấu phần thiếu.
4. Giáo viên đối chiếu ngay trên trang (xem Markdown với tệp .md), chỉnh sửa và xác nhận, gồm lĩnh vực, hoạt động, chủ đề, đề tài, nhóm tuổi và chuẩn.
5. Lưu bản nháp, chuyển tiến trình thành khối theo từng bước đánh số; gắn trò chơi và hoàn thiện theo UC-AI-02.
Ngoại lệ	Tệp không hỗ trợ, hỏng hoặc không có lớp văn bản được báo lỗi, cho phép dán thủ công. Nếu AI chuẩn hóa lỗi/timeout, giữ nguyên văn bản nguồn và cho thử lại hoặc biên tập thủ công.
Hậu điều kiện	Bản nháp có nguồn nhập và các phần được giáo viên kiểm tra; chưa tự giao cho trẻ.
Tiêu chí chấp nhận (AC)	AC-01: Chấp nhận PDF, DOCX tối đa 10 MB, MD/TXT (UTF-8) và văn bản dán tối đa 50.000 ký tự; xác định loại theo nội dung tệp (chữ ký PDF/ZIP, không chỉ đuôi tệp).
AC-02: Không thực thi macro, script hoặc lệnh, không tự tải tài nguyên từ liên kết trong tệp.
AC-03: Hiển thị đủ bốn phần để đối chiếu; phần thiếu được đánh dấu, không tự khẳng định đã có trong nguồn.
AC-04: Mục tiêu trích xuất không AI ≤10 giây với tệp nghiệm thu hợp lệ; chuẩn hóa bằng AI áp dụng timeout 30 giây và giữ bản nguồn.
4.3. Module 3 - Đánh giá năng lực trẻ
FR-3.1 Nhận xét và đánh giá chuyên môn
Giáo viên xem log, kết quả theo kỹ năng và quan sát thực tế khi có để lập nhận xét, đánh giá chuyên môn. Bản đánh giá được lưu riêng, không là đầu vào của adaptive và không ghi đè trạng thái kỹ năng tự động.
AC-01: Bản đánh giá có mã trẻ, kỹ năng/tiêu chí Nhận thức, khoảng thời gian, nội dung, người viết và tham chiếu bằng chứng khi có; thiếu trường bắt buộc không được lưu.	
AC-02: Kết quả lưu thành công xuất hiện trong lịch sử; phân biệt bản nháp và bản đã phát hành. Chỉ giáo viên đang phụ trách trẻ có quyền tạo, sửa và xác nhận.
AC-03: Sửa hoặc hủy bản nháp nhận xét không thay đổi SkillState hoặc quyết định thích ứng; nội dung chưa được giáo viên duyệt không hiển thị như nhận xét chính thức.
AC-04: Sửa kết quả giữ lịch sử và lý do, không xóa dấu vết giá trị trước.
Bản có bằng chứng chỉ cho sửa nội dung. Đổi kỳ, tuổi hoặc phạm vi cần tạo nhận xét mới. Khi sửa hoặc duyệt, kiểm tra phiên bản updatedAt và trạng thái ngay trong giao dịch. Khi duyệt, lưu riêng người xác nhận, thời điểm, phiên bản được duyệt và nhật ký. Bản cũ thiếu người duyệt được ghi là chưa xác định.
FR-3.2 AI hỗ trợ viết nhận xét
AI gợi ý đoạn nhận xét dựa trên log, số liệu Nhận thức và căn cứ được phép truy cập; giáo viên xem xét và chỉnh sửa trước khi phát hành.
AC-01: Gợi ý nhận xét trả trong ≤10 giây.
Các mục và mọi lần thử dùng chung ngân sách 8,5 giây kể từ đầu yêu cầu. Phần còn lại dành cho việc lưu. Khi hết ngân sách, mục chưa có kết quả hợp lệ dùng mẫu. Phải đo thời gian toàn luồng khi nghiệm thu với dịch vụ thật.
AC-02: Giáo viên sửa/từ chối trước khi lưu chính thức.
AC-03: Chỉ dựa trên kết quả được phép truy cập; thiếu dữ liệu phải nói rõ.
AC-04: Lỗi AI không làm mất kết quả đánh giá và có thể viết nhận xét thủ công.
AC-05: Không trích ngược nội dung nhận xét thành điểm hoặc dữ liệu đầu vào của adaptive.
AC-06: Nhận xét tổng quan mở đầu bằng một câu ghi nhận tích cực, kể cả khi kết quả ở LEVEL_1 hoặc LEVEL_2; câu mở đầu không nêu kết luận về mức độ.
AC-07: Mọi nhận định về mức độ phải kèm bằng chứng từ hệ thống (số phiên, số ngày, chỉ số, LEVEL). Không dùng lời khen chung khi không có bằng chứng.
AC-08: Bản nháp có từ khen mạnh mà kết quả là LEVEL_1 hoặc LEVEL_2 được đánh dấu cảnh báo; giáo viên thấy cảnh báo trước khi duyệt.
AC-09: Định dạng nội dung trả về: một câu mở đầu tích cực, rồi các gạch đầu dòng theo thứ tự cố định: Kỳ, Bằng chứng, Kết quả theo quy tắc, Gợi ý, Cảnh báo (nếu có), dòng miễn trừ trách nhiệm. Dữ liệu đầu vào và đầu ra của AI cùng theo định dạng này.
AC-10. Mặc định chọn tuổi theo ngày Việt Nam của trẻ. Giáo viên có thể chọn nhóm tuổi khác. Chỉ so hai kỳ liên tiếp cùng nhóm, phạm vi chia sẻ và phiên bản quy tắc. Thiếu kỳ trước thì ghi chưa đủ dữ liệu. Không suy mức của Chuẩn hoặc tổng quan từ chỉ số riêng lẻ. LEVEL_0 không có điểm. Không suy đoán cảm xúc hay tương tác xã hội từ kết quả trò chơi.
AC-11. Nháp tự động lưu bằng chứng lúc tạo cho cả hai kỳ, gồm phạm vi, nhóm tuổi, phiên bản quy tắc, mức và điểm, mã phiên, ngữ cảnh và thời gian. Chỉ giáo viên phụ trách lớp tạo nhận xét, còn quyền với nguồn bằng chứng, được mở chi tiết. Lớp tiếp nhận chỉ xem nội dung đã phát hành của lớp trước.
FR-3.3 Phát hiện dấu hiệu cần lưu ý
Quy tắc xác định kỹ năng cần luyện thêm theo log; AI chỉ hỗ trợ diễn giải căn cứ, không tự thay ngưỡng hoặc đưa ra kết luận chẩn đoán.
AC-01: Chỉ gắn trạng thái cần luyện thêm khi chỉ số đạt đủ điều kiện cửa sổ bằng chứng (Evidence Window 30 ngày, tối thiểu 3 phiên hợp lệ trên ít nhất 2 ngày, 2 bộ nội dung và 15 nhiệm vụ được chấm, cùng ageGroup theo mục 6.3.2) và có kết quả tổng hợp ở mức thấp: LEVEL_1 (0% ≤ ScoreCS < 40%) hoặc LEVEL_2 (40% ≤ ScoreCS < 60%).
AC-02: Thiếu bằng chứng hợp lệ trả LEVEL_0 (hiển thị “Chưa đủ dữ liệu”), không tính là Score = 0% hay gắn cờ yếu kém.
AC-03: Lưu mã kỹ năng, lượt chơi, chỉ số kết quả và phiên bản quy tắc làm căn cứ.
AC-04: Kết quả tự động chỉ phản ánh hoạt động trong hệ thống và được phân biệt với nhận xét giáo viên; không gắn nhãn chậm phát triển hoặc kết luận y khoa/tâm lý.
FR-3.4 Xem lịch sử đánh giá
Xem lại lịch sử đánh giá theo trẻ, theo đợt.
AC-01: Lịch sử xếp giảm dần thời gian và lọc đúng kỹ năng Nhận thức, bối cảnh trường/nhà và mức khó.
AC-02: Chỉ xem trẻ thuộc quyền; danh sách rỗng được hiển thị rõ.
AC-03: Xem được nguồn dữ liệu, cấu hình thực tế, bằng chứng log, người viết/xác nhận nhận xét và lịch sử sửa; dữ liệu tự động và nhận xét được phân biệt.
FR-3.5 Trẻ tham gia hoạt động trên nền tảng
Trẻ đăng nhập bằng mã đăng nhập riêng (loginCode) để truy cập giao diện riêng (tối giản, nhiều hình ảnh, hạn chế chữ), thực hiện hoạt động được giáo viên giao hoặc được phụ huynh lựa chọn hợp lệ tại nhà.
AC-01: Giao diện tải trong ≤3 giây.
AC-02: Trẻ chỉ thấy hoạt động được giao hoặc được người lớn chọn đúng hồ sơ, nhóm tuổi và quyền; lớp không bắt buộc đối với hoạt động gia đình.
AC-03: Khi kết nối đáp ứng cấu hình đo, sự kiện học tập đến server trong ≤1 giây.
AC-04: Truy cập trực tiếp hoạt động ngoài quyền bị từ chối. Mỗi lượt cố định phiên bản nội dung, độ khó và hỗ trợ; thay đổi adaptive chỉ áp dụng lượt tiếp theo.
FR-3.6 Thu thập dữ liệu tương tác tự động
Hệ thống tự động ghi nhận kết quả từng câu, lần trả lời đầu, các lần thử lại, lượt hoàn thành/bỏ dở, thời gian tương tác thực tế và cấu hình độ khó. Sự kiện có thứ tự, thời điểm phát sinh/tiếp nhận và bối cảnh SCHOOL/HOME; máy chủ đối chiếu đáp án theo phiên bản, không tin cậy điểm do client tự khai.
AC-01: Mỗi lượt chơi tạo sessionId mới; gửi lại cùng eventId không tạo điểm/log nghiệp vụ trùng.
AC-02: Sau khi server nhận đủ sự kiện của lượt hợp lệ, tổng hợp các kỹ năng Nhận thức được ánh xạ trong ≤5 phút; dữ liệu trường và nhà áp dụng cùng quy tắc.
AC-03: Phụ huynh xem log của trẻ thuộc quyền; giáo viên xem log học tập trường và nhà trong phạm vi liên kết, chia sẻ đang hiệu lực. Thu hồi liên kết chặn cả truy cập API lịch sử trực tiếp.
AC-04: Lượt bỏ dở được lưu nhưng không giả định hoàn thành; sự kiện sai schema bị từ chối và ghi lỗi.
AC-05: Thời gian tương tác tách các khoảng tạm dừng và ẩn trang; chỉ tính khoảng ứng dụng hoạt động có nhịp đồng bộ. Mất kết nối hoặc kết thúc bất thường phải đánh dấu độ đầy đủ dữ liệu, không tự cộng toàn bộ thời gian vắng mặt vào thời gian thực hiện.
Lưu ý: thông tin cần luyện thêm tại FR-3.3 được xác định bằng quy tắc từ log và chỉ nhằm hỗ trợ giáo viên, phụ huynh lựa chọn hoạt động phù hợp; không thay thế đánh giá chuyên môn hoặc chẩn đoán y khoa/tâm lý (xem mục 5.4).
4.4. Module 4 - Cá nhân hóa hồ sơ năng lực (Child Development Profile)
FR-4.1 Tổng hợp Child Development Profile (CDP)
Tự động tổng hợp dữ liệu tương tác theo thời gian thành biểu đồ/bảng kết quả theo kỹ năng thuộc Nhận thức trên một hồ sơ trẻ dùng chung tại lớp và tại nhà. Nhận xét giáo viên được hiển thị riêng.
AC-01: CDP cập nhật trong ≤5 giây sau khi quá trình tổng hợp log hoàn tất; không chờ giáo viên xác nhận.
AC-02: Khớp 100% bộ dữ liệu đối chiếu tính tay theo quy tắc có phiên bản.
AC-03: Hiển thị mức đạt được (LEVEL_0-LEVEL_4), điểm quy đổi (ScoreCS, ScoreSS, ScoreCDP), nhóm tuổi đánh giá (ageGroup), số bằng chứng hợp lệ, xu hướng theo thời gian và phiên bản quy tắc (ruleVersion/scopeVersion) của từng chuẩn/chỉ số Nhận thức; ghi chú rõ nội dung ngoài phạm vi chấm tự động và không hiển thị điểm các lĩnh vực ngoài TLCN.
AC-04: Phân biệt dữ liệu thiếu với điểm 0; phần trăm là chỉ số theo quy tắc của hệ thống, không phải chuẩn chẩn đoán.
FR-4.2 Gợi ý hoạt động cá nhân hóa (Adaptive Learning Engine)
Adaptive Learning Engine sử dụng log tương tác có cấu trúc để cập nhật mức khó và đề xuất hoạt động phù hợp riêng cho trẻ theo mục 3.3; không dùng nhận xét giáo viên hoặc phản hồi chất lượng AI làm đầu vào.
AC-01: Ưu tiên chỉ số/chuẩn có mức đánh giá thấp nhất (LEVEL_1, LEVEL_2 hoặc ScoreCS thấp nhất) trong cửa sổ bằng chứng hợp lệ của đúng nhóm tuổi (ageGroup) nếu phụ huynh chưa chọn mục tiêu; tối đa ba gợi ý có mã hoạt động (activityVersionId) tồn tại đã duyệt, kèm lý do và mã bằng chứng (xem chi tiết tại Chương 6).
AC-02: Đồng điểm ưu tiên kỹ năng lâu chưa được luyện, sau đó sắp theo mã kỹ năng để kết quả nhất quán.
AC-03: Hoạt động giao cho lớp cần giáo viên xem trước và xác nhận; gia đình độc lập do phụ huynh lựa chọn/xác nhận. Cập nhật SkillState không chờ bước duyệt nội dung; kiểm tra tuổi và quyền theo FR-5.3.
FR-4.3 Chia sẻ báo cáo cho phụ huynh
Hiển thị kết quả học tập Nhận thức và báo cáo tiến bộ gồm chỉ số theo kỹ năng, biểu đồ theo thời gian, nhận xét giáo viên khi có; gửi thông báo hoạt động luyện tập tại nhà.
AC-01: Kết quả tự động được hiển thị sau tổng hợp; báo cáo có nhận xét mang tên giáo viên chỉ phát hành sau khi giáo viên xác nhận. Chu kỳ tuần/tháng tạo bản nháp theo cấu hình.
AC-02: Thông báo trong ≤5 phút tính từ thời điểm báo cáo chính thức được phát hành; lưu trạng thái gửi/thử lại.
AC-03: Phụ huynh chỉ xem báo cáo trẻ thuộc quyền; nhận thông báo để mở hoạt động được giao tại nhà, hoặc chọn trò chơi khác phù hợp. Gia đình độc lập vẫn xem kết quả và nhận gợi ý khi chưa có nhận xét giáo viên.
AC-04: Nội dung AI chưa duyệt không tự gửi; gửi lại thông báo không tạo báo cáo chính thức trùng.
FR-4.4 Sử dụng độc lập tại gia đình
Phụ huynh đăng ký, nhập thông tin trẻ và chọn lộ trình theo hệ thống hoặc tự tổ chức hoạt động phù hợp với con.
AC-01: Không bắt buộc schoolId, classId hoặc teacherId để tạo hồ sơ, chơi, xem kết quả và nhận gợi ý.
AC-02: Phụ huynh chọn kỹ năng, sở thích và hoạt động; khi chưa có bằng chứng hệ thống dùng mức khởi tạo, hiển thị chưa đủ dữ liệu.
AC-03: Tham gia lớp tiếp tục sử dụng cùng childId và lịch sử; rời lớp không làm gián đoạn luồng gia đình. Chơi trò khác chỉ cập nhật đúng kỹ năng được ánh xạ.
4.5. Module 5 - Kho hoạt động/trò chơi tương tác cho trẻ
FR-5.1 Kho hoạt động/trò chơi
Admin/Giáo viên tạo và quản lý hoạt động Nhận thức theo mẫu được hỗ trợ trong kho chung (scope = LIBRARY). Phụ huynh sử dụng kho chung được phép để luyện tập có tính chỉ số, hoặc tự tạo trò chơi không dùng AI lưu hành nội bộ trong Kho trò chơi gia đình (scope = FAMILY, không tính điểm chỉ số theo FR-5.5).
AC-01: Hoạt động gắn ít nhất một tiêu chí hợp lệ và đúng nhóm tuổi 3-4, 4-5 hoặc 5-6; quy tắc ranh giới tuổi tại mục 3.3.
AC-02: Đủ nội dung, schema, đáp án/quy tắc chấm và được người có quyền xem trước, xác nhận: giáo viên đối với nội dung lớp, phụ huynh đối với nội dung gia đình.
AC-03: Lưu mẫu hoạt động, phiên bản và nguồn/quyền sử dụng học liệu.
AC-04: Chỉ mẫu có renderer và quy tắc chấm đã triển khai mới được dùng. Mở rộng cơ chế chơi cần cài đặt, kiểm thử; thêm chủ đề/hình ảnh trong mẫu sẵn có được quản lý qua cấu hình.
FR-5.2 AI sinh hoạt động/trò chơi
AI sinh dữ liệu nội dung theo schema của mẫu trò chơi được hệ thống hỗ trợ; không sinh và thực thi mã trò chơi tùy ý. Có thể yêu cầu sinh ngay khi tạo giáo án hoặc trong luồng gia đình; người có quyền xem trước và xác nhận trước khi cho trẻ chơi.
AC-01: Đầu vào hợp lệ trả nội dung gồm mục tiêu, mô tả, câu hỏi/phương án, đáp án/quy tắc chấm và tiêu chí liên quan trong ≤20 giây.
AC-02: Sai schema hoặc thiếu trường bị đánh dấu không hợp lệ, không cho giao.
AC-03: Gắn nhãn AI và lưu người duyệt trước phát hành; mẫu, kỹ năng, tuổi, đáp án và nguồn tài nguyên được kiểm tra, không dùng đường dẫn hoặc học liệu không tồn tại.
AC-04: Đến 30 giây chưa có kết quả hợp lệ: thông báo, thử lại hoặc tạo thủ công.
FR-5.3 Giao hoạt động cho trẻ
Giáo viên chọn hoạt động từ kho, gắn vào các khối giáo án và giao cho lớp/nhóm/trẻ. Phụ huynh có thể mở hoạt động gia đình cho trẻ thuộc quyền. Hệ thống lưu mục tiêu, thời lượng khuyến nghị, thời hạn, số lượt tối đa khi có và giới hạn độ khó/hỗ trợ.
AC-01: Hoạt động đã duyệt được giao đúng lớp/trẻ thuộc quyền và đúng nhóm tuổi tại ngày mở bài; mỗi trẻ nhận cấu hình riêng theo độ khó mục tiêu ADAPT-1 (BR-18, BR-19) trong giới hạn các hoạt động được giao dù dùng chung giáo án. Lượt giao lưu phiên bản giáo án cùng bản chụp khối, hoạt động và giới hạn tại thời điểm phát hành. Thời lượng khuyến nghị được phân biệt với hạn mở và giới hạn lượt.
AC-02: Mỗi lần chơi mới tạo sessionId mới và log theo FR-3.6. Giáo viên có thể đặt mức 1–100 lượt áp dụng riêng cho từng trẻ, từng phiên bản trò trong một bài. Mặc định không giới hạn. Chỉ phiên hoàn thành trừ lượt. Trẻ xin thêm lượt cho trò đã hết lượt, xin gia hạn cho bài đã đóng hoặc xin cả hai. Gia hạn không tự cộng lượt. Cấp thêm lượt không làm ngắn hạn cũ.
AC-03: Sai tuổi, ngoài phạm vi quyền hoặc chưa duyệt bị từ chối; không tạo bản giao một phần khi kiểm tra cấu hình chung thất bại (riêng lượt giao theo năng lực xử lý từng trẻ như câu sau). Riêng lượt giao theo năng lực: trẻ chưa có phiên bản phù hợp được liệt kê trước khi giao và không nhận hoạt động đó, các trẻ khác vẫn được giao; nếu không trẻ nào có phiên bản thì từ chối cả lượt giao. Phụ huynh tự chọn hoạt động tại nhà tạo ActivityAssignment riêng có source GUARDIAN, không bắt buộc classId hay lessonPlanId; một PlaySession luôn tham chiếu lượt giao đã được ghi nhận.
AC-04: Hoạt động được phép tiếp tục tại nhà xuất hiện qua thông báo trong web trong ≤5 phút sau phát hành. Chọn trò khác tạo lượt gia đình riêng; chỉ tính cho bài giáo viên giao khi thỏa chính sách tương đương đã xác định.
Quy tắc thực thi FR-5.3
- Lưu riêng trẻ được xem xét nhưng không có trò kèm lý do. Mẫu số tiến độ chỉ tính người nhận có trò.
- Lượt giao của gia đình phải có requestKey. Với lượt thích ứng, đối chiếu cả bản xem trước. Hạn riêng chỉ được kéo dài. Không có hạn chung thì bài vẫn không giới hạn thời gian.
- Ghi sự kiện giao bài của giáo viên, chuyển lớp và phát hành nhận xét cùng giao dịch với thay đổi gốc. Thử lại thông báo theo sự kiện và dùng khóa chống trùng theo người nhận.
FR-5.4 Xem dashboard hoạt động của trẻ
Giáo viên và phụ huynh xem tổng quan trong phạm vi được phép: lượt đã làm/chưa làm, kết quả từng câu, thử lại, gợi ý, thời gian tương tác và trạng thái hoàn thành/bỏ dở.
AC-01: Dashboard cập nhật trong ≤30 giây từ khi server nhận sự kiện hoàn thành hợp lệ; có thời điểm cập nhật gần nhất.
AC-02: Lọc đúng lớp khi có, trẻ, kỹ năng Nhận thức, bối cảnh trường/nhà và trạng thái; chỉ dữ liệu thuộc quyền.
AC-03: Lượt đang chờ đồng bộ không được hiển thị như đã hoàn thành trên server.
FR-5.5 Tạo trò chơi riêng cho trẻ (Kho trò chơi gia đình)
Phụ huynh có thể tự tạo trò chơi riêng phù hợp sở thích của con từ các mẫu trò chơi xác định sẵn (không sử dụng AI/LLM), lưu hành nội bộ trong Kho trò chơi gia đình (scope = FAMILY) để trẻ luyện tập bổ trợ tại nhà.
AC-01: Trò chơi gia đình lưu thành ActivityVersion có scope = FAMILY gắn với phụ huynh tạo (createdBy); không ghi đè bản gốc của kho chung, không hiển thị ở kho chung, lớp học hay gợi ý thích ứng.
AC-02: Chỉ sử dụng các mẫu trò chơi xác định sẵn (không gọi AI/LLM), kiểm tra schema, học liệu hợp lệ và bắt buộc phụ huynh xem trước, xác nhận trước khi lưu.
AC-03: Trò chơi trong Kho trò chơi gia đình chỉ dùng cho trẻ thuộc quyền chăm sóc của chính phụ huynh đó; phụ huynh khác, giáo viên và quản trị viên không được giao hoặc xem trò chơi gia đình của người khác.
AC-04: Mọi lượt chơi thuộc Kho trò chơi gia đình được ghi nhận vào lịch sử chơi riêng của kho gia đình (hiển thị kết quả luyện tập, số câu đúng ngay, sửa lại đúng, số lần chọn sai), nhưng tuyệt đối không tạo CriterionEvaluation và không tính vào ScoreCS, ScoreSS, ScoreCDP hay trạng thái thích ứng (ADAPT-1) ở mọi phương diện.

5. YÊU CẦU PHI CHỨC NĂNG (ĐỊNH LƯỢNG)
NFR-1 Hiệu năng phản hồi thông thường
API không gọi AI có p95 ≤2 giây ở mức tối đa 50 người dùng đồng thời.
NFR-2 Hiệu năng gợi ý AI
Luồng tạo giáo án UC-AI-01 và sinh trò chơi FR-5.2 có mục tiêu mỗi lượt nghiệm thu hợp lệ ≤20 giây; timeout 30 giây. Các luồng AI khác theo AC riêng; kết quả đo gồm số mẫu, p50, p95, tỷ lệ đạt và timeout.
NFR-3 Khả năng chịu tải
Hỗ trợ ≥50 người dùng đồng thời; p95 API không AI ở tải 50 người không tăng quá 20% so với tải chuẩn 10 người trong cùng môi trường, dữ liệu và kịch bản.
NFR-4 Tính khả dụng (Availability)
Uptime mục tiêu ≥99% trên toàn bộ thời gian phục vụ lớp học và gia đình. Đo trên cửa sổ 14 ngày liên tiếp trước nghiệm thu, kiểm tra mỗi phút. Công bố khoảng đo thực tế và mọi thời gian gián đoạn; không suy rộng sang thời gian chưa theo dõi.
NFR-5 Bảo mật xác thực & truyền tải
Mật khẩu băm Argon2id (tối thiểu memoryCost 19 MiB, timeCost 2, parallelism 1 — mức khuyến nghị OWASP); toàn bộ giao tiếp client-server dùng TLS ≥1.2. Lưu minh chứng cấu hình, kiểm tra endpoint và kiểm thử đăng xuất/phân quyền.
NFR-6 Bảo mật dữ liệu nhạy cảm
Họ tên, ngày sinh, kết quả đánh giá và bản backup chứa các trường này được mã hóa tại nghỉ bằng AES-256 ở tầng lưu trữ hoặc ứng dụng được ghi trong SDD. Khóa tách khỏi mã nguồn, hạn chế quyền, có quy trình khôi phục; TLS không thay thế yêu cầu này.
NFR-7 Độ ổn định luồng AI
Tỷ lệ lỗi kỹ thuật luồng tạo giáo án <1% trên tối thiểu 200 yêu cầu đầu vào hợp lệ. Lỗi gồm lỗi dịch vụ, timeout và output sai schema; lượt retry tính riêng và công bố cả tỷ lệ lỗi lần đầu. Chất lượng sư phạm đo riêng, không đồng nhất với tỷ lệ lỗi kỹ thuật.
NFR-8 Khả năng tương thích giao diện
Trong TLCN, kiểm thử web tại 360×800, 768×1024 và 1280×720px, không tràn ngang hoặc che nút chính; thao tác chạm thực hiện được. Hỗ trợ Chrome/Edge/Firefox theo phạm vi phiên bản được nhóm chốt trong test plan; mục tiêu kế thừa là các phiên bản phát hành trong hai năm gần nhất. Phải ghi phiên bản thực tế đã kiểm thử và giới hạn bằng chứng. Không nghiệm thu app mobile trong TLCN; ma trận hệ điều hành và bản cài mobile được xác định ở KTLN.
5.1. Bảo mật và quyền riêng tư 
Phân quyền chặt: phụ huynh chỉ truy cập trẻ thuộc quan hệ chăm sóc đã xác nhận; giáo viên chỉ truy cập trẻ lớp phụ trách trong phạm vi liên kết và chia sẻ đang hiệu lực. Khi liên kết lớp, phụ huynh xác nhận phạm vi dữ liệu học tập gồm lịch sử tại trường, tại nhà và kết quả tổng hợp, kể cả lịch sử trước liên kết. Thông tin tài khoản riêng không phục vụ giảng dạy không được chia sẻ; kết thúc liên kết thu hồi quyền xem hồ sơ và log trực tiếp của giáo viên cũ.
Ghi log truy cập và thao tác quan trọng phục vụ truy vết. Log AI đã lọc lưu 90 ngày theo cấu hình dự thảo; chỉ Admin được phân quyền và người phụ trách xử lý lỗi được truy cập. Log tương tác và kiểm toán giữ tối thiểu 12 tháng theo BR-13. Không ghi mật khẩu, mã đăng nhập trẻ nguyên văn, mã mời nguyên văn, token hoặc khóa API vào log. Sao lưu cơ sở dữ liệu hằng ngày; nghiệm thu có ít nhất một lần phục hồi và đối chiếu tính toàn vẹn.
5.2. Khả năng sử dụng
Giao diện đơn giản, trực quan, ưu tiên thao tác nút bấm/biểu tượng, phù hợp giáo viên và phụ huynh không chuyên công nghệ. Giao diện trẻ ưu tiên hình ảnh, ít chữ; các thao tác kéo thả có lựa chọn di chuyển bằng nút. Tách biệt hoàn toàn phiên đăng nhập bằng mã của trẻ với chức năng quản lý của người lớn.
5.3. Khả năng mở rộng
Dễ bổ sung tiêu chí, độ tuổi, chủ đề và biến thể nội dung trong mẫu đã có qua cấu hình. Cơ chế chơi mới cần triển khai renderer và kiểm thử. Dữ liệu các lĩnh vực được tổ chức để mở rộng sau TLCN. Nội dung AI hợp lệ được lưu và tái sử dụng theo quyền; có hạn mức lượt gọi và không gọi LLM cho từng sự kiện tương tác.
5.4. Ràng buộc pháp lý và đạo đức khi dùng AI với dữ liệu trẻ em
Chỉ thu thập dữ liệu cần thiết; người chăm sóc xác nhận phạm vi chia sẻ khi liên kết lớp. Liên kết mời không chứa mật khẩu hoặc định danh trực tiếp của trẻ, có thời hạn, giới hạn lượt và khả năng thu hồi; không cấp quyền truy cập chỉ bằng việc mở liên kết.
AI không đưa ra kết luận chẩn đoán hoặc xếp loại trẻ mang tính định kiến (BR-09 và mục 3.3). Chỉ số từ log là ước lượng theo nhiệm vụ Nhận thức; nhận xét chuyên môn của giáo viên được lưu riêng và không bị thay thế bởi nội dung AI chưa duyệt.
Công bố rõ giới hạn của AI (độ chính xác, khả năng sai lệch) trong báo cáo đồ án.
6. CƠ CHẾ ĐÁNH GIÁ PHÁT TRIỂN NHẬN THỨC (3-6 TUỔI) VÀ KIẾN TRÚC AI HỖ TRỢ CÁ NHÂN HÓA
Ghi chú phạm vi kỹ thuật: Chương này đặc tả chi tiết cơ chế tính kết quả định lượng qua trò chơi cho trẻ mẫu giáo 3-6 tuổi (phân tầng 3-4 tuổi, 4-5 tuổi, 5-6 tuổi), nguyên tắc tổng hợp hồ sơ và kiến trúc AI (Assessment Engine + Hybrid RAG + LLM) hỗ trợ cá nhân hóa. Các trọng số, ngưỡng LEVEL và điều kiện đủ bằng chứng là cấu hình thử nghiệm của hệ thống, phục vụ theo dõi tiến trình và gợi ý hoạt động, chưa phải thang đo chẩn đoán y khoa hay tâm lý được Bộ GD&ĐT công nhận.
6.1. Phạm vi, cơ sở quy chiếu chuẩn (3-6 tuổi) và nguyên tắc đánh giá
Hệ thống tự động đánh giá kết quả trẻ từ 3-6 tuổi thể hiện trong các trò chơi nhận thức. Để bảo đảm tính chuẩn xác về sư phạm và pháp lý cho toàn bộ lứa tuổi mẫu giáo (thay vì áp đặt trực tiếp bộ chỉ số của trẻ 5 tuổi cho trẻ 3-4 tuổi), hệ thống chuẩn hóa khung đánh giá theo nguyên tắc trục năng lực thống nhất - phân tầng yêu cầu theo nhóm tuổi (ageGroup: '3-4', '4-5', '5-6'):
    • Mốc chuẩn đầu ra bậc 5-6 tuổi (ageGroup = '5-6'): Sử dụng hệ thống mã Chuẩn 15-18 và Chỉ số 42-54 tại Mục IV - Lĩnh vực Nhận thức của Bộ chuẩn phát triển trẻ em 5 tuổi (Quyết định số 4222/QĐ-BGDĐT ngày 27/12/2024).
    • Mức yêu cầu bậc 3-4 tuổi và 4-5 tuổi (ageGroup = '3-4', '4-5'): Giữ nguyên trục mã Chuẩn 15-18 và Chỉ số 42-54 làm định danh kỹ thuật xuyên suốt, đồng thời hạ bậc yêu cầu và phạm vi chỉ số tương ứng với Kết quả mong đợi lĩnh vực Phát triển nhận thức trong Chương trình Giáo dục mầm non (Văn bản hợp nhất số 01/VBHN-BGDĐT ngày 13/04/2021).
Phạm vi chấm được chốt như sau: Chuẩn 18 (Tiếp cận công nghệ số, CS 53–54) là nội dung về công nghệ nên không thuộc phạm vi chấm của hệ thống trong TLCN; không tạo SkillState, không tạo nhận xét định lượng và không tính vào ScoreCDP. CS 50 (scopeVersion cognitive-games-v3) cũng nằm ngoài phạm vi chấm tự động và do giáo viên nhận xét. Các mục dưới đây mô tả khung chuẩn đầy đủ để đối chiếu, còn phạm vi chấm là phần đã nêu ở đây.
Giải thích ký hiệu cấu trúc đánh giá (Chuẩn, CS và hệ số k):
    • Chuẩn (ánh xạ thực thể Skill): Là nhóm năng lực lớn thuộc lĩnh vực Phát triển nhận thức (gồm Chuẩn 15: Số, đếm, đo lường; Chuẩn 16: Hình dạng, quy tắc, không gian và thời gian; Chuẩn 17: Khám phá khoa học; Chuẩn 18: Tiếp cận công nghệ số).
    •  CS - Chỉ số (ánh xạ thực thể AssessmentCriterion): Là từ viết tắt của “Chỉ số”, biểu thị từng tiêu chí/hành vi cụ thể, đo lường được nằm trong mỗi Chuẩn (đánh số từ CS 42 đến CS 54 theo Quyết định 4222/QĐ-BGDĐT). Mỗi trò chơi sẽ gắn với một hoặc nhiều Chỉ số (CS) cụ thể.
• Hệ số k (mẫu số tính điểm trung bình của một Chuẩn): Là số lượng Chỉ số (CS) thuộc phạm vi chấm điểm tự động của Chuẩn đó ứng với từng nhóm tuổi (ageGroup), được dùng làm mẫu số trong công thức tổng hợp điểm chuẩn ScoreSS = (Σ ScoreCSⱼ) / k (mục 6.3.3). Cụ thể: Chuẩn 15 có 3 chỉ số chấm tự động (CS 42, 43, 44) nên k = 3 ở mọi độ tuổi; Chuẩn 16 có k = 4 ở nhóm 3-4 tuổi (do loại CS 49) và k = 5 ở nhóm 4-5, 5-6 tuổi; Chuẩn 17 có k = 1 (chỉ tính phần phân loại của CS 51 theo scopeVersion cognitive-games-v3).
6.1.1. Danh mục đầy đủ Chuẩn và Chỉ số lĩnh vực Nhận thức theo Quyết định số 4222/QĐ-BGDĐT
Theo Mục IV - Lĩnh vực Nhận thức ban hành kèm theo Quyết định số 4222/QĐ-BGDĐT ngày 27/12/2024 của Bộ Giáo dục và Đào tạo, hệ thống chuẩn đánh giá bao gồm 4 Chuẩn (Chuẩn 15 đến Chuẩn 18) và 13 Chỉ số (Chỉ số 42 đến Chỉ số 54) với nội dung nguyên văn như sau:
1. Chuẩn 15. Trẻ em thực hiện các kỹ năng liên quan đến số, đếm, đo và biểu thị kết quả.
a) Chỉ số 42. Tách, gộp số lượng trong phạm vi 10;
b) Chỉ số 43. So sánh, thêm, bớt số lượng trong phạm vi 10;
c) Chỉ số 44. Đo độ dài, dung tích của đối tượng bằng đơn vị đo ước lệ.
2. Chuẩn 16. Trẻ em xác định hình dạng, quy tắc sắp xếp, định hướng trong không gian và thời gian.
a) Chỉ số 45. Xác định một số hình phẳng và hình khối đơn giản trong cuộc sống xung quanh;
b) Chỉ số 46. Sắp xếp theo quy tắc;
c) Chỉ số 47. Xác định vị trí trong không gian theo vật chuẩn;
d) Chỉ số 48. Phân biệt hôm qua, hôm nay, ngày mai và gọi tên các ngày trong tuần theo thứ tự;
e) Chỉ số 49. Xác định giờ đúng trên đồng hồ.
3. Chuẩn 17. Trẻ em thể hiện hiểu biết và thực hiện khám phá khoa học.
a) Chỉ số 50. Nhận biết một số đặc điểm nổi bật và sự thay đổi của môi trường tự nhiên;
b) Chỉ số 51. Phân loại một số sự vật thành nhóm theo đặc điểm chung và gọi tên nhóm;
c) Chỉ số 52. Giải thích mối quan hệ giữa đặc điểm của một số loài động vật, thực vật với môi trường sống.
4. Chuẩn 18. Trẻ em nhận biết và thể hiện kỹ năng phù hợp khi tiếp cận công nghệ số.
a) Chỉ số 53. Sử dụng một số thiết bị công nghệ số an toàn, đúng cách với sự hỗ trợ của người lớn;
b) Chỉ số 54. Thể hiện kỹ năng giải quyết vấn đề trong cuộc sống hàng ngày theo các bước đơn giản khi tiếp cận công nghệ số.
6.1.2. Ma trận phân tầng yêu cầu theo độ tuổi (3-6 tuổi) và phạm vi chấm điểm tự động
Bảng 6.1. Ma trận ánh xạ chuẩn, chỉ số và mức yêu cầu nhận thức theo độ tuổi (3-6 tuổi)
Chuẩn / Trục năng lực	Mức yêu cầu 3-4 tuổi
(01/VBHN-BGDĐT)	Mức yêu cầu 4-5 tuổi
(01/VBHN-BGDĐT)	Mức yêu cầu 5-6 tuổi (Đầu ra)
(QĐ 4222/QĐ-BGDĐT) & Phạm vi chấm
Chuẩn 15. Trẻ em thực hiện các kỹ năng liên quan đến số, đếm, đo và biểu thị kết quả.
• Gồm: CS 42, CS 43, CS 44
• Hệ số mẫu số: k = 3 ở mọi nhóm tuổi.	• Chỉ số 42: Gộp 2 nhóm và đếm; tách 1 nhóm thành các nhóm nhỏ trong phạm vi 5.
• Chỉ số 43: Đếm trên đối tượng giống nhau đến 5; so sánh số lượng 2 nhóm trong phạm vi 5 (bằng nhau, nhiều hơn, ít hơn).
• Chỉ số 44: So sánh kích thước 2 đối tượng (to - nhỏ, dài - ngắn, cao - thấp).	• Chỉ số 42: Tách, gộp nhóm đối tượng trong phạm vi 5 và nói kết quả.
• Chỉ số 43: Đếm trên đối tượng trong phạm vi 10; so sánh số lượng 2 nhóm trong phạm vi 10.
• Chỉ số 44: Dùng dụng cụ đo độ dài, dung tích của 2 đối tượng, nói kết quả và so sánh.	• Chỉ số 42: Tách, gộp số lượng trong phạm vi 10.
• Chỉ số 43: So sánh, thêm, bớt số lượng trong phạm vi 10 (3 nhóm).
• Chỉ số 44: Đo độ dài, dung tích của đối tượng bằng đơn vị đo ước lệ.
→ Phạm vi chấm: Tự động 100% cả 3 chỉ số (CS 42, 43, 44).
Chuẩn 16. Trẻ em xác định hình dạng, quy tắc sắp xếp, định hướng trong không gian và thời gian.
• Gồm: CS 45, 46, 47, 48, 49
• Hệ số mẫu số:
  - k = 4 (3-4 tuổi)
  - k = 5 (4-5 & 5-6 tuổi)	• Chỉ số 45: Nhận dạng, gọi tên hình vuông, tam giác, tròn, chữ nhật.
• Chỉ số 46: Nhận ra quy tắc sắp xếp đơn giản (2 đối tượng) và sao chép lại.
• Chỉ số 47: Chỉ vị trí đồ vật so với bản thân (trên/dưới, trước/sau, phải/trái).
• Chỉ số 48: Mô tả sự kiện theo trình tự thời gian trong ngày.
• Chỉ số 49: Ngoài phạm vi (chưa có chuẩn xem giờ đồng hồ).	• Chỉ số 45: Chỉ ra điểm giống, khác giữa 2 hình phẳng; lắp ghép hình.
• Chỉ số 46: Nhận ra quy tắc sắp xếp của ít nhất 3 đối tượng và sao chép lại.
• Chỉ số 47: Chỉ vị trí đồ vật so với người khác.
• Chỉ số 48: Nói được ngày trên lốc lịch.
• Chỉ số 49: Làm quen giờ đúng trên đồng hồ.	• Chỉ số 45: Xác định một số hình phẳng và hình khối đơn giản trong cuộc sống xung quanh.
• Chỉ số 46: Sắp xếp theo quy tắc.
• Chỉ số 47: Xác định vị trí trong không gian theo vật chuẩn.
• Chỉ số 48: Phân biệt hôm qua, hôm nay, ngày mai và gọi tên các ngày trong tuần theo thứ tự.
• Chỉ số 49: Xác định giờ đúng trên đồng hồ.
→ Phạm vi chấm: Tự động (CS 49 chỉ tính từ nhóm 4-5 tuổi trở lên).
Chuẩn 17. Trẻ em thể hiện hiểu biết và thực hiện khám phá khoa học.
• Gồm: CS 50, CS 51, CS 52
• Hệ số mẫu số: k = 1 ở mọi nhóm tuổi (chỉ phần phân loại của CS 51; CS 50 do giáo viên đánh giá, ngoài phạm vi chấm tự động từ scopeVersion cognitive-games-v3).	• Chỉ số 50: Nhận ra đặc điểm nổi bật của sự vật, hiện tượng gần gũi qua giác quan.
• Chỉ số 51: Phân loại đối tượng theo 1 dấu hiệu nổi bật.
• Chỉ số 52: Nhận ra mối quan hệ đơn giản khi được hỏi (ngoài phạm vi chấm tự động).	• Chỉ số 50: Quan tâm, nhận biết sự thay đổi của sự vật, hiện tượng qua thử nghiệm đơn giản.
• Chỉ số 51: Phân loại đối tượng theo 1 hoặc 2 dấu hiệu.
• Chỉ số 52: Nhận xét mối quan hệ nhân - quả đơn giản (ngoài phạm vi chấm tự động).	• Chỉ số 50: Nhận biết một số đặc điểm nổi bật và sự thay đổi của môi trường tự nhiên.
• Chỉ số 51: Phân loại một số sự vật thành nhóm theo đặc điểm chung và gọi tên nhóm (chỉ chấm tự động phần phân loại; phần gọi tên nhóm bằng lời ngoài phạm vi).
• Chỉ số 52: Giải thích mối quan hệ giữa đặc điểm của một số loài động vật, thực vật với môi trường sống (không chấm tự động).
Chuẩn 18. Trẻ em nhận biết và thể hiện kỹ năng phù hợp khi tiếp cận công nghệ số.
• Gồm: CS 53, CS 54
• Hệ số mẫu số: Không tham gia tính điểm tự động.	• Chỉ số 53-54: Chưa quy định thành chỉ số riêng ở bậc 3-4 tuổi; người lớn hỗ trợ trực tiếp và quan sát thói quen sử dụng thiết bị an toàn.	• Chỉ số 53-54: Chưa quy định thành chỉ số riêng ở bậc 4-5 tuổi; giáo viên/phụ huynh quan sát tư thế, thời lượng và thao tác an toàn.	• Chỉ số 53: Sử dụng một số thiết bị công nghệ số an toàn, đúng cách với sự hỗ trợ của người lớn.
• Chỉ số 54: Thể hiện kỹ năng giải quyết vấn đề trong cuộc sống hàng ngày theo các bước đơn giản khi tiếp cận công nghệ số.
→ Phạm vi đo lường: Hệ thống không thực hiện đo lường hay lưu nhận xét cho Chuẩn 18 (CS 53–54) trong giai đoạn hiện tại; không tạo SkillState hay TeacherAssessment cho Chuẩn 18.
Lưu ý về mạch Khám phá xã hội (01/VBHN-BGDĐT): Trong Chương trình Giáo dục mầm non 3-6 tuổi, lĩnh vực Phát triển nhận thức còn bao gồm phân lĩnh vực Khám phá xã hội (bản thân, gia đình, trường lớp, nghề nghiệp, lễ hội và danh lam thắng cảnh). Do đặc thù giao tiếp ngôn ngữ mở và trải nghiệm thực tế, nội dung này nằm ngoài phạm vi chấm điểm tự động của trò chơi nhận thức và được giáo viên theo dõi qua quan sát sư phạm.
Mỗi kết quả thuộc phạm vi trò chơi của từng nhóm tuổi bắt buộc có LEVEL_0-LEVEL_4; chỉ trả LEVEL_0 khi bằng chứng của chính phạm vi và độ tuổi đó chưa đủ. Chỉ số/chuẩn đã loại khỏi phạm vi theo quy tắc tổng hợp hoặc theo nhóm tuổi (CS 49 đối với trẻ 3-4 tuổi; phần gọi tên nhóm của CS 51; CS 52 và Chuẩn 18 ở mọi độ tuổi) không làm thay đổi mẫu số k của nhóm tuổi tương ứng và không khiến kết quả bị coi là thiếu dữ liệu. Ở hồ sơ trẻ, kết quả LEVEL luôn đi kèm nhãn nhóm tuổi đánh giá (ageGroup) và phạm vi đo; những nội dung chưa chấm tự động được hiển thị dưới dạng ghi chú phạm vi hoặc nhận xét giáo viên.
6.2. Dữ liệu đầu vào và trách nhiệm các thành phần
Luồng xử lý dữ liệu đánh giá: ActivityVersion/GameContent → InteractionEvent → SessionPerformance → CriterionEvaluation → CriterionState → SkillState → ChildDevelopmentProfile.
Assessment Engine chịu trách nhiệm duy nhất trong việc tính Score, LEVEL và kiểm tra điều kiện đủ bằng chứng; RAG + LLM chỉ phân tích và diễn giải dựa trên kết quả, bằng chứng và tài liệu liên quan.
6.2.1. SessionPerformance (Value Object)
Thuộc tính	Ý nghĩa nghiệp vụ
totalItemCount	Tổng nhiệm vụ của toàn phiên chơi, kể cả nhiệm vụ không chấm điểm.
finalizedItemCount	Số nhiệm vụ của toàn phiên đã có kết quả cuối cùng.
attemptCount	Tổng số lần gửi đáp án/thao tác được tính là một lần thử.
hintCount	Tổng số lượt nhận gợi ý trong phiên.
completionDuration	Thời gian tương tác thực tế; không tính thời gian tạm dừng và không dùng trong Score/LEVEL.
criterionResults	Map từ mã chỉ số tới CriterionPerformance; tránh trộn số liệu khi một phiên đánh giá nhiều chỉ số.
ageGroup	Nhóm tuổi mục tiêu của nội dung nhiệm vụ thuộc thực thể AgeGroup ('3-4', '4-5', '5-6'); dùng để tách biệt bằng chứng và áp dụng đúng chuẩn mực giữa các độ tuổi.
Mỗi CriterionPerformance chứa: totalScoredItems (N), finalizedScoredItems, firstAttemptCorrectCount (F), retryCorrectCount (R), hintCorrectCount (H), attemptCount, hintCount. Ba nhóm F/R/H loại trừ lẫn nhau: một nhiệm vụ chỉ được xếp vào tối đa một nhóm kết quả. Các chỉ số dẫn xuất: số nhiệm vụ giải quyết đúng = F + R + H; số nhiệm vụ đã kết thúc nhưng chưa đúng = finalizedScoredItems − (F + R + H); số nhiệm vụ chấm điểm chưa kết thúc = N − finalizedScoredItems.
6.2.2. Các tầng kết quả đánh giá được lưu trữ
Thành phần	Ý nghĩa
CriterionEvaluation	Kết quả đánh giá một chỉ số trong một phiên chơi cụ thể (ScoreCE, LEVEL).
CriterionState	Trạng thái năng lực của một chỉ số được tổng hợp từ nhiều phiên hợp lệ cùng ageGroup (ScoreCS, LEVEL).
SkillState	Trạng thái một chuẩn phát triển, chỉ tính trung bình trên các chỉ số thuộc phạm vi trò chơi của nhóm tuổi (ScoreSS, LEVEL).
ChildDevelopmentProfile	Hồ sơ phát triển cá nhân hiển thị tổng hợp Nhận thức qua trò chơi và tiến trình theo thời gian (ScoreCDP, LEVEL).
Score có thể để trống (null) khi LEVEL_0 do thiếu bằng chứng; không được hiểu LEVEL_0 là Score = 0%. Mọi bản ghi CriterionEvaluation, CriterionState, SkillState và ChildDevelopmentProfile đều lưu kèm ageGroup ('3-4', '4-5', '5-6'), ruleVersion và scopeVersion. Summary định lượng do engine tạo được lưu riêng với phần diễn giải do LLM sinh.
6.3. Công thức tính điểm và tổng hợp LEVEL
6.3.1. CriterionEvaluation - Kết quả một phiên chơi
ScoreCE = [(F + 0,5 × R₂ + 0,25 × R₃ + 0 × R₄₊ + 0,25 × H) / N] × 100 (%)   (ruleVersion ce-score-v3)
Trong đó: F = số nhiệm vụ đúng lần đầu không gợi ý; R₂, R₃, R₄₊ = số nhiệm vụ sai rồi tự sửa đúng không gợi ý, lần lượt đúng ở lần trả lời thứ 2, thứ 3, từ thứ 4 trở đi (R = R₂ + R₃ + R₄₊); H = số nhiệm vụ đúng sau gợi ý (đã xin gợi ý thì tính H, không xét số lần sai trước hay sau gợi ý); N = tổng nhiệm vụ chấm điểm của chỉ số trong phiên. Số lần trả lời chỉ đếm câu trả lời của nhiệm vụ đó, không đếm lượt xin gợi ý. Nhiệm vụ chưa giải quyết đúng đóng góp 0 điểm nhưng vẫn nằm trong N khi phiên được đánh giá hợp lệ.
Lý do giảm theo số lần sai (02/12/2026): ở ce-score-v2 mọi nhiệm vụ sửa đúng đều được 0,5 nên phiên không xin gợi ý luôn đạt ≥ 50% và quy tắc giảm độ khó của ADAPT-1 (< 40%) không xảy ra; trẻ thử lần lượt mọi lựa chọn cũng được nửa điểm. Hạn chế còn lại: nhiệm vụ chỉ có 3 lựa chọn vẫn cho điểm kỳ vọng khoảng 58% khi đoán ngẫu nhiên, nên bản Vừa/Khó nên có từ 4 lựa chọn. Mỗi phiên giữ đúng một CriterionEvaluation: phiên đã chấm bằng ce-score-v2 giữ nguyên điểm và vẫn là bằng chứng hợp lệ; phiên mới chấm bằng ce-score-v3.
Mức đánh giá (LEVEL)	Điều kiện quy đổi điểm số
LEVEL_0	Không đủ bằng chứng hợp lệ để xác định mức (Score có thể null).
LEVEL_1	0% ≤ Score < 40%.
LEVEL_2	40% ≤ Score < 60%.
LEVEL_3	60% ≤ Score < 85%.
LEVEL_4	85% ≤ Score ≤ 100%.
Điều kiện phiên hợp lệ (cấu hình thử nghiệm): phiên hoàn tất đúng quy tắc; có ít nhất 1 nhiệm vụ được chấm cho chỉ số (bỏ điều kiện tối thiểu 5 nhiệm vụ/phiên từ 30/11/2026 để trò ngắn như đo lường 1–3 màn vẫn là bằng chứng; CriterionState vẫn cần ≥ 15 nhiệm vụ trong cửa sổ 30 ngày); nội dung nhiệm vụ khớp đúng nhóm tuổi đánh giá (ageGroup); dữ liệu event đầy đủ, hợp lệ; kết quả được máy chủ kiểm tra theo đúng phiên bản nội dung. Nếu không đạt, trả LEVEL_0 và ghi rõ nguyên nhân.
6.3.2. CriterionState - Tổng hợp nhiều CriterionEvaluation
ScoreCS = (ScoreCE₁ + ScoreCE₂ + … + ScoreCEₘ) / m
m là số CriterionEvaluation hợp lệ của cùng một chỉ số nằm trong Evidence Window. Không đưa phiên LEVEL_0 vào phép lấy trung bình như một điểm số 0. Mỗi phiên hợp lệ có trọng số bằng nhau ở phiên bản công thức hiện tại.
Điều kiện Evidence Window (cấu hình thử nghiệm): xét 30 ngày lịch Việt Nam, tính từ 00 giờ ngày D−29 đến thời điểm đánh giá ngày D. Kỳ trước tính từ 00 giờ ngày D−59 đến trước 00 giờ ngày D−29. Mỗi phiên chỉ thuộc một kỳ; tối thiểu 3 phiên hợp lệ trên ít nhất 2 ngày; tối thiểu 2 bộ nội dung khác nhau, tổng cộng ít nhất 15 nhiệm vụ được chấm; chỉ tổng hợp các phiên thuộc cùng một nhóm tuổi (ageGroup) và có mức yêu cầu đủ tương đương (không cộng trung bình phiên mức 3-4 tuổi với phiên mức 5-6 tuổi). Nếu chưa đạt điều kiện, CriterionState trả LEVEL_0. Sau khi có ScoreCS, áp dụng cùng bảng ngưỡng LEVEL ở mục 6.3.1 và giữ các phiên làm bằng chứng truy vết.
6.3.3. SkillState - Tổng hợp các CriterionState thuộc một chuẩn
ScoreSS = (Σ ScoreCSⱼ) / k
k là số chỉ số thuộc phạm vi chấm tự động của chuẩn tương ứng với từng nhóm tuổi (ageGroup): Chuẩn 15 có k = 3 (CS 42, 43, 44 ở cả 3 độ tuổi); Chuẩn 16 có k = 4 đối với nhóm 3-4 tuổi (CS 45, 46, 47, 48; loại CS 49 khỏi mẫu số) và k = 5 đối với nhóm 4-5 tuổi và 5-6 tuổi (CS 45, 46, 47, 48, 49); Chuẩn 17 có k = 1 (phần phân loại của CS 51 ở cả 3 độ tuổi; CS 50 chưa có trò chơi đánh giá nên do giáo viên nhận xét theo FR-3.1, không đưa vào mẫu số). Chỉ số 50, Chỉ số 52, phần gọi tên nhóm ở Chỉ số 51 và CS 49 (với nhóm 3-4 tuổi) không đưa vào mẫu số; Chuẩn 18 (CS 53–54) nằm ngoài phạm vi đo lường của hệ thống và không tạo SkillState.
Quy tắc đủ bằng chứng đề xuất: các CriterionState nằm trong phạm vi của chuẩn đều phải có LEVEL_1-4; nếu một chỉ số thuộc phạm vi còn LEVEL_0 thì SkillState trả LEVEL_0. Các chỉ số đã loại khỏi phạm vi không ảnh hưởng điều kiện này. ScoreSS sau đó được quy đổi LEVEL theo bảng tại mục 6.3.1.
6.3.4. ChildDevelopmentProfile - Kết quả Nhận thức qua trò chơi
ScoreCDP = (ScoreSS15 + ScoreSS16 + ScoreSS17) / 3
Đây là điểm trung bình của 3 chuẩn đang được hệ thống trò chơi đánh giá theo đúng nhóm tuổi (ageGroup) của trẻ. Mỗi chuẩn có trọng số ngang nhau; Chuẩn 18 nằm ngoài phạm vi đo lường của hệ thống, không tham gia phép tính. Nếu một trong ba SkillState chưa đủ bằng chứng theo quy tắc hiện tại, LEVEL Nhận thức qua trò chơi là LEVEL_0; nếu đủ, ScoreCDP được quy đổi LEVEL theo bảng ở mục 6.3.1.
Khi tổng hợp, dùng giá trị Score chưa làm tròn; chỉ làm tròn để hiển thị (khuyến nghị 2 chữ số thập phân). Kết quả luôn lưu kèm ageGroup ('3-4', '4-5', '5-6'), ruleVersion và scopeVersion để truy vết khi trẻ chuyển nhóm tuổi hoặc khi quy tắc thay đổi.
6.4. Ví dụ xuyên suốt từ một phiên chơi đến hồ sơ
6.4.1. Tính CriterionEvaluation và CriterionState
Xét trường hợp trẻ Mẫu giáo lớn (5-6 tuổi, ageGroup = '5-6') chơi một phiên thuộc Chỉ số 46 (sắp xếp theo quy tắc bậc 5-6 tuổi) với N = 6, F = 4, R₂ = 1, H = 1:
ScoreCE = [(4 + 0,5 × 1 + 0,25 × 1) / 6] × 100 = 79,17% → LEVEL_3
Nếu nhiệm vụ sửa đúng đó chỉ đúng ở lần trả lời thứ 3 (R₃ = 1 thay cho R₂): [(4 + 0,25 × 1 + 0,25 × 1) / 6] × 100 = 75,00%; nếu từ lần thứ 4 (R₄₊ = 1): [(4 + 0 + 0,25 × 1) / 6] × 100 ≈ 70,83%.
Trong cửa sổ bằng chứng, trẻ có 3 phiên hợp lệ cùng ageGroup = '5-6', với Score lần lượt 91,67%, 79,17% và 45,83%:
ScoreCS46 = (91,67 + 79,17 + 45,83) / 3 ≈ 72,22% → LEVEL_3
Số liệu theo từng dạng nhiệm vụ (ví dụ ABAB, AABB, ABC) vẫn được giữ để AI phân tích điểm mạnh và khó khăn cụ thể; Score chung không thay thế việc xem lại bằng chứng chi tiết.
6.4.2. Tổng hợp SkillState và hồ sơ
Chuẩn	Các Score của chỉ số thuộc phạm vi (ageGroup = '5-6')	Score chuẩn	LEVEL
15	88; 80; 80 (k = 3: CS 42, 43, 44)	82,67%	LEVEL_3
16	95; 72,22; 55; 80; 85 (k = 5: CS 45, 46, 47, 48, 49)	77,44%	LEVEL_3
17	90 (CS 51, phần phân loại) (k = 1)	90,00%	LEVEL_4
ScoreCDP = (82,666… + 77,444… + 90) / 3 ≈ 83,37% → LEVEL_3
Hồ sơ ghi rõ: kết quả trên là mức Nhận thức qua trò chơi bậc 5-6 tuổi (ageGroup = '5-6'); Chỉ số 51 chưa đánh giá khả năng gọi tên nhóm bằng lời; Chỉ số 50 và Chỉ số 52 chưa chấm tự động (giáo viên nhận xét); Chuẩn 18 (CS 53–54) nằm ngoài phạm vi đo lường của hệ thống. Đối với trẻ Mẫu giáo bé (3-4 tuổi, ageGroup = '3-4'), Chuẩn 16 chỉ tính trung bình trên k = 4 chỉ số (CS 45-48) theo mức yêu cầu 3-4 tuổi và loại CS 49 khỏi mẫu số. Những ghi chú phạm vi này không làm thay đổi LEVEL của phạm vi đã tính.
6.5. Kiến trúc AI được sử dụng: Assessment Engine + Hybrid RAG + LLM
Assessment Engine là nguồn xác định duy nhất đối với Score, LEVEL và quy tắc tổng hợp. RAG không chấm lại và LLM không được ghi đè các giá trị này. AI phục vụ phân tích có căn cứ, giải thích kết quả và cá nhân hóa hoạt động tiếp theo.

Hình 2. Kiến trúc Hybrid RAG hỗ trợ phân tích kết quả và cá nhân hóa hoạt động
6.5.1. Trách nhiệm từng thành phần
Thành phần	Nhiệm vụ chính
Assessment Engine	Tổng hợp số liệu, kiểm tra bằng chứng theo ageGroup, tính Score/LEVEL cho CriterionEvaluation, CriterionState, SkillState và ChildDevelopmentProfile.
Evidence Builder	Truy vấn dữ liệu trẻ được phép truy cập theo đúng nhóm tuổi (ageGroup); kết hợp kết quả đánh giá, lịch sử phiên và metadata nhiệm vụ thành gói bằng chứng có cấu trúc cho AI.
RAG Retriever	Tìm tài liệu chuẩn 3-6 tuổi (01/VBHN-BGDĐT 2021, QĐ 4222/QĐ-BGDĐT 2024), rubric phân tầng theo độ tuổi, hướng dẫn sư phạm và thông tin hoạt động đã duyệt theo metadata, từ khóa và ngữ nghĩa.
LLM	Viết nhận xét dễ hiểu; phân tích dạng nhiệm vụ làm tốt/chưa tốt; giải thích lý do đề xuất hoạt động từ bằng chứng thực tế và nguồn tri thức truy xuất.
Output Validator	Kiểm tra JSON schema, bằng chứng/nguồn thực tế, sự khớp đúng nhóm tuổi (không lấy chuẩn 5 tuổi áp đặt nhận xét cho trẻ 3-4 tuổi), quyền truy cập và các nội dung không được phép kết luận.
6.5.2. Hai nguồn dữ liệu và quy trình RAG
• Nguồn A - Dữ liệu có cấu trúc: SessionPerformance, CriterionEvaluation, CriterionState, SkillState và InteractionEvent. Backend truy vấn trực tiếp bằng PostgreSQL/SQL; không cần embedding từng kết quả chơi.
• Nguồn B - Kho tri thức: Khung Chương trình Giáo dục mầm non 3-6 tuổi (01/VBHN-BGDĐT 2021), Bộ chuẩn phát triển trẻ em 5 tuổi (QĐ 4222/QĐ-BGDĐT 2024), bảng ánh xạ chuẩn theo 3 nhóm tuổi (3-4, 4-5, 5-6 tuổi), hướng dẫn sư phạm đã duyệt, rubric của nhóm và metadata ActivityVersion. Tài liệu được trích xuất, chia đoạn theo nội dung, gắn sourceId/criterionId/ageGroup/version/status và lập chỉ mục để truy xuất. Có thể bắt đầu với metadata + full-text search và bổ sung pgvector khi cần semantic search.
• Luồng thực thi một yêu cầu: (1) kiểm tra quyền hồ sơ → (2) Evidence Builder tạo gói dữ liệu đúng phạm vi và nhóm tuổi → (3) RAG Retriever tìm tri thức liên quan → (4) LLM sinh phân tích dạng JSON → (5) Output Validator kiểm tra → (6) giáo viên/phụ huynh xem kết quả. Việc gọi LLM tách bất đồng bộ khỏi transaction ghi điểm.
6.5.3. Kết quả phân tích do AI tạo ra
Kết quả phân tích AI gồm: tóm tắt thành tích quan sát được theo đúng nhóm tuổi ('3-4', '4-5' hoặc '5-6'); dạng nhiệm vụ trẻ thực hiện tốt; nội dung cần luyện thêm; các activityVersionId đề xuất có thật khớp độ tuổi (hoặc lộ trình nâng/hạ bậc thích ứng) kèm lý do; mã bằng chứng và tài liệu tham chiếu. Ghi chú giới hạn đo lường theo từng độ tuổi (như CS 49 với nhóm 3-4 tuổi, gọi tên nhóm của CS 51, CS 52 và Chuẩn 18) được ứng dụng lấy từ cấu hình phạm vi, không phụ thuộc việc LLM có nhắc tới hay không.
Ví dụ minh họa: “Qua ba phiên ở bậc 5-6 tuổi, trẻ có kết quả tốt hơn ở dạng quy luật ABAB và AABB; phiên ABC có kết quả thấp hơn. Hệ thống ưu tiên đề xuất trò chơi quy luật ABC đã được duyệt với chủ đề mới để củng cố.” AI tuyệt đối không suy đoán trẻ mắc vấn đề phát triển hoặc khẳng định nguyên nhân nằm ngoài dữ liệu.
6.6. Nguyên tắc vận hành, kiểm thử và bảo vệ dữ liệu đánh giá
Nguyên tắc	Yêu cầu triển khai
Tính xác định	Cùng dữ liệu, nhóm tuổi (ageGroup) và phiên bản quy tắc phải cho cùng Score/LEVEL; unit test đối chiếu dữ liệu tính tay cho cả 3 độ tuổi (3-4, 4-5, 5-6), gồm các ngưỡng 40/60/85% và mẫu số k động.
Truy vết	Kết quả lưu ageGroup, ruleVersion, scopeVersion và tham chiếu bằng chứng; tài liệu RAG gắn nhãn độ tuổi, nguồn, phiên bản và trạng thái duyệt.
Bảo vệ trẻ em	Không gửi thông tin định danh trực tiếp không cần thiết cho LLM (tuân thủ BR-08); kiểm tra quyền trước khi xây dựng gói bằng chứng.
Không phụ thuộc AI	Dịch vụ AI lỗi/timeout không làm mất điểm hoặc LEVEL; Summary định lượng do Assessment Engine tạo vẫn hiển thị độc lập.
Kiểm soát nội dung	Chỉ đề xuất hoạt động tồn tại, đã duyệt và phù hợp độ tuổi (3-4, 4-5, 5-6)/quyền; nhận xét chuyên môn mang tên giáo viên cần giáo viên xem xét trước phát hành.
Kiểm soát giọng văn	Mỗi thay đổi mẫu câu hoặc promptVersion phải qua bộ test đối chiếu: nhận xét không mâu thuẫn với LEVEL đã tính (AC-06 đến AC-08 của FR-3.2).
Kiểm thử RAG	Đo mức liên quan tài liệu truy xuất, độ bám bằng chứng của Summary, tính hợp lệ của activityVersionId được đề xuất và độ trễ/chi phí lời gọi AI.
6.7. Kết luận thiết kế cơ chế đánh giá và kiến trúc AI
Hệ thống sử dụng một chuỗi đánh giá định lượng phân tầng theo 3 nhóm tuổi mẫu giáo (3-4, 4-5, 5-6 tuổi), có thể kiểm thử và truy vết: SessionPerformance cung cấp số liệu gắn ageGroup; CriterionEvaluation phản ánh một lần chơi; CriterionState tổng hợp nhiều phiên cùng bậc yêu cầu; SkillState tổng hợp những chỉ số thuộc phạm vi độ tuổi; ChildDevelopmentProfile trình bày kết quả và lịch sử. Các cấp trong phạm vi đánh giá đều trả LEVEL, với LEVEL_0 khi thiếu bằng chứng hợp lệ.
Hybrid RAG + LLM là tầng hỗ trợ phân tích và cá nhân hóa: truy xuất tri thức chuẩn GDMN được duyệt, kết hợp bằng chứng thực tế để viết nhận xét và gợi ý hoạt động, không quyết định Score/LEVEL. Thiết kế phù hợp với NestJS, PostgreSQL; có thể triển khai retrieval cơ bản (metadata + full-text search) trước rồi mở rộng pgvector mà không thay đổi mô hình đánh giá cốt lõi.
7. SƠ ĐỒ LỚP (CLASS DIAGRAM)

Hình 3. Sơ đồ Class Diagram của hệ thống
8. TỪ ĐIỂN DỮ LIỆU SƠ BỘ
STT	Tên thực thể	Các thuộc tính	Ý nghĩa
1	User	userId: String; fullName: String; email: String; phone: String; address: String	Lớp trừu tượng đại diện cho người dùng trong hệ thống, lưu trữ các thông tin cá nhân chung và được kế thừa bởi Teacher và Guardian.
2	Teacher	specialization: String	Đại diện cho giáo viên mầm non, chịu trách nhiệm xây dựng hoạt động giáo dục, quản lý lớp học, giao hoạt động và theo dõi quá trình phát triển của trẻ.
3	Guardian	relationship: ENUM	Đại diện cho phụ huynh hoặc người giám hộ, có quyền theo dõi hồ sơ phát triển và kết quả tham gia các hoạt động giáo dục của trẻ.
4	Child	childId: String; loginCode: String; dob: DateTime; fullName: String; gender: Gender	Đại diện cho trẻ mầm non tham gia các hoạt động học tập. Lưu trữ thông tin cơ bản, mã đăng nhập duy nhất (loginCode) của trẻ và liên kết với lịch sử chơi, lớp học, người giám hộ và hồ sơ phát triển.
5	Classroom	classId: String; className: String; schoolYear: SchoolYear; ageGroup: AgeGroup; teachers: List<Teacher>; childs: List<Child>	Đại diện cho một lớp học mầm non, quản lý danh sách giáo viên, trẻ, nhóm tuổi và năm học tương ứng.
6	SchoolYear	schoolYearId: String; name: String	Đại diện cho năm học, dùng để phân loại và tổ chức các lớp học theo từng giai đoạn giáo dục.
7	AgeGroup	ageGroupId: String; name: String	Đại diện cho nhóm độ tuổi của trẻ mầm non, hỗ trợ phân loại lớp học và xác định hoạt động phù hợp với lứa tuổi.
8	LessonPlan	lessonPlanId: String; title: String; objectives: String	Đại diện cho giáo án giảng dạy, chứa chủ đề và mục tiêu giáo dục nhằm hỗ trợ giáo viên tổ chức các hoạt động học tập.
9	Activity	activityId: String; name: String; description: String; versions: List<ActivityVersion>	Danh mục cố định, mỗi loại trò một Activity; đại diện cho một hoạt động giáo dục dưới hình thức trò chơi, chứa thông tin tổng quan và quản lý các phiên bản trò chơi thuộc hoạt động đó.
10	ActivityVersion	versionId: String; versionNumber: Integer; instruction: String; difficulty: ENUM; content: GameContent; completionRule: ENUM	Đại diện cho một phiên bản cụ thể của hoạt động, xác định nội dung trò chơi, hướng dẫn, mức độ khó và điều kiện hoàn thành.
11	ActivityAssignment	assignId: String; assignmentType: ENUM(FIXED, ADAPTIVE); opensAt: DateTime; dueAt: DateTime; activities: List<ActivityVersion> (FIXED) hoặc List<Activity> (ADAPTIVE)	Đại diện cho đợt giao hoạt động do giáo viên tạo, bao gồm danh sách các phiên bản trò chơi được giao và thời hạn hoàn thành.
12	ActivityRecipient	activityRecipientId: String; versionId: String (chốt lúc giao với ADAPTIVE)	Đại diện cho việc một trẻ được nhận hoạt động đã giao, trạng thái hoàn thành không lưu mà tính từ PlaySession COMPLETED của đúng bài giao.
13	PlaySession	sessionId: String; interactions: List<InteractionEvent>; performance: SessionPerformance	Đại diện cho một lượt chơi của trẻ đối với một phiên bản hoạt động, lưu trữ các tương tác và kết quả thực hiện để phục vụ đánh giá.
14	InteractionEvent	eventId: String; eventType: EventType; actionData: ActionData	Đại diện cho một sự kiện tương tác phát sinh trong quá trình trẻ chơi, chẳng hạn như nhấp chuột, kéo thả hoặc lựa chọn đối tượng, nhằm cung cấp dữ liệu làm bằng chứng đánh giá.
15	SessionPerformance	playSessionId: String; totalItemCount: Integer; finalizedItemCount: Integer; attemptCount: Integer; hintCount: Integer; completionDuration: Time; criterionResults: Map<String, CriterionPerformance>	Tổng hợp kết quả thực hiện của trẻ trong một lượt chơi: tổng nhiệm vụ, số nhiệm vụ đã kết thúc, số lần thử, số gợi ý, thời gian tương tác và số liệu theo từng chỉ số (N, F, R, H), chi tiết tại mục 6.2.1.
16	CriterionEvaluation	criterionEvaluationId: String; criterionCode: String; ageGroup: AgeGroup; score: Float; level: ENUM(LEVEL_0..4); ruleVersion: String; scopeVersion: String; summary: String	Đại diện cho kết quả đánh giá một tiêu chí cụ thể dựa trên bằng chứng thu thập từ lượt chơi, bao gồm mức độ đạt được và phần nhận xét kết quả.
17	CriterionState	criterionStateId: String; criterionCode: String; ageGroup: AgeGroup; score: Float; level: ENUM(LEVEL_0..4); evidenceCount: Integer; ruleVersion: String; scopeVersion: String; summary: String	Đại diện cho trạng thái năng lực hiện tại của trẻ đối với một tiêu chí đánh giá, được tổng hợp và cập nhật dựa trên các kết quả đánh giá qua nhiều lượt chơi.
18	SkillState	skillStateId: String; skillCode: String; ageGroup: AgeGroup; score: Float; level: ENUM(LEVEL_0..4); scopeVersion: String; summary: String	Đại diện cho trạng thái phát triển của trẻ đối với một kỹ năng hoặc chuẩn phát triển, được tổng hợp từ trạng thái của các tiêu chí đánh giá liên quan.
19	Skill	skillCode: String; name: String; description: String; criterions: List<AssessmentCriterion>	Đại diện cho một kỹ năng hoặc chuẩn phát triển cần đạt của trẻ trong lĩnh vực nhận thức, bao gồm các tiêu chí cụ thể dùng để đánh giá mức độ phát triển.
20	AssessmentCriterion	criterionCode: String; ageGroup: AgeGroup; levelExpectation: String; isAutoScored: Boolean; description: String	Đại diện cho một tiêu chí hoặc chỉ số đánh giá cụ thể thuộc một kỹ năng, làm căn cứ xác định mức độ đạt được của trẻ thông qua các hoạt động giáo dục.
21	ChildDevelopmentProfile	childId: String; profileId: String; ageGroup: AgeGroup; score: Float; level: ENUM(LEVEL_0..4); activities: List<ActivityVersion>; progressTrend: Enum; summary: String	Đại diện cho hồ sơ phát triển cá nhân của trẻ, tổng hợp các hoạt động học tập, trạng thái kỹ năng, xu hướng tiến bộ và nhận xét chung để giáo viên, phụ huynh theo dõi.
