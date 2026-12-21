# Theo dõi tiến độ LumiKids

Cập nhật ngày 21/12/2026 · [Milestones](https://github.com/VietHieuNguyen/LumiKids/milestones) · [Issue đang mở](https://github.com/VietHieuNguyen/LumiKids/issues) · [Báo cáo tuần](2026-W51.md) · [Nhật ký AI](../ai-usage/AI_USAGE_LOG.md)

[Tra cứu công cụ](../CONG_CU_LUMIKIDS.md) · [Nhật ký CI/CD](../CI_CD_DEPLOYMENT.md) · [Kiểm tra Docker và phục hồi](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50653065018)

**Cách đọc mã GitHub** — [Issue #44](https://github.com/VietHieuNguyen/LumiKids/issues/44) theo dõi Docker. [Issue #47](https://github.com/VietHieuNguyen/LumiKids/issues/47) theo dõi backup. Nhánh `feat/47-backup-restore` dùng số issue để truy vết. [PR #56](https://github.com/VietHieuNguyen/LumiKids/pull/56) đưa mã của công việc này vào dev.

- [x] [PR #55](https://github.com/VietHieuNguyen/LumiKids/pull/55) tích hợp cải tiến truy vấn và các phép đo tải. Xem [báo cáo Chương 6](../ke-hoach-chuong-6/CHUONG_6_KET_QUA_LOCAL.md).
- [x] PR #56 đã kiểm thử phục hồi dữ liệu giả trên máy cá nhân và GitHub Actions.
- [x] [Đo CD và chuyển Blue sang Green](2026-12-21-blue-green.md). Đã đối chiếu 4 lần phát hành thành công với GitHub Deployments.
- [ ] Tiếp tục theo dõi thời gian CD, thu minh chứng cảnh báo thực tế, uptime và phục hồi từ bản sao ngoài VPS. Đối chiếu từng issue trước khi đóng.

[Checklist Mức 5](RUBRIC_CHECKLIST.md) cập nhật phần kỹ thuật ngày 21/12. Tỷ lệ đóng issue chỉ phản ánh nhóm việc được tạo trên GitHub.

| Mốc | Công việc trên GitHub | Dấu hiệu hoàn thành |
|---|---|---|
| [M1 · Kiểm thử](https://github.com/VietHieuNguyen/LumiKids/milestone/1) | [#41 Truy vết AC](https://github.com/VietHieuNguyen/LumiKids/issues/41) · [#42 Coverage](https://github.com/VietHieuNguyen/LumiKids/issues/42) · [#43 Kiểm thử tải](https://github.com/VietHieuNguyen/LumiKids/issues/43) | Có ma trận test, báo cáo core và so sánh tải |
| [M2 · Staging](https://github.com/VietHieuNguyen/LumiKids/milestone/2) | [#44 Docker](https://github.com/VietHieuNguyen/LumiKids/issues/44) · [#45 CD](https://github.com/VietHieuNguyen/LumiKids/issues/45) | Có URL, lịch sử deploy theo SHA và biên bản rollback |
| [M3 · Vận hành](https://github.com/VietHieuNguyen/LumiKids/milestone/3) | [#46 Giám sát](https://github.com/VietHieuNguyen/LumiKids/issues/46) · [#47 Phục hồi](https://github.com/VietHieuNguyen/LumiKids/issues/47) | Có log giám sát 14 ngày, cảnh báo và lần khôi phục đã kiểm tra |
| [M4 · Thực nghiệm](https://github.com/VietHieuNguyen/LumiKids/milestone/4) | [#48 Khảo sát](https://github.com/VietHieuNguyen/LumiKids/issues/48) · [#49 Đánh giá AI](https://github.com/VietHieuNguyen/LumiKids/issues/49) · [#50 UAT](https://github.com/VietHieuNguyen/LumiKids/issues/50) | Có dữ liệu ẩn danh, kết quả đo và so sánh trước – sau |

## Các phase tiếp theo

Đã xác minh bản triển khai `272ef51` ngày 20/12. Mỗi phase có thể liên quan nhiều milestone. Chuẩn bị người tham gia và kịch bản UAT ngay khi bắt đầu phase 1.

| Phase | Công việc | Điều kiện hoàn thành |
|---|---|---|
| 1 · Staging và CD (#45) | Đo lại CD, lưu lịch sử deployment và diễn tập rollback trên môi trường cách ly | Truy cập được URL HTTPS, đối chiếu được SHA, có lần rollback thành công. Ghi thời gian từ commit tới staging, mục tiêu ≤15 phút |
| 2 · Vận hành (#46–47) | Xác minh cảnh báo và log tập trung, đo uptime từ ngoài VPS và lưu backup ngoài máy | Nhận được cảnh báo thử, có log, đạt uptime ≥99% trong 14 ngày và phục hồi được bản sao ngoài máy trên môi trường riêng |
| 3 · Kiểm thử và AI (#41–43, #49) | Rà soát 114 AC, đo tải trên dữ liệu đại diện, kiểm tra PII và chất lượng giáo án | Có kết quả cho 129 điều kiện, báo cáo tải tách hai kịch bản, thống kê lỗi AI trên ít nhất 200 đầu vào và danh sách lỗi còn mở |
| 4 · UAT và bảo vệ (#48, #50) | Thực hiện kịch bản với người dùng mục tiêu, cải tiến, đo lại và tổng hợp minh chứng | Ít nhất 10 người dùng thật, hoàn thành ≥90% tác vụ, SUS ≥80, có biên bản ẩn danh và số liệu trước/sau ít nhất một vòng cải tiến |

Theo [TC2.6](../Rubric.md#L170), theo dõi xuyên suốt sáu chặng CI/CD, tỷ lệ build xanh ≥90% và ít nhất 10 lần triển khai tự động trải đều trong kỳ. Lưu SHA, thời gian, URL và kết quả kiểm tra cho từng lần. Đối chiếu [TC2.7](../Rubric.md#L185) khi chốt UAT.

## Cách cập nhật

1. Đầu tuần chọn issue, gán người phụ trách theo phân công và bổ sung hạn đã thống nhất. Hồ sơ Bước 3 được lưu riêng theo xác nhận của sinh viên.
2. Viết tiêu đề và mô tả PR bằng tiếng Anh, dẫn mã FR/AC hoặc NFR, ghi `Closes #<số>` nếu PR giải quyết trọn issue. Với công việc còn chờ nghiệm thu, dùng `Refs #<số>`. Kiểm tra trạng thái sau khi merge vào dev vì nhánh mặc định là main.
3. Chỉ đóng issue sau khi điền kết quả thực tế và gắn minh chứng. Không đăng dữ liệu khảo sát gốc, tài khoản, mã trẻ hoặc bí mật. Lưu riêng báo cáo CI quan trọng trước khi artifact hết hạn.
4. Mỗi tuần tạo báo cáo theo [mẫu](TEMPLATE.md), ghi lần báo cáo thật với GVHD ít nhất một lần/tuần và theo dõi xác nhận theo chu kỳ hai tuần. Đối chiếu [Bước 3](../Rubric.md#L29) và [danh mục hồ sơ](../Rubric.md#L345).

## Lịch sử để đối chiếu

Bảng này lấy từ lịch sử Git của dev tại `bd8a1c6`, theo ngày tác giả ở múi giờ Việt Nam. Tuần ISO là tuần lịch. Chưa có ngày bắt đầu học kỳ để quy đổi tuần đồ án. Tần suất commit và tần suất báo cáo GVHD được theo dõi riêng.

| Tuần ISO | Khoảng ngày | Commit thường | Merge commit | PR tích hợp qua nhánh chính của dev |
|---|---|---:|---:|---|
| 2026-W41 | 05/10–11/10 | 1 | 0 | — |
| 2026-W42 | 12/10–18/10 | 0 | 0 | — |
| 2026-W43 | 19/10–25/10 | 0 | 0 | — |
| 2026-W44 | 26/10–01/11 | 0 | 0 | — |
| 2026-W45 | 02/11–08/11 | 1 | 0 | — |
| 2026-W46 | 09/11–15/11 | 6 | 0 | — |
| 2026-W47 | 16/11–22/11 | 81 | 9 | [#1](https://github.com/VietHieuNguyen/LumiKids/pull/1) [#2](https://github.com/VietHieuNguyen/LumiKids/pull/2) [#3](https://github.com/VietHieuNguyen/LumiKids/pull/3) [#4](https://github.com/VietHieuNguyen/LumiKids/pull/4) [#5](https://github.com/VietHieuNguyen/LumiKids/pull/5) [#6](https://github.com/VietHieuNguyen/LumiKids/pull/6) [#7](https://github.com/VietHieuNguyen/LumiKids/pull/7) |
| 2026-W48 | 23/11–29/11 | 32 | 5 | [#8](https://github.com/VietHieuNguyen/LumiKids/pull/8) [#9](https://github.com/VietHieuNguyen/LumiKids/pull/9) [#10](https://github.com/VietHieuNguyen/LumiKids/pull/10) [#11](https://github.com/VietHieuNguyen/LumiKids/pull/11) [#12](https://github.com/VietHieuNguyen/LumiKids/pull/12) |
| 2026-W49 | 30/11–06/12 | 198 | 15 | [#13](https://github.com/VietHieuNguyen/LumiKids/pull/13) [#14](https://github.com/VietHieuNguyen/LumiKids/pull/14) [#15](https://github.com/VietHieuNguyen/LumiKids/pull/15) [#16](https://github.com/VietHieuNguyen/LumiKids/pull/16) [#17](https://github.com/VietHieuNguyen/LumiKids/pull/17) [#18](https://github.com/VietHieuNguyen/LumiKids/pull/18) [#19](https://github.com/VietHieuNguyen/LumiKids/pull/19) [#20](https://github.com/VietHieuNguyen/LumiKids/pull/20) [#21](https://github.com/VietHieuNguyen/LumiKids/pull/21) [#22](https://github.com/VietHieuNguyen/LumiKids/pull/22) [#23](https://github.com/VietHieuNguyen/LumiKids/pull/23) [#24](https://github.com/VietHieuNguyen/LumiKids/pull/24) [#25](https://github.com/VietHieuNguyen/LumiKids/pull/25) [#26](https://github.com/VietHieuNguyen/LumiKids/pull/26) [#27](https://github.com/VietHieuNguyen/LumiKids/pull/27) |
| 2026-W50 | 07/12–13/12 | 95 | 7 | [#28](https://github.com/VietHieuNguyen/LumiKids/pull/28) [#29](https://github.com/VietHieuNguyen/LumiKids/pull/29) [#30](https://github.com/VietHieuNguyen/LumiKids/pull/30) [#31](https://github.com/VietHieuNguyen/LumiKids/pull/31) [#32](https://github.com/VietHieuNguyen/LumiKids/pull/32) [#34](https://github.com/VietHieuNguyen/LumiKids/pull/34) [#35](https://github.com/VietHieuNguyen/LumiKids/pull/35) |
| 2026-W51 | 14/12–20/12 | 30 | 6 | [#36](https://github.com/VietHieuNguyen/LumiKids/pull/36) [#37](https://github.com/VietHieuNguyen/LumiKids/pull/37) [#38](https://github.com/VietHieuNguyen/LumiKids/pull/38) [#39](https://github.com/VietHieuNguyen/LumiKids/pull/39) [#40](https://github.com/VietHieuNguyen/LumiKids/pull/40) [#51](https://github.com/VietHieuNguyen/LumiKids/pull/51) |
