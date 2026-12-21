# Báo cáo triển khai Blue-Green ngày 21/12/2026

[Nhật ký các lần triển khai](../CI_CD_DEPLOYMENT.md) · [Checklist TC2.6](RUBRIC_CHECKLIST.md) · [Quy trình vận hành và rollback](../../infra/deploy/BLUE_GREEN.md)

**Kết quả.** Website chuyển từ Blue `f603c5a` sang Green `9d7a040` trên cùng VPS. Trong 5 phút có log lưu tại repo, cả 900 yêu cầu đều trả HTTP 200. Thời gian từ commit đến khi GitHub xác nhận triển khai thành công là **15 phút 15 giây**, vượt mục tiêu TC2.6 **15 giây**.

## 1. Diễn biến trên VPS

Giờ Việt Nam (UTC+7). [Job staging](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50726845551/job/156536280840) gọi script đã cài trên máy chủ. [PR #68](https://github.com/VietHieuNguyen/LumiKids/pull/68) lưu cấu hình và bổ sung kiểm tra header từ runner. Lượt đo này dùng workflow trên dev trước khi tích hợp PR #68.

| Giờ | Sự kiện | Minh chứng |
|---|---|---|
| 11:16:08 | Ghi nhận commit trên dev | [9d7a040](https://github.com/VietHieuNguyen/LumiKids/commit/9d7a040dcfb3285ec248ac01f99eba783696e4fb) |
| 11:19:55 | Lượt cũ bị khóa khi chuẩn bị hạ tầng, chưa thay container | [Run 50726584197](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50726584197) |
| 11:27:49 | Bắt đầu đo từ ngoài VPS | [Log HTTPS, thời gian UTC](../../qa/blue-green/results/2026-12-21-public.txt) |
| 11:29:03 | Telegram API trả 200 cho thông báo bắt đầu | Job staging |
| 11:30:20 | Mẫu đầu tiên có header X-Lumi-Slot bằng green | Log HTTPS, dòng có green đầu tiên |
| 11:31:16 | Telegram API trả 200 cho thông báo hoàn tất | Job staging |
| 11:31:23 | GitHub ghi nhận success | [Deployment 8717457413](https://api.github.com/repos/VietHieuNguyen/LumiKids/deployments/8717457413/statuses) |
| 11:32:50 | Kết thúc 300 vòng đo được lưu trong repo | Dòng cuối log HTTPS |

Mẫu Green đầu tiên xuất hiện sau 14 phút 12 giây. Nhóm dùng mốc GitHub xác nhận sau hậu kiểm để so sánh nhất quán giữa các lần phát hành. Thời gian triển khai và thời gian người dùng bị gián đoạn là hai đại lượng khác nhau.

## 2. Kết quả đo và phạm vi

| Nơi đo | Phép kiểm tra | Kết quả |
|---|---|---|
| Máy ngoài VPS | GET `/`, `/login`, `/api/v1/site-settings` khoảng mỗi giây | Mỗi URL có 150 mẫu Blue và 150 mẫu Green. Tổng 900 HTTP 200, p95 200 ms, tối đa 1.230 ms |
| VPS sau chuyển | Web, API, AI, PostgreSQL, MinIO | Cả 5 container healthy. Blue đã dừng. Không còn migration chờ |
| VPS qua Nginx | Đối chiếu nội dung static của hai bản | 126/126 tệp khớp. Green có 116 tệp trong lần kiểm tra riêng |
| Vận hành | Probe, backup mã hóa và autoheal | 5/5 probe thành công, tạo backup sau chuyển thành công, timer hoạt động. Cần kiểm tra phục hồi riêng |
| [Lab k6](../../qa/blue-green/README.md) | Chuyển traffic và rollback ở 16 và 48 yêu cầu/giây | [2.881 yêu cầu](../../qa/blue-green/results/2026-12-21.txt), 0 lỗi 5xx, 0 lượt bị bỏ. [CPU và RAM](../../qa/blue-green/results/2026-12-21-cpu.txt) đo trong lab |

Toàn phiên quan sát 7 phút có 1.260 phản hồi 200. Repo lưu 900 mẫu đầu để đối chiếu cân bằng hai phiên bản. Khoảng cách lớn nhất giữa hai phản hồi liên tiếp cùng URL xấp xỉ 2,10 giây. Không ghi nhận 503 trong mẫu. Vẫn có thể có lỗi giữa các lần đo hoặc trên đường dẫn khác. Phép đo này chưa đủ để tính uptime 14 ngày.

## 3. Sự cố và cách xử lý

- **Trang đã mở thiếu JS/CSS sau chuyển phiên bản.** Trong lab, 2/14 tài nguyên trả 404 mỗi chiều khi chỉ đổi proxy. Biện pháp xử lý là lưu static chung trước khi đổi tuyến. Cần theo dõi dung lượng thư mục `/var/lib/lumikids-static`.
- **Bản mới không khỏe.** Trước khi chuyển, giữ nguyên bộ đang phục vụ. Trong cửa sổ hậu kiểm, chuyển lại bộ cũ nếu phát hiện lỗi. Đã kiểm tra bằng [test giả lập](../../infra/deploy/test-slots.py) và diễn tập trong lab. Chưa chủ động gây lỗi trên VPS. Sau cửa sổ này, xem [hướng dẫn rollback thủ công](../../infra/deploy/BLUE_GREEN.md).
- **Migration thay đổi.** Hai bộ dùng chung PostgreSQL và MinIO. Script chặn phát hành nếu bộ migration khác. Cần đánh giá tương thích và lập kế hoạch dữ liệu riêng. Rollback ứng dụng không khôi phục dữ liệu.
- **Cảnh báo.** HTTP 200 từ Telegram xác nhận API chấp nhận yêu cầu gửi. Cần lưu thêm bằng chứng người nhận thấy cảnh báo và tin phục hồi. Cả hai bộ cùng phụ thuộc một VPS.

## 4. Cách ghi lần sau

Từ máy ngoài VPS, bắt đầu đo trước khi job staging chuyển traffic. Lệnh sau tạo file theo giờ UTC trong thư mục hiện tại.

```bash
python3 qa/blue-green/observe.py lumikids.cv --seconds 420 | tee "https-$(date -u +%Y%m%dT%H%M%SZ).txt"
```

1. Sao chép mẫu bên dưới, thay bằng số liệu thực và liên kết log đã lọc. Giữ cả lượt lỗi trong phần sự cố.
2. Dùng [lệnh tra cứu GitHub](../CI_CD_DEPLOYMENT.md#lệnh-tra-cứu-từ-thư-mục-repo) để lấy thời điểm commit và trạng thái success của deployment. Đổi hai mốc về UTC+7 rồi tính hiệu.
3. Cập nhật bảng lịch sử, checklist TC2.6 và liên kết báo cáo. Không đưa khóa, token, mật khẩu, nội dung .env hoặc dữ liệu trẻ vào hồ sơ.

| Ngày, SHA, run, deployment | Slot trước → sau | Commit → success, thời lượng | HTTP, p95, 5xx | Backup, cảnh báo, rollback | Link log và việc còn lại |
|---|---|---|---|---|---|
| … | … | … | … | … | … |
