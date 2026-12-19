# CHƯƠNG 6. KIỂM THỬ PHẦN MỀM

> **Bản kết quả mới ngày 19/12/2026** được lưu tại [Chương 6 theo 114 AC và 40 chỉ số](ke-hoach-chuong-6/CHUONG_6_KET_QUA_LOCAL.md). Phần bên dưới giữ nguyên báo cáo cũ để đối chiếu lịch sử.

> **Cập nhật phạm vi 19/12/2026:** SRS hiện hành đã được tổ chức thành **16 CF / 28 FR-UC / 114 AC**, bảo toàn 129 nội dung điều kiện cũ. Các đoạn 129 AC, thống kê 74/14/41 và số liệu test ngày 18/12 trong bản chương này thuộc baseline lịch sử, chưa được biên tập lại thành kết quả 114 AC. Dùng [bảng ánh xạ hiện hành](ke-hoach-chuong-6/DOI_CHIEU_129_114_AC.md) và [kế hoạch 10 ngày](ke-hoach-chuong-6/README.md) khi chuẩn bị Chương 6; chưa coi các số liệu cũ là nghiệm thu mới.

> **Phạm vi đối chiếu.** Nhánh `dev`, commit `0fe47c3d18205abc3ae699e194abdcf71117cde6`, ngày đối chiếu 18/12/2026. Các lần chạy local được lưu tại [hồ sơ Chương 6](minh-chung/chuong-6/2026-12-18/README.md), gồm cả lỗi và ca bỏ qua; kết quả chưa phải nghiệm thu đầy đủ AC/NFR.

Kiểm thử LumiKids tập trung vào quyền truy cập dữ liệu trẻ, tính đúng của lượt chơi và điểm, điều kiện đủ bằng chứng, phân bổ bài và vai trò xét duyệt của người lớn. Chương này trình bày phạm vi được kiểm tra, cách nối kết quả với yêu cầu và những giới hạn còn ngăn việc kết luận nghiệm thu. Một ca đạt với repository hoặc nhà cung cấp AI mô phỏng chỉ xác nhận hành vi được kiểm tra trong điều kiện đó.[^c6-ho-so]

## 6.1. KẾ HOẠCH KIỂM THỬ

### 6.1.1. Phạm vi và căn cứ lập kế hoạch

Phạm vi yêu cầu gồm 28 FR/UC, 129 AC và NFR-1–NFR-8 theo SRS đã đối chiếu ở Chương 3. Bản SRS dùng trong lần truy vết này có SHA-256 `1b49f97919a34e8f05249584ab2ae565c7695525d481ee72874edf5ee1e5676b`. Các AC được giữ nguyên định danh ghép, chẳng hạn `FR-1.1/AC-02`, để tránh nhầm các dòng cùng mang tên AC-02 trong những chức năng khác nhau.[^c6-srs]

**Bảng 6.1. Phạm vi chức năng và trọng tâm kiểm thử**

| Nhóm | Số FR/UC | Số AC | Trọng tâm |
|---|---:|---:|---|
| Người dùng, lớp và quyền dữ liệu — FR-1.1–FR-1.9 | 9 | 39 | Tách phiên người lớn/trẻ, khóa, consent, chuyển lớp, quyền hỗ trợ và giới hạn dữ liệu |
| Giáo án — UC-AI-01/02/04/07 | 4 | 17 | Nháp AI, biên tập phần, revision, nhập tệp và trách nhiệm duyệt |
| Nhận xét, chơi và sự kiện — FR-3.1–FR-3.6 | 6 | 30 | Đúng người nhận, idempotency, replay máy chủ, nhận xét nháp/phát hành |
| Hồ sơ, thích ứng và gia đình — FR-4.1–FR-4.4 | 4 | 18 | Bằng chứng theo tuổi/phạm vi, hết cửa sổ, ADAPT-1 và thông báo |
| Kho trò và giao bài — FR-5.1–FR-5.5 | 5 | 25 | Schema, preview/duyệt, phiên bản, snapshot người nhận và kho FAMILY |
| **Tổng** | **28** | **129** | Số lượng yêu cầu nguồn, chưa phải số lượng AC đã đạt |

Kế hoạch ưu tiên quyền dữ liệu, tính nhất quán sự kiện và bằng chứng đánh giá. Bảng 6.2 xác định trường hợp cần kiểm tra ở nhánh từ chối và biên chuyển trạng thái, cùng loại minh chứng cần thu thập.

**Bảng 6.2. Rủi ro cần ưu tiên và hình thức kiểm chứng**

| Rủi ro | Trường hợp đại diện | Bằng chứng cần có |
|---|---|---|
| Vượt quyền dữ liệu | Token sai loại; người khác đọc phiên; giáo viên lớp cũ đọc nháp; hỗ trợ hết hạn | HTTP âm, service, truy vấn DB và luồng UI theo vai trò |
| Ghi trùng hoặc mất nhất quán | Gửi lại lô event, hai tab mở lượt, refresh đồng thời, duyệt bài hai lần | Unit/service và giao dịch PostgreSQL thật |
| Điểm sai hoặc thiếu bị coi là 0 | Trọng số lần trả lời; N=0; LEVEL ở biên; thiếu phiên/ngày/phiên bản/nhiệm vụ | Ca tính toán có fixture và kỳ vọng rõ ràng |
| Tổng hợp sai phạm vi | Trộn tuổi, contexts không được xem, bằng chứng hết hạn, FAMILY tham gia hồ sơ | Domain, quyền đọc nguồn và tích hợp chuỗi ghi–đọc |
| AI được dùng như kết quả chính thức | Nội dung không đạt schema, tự lưu/phát hành, retry không dừng | Mock đầu ra lỗi, kiểm tra hợp đồng và bước người lớn xác nhận |
| Snapshot không còn phản ánh lúc giao | Thành viên lớp, revision giáo án hoặc bảng ADAPTIVE thay đổi sau preview | Kiểm tra xung đột, khóa/giao dịch và tính bất biến bản chụp |

Quan hệ phụ huynh–trẻ và chuẩn 18 được kiểm tra theo giới hạn đã thống nhất. Schema GuardianChild cho phép nhiều–nhiều; luồng tạo gia đình hiện gắn người tạo với trẻ mới, chưa có căn cứ mô tả đầy đủ giao diện thêm nhiều người giám hộ. Nhận xét thủ công có thể dùng chuẩn 18, còn chuỗi tổng hợp tự động chỉ dùng chuẩn 15–17. Không mở rộng phạm vi triển khai để làm đầy báo cáo kiểm thử.[^c6-thong-nhat]

### 6.1.2. Môi trường, dữ liệu và khả năng tái lập

Đợt kiểm tra sử dụng dependency đã có trên máy phát triển. Không cài thêm gói, không áp migration, seed hoặc cấu hình lại cơ sở dữ liệu. Các script có bước build shared/ai-client và sinh Prisma client để chạy bộ test hiện hữu; các bước đó không được đếm thành ca nghiệp vụ.[^c6-moi-truong]

**Bảng 6.3. Cấu hình thực tế của đợt chạy**

| Thành phần | Giá trị ghi nhận | Giới hạn |
|---|---|---|
| Hệ điều hành | Windows 11; chuỗi hệ thống `Windows-11-10.0.26300-SP0` | Một máy local, không đại diện hạ tầng vận hành |
| JavaScript | Node.js 22.20.0; pnpm 10.34.9 | Dùng script/package hiện có |
| API runner | Vitest 4.1.12; V8 coverage 4.1.12 | Unit, HTTP và PostgreSQL integration dùng cấu hình riêng |
| Web/shared/ai-client | Script Node test của từng package qua Turbo, bỏ cache task | Logic, hợp đồng và render tĩnh; chưa chạy browser |
| Python | Python 3.12.16 đi kèm runtime; pytest 9.2.0 | Launcher Python trong `.venv` không còn trỏ tới interpreter sử dụng được |
| Thư viện AI đã có | FastAPI 0.162.2; Pydantic 2.14.3 | Dùng site-packages sẵn có, không cài lại môi trường |
| PostgreSQL test | Không có `TEST_DATABASE_URL` | 51 ca tích hợp bị bỏ qua; không thay bằng database đang dùng của ứng dụng |
| AI provider | Mô phỏng SDK/HTTP/writer trong test | Không gửi bộ đánh giá tới Gemini thật |
| Phần cứng và mạng chuẩn đo tải | **[CẦN BỔ SUNG]** | Chưa có phép đo tải để suy ra p95 hoặc khả năng đồng thời |

Python được chạy bằng interpreter có sẵn cùng nhánh 3.12 và `PYTHONPATH` trỏ tới `services/ai` cùng `services/ai/.venv/Lib/site-packages`. Cách này chạy được bộ pytest nhưng chưa chứng minh một cài đặt sạch từ requirements sẽ tái tạo môi trường giống hệt. Vấn đề launcher và cấu hình cụ thể được giữ trong metadata để người kiểm tra không nhầm đây là một lần dùng `.venv/Scripts/python.exe` thành công.

Dữ liệu test gồm định danh giả, UUID sinh trong fixture, nội dung trò mẫu, timestamp cố định, trạng thái phiên, quyền và kết quả AI mô phỏng. Những thời điểm nằm trong fixture hoặc log fake timer không phải thời điểm chạy công cụ. Các dòng ERROR/WARN do test cố ý gây lỗi lưu, email hoặc writer cũng không được tự chuyển thành sự cố vận hành thật. Log không phải bộ dữ liệu đánh giá trên trẻ.[^c6-unit][^c6-python]

### 6.1.3. Điều kiện thực hiện và điều kiện kết thúc

Trong phạm vi biên soạn, trợ lý thực thi các lệnh hiện có và tổng hợp đầu ra; chưa có hồ sơ xác nhận sinh viên hoặc giáo viên đã trực tiếp chạy lại hay duyệt kết quả. Trách nhiệm biên soạn, thực thi công cụ và nghiệm thu cần được kê khai riêng trong bản nộp, phù hợp nhật ký AI.[^c6-nhat-ky]

**Bảng 6.4. Điều kiện kiểm tra và trạng thái tại mốc báo cáo**

| Điều kiện | Trạng thái |
|---|---|
| Mốc mã và cấu hình runner có thể tra cứu | Có commit, log, metadata và hash cấu hình |
| Tập yêu cầu có định danh ổn định | Có 28 FR/UC và 129 AC; bảng truy vết giữ toàn bộ dòng |
| Dependency cho các bộ tự động hiện có | Chạy được Node/Vitest/pytest; có ngoại lệ launcher Python đã ghi |
| Database chuyên dụng cho integration | Chưa có cấu hình; không thực thi phần DB |
| Dữ liệu/tài khoản và môi trường browser E2E | **[CẦN BỔ SUNG: bộ fixture, tài khoản vai trò và môi trường kiểm tra đã thống nhất]** |
| Người thực hiện, người rà soát và người chấp thuận | **[CẦN BỔ SUNG: họ tên, vai trò và xác nhận thực tế]** |
| Kết thúc lần thu thập minh chứng local | Đã lưu đầu ra từng nhóm, kể cả lỗi và skip |
| Kết thúc kiểm thử để nghiệm thu sản phẩm | Chưa đủ căn cứ: còn lỗi hook, tích hợp chưa chạy, thiếu browser/NFR và nhiều AC chưa kết luận |

Tiêu chí nghiệm thu cuối phải xác định tập ca bắt buộc, mức lỗi được chấp nhận, phạm vi đo coverage và người phê duyệt. **[CẦN BỔ SUNG: tiêu chí kết thúc kiểm thử được nhóm và giảng viên xác nhận; chưa dùng các ngưỡng ứng viên làm quyết định nghiệm thu.]**

## 6.2. CÁC TẦNG KIỂM THỬ

### 6.2.1. Kiểm thử đơn vị và service

Bộ `**/*.spec.ts` của API kiểm tra hàm miền nghiệp vụ, service và một số thành phần hạ tầng với phụ thuộc được mô phỏng. Vì cùng được chọn bởi cấu hình unit, không gọi toàn bộ 748 bản ghi là 748 hàm thuần. Các phép tính replay và performance còn dùng runtime ở shared để tạo hoặc kiểm tra tương tác tương đương phía máy chủ.[^c6-unit]

**Bảng 6.5. Các nội dung tính toán có ca kiểm tra cụ thể**

| Nội dung | Ca tham chiếu hiện có | Điều kiểm tra |
|---|---|---|
| Điểm `ce-score-v3` | API-U-0593, API-U-0586, API-U-0587 | Trọng số trả lời đúng lần 1/2/3/4 trở đi; phân loại sau gợi ý |
| Điểm 0 và chưa có điểm | API-U-0579, API-U-0582, API-U-0584 | Phiên hợp lệ không đúng vẫn có thể đạt 0; N=0 không tự đổi thành 0 |
| Tương thích lịch sử | API-U-0592 | Performance cũ thiếu phần tách lần thử giữ cách tính v2 tương ứng |
| Phiên ngắn | API-U-0583 | N<5 vẫn có thể là bằng chứng theo quy tắc hiện tại; không dùng chú thích cũ làm ngưỡng |
| Ngưỡng LEVEL | API-U-0254–API-U-0262 | Các điểm 0, 39.999, 40, 59.999, 60, 84.999, 85, 100 và null |
| Đủ bằng chứng | API-U-0242, API-U-0243, API-U-0245 | Thiếu phiên bản, thiếu ngày; thông báo thiếu phiên và nhiệm vụ |
| Cửa sổ hồ sơ | API-U-0237, API-U-0238, API-U-0247 | Mốc biên và hết hạn theo ngày địa phương, không lấy phiên mới nhất để kéo dài mọi bằng chứng |
| Tổng hợp chuẩn/tổng quan | API-U-0222, API-U-0248, API-U-0251 | Chuẩn 15–17; không tạo trạng thái tự động chuẩn 18; chỉ số bắt buộc LEVEL_0 làm tầng trên chưa đủ |
| ADAPT-1 | API-U-0074–API-U-0079 | Tăng, giảm, giới hạn EASY/HARD và chỉ dùng phiên đúng mức đích sau lần đổi gần nhất |
| Retry tổng hợp | API-U-0276–API-U-0278 | Quét phiên chờ, dừng sau sáu lần lỗi và tiếp tục công việc khác |

Các ID trong Bảng 6.5 được đặt khi lập chỉ mục cho bản ghi test có sẵn. Chúng cho phép tìm title, source, trạng thái và log tại [case-index.json](minh-chung/chuong-6/2026-12-18/case-index.json); không có nghĩa đợt viết chương đã bổ sung các test mới. Những kỳ vọng trên xác nhận hành vi thuật toán trong fixture, chưa chứng minh ngưỡng 40/60/85 hoặc điều kiện đủ bằng chứng đã được kiểm định sư phạm.

### 6.2.2. Kiểm thử tích hợp với PostgreSQL

Bộ `test/**/*.integration.ts` được thiết kế để làm việc với PostgreSQL thật, có kiểm tra môi trường test và tạo/dọn dữ liệu thử. Khi không có `TEST_DATABASE_URL`, các nhóm dùng `describe.skipIf` không chạy thân ca. Đợt này thu được danh sách 51 ca trong tám tệp nhưng toàn bộ bị bỏ qua; exit 0 phản ánh runner hoàn tất việc thu thập, không xác nhận giao dịch hoặc ràng buộc dữ liệu đạt.[^c6-integration]

**Bảng 6.6. Phần tích hợp cơ sở dữ liệu còn chưa thực thi**

| Nhóm | Số ca thu thập | Ví dụ hành vi cần xác nhận bằng DB thật | Kết quả |
|---|---:|---|---|
| Assessment profile | 6 | Hoàn tất đồng thời, snapshot hiện hành, retry tổng hợp và quyền nguồn bằng chứng | Bỏ qua |
| Assignments | 15 | Khóa lúc bắt đầu lượt, maxPlays, gửi lặp, roster/revision và yêu cầu chơi lại | Bỏ qua |
| Admin | 3 | Tài khoản, thu hồi phiên, truy vấn thống kê | Bỏ qua |
| Auth sessions | 3 | Refresh đồng thời và thu hồi do replay | Bỏ qua |
| Classrooms | 15 | Enrollment mở duy nhất, chuyển/rời lớp, consent và khóa đăng nhập | Bỏ qua |
| Teacher assessments | 5 | Tranh chấp sửa/phát hành, revision và ràng buộc kỳ/chỉ số | Bỏ qua |
| Password recovery | 3 | Cấp/tiêu thụ mã đồng thời, thu hồi phiên và mốc ngày sử dụng | Bỏ qua |
| Privacy dashboard | 1 | Không tính trẻ gia đình độc lập như trẻ trường chưa xếp lớp | Bỏ qua |
| **Tổng** | **51** | Không kết nối DB hoặc chạy migration trong đợt này | **51 bỏ qua** |

**[CẦN BỔ SUNG: database PostgreSQL chuyên dụng thỏa điều kiện bảo vệ của suite, phiên bản/migration, fixture và kết quả chạy đầy đủ. Không dùng lại DATABASE_URL vận hành để thay chỗ cấu hình test còn thiếu.]**

### 6.2.3. Kiểm thử hợp đồng HTTP/API

Lệnh có tên `test:e2e` khởi tạo ứng dụng Nest và gửi request bằng Supertest. Bộ này kiểm tra được pipeline HTTP, guard, validation và hợp đồng phản hồi trong ứng dụng thử. Prisma/repository, storage hoặc provider được thay bằng mocks, nên tên script không được dùng để khẳng định chuỗi trình duyệt–API–database–AI thật đã chạy.[^c6-http]

**Bảng 6.7. Phạm vi tám tệp kiểm thử HTTP**

| Nhóm | Số ca | Nội dung đại diện | Kết quả |
|---|---:|---|---|
| Auth | 21 | Loại JWT, CSRF, quyền, refresh replay, rate limit và giấu lỗi nội bộ | 21 đạt |
| Child auth | 4 | Mã đăng nhập, cookie phiên trẻ và origin | 4 đạt |
| Classrooms | 13 | Permission, cấp mã, khóa và nhận xét giáo viên | 13 đạt |
| Admin | 8 | Quản trị người lớn, branding và dữ liệu đầu vào | 8 đạt |
| Game assets | 14 | Multipart, quyền upload/đọc, ảnh inactive và lỗi lưu | 14 đạt |
| Game generation | 19 | Schema, preview, quyền sinh và học liệu đổi sau sinh | 19 đạt |
| Gameplay | 11 | Quyền trẻ, assignment, event và xác minh đáp án | 11 đạt |
| App | 1 | Route gốc trong app thử | 1 đạt |
| **Tổng** | **91** | Không phải 91 AC đã nghiệm thu | **91 đạt** |

Chẳng hạn API-H-0088 gửi kết quả không khớp đáp án và nhận từ chối; API-H-0087 kiểm tra assignment khác dù cùng trò; API-H-0083 và API-H-0086 kiểm tra hai chiều tách route người lớn/trẻ. Các ca này bổ sung bằng chứng ở biên HTTP cho replay/quyền, nhưng chưa giải quyết khóa giao dịch nhiều request thật trên PostgreSQL.

### 6.2.4. Kiểm thử web, package dùng chung và cổng AI

Script test của web sử dụng Node để kiểm tra logic, fetch mô phỏng, nội dung nguồn hoặc render tĩnh tùy tệp. `renderToStaticMarkup` không phát sinh thao tác chuột, resize, điều hướng hay phiên trình duyệt. Vì vậy, 314 ca web đạt được ghi là kiểm thử tự động trong Node; chưa có kết quả browser E2E mới cho luồng người dùng hoàn chỉnh.[^c6-node]

Shared có 108 ca đạt và bước biên dịch kiểm tra kiểu trong script. Ai-client có 14 ca đạt. Kiểm tra kiểu thành công là một kết quả công cụ riêng, không cộng thêm một ca cho mỗi kiểu hoặc mỗi lệnh build. Ba package đóng góp 436 ca Node đạt trong lần chạy đã bỏ cache Turbo.

Python có 53 ca đạt trong ba tệp. Đầu ra model, lỗi provider, timeout và trạng thái HTTP được tạo bằng fixture/mock. Các phép thử này kiểm tra hợp đồng, phân loại lỗi và nhánh xử lý; chưa đánh giá độ phù hợp sư phạm của văn bản sinh, tỷ lệ lỗi trên dữ liệu sử dụng thật hoặc độ trễ Gemini.[^c6-python]

### 6.2.5. Kiểm thử phi chức năng và luồng người dùng cần bổ sung

Chưa có phép đo tải, theo dõi uptime hoặc bộ ảnh kiểm tra đa trình duyệt trong đợt Chương 6. Các yêu cầu này vẫn nằm trong kế hoạch, không được đánh dấu đạt từ timeout cấu hình hay thời lượng chạy test. Bảng 6.13 phân biệt mục tiêu SRS với kết quả hiện có.

Luồng UI cần kiểm tra gồm giáo viên nhận nháp–duyệt–lưu–giao, trẻ đăng nhập–mở đúng bài–chơi–gửi lại khi mất phản hồi, phụ huynh xem kết quả/nhận xét đã phát hành, cùng xin vào/chuyển/rời lớp theo consent. Các trạng thái rỗng, quyền bị thu hồi khi đang mở trang và lỗi API cần có thao tác quan sát cụ thể. **[CẦN BỔ SUNG: ca browser, ảnh/video và biên bản theo vai trò tại cùng phiên bản; chưa dùng bản QA cũ thay cho minh chứng chạy mới.]**

## 6.3. TRUY VẾT TEST CASE VỚI ACCEPTANCE CRITERIA

### 6.3.1. Nguyên tắc truy vết

Quan hệ truy vết được tổ chức theo `FR/UC → AC ghép → ca thử → tầng → kết quả → minh chứng`. Một AC có thể gồm nhiều mệnh đề và cần nhiều ca thuận, âm hoặc biên. Một ca cũng có thể liên quan nhiều AC; việc dẫn lại ca không làm tăng số ca thực chạy. Các mã API-U/API-H/API-I/API-R, WEB-N, SHARED-N, CLIENT-N và AI-P là ID tra cứu bản ghi của đúng đợt này.[^c6-truy-vet]

[Bảng truy vết đầy đủ](TRUY_VET_KIEM_THU_CHUONG_6.md) giữ nguyên 129 nội dung AC từ SRS, kèm ID, trạng thái từng ca và giới hạn bằng chứng. Dữ liệu tương ứng có trong [ac-traceability.json](minh-chung/chuong-6/2026-12-18/ac-traceability.json). Đây là phần hồ sơ kiểm thử phục vụ Phụ lục F; ma trận Chương 3 tiếp tục là danh mục AC nguồn ở mốc phân tích. Số chương/mục trong câu AC trích nguyên văn là của SRS; phần hướng dẫn của hai bảng chỉ rõ mục tương ứng trong báo cáo.

**Bảng 6.8. Trạng thái bản đồ truy vết hiện tại**

| Trạng thái | Số AC | Cách hiểu |
|---|---:|---|
| Bằng chứng một phần | 74 | Có ít nhất một ca liên quan đạt; chưa bao phủ hết mệnh đề/điều kiện của AC |
| Chỉ có ca bỏ qua | 14 | Các ca được gắn đều thuộc phần chưa thực thi; chưa có kết quả đạt cho phần đã gắn |
| Chưa gắn | 41 | Chưa đối chiếu ca cụ thể trong lần lập bảng; không kết luận repository không có test |
| **Tổng** | **129** | Mọi AC đều còn trạng thái nghiệm thu **Chưa kết luận** |

Số 74 phản ánh thao tác truy vết có bằng chứng liên quan, không phải tử số tỷ lệ đạt hoặc tỷ lệ bao phủ yêu cầu. Đặc biệt, một AC bao gồm cả service, DB và UI chưa được nghiệm thu chỉ vì nhánh service đã đạt.

### 6.3.2. Các ánh xạ đại diện

**Bảng 6.9. Ví dụ từ AC đến ca thử và giới hạn kết luận**

| AC | Ca tham chiếu | Bằng chứng có được | Phần chưa kết luận |
|---|---|---|---|
| FR-1.1/AC-02 | API-U-0104–0107 | Khóa ở lần sai thứ năm, chặn mật khẩu đúng trong hạn khóa, cho đăng nhập lại và xóa bộ đếm | Chưa có browser/DB acceptance toàn luồng |
| FR-1.1/AC-03 | API-H-0013; API-I-0025 | HTTP dùng mock từ chối phiên thu hồi | Ca refresh/logout thật đang bỏ qua |
| FR-1.8/AC-04 | API-U-0293 | Kết quả lịch sử duyệt không chia sẻ email trong fixture | Chưa có bộ ảnh và truy vấn tích hợp cho mọi trạng thái |
| UC-AI-01/AC-03 | API-U-0683 | Sinh nháp trả các phần mà không lưu giáo án | Chưa nghiệm thu thao tác người dùng nhận và lưu DRAFT |
| UC-AI-07/AC-01 | API-U-0688, 0690–0692 | UTF-8, loại tệp, rỗng/nhị phân và vượt giới hạn bị xử lý | Chưa có tập tài liệu thực đa dạng được xác nhận |
| FR-3.1/AC-02 | API-U-0181, 0183, 0187; API-I-0047 | Review cũ bị chặn, phát hành bản đã review, phụ huynh không thấy nháp ở service | Cạnh tranh sửa/phát hành trên DB chưa chạy |
| FR-3.2/AC-05 | API-U-0198, 0204 | Retry tối đa hai lần và ngân sách chung/fallback trong test | Chưa đo hạn tổng request thật hoặc chất lượng văn bản |
| FR-3.6/AC-02 | API-U-0599, 0601, 0603; API-H-0088 | Replay từ chối đáp án giả và xử lý lặp event | Chưa xác nhận mọi race lưu event trên DB thật |
| FR-4.1/AC-03 | API-U-0237, 0238, 0242–0245, 0252 | Thiếu/hết bằng chứng không được thay bằng kết quả cũ đủ bằng chứng | Chưa nghiệm thu scheduler, DB và hiển thị toàn chuỗi |
| FR-4.2/AC-01 | API-U-0072, 0074–0079 | Cửa sổ ADAPT, biên tăng/giảm và giới hạn mức | Chưa xác nhận mọi khóa tách trạng thái được lưu đúng trong DB |
| FR-5.3/AC-04 | API-I-0020 và đối chiếu controller ở Chương 4 | Có ca tích hợp gửi lặp/roster/revision nhưng đang bỏ qua | Chưa dùng đối chiếu tĩnh thay cho test HTTP bắt buộc trường |
| FR-5.5/AC-03 | API-U-0618, 0667 | Service giữ FAMILY riêng chủ sở hữu và chặn giáo viên giao | Chưa xác nhận mọi endpoint/vai trò trong luồng thật |

FR-1.1/AC-02 dùng đúng SRS đã đồng bộ: năm lần sai được cộng dồn và khóa 15 phút khi đủ ngưỡng, không có cửa sổ 15 phút để đếm lần sai. Với FR-5.3/AC-04, FIXED bắt buộc requestKey/expectedChildIds; ADAPTIVE còn bắt buộc expectedRows tại controller. Hai điểm này không được đổi lại theo lời mô tả cũ hoặc tính optional ở shared schema.[^c6-thong-nhat]

### 6.3.3. Ca âm, ca biên và khoảng trống còn lại

**Bảng 6.10. Những điều kiện đặc thù cần giữ trong bộ nghiệm thu**

| Chủ đề | Bằng chứng hiện có | Phần cần bổ sung trước kết luận đầy đủ |
|---|---|---|
| GameContent và phiên bản | Service kho kiểm tra review/proof; shared có ca runtime/schema; API-H-0080 kiểm tra preview | Lập ánh xạ schemaVersion 1/2 và từng GameType rõ ràng; phân biệt schemaVersion với versionNumber |
| Điểm phiên | Trọng số v3, điểm 0/null, hint và v2 lịch sử có ca domain | Nối toàn bộ nhánh với lưu CE một lần và đọc lịch sử thực |
| Cửa sổ hồ sơ | Ca biên ngày địa phương, thiếu phiên/ngày/phiên bản/nhiệm vụ và tuổi | Chuỗi DB–sweeper–API–UI khi hết hạn; quyền SCHOOL/HOME thật |
| Cửa sổ ADAPT | Ca biên 85, dưới 85, dưới 40 và phiên đúng mức đích | Không dùng cửa sổ 30 ngày lịch của hồ sơ thay cửa sổ 30×24 giờ của ADAPT; cần hồi quy DB |
| Replay và maxPlays | Lặp event/replay tại domain/service; ca mở phiên đồng thời có trong integration | Chạy PostgreSQL để kiểm tra khóa, giao dịch và giới hạn nhiều tab |
| Nguồn HOME và kho FAMILY | Bài nhà vẫn chơi khi có lớp; kho FAMILY riêng; WEB-N-0205 render lịch sử FAMILY không có level chỉ số | Chứng minh FAMILY không sinh CE/CDP/ADAPT trên chuỗi ghi thật; không suy HOME LIBRARY cũng bị loại |
| Nhận xét và consent | Ẩn nháp với phụ huynh, giới hạn lớp cũ tại service; ca consent/chuyển lớp trong integration | Chạy đủ truy vấn quyền sau chuyển/rời lớp và thao tác đang mở trang |
| Chuẩn 18 | API-U-0248 không tạo trạng thái tự động; API-U-0222 tổng hợp 15–17 | Không biến test này thành tuyên bố không có nhận xét thủ công chuẩn 18 hoặc đã đánh giá chuẩn 18 |
| Đa giám hộ | Service thông báo có fixture nhiều guardian đang hoạt động | Chưa xác nhận luồng UI thêm liên kết giám hộ; test fixture không chứng minh tính năng đó đã hoàn thiện |

Các khoảng trống là công việc kiểm chứng còn lại. Đợt biên soạn không tạo test sơ sài chỉ để gắn đủ 129 dòng; thay vào đó giữ phần chưa gắn để người rà soát xác định đúng trường hợp và dữ liệu cần chạy.

## 6.4. KẾT QUẢ KIỂM THỬ

### 6.4.1. Kết quả các lần chạy được chọn

Số ca được tính từ bản ghi của runner: assertionResults trong JSON Vitest, testcase trong JUnit XML và tổng TAP theo từng lệnh Node con. Không cộng số describe thành số tệp hoặc số ca, và không cộng bước build/typecheck của Turbo. Bốn ca chạy lại để chẩn đoán được công bố riêng, không cộng vào tổng lần chạy ban đầu.[^c6-ho-so]

**Bảng 6.11. Kết quả tự động ngày 18/12/2026**

| Nhóm | Tổng bản ghi ca | Đạt | Assertion thất bại | Bỏ qua/bị chặn | Exit | Nhận định |
|---|---:|---:|---:|---:|---:|---|
| API unit/service có coverage | 748 | 744 | 0 | 4 | 1 | 94/95 tệp đạt; một tệp lỗi beforeAll |
| HTTP API, phụ thuộc mô phỏng | 91 | 91 | 0 | 0 | 0 | 8 tệp đạt; chưa phải DB/browser E2E |
| Web chạy trong Node | 314 | 314 | 0 | 0 | 0 | Logic, hợp đồng hoặc render tĩnh tùy ca |
| Shared chạy trong Node | 108 | 108 | 0 | 0 | 0 | Không cộng type assertion compile thành ca |
| Ai-client chạy trong Node | 14 | 14 | 0 | 0 | 0 | Hợp đồng client trong điều kiện test |
| Python AI, provider mô phỏng | 53 | 53 | 0 | 0 | 0 | 3 tệp; không đánh giá provider thật |
| PostgreSQL integration | 51 | 0 | 0 | 51 | 0 | 8 tệp thu thập; toàn bộ thân ca bỏ qua |
| **Tổng, không gồm chẩn đoán** | **1.379** | **1.324** | **0** | **55** | **Không có exit gộp** | **Không gọi toàn bộ lần chạy thành công** |
| Chẩn đoán riêng route-protection | 4 | 4 | 0 | 0 | 0 | Ca lặp, loại khỏi tổng trên |

Không có assertion thất bại được báo cáo, nhưng một hook thiết lập suite đã thất bại nên lệnh API unit trả exit 1. Đây là khác biệt giữa kết quả thân test và trạng thái toàn lần chạy. Trong 55 bản ghi không đạt trạng thái passed, bốn ca bị hook chặn và 51 ca bị bỏ qua do thiếu cấu hình DB; không dùng chúng như ca đạt.

Lỗi xảy ra tại `route-protection.spec.ts`, trong `beforeAll` ở dòng 64, với thông báo `Hook timed out in 10000ms`. Hook nạp các controller để kiểm tra bảo vệ route. Chạy lại riêng tệp với `--maxWorkers=1`, không coverage và không sửa timeout hoặc source, cho kết quả 4/4 đạt. Điều kiện thực thi khác nhau nên kết quả này chỉ hỗ trợ chẩn đoán; chưa xác định nguyên nhân gốc và chưa thay thế lần coverage đầy đủ bị lỗi.[^c6-route]

Tất cả bản ghi trong Bảng 6.11 được thu từ bộ tự động đã có. Tỷ lệ tự động hóa toàn bộ kế hoạch cần mẫu số gồm cả ca thủ công/browser/NFR đã được duyệt; mẫu số đó chưa có. **[CẦN BỔ SUNG: danh mục ca nghiệm thu tổng thể và cách tính tỷ lệ tự động hóa. Không ghi 100% chỉ vì lần thu thập này dùng công cụ tự động.]**

### 6.4.2. Coverage của phạm vi ba module tính toán

Coverage V8 được giới hạn bằng ba mẫu include cho `gameplay`, `evaluation-profile` và `adaptive` trong `apps/api/src/modules`. Báo cáo chứa 38 tệp không phải test, gồm cả domain, application, infrastructure, presentation và module trong phạm vi được chọn. Kết quả không bao gồm mọi package của monorepo, và không đại diện riêng cho tất cả mã miền nghiệp vụ thuần.[^c6-coverage]

**Bảng 6.12. Coverage ghi nhận từ lần API unit có lỗi hook**

| Phạm vi | Số tệp | Dòng đã chạy/tổng (%) | Statement (%) | Branch (%) | Function (%) |
|---|---:|---|---:|---:|---:|
| Gameplay | 11 | 310/424 (73,11%) | 72,55 | 75,97 | 67,76 |
| Evaluation-profile | 15 | 696/853 (81,59%) | 79,76 | 70,85 | 75,96 |
| Adaptive | 12 | 246/291 (84,53%) | 83,28 | 74,35 | 78,78 |
| **Tổng phạm vi đã chọn** | **38** | **1.252/1.568 (79,84%)** | **78,44** | **72,93** | **74,29** |

Tổng được lấy theo số phần tử covered/total, không trung bình các phần trăm từng tệp. Giá trị tổng giữ nguyên cách hiển thị của runner; tỷ lệ theo module được tính từ tổng covered/total rồi cắt ở hai chữ số thập phân để nhất quán. Chẳng hạn 79,84% là giá trị công cụ xuất, không được tự làm tròn lại thành 79,85% trong bảng kết quả.

Tệp `coverage-final.json` giữ bản đồ vị trí, còn `coverage-summary.json` giữ các tổng. Coverage được xuất vì lệnh có `--coverage.reportOnFailure`, nên có số liệu không đồng nghĩa suite hoàn tất thành công. Không ghép kết quả HTTP hoặc chẩn đoán riêng vào báo cáo coverage này. So sánh với mục tiêu coverage cuối cần chốt đúng module, loại trừ và điều kiện một lần chạy hợp lệ; **[CẦN BỔ SUNG: định nghĩa metric và ngưỡng nghiệm thu được duyệt]**.

### 6.4.3. Kết quả đối với yêu cầu phi chức năng

**Bảng 6.13. Mục tiêu NFR nguồn và mức kiểm chứng hiện tại**

| NFR | Mục tiêu/điều kiện SRS | Bằng chứng hiện có | Kết luận tại mốc này |
|---|---|---|---|
| NFR-1 | Không AI: p95 ≤2 giây ở mức đến 50 người đồng thời | Test chức năng không phải tải đồng thời có dữ liệu chuẩn | Chưa đo; cần tập route, dữ liệu, phần cứng và log tải |
| NFR-2 | Giáo án/trò ≤20 giây; nhận xét ≤10 giây | Test deadline/retry bằng mock; cấu hình hạn yêu cầu/writer | Chưa đo provider và toàn request thật |
| NFR-3 | p95 ở 50 người tăng ≤20% so với 10 người, cùng môi trường | Chưa có hai phép đo so sánh tương ứng | Chưa đo |
| NFR-4 | Uptime ≥99% trong 14 ngày, probe mỗi phút | Chưa có chuỗi quan trắc 14 ngày | Chưa đo |
| NFR-5 | Argon2id ít nhất 19 MiB, time=2, parallelism=1; TLS ≥1.2 | Có test xác thực/quyền/CSRF và mô tả cấu hình ở Chương 5 | Chưa có bộ bằng chứng đầy đủ cho tham số và TLS triển khai; chưa kết luận đạt |
| NFR-6 | Bảo vệ dữ liệu khi lưu, khóa tách mã nguồn; bảo vệ kết quả và backup cần phương án cụ thể | Hiện trạng mã hóa tên/ngày sinh bằng AES-256-GCM đã được mô tả | Chưa xác nhận mã hóa toàn bộ dữ liệu, quản lý khóa và backup thực tế |
| NFR-7 | Lỗi kỹ thuật giáo án AI <1% trên ít nhất 200 đầu vào hợp lệ | 53 ca Python và ca API dùng dữ liệu/AI mô phỏng | Không dùng số test thay 200 yêu cầu thật; chưa đo |
| NFR-8 | Không tràn/che điều khiển ở 360×800, 768×1024, 1280×720 trên Chrome/Edge/Firefox | Render tĩnh không cung cấp quan sát browser/viewport | Chưa thực thi ma trận màn hình/trình duyệt |

Các hạn cập nhật hồ sơ, hiển thị kết quả, dashboard và thông báo cũng cần timestamp từ đầu vào tới đầu ra quan sát được. Chu kỳ sweeper 60 giây hoặc outbox 3 giây là cấu hình xử lý, không chứng minh dữ liệu luôn xuất hiện trong hạn yêu cầu. **[CẦN BỔ SUNG: phép đo đầu–cuối cho các hạn ≤5 phút/≤5 giây/≤30 giây theo từng luồng đã nêu trong SRS.]**

### 6.4.4. Kết quả AI và giới hạn diễn giải

Các nhánh đã có kiểm tra gồm đầu vào sai, lỗi provider không được retry, đầu ra thiếu phần, giới hạn deadline, hậu kiểm writer, nhánh mẫu và lỗi lưu một phần. Test ghi source AI/MOCK/TEMPLATE kiểm tra metadata theo fixture; ngay cả test mang title “records the accepted writer source AI” cũng không chứng minh có lời gọi model thật trong đợt này.[^c6-python][^c6-unit]

**Bảng 6.14. Phân biệt kiểm tra hợp đồng AI với đánh giá sử dụng thật**

| Nội dung | Kết quả có thể công bố | Phần chưa có dữ liệu |
|---|---|---|
| Sinh nháp giáo án | Service có ca không tự lưu, retry/deadline và từ chối tuổi/chuẩn sai | Số yêu cầu thật, tỷ lệ đầu ra dùng được, thời gian người lớn sửa |
| Sinh trò | HTTP có ca kiểm tra lại học liệu sau sinh và nhánh không cần AI | Tỷ lệ đúng metadata/đáp án của COUNTING trên tập đánh giá thật |
| Nháp nhận xét | Có ca hai lần gọi, hậu kiểm, fallback, source và partial success | Độ phù hợp nhận xét do chuyên gia/người dùng đánh giá |
| Độ trễ và độ tin cậy | Có thể khẳng định nhánh timeout/lỗi được mô phỏng và kiểm tra | p50/p95, số lỗi lần đầu/thử lại/cuối, tỷ lệ đạt hạn thật |
| Token và chi phí | Có kiểm tra quyền route báo cáo sử dụng | Token/giá/tỉ giá/chi phí thực của một bộ đánh giá xác định |

**[CẦN BỔ SUNG: tập đầu vào đã duyệt, tác vụ/model/prompt version, số lần gọi thật, lần thử, lỗi cuối, số đầu ra qua hậu kiểm và lưu được, token/chi phí cùng nguồn giá. Thiếu số liệu giữ là chưa xác định, không điền 0.]** Hiệu quả học tập hoặc tính phù hợp sư phạm cần phương pháp đánh giá riêng ở Chương 8; test phần mềm đạt không tự cung cấp kết luận đó.

## 6.5. QUẢN LÝ DEFECT

### 6.5.1. Cách ghi nhận và xử lý

Đợt này ghi các quan sát có thể kiểm tra từ log, chưa có căn cứ coi chúng là issue đã được nhóm phân công trên hệ thống quản lý. Các mã OBS-6-xx dưới đây chỉ phục vụ báo cáo. Không tự đặt mức Critical/Blocker, người phụ trách, ngày sửa hoặc commit sửa khi chưa được xác nhận.

Bảng 6.15 quy định thông tin cần giữ khi ghi nhận, phân công và kiểm tra lại defect. Quy trình này phục vụ hồ sơ báo cáo; chưa có xác nhận nhóm đã áp dụng đầy đủ trên hệ thống quản lý issue.

Sau khi xác định nguyên nhân và sửa, ca hồi quy phải chạy lại trong điều kiện liên quan. Kết quả một ca đơn lẻ đạt chưa đóng được lỗi xuất hiện ở lần chạy đầy đủ.

**Bảng 6.15. Luồng xử lý defect dùng cho hồ sơ báo cáo**

| Bước | Hồ sơ đầu ra | Điều kiện chuyển bước |
|---|---|---|
| Ghi nhận | ID, bước tái hiện, log, commit và phạm vi ảnh hưởng | Phân biệt quan sát với suy đoán nguyên nhân |
| Rà soát | Loại vấn đề: chức năng, hợp đồng AI, test/môi trường, chất lượng mã hoặc tài liệu | Xác nhận kỳ vọng theo AC và hiện trạng đã thống nhất |
| Phân công | Người xử lý, mức độ, ưu tiên và hạn | **[CẦN BỔ SUNG: quy tắc mức độ và quyết định của nhóm]** |
| Sửa | Liên kết issue–PR/commit và mô tả thay đổi | Chỉ ghi khi bản sửa thực sự tồn tại |
| Kiểm tra lại | Kết quả ca tái hiện và hồi quy liên quan ở mốc mới | Ghi đủ pass/fail/skip và môi trường |
| Đóng hoặc chấp nhận giới hạn | Người duyệt, lý do và phạm vi còn rủi ro | Không coi thiếu môi trường là lỗi đã sửa |

### 6.5.2. Các quan sát còn mở

**Bảng 6.16. Danh sách quan sát tại thời điểm viết Chương 6**

| ID | Quan sát và cách tái hiện | Ảnh hưởng | Trạng thái và kiểm tra lại |
|---|---|---|---|
| OBS-6-01 | Chạy lệnh API coverage trong hồ sơ: beforeAll route-protection quá 10.000 ms | Lệnh exit 1, bốn thân ca không chạy; chưa được ghi toàn suite đạt | Chưa xác định nguyên nhân. Chạy riêng không coverage, một worker: 4/4 đạt. Không sửa code/timeout; chưa có commit sửa |
| OBS-6-02 | Chạy integration khi không có TEST_DATABASE_URL | 51 ca bỏ qua; chưa chứng minh ràng buộc DB hoặc xử lý đồng thời | Thiếu điều kiện thực thi, không kết luận là lỗi chức năng. Cần môi trường test chuyên dụng và lần chạy thật |
| OBS-6-03 | Gọi launcher Python trong services/ai/.venv | Launcher tham chiếu đường dẫn Python312 không còn dùng được | Đã dùng interpreter 3.12 sẵn có cùng site-packages để chạy 53 ca đạt; chưa sửa venv hoặc kiểm chứng cài đặt sạch |
| OBS-6-04 | Lint Chương 5: Date.now trong render tại assignment-detail-page.tsx:213 | Một trong hai lỗi lint web; gate lint còn thất bại | Giữ nguyên; chưa có bản sửa hoặc lần lint hồi quy đạt |
| OBS-6-05 | Lint Chương 5: setPage trong effect tại admin-ai-history-page.tsx:49 | Lỗi lint web còn lại | Giữ nguyên; chưa có bản sửa hoặc xác nhận ảnh hưởng bằng browser |
| OBS-6-06 | So sánh hồ sơ yêu cầu với bằng chứng hiện có | Chưa có browser E2E/NFR và nhiều AC chưa kết luận | Khoảng trống kiểm chứng, chưa quy thành defect chức năng cụ thể |

OBS-6-04/05 dẫn lại cùng lần lint đã công bố ở Chương 5, không phải phát hiện mới từ một lần chạy lint khác. Lần đó có tổng hai error và mười warning; không đổi warning thành error hoặc tự khẳng định hai lỗi lint đã gây lỗi người dùng.[^c6-chat-luong]

**[CẦN BỔ SUNG: ID issue thật, mức độ đã thống nhất, người phụ trách, quyết định sửa/chấp nhận, PR/commit và kết quả hồi quy. Không có commit sửa được tạo trong lần biên soạn này.]**

### 6.5.3. Ảnh hưởng tới kết luận kiểm thử

Kết quả hiện có hỗ trợ việc rà soát thuật toán, hợp đồng và một phần kiểm soát quyền. Điều kiện hoàn tất kiểm thử sản phẩm chưa được đáp ứng: lần API coverage đầy đủ còn lỗi hook, toàn bộ 51 ca PostgreSQL chưa thực thi, chưa có browser E2E hoặc số đo NFR tại cùng mốc. Bảng truy vết chưa đánh dấu AC nào được nghiệm thu toàn bộ.

Vì chưa có sổ defect đã rà soát đầy đủ và tiêu chí phân loại được xác nhận, báo cáo chưa thể tuyên bố “0 Critical/Blocker” hoặc “đạt mọi yêu cầu”. Những phần chưa kiểm chứng được giữ trong hồ sơ để xác định phạm vi chạy tiếp và quyết định nghiệm thu; chúng không được điền bằng kết quả dự kiến.

[^c6-srs]: SRS người dùng cung cấp tại `nguon/LumiKids_SRS.md`; [Chương 3](BAO_CAO_CHUONG_3.md), [ma trận 129 AC](MA_TRAN_AC_CHUONG_3.md) và [đề cương được duyệt](DE_CUONG_CHI_TIET_BAO_CAO_LUMIKIDS.md).
[^c6-thong-nhat]: [Quy tắc viết báo cáo, các điểm đã thống nhất](QUY_TAC_VIET_BAO_CAO.md), [Chương 4](BAO_CAO_CHUONG_4.md). Giữ hiện trạng phụ huynh–trẻ/chuẩn 18; phân biệt schemaVersion/versionNumber, gameType và CriterionLevel; SRS đã đồng bộ khóa đăng nhập và trường bắt buộc giao bài ở giai đoạn trước.
[^c6-ho-so]: [Hồ sơ kết quả Chương 6](minh-chung/chuong-6/2026-12-18/README.md), [chỉ mục ca](minh-chung/chuong-6/2026-12-18/case-index.json).
[^c6-moi-truong]: [Môi trường và hash cấu hình](minh-chung/chuong-6/2026-12-18/environment.json), [metadata Python](minh-chung/chuong-6/2026-12-18/ai-pytest-run.json).
[^c6-unit]: [Log API unit/coverage](minh-chung/chuong-6/2026-12-18/api-unit-coverage.txt), [kết quả JSON](minh-chung/chuong-6/2026-12-18/api-unit-results.json); mã test tiêu biểu: [session-performance](../apps/api/src/modules/gameplay/domain/session-performance.spec.ts), [assessment-profile](../apps/api/src/modules/evaluation-profile/domain/assessment-profile.spec.ts), [adaptive-state](../apps/api/src/modules/adaptive/domain/adaptive-state.spec.ts).
[^c6-integration]: [Log integration](minh-chung/chuong-6/2026-12-18/api-integration.txt), [JSON kết quả](minh-chung/chuong-6/2026-12-18/api-integration-results.json), [metadata](minh-chung/chuong-6/2026-12-18/api-integration-run.json), [cấu hình](../apps/api/vitest.config.integration.ts).
[^c6-http]: [Log HTTP](minh-chung/chuong-6/2026-12-18/api-http.txt), [JSON kết quả](minh-chung/chuong-6/2026-12-18/api-http-results.json), [metadata](minh-chung/chuong-6/2026-12-18/api-http-run.json), [cấu hình](../apps/api/vitest.config.e2e.ts).
[^c6-node]: [Log Node/Turbo](minh-chung/chuong-6/2026-12-18/workspace-node-tests.txt), [metadata](minh-chung/chuong-6/2026-12-18/workspace-node-run.json).
[^c6-python]: [Log pytest](minh-chung/chuong-6/2026-12-18/ai-pytest.txt), [JUnit XML](minh-chung/chuong-6/2026-12-18/ai-pytest-results.xml), [metadata](minh-chung/chuong-6/2026-12-18/ai-pytest-run.json).
[^c6-route]: [Lần chạy lại route-protection](minh-chung/chuong-6/2026-12-18/api-route-focused.txt), [metadata chẩn đoán](minh-chung/chuong-6/2026-12-18/api-route-focused-run.json), [source hook](../apps/api/src/common/security/route-protection.spec.ts:64).
[^c6-coverage]: [Coverage summary V8](minh-chung/chuong-6/2026-12-18/api-coverage/coverage-summary.json), [bản đồ vị trí](minh-chung/chuong-6/2026-12-18/api-coverage/coverage-final.json); phép tổng hợp theo module và danh sách 38 tệp tại [case-index.json](minh-chung/chuong-6/2026-12-18/case-index.json).
[^c6-truy-vet]: [Bảng truy vết Chương 6](TRUY_VET_KIEM_THU_CHUONG_6.md), [dữ liệu truy vết](minh-chung/chuong-6/2026-12-18/ac-traceability.json).
[^c6-chat-luong]: [Kết quả chất lượng Chương 5](minh-chung/chuong-5/2026-12-18/README.md), [log lint](minh-chung/chuong-5/2026-12-18/lint.txt).
[^c6-nhat-ky]: [Nhật ký AI hỗ trợ biên soạn](NHAT_KY_AI_BIEN_SOAN_BAO_CAO.md); phần sinh viên đã rà soát/chấp thuận và người chịu trách nhiệm cuối còn cần xác nhận.
