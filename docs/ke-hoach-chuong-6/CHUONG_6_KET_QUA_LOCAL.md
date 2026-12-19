# CHƯƠNG 6. KIỂM THỬ PHẦN MỀM

Ngày 19/12/2026, nhóm kiểm thử LumiKids trên máy cục bộ ở năm tầng. Các bộ kiểm thử chức năng, hợp đồng và trình duyệt ghi nhận 1.495 lượt đạt. Trong hai lần đo hiệu năng, thời gian phản hồi ở phân vị 95 đều dưới 2 giây khi có 50 người dùng ảo, nhưng mức tăng so với 10 người dùng vượt ngưỡng 20%. Đây là điểm chưa đạt của đợt kiểm thử.

## 6.1. Kế hoạch kiểm thử

### 6.1.1. Phạm vi và căn cứ

Căn cứ kiểm thử gồm [SRS](../nguon/LumiKids_SRS.md), [rubric của khoa](../Rubric.md) và 40 chỉ số trong bản cam kết. Phiên bản SRS-114AC-2026-12-19 tổ chức 28 yêu cầu thành 16 nhóm chức năng. Trong số 114 tiêu chí chấp nhận (AC), 15 tiêu chí ghép có hai điều kiện. [Bảng chuyển đổi](DOI_CHIEU_129_114_AC.md) bảo toàn 129 nội dung điều kiện. Nghiệm thu một AC ghép đòi hỏi minh chứng cho cả hai điều kiện.

| Phạm vi | FR/UC | AC | Điều kiện kiểm tra |
|---|---:|---:|---:|
| Tài khoản, quyền truy cập, hồ sơ trẻ và lớp học | 9 | 30 | 39 |
| Soạn, nhập và quản lý giáo án | 4 | 14 | 17 |
| Chơi, ghi sự kiện và nhận xét | 6 | 29 | 30 |
| Hồ sơ nhận thức, thích ứng và gia đình | 4 | 17 | 18 |
| Kho trò chơi, giao bài và theo dõi | 5 | 24 | 25 |
| **Tổng** | **28** | **114** | **129** |

Mười ngày được phân bổ thành các giai đoạn chuẩn bị dữ liệu và môi trường, bổ sung ca theo mức rủi ro, chạy hồi quy, đo hiệu năng, đối chiếu minh chứng và chốt kết quả. Bảng Test Plan ghi lịch dự kiến và tình trạng thực tế. Kết quả dưới đây phản ánh các lượt chạy ngày 19/12, chưa bao gồm toàn bộ thời gian kế hoạch. Người thực hiện chuẩn bị dữ liệu và báo cáo kết quả. Người duyệt kiểm tra từng điều kiện, xác nhận phạm vi và lưu biên bản tại bảng Requirements.

### 6.1.2. Môi trường và dữ liệu

Mã nguồn ở nhánh dev dựa trên commit `bd8a1c66b8b882db1b5010f35a041f289fbe33a3`, có thay đổi kiểm thử chưa commit. Các tệp kiểm thử được nhận diện thêm bằng SHA-256 trong [sổ ca chạy](../../output/c6-run/registry.json). Môi trường dùng Windows, Node.js 22.20.0, pnpm 10.34.9, Python 3.12, PostgreSQL 16, Vitest 4.1.12 và Playwright 1.56.1.

Các bài tích hợp chạy trên PostgreSQL tạm với cơ sở dữ liệu có hậu tố `_test`. Hành trình trình duyệt và đo tải dùng các container độc lập, cổng loopback cấp động, tài khoản giả và thông tin trẻ tổng hợp. Mỗi lượt tạo lược đồ bằng migration rồi dừng container khi kết thúc. Dịch vụ AI được kiểm tra ngoại tuyến. Các ca thử không gửi dữ liệu sang nhà cung cấp AI.

Điều kiện bắt đầu gồm build thành công, có dữ liệu và trình duyệt tương ứng, kết nối được cơ sở dữ liệu thử, xác định rõ kết quả mong đợi. Điều kiện kết thúc theo TC2.5 mức 5 gồm kế hoạch rõ ràng, ít nhất bốn tầng, độ phủ dòng lõi và tỷ lệ tự động hóa đều từ 70%, toàn bộ ca trên CI cuối đạt, không còn lỗi Critical hoặc Blocker, có truy vết tới AC cùng ca âm và ca biên. Chỉ số chưa đủ dữ liệu được giữ trong phạm vi báo cáo.

## 6.2. Các tầng kiểm thử

**Bảng 6.1. Số ca và số lượt thực thi trong bộ kết quả được chọn**

| Tầng | Công cụ | Ca tự động riêng biệt | Lượt chạy | Lượt đạt | Lượt không đạt |
|---|---|---:|---:|---:|---:|
| Unit và dịch vụ | Vitest, node:test, pytest ngoại tuyến | 1.288 | 1.288 | 1.288 | 0 |
| Tích hợp | Vitest, PostgreSQL và Prisma | 74 | 74 | 74 | 0 |
| API | NestJS, Supertest | 106 | 106 | 106 | 0 |
| E2E/UI | Playwright | 5 | 27 | 27 | 0 |
| Phi chức năng | k6 và phép đối chiếu p95 | 2 | 4 | 2 | 2 |
| **Tổng** | | **1.475** | **1.499** | **1.497** | **2** |

Nhóm unit và dịch vụ gồm 797 ca Vitest, 316 ca web, 108 ca thư viện dùng chung, 14 ca AI client và 53 ca Python. Một số ca Node chỉ dựng giao diện tĩnh. Bộ API dùng dịch vụ mô phỏng để kiểm tra hợp đồng HTTP, xác thực, quyền và dữ liệu đầu vào. Các ca HTTP đi qua PostgreSQL được tính một lần ở tầng tích hợp.

Hai kịch bản đăng nhập chạy trên ba kích thước màn hình của Chrome, Edge, Firefox và Chromium, tạo 24 lượt. Ba hành trình Chrome còn lại kiểm tra giáo viên giao bài đồng hồ, trẻ hoàn thành và giáo viên xem kết quả, giáo viên tạo rồi mở lại giáo án, phụ huynh tạo và xem hồ sơ. Biểu mẫu đăng nhập giả lập phản hồi làm mới phiên ẩn danh. Ba hành trình dùng dịch vụ đăng nhập thật trên máy. [Báo cáo trình duyệt](../../output/chuong6-preparation/e2e-local-full-matrix-c6-02/results.json) không ghi nhận ca bỏ qua hay ca phải chạy lại mới đạt.

Hai phép đo hiệu năng sử dụng chung dữ liệu của mỗi đợt tải. Mỗi phép đo được đánh giá ở hai đợt riêng, vì vậy có bốn kết quả đánh giá từ hai đợt tải. Số yêu cầu HTTP trong k6 không được cộng vào số ca kiểm thử. Lượt dò ban đầu dùng chung một tài khoản được lưu riêng trong Defect Log.

## 6.3. Truy vết với tiêu chí chấp nhận

**Bảng 6.2. Ví dụ liên kết từ tiêu chí tới kiểm thử**

| Điều kiện | Ca trong phụ lục | Căn cứ và giới hạn |
|---|---|---|
| UC-AI-02/AC-04(a) | DB-EBF17CFD | Hai lần lưu đồng thời cùng revision, chỉ một lần thành công. Tiêu đề và khối nội dung thuộc cùng phiên bản. |
| UC-AI-02/AC-04(b) | DB-36DB23DE | Đổi tên và revision giáo án gốc, kiểm tra bản chụp gắn với bài giao vẫn giữ phiên bản ban đầu. |
| FR-3.6/AC-03 | UT-EFBAB0F1, UT-F160D78C, DB-F65DE407 | Kiểm tra thứ tự và thời lượng giữa hai lô, bao gồm thời gian âm, bằng 0 và vượt giới hạn lưu trữ. Đối chiếu lại nhật ký một phiên thật trên cơ sở dữ liệu thử. |
| FR-4.1/AC-02 | UT-A46AACBA, UT-81F5D2D6 | Đối chiếu bằng tay hai chuỗi cho điểm 60 và 85 ở nhóm 3–4 tuổi. |
| FR-4.2/AC-01 | UT-86177A7B | Hai phiên đạt 39 và 41 có trung bình 40. Giữ mức MEDIUM vì điều kiện giảm là nhỏ hơn 40. |
| FR-4.3/AC-03 và AC-04 | DB-926C24D5, DB-109EFEC6 | Hai tiến trình cạnh tranh giao thông báo. Bản ghi đã thất bại 10 lần phải ngừng tự động nhận lại. |
| FR-5.3/AC-06 | HTTP-9FE620E6, HTTP-512BF2CD, HTTP-24F556AB, HTTP-DC8B604B | API từ chối 0 và 101 lượt, chấp nhận 1 và 100 lượt. |
| FR-5.5/AC-03 | DB-7052F3E9 | Tạo điểm đối chứng bằng trò LIBRARY, hoàn thành trò FAMILY, thêm và sửa nhận xét. So sánh bảng điểm và trạng thái thích ứng sau từng thao tác. |

Ma trận có 129 dòng điều kiện với mã trước và sau khi tổ chức lại SRS. Có 332 mã ca tự động được dẫn trực tiếp trong ma trận, một ca có thể liên quan nhiều điều kiện. Các liên kết gồm đối chiếu lịch sử khớp lại theo tệp và tên, cùng liên kết bổ sung theo hành vi. Những ca hồi quy khác được giữ trong Test Cases và Test Execution. Liên kết chỉ dẫn tới minh chứng cần xem. Việc xác nhận đủ mọi nhánh và kết quả theo từng điều kiện được ghi riêng trong Requirements. Tại thời điểm tổng hợp chưa có AC nào được ghi kèm biên bản duyệt trong workbook.

## 6.4. Kết quả kiểm thử so với cam kết

### 6.4.1. Độ phủ, tự động hóa và tiêu chí hoàn tất

**Bảng 6.3. Kết quả theo TC2.5**

| Chỉ số | Cam kết | Kết quả đợt thử | Kết luận |
|---|---|---|---|
| Tầng kiểm thử | ≥4 | 5 | Đã thực hiện |
| Độ phủ dòng lõi | ≥70% | 1.265/1.572 = 80,47% | Đạt trong phạm vi đo |
| Tự động hóa | ≥70% | 1.475/1.630 = 90,49% | Đạt theo danh mục đề xuất |
| Tỷ lệ ca đạt trong kế hoạch | 100% | 1.474/1.630 = 90,43% | Chưa đạt |
| Tỷ lệ đạt trên CI cuối | 100% | Chưa có lượt CI cho thay đổi hiện tại | Chưa xác nhận |
| Critical hoặc Blocker còn mở | 0 | Chưa đối chiếu tracker tại thời điểm chốt | Chưa xác nhận |
| Truy vết và ca âm, biên | Đủ AC | 114 AC, 129 điều kiện có liên kết | Cần duyệt từng điều kiện |

Phạm vi V8 gồm toàn bộ tệp nguồn TypeScript được công cụ tính trong ba thư mục gameplay, evaluation-profile và adaptive của API. Độ phủ được tính từ tổng số dòng thực thi, không lấy trung bình số phần trăm của từng tệp. [Báo cáo gốc](../../output/c6-run/core/coverage-summary.json) ghi nhận 78,91% câu lệnh, 73,98% nhánh và 74,13% hàm. Các tỷ lệ trên không đại diện toàn bộ monorepo. Build, typecheck và lint hoàn tất với mã thoát 0. Riêng bộ lint API báo 9 cảnh báo và 0 lỗi.

Mẫu số 1.630 là quy ước của phụ lục cho lần lập kế hoạch này. Ngoài 1.475 ca tự động, còn 129 bước đối chiếu điều kiện, 11 kịch bản vòng đời trò và 15 quy trình đo hoặc thực nghiệm chưa chạy. Mỗi quy trình được tính một lần, không tính từng người tham gia hay mỗi yêu cầu AI thành một ca. Khi thay đổi quy ước hoặc tách thêm ca, cần tính lại mẫu số. Con số 90,49% chưa phải tỷ lệ được khoa xác nhận. Trong các ca đã chạy, một ca so sánh mức tăng p95 không đạt ở cả hai lần.

### 6.4.2. Đối chiếu nghiệp vụ

- **KPI-01.** Năm bộ dữ liệu cho điểm 0, 40, 60, 85 và 100 đều khớp kỳ vọng từ ScoreCE đến ScoreCDP và LEVEL. Ví dụ, với 20 mục chấm điểm, 11 mục đúng lần đầu, một mục đúng lần hai, một mục đúng lần ba và một mục đúng sau gợi ý, tổng trọng số là 12. Điểm phiên là 60, tương ứng LEVEL_3. Mỗi chỉ số ở mẫu này có ba phiên trên hai ngày, hai phiên bản. Các chỉ số có điểm bằng nhau nên phép tổng hợp giữ mức 60. Những ca hỗn hợp và thiếu dữ liệu nằm riêng trong bộ đánh giá hồ sơ.
- **KPI-02.** 13/13 ca ADAPT-1 đạt, gồm các ngưỡng 40 và 85, số phiên tối thiểu, giới hạn tăng giảm và cửa sổ thời gian.
- **KPI-03.** Kho thử có 1/96 tổ hợp được yêu cầu, là CLOCK_TIME, 5–6 tuổi, EASY. Mẫu số được tính từ 10 loại trò × 3 nhóm tuổi × 3 mức khó, cộng 2 nhóm tuổi × 3 mức cho CLOCK_TIME. [Dữ liệu từng tổ hợp](../../output/chuong6-preparation/e2e-local-full-matrix-c6-02/library.log) chỉ mô tả fixture của hành trình. Chưa thể dùng để đánh giá kho triển khai hoặc khẳng định 11 mẫu đã hoàn thành đủ vòng đời.
- **KPI-08.** Trong một kịch bản có đối chứng, lượt chơi FAMILY và chỉnh sửa nháp nhận xét không làm thay đổi bản ghi đánh giá và trạng thái thích ứng. Phân biệt nguồn nội dung FAMILY với bối cảnh HOME. Trò LIBRARY chơi ở nhà có thể đóng góp điểm khi đủ điều kiện.
- **KPI-14.** Ba lượt phân loại với 0, 1 và 2 lần thử lại đều khớp nhật ký sau khi gọi HTTP và gửi lặp. Thêm 14 ca kiểm tra riêng hợp đồng lưu và đọc lại sự kiện trong PostgreSQL. Các ca lưu trữ đi thẳng qua repository, chưa kiểm chứng đầy đủ 11 trò từ giao diện.

### 6.4.3. Hiệu năng

Kịch bản k6 lần lượt đọc danh sách lớp, danh sách giáo án và cấu hình trang. Mỗi người dùng ảo có tài khoản giáo viên riêng, nghỉ một giây giữa hai yêu cầu. Mỗi mức tải kéo dài 60 giây. Đăng nhập, khởi động và các yêu cầu AI nằm ngoài thời gian đo. Phân vị p95 được tính trên thời lượng HTTP của cả ba đường dẫn.

| Lần đo | Thành công ở 10 VU | p95 ở 10 VU | Thành công ở 50 VU | p95 ở 50 VU | Mức tăng |
|---|---:|---:|---:|---:|---:|
| 01 | 599/599 | 31,82 ms | 2.950/2.950 | 77,02 ms | 142,06% |
| 02 | 590/590 | 54,04 ms | 2.940/2.940 | 98,54 ms | 82,33% |

Mức tăng bằng (p95 tại 50 VU − p95 tại 10 VU) / p95 tại 10 VU × 100%, tính trước khi làm tròn. Lần thứ hai diễn ra sau khi các bộ kiểm thử khác đã dừng. Cả hai lần đạt TECH-01 và không đạt TECH-02 theo [kết quả tự kiểm tra](../../output/c6-run/load-results.jsonl). Các tài khoản mới có ít dữ liệu. Cần đo tiếp theo từng đường dẫn với số lớp và giáo án đại diện, đồng thời ghi tài nguyên CPU, thời gian truy vấn và thời gian chờ kết nối để xác định nguyên nhân.

### 6.4.4. Vấn đề còn mở và điều kiện nghiệm thu

Lỗi hành trình quay về màn hình đăng nhập liên quan tới giới hạn làm mới phiên. Sau khi tách kiểm tra biểu mẫu ẩn danh, các hành trình đăng nhập thật chạy thành công. Một ca sửa nhận xét thiếu trường kiểm tra phiên bản đã được sửa trong dữ liệu kiểm thử. Các lần đo dùng chung tài khoản được giữ để giải thích thay đổi thiết kế tải. Không hạ ngưỡng hay thay đổi giới hạn tần suất của sản phẩm.

Trong 40 chỉ số cam kết, các phép đo AI thật, gồm ít nhất 200 yêu cầu giáo án và 30 bản nháp nhận xét, nằm ngoài đợt chạy ngoại tuyến. Chưa có dữ liệu staging công khai, TLS trên môi trường triển khai, 14 ngày theo dõi, thực nghiệm với giáo viên, phụ huynh và trẻ, điểm SUS hoặc kết quả cải tiến sau phản hồi. Chỉ tiêu 14 ngày cần log trước ngày đầu của kế hoạch 10 ngày hoặc phải kéo dài kỳ quan sát. Chương 1 còn cần dữ liệu khảo sát và phân tích giải pháp cụ thể. Chi tiết từng mục nằm tại Commitment Metrics.

**Kết luận.** Hệ thống có bằng chứng thực thi năm tầng kiểm thử và đạt ngưỡng độ phủ dòng lõi. Kết quả hiện tại chưa đủ để xác nhận toàn bộ cam kết hoặc mức 5 TC2.5. Trước khi chốt, cần xử lý mức tăng p95, hoàn thành kiểm tra kho trò, duyệt ma trận, bổ sung dữ liệu còn thiếu và đối chiếu CI cùng danh sách lỗi trên đúng phiên bản phát hành.

[Phụ lục F gồm chín bảng kiểm thử](../../outputs/01a28c7e-bcd3-70e2-b0b7-d7d127b0435c/LumiKids-Chuong-6.xlsx) và [hướng dẫn mở minh chứng](HUONG_DAN_MINH_CHUNG_LOCAL.md).
