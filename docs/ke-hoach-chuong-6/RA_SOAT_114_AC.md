# Rà soát đủ 114 AC — danh sách khoảng trống cụ thể

Baseline `SRS-114 AC-2026-12-19`, code `bd8a1c66b8b882db1b5010f35a041f289fbe33a3`. Có **114 AC cha / 129 dòng điều kiện**. Mỗi mục dưới đây giữ nguyên yêu cầu và ghi việc còn phải chứng minh. Không AC nào được tự nghiệm thu từ tên file hoặc từ kết quả lịch sử. Không chạy lại toàn bộ suite trong đợt audit này.

**Cách đọc:** R = tái dùng/gắn lại/chạy; E = có phần liên quan, rà assertion và chỉ thêm biến thể chưa có; N = cần suite chuyên biệt hoặc kiểm chứng thêm; B = cần bằng chứng browser. Đây là phân loại công việc theo điều kiện, không phải tỷ lệ coverage hoặc số AC thiếu code. Một E có thể chuyển thành R sau khi xác nhận assertion đã đủ.

Phạm vi source/test đã kiểm tra, hash và dòng điều hướng nằm tại [reviewed-source-index.json](../../output/chuong6-preparation/audit/reviewed-source-index.json). Đây là đánh giá tĩnh có giới hạn, không phải chứng minh toàn chương trình. Các mã test API-U/H/I cũ luôn thuộc commit cũ; JSON giữ riêng chúng.

## FR-1.1/AC-01 — CF-01

**FR-1.1/AC-01** (mã cũ FR-1.1/AC-01) — **B**, việc **W07**.

> Người lớn đăng nhập hợp lệ nhận phiên và giao diện theo quyền; token sai loại không dùng thay phiên trẻ.

**Đối chiếu source:** [apps/api/src/modules/auth/auth.service.ts](../../apps/api/src/modules/auth/auth.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/auth/auth.service.spec.ts](../../apps/api/src/modules/auth/auth.service.spec.ts), [apps/api/src/modules/auth/refresh-token.spec.ts](../../apps/api/src/modules/auth/refresh-token.spec.ts), [apps/api/test/auth.e2e-spec.ts](../../apps/api/test/auth.e2e-spec.ts), [apps/api/test/auth-sessions.integration.ts](../../apps/api/test/auth-sessions.integration.ts), [apps/api/test/gameplay.e2e-spec.ts](../../apps/api/test/gameplay.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** Từ chối JWT sai loại và tách route người lớn/trẻ; chưa nghiệm thu điều hướng giao diện.

**Việc còn thiếu/cần xác nhận:** Đăng nhập hợp lệ và điều hướng đủ vai trò trên browser; giữ các ca HTTP sai loại token đã có.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W07 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.1/AC-02 — CF-01

**FR-1.1/AC-02** (mã cũ FR-1.1/AC-02) — **E**, việc **W02**.

> Mỗi lần sai mật khẩu của tài khoản đã tồn tại làm tăng bộ đếm failedLoginCount. Khi đủ 5 lần, tài khoản bị khóa tạm 15 phút và bộ đếm được đặt lại về 0; đăng nhập đúng mật khẩu khi không còn bị khóa xóa bộ đếm và mốc khóa. Hiện chưa áp dụng cửa sổ 15 phút để đếm các lần sai.

**Đối chiếu source:** [apps/api/src/modules/auth/auth.service.ts](../../apps/api/src/modules/auth/auth.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/auth/auth.service.spec.ts](../../apps/api/src/modules/auth/auth.service.spec.ts), [apps/api/src/modules/auth/refresh-token.spec.ts](../../apps/api/src/modules/auth/refresh-token.spec.ts), [apps/api/test/auth.e2e-spec.ts](../../apps/api/test/auth.e2e-spec.ts), [apps/api/test/auth-sessions.integration.ts](../../apps/api/test/auth-sessions.integration.ts).

**Phạm vi minh chứng lịch sử:** Bộ đếm sai, khóa lần thứ năm, hạn khóa và xóa bộ đếm trong fixture service.

**Việc còn thiếu/cần xác nhận:** Bổ sung/đối chiếu biên đúng hạn khóa và các lần sai cách nhau >15 phút để xác nhận bộ đếm không dùng cửa sổ trượt; test hiện có đã kiểm tra lần thứ năm/reset.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.1/AC-03 — CF-01

**FR-1.1/AC-03(a)** (mã cũ FR-1.1/AC-03) — **R**, việc **W02**.

> Kiểm tra sid (mã định danh phiên đăng nhập) và trạng thái phiên ở tài nguyên bảo vệ. Đăng xuất/thu hồi phiên làm phiên đó mất hiệu lực.

**Đối chiếu source:** [apps/api/src/modules/auth/auth.service.ts](../../apps/api/src/modules/auth/auth.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/auth/auth.service.spec.ts](../../apps/api/src/modules/auth/auth.service.spec.ts), [apps/api/src/modules/auth/refresh-token.spec.ts](../../apps/api/src/modules/auth/refresh-token.spec.ts), [apps/api/test/auth.e2e-spec.ts](../../apps/api/test/auth.e2e-spec.ts), [apps/api/test/auth-sessions.integration.ts](../../apps/api/test/auth-sessions.integration.ts).

**Phạm vi minh chứng lịch sử:** HTTP mô phỏng thu hồi phiên đạt; giao dịch refresh/logout thật chưa chạy.

**Việc còn thiếu/cần xác nhận:** Chạy auth-sessions.integration với DB thật, chứng minh logout/thu hồi làm sid cũ mất hiệu lực; không viết lại ca rotation đã có.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

**FR-1.1/AC-03(b)** (mã cũ FR-1.1/AC-04) — **B**, việc **W07**.

> Refresh token (mã làm mới phiên truy cập) xử lý qua luồng và cookie HttpOnly (cookie không cho mã JavaScript đọc trực tiếp) riêng. Guard (bộ kiểm tra quyền truy cập) và service từ chối truy cập ngoài quyền.

**Đối chiếu source:** [apps/api/src/modules/auth/auth.service.ts](../../apps/api/src/modules/auth/auth.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/auth/auth.service.spec.ts](../../apps/api/src/modules/auth/auth.service.spec.ts), [apps/api/src/modules/auth/refresh-token.spec.ts](../../apps/api/src/modules/auth/refresh-token.spec.ts), [apps/api/test/auth.e2e-spec.ts](../../apps/api/test/auth.e2e-spec.ts), [apps/api/test/auth-sessions.integration.ts](../../apps/api/test/auth-sessions.integration.ts).

**Phạm vi minh chứng lịch sử:** CSRF, quyền chủ sở hữu và replay refresh qua HTTP; chưa kiểm chứng cookie trên trình duyệt.

**Việc còn thiếu/cần xác nhận:** Xác nhận cookie refresh thực sự HttpOnly và hành vi refresh/logout trên browser; tái dùng ca CSRF/owner HTTP và DB hiện có.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W07 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.2/AC-01 — CF-02

**FR-1.2/AC-01** (mã cũ FR-1.2/AC-01) — **E**, việc **W02**.

> Hồ sơ có tên, ngày sinh, giới tính và trạng thái hợp lệ; lớp có thể chưa được gán.

**Đối chiếu source:** [apps/api/src/modules/family/family.service.ts](../../apps/api/src/modules/family/family.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/classrooms/classrooms.service.spec.ts](../../apps/api/src/modules/classrooms/classrooms.service.spec.ts), [apps/api/test/classrooms.e2e-spec.ts](../../apps/api/test/classrooms.e2e-spec.ts), [apps/api/test/classrooms.integration.ts](../../apps/api/test/classrooms.integration.ts).

**Phạm vi minh chứng lịch sử:** Đầu vào hồ sơ mới được kiểm tra trước service; chưa chứng minh mọi trường lưu thật.

**Việc còn thiếu/cần xác nhận:** Đối chiếu tạo trẻ không lớp; thêm các trường thiếu/ngày sinh/giới tính/trạng thái sai và đọc lại DB, vì HTTP hiện chỉ chặn một nhóm đầu vào.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.2/AC-02 — CF-02

**FR-1.2/AC-02** (mã cũ FR-1.2/AC-02) — **N**, việc **W02**.

> Phụ huynh tạo/xem/sửa trẻ thuộc quyền. Admin quản lý dữ liệu trường và hỗ trợ gia đình theo phạm vi được cấp.

**Đối chiếu source:** [apps/api/src/modules/family/family.service.ts](../../apps/api/src/modules/family/family.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/classrooms/classrooms.service.spec.ts](../../apps/api/src/modules/classrooms/classrooms.service.spec.ts), [apps/api/test/classrooms.e2e-spec.ts](../../apps/api/test/classrooms.e2e-spec.ts), [apps/api/test/classrooms.integration.ts](../../apps/api/test/classrooms.integration.ts).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Cần suite trực tiếp FamilyService cho create/read/update thuộc quyền và ngoài quyền; kết hợp grant Admin, không dùng UsersService của tài khoản người lớn làm bằng chứng CRUD Child.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.2/AC-03 — CF-02

**FR-1.2/AC-03(a)** (mã cũ FR-1.2/AC-03) — **E**, việc **W02**.

> Liên kết/rời/chuyển lớp giữ childId (mã định danh trẻ) và lịch sử. Không tự hợp nhất theo trùng tên/ngày sinh.

**Đối chiếu source:** [apps/api/src/modules/family/family.service.ts](../../apps/api/src/modules/family/family.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/classrooms/classrooms.service.spec.ts](../../apps/api/src/modules/classrooms/classrooms.service.spec.ts), [apps/api/test/classrooms.e2e-spec.ts](../../apps/api/test/classrooms.e2e-spec.ts), [apps/api/test/classrooms.integration.ts](../../apps/api/test/classrooms.integration.ts).

**Phạm vi minh chứng lịch sử:** Ca giữ enrollment mở duy nhất và lịch sử chuyển lớp có trong suite PostgreSQL, đang bỏ qua.

**Việc còn thiếu/cần xác nhận:** Chạy ca giữ childId/lịch sử đã có; thêm hai trẻ trùng tên/ngày sinh vẫn độc lập, không tự hợp nhất khi liên kết/chuyển/rời lớp.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

**FR-1.2/AC-03(b)** (mã cũ FR-1.2/AC-04) — **R**, việc **W02**.

> Admin thay ACTIVE/DISABLED (đang hoạt động/ngừng hoạt động) có lý do, audit (nhật ký kiểm toán) và xử lý phiên. Trạng thái này độc lập với khóa đăng nhập.

**Đối chiếu source:** [apps/api/src/modules/family/family.service.ts](../../apps/api/src/modules/family/family.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/classrooms/classrooms.service.spec.ts](../../apps/api/src/modules/classrooms/classrooms.service.spec.ts), [apps/api/test/classrooms.e2e-spec.ts](../../apps/api/test/classrooms.e2e-spec.ts), [apps/api/test/classrooms.integration.ts](../../apps/api/test/classrooms.integration.ts).

**Phạm vi minh chứng lịch sử:** Rollback audit và độc lập trạng thái/khóa chỉ có ca PostgreSQL chưa thực thi.

**Việc còn thiếu/cần xác nhận:** Chạy ca audit rollback và lock/status độc lập trong classrooms.integration; thu ảnh hưởng tới phiên trước/sau DISABLED.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.3/AC-01 — CF-03

**FR-1.3/AC-01** (mã cũ FR-1.3/AC-01) — **E**, việc **W02**.

> Admin tạo lớp với năm học, tuổi và ít nhất một giáo viên hợp lệ. Không gỡ giáo viên cuối cùng.

**Đối chiếu source:** [apps/api/src/modules/classrooms/classrooms.service.ts](../../apps/api/src/modules/classrooms/classrooms.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/classrooms/classroom-teacher-rule.spec.ts](../../apps/api/src/modules/classrooms/classroom-teacher-rule.spec.ts), [apps/api/src/modules/classrooms/classrooms.repository.spec.ts](../../apps/api/src/modules/classrooms/classrooms.repository.spec.ts), [apps/api/test/classrooms.integration.ts](../../apps/api/test/classrooms.integration.ts).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Giữ ba ca teacher-rule; ca cho phép gỡ giáo viên đang catch bỏ lỗi cần assert promise resolves và side effect; thêm giáo viên/năm học/tuổi không hợp lệ.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.3/AC-02 — CF-03

**FR-1.3/AC-02** (mã cũ FR-1.3/AC-02) — **E**, việc **W02**.

> Giáo viên chỉ quản lý lớp được phân công. Nhóm gồm trẻ thuộc lớp, thành viên đã chuyển đi không hiển thị như trẻ hiện tại.

**Đối chiếu source:** [apps/api/src/modules/classrooms/classrooms.service.ts](../../apps/api/src/modules/classrooms/classrooms.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/classrooms/classroom-teacher-rule.spec.ts](../../apps/api/src/modules/classrooms/classroom-teacher-rule.spec.ts), [apps/api/src/modules/classrooms/classrooms.repository.spec.ts](../../apps/api/src/modules/classrooms/classrooms.repository.spec.ts), [apps/api/test/classrooms.integration.ts](../../apps/api/test/classrooms.integration.ts).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Quyền lớp có service test; thêm lifecycle nhóm: từ chối trẻ ngoài lớp, trẻ chuyển đi không còn thành viên hiện tại trên DB/API.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.3/AC-03 — CF-03

**FR-1.3/AC-03(a)** (mã cũ FR-1.3/AC-03) — **R**, việc **W02**.

> Xếp/chuyển lớp kiểm tra trạng thái, liên kết hiện hành và điều kiện chia sẻ. Các thao tác cạnh tranh được bảo vệ bằng giao dịch/khóa và ràng buộc dữ liệu.

**Đối chiếu source:** [apps/api/src/modules/classrooms/classrooms.service.ts](../../apps/api/src/modules/classrooms/classrooms.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/classrooms/classroom-teacher-rule.spec.ts](../../apps/api/src/modules/classrooms/classroom-teacher-rule.spec.ts), [apps/api/src/modules/classrooms/classrooms.repository.spec.ts](../../apps/api/src/modules/classrooms/classrooms.repository.spec.ts), [apps/api/test/classrooms.integration.ts](../../apps/api/test/classrooms.integration.ts).

**Phạm vi minh chứng lịch sử:** Cạnh tranh lưu trữ/chuyển/xin vào lớp có ca tích hợp, chưa có kết quả chạy thật.

**Việc còn thiếu/cần xác nhận:** Chạy các race archive/transfer/join thật đã có, đối soát một enrollment mở và consent; thu report không skip.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

**FR-1.3/AC-03(b)** (mã cũ FR-1.3/AC-04) — **E**, việc **W02**.

> Thao tác hàng loạt báo kết quả từng hồ sơ. Lớp còn trẻ không được chuyển sang lưu trữ trái điều kiện của code.

**Đối chiếu source:** [apps/api/src/modules/classrooms/classrooms.service.ts](../../apps/api/src/modules/classrooms/classrooms.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/classrooms/classroom-teacher-rule.spec.ts](../../apps/api/src/modules/classrooms/classroom-teacher-rule.spec.ts), [apps/api/src/modules/classrooms/classrooms.repository.spec.ts](../../apps/api/src/modules/classrooms/classrooms.repository.spec.ts), [apps/api/test/classrooms.integration.ts](../../apps/api/test/classrooms.integration.ts).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Tái dùng bulk placement/lock và archive tests; đối chiếu kết quả từng trẻ trong batch gồm hợp lệ/sai/đã chuyển/disabled.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.4/AC-01 — CF-01

**FR-1.4/AC-01** (mã cũ FR-1.4/AC-01) — **E**, việc **W02**.

> Phụ huynh đăng ký với dữ liệu hợp lệ, chờ xác minh email. Mã xác minh hợp lệ, còn hạn và chưa vượt số lần thử mới kích hoạt tài khoản.

**Đối chiếu source:** [apps/api/src/modules/auth/registration.service.ts](../../apps/api/src/modules/auth/registration.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/auth/registration.service.spec.ts](../../apps/api/src/modules/auth/registration.service.spec.ts), [apps/api/src/modules/auth/password-recovery.service.spec.ts](../../apps/api/src/modules/auth/password-recovery.service.spec.ts), [apps/api/test/password-recovery.integration.ts](../../apps/api/test/password-recovery.integration.ts), [apps/api/test/admin.e2e-spec.ts](../../apps/api/test/admin.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Registration tests thiên về gửi mail/rate limit; đối chiếu verify đúng/hết hạn/hết lượt/đã dùng, trạng thái PENDING→ACTIVE và validation ở HTTP/DB.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.4/AC-02 — CF-01

**FR-1.4/AC-02** (mã cũ FR-1.4/AC-02) — **E**, việc **W02**.

> Phản hồi đăng ký không tiết lộ tài khoản đã tồn tại. Gửi lại mã có kiểm soát tần suất.

**Đối chiếu source:** [apps/api/src/modules/auth/registration.service.ts](../../apps/api/src/modules/auth/registration.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/auth/registration.service.spec.ts](../../apps/api/src/modules/auth/registration.service.spec.ts), [apps/api/src/modules/auth/password-recovery.service.spec.ts](../../apps/api/src/modules/auth/password-recovery.service.spec.ts), [apps/api/test/password-recovery.integration.ts](../../apps/api/test/password-recovery.integration.ts), [apps/api/test/admin.e2e-spec.ts](../../apps/api/test/admin.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Tái dùng generic response/cooldown/budget; bổ sung đăng ký email đã tồn tại ở các trạng thái và kiểm tra response không lộ khác biệt ngoài hợp đồng.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.4/AC-03 — CF-01

**FR-1.4/AC-03(a)** (mã cũ FR-1.4/AC-03) — **R**, việc **W02**.

> Admin quản lý giáo viên/phụ huynh theo permission (quyền thao tác), có luồng đặt lại mật khẩu và trạng thái tài khoản.

**Đối chiếu source:** [apps/api/src/modules/auth/registration.service.ts](../../apps/api/src/modules/auth/registration.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/auth/registration.service.spec.ts](../../apps/api/src/modules/auth/registration.service.spec.ts), [apps/api/src/modules/auth/password-recovery.service.spec.ts](../../apps/api/src/modules/auth/password-recovery.service.spec.ts), [apps/api/test/password-recovery.integration.ts](../../apps/api/test/password-recovery.integration.ts), [apps/api/test/admin.e2e-spec.ts](../../apps/api/test/admin.e2e-spec.ts), [apps/api/test/admin.integration.ts](../../apps/api/test/admin.integration.ts).

**Phạm vi minh chứng lịch sử:** Quyền quản trị và hợp đồng trả mật khẩu qua HTTP; thu hồi phiên ở DB chưa chạy.

**Việc còn thiếu/cần xác nhận:** Chạy admin HTTP và admin.integration; thu kết quả permission, password reset/status và thu hồi phiên thật.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

**FR-1.4/AC-03(b)** (mã cũ FR-1.4/AC-04) — **R**, việc **W02**.

> Có đổi mật khẩu bản thân và khôi phục mật khẩu phụ huynh qua email, kiểm tra mã và thu hồi phiên theo luồng tương ứng.

**Đối chiếu source:** [apps/api/src/modules/auth/registration.service.ts](../../apps/api/src/modules/auth/registration.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/auth/registration.service.spec.ts](../../apps/api/src/modules/auth/registration.service.spec.ts), [apps/api/src/modules/auth/password-recovery.service.spec.ts](../../apps/api/src/modules/auth/password-recovery.service.spec.ts), [apps/api/test/password-recovery.integration.ts](../../apps/api/test/password-recovery.integration.ts), [apps/api/test/admin.e2e-spec.ts](../../apps/api/test/admin.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** Đổi mật khẩu qua HTTP đạt; tiêu thụ mã khôi phục và thu hồi phiên thật chưa chạy.

**Việc còn thiếu/cần xác nhận:** Chạy password-recovery integration và HTTP đổi mật khẩu; SMTP giả chỉ chứng minh luồng, biên nhận email thực nghiệm lưu riêng nếu dùng.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.5/AC-01 — CF-02

**FR-1.5/AC-01** (mã cũ FR-1.5/AC-01) — **E**, việc **W02**.

> Admin cấp/cấp lại mã; giáo viên cấp cho trẻ thuộc lớp hiện tại đang hoạt động; phụ huynh cấp cho trẻ thuộc quyền khi trẻ chưa có lớp. Chỉ lưu digest (giá trị băm của mã), mã nguyên văn trả lúc cấp.

**Đối chiếu source:** [apps/api/src/modules/auth/child-login-code.ts](../../apps/api/src/modules/auth/child-login-code.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/auth/child-login-code.spec.ts](../../apps/api/src/modules/auth/child-login-code.spec.ts), [apps/api/src/modules/auth/child-login-lock.spec.ts](../../apps/api/src/modules/auth/child-login-lock.spec.ts), [apps/api/test/child-auth.e2e-spec.ts](../../apps/api/test/child-auth.e2e-spec.ts), [apps/api/test/classrooms.integration.ts](../../apps/api/test/classrooms.integration.ts), [apps/api/test/classrooms.e2e-spec.ts](../../apps/api/test/classrooms.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** Quyền cấp mã và trả mã một lần/không cache trong HTTP; chưa bao phủ hết điều kiện phụ huynh/digest.

**Việc còn thiếu/cần xác nhận:** Tái dùng cấp mã/digest/HTTP không cache; bổ sung matrix Admin/GV/PH theo trẻ có lớp/không lớp/ngoài quyền và đọc DB chỉ chứa digest.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.5/AC-02 — CF-02

**FR-1.5/AC-02** (mã cũ FR-1.5/AC-02) — **E**, việc **W02**.

> Cấp lại thu hồi mã và phiên cũ. Trẻ DISABLED hoặc đang khóa không được cấp mã/đăng nhập. Đăng nhập còn cần lớp hoạt động hoặc người chăm sóc hoạt động theo kiểm tra repository (lớp truy cập dữ liệu).

**Đối chiếu source:** [apps/api/src/modules/auth/child-login-code.ts](../../apps/api/src/modules/auth/child-login-code.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/auth/child-login-code.spec.ts](../../apps/api/src/modules/auth/child-login-code.spec.ts), [apps/api/src/modules/auth/child-login-lock.spec.ts](../../apps/api/src/modules/auth/child-login-lock.spec.ts), [apps/api/test/child-auth.e2e-spec.ts](../../apps/api/test/child-auth.e2e-spec.ts), [apps/api/test/classrooms.integration.ts](../../apps/api/test/classrooms.integration.ts).

**Phạm vi minh chứng lịch sử:** Thu hồi phiên khi cấp lại mã chỉ có ca DB chưa chạy.

**Việc còn thiếu/cần xác nhận:** Chạy replacement DB đã có; kiểm tra đầy đủ ACTIVE/DISABLED/locked, lớp archive và người chăm sóc disabled; child-auth HTTP mock không đại diện tất cả tổ hợp.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.5/AC-03 — CF-02

**FR-1.5/AC-03(a)** (mã cũ FR-1.5/AC-03) — **R**, việc **W02**.

> Chỉ Admin khóa/mở khóa qua API quản trị, có lý do và audit. Khi khóa có thể chọn hủy mã, đồng thời thu hồi các phiên trẻ.

**Đối chiếu source:** [apps/api/src/modules/auth/child-login-code.ts](../../apps/api/src/modules/auth/child-login-code.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/auth/child-login-code.spec.ts](../../apps/api/src/modules/auth/child-login-code.spec.ts), [apps/api/src/modules/auth/child-login-lock.spec.ts](../../apps/api/src/modules/auth/child-login-lock.spec.ts), [apps/api/test/child-auth.e2e-spec.ts](../../apps/api/test/child-auth.e2e-spec.ts), [apps/api/test/classrooms.integration.ts](../../apps/api/test/classrooms.integration.ts), [apps/api/test/classrooms.e2e-spec.ts](../../apps/api/test/classrooms.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** Quyền Admin, lý do khóa và lịch sử nội bộ được kiểm tra qua HTTP mô phỏng.

**Việc còn thiếu/cần xác nhận:** Chạy ca Admin khóa có lý do/audit/thu hồi phiên đã có; đối chiếu hủy mã tùy chọn và công khai trạng thái không lộ reason.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

**FR-1.5/AC-03(b)** (mã cũ FR-1.5/AC-04) — **R**, việc **W02**.

> Khóa giữ theo childId qua chuyển/rời lớp và thay trạng thái. Mở khóa không khôi phục phiên cũ; mã đã hủy cần cấp lại.

**Đối chiếu source:** [apps/api/src/modules/auth/child-login-code.ts](../../apps/api/src/modules/auth/child-login-code.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/auth/child-login-code.spec.ts](../../apps/api/src/modules/auth/child-login-code.spec.ts), [apps/api/src/modules/auth/child-login-lock.spec.ts](../../apps/api/src/modules/auth/child-login-lock.spec.ts), [apps/api/test/child-auth.e2e-spec.ts](../../apps/api/test/child-auth.e2e-spec.ts), [apps/api/test/classrooms.integration.ts](../../apps/api/test/classrooms.integration.ts).

**Phạm vi minh chứng lịch sử:** Độc lập khóa/trạng thái và không hồi sinh phiên có ca DB chưa chạy.

**Việc còn thiếu/cần xác nhận:** Chạy ca lock/status độc lập và transfer; thêm nếu chưa assert khóa vẫn tồn tại sau rời lớp và unlock không hồi sinh phiên.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.5/AC-04 — CF-02

**FR-1.5/AC-04** (mã cũ FR-1.5/AC-05) — **E**, việc **W02**.

> Admin xem lý do và lịch sử. Giáo viên/phụ huynh chỉ xem trạng thái khóa qua luồng công khai theo quyền, không nhận lý do quản trị.

**Đối chiếu source:** [apps/api/src/modules/auth/child-login-code.ts](../../apps/api/src/modules/auth/child-login-code.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/auth/child-login-code.spec.ts](../../apps/api/src/modules/auth/child-login-code.spec.ts), [apps/api/src/modules/auth/child-login-lock.spec.ts](../../apps/api/src/modules/auth/child-login-lock.spec.ts), [apps/api/test/child-auth.e2e-spec.ts](../../apps/api/test/child-auth.e2e-spec.ts), [apps/api/test/classrooms.integration.ts](../../apps/api/test/classrooms.integration.ts), [apps/api/test/classrooms.e2e-spec.ts](../../apps/api/test/classrooms.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** Chặn quyền route lịch sử nội bộ; chưa nghiệm thu mọi DTO công khai cho giáo viên/phụ huynh.

**Việc còn thiếu/cần xác nhận:** HTTP đã chặn route lịch sử nội bộ; assert trực tiếp DTO công khai của GV/PH không chứa reason/history của Admin.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.5/AC-05 — CF-02

**FR-1.5/AC-05** (mã cũ FR-1.5/AC-06) — **E**, việc **W02**.

> Có cấp mã lần đầu hàng loạt cho giáo viên, kiểm tra điều kiện từng trẻ. Phiên trẻ chỉ có quyền của trẻ đó, không vào chức năng quản lý.

**Đối chiếu source:** [apps/api/src/modules/auth/child-login-code.ts](../../apps/api/src/modules/auth/child-login-code.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/auth/child-login-code.spec.ts](../../apps/api/src/modules/auth/child-login-code.spec.ts), [apps/api/src/modules/auth/child-login-lock.spec.ts](../../apps/api/src/modules/auth/child-login-lock.spec.ts), [apps/api/test/child-auth.e2e-spec.ts](../../apps/api/test/child-auth.e2e-spec.ts), [apps/api/test/classrooms.integration.ts](../../apps/api/test/classrooms.integration.ts), [apps/api/test/classrooms.e2e-spec.ts](../../apps/api/test/classrooms.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** Hợp đồng cấp hàng loạt và tách route/token; chưa chạy đủ danh sách điều kiện từng trẻ trên DB.

**Việc còn thiếu/cần xác nhận:** Giữ batch issuance/route token tests; thêm batch hỗn hợp đủ trạng thái từng trẻ và xác nhận không thay mã đã tồn tại.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.6/AC-01 — CF-04

**FR-1.6/AC-01(a)** (mã cũ FR-1.6/AC-01) — **E**, việc **W02**.

> Admin quản lý năm học, nhóm tuổi, chuẩn, chỉ số, chủ đề và cấu hình theo schema (cấu trúc và quy tắc kiểm tra dữ liệu); trùng mã hoặc dữ liệu sai bị từ chối.

**Đối chiếu source:** [apps/api/src/modules/curriculum/curriculum.service.ts](../../apps/api/src/modules/curriculum/curriculum.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/curriculum/curriculum.service.spec.ts](../../apps/api/src/modules/curriculum/curriculum.service.spec.ts), [apps/api/src/modules/game-assets/game-asset.service.spec.ts](../../apps/api/src/modules/game-assets/game-asset.service.spec.ts), [apps/api/src/modules/site-settings/site-settings.service.spec.ts](../../apps/api/src/modules/site-settings/site-settings.service.spec.ts), [apps/api/test/game-assets.e2e-spec.ts](../../apps/api/test/game-assets.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Curriculum có ca required/duplicate; bổ sung ma trận danh mục năm học/tuổi/chủ đề và HTTP status/code, tránh dùng một skill test đại diện mọi danh mục.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

**FR-1.6/AC-01(b)** (mã cũ FR-1.6/AC-02) — **R**, việc **W02**.

> Chỉ kích hoạt danh mục lĩnh vực Nhận thức; ngừng dùng/xóa phải tuân kiểm tra tham chiếu và giữ lịch sử.

**Đối chiếu source:** [apps/api/src/modules/curriculum/curriculum.service.ts](../../apps/api/src/modules/curriculum/curriculum.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/curriculum/curriculum.service.spec.ts](../../apps/api/src/modules/curriculum/curriculum.service.spec.ts), [apps/api/src/modules/game-assets/game-asset.service.spec.ts](../../apps/api/src/modules/game-assets/game-asset.service.spec.ts), [apps/api/src/modules/site-settings/site-settings.service.spec.ts](../../apps/api/src/modules/site-settings/site-settings.service.spec.ts), [apps/api/test/game-assets.e2e-spec.ts](../../apps/api/test/game-assets.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Gắn lại curriculum.service.spec ca referenced/non-cognitive/audit đã có; chạy report mới, đối chiếu giữ lịch sử khi inactive/delete.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.6/AC-02 — CF-04

**FR-1.6/AC-02** (mã cũ FR-1.6/AC-03) — **E**, việc **W02**.

> Upload học liệu ảnh PNG/JPEG/WebP hợp lệ vào MinIO, lưu metadata (thông tin mô tả kèm theo) và trạng thái. Truy cập ảnh kiểm tra theo quyền kho/preview/lượt chơi.

**Đối chiếu source:** [apps/api/src/modules/curriculum/curriculum.service.ts](../../apps/api/src/modules/curriculum/curriculum.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/curriculum/curriculum.service.spec.ts](../../apps/api/src/modules/curriculum/curriculum.service.spec.ts), [apps/api/src/modules/game-assets/game-asset.service.spec.ts](../../apps/api/src/modules/game-assets/game-asset.service.spec.ts), [apps/api/src/modules/site-settings/site-settings.service.spec.ts](../../apps/api/src/modules/site-settings/site-settings.service.spec.ts), [apps/api/test/game-assets.e2e-spec.ts](../../apps/api/test/game-assets.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** Upload/đọc ảnh, inactive, lỗi storage/DB qua mocks; chưa upload MinIO thật.

**Việc còn thiếu/cần xác nhận:** Service/HTTP đã có MIME/size/cleanup; thêm smoke MinIO thật cho PNG/JPEG/WebP và đọc ảnh đúng scope preview/play, URL hết hạn.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.6/AC-03 — CF-04

**FR-1.6/AC-03** (mã cũ FR-1.6/AC-04) — **B**, việc **W07**.

> SiteSetting (cấu hình giao diện hệ thống) phục vụ tên, logo, khẩu hiệu và cảnh giao diện. Thay danh mục không tự tạo renderer (bộ hiển thị trò chơi) hay công thức mới.

**Đối chiếu source:** [apps/api/src/modules/curriculum/curriculum.service.ts](../../apps/api/src/modules/curriculum/curriculum.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/curriculum/curriculum.service.spec.ts](../../apps/api/src/modules/curriculum/curriculum.service.spec.ts), [apps/api/src/modules/game-assets/game-asset.service.spec.ts](../../apps/api/src/modules/game-assets/game-asset.service.spec.ts), [apps/api/src/modules/site-settings/site-settings.service.spec.ts](../../apps/api/src/modules/site-settings/site-settings.service.spec.ts), [apps/api/test/game-assets.e2e-spec.ts](../../apps/api/test/game-assets.e2e-spec.ts), [apps/api/test/admin.e2e-spec.ts](../../apps/api/test/admin.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** Đọc branding và quyền thay đổi qua HTTP; chưa chứng minh toàn bộ cấu hình giao diện.

**Việc còn thiếu/cần xác nhận:** Service đã kiểm branding/logo/scene; browser xác nhận tên/logo/tagline/cảnh sau đổi và fallback, không phát sinh renderer mới.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W07 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.7/AC-01 — CF-05

**FR-1.7/AC-01** (mã cũ FR-1.7/AC-01) — **R**, việc **W02**.

> Dashboard Admin lấy dữ liệu thực từ database, có trạng thái rỗng, không đưa gia đình độc lập vào số liệu trường trái phạm vi.

**Đối chiếu source:** [apps/api/src/modules/admin-overview/admin-overview.service.ts](../../apps/api/src/modules/admin-overview/admin-overview.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/admin-overview/admin-overview.service.spec.ts](../../apps/api/src/modules/admin-overview/admin-overview.service.spec.ts), [apps/api/src/modules/token-usage/token-usage.service.spec.ts](../../apps/api/src/modules/token-usage/token-usage.service.spec.ts), [apps/api/src/modules/support-access/support-access.service.spec.ts](../../apps/api/src/modules/support-access/support-access.service.spec.ts), [apps/api/test/privacy-dashboard.integration.ts](../../apps/api/test/privacy-dashboard.integration.ts).

**Phạm vi minh chứng lịch sử:** Dashboard không đếm gia đình độc lập có ca truy vấn DB, chưa chạy.

**Việc còn thiếu/cần xác nhận:** Chạy privacy-dashboard.integration và so count DB/zero state; test mock của overview không chứng minh truy vấn DB thực.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.7/AC-02 — CF-05

**FR-1.7/AC-02** (mã cũ FR-1.7/AC-02) — **E**, việc **W02**.

> Admin xem lịch sử AI với bộ lọc/phân trang theo quyền; người dùng xem thống kê bản thân. Số token, giá và tỉ giá thiếu phải giữ trạng thái chưa xác định phù hợp.

**Đối chiếu source:** [apps/api/src/modules/admin-overview/admin-overview.service.ts](../../apps/api/src/modules/admin-overview/admin-overview.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/admin-overview/admin-overview.service.spec.ts](../../apps/api/src/modules/admin-overview/admin-overview.service.spec.ts), [apps/api/src/modules/token-usage/token-usage.service.spec.ts](../../apps/api/src/modules/token-usage/token-usage.service.spec.ts), [apps/api/src/modules/support-access/support-access.service.spec.ts](../../apps/api/src/modules/support-access/support-access.service.spec.ts), [apps/api/test/privacy-dashboard.integration.ts](../../apps/api/test/privacy-dashboard.integration.ts), [apps/api/test/game-generation.e2e-spec.ts](../../apps/api/test/game-generation.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** Phân quyền thống kê AI và không nhận teacherId người khác; chưa đối soát chi phí thật.

**Việc còn thiếu/cần xác nhận:** Gắn lại usage tests own-user/filter/pagination/null/p50; bổ sung giá/tỉ giá thiếu và xuất report đúng quyền, không dùng provider-duration làm latency đầu cuối.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.7/AC-03 — CF-05

**FR-1.7/AC-03(a)** (mã cũ FR-1.7/AC-03) — **E**, việc **W02**.

> Phụ huynh cấp SupportGrant (quyền hỗ trợ có thời hạn) 1–72 giờ và thu hồi. Kiểm tra hạn/quyền ở mỗi lần xem hỗ trợ, audit thao tác tương ứng.

**Đối chiếu source:** [apps/api/src/modules/admin-overview/admin-overview.service.ts](../../apps/api/src/modules/admin-overview/admin-overview.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/admin-overview/admin-overview.service.spec.ts](../../apps/api/src/modules/admin-overview/admin-overview.service.spec.ts), [apps/api/src/modules/token-usage/token-usage.service.spec.ts](../../apps/api/src/modules/token-usage/token-usage.service.spec.ts), [apps/api/src/modules/support-access/support-access.service.spec.ts](../../apps/api/src/modules/support-access/support-access.service.spec.ts), [apps/api/test/privacy-dashboard.integration.ts](../../apps/api/test/privacy-dashboard.integration.ts).

**Phạm vi minh chứng lịch sử:** Liên kết, cấp/thu hồi/hết hạn grant và lỗi audit trong service mock; chưa chứng minh toàn miền 1–72 giờ.

**Việc còn thiếu/cần xác nhận:** Có grant/revoke/expired/audit tests; bổ sung các biên 0/1/72/73 giờ và access đúng thời điểm hết hạn, thực thi quyền theo request.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

**FR-1.7/AC-03(b)** (mã cũ FR-1.7/AC-04) — **R**, việc **W02**.

> Dev mode có ngoại lệ hỗ trợ local theo cấu hình và audit. Không xem ngoại lệ đó là quyền mặc định khi vận hành.

**Đối chiếu source:** [apps/api/src/modules/admin-overview/admin-overview.service.ts](../../apps/api/src/modules/admin-overview/admin-overview.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/admin-overview/admin-overview.service.spec.ts](../../apps/api/src/modules/admin-overview/admin-overview.service.spec.ts), [apps/api/src/modules/token-usage/token-usage.service.spec.ts](../../apps/api/src/modules/token-usage/token-usage.service.spec.ts), [apps/api/src/modules/support-access/support-access.service.spec.ts](../../apps/api/src/modules/support-access/support-access.service.spec.ts), [apps/api/test/privacy-dashboard.integration.ts](../../apps/api/test/privacy-dashboard.integration.ts).

**Phạm vi minh chứng lịch sử:** Ngoại lệ dev vẫn audit được kiểm tra bằng fixture cấu hình.

**Việc còn thiếu/cần xác nhận:** Tái dùng dev-mode audit test; thu cấu hình dev off khi đo staging, không lấy ngoại lệ local làm quyền vận hành.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.8/AC-01 — CF-03

**FR-1.8/AC-01** (mã cũ FR-1.8/AC-01) — **N**, việc **W02**.

> Giáo viên tạo/thu hồi mã mời có hạn và giới hạn lượt. Mã không hợp lệ, hết hạn, hết lượt hoặc thu hồi bị từ chối.

**Đối chiếu source:** [apps/api/src/modules/family/class-invites.service.ts](../../apps/api/src/modules/family/class-invites.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/family/class-invites.service.spec.ts](../../apps/api/src/modules/family/class-invites.service.spec.ts), [apps/api/test/classrooms.integration.ts](../../apps/api/test/classrooms.integration.ts).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Thêm FamilyService/ClassInvites tests cho mở invite sai/hết hạn/hết lượt/thu hồi và race tiêu thụ lượt cuối; approval batch hiện có chưa bao phủ lifecycle này.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.8/AC-02 — CF-03

**FR-1.8/AC-02(a)** (mã cũ FR-1.8/AC-02) — **N**, việc **W02**.

> Phụ huynh chọn trẻ thuộc quyền, xác nhận consent-v2 (xác nhận chia sẻ dữ liệu phiên bản 2) và phạm vi PROFILE/PLAY\_RESULTS/ASSESSMENT (hồ sơ, kết quả chơi, nhận xét). Mở lời mời chưa cấp quyền dữ liệu.

**Đối chiếu source:** [apps/api/src/modules/family/class-invites.service.ts](../../apps/api/src/modules/family/class-invites.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/family/class-invites.service.spec.ts](../../apps/api/src/modules/family/class-invites.service.spec.ts), [apps/api/test/classrooms.integration.ts](../../apps/api/test/classrooms.integration.ts).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Thêm request join thiếu consent/sai version/sai scope/ngoài quyền; mở invite chưa được quyền hồ sơ, xác nhận trước và sau approve bằng HTTP/DB.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

**FR-1.8/AC-02(b)** (mã cũ FR-1.8/AC-05) — **R**, việc **W02**.

> Phụ huynh có luồng xác nhận lại consent-v1 (xác nhận chia sẻ dữ liệu phiên bản 1) thành phiên bản hiện tại. Yêu cầu tham gia ban đầu giữ nguyên dấu vết, không bị viết lại như một lần tham gia mới.

**Đối chiếu source:** [apps/api/src/modules/family/class-invites.service.ts](../../apps/api/src/modules/family/class-invites.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/family/class-invites.service.spec.ts](../../apps/api/src/modules/family/class-invites.service.spec.ts), [apps/api/test/classrooms.integration.ts](../../apps/api/test/classrooms.integration.ts).

**Phạm vi minh chứng lịch sử:** Giữ consent cũ đến khi đúng phụ huynh xác nhận có ca DB, đang bỏ qua.

**Việc còn thiếu/cần xác nhận:** Gắn ca joinRequests không email/lịch sử rút gọn đã có; đối chiếu đầy đủ DTO PENDING và resolved.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.8/AC-03 — CF-03

**FR-1.8/AC-03** (mã cũ FR-1.8/AC-03) — **R**, việc **W02**.

> Giáo viên duyệt/từ chối đơn lẻ hoặc hàng loạt của lớp mình. Duyệt hợp lệ tạo enrollment (bản ghi trẻ tham gia lớp) và consent (xác nhận chia sẻ dữ liệu) trong giao dịch, gửi/duyệt lại không tạo liên kết trùng.

**Đối chiếu source:** [apps/api/src/modules/family/class-invites.service.ts](../../apps/api/src/modules/family/class-invites.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/family/class-invites.service.spec.ts](../../apps/api/src/modules/family/class-invites.service.spec.ts), [apps/api/test/classrooms.integration.ts](../../apps/api/test/classrooms.integration.ts).

**Phạm vi minh chứng lịch sử:** Quyền duyệt và kết quả từng hồ sơ qua mocks; cạnh tranh giao dịch thật chưa chạy.

**Việc còn thiếu/cần xác nhận:** Chạy ca reconfirm consent-v1 đúng guardian/enrollment trong classrooms.integration; assert request tham gia gốc không bị viết lại.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.8/AC-04 — CF-03

**FR-1.8/AC-04** (mã cũ FR-1.8/AC-04) — **R**, việc **W02**.

> Danh sách duyệt chỉ cung cấp dữ liệu theo hợp đồng của trạng thái, không đưa email phụ huynh vào dữ liệu nhận diện cần thiết. Yêu cầu đã xử lý có thông tin lịch sử rút gọn.

**Đối chiếu source:** [apps/api/src/modules/family/class-invites.service.ts](../../apps/api/src/modules/family/class-invites.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/family/class-invites.service.spec.ts](../../apps/api/src/modules/family/class-invites.service.spec.ts), [apps/api/test/classrooms.integration.ts](../../apps/api/test/classrooms.integration.ts).

**Phạm vi minh chứng lịch sử:** Lịch sử quyết định không chia sẻ email trong kết quả service fixture.

**Việc còn thiếu/cần xác nhận:** Tái dùng approveBatch/races đã có, chạy DB và HTTP theo lớp; xác nhận retry không nhân enrollment/consent.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.9/AC-01 — CF-03

**FR-1.9/AC-01(a)** (mã cũ FR-1.9/AC-01) — **R**, việc **W02**.

> Chuyển lớp đóng enrollment cũ, mở enrollment mới, giữ childId và lịch sử. Consent còn hiệu lực phiên bản hiện tại được chuyển theo liên kết mới.

**Đối chiếu source:** [apps/api/src/modules/family/family.repository.ts](../../apps/api/src/modules/family/family.repository.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/classrooms/classrooms.service.spec.ts](../../apps/api/src/modules/classrooms/classrooms.service.spec.ts), [apps/api/test/classrooms.integration.ts](../../apps/api/test/classrooms.integration.ts), [apps/api/test/assessment-profile.integration.ts](../../apps/api/test/assessment-profile.integration.ts).

**Phạm vi minh chứng lịch sử:** Mang consent hiện hành và giữ lịch sử chuyển lớp có ca tích hợp, chưa chạy.

**Việc còn thiếu/cần xác nhận:** Chạy transfer/consent carry-over thật và đối soát enrollment cũ/mới, childId và lịch sử.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

**FR-1.9/AC-01(b)** (mã cũ FR-1.9/AC-02) — **E**, việc **W02**.

> Chuyển khi còn consent cũ chưa xác nhận lại bị từ chối với điều kiện yêu cầu đồng ý lại. Không tự nâng consent trong thao tác chuyển.

**Đối chiếu source:** [apps/api/src/modules/family/family.repository.ts](../../apps/api/src/modules/family/family.repository.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/classrooms/classrooms.service.spec.ts](../../apps/api/src/modules/classrooms/classrooms.service.spec.ts), [apps/api/test/classrooms.integration.ts](../../apps/api/test/classrooms.integration.ts), [apps/api/test/assessment-profile.integration.ts](../../apps/api/test/assessment-profile.integration.ts).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Ca v1 giữ tới reconfirm đã có; thêm assertion thao tác transfer bị từ chối trước reconfirm và không tự nâng consent.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.9/AC-02 — CF-03

**FR-1.9/AC-02** (mã cũ FR-1.9/AC-03) — **R**, việc **W02**.

> Phụ huynh rời lớp qua luồng gia đình kết thúc enrollment và thu hồi consent. Hồ sơ do trường xếp trực tiếp được xử lý theo luồng quản trị.

**Đối chiếu source:** [apps/api/src/modules/family/family.repository.ts](../../apps/api/src/modules/family/family.repository.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/classrooms/classrooms.service.spec.ts](../../apps/api/src/modules/classrooms/classrooms.service.spec.ts), [apps/api/test/classrooms.integration.ts](../../apps/api/test/classrooms.integration.ts), [apps/api/test/assessment-profile.integration.ts](../../apps/api/test/assessment-profile.integration.ts).

**Phạm vi minh chứng lịch sử:** Rời lớp sau chuyển và thu hồi quyền theo consent có ca DB, chưa chạy.

**Việc còn thiếu/cần xác nhận:** Chạy leave-after-transfer và revoke-consent đã có; bổ sung trường hợp school-managed dùng đúng luồng Admin nếu chưa assert.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-1.9/AC-03 — CF-03

**FR-1.9/AC-03** (mã cũ FR-1.9/AC-04) — **E**, việc **W02**.

> Giáo viên lớp cũ mất quyền trực tiếp. Lớp tiếp nhận được đọc nhận xét lịch sử đã phát hành nhưng không được xem nháp, lịch sử sửa hoặc bằng chứng riêng của lớp cũ.

**Đối chiếu source:** [apps/api/src/modules/family/family.repository.ts](../../apps/api/src/modules/family/family.repository.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/classrooms/classrooms.service.spec.ts](../../apps/api/src/modules/classrooms/classrooms.service.spec.ts), [apps/api/test/classrooms.integration.ts](../../apps/api/test/classrooms.integration.ts), [apps/api/test/assessment-profile.integration.ts](../../apps/api/test/assessment-profile.integration.ts), [apps/api/src/modules/classrooms/teacher-assessments.service.spec.ts](../../apps/api/src/modules/classrooms/teacher-assessments.service.spec.ts), [apps/api/test/teacher-assessments.integration.ts](../../apps/api/test/teacher-assessments.integration.ts).

**Phạm vi minh chứng lịch sử:** Service giới hạn nhận xét lớp cũ; truy vấn xuyên lớp thật chưa chạy.

**Việc còn thiếu/cần xác nhận:** Service đã chặn GV cũ, DB có access movement; thêm xác nhận lớp mới chỉ đọc text PUBLISHED, không revisions/evidence/draft.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## UC-AI-01/AC-01 — CF-06

**UC-AI-01/AC-01(a)** (mã cũ UC-AI-01/AC-01) — **E**, việc **W03**.

> Nháp có tiêu đề, mục tiêu, chuẩn bị, đánh giá và 1–8 khối. Thiếu dữ liệu/tuổi/chuẩn không hợp lệ bị từ chối.

**Đối chiếu source:** [apps/api/src/modules/lesson-plans/lesson-ai.service.ts](../../apps/api/src/modules/lesson-plans/lesson-ai.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/lesson-plans/lesson-ai.service.spec.ts](../../apps/api/src/modules/lesson-plans/lesson-ai.service.spec.ts), [apps/api/src/modules/lesson-plans/http-lesson-ai-writer.spec.ts](../../apps/api/src/modules/lesson-plans/http-lesson-ai-writer.spec.ts), [services/ai/tests/test_lesson_plan.py](../../services/ai/tests/test_lesson_plan.py).

**Phạm vi minh chứng lịch sử:** Tuổi/chuẩn, thiếu phần và cấu trúc nháp qua provider mô phỏng; chưa bao phủ mọi tổ hợp đầu vào.

**Việc còn thiếu/cần xác nhận:** Có schema/provider giả; bổ sung biên 0/1/8/9 khối, thời lượng 9/10/120/121 ở HTTP và từng phần bắt buộc; không viết lại ca unknown age/skill.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W03 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

**UC-AI-01/AC-01(b)** (mã cũ UC-AI-01/AC-02) — **R**, việc **W03**.

> GameType (loại trò chơi) gợi ý thuộc danh sách của chuẩn được chọn. Gợi ý loại trò chưa phải trò đã lưu hoặc lượt giao.

**Đối chiếu source:** [apps/api/src/modules/lesson-plans/lesson-ai.service.ts](../../apps/api/src/modules/lesson-plans/lesson-ai.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/lesson-plans/lesson-ai.service.spec.ts](../../apps/api/src/modules/lesson-plans/lesson-ai.service.spec.ts), [apps/api/src/modules/lesson-plans/http-lesson-ai-writer.spec.ts](../../apps/api/src/modules/lesson-plans/http-lesson-ai-writer.spec.ts), [services/ai/tests/test_lesson_plan.py](../../services/ai/tests/test_lesson_plan.py).

**Phạm vi minh chứng lịch sử:** Loại trò không thuộc chuẩn bị từ chối trước lời gọi model.

**Việc còn thiếu/cần xác nhận:** Gắn ca game type ngoài chuẩn và schema Python/shared đã có; báo rõ gợi ý loại trò không phải version đã lưu.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W03 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## UC-AI-01/AC-02 — CF-06

**UC-AI-01/AC-02** (mã cũ UC-AI-01/AC-03) — **B**, việc **W07**.

> Lời gọi tạo nháp không tự ghi LessonPlan (giáo án). Khi giáo viên nhận và lưu, tạo DRAFT (bản nháp) để tiếp tục biên tập.

**Đối chiếu source:** [apps/api/src/modules/lesson-plans/lesson-ai.service.ts](../../apps/api/src/modules/lesson-plans/lesson-ai.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/lesson-plans/lesson-ai.service.spec.ts](../../apps/api/src/modules/lesson-plans/lesson-ai.service.spec.ts), [apps/api/src/modules/lesson-plans/http-lesson-ai-writer.spec.ts](../../apps/api/src/modules/lesson-plans/http-lesson-ai-writer.spec.ts), [services/ai/tests/test_lesson_plan.py](../../services/ai/tests/test_lesson_plan.py).

**Phạm vi minh chứng lịch sử:** Sinh nháp không lưu; chưa nghiệm thu thao tác nhận và lưu DRAFT trên web.

**Việc còn thiếu/cần xác nhận:** Service đã assert sinh không lưu; browser nhận nháp→lưu DRAFT→mở lại, chụp DB count trước/sau từng bước.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W07 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## UC-AI-01/AC-03 — CF-06

**UC-AI-01/AC-03** (mã cũ UC-AI-01/AC-04) — **B**, việc **W07**.

> Có nhãn AI cần xem xét, tối đa 2 lần gọi trong hạn yêu cầu 30 giây của API. Lỗi không tạo giáo án hoàn chỉnh giả, giáo viên có thể tiếp tục soạn thủ công.

**Đối chiếu source:** [apps/api/src/modules/lesson-plans/lesson-ai.service.ts](../../apps/api/src/modules/lesson-plans/lesson-ai.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/lesson-plans/lesson-ai.service.spec.ts](../../apps/api/src/modules/lesson-plans/lesson-ai.service.spec.ts), [apps/api/src/modules/lesson-plans/http-lesson-ai-writer.spec.ts](../../apps/api/src/modules/lesson-plans/http-lesson-ai-writer.spec.ts), [services/ai/tests/test_lesson_plan.py](../../services/ai/tests/test_lesson_plan.py).

**Phạm vi minh chứng lịch sử:** Không bịa nội dung khi thiếu cấu hình, retry/deadline mô phỏng; nhãn UI và thao tác thủ công chưa nghiệm thu.

**Việc còn thiếu/cần xác nhận:** Tái dùng retry/deadline tests; browser có nhãn AI và fallback soạn tay khi provider lỗi, nội dung đã lưu không bị thay.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W07 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## UC-AI-02/AC-01 — CF-06

**UC-AI-02/AC-01** (mã cũ UC-AI-02/AC-01) — **N**, việc **W03**.

> Chủ sở hữu lưu mục tiêu, chuẩn bị, đánh giá và tiến trình tối đa 30 khối có thứ tự, thời lượng, trò liên kết.

**Đối chiếu source:** [apps/api/src/modules/lesson-plans/lesson-plans.service.ts](../../apps/api/src/modules/lesson-plans/lesson-plans.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/lesson-plans/lesson-ai.service.spec.ts](../../apps/api/src/modules/lesson-plans/lesson-ai.service.spec.ts), [apps/api/src/modules/lesson-plans/lesson-plans.repository.spec.ts](../../apps/api/src/modules/lesson-plans/lesson-plans.repository.spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Thêm LessonPlansService test lưu đủ bốn phần, thứ tự/thời lượng/link trò; HTTP biên 0/30/31 khối và reopen DB.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W03 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## UC-AI-02/AC-02 — CF-06

**UC-AI-02/AC-02** (mã cũ UC-AI-02/AC-02) — **N**, việc **W03**.

> Chuyển COMPLETE (đã hoàn thiện) kiểm tra đủ nội dung theo BR-02. Trò mới gắn phải ACTIVE trong kho LIBRARY (kho trò chung).

**Đối chiếu source:** [apps/api/src/modules/lesson-plans/lesson-plans.service.ts](../../apps/api/src/modules/lesson-plans/lesson-plans.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/lesson-plans/lesson-ai.service.spec.ts](../../apps/api/src/modules/lesson-plans/lesson-ai.service.spec.ts), [apps/api/src/modules/lesson-plans/lesson-plans.repository.spec.ts](../../apps/api/src/modules/lesson-plans/lesson-plans.repository.spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Thêm COMPLETE thiếu từng phần/không block; gắn trò ACTIVE LIBRARY, từ chối trò inactive/FAMILY; test repository hiện chỉ kiểm active filter.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W03 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## UC-AI-02/AC-03 — CF-06

**UC-AI-02/AC-03** (mã cũ UC-AI-02/AC-03) — **B**, việc **W07**.

> AI viết lại phần được chọn từ nội dung đang soạn; trả văn bản để người dùng nhận, không tự lưu hay sửa các phần khác.

**Đối chiếu source:** [apps/api/src/modules/lesson-plans/lesson-plans.service.ts](../../apps/api/src/modules/lesson-plans/lesson-plans.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/lesson-plans/lesson-ai.service.spec.ts](../../apps/api/src/modules/lesson-plans/lesson-ai.service.spec.ts), [apps/api/src/modules/lesson-plans/lesson-plans.repository.spec.ts](../../apps/api/src/modules/lesson-plans/lesson-plans.repository.spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts).

**Phạm vi minh chứng lịch sử:** Quyền với giáo án và trả riêng phần được chọn trong service có mock AI.

**Việc còn thiếu/cần xác nhận:** AI rewrite service có trả phần được chọn/owner; browser accept/cancel rewrite và assert các phần khác cùng DB chưa lưu không đổi.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W07 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## UC-AI-02/AC-04 — CF-06

**UC-AI-02/AC-04(a)** (mã cũ UC-AI-02/AC-04) — **N**, việc **W03**.

> Lưu kiểm tra revision (số phiên bản chỉnh sửa); phiên bản sửa cũ bị báo xung đột. Ngoài quyền bị từ chối, lỗi AI không thay nội dung đã lưu.

**Đối chiếu source:** [apps/api/src/modules/lesson-plans/lesson-plans.service.ts](../../apps/api/src/modules/lesson-plans/lesson-plans.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/lesson-plans/lesson-ai.service.spec.ts](../../apps/api/src/modules/lesson-plans/lesson-ai.service.spec.ts), [apps/api/src/modules/lesson-plans/lesson-plans.repository.spec.ts](../../apps/api/src/modules/lesson-plans/lesson-plans.repository.spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Thêm lesson-plans.integration race hai save cùng revision: một thành công, một conflict; owner khác bị chặn, lỗi AI không ghi DB.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W03 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

**UC-AI-02/AC-04(b)** (mã cũ UC-AI-02/AC-05) — **E**, việc **W03**.

> Bản chụp giáo án đã gắn vào lượt giao được giữ. Sửa giáo án nguồn không sửa bản chụp lượt giao đó.

**Đối chiếu source:** [apps/api/src/modules/lesson-plans/lesson-plans.service.ts](../../apps/api/src/modules/lesson-plans/lesson-plans.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/lesson-plans/lesson-ai.service.spec.ts](../../apps/api/src/modules/lesson-plans/lesson-ai.service.spec.ts), [apps/api/src/modules/lesson-plans/lesson-plans.repository.spec.ts](../../apps/api/src/modules/lesson-plans/lesson-plans.repository.spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts).

**Phạm vi minh chứng lịch sử:** Revision ổn định của giáo án gắn lượt giao có ca DB chưa chạy.

**Việc còn thiếu/cần xác nhận:** Assignments DB có stable lesson revision; mở rộng snapshot toàn trường và sửa/xóa nguồn sau giao không sửa lessonSnapshot.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W03 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## UC-AI-04/AC-01 — CF-07

**UC-AI-04/AC-01** (mã cũ UC-AI-04/AC-01) — **N**, việc **W03**.

> Danh sách thuộc giáo viên tạo, có tìm tiêu đề/chủ đề, lọc trạng thái, tuổi, chuẩn và trạng thái rỗng.

**Đối chiếu source:** [apps/api/src/modules/lesson-plans/lesson-plans.repository.ts](../../apps/api/src/modules/lesson-plans/lesson-plans.repository.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/lesson-plans/lesson-plans.repository.spec.ts](../../apps/api/src/modules/lesson-plans/lesson-plans.repository.spec.ts), [apps/web/tests/lesson-ai.test.mjs](../../apps/web/tests/lesson-ai.test.mjs).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Thêm service/repository/API tests list theo owner, tìm title/topic, filter status/age/skill, empty/cursor; ca activeVersionIds không bao phủ thư viện.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W03 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## UC-AI-04/AC-02 — CF-07

**UC-AI-04/AC-02** (mã cũ UC-AI-04/AC-02) — **B**, việc **W07**.

> Chi tiết/trình bày tiến trình giữ thứ tự khối và liên kết đúng phiên bản trò. Trò đã lưu trữ được hiển thị không khả dụng.

**Đối chiếu source:** [apps/api/src/modules/lesson-plans/lesson-plans.repository.ts](../../apps/api/src/modules/lesson-plans/lesson-plans.repository.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/lesson-plans/lesson-plans.repository.spec.ts](../../apps/api/src/modules/lesson-plans/lesson-plans.repository.spec.ts), [apps/web/tests/lesson-ai.test.mjs](../../apps/web/tests/lesson-ai.test.mjs).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Browser thứ tự tiến trình/link đúng version và nhãn unavailable khi trò archived; assert API detail trước.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W07 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## UC-AI-04/AC-03 — CF-07

**UC-AI-04/AC-03** (mã cũ UC-AI-04/AC-03) — **N**, việc **W03**.

> Nhân bản tạo DRAFT độc lập, có sourceLessonPlanId (mã giáo án gốc), sửa bản sao không thay bản gốc.

**Đối chiếu source:** [apps/api/src/modules/lesson-plans/lesson-plans.repository.ts](../../apps/api/src/modules/lesson-plans/lesson-plans.repository.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/lesson-plans/lesson-plans.repository.spec.ts](../../apps/api/src/modules/lesson-plans/lesson-plans.repository.spec.ts), [apps/web/tests/lesson-ai.test.mjs](../../apps/web/tests/lesson-ai.test.mjs).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Thêm duplicate→DRAFT/sourceLessonPlanId, block độc lập, sửa bản sao không đổi gốc; test trực tiếp LessonPlansService và DB.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W03 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## UC-AI-04/AC-04 — CF-07

**UC-AI-04/AC-04** (mã cũ UC-AI-04/AC-04) — **N**, việc **W03**.

> Có xóa giáo án theo quyền. Việc chọn giáo án cho lượt giao kiểm tra revision và nội dung theo FR-5.3. Chưa có chức năng lịch dạy riêng gắn giáo án vào ngày học.

**Đối chiếu source:** [apps/api/src/modules/lesson-plans/lesson-plans.repository.ts](../../apps/api/src/modules/lesson-plans/lesson-plans.repository.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/lesson-plans/lesson-plans.repository.spec.ts](../../apps/api/src/modules/lesson-plans/lesson-plans.repository.spec.ts), [apps/web/tests/lesson-ai.test.mjs](../../apps/web/tests/lesson-ai.test.mjs).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Thêm remove ngoài quyền và giữ snapshot bài giao; nối test revision khi chọn giáo án, không tạo test lịch dạy ngoài phạm vi.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W03 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## UC-AI-07/AC-01 — CF-07

**UC-AI-07/AC-01(a)** (mã cũ UC-AI-07/AC-01) — **E**, việc **W03**.

> Nhận PDF/DOCX/MD/TXT tối đa 10 MB, kiểm tra loại và nội dung theo luồng. Văn bản UTF-8, không rỗng, không vượt 50.000 ký tự.

**Đối chiếu source:** [apps/api/src/modules/lesson-plans/lesson-import.ts](../../apps/api/src/modules/lesson-plans/lesson-import.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/lesson-plans/lesson-import.spec.ts](../../apps/api/src/modules/lesson-plans/lesson-import.spec.ts), [packages/shared/tests/lesson-plan-import.test.mjs](../../packages/shared/tests/lesson-plan-import.test.mjs).

**Phạm vi minh chứng lịch sử:** UTF-8, rỗng/nhị phân, giới hạn dung lượng/độ dài và loại tệp trong bộ nhập.

**Việc còn thiếu/cần xác nhận:** Có text/size/type tests; thêm fixture PDF/DOCX đọc được chữ, chính xác 10MB/50000 và vượt một đơn vị, giữ bytes fixture truy vết.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W03 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

**UC-AI-07/AC-01(b)** (mã cũ UC-AI-07/AC-02) — **E**, việc **W03**.

> PDF/DOCX kiểm tra chữ ký và đuôi tương ứng; tệp hỏng/không đọc được chữ bị báo lỗi. Chưa có OCR cho PDF scan.

**Đối chiếu source:** [apps/api/src/modules/lesson-plans/lesson-import.ts](../../apps/api/src/modules/lesson-plans/lesson-import.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/lesson-plans/lesson-import.spec.ts](../../apps/api/src/modules/lesson-plans/lesson-import.spec.ts), [packages/shared/tests/lesson-plan-import.test.mjs](../../packages/shared/tests/lesson-plan-import.test.mjs).

**Phạm vi minh chứng lịch sử:** Nội dung không khớp đuôi bị từ chối; chưa đủ kết luận cho mọi PDF hỏng hoặc scan.

**Việc còn thiếu/cần xác nhận:** Có sai extension/binary; thêm PDF/DOCX hỏng và PDF scan không chữ; xác nhận lỗi rõ thay vì đoán nội dung/OCR.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W03 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## UC-AI-07/AC-02 — CF-07

**UC-AI-07/AC-02** (mã cũ UC-AI-07/AC-03) — **E**, việc **W03**.

> Bộ tách xác định bốn phần và các bước, trả danh sách phần thiếu để giáo viên đối chiếu. Không tự khẳng định phần thiếu có trong tài liệu nguồn.

**Đối chiếu source:** [apps/api/src/modules/lesson-plans/lesson-import.ts](../../apps/api/src/modules/lesson-plans/lesson-import.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/lesson-plans/lesson-import.spec.ts](../../apps/api/src/modules/lesson-plans/lesson-import.spec.ts), [packages/shared/tests/lesson-plan-import.test.mjs](../../packages/shared/tests/lesson-plan-import.test.mjs).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Shared có split/missing/markdown; thêm nguồn Việt thực tế đủ/thiếu phần và expected độc lập, không bịa phần thiếu.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W03 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## UC-AI-07/AC-03 — CF-07

**UC-AI-07/AC-03** (mã cũ UC-AI-07/AC-04) — **E**, việc **W03**.

> Luồng nhập/tách không gọi LLM (mô hình ngôn ngữ lớn). Phần văn bản tối đa 4.000 ký tự, tối đa 30 khối theo bộ tách; giáo viên rà lại nguồn trước khi lưu.

**Đối chiếu source:** [apps/api/src/modules/lesson-plans/lesson-import.ts](../../apps/api/src/modules/lesson-plans/lesson-import.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/lesson-plans/lesson-import.spec.ts](../../apps/api/src/modules/lesson-plans/lesson-import.spec.ts), [packages/shared/tests/lesson-plan-import.test.mjs](../../packages/shared/tests/lesson-plan-import.test.mjs).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Thêm biên 4000 ký tự mỗi phần/30 khối và xác nhận parser không gọi writer; browser rà nguồn→lưu DRAFT rồi mở lại.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W03 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.1/AC-01 — CF-08

**FR-3.1/AC-01** (mã cũ FR-3.1/AC-01) — **R**, việc **W04**.

> Giáo viên lớp hiện tại tạo nhận xét DRAFT với kỳ, nội dung và đích OVERALL/SKILL/CRITERION (tổng quan, chuẩn, chỉ số) hợp lệ. Trẻ DISABLED bị chặn luồng ghi.

**Đối chiếu source:** [apps/api/src/modules/classrooms/teacher-assessments.service.ts](../../apps/api/src/modules/classrooms/teacher-assessments.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/classrooms/teacher-assessments.service.spec.ts](../../apps/api/src/modules/classrooms/teacher-assessments.service.spec.ts), [apps/api/test/teacher-assessments.integration.ts](../../apps/api/test/teacher-assessments.integration.ts), [apps/web/tests/assessment-note-body.test.mjs](../../apps/web/tests/assessment-note-body.test.mjs).

**Phạm vi minh chứng lịch sử:** Quyền lớp, đích nhận xét, kỳ và trạng thái trẻ tại service mock.

**Việc còn thiếu/cần xác nhận:** Tái dùng service ca outside-class/inactive/scope/period; chạy HTTP và DB cho OVERALL/SKILL/CRITERION, không chỉ mock.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W04 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.1/AC-02 — CF-08

**FR-3.1/AC-02** (mã cũ FR-3.1/AC-02) — **R**, việc **W04**.

> Sửa/phát hành kiểm tra expectedUpdatedAt (thời điểm cập nhật dùng để đối chiếu) để phát hiện bản đã thay đổi. Phát hành ghi người duyệt và thời điểm, phụ huynh chỉ xem PUBLISHED (đã phát hành).

**Đối chiếu source:** [apps/api/src/modules/classrooms/teacher-assessments.service.ts](../../apps/api/src/modules/classrooms/teacher-assessments.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/classrooms/teacher-assessments.service.spec.ts](../../apps/api/src/modules/classrooms/teacher-assessments.service.spec.ts), [apps/api/test/teacher-assessments.integration.ts](../../apps/api/test/teacher-assessments.integration.ts), [apps/web/tests/assessment-note-body.test.mjs](../../apps/web/tests/assessment-note-body.test.mjs).

**Phạm vi minh chứng lịch sử:** Review cũ, phát hành và ẩn nháp qua service; tranh chấp hai writer thật chưa chạy.

**Việc còn thiếu/cần xác nhận:** Chạy writer race/publish DB và service outdated review; assert reviewer/time, PH chỉ PUBLISHED.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W04 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.1/AC-03 — CF-08

**FR-3.1/AC-03** (mã cũ FR-3.1/AC-03) — **R**, việc **W04**.

> Sửa giữ TeacherAssessmentRevision (lịch sử phiên bản nhận xét). Sửa bản đã phát hành cần lý do và lưu người sửa gần nhất/thời điểm.

**Đối chiếu source:** [apps/api/src/modules/classrooms/teacher-assessments.service.ts](../../apps/api/src/modules/classrooms/teacher-assessments.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/classrooms/teacher-assessments.service.spec.ts](../../apps/api/src/modules/classrooms/teacher-assessments.service.spec.ts), [apps/api/test/teacher-assessments.integration.ts](../../apps/api/test/teacher-assessments.integration.ts), [apps/web/tests/assessment-note-body.test.mjs](../../apps/web/tests/assessment-note-body.test.mjs).

**Phạm vi minh chứng lịch sử:** Lý do sửa và giữ giá trị cũ trong service; revision thật trên DB chưa chạy.

**Việc còn thiếu/cần xác nhận:** Chạy revision DB đã có; đối soát nội dung cũ, editor/time và lý do sửa PUBLISHED.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W04 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.1/AC-04 — CF-08

**FR-3.1/AC-04** (mã cũ FR-3.1/AC-04) — **E**, việc **W04**.

> Nháp tự động đã gắn bằng chứng không cho đổi kỳ hoặc đích sang phạm vi khác. Phải tạo nháp mới nếu thay các thông tin đó.

**Đối chiếu source:** [apps/api/src/modules/classrooms/teacher-assessments.service.ts](../../apps/api/src/modules/classrooms/teacher-assessments.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/classrooms/teacher-assessments.service.spec.ts](../../apps/api/src/modules/classrooms/teacher-assessments.service.spec.ts), [apps/api/test/teacher-assessments.integration.ts](../../apps/api/test/teacher-assessments.integration.ts), [apps/web/tests/assessment-note-body.test.mjs](../../apps/web/tests/assessment-note-body.test.mjs).

**Phạm vi minh chứng lịch sử:** Khóa metadata bằng chứng và từ chối review lỗi thời; chưa bao phủ mọi thay đổi đích/kỳ.

**Việc còn thiếu/cần xác nhận:** Service đã khóa metadata; thêm HTTP đổi riêng period/scope/code trên nháp evidence và assert DB giữ nguyên.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W04 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.1/AC-05 — CF-08

**FR-3.1/AC-05** (mã cũ FR-3.1/AC-05) — **E**, việc **W04**.

> Chỉ xóa DRAFT. Nhận xét lớp trước chỉ đọc nội dung đã phát hành theo quyền, không nhận lịch sử sửa/bằng chứng riêng. Mọi thao tác nhận xét không ghi đè điểm trò chơi.

**Đối chiếu source:** [apps/api/src/modules/classrooms/teacher-assessments.service.ts](../../apps/api/src/modules/classrooms/teacher-assessments.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/classrooms/teacher-assessments.service.spec.ts](../../apps/api/src/modules/classrooms/teacher-assessments.service.spec.ts), [apps/api/test/teacher-assessments.integration.ts](../../apps/api/test/teacher-assessments.integration.ts), [apps/web/tests/assessment-note-body.test.mjs](../../apps/web/tests/assessment-note-body.test.mjs).

**Phạm vi minh chứng lịch sử:** Chỉ xóa nháp và đọc giới hạn lớp cũ ở service; chưa xác nhận DB hoặc mọi bất biến điểm.

**Việc còn thiếu/cần xác nhận:** Chạy deleteDraft và previous-class restrictions; thêm invariant DB điểm/AdaptiveState trước/sau create/edit/publish/delete nhận xét.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W04 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.2/AC-01 — CF-09

**FR-3.2/AC-01** (mã cũ FR-3.2/AC-01) — **E**, việc **W06**.

> Giáo viên chọn CRITERIA (nhận xét theo chỉ số) hoặc SUMMARY (nhận xét chuẩn và tổng quan). Mặc định nhóm tuổi theo ngày Việt Nam của trẻ; có thể chỉ định nhóm khác được hệ thống hỗ trợ.

**Đối chiếu source:** [apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.ts](../../apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.spec.ts](../../apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.spec.ts), [apps/api/src/modules/evaluation-profile/domain/assessment-draft-validator.spec.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-draft-validator.spec.ts), [apps/api/src/modules/evaluation-profile/infrastructure/http-draft-writer.spec.ts](../../apps/api/src/modules/evaluation-profile/infrastructure/http-draft-writer.spec.ts), [services/ai/tests/test_assessment_draft.py](../../services/ai/tests/test_assessment_draft.py).

**Phạm vi minh chứng lịch sử:** Hai mode tạo nháp trong fixture; chưa kiểm chứng mọi biên tuổi/ngày Việt Nam.

**Việc còn thiếu/cần xác nhận:** Có CRITERIA/SUMMARY; thêm tuổi mặc định tại biên ngày Việt Nam và override nhóm hỗ trợ qua HTTP.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.2/AC-02 — CF-09

**FR-3.2/AC-02** (mã cũ FR-3.2/AC-02) — **R**, việc **W06**.

> Dùng hai kỳ liên tiếp cùng nhóm tuổi/phạm vi để đối chiếu. Chỉ so mức/điểm khi bằng chứng và ruleVersion (phiên bản quy tắc đánh giá) phù hợp; thiếu kỳ trước ghi chưa đủ dữ liệu.

**Đối chiếu source:** [apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.ts](../../apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.spec.ts](../../apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.spec.ts), [apps/api/src/modules/evaluation-profile/domain/assessment-draft-validator.spec.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-draft-validator.spec.ts), [apps/api/src/modules/evaluation-profile/infrastructure/http-draft-writer.spec.ts](../../apps/api/src/modules/evaluation-profile/infrastructure/http-draft-writer.spec.ts), [services/ai/tests/test_assessment_draft.py](../../services/ai/tests/test_assessment_draft.py).

**Phạm vi minh chứng lịch sử:** Không so sánh điểm khác rule/tuổi và bỏ dữ liệu lặp trong fixture hai kỳ.

**Việc còn thiếu/cần xác nhận:** Có compare rules/age và DB Vietnam windows; chạy DB thật, assert hai kỳ không chồng và thiếu kỳ trước không suy xu hướng.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.2/AC-03 — CF-09

**FR-3.2/AC-03** (mã cũ FR-3.2/AC-03) — **R**, việc **W06**.

> CRITERIA bỏ qua chỉ số chưa đủ bằng chứng. SUMMARY tạo theo các chuẩn 15–17 và tổng quan, thể hiện nội dung thiếu. Không suy mức chuẩn/tổng quan từ một phần chỉ số khi tầng đó LEVEL\_0 (chưa đủ bằng chứng).

**Đối chiếu source:** [apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.ts](../../apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.spec.ts](../../apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.spec.ts), [apps/api/src/modules/evaluation-profile/domain/assessment-draft-validator.spec.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-draft-validator.spec.ts), [apps/api/src/modules/evaluation-profile/infrastructure/http-draft-writer.spec.ts](../../apps/api/src/modules/evaluation-profile/infrastructure/http-draft-writer.spec.ts), [services/ai/tests/test_assessment_draft.py](../../services/ai/tests/test_assessment_draft.py).

**Phạm vi minh chứng lịch sử:** Bỏ chỉ số LEVEL_0 và mô tả thiếu chỉ số ở SUMMARY qua mocks.

**Việc còn thiếu/cần xác nhận:** Có skip LEVEL0 và SUMMARY thiếu chuẩn/chỉ số; tái dùng report, browser hiển thị thiếu dữ liệu.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.2/AC-04 — CF-09

**FR-3.2/AC-04** (mã cũ FR-3.2/AC-04) — **E**, việc **W06**.

> Model chỉ viết opener/hint (câu mở đầu và gợi ý), API ghép kỳ, số liệu và kết quả. Chặn trường rỗng, quá dài, chứa chữ số hoặc khen mạnh không phù hợp theo bộ kiểm tra.

**Đối chiếu source:** [apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.ts](../../apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.spec.ts](../../apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.spec.ts), [apps/api/src/modules/evaluation-profile/domain/assessment-draft-validator.spec.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-draft-validator.spec.ts), [apps/api/src/modules/evaluation-profile/infrastructure/http-draft-writer.spec.ts](../../apps/api/src/modules/evaluation-profile/infrastructure/http-draft-writer.spec.ts), [services/ai/tests/test_assessment_draft.py](../../services/ai/tests/test_assessment_draft.py).

**Phạm vi minh chứng lịch sử:** Nhận văn bản hợp lệ và retry đầu ra bị chặn; chưa bao phủ toàn bộ lớp kiểm tra văn bản.

**Việc còn thiếu/cần xác nhận:** Có validator số/rỗng/dài/khen mạnh; bổ sung Unicode/biên độ dài và final text số liệu do API ghép; live review thuộc KPI06.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.2/AC-05 — CF-09

**FR-3.2/AC-05** (mã cũ FR-3.2/AC-05) — **E**, việc **W06**.

> Mỗi phần có tối đa 2 lần gọi writer (bộ sinh văn bản nhận xét) trong ngân sách hủy chung 8.500 ms, xử lý tối đa 3 phần đồng thời. Có nhánh mẫu xác định khi hết hạn/đầu ra không dùng được. Đây là cơ chế hạn lời gọi, không phải minh chứng tổng request luôn ≤10 giây.

**Đối chiếu source:** [apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.ts](../../apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.spec.ts](../../apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.spec.ts), [apps/api/src/modules/evaluation-profile/domain/assessment-draft-validator.spec.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-draft-validator.spec.ts), [apps/api/src/modules/evaluation-profile/infrastructure/http-draft-writer.spec.ts](../../apps/api/src/modules/evaluation-profile/infrastructure/http-draft-writer.spec.ts), [services/ai/tests/test_assessment_draft.py](../../services/ai/tests/test_assessment_draft.py).

**Phạm vi minh chứng lịch sử:** Tối đa hai lần gọi, deadline chung và fallback trong thời gian mô phỏng; chưa đo độ trễ thật.

**Việc còn thiếu/cần xác nhận:** Có shared-deadline/retry/fallback; thêm đo max concurrency=3 với nhiều phần, abort khi queued và parsing; latency live đo riêng.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.2/AC-06 — CF-09

**FR-3.2/AC-06** (mã cũ FR-3.2/AC-06) — **R**, việc **W06**.

> Lưu snapshot (bản ghi tại một thời điểm) bằng chứng hai kỳ, tuổi, contexts (các bối cảnh chơi), scope/ruleVersion, LEVEL/điểm và phiên nguồn. Ghi source (nguồn tạo hoặc nguồn giao bài) AI/MOCK/TEMPLATE (AI thực, mô phỏng, mẫu có sẵn) khi tạo nháp.

**Đối chiếu source:** [apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.ts](../../apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.spec.ts](../../apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.spec.ts), [apps/api/src/modules/evaluation-profile/domain/assessment-draft-validator.spec.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-draft-validator.spec.ts), [apps/api/src/modules/evaluation-profile/infrastructure/http-draft-writer.spec.ts](../../apps/api/src/modules/evaluation-profile/infrastructure/http-draft-writer.spec.ts), [services/ai/tests/test_assessment_draft.py](../../services/ai/tests/test_assessment_draft.py), [apps/api/test/assessment-profile.integration.ts](../../apps/api/test/assessment-profile.integration.ts).

**Phạm vi minh chứng lịch sử:** Gắn bằng chứng và nhãn AI/MOCK tại service; lưu/đọc snapshot và quyền DB chưa chạy. Nhãn AI trong test không phải lời gọi model thật.

**Việc còn thiếu/cần xác nhận:** Có source AI/MOCK/TEMPLATE và snapshot; chạy DB đọc lại hai kỳ/các version sau thay dữ liệu nguồn, không đổi snapshot cũ.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.2/AC-07 — CF-09

**FR-3.2/AC-07** (mã cũ FR-3.2/AC-07) — **E**, việc **W06**.

> Kiểm tra nháp gần trùng trong kỳ và draftKey (khóa nhận diện bản nháp) khi lưu, trả rõ phần tạo được/bỏ qua. Không ghi nháp thành công giả nếu thao tác lưu lỗi.

**Đối chiếu source:** [apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.ts](../../apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.spec.ts](../../apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.spec.ts), [apps/api/src/modules/evaluation-profile/domain/assessment-draft-validator.spec.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-draft-validator.spec.ts), [apps/api/src/modules/evaluation-profile/infrastructure/http-draft-writer.spec.ts](../../apps/api/src/modules/evaluation-profile/infrastructure/http-draft-writer.spec.ts), [services/ai/tests/test_assessment_draft.py](../../services/ai/tests/test_assessment_draft.py).

**Phạm vi minh chứng lịch sử:** Không nhân đôi nháp và trả partial success khi lưu lỗi qua repository mock.

**Việc còn thiếu/cần xác nhận:** Có duplicate/partial success service; thêm race draftKey DB và HTTP báo rõ created/skipped/failed, retry sau mất response.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.2/AC-08 — CF-09

**FR-3.2/AC-08** (mã cũ FR-3.2/AC-08) — **E**, việc **W06**.

> Chỉ giáo viên lớp tạo nhận xét và còn quyền với nguồn mới xem bằng chứng chi tiết. Nháp không tự gửi như nhận xét chính thức.

**Đối chiếu source:** [apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.ts](../../apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.spec.ts](../../apps/api/src/modules/evaluation-profile/application/assessment-drafts.service.spec.ts), [apps/api/src/modules/evaluation-profile/domain/assessment-draft-validator.spec.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-draft-validator.spec.ts), [apps/api/src/modules/evaluation-profile/infrastructure/http-draft-writer.spec.ts](../../apps/api/src/modules/evaluation-profile/infrastructure/http-draft-writer.spec.ts), [services/ai/tests/test_assessment_draft.py](../../services/ai/tests/test_assessment_draft.py).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Thêm API bằng chứng sau mất quyền/chuyển/rời lớp, PH và GV khác không đọc; kiểm nháp không tự tạo thông báo phát hành.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.3/AC-01 — CF-11

**FR-3.3/AC-01(a)** (mã cũ FR-3.3/AC-01) — **E**, việc **W06**.

> Chỉ số đủ cửa sổ bằng chứng và ở LEVEL\_1/2 (mức đánh giá 1 hoặc 2) được dùng làm căn cứ cần luyện thêm.

**Đối chiếu source:** [apps/api/src/modules/evaluation-profile/domain/assessment-profile.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-profile.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/evaluation-profile/domain/assessment-profile.spec.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-profile.spec.ts), [apps/api/src/modules/adaptive/domain/recommendations.spec.ts](../../apps/api/src/modules/adaptive/domain/recommendations.spec.ts), [apps/web/tests/recommendations.test.mjs](../../apps/web/tests/recommendations.test.mjs).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Domain đã đủ evidence; kiểm API chỉ đưa LEVEL1/2 vào mục cần luyện và không lấy LEVEL3/4; recommendation priority không thay bộ lọc này.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

**FR-3.3/AC-01(b)** (mã cũ FR-3.3/AC-02) — **R**, việc **W06**.

> LEVEL\_0 ghi lý do thiếu bằng chứng; null (chưa có giá trị) không đổi thành điểm 0.

**Đối chiếu source:** [apps/api/src/modules/evaluation-profile/domain/assessment-profile.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-profile.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/evaluation-profile/domain/assessment-profile.spec.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-profile.spec.ts), [apps/api/src/modules/adaptive/domain/recommendations.spec.ts](../../apps/api/src/modules/adaptive/domain/recommendations.spec.ts), [apps/web/tests/recommendations.test.mjs](../../apps/web/tests/recommendations.test.mjs).

**Phạm vi minh chứng lịch sử:** LEVEL_0/null và lý do thiếu/hết hạn tại hàm tổng hợp; chưa nghiệm thu UI cần luyện thêm.

**Việc còn thiếu/cần xác nhận:** Domain/Web đã phân biệt LEVEL0/null; gắn test và browser reason thiếu/hết hạn, không hiển thị 0%.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.3/AC-02 — CF-11

**FR-3.3/AC-02** (mã cũ FR-3.3/AC-03) — **E**, việc **W06**.

> Kết quả có mã chỉ số và thông tin phiên/quy tắc để đối chiếu. Không suy chẩn đoán, cảm xúc hoặc tương tác xã hội từ điểm trò chơi.

**Đối chiếu source:** [apps/api/src/modules/evaluation-profile/domain/assessment-profile.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-profile.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/evaluation-profile/domain/assessment-profile.spec.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-profile.spec.ts), [apps/api/src/modules/adaptive/domain/recommendations.spec.ts](../../apps/api/src/modules/adaptive/domain/recommendations.spec.ts), [apps/web/tests/recommendations.test.mjs](../../apps/web/tests/recommendations.test.mjs).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Assert code chỉ số/phiên/rule trả đúng, nội dung không suy chẩn đoán/cảm xúc/xã hội; đối chiếu cả bản tự động hiển thị.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.4/AC-01 — CF-11

**FR-3.4/AC-01** (mã cũ FR-3.4/AC-01) — **E**, việc **W06**.

> Phụ huynh xem trẻ thuộc quyền, giáo viên/Admin xem theo phạm vi lớp/chia sẻ/hỗ trợ. Lọc/phân trang theo hợp đồng lịch sử tương ứng.

**Đối chiếu source:** [apps/api/src/modules/evaluation-profile/infrastructure/prisma-assessment-profile-reader.ts](../../apps/api/src/modules/evaluation-profile/infrastructure/prisma-assessment-profile-reader.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/evaluation-profile/infrastructure/prisma-assessment-profile-reader.spec.ts](../../apps/api/src/modules/evaluation-profile/infrastructure/prisma-assessment-profile-reader.spec.ts), [apps/api/test/assessment-profile.integration.ts](../../apps/api/test/assessment-profile.integration.ts), [apps/web/tests/replay-watch.test.mjs](../../apps/web/tests/replay-watch.test.mjs).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Có reader ownership và forwarding filter; thêm HTTP/DB history với từng filter, pagination tie và scopes school/home/support.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.4/AC-02 — CF-11

**FR-3.4/AC-02** (mã cũ FR-3.4/AC-02) — **E**, việc **W06**.

> Lượt chơi giữ phiên bản trò, bối cảnh, tuổi, mức khó, sự kiện và performance (kết quả thực hiện lượt chơi). Dữ liệu rỗng hoặc dữ liệu cũ thiếu cấu hình được thể hiện theo khả năng truy vết.

**Đối chiếu source:** [apps/api/src/modules/evaluation-profile/infrastructure/prisma-assessment-profile-reader.ts](../../apps/api/src/modules/evaluation-profile/infrastructure/prisma-assessment-profile-reader.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/evaluation-profile/infrastructure/prisma-assessment-profile-reader.spec.ts](../../apps/api/src/modules/evaluation-profile/infrastructure/prisma-assessment-profile-reader.spec.ts), [apps/api/test/assessment-profile.integration.ts](../../apps/api/test/assessment-profile.integration.ts), [apps/web/tests/replay-watch.test.mjs](../../apps/web/tests/replay-watch.test.mjs).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Đối chiếu lưu/đọc version/context/age/difficulty/events/performance; fixture legacy thiếu config phải hiển thị thiếu, không tái dựng đáp án sai.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.4/AC-03 — CF-11

**FR-3.4/AC-03** (mã cũ FR-3.4/AC-03) — **R**, việc **W06**.

> Snapshot nháp được đọc từ bằng chứng lúc tạo, không thay bằng kết quả tính ở thời điểm mở xem.

**Đối chiếu source:** [apps/api/src/modules/evaluation-profile/infrastructure/prisma-assessment-profile-reader.ts](../../apps/api/src/modules/evaluation-profile/infrastructure/prisma-assessment-profile-reader.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/evaluation-profile/infrastructure/prisma-assessment-profile-reader.spec.ts](../../apps/api/src/modules/evaluation-profile/infrastructure/prisma-assessment-profile-reader.spec.ts), [apps/api/test/assessment-profile.integration.ts](../../apps/api/test/assessment-profile.integration.ts), [apps/web/tests/replay-watch.test.mjs](../../apps/web/tests/replay-watch.test.mjs).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** DB có saved evidence protection; chạy và assert mở lại đọc snapshot tạo lúc trước, không dữ liệu live hiện tại.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.4/AC-04 — CF-11

**FR-3.4/AC-04** (mã cũ FR-3.4/AC-04) — **E**, việc **W06**.

> Quyền với bằng chứng và lịch sử sửa được kiểm tra riêng với quyền xem nội dung nhận xét PUBLISHED.

**Đối chiếu source:** [apps/api/src/modules/evaluation-profile/infrastructure/prisma-assessment-profile-reader.ts](../../apps/api/src/modules/evaluation-profile/infrastructure/prisma-assessment-profile-reader.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/evaluation-profile/infrastructure/prisma-assessment-profile-reader.spec.ts](../../apps/api/src/modules/evaluation-profile/infrastructure/prisma-assessment-profile-reader.spec.ts), [apps/api/test/assessment-profile.integration.ts](../../apps/api/test/assessment-profile.integration.ts), [apps/web/tests/replay-watch.test.mjs](../../apps/web/tests/replay-watch.test.mjs), [apps/api/src/modules/classrooms/teacher-assessments.service.spec.ts](../../apps/api/src/modules/classrooms/teacher-assessments.service.spec.ts), [apps/api/test/teacher-assessments.integration.ts](../../apps/api/test/teacher-assessments.integration.ts).

**Phạm vi minh chứng lịch sử:** Không trả revision lớp trước tại service; quyền truy vấn DB thật chưa chạy.

**Việc còn thiếu/cần xác nhận:** Có previous-class restrictions; thêm ma trận riêng text PUBLISHED so với revisions/evidence, kể cả khi còn quyền đọc text.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.5/AC-01 — CF-10

**FR-3.5/AC-01** (mã cũ FR-3.5/AC-01) — **B**, việc **W07**.

> Đăng nhập bằng mã riêng, trẻ chỉ mở bài của mình, không có giao diện/quyền quản trị hoặc soạn nội dung.

**Đối chiếu source:** [apps/api/src/modules/gameplay/application/gameplay.service.ts](../../apps/api/src/modules/gameplay/application/gameplay.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/gameplay/application/gameplay.service.spec.ts](../../apps/api/src/modules/gameplay/application/gameplay.service.spec.ts), [apps/api/test/gameplay.e2e-spec.ts](../../apps/api/test/gameplay.e2e-spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts), [qa/journey/classroom.spec.ts](../../qa/journey/classroom.spec.ts), [apps/api/test/child-auth.e2e-spec.ts](../../apps/api/test/child-auth.e2e-spec.ts), [apps/api/test/classrooms.e2e-spec.ts](../../apps/api/test/classrooms.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** Mã/phiên riêng và tách route trong app HTTP mô phỏng; chưa có browser E2E.

**Việc còn thiếu/cần xác nhận:** HTTP chặn adult/child sai route; browser trẻ không thấy/không truy cập quản trị và chỉ mở bài mình.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W07 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.5/AC-02 — CF-10

**FR-3.5/AC-02** (mã cũ FR-3.5/AC-02) — **E**, việc **W06**.

> Bắt đầu kiểm tra người nhận, phân bổ, phiên bản, tuổi theo metadata đang được luồng đọc sử dụng, thời gian mở/hạn/gia hạn, số lượt còn lại và trạng thái trẻ.

**Đối chiếu source:** [apps/api/src/modules/gameplay/application/gameplay.service.ts](../../apps/api/src/modules/gameplay/application/gameplay.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/gameplay/application/gameplay.service.spec.ts](../../apps/api/src/modules/gameplay/application/gameplay.service.spec.ts), [apps/api/test/gameplay.e2e-spec.ts](../../apps/api/test/gameplay.e2e-spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts), [qa/journey/classroom.spec.ts](../../qa/journey/classroom.spec.ts), [apps/api/src/modules/learning-content/assignments.service.spec.ts](../../apps/api/src/modules/learning-content/assignments.service.spec.ts).

**Phạm vi minh chứng lịch sử:** Phiên bản/người nhận/thời gian mở và assignmentId; chưa đủ mọi biên maxPlays/gia hạn.

**Việc còn thiếu/cần xác nhận:** Có service age/recipient/open và DB maxPlays; rà bổ sung cancelled/expired/extended/disabled/archived, chỉ thêm biến thể thiếu.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.5/AC-03 — CF-10

**FR-3.5/AC-03** (mã cũ FR-3.5/AC-03) — **R**, việc **W06**.

> Lượt mới tạo PlaySession (phiên chơi của trẻ) với assignmentId/versionId (mã lượt giao và mã phiên bản trò); cùng startRequestId (mã yêu cầu bắt đầu chơi) và cùng đầu vào trả lượt đã tạo. Phiên cũ đang dang dở được xử lý khi mở lượt mới.

**Đối chiếu source:** [apps/api/src/modules/gameplay/application/gameplay.service.ts](../../apps/api/src/modules/gameplay/application/gameplay.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/gameplay/application/gameplay.service.spec.ts](../../apps/api/src/modules/gameplay/application/gameplay.service.spec.ts), [apps/api/test/gameplay.e2e-spec.ts](../../apps/api/test/gameplay.e2e-spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts), [qa/journey/classroom.spec.ts](../../qa/journey/classroom.spec.ts).

**Phạm vi minh chứng lịch sử:** Idempotency theo đúng assignment và đóng phiên cũ tại service; khóa giao dịch thật chưa chạy.

**Việc còn thiếu/cần xác nhận:** Có idempotent start và abandon; chạy DB retry cùng/đổi assignment/version, giữ một lượt đã commit.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.5/AC-04 — CF-10

**FR-3.5/AC-04** (mã cũ FR-3.5/AC-04) — **R**, việc **W06**.

> Khóa theo trẻ khi tạo phiên và kiểm tra số lượt trong giao dịch để bảo vệ trường hợp nhiều tab. Chỉ phiên COMPLETED (đã hoàn thành lượt chơi) tiêu hao số lượt theo cơ chế maxPlays (số lượt chơi tối đa) hiện tại.

**Đối chiếu source:** [apps/api/src/modules/gameplay/application/gameplay.service.ts](../../apps/api/src/modules/gameplay/application/gameplay.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/gameplay/application/gameplay.service.spec.ts](../../apps/api/src/modules/gameplay/application/gameplay.service.spec.ts), [apps/api/test/gameplay.e2e-spec.ts](../../apps/api/test/gameplay.e2e-spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts), [qa/journey/classroom.spec.ts](../../qa/journey/classroom.spec.ts).

**Phạm vi minh chứng lịch sử:** Nhiều yêu cầu bắt đầu và tiêu hao lượt COMPLETED có ca DB, đang bỏ qua.

**Việc còn thiếu/cần xác nhận:** DB có concurrent starts; chạy thật và chứng minh chỉ COMPLETED tiêu hao, không IN_PROGRESS/ABANDONED.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.5/AC-05 — CF-10

**FR-3.5/AC-05** (mã cũ FR-3.5/AC-05) — **E**, việc **W06**.

> TEACHER (nguồn giao từ giáo viên) gán context (bối cảnh chơi) SCHOOL (bối cảnh hoạt động tại lớp), GUARDIAN (nguồn giao từ phụ huynh) gán HOME (bối cảnh hoạt động gia đình). Phiên đã mở trong hạn được xử lý hoàn tất theo cơ chế phiên, không suy rằng ở nhà vật lý thì luôn là HOME. Preview (bản xem trước) không ghi phiên/điểm nghiệp vụ.

**Đối chiếu source:** [apps/api/src/modules/gameplay/application/gameplay.service.ts](../../apps/api/src/modules/gameplay/application/gameplay.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/gameplay/application/gameplay.service.spec.ts](../../apps/api/src/modules/gameplay/application/gameplay.service.spec.ts), [apps/api/test/gameplay.e2e-spec.ts](../../apps/api/test/gameplay.e2e-spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts), [qa/journey/classroom.spec.ts](../../qa/journey/classroom.spec.ts).

**Phạm vi minh chứng lịch sử:** Ghi nguồn và cấu hình phiên GUARDIAN/TEACHER tại service; chưa đủ bằng chứng preview và mọi biên hoàn tất sau hạn.

**Việc còn thiếu/cần xác nhận:** Có map TEACHER/SCHOOL và GUARDIAN/HOME; thêm preview không session/CE và phiên mở đúng hạn hoàn tất sau hạn theo contract.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.6/AC-01 — CF-10

**FR-3.6/AC-01** (mã cũ FR-3.6/AC-01) — **E**, việc **W06**.

> Theo hợp đồng, lô gửi tối đa 50 sự kiện, phiên tối đa 500. Kiểm tra schema, thứ tự và quyền sở hữu.

**Đối chiếu source:** [apps/api/src/modules/gameplay/domain/session-replay.ts](../../apps/api/src/modules/gameplay/domain/session-replay.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/gameplay/domain/session-replay.spec.ts](../../apps/api/src/modules/gameplay/domain/session-replay.spec.ts), [apps/api/src/modules/gameplay/domain/active-time.spec.ts](../../apps/api/src/modules/gameplay/domain/active-time.spec.ts), [apps/api/test/gameplay.e2e-spec.ts](../../apps/api/test/gameplay.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** Quyền/schema lô, giới hạn phiên và thứ tự; chưa khẳng định mọi biên kích thước HTTP.

**Việc còn thiếu/cần xác nhận:** Có batch shape và session limit; thêm biên chính xác 49/50/51 mỗi lô, 499/500/501 toàn phiên qua HTTP/DB.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.6/AC-02 — CF-10

**FR-3.6/AC-02** (mã cũ FR-3.6/AC-02) — **R**, việc **W06**.

> Máy chủ phát lại bằng shared runtime (bộ xử lý logic trò chơi dùng chung) theo nội dung lưu, từ chối kết quả không khớp. eventId (mã định danh sự kiện) lặp cùng payload (nội dung dữ liệu gửi) không tính lại; đổi payload với mã cũ là xung đột.

**Đối chiếu source:** [apps/api/src/modules/gameplay/domain/session-replay.ts](../../apps/api/src/modules/gameplay/domain/session-replay.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/gameplay/domain/session-replay.spec.ts](../../apps/api/src/modules/gameplay/domain/session-replay.spec.ts), [apps/api/src/modules/gameplay/domain/active-time.spec.ts](../../apps/api/src/modules/gameplay/domain/active-time.spec.ts), [apps/api/test/gameplay.e2e-spec.ts](../../apps/api/test/gameplay.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** Replay, payload sai và lặp sự kiện được kiểm tra bằng runtime cùng mock kho phiên.

**Việc còn thiếu/cần xác nhận:** Replay có duplicate/payload conflict/order/answer tests; chạy DB cùng batch retry, đối soát không tăng count/CE.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.6/AC-03 — CF-10

**FR-3.6/AC-03** (mã cũ FR-3.6/AC-03) — **N**, việc **W06**.

> sequenceNo (số thứ tự sự kiện) được ghi theo attemptIndex (chỉ số lần thực hiện) đã chấp nhận. durationMs (thời lượng tính bằng mili giây) tính từ timestamp (mốc thời gian) sự kiện trước, sự kiện đầu so với thời điểm bắt đầu; giá trị âm hoặc ngoài miền lưu được ghi null.

**Đối chiếu source:** [apps/api/src/modules/gameplay/domain/session-replay.ts](../../apps/api/src/modules/gameplay/domain/session-replay.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/gameplay/domain/session-replay.spec.ts](../../apps/api/src/modules/gameplay/domain/session-replay.spec.ts), [apps/api/src/modules/gameplay/domain/active-time.spec.ts](../../apps/api/src/modules/gameplay/domain/active-time.spec.ts), [apps/api/test/gameplay.e2e-spec.ts](../../apps/api/test/gameplay.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Thêm test repository mapping sequenceNo=attemptIndex và durationMs từ timestamp trước; âm, bằng0, vượt2147483647→null, qua nhiều batch.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.6/AC-04 — CF-10

**FR-3.6/AC-04** (mã cũ FR-3.6/AC-04) — **B**, việc **W07**.

> Web gửi ACTIVE mỗi 10 giây khi hoạt động, PAUSED (đang tạm dừng) khi ẩn/tạm dừng. Máy chủ tính activeMs (thời gian hoạt động tính bằng mili giây), im lặng ACTIVE trên 30 giây ghi đứt nhịp.

**Đối chiếu source:** [apps/api/src/modules/gameplay/domain/session-replay.ts](../../apps/api/src/modules/gameplay/domain/session-replay.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/gameplay/domain/session-replay.spec.ts](../../apps/api/src/modules/gameplay/domain/session-replay.spec.ts), [apps/api/src/modules/gameplay/domain/active-time.spec.ts](../../apps/api/src/modules/gameplay/domain/active-time.spec.ts), [apps/api/test/gameplay.e2e-spec.ts](../../apps/api/test/gameplay.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** Heartbeat, ẩn trang, mất nhịp tại tính thời gian máy chủ; chưa kiểm tra timer web bằng browser.

**Việc còn thiếu/cần xác nhận:** Có active-time domain; browser fake clock cho ACTIVE10s, hidden→PAUSED, resume/network gap; tách khỏi test active-time server.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W07 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-3.6/AC-05 — CF-10

**FR-3.6/AC-05** (mã cũ FR-3.6/AC-05) — **E**, việc **W06**.

> Lưu trạng thái IN\_PROGRESS/COMPLETED/ABANDONED (đang chơi, hoàn thành, bỏ dở), dataCompleteness (mức độ đầy đủ của dữ liệu phiên) và performance. Khoảng giữa sự kiện không thay thời gian hoạt động; không tự coi phiên bỏ dở là hoàn thành.

**Đối chiếu source:** [apps/api/src/modules/gameplay/domain/session-replay.ts](../../apps/api/src/modules/gameplay/domain/session-replay.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/gameplay/domain/session-replay.spec.ts](../../apps/api/src/modules/gameplay/domain/session-replay.spec.ts), [apps/api/src/modules/gameplay/domain/active-time.spec.ts](../../apps/api/src/modules/gameplay/domain/active-time.spec.ts), [apps/api/test/gameplay.e2e-spec.ts](../../apps/api/test/gameplay.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Assert DB IN_PROGRESS/COMPLETED/ABANDONED và completeness, không coi duration event là activeMs; đóng phiên không hoàn thành không có CE.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-4.1/AC-01 — CF-12

**FR-4.1/AC-01** (mã cũ FR-4.1/AC-01) — **R**, việc **W06**.

> Phiên hoàn thành hợp lệ được chấm và kích hoạt cập nhật snapshot. Lỗi tổng hợp giữ dấu chờ để bộ quét thử lại.

**Đối chiếu source:** [apps/api/src/modules/evaluation-profile/domain/assessment-profile.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-profile.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/gameplay/domain/session-performance.spec.ts](../../apps/api/src/modules/gameplay/domain/session-performance.spec.ts), [apps/api/src/modules/evaluation-profile/domain/assessment-profile.spec.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-profile.spec.ts), [apps/api/src/modules/evaluation-profile/infrastructure/pending-assessment-sweeper.spec.ts](../../apps/api/src/modules/evaluation-profile/infrastructure/pending-assessment-sweeper.spec.ts), [apps/api/test/assessment-profile.integration.ts](../../apps/api/test/assessment-profile.integration.ts), [apps/api/src/modules/gameplay/application/gameplay.service.spec.ts](../../apps/api/src/modules/gameplay/application/gameplay.service.spec.ts), [apps/api/src/modules/evaluation-profile/domain/assessment-trend.spec.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-trend.spec.ts).

**Phạm vi minh chứng lịch sử:** Chấm một lần và sweeper thử lại/dừng sau sáu lần tại service mock; snapshot đồng thời/giao dịch thật chưa chạy.

**Việc còn thiếu/cần xác nhận:** Có score-once/sweeper retries/backoff; chạy DB concurrent completions/pending marker và capture retry terminal state.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-4.1/AC-02 — CF-12

**FR-4.1/AC-02** (mã cũ FR-4.1/AC-02) — **E**, việc **W06**.

> ScoreCS/ScoreSS/ScoreCDP (điểm chỉ số, chuẩn và tổng quan) và LEVEL (mức đánh giá) khớp công thức/phạm vi Chương 5; giữ ruleVersion/scopeVersion và bằng chứng.

**Đối chiếu source:** [apps/api/src/modules/evaluation-profile/domain/assessment-profile.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-profile.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/gameplay/domain/session-performance.spec.ts](../../apps/api/src/modules/gameplay/domain/session-performance.spec.ts), [apps/api/src/modules/evaluation-profile/domain/assessment-profile.spec.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-profile.spec.ts), [apps/api/src/modules/evaluation-profile/infrastructure/pending-assessment-sweeper.spec.ts](../../apps/api/src/modules/evaluation-profile/infrastructure/pending-assessment-sweeper.spec.ts), [apps/api/test/assessment-profile.integration.ts](../../apps/api/test/assessment-profile.integration.ts), [apps/api/src/modules/evaluation-profile/domain/assessment-trend.spec.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-trend.spec.ts).

**Phạm vi minh chứng lịch sử:** Trọng số v3, biên LEVEL và tổng hợp chuẩn 15–17 trong fixture; chưa nghiệm thu toàn chuỗi lưu.

**Việc còn thiếu/cần xác nhận:** 79 smoke gồm phần domain; cần golden oracle độc lập toàn CE→CS→SS→CDP/LEVEL và DB rule/scope/evidence, không dựa cùng hàm làm expected.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-4.1/AC-03 — CF-12

**FR-4.1/AC-03** (mã cũ FR-4.1/AC-03) — **R**, việc **W06**.

> Thiếu dữ liệu trả LEVEL\_0/null (chưa đủ bằng chứng và chưa có điểm) và lý do. Có trạng thái hết cửa sổ, không hiển thị kết quả cũ đủ bằng chứng như kết quả hiện tại.

**Đối chiếu source:** [apps/api/src/modules/evaluation-profile/domain/assessment-profile.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-profile.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/gameplay/domain/session-performance.spec.ts](../../apps/api/src/modules/gameplay/domain/session-performance.spec.ts), [apps/api/src/modules/evaluation-profile/domain/assessment-profile.spec.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-profile.spec.ts), [apps/api/src/modules/evaluation-profile/infrastructure/pending-assessment-sweeper.spec.ts](../../apps/api/src/modules/evaluation-profile/infrastructure/pending-assessment-sweeper.spec.ts), [apps/api/test/assessment-profile.integration.ts](../../apps/api/test/assessment-profile.integration.ts), [apps/api/src/modules/evaluation-profile/domain/assessment-trend.spec.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-trend.spec.ts).

**Phạm vi minh chứng lịch sử:** Thiếu bằng chứng, ngưỡng ngày/phiên bản, hết cửa sổ và snapshot mới nhất tại hàm tổng hợp.

**Việc còn thiếu/cần xác nhận:** Domain có thiếu/expire/cutoff/latest snapshot; chạy DB expiry và UI không trình bày last-sufficient như current.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-4.1/AC-04 — CF-12

**FR-4.1/AC-04** (mã cũ FR-4.1/AC-04) — **R**, việc **W06**.

> Hồ sơ gộp SCHOOL/HOME và mức khó trong cùng tuổi, nhưng bộ đọc chỉ sử dụng contexts người xem được phép thấy.

**Đối chiếu source:** [apps/api/src/modules/evaluation-profile/domain/assessment-profile.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-profile.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/gameplay/domain/session-performance.spec.ts](../../apps/api/src/modules/gameplay/domain/session-performance.spec.ts), [apps/api/src/modules/evaluation-profile/domain/assessment-profile.spec.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-profile.spec.ts), [apps/api/src/modules/evaluation-profile/infrastructure/pending-assessment-sweeper.spec.ts](../../apps/api/src/modules/evaluation-profile/infrastructure/pending-assessment-sweeper.spec.ts), [apps/api/test/assessment-profile.integration.ts](../../apps/api/test/assessment-profile.integration.ts), [apps/api/src/modules/evaluation-profile/domain/assessment-trend.spec.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-trend.spec.ts).

**Phạm vi minh chứng lịch sử:** Gộp SCHOOL/HOME và mức khó tại domain; giới hạn quyền theo enrollment/consent thật chưa chạy.

**Việc còn thiếu/cần xác nhận:** Reader có school-only rebuild và contexts; chạy consent/revoke DB, đối soát gộp tuổi/mức đúng phạm vi người xem.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-4.1/AC-05 — CF-12

**FR-4.1/AC-05** (mã cũ FR-4.1/AC-05) — **E**, việc **W06**.

> Xu hướng tính theo ngày trong luồng 90 ngày hiện có, giữ phạm vi truy cập. Kết quả tự động không chờ giáo viên phát hành nhận xét.

**Đối chiếu source:** [apps/api/src/modules/evaluation-profile/domain/assessment-profile.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-profile.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/gameplay/domain/session-performance.spec.ts](../../apps/api/src/modules/gameplay/domain/session-performance.spec.ts), [apps/api/src/modules/evaluation-profile/domain/assessment-profile.spec.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-profile.spec.ts), [apps/api/src/modules/evaluation-profile/infrastructure/pending-assessment-sweeper.spec.ts](../../apps/api/src/modules/evaluation-profile/infrastructure/pending-assessment-sweeper.spec.ts), [apps/api/test/assessment-profile.integration.ts](../../apps/api/test/assessment-profile.integration.ts), [apps/api/src/modules/evaluation-profile/domain/assessment-trend.spec.ts](../../apps/api/src/modules/evaluation-profile/domain/assessment-trend.spec.ts).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Gắn assessment-trend.spec chưa trong map ban đầu; bổ sung/đối chiếu 90 ngày, calendar boundary, scope và profile cập nhật dù chưa PUBLISHED.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-4.2/AC-01 — CF-13

**FR-4.2/AC-01** (mã cũ FR-4.2/AC-01) — **E**, việc **W06**.

> Mức đích tuân ADAPT-1 (quy tắc điều chỉnh độ khó), tách theo trẻ, nhóm tuổi và chỉ số; không dùng nhận xét giáo viên làm đầu vào.

**Đối chiếu source:** [apps/api/src/modules/adaptive/domain/adaptive-state.ts](../../apps/api/src/modules/adaptive/domain/adaptive-state.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/adaptive/domain/adaptive-state.spec.ts](../../apps/api/src/modules/adaptive/domain/adaptive-state.spec.ts), [apps/api/src/modules/adaptive/domain/adaptive-replay.spec.ts](../../apps/api/src/modules/adaptive/domain/adaptive-replay.spec.ts), [apps/api/src/modules/adaptive/domain/version-allocation.spec.ts](../../apps/api/src/modules/adaptive/domain/version-allocation.spec.ts), [apps/api/src/modules/adaptive/application/guardian-preview.spec.ts](../../apps/api/src/modules/adaptive/application/guardian-preview.spec.ts).

**Phạm vi minh chứng lịch sử:** Biên tăng/giảm, giới hạn mức và cửa sổ ADAPT-1; chưa bao phủ mọi khóa tách trạng thái trong DB.

**Việc còn thiếu/cần xác nhận:** Domain raise/lower/ladder/window có smoke; DB kiểm tách child/age/criterion và bất biến khi chỉ sửa nhận xét.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-4.2/AC-02 — CF-13

**FR-4.2/AC-02(a)** (mã cũ FR-4.2/AC-02) — **E**, việc **W06**.

> Trả tối đa 3 Activity (loại hoạt động gắn với chỉ số) có bản hợp tuổi/đúng mức đích, kèm reason (lý do đề xuất), evidenceSessionIds (danh sách mã phiên làm bằng chứng) và versionCount (số phiên bản trò phù hợp). Phiên bản được chọn khi phân bổ giao bài.

**Đối chiếu source:** [apps/api/src/modules/adaptive/domain/adaptive-state.ts](../../apps/api/src/modules/adaptive/domain/adaptive-state.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/adaptive/domain/adaptive-state.spec.ts](../../apps/api/src/modules/adaptive/domain/adaptive-state.spec.ts), [apps/api/src/modules/adaptive/domain/adaptive-replay.spec.ts](../../apps/api/src/modules/adaptive/domain/adaptive-replay.spec.ts), [apps/api/src/modules/adaptive/domain/version-allocation.spec.ts](../../apps/api/src/modules/adaptive/domain/version-allocation.spec.ts), [apps/api/src/modules/adaptive/application/guardian-preview.spec.ts](../../apps/api/src/modules/adaptive/application/guardian-preview.spec.ts), [apps/api/src/modules/adaptive/domain/recommendations.spec.ts](../../apps/api/src/modules/adaptive/domain/recommendations.spec.ts), [apps/api/src/modules/adaptive/application/recommendations.service.spec.ts](../../apps/api/src/modules/adaptive/application/recommendations.service.spec.ts).

**Phạm vi minh chứng lịch sử:** Tối đa ba Activity và đúng mức đích/tuổi tại domain/service; chưa đủ mọi trường evidenceSessionIds/versionCount ở HTTP.

**Việc còn thiếu/cần xác nhận:** Có recommendation max3/target/version; thêm HTTP schema reason/evidenceSessionIds/versionCount đúng và không chốt version trước allocation.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

**FR-4.2/AC-02(b)** (mã cũ FR-4.2/AC-03) — **R**, việc **W06**.

> Ưu tiên LEVEL\_1, LEVEL\_2 rồi điểm các mức khác; LEVEL\_0 xếp sau. Đồng hạng xét lần luyện xa nhất rồi mã chỉ số, các lựa chọn trò có quy tắc ưu tiên ổn định.

**Đối chiếu source:** [apps/api/src/modules/adaptive/domain/adaptive-state.ts](../../apps/api/src/modules/adaptive/domain/adaptive-state.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/adaptive/domain/adaptive-state.spec.ts](../../apps/api/src/modules/adaptive/domain/adaptive-state.spec.ts), [apps/api/src/modules/adaptive/domain/adaptive-replay.spec.ts](../../apps/api/src/modules/adaptive/domain/adaptive-replay.spec.ts), [apps/api/src/modules/adaptive/domain/version-allocation.spec.ts](../../apps/api/src/modules/adaptive/domain/version-allocation.spec.ts), [apps/api/src/modules/adaptive/application/guardian-preview.spec.ts](../../apps/api/src/modules/adaptive/application/guardian-preview.spec.ts), [apps/api/src/modules/adaptive/domain/recommendations.spec.ts](../../apps/api/src/modules/adaptive/domain/recommendations.spec.ts).

**Phạm vi minh chứng lịch sử:** Ưu tiên LEVEL, điểm, lần luyện và trò mới trong domain fixture; chưa nghiệm thu thứ tự trình bày web.

**Việc còn thiếu/cần xác nhận:** Gắn recommendations.spec ranking/ties/fresh/already assigned; chạy mới và kiểm UI cùng thứ tự.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-4.2/AC-03 — CF-13

**FR-4.2/AC-03** (mã cũ FR-4.2/AC-04) — **E**, việc **W06**.

> Người lớn xem và xác nhận giao; cập nhật hồ sơ hoặc mức đích không tự sửa lượt chơi/lượt giao đã có.

**Đối chiếu source:** [apps/api/src/modules/adaptive/domain/adaptive-state.ts](../../apps/api/src/modules/adaptive/domain/adaptive-state.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/adaptive/domain/adaptive-state.spec.ts](../../apps/api/src/modules/adaptive/domain/adaptive-state.spec.ts), [apps/api/src/modules/adaptive/domain/adaptive-replay.spec.ts](../../apps/api/src/modules/adaptive/domain/adaptive-replay.spec.ts), [apps/api/src/modules/adaptive/domain/version-allocation.spec.ts](../../apps/api/src/modules/adaptive/domain/version-allocation.spec.ts), [apps/api/src/modules/adaptive/application/guardian-preview.spec.ts](../../apps/api/src/modules/adaptive/application/guardian-preview.spec.ts).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Chụp assignment/session trước và sau đổi target/profile; assert chỉ lượt giao mới dùng target mới, không tự sửa phiên/bài cũ.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-4.3/AC-01 — CF-14

**FR-4.3/AC-01** (mã cũ FR-4.3/AC-01) — **B**, việc **W07**.

> Phụ huynh xem kết quả tự động và nội dung nhận xét PUBLISHED của trẻ thuộc quyền; không xem nháp/lịch sử sửa/bằng chứng riêng dành cho giáo viên.

**Đối chiếu source:** [apps/api/src/modules/notifications/notification-outbox.ts](../../apps/api/src/modules/notifications/notification-outbox.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/notifications/notifications.service.spec.ts](../../apps/api/src/modules/notifications/notifications.service.spec.ts), [apps/api/test/teacher-assessments.integration.ts](../../apps/api/test/teacher-assessments.integration.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts), [apps/api/src/modules/classrooms/teacher-assessments.service.spec.ts](../../apps/api/src/modules/classrooms/teacher-assessments.service.spec.ts).

**Phạm vi minh chứng lịch sử:** Phụ huynh không nhận nháp ở service nhận xét; chưa xác nhận toàn bộ màn hình báo cáo.

**Việc còn thiếu/cần xác nhận:** Service PH chỉ published đã có; browser PH đúng trẻ xem kết quả và text, không draft/history/evidence nội bộ.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W07 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-4.3/AC-02 — CF-14

**FR-4.3/AC-02** (mã cũ FR-4.3/AC-02) — **E**, việc **W05**.

> Giao bài giáo viên, phát hành nhận xét và chuyển lớp tạo outbox (hàng chờ thông báo) trong các giao dịch tương ứng.

**Đối chiếu source:** [apps/api/src/modules/notifications/notification-outbox.ts](../../apps/api/src/modules/notifications/notification-outbox.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/notifications/notifications.service.spec.ts](../../apps/api/src/modules/notifications/notifications.service.spec.ts), [apps/api/test/teacher-assessments.integration.ts](../../apps/api/test/teacher-assessments.integration.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** DB đã có outbox assignment/publish/transfer; thêm rollback giao dịch nguồn không để outbox mồ côi và retry không trùng.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W05 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-4.3/AC-03 — CF-14

**FR-4.3/AC-03** (mã cũ FR-4.3/AC-03) — **N**, việc **W05**.

> Bộ xử lý outbox chạy mỗi 3 giây, lấy tối đa 50 sự kiện đến hạn, nhận quyền xử lý bằng cập nhật có điều kiện, dùng thời gian giữ 60 giây.

**Đối chiếu source:** [apps/api/src/modules/notifications/notification-outbox.ts](../../apps/api/src/modules/notifications/notification-outbox.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/notifications/notifications.service.spec.ts](../../apps/api/src/modules/notifications/notifications.service.spec.ts), [apps/api/test/teacher-assessments.integration.ts](../../apps/api/test/teacher-assessments.integration.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Thêm NotificationOutbox unit fake timer 3s, take50/lease60s/claim thất bại; DB nhiều worker chỉ một claim. Có integration transfer flush rồi, không ghi là hoàn toàn chưa có test.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W05 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-4.3/AC-04 — CF-14

**FR-4.3/AC-04** (mã cũ FR-4.3/AC-04) — **N**, việc **W05**.

> Lỗi giao có thử lại và lưu attempts/lastError (số lần thử và lỗi gần nhất); đủ 10 lần thì chờ xem xét thủ công. Thành công xóa outbox và ghi NotificationDelivery (bản ghi kết quả gửi thông báo) để thống kê độ trễ.

**Đối chiếu source:** [apps/api/src/modules/notifications/notification-outbox.ts](../../apps/api/src/modules/notifications/notification-outbox.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/notifications/notifications.service.spec.ts](../../apps/api/src/modules/notifications/notifications.service.spec.ts), [apps/api/test/teacher-assessments.integration.ts](../../apps/api/test/teacher-assessments.integration.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Đã có transfer flush lỗi lần 1 rồi thành công lần 2, assert attempts/lastError/Delivery trong classrooms.integration; bổ sung tới 10 lần/manual, backoff boundary, lease recovery và rollback delete+Delivery atomic.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W05 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-4.3/AC-05 — CF-14

**FR-4.3/AC-05** (mã cũ FR-4.3/AC-05) — **E**, việc **W05**.

> Notification (thông báo trong hệ thống) có dedupeKey (khóa chống trùng thông báo), danh sách/đánh dấu đã đọc chỉ thuộc người nhận. Thông báo là trong web, chưa có push/email báo cáo và chưa có tự tạo nhận xét định kỳ.

**Đối chiếu source:** [apps/api/src/modules/notifications/notification-outbox.ts](../../apps/api/src/modules/notifications/notification-outbox.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/notifications/notifications.service.spec.ts](../../apps/api/src/modules/notifications/notifications.service.spec.ts), [apps/api/test/teacher-assessments.integration.ts](../../apps/api/test/teacher-assessments.integration.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts).

**Phạm vi minh chứng lịch sử:** Chống trùng, danh sách và đánh dấu đọc đúng người nhận qua repository mock; chưa chứng minh outbox thật.

**Việc còn thiếu/cần xác nhận:** Có notify dedupe/owner/read service; thêm DB/read-unread HTTP và browser nhận đúng người, không suy có push/email ngoài phạm vi.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W05 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-4.4/AC-01 — CF-14

**FR-4.4/AC-01** (mã cũ FR-4.4/AC-01) — **N**, việc **W02**.

> Phụ huynh đăng ký và tạo hồ sơ không bắt buộc lớp, tự cấp mã khi con chưa có lớp.

**Đối chiếu source:** [apps/api/src/modules/family/family.service.ts](../../apps/api/src/modules/family/family.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/adaptive/application/guardian-preview.spec.ts](../../apps/api/src/modules/adaptive/application/guardian-preview.spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts), [apps/web/tests/guardian-child-view.test.mjs](../../apps/web/tests/guardian-child-view.test.mjs).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Thêm FamilyService/HTTP tạo con không lớp, cấp mã khi guardian ACTIVE; browser đăng ký→xác minh→tạo con→vào chơi.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-4.4/AC-02 — CF-14

**FR-4.4/AC-02** (mã cũ FR-4.4/AC-02) — **E**, việc **W02**.

> Chọn bài cố định hoặc thích ứng tạo ActivityAssignment (lượt giao bài) source GUARDIAN, classId (mã lớp học) null, có requestKey (khóa chống gửi lặp) chống gửi lặp.

**Đối chiếu source:** [apps/api/src/modules/family/family.service.ts](../../apps/api/src/modules/family/family.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/adaptive/application/guardian-preview.spec.ts](../../apps/api/src/modules/adaptive/application/guardian-preview.spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts), [apps/web/tests/guardian-child-view.test.mjs](../../apps/web/tests/guardian-child-view.test.mjs).

**Phạm vi minh chứng lịch sử:** Gửi lặp yêu cầu gia đình có ca DB chưa chạy; chưa bao phủ đủ cả hai chế độ giao.

**Việc còn thiếu/cần xác nhận:** DB có dedupe family, guardian-preview có conflict; mở rộng FIXED/ADAPTIVE source GUARDIAN,classId null và retry đổi payload.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-4.4/AC-03 — CF-14

**FR-4.4/AC-03** (mã cũ FR-4.4/AC-03) — **R**, việc **W02**.

> Trẻ đã có lớp vẫn được phụ huynh chọn hoạt động tại nhà. Quyền giáo viên đối với HOME phụ thuộc consent.

**Đối chiếu source:** [apps/api/src/modules/family/family.service.ts](../../apps/api/src/modules/family/family.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/adaptive/application/guardian-preview.spec.ts](../../apps/api/src/modules/adaptive/application/guardian-preview.spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts), [apps/web/tests/guardian-child-view.test.mjs](../../apps/web/tests/guardian-child-view.test.mjs), [apps/api/src/modules/learning-content/assignments.service.spec.ts](../../apps/api/src/modules/learning-content/assignments.service.spec.ts).

**Phạm vi minh chứng lịch sử:** Bài tại nhà vẫn chơi được khi đã có lớp ở service; tích hợp thật và quyền HOME còn thiếu kết quả.

**Việc còn thiếu/cần xác nhận:** Có assignments home-in-class/reader contexts; chạy DB và consent-v2 HOME on/off cho teacher.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-4.4/AC-04 — CF-14

**FR-4.4/AC-04** (mã cũ FR-4.4/AC-04) — **E**, việc **W02**.

> Tham gia/rời lớp giữ childId và lịch sử. Trẻ không lớp vẫn đăng nhập được nếu có người chăm sóc hoạt động và đủ điều kiện tài khoản/mã.

**Đối chiếu source:** [apps/api/src/modules/family/family.service.ts](../../apps/api/src/modules/family/family.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/adaptive/application/guardian-preview.spec.ts](../../apps/api/src/modules/adaptive/application/guardian-preview.spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts), [apps/web/tests/guardian-child-view.test.mjs](../../apps/web/tests/guardian-child-view.test.mjs).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Đã có transfer/leave rời rạc; thêm journey FAMILY độc lập→vào lớp→rời lớp, childId/history/code và đăng nhập khi còn caregiver ACTIVE.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W02 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-5.1/AC-01 — CF-15

**FR-5.1/AC-01** (mã cũ FR-5.1/AC-01) — **R**, việc **W08**.

> Activity cố định ánh xạ 11 GameType với chỉ số tại Chương 5. Khi lưu không nhận tên Activity/chỉ số tùy ý từ client (ứng dụng gửi yêu cầu).

**Đối chiếu source:** [apps/api/src/modules/learning-content/game-library.service.ts](../../apps/api/src/modules/learning-content/game-library.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/learning-content/game-library.service.spec.ts](../../apps/api/src/modules/learning-content/game-library.service.spec.ts), [apps/api/src/modules/game-generation/game-preview-access.service.spec.ts](../../apps/api/src/modules/game-generation/game-preview-access.service.spec.ts), [apps/api/test/game-generation.e2e-spec.ts](../../apps/api/test/game-generation.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** Ánh xạ GameType/chỉ số và không nhận tên/chỉ số tùy ý tại service kho.

**Việc còn thiếu/cần xác nhận:** Game-library test có map mọi GameType và từ chối tùy ý; chạy schema/catalog report, đối chiếu 11 loại.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W08 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-5.1/AC-02 — CF-15

**FR-5.1/AC-02** (mã cũ FR-5.1/AC-02) — **B**, việc **W07**.

> Lưu kiểm tra GameContent (cấu trúc nội dung trò chơi), tuổi tồn tại, độ khó, previewToken (mã xác nhận nội dung đã xem trước) gắn nội dung và reviewConfirmed=true (cờ xác nhận đã duyệt). Web chỉ mở duyệt khi preview đã sẵn sàng.

**Đối chiếu source:** [apps/api/src/modules/learning-content/game-library.service.ts](../../apps/api/src/modules/learning-content/game-library.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/learning-content/game-library.service.spec.ts](../../apps/api/src/modules/learning-content/game-library.service.spec.ts), [apps/api/src/modules/game-generation/game-preview-access.service.spec.ts](../../apps/api/src/modules/game-generation/game-preview-access.service.spec.ts), [apps/api/test/game-generation.e2e-spec.ts](../../apps/api/test/game-generation.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** Duyệt/độ khó/proof và kiểm tra preview HTTP; chưa xác nhận khóa nút duyệt trong browser.

**Việc còn thiếu/cần xác nhận:** Có review/proof/schema tests; browser chặn duyệt khi preview chưa ready và save khi chưa confirm/thiếu difficulty.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W07 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-5.1/AC-03 — CF-15

**FR-5.1/AC-03** (mã cũ FR-5.1/AC-03) — **R**, việc **W08**.

> Kiểm tra lại học liệu khi lưu. Cùng saveRequestId (mã yêu cầu lưu trò) và fingerprint (dấu nhận diện nội dung) trả trò đã lưu; cùng mã nhưng nội dung khác bị xung đột.

**Đối chiếu source:** [apps/api/src/modules/learning-content/game-library.service.ts](../../apps/api/src/modules/learning-content/game-library.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/learning-content/game-library.service.spec.ts](../../apps/api/src/modules/learning-content/game-library.service.spec.ts), [apps/api/src/modules/game-generation/game-preview-access.service.spec.ts](../../apps/api/src/modules/game-generation/game-preview-access.service.spec.ts), [apps/api/test/game-generation.e2e-spec.ts](../../apps/api/test/game-generation.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** Học liệu thay đổi, retry cùng nội dung và trùng khác fingerprint qua mock giao dịch.

**Việc còn thiếu/cần xác nhận:** Có recheck asset/save retry/fingerprint/concurrent duplicate; DB xác nhận uniqueness/version number thật.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W08 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-5.1/AC-04 — CF-15

**FR-5.1/AC-04** (mã cũ FR-5.1/AC-04) — **E**, việc **W08**.

> Kho có tìm/lọc/phân trang. Người tạo quản lý tuổi/trạng thái bản của mình, Admin quản lý kho chung; quyền FAMILY (kho trò riêng của phụ huynh) vẫn riêng theo người tạo.

**Đối chiếu source:** [apps/api/src/modules/learning-content/game-library.service.ts](../../apps/api/src/modules/learning-content/game-library.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/learning-content/game-library.service.spec.ts](../../apps/api/src/modules/learning-content/game-library.service.spec.ts), [apps/api/src/modules/game-generation/game-preview-access.service.spec.ts](../../apps/api/src/modules/game-generation/game-preview-access.service.spec.ts), [apps/api/test/game-generation.e2e-spec.ts](../../apps/api/test/game-generation.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** Quyền trạng thái/kho FAMILY/LIBRARY tại service; chưa đủ mọi bộ lọc và phân trang.

**Việc còn thiếu/cần xác nhận:** Có owner/archive/FAMILY tests; thêm list filter/pagination DB và mutation ngoài quyền theo LIBRARY/FAMILY.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W08 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-5.1/AC-05 — CF-15

**FR-5.1/AC-05** (mã cũ FR-5.1/AC-05) — **E**, việc **W08**.

> Không sửa nội dung phiên bản tại chỗ. Mẫu dựng theo độ khó/tuổi có kiểm tra khớp cấu hình khi lưu.

**Đối chiếu source:** [apps/api/src/modules/learning-content/game-library.service.ts](../../apps/api/src/modules/learning-content/game-library.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/learning-content/game-library.service.spec.ts](../../apps/api/src/modules/learning-content/game-library.service.spec.ts), [apps/api/src/modules/game-generation/game-preview-access.service.spec.ts](../../apps/api/src/modules/game-generation/game-preview-access.service.spec.ts), [apps/api/test/game-generation.e2e-spec.ts](../../apps/api/test/game-generation.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** Tạo phiên bản tiếp theo và khớp độ khó mẫu trong fixture; chưa chứng minh cạnh tranh DB thật.

**Việc còn thiếu/cần xác nhận:** Có next-version/difficulty/age tests; DB assert nội dung bản đã giao/chơi không bị update, nguồn mới có version mới.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W08 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-5.2/AC-01 — CF-15

**FR-5.2/AC-01** (mã cũ FR-5.2/AC-01) — **B**, việc **W07**.

> Admin/giáo viên tạo theo mẫu có schema/renderer. COUNTING (trò đếm số lượng) hiện đi qua LLM, các nhánh còn lại dựng từ cấu hình và quy tắc.

**Đối chiếu source:** [apps/api/src/modules/game-generation/game-generation.service.ts](../../apps/api/src/modules/game-generation/game-generation.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/game-generation/game-generation.spec.ts](../../apps/api/src/modules/game-generation/game-generation.spec.ts), [apps/api/test/game-generation.e2e-spec.ts](../../apps/api/test/game-generation.e2e-spec.ts), [services/ai/tests/test_generation.py](../../services/ai/tests/test_generation.py).

**Phạm vi minh chứng lịch sử:** Nhánh sinh spatial không AI và comparison qua HTTP với kho học liệu mock; chưa xác nhận tất cả 11 nhánh trong bản đồ này.

**Việc còn thiếu/cần xác nhận:** Có nhiều composition/domain tests; cần 11 mẫu qua create/save/assign/play/result trên browser hoặc protocol E2E kiểm API+UI, giữ matrix chỗ thiếu.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W07 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-5.2/AC-02 — CF-15

**FR-5.2/AC-02** (mã cũ FR-5.2/AC-02) — **R**, việc **W07**.

> Nội dung do LLM sinh chỉ được chấp nhận khi học liệu thuộc danh sách ứng viên. API kiểm tra schema, metadata/đáp án theo quy tắc mẫu, rồi đọc lại học liệu để phát hiện thay đổi/ngừng sử dụng sau lời gọi.

**Đối chiếu source:** [apps/api/src/modules/game-generation/game-generation.service.ts](../../apps/api/src/modules/game-generation/game-generation.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/game-generation/game-generation.spec.ts](../../apps/api/src/modules/game-generation/game-generation.spec.ts), [apps/api/test/game-generation.e2e-spec.ts](../../apps/api/test/game-generation.e2e-spec.ts), [services/ai/tests/test_generation.py](../../services/ai/tests/test_generation.py).

**Phạm vi minh chứng lịch sử:** Đọc lại học liệu inactive/mất sau sinh; chưa đủ toàn bộ metadata/đáp án LLM.

**Việc còn thiếu/cần xác nhận:** Có whitelist/metadata/missing/inactive post-generation ở unit/HTTP; tái dùng report và đối chiếu hậu kiểm thật trong live harness.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W07 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-5.2/AC-03 — CF-15

**FR-5.2/AC-03** (mã cũ FR-5.2/AC-03) — **R**, việc **W07**.

> Tối đa 2 lần gọi model trong hạn yêu cầu sinh trò 30 giây. Chỉ thử lại lỗi được cho phép; sai cấu hình/quyền/hạn mức không được tự gọi lặp vô hạn.

**Đối chiếu source:** [apps/api/src/modules/game-generation/game-generation.service.ts](../../apps/api/src/modules/game-generation/game-generation.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/game-generation/game-generation.spec.ts](../../apps/api/src/modules/game-generation/game-generation.spec.ts), [apps/api/test/game-generation.e2e-spec.ts](../../apps/api/test/game-generation.e2e-spec.ts), [services/ai/tests/test_generation.py](../../services/ai/tests/test_generation.py).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Có retry exactly once/deadline/config/quota tests; gắn lại thay vì đề xuất viết mới mọi ca.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W07 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-5.2/AC-04 — CF-15

**FR-5.2/AC-04** (mã cũ FR-5.2/AC-04) — **B**, việc **W07**.

> Sinh xong chưa tự lưu hoặc giao trẻ. Người lớn xem trước, duyệt và lưu bằng luồng kho.

**Đối chiếu source:** [apps/api/src/modules/game-generation/game-generation.service.ts](../../apps/api/src/modules/game-generation/game-generation.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/game-generation/game-generation.spec.ts](../../apps/api/src/modules/game-generation/game-generation.spec.ts), [apps/api/test/game-generation.e2e-spec.ts](../../apps/api/test/game-generation.e2e-spec.ts), [services/ai/tests/test_generation.py](../../services/ai/tests/test_generation.py).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Browser generation/preview/approve/save; DB không có game/assignment trước xác nhận, Cancel không ghi.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W07 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-5.2/AC-05 — CF-15

**FR-5.2/AC-05** (mã cũ FR-5.2/AC-05) — **R**, việc **W07**.

> Phụ huynh chỉ dùng nhánh không gọi LLM để tạo FAMILY, nhánh COUNTING bị chặn trong luồng đó.

**Đối chiếu source:** [apps/api/src/modules/game-generation/game-generation.service.ts](../../apps/api/src/modules/game-generation/game-generation.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/game-generation/game-generation.spec.ts](../../apps/api/src/modules/game-generation/game-generation.spec.ts), [apps/api/test/game-generation.e2e-spec.ts](../../apps/api/test/game-generation.e2e-spec.ts), [services/ai/tests/test_generation.py](../../services/ai/tests/test_generation.py), [apps/api/src/modules/learning-content/game-library.service.spec.ts](../../apps/api/src/modules/learning-content/game-library.service.spec.ts).

**Phạm vi minh chứng lịch sử:** Chặn COUNTING và lưu FAMILY tại service; chưa nghiệm thu toàn bộ UI phụ huynh.

**Việc còn thiếu/cần xác nhận:** Có guardian COUNTING block/deterministic MATCHING; mở rộng role matrix khi đồng thời nhiều vai trò, chỉ thêm nếu chưa có.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W07 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-5.3/AC-01 — CF-16

**FR-5.3/AC-01** (mã cũ FR-5.3/AC-01) — **E**, việc **W06**.

> Giáo viên giao cả lớp, nhóm hoặc danh sách trẻ ACTIVE trong lớp mình. FIXED (giao phiên bản cố định) chọn versionId, ADAPTIVE (giao theo độ khó phù hợp từng trẻ) chọn Activity và bảng phân bổ.

**Đối chiếu source:** [apps/api/src/modules/learning-content/assignments.service.ts](../../apps/api/src/modules/learning-content/assignments.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/learning-content/assignments.service.spec.ts](../../apps/api/src/modules/learning-content/assignments.service.spec.ts), [apps/api/src/modules/adaptive/application/adaptive-assignments.service.spec.ts](../../apps/api/src/modules/adaptive/application/adaptive-assignments.service.spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts), [qa/journey/classroom.spec.ts](../../qa/journey/classroom.spec.ts), [apps/api/test/classrooms.e2e-spec.ts](../../apps/api/test/classrooms.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** Snapshot cả lớp/nhóm/chọn trẻ và quyền ASSIGN; chưa đủ phân bổ ADAPTIVE.

**Việc còn thiếu/cần xác nhận:** Có recipient snapshot và adaptive targets; browser whole class/group/selected, FIXED/ADAPTIVE và đọc DB đúng người.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-5.3/AC-02 — CF-16

**FR-5.3/AC-02** (mã cũ FR-5.3/AC-02) — **E**, việc **W06**.

> Kiểm tra lại tuổi và ACTIVE của bản trò, membership (quan hệ trẻ thuộc lớp) người nhận; với ADAPTIVE, kiểm tra bảng phân bổ đã preview được gửi qua expectedRows trước khi áp overrides (lựa chọn thay thế do người lớn xác nhận). Thay đổi làm bản xem trước không còn khớp được báo để xem lại.

**Đối chiếu source:** [apps/api/src/modules/learning-content/assignments.service.ts](../../apps/api/src/modules/learning-content/assignments.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/learning-content/assignments.service.spec.ts](../../apps/api/src/modules/learning-content/assignments.service.spec.ts), [apps/api/src/modules/adaptive/application/adaptive-assignments.service.spec.ts](../../apps/api/src/modules/adaptive/application/adaptive-assignments.service.spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts), [qa/journey/classroom.spec.ts](../../qa/journey/classroom.spec.ts).

**Phạm vi minh chứng lịch sử:** Tuổi/trạng thái/người nhận tại service; cạnh tranh roster/revision ở DB chưa chạy; expectedRows cần ca HTTP rõ hơn.

**Việc còn thiếu/cần xác nhận:** DB có reviewed roster/revision; HTTP thiếu/sai expectedRows và race đổi tuổi/status/member/version sau preview, kiểm trước overrides.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-5.3/AC-03 — CF-16

**FR-5.3/AC-03** (mã cũ FR-5.3/AC-03) — **E**, việc **W06**.

> Giao có thể gắn giáo án COMPLETE của người tạo cùng revision. Giao dịch kiểm tra tập trò/Activity khớp khối giáo án và lưu lessonSnapshot (bản chụp giáo án khi giao bài) gồm các trường được chọn trong repository.

**Đối chiếu source:** [apps/api/src/modules/learning-content/assignments.service.ts](../../apps/api/src/modules/learning-content/assignments.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/learning-content/assignments.service.spec.ts](../../apps/api/src/modules/learning-content/assignments.service.spec.ts), [apps/api/src/modules/adaptive/application/adaptive-assignments.service.spec.ts](../../apps/api/src/modules/adaptive/application/adaptive-assignments.service.spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts), [qa/journey/classroom.spec.ts](../../qa/journey/classroom.spec.ts).

**Phạm vi minh chứng lịch sử:** Giữ revision giáo án khi giao có ca DB, chưa thực thi và chưa đủ mọi trường snapshot.

**Việc còn thiếu/cần xác nhận:** DB có stable revision; assert đủ lessonSnapshot fields/blocks/game set và ngoài owner/không COMPLETE bị chặn.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-5.3/AC-04 — CF-16

**FR-5.3/AC-04** (mã cũ FR-5.3/AC-04) — **E**, việc **W06**.

> requestKey/requestHash (khóa yêu cầu và dấu kiểm tra nội dung) bảo vệ yêu cầu gửi lặp. Controller giao FIXED bắt buộc requestKey và expectedChildIds; controller giao ADAPTIVE còn bắt buộc expectedRows. Các trường này tuy tùy chọn ở schema dùng chung nhưng được chuyển thành bắt buộc khi kiểm tra request HTTP. Gắn giáo án là tùy chọn; khi gắn phải gửi lessonPlanId và revision hợp lệ.

**Đối chiếu source:** [apps/api/src/modules/learning-content/assignments.service.ts](../../apps/api/src/modules/learning-content/assignments.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/learning-content/assignments.service.spec.ts](../../apps/api/src/modules/learning-content/assignments.service.spec.ts), [apps/api/src/modules/adaptive/application/adaptive-assignments.service.spec.ts](../../apps/api/src/modules/adaptive/application/adaptive-assignments.service.spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts), [qa/journey/classroom.spec.ts](../../qa/journey/classroom.spec.ts).

**Phạm vi minh chứng lịch sử:** Gửi lặp và reviewed roster có ca DB, chưa chạy; bắt buộc requestKey/expectedChildIds/expectedRows được đối chiếu tĩnh, chưa coi HTTP đạt.

**Việc còn thiếu/cần xác nhận:** Controller bắt buộc requestKey/expectedChildIds/expectedRows; thêm HTTP thiếu từng trường ở FIXED/ADAPTIVE và DB cùng key khác payload→conflict.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-5.3/AC-05 — CF-16

**FR-5.3/AC-05** (mã cũ FR-5.3/AC-05) — **E**, việc **W06**.

> ADAPTIVE thiếu bản đúng mức không tự chọn khó hơn/dễ hơn; người lớn có thể thay bản cùng Activity. Trẻ không nhận được bản nào được ghi bỏ qua, không tạo recipient (bản ghi người nhận bài) rỗng; không ai nhận được thì từ chối cả lượt.

**Đối chiếu source:** [apps/api/src/modules/learning-content/assignments.service.ts](../../apps/api/src/modules/learning-content/assignments.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/learning-content/assignments.service.spec.ts](../../apps/api/src/modules/learning-content/assignments.service.spec.ts), [apps/api/src/modules/adaptive/application/adaptive-assignments.service.spec.ts](../../apps/api/src/modules/adaptive/application/adaptive-assignments.service.spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts), [qa/journey/classroom.spec.ts](../../qa/journey/classroom.spec.ts).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Có allocation no-version và refuse nobody; DB lưu skipped riêng/không recipient rỗng, override đúng Activity, reject khác Activity.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-5.3/AC-06 — CF-16

**FR-5.3/AC-06** (mã cũ FR-5.3/AC-06) — **E**, việc **W06**.

> Lượt giao lưu người nhận, phiên bản và tuổi khi giao. maxPlays tùy chọn 1–100; completion (kết quả hoàn thành) lấy từ phiên COMPLETED đúng lượt giao, dữ liệu cũ theo cơ chế tương thích của code.

**Đối chiếu source:** [apps/api/src/modules/learning-content/assignments.service.ts](../../apps/api/src/modules/learning-content/assignments.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/learning-content/assignments.service.spec.ts](../../apps/api/src/modules/learning-content/assignments.service.spec.ts), [apps/api/src/modules/adaptive/application/adaptive-assignments.service.spec.ts](../../apps/api/src/modules/adaptive/application/adaptive-assignments.service.spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts), [qa/journey/classroom.spec.ts](../../qa/journey/classroom.spec.ts).

**Phạm vi minh chứng lịch sử:** Hoàn thành theo đúng assignment và snapshot; maxPlays cạnh tranh thật chưa chạy.

**Việc còn thiếu/cần xác nhận:** Có assignment-scoped completion DB; thêm biên maxPlays0/1/100/101 và dữ liệu legacy; snapshot tuổi/version giữ đúng.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-5.3/AC-07 — CF-16

**FR-5.3/AC-07** (mã cũ FR-5.3/AC-07) — **R**, việc **W06**.

> Có cập nhật/hủy bài, gia hạn, xin chơi lại theo trò và duyệt/từ chối. Duyệt có thể thêm hạn hoặc thêm lượt. Có luồng gia hạn thủ công, nguồn quyết định được lưu.

**Đối chiếu source:** [apps/api/src/modules/learning-content/assignments.service.ts](../../apps/api/src/modules/learning-content/assignments.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/learning-content/assignments.service.spec.ts](../../apps/api/src/modules/learning-content/assignments.service.spec.ts), [apps/api/src/modules/adaptive/application/adaptive-assignments.service.spec.ts](../../apps/api/src/modules/adaptive/application/adaptive-assignments.service.spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts), [qa/journey/classroom.spec.ts](../../qa/journey/classroom.spec.ts).

**Phạm vi minh chứng lịch sử:** Điều kiện xin chơi lại tại service; duyệt/gia hạn/đồng thời trên DB chưa chạy.

**Việc còn thiếu/cần xác nhận:** DB có replay/time/game isolation/deadline/concurrent approve; chạy đầy đủ và browser nguồn quyết định/gia hạn thời gian khác thêm lượt.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-5.3/AC-08 — CF-16

**FR-5.3/AC-08** (mã cũ FR-5.3/AC-08) — **E**, việc **W06**.

> Danh sách bài có phân trang theo hợp đồng. Trẻ không mở được bài ngoài quyền, chưa mở, hủy, quá hạn chưa gia hạn hoặc hết lượt chưa được cấp thêm.

**Đối chiếu source:** [apps/api/src/modules/learning-content/assignments.service.ts](../../apps/api/src/modules/learning-content/assignments.service.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/learning-content/assignments.service.spec.ts](../../apps/api/src/modules/learning-content/assignments.service.spec.ts), [apps/api/src/modules/adaptive/application/adaptive-assignments.service.spec.ts](../../apps/api/src/modules/adaptive/application/adaptive-assignments.service.spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts), [qa/journey/classroom.spec.ts](../../qa/journey/classroom.spec.ts), [apps/api/test/gameplay.e2e-spec.ts](../../apps/api/test/gameplay.e2e-spec.ts).

**Phạm vi minh chứng lịch sử:** Ngoài quyền, chưa mở và assignment khác bị chặn; còn thiếu đủ biên hủy/hạn/lượt và phân trang.

**Việc còn thiếu/cần xác nhận:** Có open/other-child/expiry tests; assert cancelled/closed/limit hết và cursor pagination qua HTTP, không coi mọi lỗi4xx là đúng.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-5.4/AC-01 — CF-16

**FR-5.4/AC-01** (mã cũ FR-5.4/AC-01) — **E**, việc **W06**.

> Giáo viên/phụ huynh xem bài, số lượt và tiến độ từ dữ liệu máy chủ của trẻ thuộc quyền.

**Đối chiếu source:** [apps/api/src/modules/learning-content/assignment-progress.ts](../../apps/api/src/modules/learning-content/assignment-progress.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/learning-content/assignments.service.spec.ts](../../apps/api/src/modules/learning-content/assignments.service.spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts), [qa/journey/classroom.spec.ts](../../qa/journey/classroom.spec.ts).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Có teacher progress và family static UI; kiểm API/DB tổng lượt/progress cùng dữ liệu cho đúng quyền GV/PH.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-5.4/AC-02 — CF-16

**FR-5.4/AC-02** (mã cũ FR-5.4/AC-02) — **R**, việc **W06**.

> Danh sách/chi tiết giữ sự phân biệt trạng thái bài, trạng thái phiên và trạng thái hoàn thành; lượt chưa ghi hoàn thành không tính là COMPLETED.

**Đối chiếu source:** [apps/api/src/modules/learning-content/assignment-progress.ts](../../apps/api/src/modules/learning-content/assignment-progress.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/learning-content/assignments.service.spec.ts](../../apps/api/src/modules/learning-content/assignments.service.spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts), [qa/journey/classroom.spec.ts](../../qa/journey/classroom.spec.ts).

**Phạm vi minh chứng lịch sử:** Tính completion và lượt theo đúng phiên COMPLETED/assignment tại service; chưa nghiệm thu trình bày UI.

**Việc còn thiếu/cần xác nhận:** Có linked completion/source tests; browser phân biệt assignment/session/completion, không tính phiên bỏ dở thành hoàn thành.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-5.4/AC-03 — CF-16

**FR-5.4/AC-03** (mã cũ FR-5.4/AC-03) — **E**, việc **W06**.

> Các bộ lọc lịch sử và dữ liệu rỗng tuân hợp đồng hiện có, cùng giới hạn chia sẻ với trường/nhà.

**Đối chiếu source:** [apps/api/src/modules/learning-content/assignment-progress.ts](../../apps/api/src/modules/learning-content/assignment-progress.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/learning-content/assignments.service.spec.ts](../../apps/api/src/modules/learning-content/assignments.service.spec.ts), [apps/api/test/assignments.integration.ts](../../apps/api/test/assignments.integration.ts), [qa/journey/classroom.spec.ts](../../qa/journey/classroom.spec.ts).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Có filter forwarding; assert query DB thực từng filter/rỗng/pagination và scope SCHOOL/HOME theo sharing.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; DB fixture và đối soát before/after. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W06 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-5.5/AC-01 — CF-15

**FR-5.5/AC-01(a)** (mã cũ FR-5.5/AC-01) — **E**, việc **W04**.

> Tài khoản chỉ có vai trò phụ huynh lưu trò scope (phạm vi dữ liệu) FAMILY với createdBy (người tạo). Trò không vào kho chung/lớp/gợi ý thích ứng.

**Đối chiếu source:** [apps/api/src/modules/gameplay/infrastructure/prisma-play-session.repository.ts](../../apps/api/src/modules/gameplay/infrastructure/prisma-play-session.repository.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/learning-content/game-library.service.spec.ts](../../apps/api/src/modules/learning-content/game-library.service.spec.ts), [apps/api/src/modules/gameplay/application/gameplay.service.spec.ts](../../apps/api/src/modules/gameplay/application/gameplay.service.spec.ts), [apps/web/tests/guardian-child-view.test.mjs](../../apps/web/tests/guardian-child-view.test.mjs).

**Phạm vi minh chứng lịch sử:** Lưu FAMILY riêng chủ sở hữu; chưa đủ bằng chứng loại khỏi mọi gợi ý thích ứng.

**Việc còn thiếu/cần xác nhận:** Có FAMILY save/ownership unit; DB xác nhận không lọt LIBRARY/class/recommendations kể cả record ACTIVE.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W04 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

**FR-5.5/AC-01(b)** (mã cũ FR-5.5/AC-03) — **E**, việc **W04**.

> Phụ huynh tạo trò mới được truy cập/giao cho trẻ thuộc quyền. Tài khoản khác, kể cả Admin qua luồng kho, không xem/giao trò FAMILY đó.

**Đối chiếu source:** [apps/api/src/modules/gameplay/infrastructure/prisma-play-session.repository.ts](../../apps/api/src/modules/gameplay/infrastructure/prisma-play-session.repository.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/learning-content/game-library.service.spec.ts](../../apps/api/src/modules/learning-content/game-library.service.spec.ts), [apps/api/src/modules/gameplay/application/gameplay.service.spec.ts](../../apps/api/src/modules/gameplay/application/gameplay.service.spec.ts), [apps/web/tests/guardian-child-view.test.mjs](../../apps/web/tests/guardian-child-view.test.mjs), [apps/api/src/modules/learning-content/assignments.service.spec.ts](../../apps/api/src/modules/learning-content/assignments.service.spec.ts).

**Phạm vi minh chứng lịch sử:** Kho riêng người tạo và chặn giáo viên giao FAMILY; chưa coi mọi vai trò/endpoint đã bao phủ.

**Việc còn thiếu/cần xác nhận:** Có creator-private kể cả Admin; HTTP đủ read/assign/update/status và trẻ ngoài quyền với side effect bằng0.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W04 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-5.5/AC-02 — CF-15

**FR-5.5/AC-02** (mã cũ FR-5.5/AC-02) — **E**, việc **W04**.

> Chỉ dùng mẫu không gọi LLM, kiểm tra học liệu/schema và duyệt trước khi lưu.

**Đối chiếu source:** [apps/api/src/modules/gameplay/infrastructure/prisma-play-session.repository.ts](../../apps/api/src/modules/gameplay/infrastructure/prisma-play-session.repository.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/learning-content/game-library.service.spec.ts](../../apps/api/src/modules/learning-content/game-library.service.spec.ts), [apps/api/src/modules/gameplay/application/gameplay.service.spec.ts](../../apps/api/src/modules/gameplay/application/gameplay.service.spec.ts), [apps/web/tests/guardian-child-view.test.mjs](../../apps/web/tests/guardian-child-view.test.mjs).

**Phạm vi minh chứng lịch sử:** Chặn COUNTING, yêu cầu duyệt/độ khó ở service; còn thiếu kiểm chứng đủ học liệu/schema theo từng mẫu FAMILY.

**Việc còn thiếu/cần xác nhận:** Có no-AI/review/proof tests; kiểm các nhánh deterministic FAMILY, schema/asset sai bị chặn, không dùng COUNTING trong mẫu hợp lệ.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W04 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).

## FR-5.5/AC-03 — CF-15

**FR-5.5/AC-03** (mã cũ FR-5.5/AC-04) — **N**, việc **W04**.

> Lượt chơi lưu lịch sử và kết quả luyện tập nhưng không tạo CriterionEvaluation (kết quả đánh giá chỉ số của một phiên), không cập nhật điểm hồ sơ hoặc ADAPT-1.

**Đối chiếu source:** [apps/api/src/modules/gameplay/infrastructure/prisma-play-session.repository.ts](../../apps/api/src/modules/gameplay/infrastructure/prisma-play-session.repository.ts).

**Test hiện có để tái dùng/đối chiếu assertion:** [apps/api/src/modules/learning-content/game-library.service.spec.ts](../../apps/api/src/modules/learning-content/game-library.service.spec.ts), [apps/api/src/modules/gameplay/application/gameplay.service.spec.ts](../../apps/api/src/modules/gameplay/application/gameplay.service.spec.ts), [apps/web/tests/guardian-child-view.test.mjs](../../apps/web/tests/guardian-child-view.test.mjs).

**Phạm vi minh chứng lịch sử:** [CẦN BỔ SUNG: đối chiếu ca hiện có hoặc lập ca nghiệm thu cụ thể; chưa gắn trong đợt báo cáo này, không kết luận repository không có test.]

**Việc còn thiếu/cần xác nhận:** Thêm DB FAMILY completed có lịch sử/performance nhưng không CE/CS/SS/CDP/ADAPT; positive control HOME+LIBRARY vẫn góp điểm.

**Minh chứng cần thu:** Report ca mới trên RC + assertion/input/expected/actual + exit/suite/skips; Ghi rõ mock/provider và giới hạn phạm vi. Với nhánh UI phải có browser report/ảnh theo ca; với AI live phải có manifest và source AI thật.

**Kết luận hiện tại:** Chưa kết luận. File đích/lịch/điều kiện hoàn tất xem W04 trong [backlog 10 ngày](BACKLOG_KIEM_THU_10_NGAY.md).
