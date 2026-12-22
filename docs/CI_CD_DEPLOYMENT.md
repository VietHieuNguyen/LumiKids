# LumiKids · CI/CD và nhật ký triển khai

**Đối chiếu ngày 21/12/2026, giờ Việt Nam (UTC+7).** [Ứng dụng](https://lumikids.cv/login) · [GitHub Actions](https://github.com/VietHieuNguyen/LumiKids/actions) · [Cài đặt và rollback](../infra/deploy/README.md) · [TC2.6](Rubric.md#L168)

GitHub gọi môi trường là `staging`. Job này cập nhật trực tiếp website công khai trên VPS, nơi Docker Compose dùng tên dự án `lumikids-prod`. Nhóm hiện dùng chung một máy cho bản demo và bản triển khai từ `dev`. Một lần merge vào `dev` có thể thay đổi website mà người dùng đang truy cập.

## Tra cứu nhanh

| Cần tìm | Mở tài liệu |
|---|---|
| Lần nào đã lên VPS, mất bao lâu, vì sao có job đỏ? | [Nhật ký bên dưới](#nhật-ký-triển-khai-tự-động) |
| Đo downtime, k6, lỗi static và rollback | [Báo cáo chuyển Blue sang Green ngày 21/12](progress/2026-12-21-blue-green.md) |
| Kiểm tra slot, cổng, chuyển về bản trước | [Hướng dẫn trên VPS](../infra/deploy/BLUE_GREEN.md) |
| Kết quả kiểm thử, báo cáo chương 6 | [QA](../qa/README.md) · [Kết quả local](ke-hoach-chuong-6/CHUONG_6_KET_QUA_LOCAL.md) |
| Còn thiếu minh chứng nào? | [Checklist rubric](progress/RUBRIC_CHECKLIST.md) · [Tiến độ](progress/README.md) · [Nhật ký AI](ai-usage/AI_USAGE_LOG.md) |

## Khi nào website thay đổi?

| Sự kiện | Kiểm tra | Phát hành lên GHCR | Cập nhật VPS |
|---|---|---|---|
| Mở hoặc cập nhật PR | CI và kiểm tra container nếu khớp nhánh, đường dẫn | Không | Không |
| Push vào main hoặc chạy CI thủ công | CI | Không | Không |
| Push vào dev, kể cả merge PR | CI | Khi kiểm tra đạt, có `STAGING_DOMAIN` và không bị đánh dấu `docs_only` | Sau khi publish thành công và `STAGING_ENABLED=true` |

Khi so sánh được với commit trước, thay đổi chỉ gồm Markdown ở gốc, Markdown trong docs hoặc README.md trong thư mục con sẽ chạy CI và bỏ qua publish, staging. Ngày kiểm tra, CD đang bật. Đặt biến kích hoạt thành `false` để tạm dừng các lần triển khai tiếp theo. Việc đổi biến không hoàn tác bản hiện tại. Khi xử lý sự cố, kiểm tra cả các run đang chạy.

### Luồng của một bản phát hành

1. [LumiKids CI](../.github/workflows/ci.yml) kiểm tra lịch sử Git bằng Gitleaks, chạy Ruff và Pytest, build ứng dụng, kiểm tra kiểu, lint, Vitest, HTTP, PostgreSQL và Playwright. SonarQube phân tích mã với báo cáo LCOV.
2. Job `publish` đóng gói Web, API, AI và công cụ migration. Runner kiểm tra metadata chia sẻ, HTTP, kết nối AI và đọc ghi object thử. Bốn image được gắn cùng SHA đầy đủ và đẩy lên GHCR. Thiếu một image thì không chạy job triển khai.
3. Job `staging` xác minh host SSH và gọi [release.sh](../infra/deploy/release.sh) với SHA cùng tên miền. Script khóa phiên triển khai và kiểm tra Compose. Hạ tầng trên VPS phải được cập nhật riêng. Từ lần chuyển ngày 21/12, [slots.py](../infra/deploy/slots.py) chặn thay đổi bộ migration để nhóm đánh giá tương thích trước khi phát hành.
4. VPS khởi động bộ Web, API, AI dự phòng, kiểm tra sức khỏe và lưu static trước khi Nginx đổi tuyến. Nếu hậu kiểm trong 10 vòng cách nhau 4 giây thất bại, hệ thống chuyển về bộ cũ. PostgreSQL và MinIO dùng chung. Lỗi kiểm tra bên ngoài sau khi VPS đã chấp nhận bản mới cần xử lý riêng.
5. [Container smoke test](../.github/workflows/stack.yml) là workflow riêng cho PR phù hợp hoặc chạy thủ công. Kết quả phục hồi dữ liệu giả trên runner không chứng minh khả năng phục hồi dữ liệu thật trên VPS.

## Đo thời gian commit đến staging ngày 22/12/2026

[Run 50964722050](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50964722050) của `80685b1` mất 1.193 giây từ commit đến GitHub Deployment thành công, vượt ngưỡng TC2.6 293 giây. Job application mất 685 giây, trong đó UI mất 144 giây và các hành trình nghiệp vụ chạy tiếp 384 giây. Publish mất 259 giây, staging mất 237 giây. Thời gian còn lại gồm thời gian chờ.

Sáu chặng theo rubric gồm build, kiểm tra tĩnh, kiểm thử, quét bảo mật, đóng gói và triển khai. Workflow phân bổ các chặng này vào nhiều job. Bản đề xuất tách journey thành ba runner chạy song song với application. Mỗi runner tự build và tạo PostgreSQL, MinIO, API cùng gateway mô phỏng riêng. Chi phí tính theo phút runner có thể tăng. Cả ba nhóm phải đạt trước khi publish. Các bước SonarQube, Gitleaks, kiểm thử image, HTTPS và rollback được giữ nguyên.

Nếu nhánh chạy lâu nhất trước publish mất 301 giây (685 trừ 384) và các phần còn lại giữ nguyên, tổng dự kiến là 809 giây. Đây là phép ước tính. Thời gian xếp hàng, shard chậm nhất, cache và tải image trên VPS có thể thay đổi kết quả. Sau merge, đối chiếu timestamp commit với trạng thái success đầu tiên của deployment cùng SHA bằng `python3 qa/quality/history.py` sau khi fetch dev. Lưu cả lượt vượt 900 giây.

## Nhật ký triển khai tự động

Chỉ ghi một dòng cho mỗi deployment GitHub thành công. Tra SHA ở commit, thời điểm kết thúc ở trạng thái `success` của deployment. Các mốc dưới đây dùng cùng múi giờ UTC+7.

| Ngày | SHA | Commit | Deployment thành công | Thời gian | Minh chứng |
|---|---|---|---|---|---|
| 20/12/2026 | [272ef51](https://github.com/VietHieuNguyen/LumiKids/commit/272ef51e86438ba1ec1c0bc02a339d4bb154ce7d) | 22:06:57 | 22:23:57 | 17 phút | [Run 50641595869](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50641595869) · [Deployment 8706703567](https://api.github.com/repos/VietHieuNguyen/LumiKids/deployments/8706703567/statuses) |
| 21/12/2026 | `41f2e11` | 00:23:10 | 00:33:08 | 9 phút 58 giây | [Run 50656254983](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50656254983) · [Deployment 8708502003](https://api.github.com/repos/VietHieuNguyen/LumiKids/deployments/8708502003/statuses) |
| 21/12/2026 | `f603c5a` | 10:06:22 | 10:14:11 | 7 phút 49 giây | [Run 50718791361](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50718791361) · [Deployment 8716383652](https://api.github.com/repos/VietHieuNguyen/LumiKids/deployments/8716383652/statuses) |
| 21/12/2026 | `9d7a040` | 11:16:08 | 11:31:23 | 15 phút 15 giây | [Run 50726845551](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50726845551) · [Deployment 8717457413](https://api.github.com/repos/VietHieuNguyen/LumiKids/deployments/8717457413/statuses) |

### Các lượt không tính vào số lần thành công

- [46f8bec](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50726584197/job/156532894830) thất bại lúc 11:19:55 ngày 21/12. Khóa triển khai đang được giữ khi cài Blue-Green. Script dừng trước khi thay container.
- [0af39f0](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50726687494) và [d18d5d5](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50726774004) bị hủy. Không có deployment tương ứng trong lịch sử staging.
- [PR #68](https://github.com/VietHieuNguyen/LumiKids/pull/68) tại `c4eafa7` đã qua [CI](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50728923229) và [stack](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50728923498). Publish và staging được bỏ qua trên PR.

### So sánh trước và sau tối ưu

Với `272ef51`, job SSH chạy từ 22:18:07 đến 22:23:56. Image API tải xong lúc 22:19:54, image migration lúc 22:22:42. Hai lần tải chồng thời gian. Sau khi merge [PR #62](https://github.com/VietHieuNguyen/LumiKids/pull/62), lần đầu mất 9 phút 58 giây, giảm 7 phút 02 giây so với lần trước. Thời gian còn phụ thuộc hàng đợi, cache và hậu kiểm. Bảng sau so sánh [CI của PR](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50653065036) và phép đo local.

| Phép đo | Trước | Trên nhánh PR | Phạm vi |
|---|---:|---:|---|
| Từ khi application bắt đầu đến khi SonarQube kết thúc | 6 phút 49 giây | 4 phút 11 giây | Hai run khác nhau, không bao gồm chờ runner, publish hoặc SSH |
| Dung lượng image migrate | 2,41 GB | 537 MB | Image local, chưa nén. PostgreSQL 16 tạm đã áp dụng 56 migration và lần chạy lại còn 0 migration chờ |

Job coverage chạy song song với application. SonarQube chờ coverage và AI. Publish vẫn đợi đủ các job. Buildx Bake tách cache cho từng image và đẩy song song sau smoke test. Kiểm tra PR đã xác nhận định nghĩa Bake. Hiệu quả cache và tốc độ đẩy lên GHCR cần đo trên dev.

## Thu minh chứng sau mỗi lần merge

- [ ] Ghi SHA, URL run, kết quả từng job và link deployment. Phân biệt thất bại, bị hủy và bị bỏ qua. Lưu artifact trước khi hết hạn theo [hướng dẫn QA](../qa/README.md).
- [ ] Xem Actions Summary để biết kích thước image và thời gian đến khi kiểm tra công khai hoàn tất. Dùng thời điểm GitHub ghi nhận deployment thành công cho bảng trên. Ghi chú lần tạo cache đầu, các lần tái sử dụng và thời gian chờ.
- [ ] Kiểm tra đăng nhập và một luồng nghiệp vụ bằng dữ liệu thử. Lưu kết quả theo SHA, không đính kèm cookie, token, URL ký hoặc dữ liệu trẻ em.
- [ ] Kiểm tra [giám sát](../infra/monitoring/README.md). Lưu bằng chứng log đã lọc, thông báo sự cố và phục hồi trong diễn tập có kiểm soát. Ghi riêng biên bản rollback và khôi phục dữ liệu.
- [ ] Cập nhật thủ công bảng trên và [checklist rubric](progress/RUBRIC_CHECKLIST.md). GitHub lưu lịch sử tự động, workflow không ghi ngược vào Markdown.

### Lệnh tra cứu từ thư mục repo

Cần GitHub CLI đã đăng nhập và quyền đọc Actions. Lệnh thứ hai đếm mỗi run một lần theo kết quả hiện tại, gồm PR, push và chạy thủ công. Chỉ tính success và failure trong mẫu số chính, công bố riêng số bị hủy.

```bash
gh run list --workflow ci.yml --branch dev --limit 10
gh api --paginate 'repos/{owner}/{repo}/actions/workflows/ci.yml/runs?per_page=100' \
  --jq '.workflow_runs[].conclusion' | sort | uniq -c
gh api --paginate 'repos/{owner}/{repo}/deployments?environment=staging&per_page=100' \
  --jq '.[] | [.id, .sha, .created_at] | @tsv'
gh api repos/{owner}/{repo}/deployments/8706703567/statuses \
  --jq '.[] | select(.state=="success") | .created_at'
gh api repos/{owner}/{repo}/commits/272ef51 --jq .commit.committer.date
```

## Đối chiếu TC2.6

| Chỉ số | Mức 5 | Đến 21/12 |
|---|---|---|
| Các chặng | ≥6 | Có build, phân tích tĩnh, kiểm thử, quét secret, đóng gói và triển khai tự động. Một số chặng chạy song song |
| Tỷ lệ xanh | ≥90% | 31 thành công, 7 lỗi, 10 bị hủy đến hết run CI của PR #68 tại `c4eafa7`. Đạt 31/38 = 81,58% khi loại lần hủy, 31/48 = 64,58% khi tính tất cả |
| Triển khai tự động | ≥10 trải đều trong kỳ | 4 lần thành công trong hai ngày, còn thiếu ít nhất 6 lần và bằng chứng phân bố theo tiến độ |
| Commit đến staging | ≤15 phút | 2/4 lần đạt. Lần gần nhất vượt 15 giây |
| Secret và rollback | Quản lý secret, phiên bản và rollback | GitHub Secrets, image theo SHA, [diễn tập rollback](../qa/blue-green/README.md). Chưa thử gây lỗi trên VPS thật |
| Giám sát sau triển khai | Health check, log tập trung, cảnh báo | Đã có cấu hình và dịch vụ chạy. Cần minh chứng nhận cảnh báo và phục hồi thật |

Không suy ra uptime 14 ngày từ một lần kiểm tra HTTP. Ngưỡng cuối cùng cần đối chiếu cam kết Bước 3.
