# Theo dõi tiến độ LumiKids

Cập nhật ngày 16/12/2026 · [Milestones](https://github.com/VietHieuNguyen/LumiKids/milestones) · [Issue đang mở](https://github.com/VietHieuNguyen/LumiKids/issues) · [Báo cáo tuần](2026-W51.md) · [Nhật ký AI](../ai-usage/AI_USAGE_LOG.md)

[Checklist Mức 5](RUBRIC_CHECKLIST.md) ghi tỷ lệ theo từng nhóm. #44 đã kiểm tra local trên nhánh riêng. Số issue đã đóng chỉ đo tiến độ của nhóm việc này. Các phần đã hoàn thành trước khi tạo mốc được ghi trong báo cáo tuần. Chưa đặt hạn hoặc gán thành viên khi chưa có lịch và phân công đã thống nhất.

| Mốc | Công việc trên GitHub | Dấu hiệu hoàn thành |
|---|---|---|
| [M1 · Kiểm thử](https://github.com/VietHieuNguyen/LumiKids/milestone/1) | [#41 Truy vết AC](https://github.com/VietHieuNguyen/LumiKids/issues/41) · [#42 Coverage](https://github.com/VietHieuNguyen/LumiKids/issues/42) · [#43 Kiểm thử tải](https://github.com/VietHieuNguyen/LumiKids/issues/43) | Có ma trận test, báo cáo core và so sánh tải |
| [M2 · Staging](https://github.com/VietHieuNguyen/LumiKids/milestone/2) | [#44 Docker](https://github.com/VietHieuNguyen/LumiKids/issues/44) · [#45 CD](https://github.com/VietHieuNguyen/LumiKids/issues/45) | Có URL, lịch sử deploy theo SHA và biên bản rollback |
| [M3 · Vận hành](https://github.com/VietHieuNguyen/LumiKids/milestone/3) | [#46 Giám sát](https://github.com/VietHieuNguyen/LumiKids/issues/46) · [#47 Phục hồi](https://github.com/VietHieuNguyen/LumiKids/issues/47) | Có log giám sát 14 ngày, cảnh báo và lần khôi phục đã kiểm tra |
| [M4 · Thực nghiệm](https://github.com/VietHieuNguyen/LumiKids/milestone/4) | [#48 Khảo sát](https://github.com/VietHieuNguyen/LumiKids/issues/48) · [#49 Đánh giá AI](https://github.com/VietHieuNguyen/LumiKids/issues/49) · [#50 UAT](https://github.com/VietHieuNguyen/LumiKids/issues/50) | Có dữ liệu ẩn danh, kết quả đo và so sánh trước – sau |

## Cách cập nhật

1. Đầu tuần chọn issue, gán người phụ trách theo phân công và bổ sung hạn đã thống nhất. Bắt đầu #48 và liên hệ người tham gia #50 song song với #41 và #44. Kiểm tra ngay bản chốt sản phẩm và metric có chữ ký trước mốc 50% thời gian.
2. Khi mở PR, dẫn mã FR/AC hoặc NFR, ghi `Closes #<số>` nếu PR giải quyết trọn issue. Với công việc còn chờ nghiệm thu, dùng `Refs #<số>`. Kiểm tra trạng thái sau khi merge vào dev vì nhánh mặc định là main.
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
