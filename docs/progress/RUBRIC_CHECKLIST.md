# LumiKids · Đối chiếu Mức 5 ngày 16/12/2026

**9/42 chỉ số có bằng chứng đạt ngưỡng tham chiếu (21,4%).** Riêng TC2 về thiết kế, sản phẩm, kỹ thuật và thực nghiệm đạt **8/31 (25,8%)**. Trong đó phần chất lượng mã, kiểm thử và vận hành TC2.4–2.6 đạt **5/16 (31,3%)**.

Đây là tỷ lệ có minh chứng theo [bảng metric mục 5](../Rubric.md#L255). Mỗi dòng áp dụng được tính một lần. Dấu [x] ghi nhận ngưỡng đã quan sát tại phiên bản nêu bên dưới. Ô trống có thể là đang làm, chưa đo hoặc chưa đạt. Không cộng điểm một phần. Loại dòng dành cho nhóm không dùng AI. Hai điều kiện quy trình và TC6 được kiểm riêng. Mục 4 còn có yêu cầu định tính và mục 8 quy định hồ sơ phải nộp.

**Chưa thể quy thành điểm trên 10 hay phần trăm chức năng hoàn thành.** Điểm chính thức dùng trọng số, mức và bước điểm tại mục 1, 3, 4. Khối lượng hoàn thành cần mẫu số từ bản cam kết. Cần cập nhật các ngưỡng nếu bản ký với GVHD khác bảng tham chiếu.

| Nhóm | Điểm tối đa | Đã xác minh / số chỉ số | Việc quyết định tiếp theo |
|---|---:|---:|---|
| TC1 · Nhu cầu | 10 | 1/3 | Xác thực mẫu, so sánh giải pháp, chốt KPI |
| TC2.1 · Yêu cầu và thiết kế | 10 | 3/4 | Đối chiếu sơ đồ với mã |
| TC2.2 · Sản phẩm | 10 | 0/4 | Nghiệm thu theo cam kết và triển khai |
| TC2.3 · Kiểm soát AI | 5 | 0/3 | Đối chiếu phần sinh viên tự rà soát |
| TC2.4 · Chất lượng mã | 10 | 4/6 | Đo lịch sử Git và review |
| TC2.5 · Kiểm thử | 5 | 1/5 | Đo coverage core và truy vết AC |
| TC2.6 · Vận hành | 5 | 0/5 | CD, lịch sử triển khai, cảnh báo |
| TC2.7 · Người dùng | 5 | 0/4 | UAT và đo lại sau cải tiến |
| TC3 · Thuyết trình | 10 | 0/2 | Demo có bấm giờ |
| TC4 · Luận văn | 10 | 0/4 | Kiểm bản nộp |
| TC5 · Phản biện | 15 | 0/2 | Phiếu đánh giá vấn đáp |
| TC6 · Kết quả nổi bật | 5 | Xét riêng | Hội đồng xét từng kết quả có minh chứng |

## Điều kiện dự bảo vệ cần kiểm tra trước

- [ ] Đối chiếu phiếu đăng ký, phân công, bản cam kết sản phẩm và metric có chữ ký trước mốc 50% cùng kết luận bộ môn. Chưa thấy đủ hồ sơ trong repo. Nếu thực tế không đáp ứng G1 thì không đủ điều kiện bảo vệ.
- [ ] Kiểm tra sổ GVHD, ít nhất một lần báo cáo mỗi tuần và duyệt hai tuần một lần. [Báo cáo tuần](2026-W51.md) đang là bản nháp. Tuần có commit không chứng minh đã gặp GVHD.

Xem [G1–G10 và 12 hồ sơ bắt buộc](../Rubric.md#L334). Thiếu minh chứng giới hạn tiêu chí tương ứng dưới Mức 4. G7 giới hạn TC2.7 ở Mức 1 nếu không có thực nghiệm thật.

## Checklist đo lường

### TC1 · Nhu cầu

- [x] Đủ số dòng cho ngưỡng 30 phiếu. Kiểm tra riêng trang đầu XLSX ngày 16/12 có một dòng tiêu đề và 30 dòng với 12 ô có nội dung mỗi dòng. Có 30 bộ câu trả lời khác nhau sau khi bỏ cột thời gian. Chưa chứng minh 30 người duy nhất hoặc đúng đối tượng. #48 cần lưu phương pháp, biên bản và thống kê ẩn danh, loại phiếu không hợp lệ rồi tính lại.
- [ ] So sánh ít nhất 3 giải pháp cùng bài toán, nêu khoảng trống và phạm vi LumiKids.
- [ ] Xác nhận ít nhất 5 KPI nghiệp vụ có đơn vị, cách đo và mốc nghiệm thu trong cam kết Bước 3.

### TC2.1 · Phân tích và thiết kế

- [x] [SRS mục 4](../../system.md) có 24 FR và 4 UC-AI, cả 28/28 mục có AC, tổng 129 AC. Đếm tiêu đề cấp 4 bắt đầu bằng FR hoặc UC và các dòng AC ngay dưới mỗi mục. Phạm vi đo là SRS hiện có.
- [x] SRS mục 8.1–8.4 có 4 loại sơ đồ gồm ngữ cảnh, thành phần, trình tự và quan hệ dữ liệu.
- [x] SRS mục 7 có 8 NFR. NFR-1, 2, 3, 4, 5, 7, 8 có ngưỡng hoặc kích thước định lượng. Đánh dấu cho đặc tả, kết quả chạy còn phải đo.
- [ ] Lưu đối chiếu ngẫu nhiên 5/5 điểm sơ đồ với mã ở cùng SHA. Rà soát từ điển dữ liệu, quy tắc nghiệp vụ và lý do thay đổi thiết kế.

### TC2.2 · Nghiệm thu

- [ ] 100% chức năng chính cam kết hoạt động ổn định. Ghép từng chức năng với AC, bản build, bằng chứng nghiệm thu và lỗi còn mở. [Một luồng lớp học](../../qa/journey/classroom.spec.ts) đã chạy tự động.
- [ ] Demo trực tiếp có biên bản 0 blocker, kiểm tra cả ngoại lệ, phân quyền, mất mạng và dữ liệu rỗng.
- [ ] Có người dùng thật trên môi trường công khai. Mục 4 cho phép staging công khai, bảng mục 5 ghi production. Theo dõi mốc production cho đến khi thống nhất với GVHD. [Compose](../../infra/stack/README.md) mới chạy local.
- [ ] Khối lượng nghiệm thu / khối lượng cam kết ≥100%. Cần bảng khối lượng đã ký để tính.

### TC2.3 · Kiểm soát AI

- [ ] [AI Usage Log](../ai-usage/AI_USAGE_LOG.md) đã có prompt và SHA cho các đợt ghi nhận. Cần rà đủ kỳ, ghi phần tự sửa, lý do giữ/bỏ, nguồn và giấy phép.
- [ ] Giải thích đúng 100% ít nhất 5 vị trí mã do AI tạo được chọn ngẫu nhiên.
- [ ] Có ≥5 lỗi AI sinh viên tự phát hiện, phân tích và sửa kèm commit. Không tự động tính lỗi do Codex phát hiện.

### TC2.4 · Chất lượng mã

- [x] Không có lỗi làm hỏng bước lint theo cấu hình hiện hành của [CI dev](https://github.com/VietHieuNguyen/LumiKids/actions/runs/49602013907) gồm pnpm lint và Ruff. Giới hạn trong phạm vi linter được bật.
- [x] SonarQube ghi nhận 0 Blocker và 0 Critical tại [đợt quét đã lưu](2026-W51.md).
- [x] Mã trùng lặp 0,6% ≤3% ở cùng đợt. Còn 35 bug, 39 code smell và 1 cảnh báo bảo mật cần phân loại.
- [ ] ≥90% tuần trong kỳ có commit. Git ghi nhận tuần ISO 41 và 45–51. Chưa có lịch kỳ chính thức để chọn mẫu số.
- [ ] ≥90% thay đổi qua PR có review. Đối chiếu các thay đổi đã merge với review thực tế, không suy từ số PR hoặc số bình luận.
- [x] Job secrets trên dev thành công với [Gitleaks và cấu hình CI](../../.github/workflows/ci.yml). Không ghi nhận phát hiện ngoài ngoại lệ đã cấu hình tại lần quét đó.

### TC2.5 · Kiểm thử

- [ ] Core đạt ≥70% dòng. [Số đo cũ](2026-W51.md) là 65,59% unit API và 31,5% trên phạm vi Sonar chỉ nhập LCOV API. #42 cần chốt danh sách module core rồi chia tổng dòng được chạy cho tổng dòng có thể chạy trong phạm vi này.
- [ ] ≥70% ca tự động. #41 cần mã test duy nhất, liên kết AC, ca âm và biên, trạng thái tự động/thủ công. Không đếm lặp cùng ca trên nhiều màn hình.
- [ ] 100% test pass ở CI cuối. Dev đạt 4/4 job, cần lưu số ca pass, fail, skip của bản nộp. Nhánh Compose hiện có 6/6 ca đăng nhập Chromium local.
- [ ] 0 defect Critical/Blocker còn mở. Xuất danh sách lỗi, mức độ, bước tái hiện, bản sửa và regression test. Phân biệt defect sản phẩm với cảnh báo Sonar.
- [x] Có ít nhất 4 tầng qua [CI](../../.github/workflows/ci.yml) và [bộ QA](../../qa/README.md) gồm unit, tích hợp PostgreSQL, HTTP API, E2E trình duyệt. k6 mới smoke một endpoint.

### TC2.6 · CI/CD và vận hành

- [ ] ≥6 chặng. CI có build, lint/phân tích tĩnh, test, quét secret. [Đóng gói Docker](../../.github/workflows/stack.yml) có workflow riêng chưa xác nhận trên GitHub. Thiếu auto deploy, quản lý secret nền tảng, phiên bản và thử rollback.
- [ ] ≥90% build xanh. [LumiKids CI](https://github.com/VietHieuNguyen/LumiKids/actions/workflows/ci.yml) đến run 49602013907 có 6/8 thành công **75%**. Tính cả push lẫn PR, mỗi run một lần. Hai run đầu lỗi, sáu run sau đạt. Nếu giữ nguyên lịch sử cần thêm 12 lần xanh liên tiếp để đạt 18/20.
- [ ] ≥10 lần tự động triển khai trải đều trong kỳ. Chưa có lịch sử deploy, việc khởi động máy cá nhân không tính.
- [ ] Commit đến staging sẵn sàng ≤15 phút. Lưu SHA, thời điểm commit và lúc kiểm tra sau deploy thành công.
- [ ] Có monitoring và cảnh báo. Đã có health check local. Cần log tập trung, phép thử cảnh báo và bằng chứng nhận thông báo trên môi trường triển khai.

### TC2.7 · Thực nghiệm

- [ ] ≥10 người thật thuộc nhóm mục tiêu, kịch bản và phương pháp đo định trước, biên bản ẩn danh. Tách khảo sát nhu cầu khỏi UAT.
- [ ] Số lượt hoàn thành / tổng lượt giao tác vụ ≥90%.
- [ ] SUS ≥80/100 hoặc thang tương đương đã thống nhất.
- [ ] Ít nhất một vòng cải tiến đã triển khai và đo lại với cùng cách tính, có bảng trước và sau.

### TC3 · Thuyết trình

- [ ] Sai lệch thời gian ≤5%, có slide minh họa CI/CD, coverage và thực nghiệm.
- [ ] Demo trực tiếp không lỗi trên môi trường triển khai.

### TC4 · Luận văn

- [ ] Vận dụng ít nhất 5 tài liệu ngoại ngữ chất lượng, chỉ rõ vị trí trích dẫn và bàn luận.
- [ ] Báo cáo trùng lặp ≤20% sau loại trích dẫn hợp lệ.
- [ ] Rà soát bản nộp còn 0 lỗi chính tả và định dạng.
- [ ] 100% hình và bảng có số, chú thích, dẫn chiếu.

### TC5 · Phản biện

- [ ] ≥90% câu trả lời đúng trọng tâm theo phiếu đánh giá.
- [ ] ≥95% câu kỹ thuật trả lời đúng, gồm cả quyết định dùng AI, giới hạn và cách thay thế.

## TC6 và cách cập nhật

Chưa có minh chứng đủ xác nhận kết quả nổi bật. Ví dụ phù hợp là xác nhận sử dụng thực tế của một đơn vị, kèm vai trò sinh viên. Hội đồng xét tối đa 5 điểm theo [mục TC6](../Rubric.md#L245).

Khi cập nhật, ghi ngày, SHA, link báo cáo và phạm vi đo. Chỉ đếm dòng bắt đầu bằng `- [x]` trong mục Checklist đo lường, cập nhật cả bảng và [README](../../Readme.md). Đối chiếu lại số liệu sau mỗi lần đổi bản nộp. Mốc kỹ thuật của báo cáo là dev `bd8a1c6` và Compose local `71e6816`.
