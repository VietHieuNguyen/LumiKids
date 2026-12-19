# Đối chiếu 129 nội dung AC cũ → 114 AC nghiệm thu

Baseline hiện hành: **SRS-114AC-2026-12-19**. Nguồn hiện hành: [SRS](../nguon/LumiKids_SRS.md), SHA-256 `1caf63e979638703150accd4cbeb318d6c5a289311a19e988882010156e96443`.

Nguồn cũ bảo toàn nguyên byte: [SRS 129 AC](../nguon/lich-su/LumiKids_SRS-129AC-2026-12-19.md), SHA-256 `1b49f97919a34e8f05249584ab2ae565c7695525d481ee72874edf5ee1e5676b`.

Người dùng cho phép chỉnh SRS ngày 19/12/2026 để khớp 16 CF/114 AC và giữ đầy đủ chức năng. Gộp 15 cặp; mọi nội dung dưới đây được giữ nguyên văn. ID mới có (a)/(b) là điều kiện con, không được đếm như hai AC độc lập. AC cha chỉ đạt khi tất cả điều kiện đạt; chưa xác nhận nghiệm thu bất kỳ AC nào.

| CF | Mã AC cũ (baseline 129) | Mã điều kiện mới (baseline 114) | Nội dung giữ nguyên |
|---|---|---|---|
| CF-01 | FR-1.1/AC-01 | FR-1.1/AC-01 | Người lớn đăng nhập hợp lệ nhận phiên và giao diện theo quyền; token sai loại không dùng thay phiên trẻ. |
| CF-01 | FR-1.1/AC-02 | FR-1.1/AC-02 | Mỗi lần sai mật khẩu của tài khoản đã tồn tại làm tăng bộ đếm failedLoginCount. Khi đủ 5 lần, tài khoản bị khóa tạm 15 phút và bộ đếm được đặt lại về 0; đăng nhập đúng mật khẩu khi không còn bị khóa xóa bộ đếm và mốc khóa. Hiện chưa áp dụng cửa sổ 15 phút để đếm các lần sai. |
| CF-01 | FR-1.1/AC-03 | FR-1.1/AC-03(a) | Kiểm tra sid (mã định danh phiên đăng nhập) và trạng thái phiên ở tài nguyên bảo vệ. Đăng xuất/thu hồi phiên làm phiên đó mất hiệu lực. |
| CF-01 | FR-1.1/AC-04 | FR-1.1/AC-03(b) | Refresh token (mã làm mới phiên truy cập) xử lý qua luồng và cookie HttpOnly (cookie không cho mã JavaScript đọc trực tiếp) riêng. Guard (bộ kiểm tra quyền truy cập) và service từ chối truy cập ngoài quyền. |
| CF-02 | FR-1.2/AC-01 | FR-1.2/AC-01 | Hồ sơ có tên, ngày sinh, giới tính và trạng thái hợp lệ; lớp có thể chưa được gán. |
| CF-02 | FR-1.2/AC-02 | FR-1.2/AC-02 | Phụ huynh tạo/xem/sửa trẻ thuộc quyền. Admin quản lý dữ liệu trường và hỗ trợ gia đình theo phạm vi được cấp. |
| CF-02 | FR-1.2/AC-03 | FR-1.2/AC-03(a) | Liên kết/rời/chuyển lớp giữ childId (mã định danh trẻ) và lịch sử. Không tự hợp nhất theo trùng tên/ngày sinh. |
| CF-02 | FR-1.2/AC-04 | FR-1.2/AC-03(b) | Admin thay ACTIVE/DISABLED (đang hoạt động/ngừng hoạt động) có lý do, audit (nhật ký kiểm toán) và xử lý phiên. Trạng thái này độc lập với khóa đăng nhập. |
| CF-03 | FR-1.3/AC-01 | FR-1.3/AC-01 | Admin tạo lớp với năm học, tuổi và ít nhất một giáo viên hợp lệ. Không gỡ giáo viên cuối cùng. |
| CF-03 | FR-1.3/AC-02 | FR-1.3/AC-02 | Giáo viên chỉ quản lý lớp được phân công. Nhóm gồm trẻ thuộc lớp, thành viên đã chuyển đi không hiển thị như trẻ hiện tại. |
| CF-03 | FR-1.3/AC-03 | FR-1.3/AC-03(a) | Xếp/chuyển lớp kiểm tra trạng thái, liên kết hiện hành và điều kiện chia sẻ. Các thao tác cạnh tranh được bảo vệ bằng giao dịch/khóa và ràng buộc dữ liệu. |
| CF-03 | FR-1.3/AC-04 | FR-1.3/AC-03(b) | Thao tác hàng loạt báo kết quả từng hồ sơ. Lớp còn trẻ không được chuyển sang lưu trữ trái điều kiện của code. |
| CF-01 | FR-1.4/AC-01 | FR-1.4/AC-01 | Phụ huynh đăng ký với dữ liệu hợp lệ, chờ xác minh email. Mã xác minh hợp lệ, còn hạn và chưa vượt số lần thử mới kích hoạt tài khoản. |
| CF-01 | FR-1.4/AC-02 | FR-1.4/AC-02 | Phản hồi đăng ký không tiết lộ tài khoản đã tồn tại. Gửi lại mã có kiểm soát tần suất. |
| CF-01 | FR-1.4/AC-03 | FR-1.4/AC-03(a) | Admin quản lý giáo viên/phụ huynh theo permission (quyền thao tác), có luồng đặt lại mật khẩu và trạng thái tài khoản. |
| CF-01 | FR-1.4/AC-04 | FR-1.4/AC-03(b) | Có đổi mật khẩu bản thân và khôi phục mật khẩu phụ huynh qua email, kiểm tra mã và thu hồi phiên theo luồng tương ứng. |
| CF-02 | FR-1.5/AC-01 | FR-1.5/AC-01 | Admin cấp/cấp lại mã; giáo viên cấp cho trẻ thuộc lớp hiện tại đang hoạt động; phụ huynh cấp cho trẻ thuộc quyền khi trẻ chưa có lớp. Chỉ lưu digest (giá trị băm của mã), mã nguyên văn trả lúc cấp. |
| CF-02 | FR-1.5/AC-02 | FR-1.5/AC-02 | Cấp lại thu hồi mã và phiên cũ. Trẻ DISABLED hoặc đang khóa không được cấp mã/đăng nhập. Đăng nhập còn cần lớp hoạt động hoặc người chăm sóc hoạt động theo kiểm tra repository (lớp truy cập dữ liệu). |
| CF-02 | FR-1.5/AC-03 | FR-1.5/AC-03(a) | Chỉ Admin khóa/mở khóa qua API quản trị, có lý do và audit. Khi khóa có thể chọn hủy mã, đồng thời thu hồi các phiên trẻ. |
| CF-02 | FR-1.5/AC-04 | FR-1.5/AC-03(b) | Khóa giữ theo childId qua chuyển/rời lớp và thay trạng thái. Mở khóa không khôi phục phiên cũ; mã đã hủy cần cấp lại. |
| CF-02 | FR-1.5/AC-05 | FR-1.5/AC-04 | Admin xem lý do và lịch sử. Giáo viên/phụ huynh chỉ xem trạng thái khóa qua luồng công khai theo quyền, không nhận lý do quản trị. |
| CF-02 | FR-1.5/AC-06 | FR-1.5/AC-05 | Có cấp mã lần đầu hàng loạt cho giáo viên, kiểm tra điều kiện từng trẻ. Phiên trẻ chỉ có quyền của trẻ đó, không vào chức năng quản lý. |
| CF-04 | FR-1.6/AC-01 | FR-1.6/AC-01(a) | Admin quản lý năm học, nhóm tuổi, chuẩn, chỉ số, chủ đề và cấu hình theo schema (cấu trúc và quy tắc kiểm tra dữ liệu); trùng mã hoặc dữ liệu sai bị từ chối. |
| CF-04 | FR-1.6/AC-02 | FR-1.6/AC-01(b) | Chỉ kích hoạt danh mục lĩnh vực Nhận thức; ngừng dùng/xóa phải tuân kiểm tra tham chiếu và giữ lịch sử. |
| CF-04 | FR-1.6/AC-03 | FR-1.6/AC-02 | Upload học liệu ảnh PNG/JPEG/WebP hợp lệ vào MinIO, lưu metadata (thông tin mô tả kèm theo) và trạng thái. Truy cập ảnh kiểm tra theo quyền kho/preview/lượt chơi. |
| CF-04 | FR-1.6/AC-04 | FR-1.6/AC-03 | SiteSetting (cấu hình giao diện hệ thống) phục vụ tên, logo, khẩu hiệu và cảnh giao diện. Thay danh mục không tự tạo renderer (bộ hiển thị trò chơi) hay công thức mới. |
| CF-05 | FR-1.7/AC-01 | FR-1.7/AC-01 | Dashboard Admin lấy dữ liệu thực từ database, có trạng thái rỗng, không đưa gia đình độc lập vào số liệu trường trái phạm vi. |
| CF-05 | FR-1.7/AC-02 | FR-1.7/AC-02 | Admin xem lịch sử AI với bộ lọc/phân trang theo quyền; người dùng xem thống kê bản thân. Số token, giá và tỉ giá thiếu phải giữ trạng thái chưa xác định phù hợp. |
| CF-05 | FR-1.7/AC-03 | FR-1.7/AC-03(a) | Phụ huynh cấp SupportGrant (quyền hỗ trợ có thời hạn) 1–72 giờ và thu hồi. Kiểm tra hạn/quyền ở mỗi lần xem hỗ trợ, audit thao tác tương ứng. |
| CF-05 | FR-1.7/AC-04 | FR-1.7/AC-03(b) | Dev mode có ngoại lệ hỗ trợ local theo cấu hình và audit. Không xem ngoại lệ đó là quyền mặc định khi vận hành. |
| CF-03 | FR-1.8/AC-01 | FR-1.8/AC-01 | Giáo viên tạo/thu hồi mã mời có hạn và giới hạn lượt. Mã không hợp lệ, hết hạn, hết lượt hoặc thu hồi bị từ chối. |
| CF-03 | FR-1.8/AC-02 | FR-1.8/AC-02(a) | Phụ huynh chọn trẻ thuộc quyền, xác nhận consent-v2 (xác nhận chia sẻ dữ liệu phiên bản 2) và phạm vi PROFILE/PLAY\_RESULTS/ASSESSMENT (hồ sơ, kết quả chơi, nhận xét). Mở lời mời chưa cấp quyền dữ liệu. |
| CF-03 | FR-1.8/AC-05 | FR-1.8/AC-02(b) | Phụ huynh có luồng xác nhận lại consent-v1 (xác nhận chia sẻ dữ liệu phiên bản 1) thành phiên bản hiện tại. Yêu cầu tham gia ban đầu giữ nguyên dấu vết, không bị viết lại như một lần tham gia mới. |
| CF-03 | FR-1.8/AC-03 | FR-1.8/AC-03 | Giáo viên duyệt/từ chối đơn lẻ hoặc hàng loạt của lớp mình. Duyệt hợp lệ tạo enrollment (bản ghi trẻ tham gia lớp) và consent (xác nhận chia sẻ dữ liệu) trong giao dịch, gửi/duyệt lại không tạo liên kết trùng. |
| CF-03 | FR-1.8/AC-04 | FR-1.8/AC-04 | Danh sách duyệt chỉ cung cấp dữ liệu theo hợp đồng của trạng thái, không đưa email phụ huynh vào dữ liệu nhận diện cần thiết. Yêu cầu đã xử lý có thông tin lịch sử rút gọn. |
| CF-03 | FR-1.9/AC-01 | FR-1.9/AC-01(a) | Chuyển lớp đóng enrollment cũ, mở enrollment mới, giữ childId và lịch sử. Consent còn hiệu lực phiên bản hiện tại được chuyển theo liên kết mới. |
| CF-03 | FR-1.9/AC-02 | FR-1.9/AC-01(b) | Chuyển khi còn consent cũ chưa xác nhận lại bị từ chối với điều kiện yêu cầu đồng ý lại. Không tự nâng consent trong thao tác chuyển. |
| CF-03 | FR-1.9/AC-03 | FR-1.9/AC-02 | Phụ huynh rời lớp qua luồng gia đình kết thúc enrollment và thu hồi consent. Hồ sơ do trường xếp trực tiếp được xử lý theo luồng quản trị. |
| CF-03 | FR-1.9/AC-04 | FR-1.9/AC-03 | Giáo viên lớp cũ mất quyền trực tiếp. Lớp tiếp nhận được đọc nhận xét lịch sử đã phát hành nhưng không được xem nháp, lịch sử sửa hoặc bằng chứng riêng của lớp cũ. |
| CF-06 | UC-AI-01/AC-01 | UC-AI-01/AC-01(a) | Nháp có tiêu đề, mục tiêu, chuẩn bị, đánh giá và 1–8 khối. Thiếu dữ liệu/tuổi/chuẩn không hợp lệ bị từ chối. |
| CF-06 | UC-AI-01/AC-02 | UC-AI-01/AC-01(b) | GameType (loại trò chơi) gợi ý thuộc danh sách của chuẩn được chọn. Gợi ý loại trò chưa phải trò đã lưu hoặc lượt giao. |
| CF-06 | UC-AI-01/AC-03 | UC-AI-01/AC-02 | Lời gọi tạo nháp không tự ghi LessonPlan (giáo án). Khi giáo viên nhận và lưu, tạo DRAFT (bản nháp) để tiếp tục biên tập. |
| CF-06 | UC-AI-01/AC-04 | UC-AI-01/AC-03 | Có nhãn AI cần xem xét, tối đa 2 lần gọi trong hạn yêu cầu 30 giây của API. Lỗi không tạo giáo án hoàn chỉnh giả, giáo viên có thể tiếp tục soạn thủ công. |
| CF-06 | UC-AI-02/AC-01 | UC-AI-02/AC-01 | Chủ sở hữu lưu mục tiêu, chuẩn bị, đánh giá và tiến trình tối đa 30 khối có thứ tự, thời lượng, trò liên kết. |
| CF-06 | UC-AI-02/AC-02 | UC-AI-02/AC-02 | Chuyển COMPLETE (đã hoàn thiện) kiểm tra đủ nội dung theo BR-02. Trò mới gắn phải ACTIVE trong kho LIBRARY (kho trò chung). |
| CF-06 | UC-AI-02/AC-03 | UC-AI-02/AC-03 | AI viết lại phần được chọn từ nội dung đang soạn; trả văn bản để người dùng nhận, không tự lưu hay sửa các phần khác. |
| CF-06 | UC-AI-02/AC-04 | UC-AI-02/AC-04(a) | Lưu kiểm tra revision (số phiên bản chỉnh sửa); phiên bản sửa cũ bị báo xung đột. Ngoài quyền bị từ chối, lỗi AI không thay nội dung đã lưu. |
| CF-06 | UC-AI-02/AC-05 | UC-AI-02/AC-04(b) | Bản chụp giáo án đã gắn vào lượt giao được giữ. Sửa giáo án nguồn không sửa bản chụp lượt giao đó. |
| CF-07 | UC-AI-04/AC-01 | UC-AI-04/AC-01 | Danh sách thuộc giáo viên tạo, có tìm tiêu đề/chủ đề, lọc trạng thái, tuổi, chuẩn và trạng thái rỗng. |
| CF-07 | UC-AI-04/AC-02 | UC-AI-04/AC-02 | Chi tiết/trình bày tiến trình giữ thứ tự khối và liên kết đúng phiên bản trò. Trò đã lưu trữ được hiển thị không khả dụng. |
| CF-07 | UC-AI-04/AC-03 | UC-AI-04/AC-03 | Nhân bản tạo DRAFT độc lập, có sourceLessonPlanId (mã giáo án gốc), sửa bản sao không thay bản gốc. |
| CF-07 | UC-AI-04/AC-04 | UC-AI-04/AC-04 | Có xóa giáo án theo quyền. Việc chọn giáo án cho lượt giao kiểm tra revision và nội dung theo FR-5.3. Chưa có chức năng lịch dạy riêng gắn giáo án vào ngày học. |
| CF-07 | UC-AI-07/AC-01 | UC-AI-07/AC-01(a) | Nhận PDF/DOCX/MD/TXT tối đa 10 MB, kiểm tra loại và nội dung theo luồng. Văn bản UTF-8, không rỗng, không vượt 50.000 ký tự. |
| CF-07 | UC-AI-07/AC-02 | UC-AI-07/AC-01(b) | PDF/DOCX kiểm tra chữ ký và đuôi tương ứng; tệp hỏng/không đọc được chữ bị báo lỗi. Chưa có OCR cho PDF scan. |
| CF-07 | UC-AI-07/AC-03 | UC-AI-07/AC-02 | Bộ tách xác định bốn phần và các bước, trả danh sách phần thiếu để giáo viên đối chiếu. Không tự khẳng định phần thiếu có trong tài liệu nguồn. |
| CF-07 | UC-AI-07/AC-04 | UC-AI-07/AC-03 | Luồng nhập/tách không gọi LLM (mô hình ngôn ngữ lớn). Phần văn bản tối đa 4.000 ký tự, tối đa 30 khối theo bộ tách; giáo viên rà lại nguồn trước khi lưu. |
| CF-08 | FR-3.1/AC-01 | FR-3.1/AC-01 | Giáo viên lớp hiện tại tạo nhận xét DRAFT với kỳ, nội dung và đích OVERALL/SKILL/CRITERION (tổng quan, chuẩn, chỉ số) hợp lệ. Trẻ DISABLED bị chặn luồng ghi. |
| CF-08 | FR-3.1/AC-02 | FR-3.1/AC-02 | Sửa/phát hành kiểm tra expectedUpdatedAt (thời điểm cập nhật dùng để đối chiếu) để phát hiện bản đã thay đổi. Phát hành ghi người duyệt và thời điểm, phụ huynh chỉ xem PUBLISHED (đã phát hành). |
| CF-08 | FR-3.1/AC-03 | FR-3.1/AC-03 | Sửa giữ TeacherAssessmentRevision (lịch sử phiên bản nhận xét). Sửa bản đã phát hành cần lý do và lưu người sửa gần nhất/thời điểm. |
| CF-08 | FR-3.1/AC-04 | FR-3.1/AC-04 | Nháp tự động đã gắn bằng chứng không cho đổi kỳ hoặc đích sang phạm vi khác. Phải tạo nháp mới nếu thay các thông tin đó. |
| CF-08 | FR-3.1/AC-05 | FR-3.1/AC-05 | Chỉ xóa DRAFT. Nhận xét lớp trước chỉ đọc nội dung đã phát hành theo quyền, không nhận lịch sử sửa/bằng chứng riêng. Mọi thao tác nhận xét không ghi đè điểm trò chơi. |
| CF-09 | FR-3.2/AC-01 | FR-3.2/AC-01 | Giáo viên chọn CRITERIA (nhận xét theo chỉ số) hoặc SUMMARY (nhận xét chuẩn và tổng quan). Mặc định nhóm tuổi theo ngày Việt Nam của trẻ; có thể chỉ định nhóm khác được hệ thống hỗ trợ. |
| CF-09 | FR-3.2/AC-02 | FR-3.2/AC-02 | Dùng hai kỳ liên tiếp cùng nhóm tuổi/phạm vi để đối chiếu. Chỉ so mức/điểm khi bằng chứng và ruleVersion (phiên bản quy tắc đánh giá) phù hợp; thiếu kỳ trước ghi chưa đủ dữ liệu. |
| CF-09 | FR-3.2/AC-03 | FR-3.2/AC-03 | CRITERIA bỏ qua chỉ số chưa đủ bằng chứng. SUMMARY tạo theo các chuẩn 15–17 và tổng quan, thể hiện nội dung thiếu. Không suy mức chuẩn/tổng quan từ một phần chỉ số khi tầng đó LEVEL\_0 (chưa đủ bằng chứng). |
| CF-09 | FR-3.2/AC-04 | FR-3.2/AC-04 | Model chỉ viết opener/hint (câu mở đầu và gợi ý), API ghép kỳ, số liệu và kết quả. Chặn trường rỗng, quá dài, chứa chữ số hoặc khen mạnh không phù hợp theo bộ kiểm tra. |
| CF-09 | FR-3.2/AC-05 | FR-3.2/AC-05 | Mỗi phần có tối đa 2 lần gọi writer (bộ sinh văn bản nhận xét) trong ngân sách hủy chung 8.500 ms, xử lý tối đa 3 phần đồng thời. Có nhánh mẫu xác định khi hết hạn/đầu ra không dùng được. Đây là cơ chế hạn lời gọi, không phải minh chứng tổng request luôn ≤10 giây. |
| CF-09 | FR-3.2/AC-06 | FR-3.2/AC-06 | Lưu snapshot (bản ghi tại một thời điểm) bằng chứng hai kỳ, tuổi, contexts (các bối cảnh chơi), scope/ruleVersion, LEVEL/điểm và phiên nguồn. Ghi source (nguồn tạo hoặc nguồn giao bài) AI/MOCK/TEMPLATE (AI thực, mô phỏng, mẫu có sẵn) khi tạo nháp. |
| CF-09 | FR-3.2/AC-07 | FR-3.2/AC-07 | Kiểm tra nháp gần trùng trong kỳ và draftKey (khóa nhận diện bản nháp) khi lưu, trả rõ phần tạo được/bỏ qua. Không ghi nháp thành công giả nếu thao tác lưu lỗi. |
| CF-09 | FR-3.2/AC-08 | FR-3.2/AC-08 | Chỉ giáo viên lớp tạo nhận xét và còn quyền với nguồn mới xem bằng chứng chi tiết. Nháp không tự gửi như nhận xét chính thức. |
| CF-11 | FR-3.3/AC-01 | FR-3.3/AC-01(a) | Chỉ số đủ cửa sổ bằng chứng và ở LEVEL\_1/2 (mức đánh giá 1 hoặc 2) được dùng làm căn cứ cần luyện thêm. |
| CF-11 | FR-3.3/AC-02 | FR-3.3/AC-01(b) | LEVEL\_0 ghi lý do thiếu bằng chứng; null (chưa có giá trị) không đổi thành điểm 0. |
| CF-11 | FR-3.3/AC-03 | FR-3.3/AC-02 | Kết quả có mã chỉ số và thông tin phiên/quy tắc để đối chiếu. Không suy chẩn đoán, cảm xúc hoặc tương tác xã hội từ điểm trò chơi. |
| CF-11 | FR-3.4/AC-01 | FR-3.4/AC-01 | Phụ huynh xem trẻ thuộc quyền, giáo viên/Admin xem theo phạm vi lớp/chia sẻ/hỗ trợ. Lọc/phân trang theo hợp đồng lịch sử tương ứng. |
| CF-11 | FR-3.4/AC-02 | FR-3.4/AC-02 | Lượt chơi giữ phiên bản trò, bối cảnh, tuổi, mức khó, sự kiện và performance (kết quả thực hiện lượt chơi). Dữ liệu rỗng hoặc dữ liệu cũ thiếu cấu hình được thể hiện theo khả năng truy vết. |
| CF-11 | FR-3.4/AC-03 | FR-3.4/AC-03 | Snapshot nháp được đọc từ bằng chứng lúc tạo, không thay bằng kết quả tính ở thời điểm mở xem. |
| CF-11 | FR-3.4/AC-04 | FR-3.4/AC-04 | Quyền với bằng chứng và lịch sử sửa được kiểm tra riêng với quyền xem nội dung nhận xét PUBLISHED. |
| CF-10 | FR-3.5/AC-01 | FR-3.5/AC-01 | Đăng nhập bằng mã riêng, trẻ chỉ mở bài của mình, không có giao diện/quyền quản trị hoặc soạn nội dung. |
| CF-10 | FR-3.5/AC-02 | FR-3.5/AC-02 | Bắt đầu kiểm tra người nhận, phân bổ, phiên bản, tuổi theo metadata đang được luồng đọc sử dụng, thời gian mở/hạn/gia hạn, số lượt còn lại và trạng thái trẻ. |
| CF-10 | FR-3.5/AC-03 | FR-3.5/AC-03 | Lượt mới tạo PlaySession (phiên chơi của trẻ) với assignmentId/versionId (mã lượt giao và mã phiên bản trò); cùng startRequestId (mã yêu cầu bắt đầu chơi) và cùng đầu vào trả lượt đã tạo. Phiên cũ đang dang dở được xử lý khi mở lượt mới. |
| CF-10 | FR-3.5/AC-04 | FR-3.5/AC-04 | Khóa theo trẻ khi tạo phiên và kiểm tra số lượt trong giao dịch để bảo vệ trường hợp nhiều tab. Chỉ phiên COMPLETED (đã hoàn thành lượt chơi) tiêu hao số lượt theo cơ chế maxPlays (số lượt chơi tối đa) hiện tại. |
| CF-10 | FR-3.5/AC-05 | FR-3.5/AC-05 | TEACHER (nguồn giao từ giáo viên) gán context (bối cảnh chơi) SCHOOL (bối cảnh hoạt động tại lớp), GUARDIAN (nguồn giao từ phụ huynh) gán HOME (bối cảnh hoạt động gia đình). Phiên đã mở trong hạn được xử lý hoàn tất theo cơ chế phiên, không suy rằng ở nhà vật lý thì luôn là HOME. Preview (bản xem trước) không ghi phiên/điểm nghiệp vụ. |
| CF-10 | FR-3.6/AC-01 | FR-3.6/AC-01 | Theo hợp đồng, lô gửi tối đa 50 sự kiện, phiên tối đa 500. Kiểm tra schema, thứ tự và quyền sở hữu. |
| CF-10 | FR-3.6/AC-02 | FR-3.6/AC-02 | Máy chủ phát lại bằng shared runtime (bộ xử lý logic trò chơi dùng chung) theo nội dung lưu, từ chối kết quả không khớp. eventId (mã định danh sự kiện) lặp cùng payload (nội dung dữ liệu gửi) không tính lại; đổi payload với mã cũ là xung đột. |
| CF-10 | FR-3.6/AC-03 | FR-3.6/AC-03 | sequenceNo (số thứ tự sự kiện) được ghi theo attemptIndex (chỉ số lần thực hiện) đã chấp nhận. durationMs (thời lượng tính bằng mili giây) tính từ timestamp (mốc thời gian) sự kiện trước, sự kiện đầu so với thời điểm bắt đầu; giá trị âm hoặc ngoài miền lưu được ghi null. |
| CF-10 | FR-3.6/AC-04 | FR-3.6/AC-04 | Web gửi ACTIVE mỗi 10 giây khi hoạt động, PAUSED (đang tạm dừng) khi ẩn/tạm dừng. Máy chủ tính activeMs (thời gian hoạt động tính bằng mili giây), im lặng ACTIVE trên 30 giây ghi đứt nhịp. |
| CF-10 | FR-3.6/AC-05 | FR-3.6/AC-05 | Lưu trạng thái IN\_PROGRESS/COMPLETED/ABANDONED (đang chơi, hoàn thành, bỏ dở), dataCompleteness (mức độ đầy đủ của dữ liệu phiên) và performance. Khoảng giữa sự kiện không thay thời gian hoạt động; không tự coi phiên bỏ dở là hoàn thành. |
| CF-12 | FR-4.1/AC-01 | FR-4.1/AC-01 | Phiên hoàn thành hợp lệ được chấm và kích hoạt cập nhật snapshot. Lỗi tổng hợp giữ dấu chờ để bộ quét thử lại. |
| CF-12 | FR-4.1/AC-02 | FR-4.1/AC-02 | ScoreCS/ScoreSS/ScoreCDP (điểm chỉ số, chuẩn và tổng quan) và LEVEL (mức đánh giá) khớp công thức/phạm vi Chương 5; giữ ruleVersion/scopeVersion và bằng chứng. |
| CF-12 | FR-4.1/AC-03 | FR-4.1/AC-03 | Thiếu dữ liệu trả LEVEL\_0/null (chưa đủ bằng chứng và chưa có điểm) và lý do. Có trạng thái hết cửa sổ, không hiển thị kết quả cũ đủ bằng chứng như kết quả hiện tại. |
| CF-12 | FR-4.1/AC-04 | FR-4.1/AC-04 | Hồ sơ gộp SCHOOL/HOME và mức khó trong cùng tuổi, nhưng bộ đọc chỉ sử dụng contexts người xem được phép thấy. |
| CF-12 | FR-4.1/AC-05 | FR-4.1/AC-05 | Xu hướng tính theo ngày trong luồng 90 ngày hiện có, giữ phạm vi truy cập. Kết quả tự động không chờ giáo viên phát hành nhận xét. |
| CF-13 | FR-4.2/AC-01 | FR-4.2/AC-01 | Mức đích tuân ADAPT-1 (quy tắc điều chỉnh độ khó), tách theo trẻ, nhóm tuổi và chỉ số; không dùng nhận xét giáo viên làm đầu vào. |
| CF-13 | FR-4.2/AC-02 | FR-4.2/AC-02(a) | Trả tối đa 3 Activity (loại hoạt động gắn với chỉ số) có bản hợp tuổi/đúng mức đích, kèm reason (lý do đề xuất), evidenceSessionIds (danh sách mã phiên làm bằng chứng) và versionCount (số phiên bản trò phù hợp). Phiên bản được chọn khi phân bổ giao bài. |
| CF-13 | FR-4.2/AC-03 | FR-4.2/AC-02(b) | Ưu tiên LEVEL\_1, LEVEL\_2 rồi điểm các mức khác; LEVEL\_0 xếp sau. Đồng hạng xét lần luyện xa nhất rồi mã chỉ số, các lựa chọn trò có quy tắc ưu tiên ổn định. |
| CF-13 | FR-4.2/AC-04 | FR-4.2/AC-03 | Người lớn xem và xác nhận giao; cập nhật hồ sơ hoặc mức đích không tự sửa lượt chơi/lượt giao đã có. |
| CF-14 | FR-4.3/AC-01 | FR-4.3/AC-01 | Phụ huynh xem kết quả tự động và nội dung nhận xét PUBLISHED của trẻ thuộc quyền; không xem nháp/lịch sử sửa/bằng chứng riêng dành cho giáo viên. |
| CF-14 | FR-4.3/AC-02 | FR-4.3/AC-02 | Giao bài giáo viên, phát hành nhận xét và chuyển lớp tạo outbox (hàng chờ thông báo) trong các giao dịch tương ứng. |
| CF-14 | FR-4.3/AC-03 | FR-4.3/AC-03 | Bộ xử lý outbox chạy mỗi 3 giây, lấy tối đa 50 sự kiện đến hạn, nhận quyền xử lý bằng cập nhật có điều kiện, dùng thời gian giữ 60 giây. |
| CF-14 | FR-4.3/AC-04 | FR-4.3/AC-04 | Lỗi giao có thử lại và lưu attempts/lastError (số lần thử và lỗi gần nhất); đủ 10 lần thì chờ xem xét thủ công. Thành công xóa outbox và ghi NotificationDelivery (bản ghi kết quả gửi thông báo) để thống kê độ trễ. |
| CF-14 | FR-4.3/AC-05 | FR-4.3/AC-05 | Notification (thông báo trong hệ thống) có dedupeKey (khóa chống trùng thông báo), danh sách/đánh dấu đã đọc chỉ thuộc người nhận. Thông báo là trong web, chưa có push/email báo cáo và chưa có tự tạo nhận xét định kỳ. |
| CF-14 | FR-4.4/AC-01 | FR-4.4/AC-01 | Phụ huynh đăng ký và tạo hồ sơ không bắt buộc lớp, tự cấp mã khi con chưa có lớp. |
| CF-14 | FR-4.4/AC-02 | FR-4.4/AC-02 | Chọn bài cố định hoặc thích ứng tạo ActivityAssignment (lượt giao bài) source GUARDIAN, classId (mã lớp học) null, có requestKey (khóa chống gửi lặp) chống gửi lặp. |
| CF-14 | FR-4.4/AC-03 | FR-4.4/AC-03 | Trẻ đã có lớp vẫn được phụ huynh chọn hoạt động tại nhà. Quyền giáo viên đối với HOME phụ thuộc consent. |
| CF-14 | FR-4.4/AC-04 | FR-4.4/AC-04 | Tham gia/rời lớp giữ childId và lịch sử. Trẻ không lớp vẫn đăng nhập được nếu có người chăm sóc hoạt động và đủ điều kiện tài khoản/mã. |
| CF-15 | FR-5.1/AC-01 | FR-5.1/AC-01 | Activity cố định ánh xạ 11 GameType với chỉ số tại Chương 5. Khi lưu không nhận tên Activity/chỉ số tùy ý từ client (ứng dụng gửi yêu cầu). |
| CF-15 | FR-5.1/AC-02 | FR-5.1/AC-02 | Lưu kiểm tra GameContent (cấu trúc nội dung trò chơi), tuổi tồn tại, độ khó, previewToken (mã xác nhận nội dung đã xem trước) gắn nội dung và reviewConfirmed=true (cờ xác nhận đã duyệt). Web chỉ mở duyệt khi preview đã sẵn sàng. |
| CF-15 | FR-5.1/AC-03 | FR-5.1/AC-03 | Kiểm tra lại học liệu khi lưu. Cùng saveRequestId (mã yêu cầu lưu trò) và fingerprint (dấu nhận diện nội dung) trả trò đã lưu; cùng mã nhưng nội dung khác bị xung đột. |
| CF-15 | FR-5.1/AC-04 | FR-5.1/AC-04 | Kho có tìm/lọc/phân trang. Người tạo quản lý tuổi/trạng thái bản của mình, Admin quản lý kho chung; quyền FAMILY (kho trò riêng của phụ huynh) vẫn riêng theo người tạo. |
| CF-15 | FR-5.1/AC-05 | FR-5.1/AC-05 | Không sửa nội dung phiên bản tại chỗ. Mẫu dựng theo độ khó/tuổi có kiểm tra khớp cấu hình khi lưu. |
| CF-15 | FR-5.2/AC-01 | FR-5.2/AC-01 | Admin/giáo viên tạo theo mẫu có schema/renderer. COUNTING (trò đếm số lượng) hiện đi qua LLM, các nhánh còn lại dựng từ cấu hình và quy tắc. |
| CF-15 | FR-5.2/AC-02 | FR-5.2/AC-02 | Nội dung do LLM sinh chỉ được chấp nhận khi học liệu thuộc danh sách ứng viên. API kiểm tra schema, metadata/đáp án theo quy tắc mẫu, rồi đọc lại học liệu để phát hiện thay đổi/ngừng sử dụng sau lời gọi. |
| CF-15 | FR-5.2/AC-03 | FR-5.2/AC-03 | Tối đa 2 lần gọi model trong hạn yêu cầu sinh trò 30 giây. Chỉ thử lại lỗi được cho phép; sai cấu hình/quyền/hạn mức không được tự gọi lặp vô hạn. |
| CF-15 | FR-5.2/AC-04 | FR-5.2/AC-04 | Sinh xong chưa tự lưu hoặc giao trẻ. Người lớn xem trước, duyệt và lưu bằng luồng kho. |
| CF-15 | FR-5.2/AC-05 | FR-5.2/AC-05 | Phụ huynh chỉ dùng nhánh không gọi LLM để tạo FAMILY, nhánh COUNTING bị chặn trong luồng đó. |
| CF-16 | FR-5.3/AC-01 | FR-5.3/AC-01 | Giáo viên giao cả lớp, nhóm hoặc danh sách trẻ ACTIVE trong lớp mình. FIXED (giao phiên bản cố định) chọn versionId, ADAPTIVE (giao theo độ khó phù hợp từng trẻ) chọn Activity và bảng phân bổ. |
| CF-16 | FR-5.3/AC-02 | FR-5.3/AC-02 | Kiểm tra lại tuổi và ACTIVE của bản trò, membership (quan hệ trẻ thuộc lớp) người nhận; với ADAPTIVE, kiểm tra bảng phân bổ đã preview được gửi qua expectedRows trước khi áp overrides (lựa chọn thay thế do người lớn xác nhận). Thay đổi làm bản xem trước không còn khớp được báo để xem lại. |
| CF-16 | FR-5.3/AC-03 | FR-5.3/AC-03 | Giao có thể gắn giáo án COMPLETE của người tạo cùng revision. Giao dịch kiểm tra tập trò/Activity khớp khối giáo án và lưu lessonSnapshot (bản chụp giáo án khi giao bài) gồm các trường được chọn trong repository. |
| CF-16 | FR-5.3/AC-04 | FR-5.3/AC-04 | requestKey/requestHash (khóa yêu cầu và dấu kiểm tra nội dung) bảo vệ yêu cầu gửi lặp. Controller giao FIXED bắt buộc requestKey và expectedChildIds; controller giao ADAPTIVE còn bắt buộc expectedRows. Các trường này tuy tùy chọn ở schema dùng chung nhưng được chuyển thành bắt buộc khi kiểm tra request HTTP. Gắn giáo án là tùy chọn; khi gắn phải gửi lessonPlanId và revision hợp lệ. |
| CF-16 | FR-5.3/AC-05 | FR-5.3/AC-05 | ADAPTIVE thiếu bản đúng mức không tự chọn khó hơn/dễ hơn; người lớn có thể thay bản cùng Activity. Trẻ không nhận được bản nào được ghi bỏ qua, không tạo recipient (bản ghi người nhận bài) rỗng; không ai nhận được thì từ chối cả lượt. |
| CF-16 | FR-5.3/AC-06 | FR-5.3/AC-06 | Lượt giao lưu người nhận, phiên bản và tuổi khi giao. maxPlays tùy chọn 1–100; completion (kết quả hoàn thành) lấy từ phiên COMPLETED đúng lượt giao, dữ liệu cũ theo cơ chế tương thích của code. |
| CF-16 | FR-5.3/AC-07 | FR-5.3/AC-07 | Có cập nhật/hủy bài, gia hạn, xin chơi lại theo trò và duyệt/từ chối. Duyệt có thể thêm hạn hoặc thêm lượt. Có luồng gia hạn thủ công, nguồn quyết định được lưu. |
| CF-16 | FR-5.3/AC-08 | FR-5.3/AC-08 | Danh sách bài có phân trang theo hợp đồng. Trẻ không mở được bài ngoài quyền, chưa mở, hủy, quá hạn chưa gia hạn hoặc hết lượt chưa được cấp thêm. |
| CF-16 | FR-5.4/AC-01 | FR-5.4/AC-01 | Giáo viên/phụ huynh xem bài, số lượt và tiến độ từ dữ liệu máy chủ của trẻ thuộc quyền. |
| CF-16 | FR-5.4/AC-02 | FR-5.4/AC-02 | Danh sách/chi tiết giữ sự phân biệt trạng thái bài, trạng thái phiên và trạng thái hoàn thành; lượt chưa ghi hoàn thành không tính là COMPLETED. |
| CF-16 | FR-5.4/AC-03 | FR-5.4/AC-03 | Các bộ lọc lịch sử và dữ liệu rỗng tuân hợp đồng hiện có, cùng giới hạn chia sẻ với trường/nhà. |
| CF-15 | FR-5.5/AC-01 | FR-5.5/AC-01(a) | Tài khoản chỉ có vai trò phụ huynh lưu trò scope (phạm vi dữ liệu) FAMILY với createdBy (người tạo). Trò không vào kho chung/lớp/gợi ý thích ứng. |
| CF-15 | FR-5.5/AC-03 | FR-5.5/AC-01(b) | Phụ huynh tạo trò mới được truy cập/giao cho trẻ thuộc quyền. Tài khoản khác, kể cả Admin qua luồng kho, không xem/giao trò FAMILY đó. |
| CF-15 | FR-5.5/AC-02 | FR-5.5/AC-02 | Chỉ dùng mẫu không gọi LLM, kiểm tra học liệu/schema và duyệt trước khi lưu. |
| CF-15 | FR-5.5/AC-04 | FR-5.5/AC-03 | Lượt chơi lưu lịch sử và kết quả luyện tập nhưng không tạo CriterionEvaluation (kết quả đánh giá chỉ số của một phiên), không cập nhật điểm hồ sơ hoặc ADAPT-1. |

## Kiểm tra bảo toàn

- 28 FR/UC vẫn còn; mỗi FR/UC thuộc đúng một trong 16 CF.
- 129/129 mã cũ có đúng một ánh xạ; không có điều kiện bị bỏ hoặc nhân đôi.
- Có đúng 114 mã AC cha, trong đó 15 AC có hai điều kiện con.
- Nội dung 129 điều kiện con/đơn được so sánh nguyên văn với nguồn cũ.
- Công thức điểm, BR, NFR và chức năng không bị cắt để đạt số đếm.
- Quy tắc 96 tổ hợp là phạm vi KPI của thư viện phục vụ thích ứng; không sửa renderer hoặc chặn API.
- Chưa ký/duyệt thay người dùng hoặc GVHD; không sửa ngày ký quá khứ.

## Tài liệu lịch sử và tham chiếu mã cũ

Các log/JSON tại `docs/minh-chung/chuong-6/2026-12-18/` giữ nguyên. ID trong đó phải đi kèm baseline 129 và commit gốc. Ma trận hiện hành dùng ánh xạ này; tên test có mã cũ cũng tra theo baseline đó. Không chạy lại script truy vết cũ vào log lịch sử để làm như đã chạy theo SRS mới.

Báo cáo các chương đã viết ngày 18/12 giữ số liệu lịch sử; trước bản nộp cần cập nhật các đoạn phạm vi 129→114 và tên AC đã đổi theo bảng này. Các số 74/14/41 là thống kê truy vết của baseline 129, không được đổi nhãn thành thống kê 114.

Chi tiết máy đọc: [srs-baseline-114.json](../../output/chuong6-preparation/srs-baseline-114.json).
