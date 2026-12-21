# LumiKids · CI/CD và nhật ký triển khai

**Đối chiếu ngày 21/12/2026, giờ Việt Nam (UTC+7).** [Ứng dụng](https://lumikids.cv/login) · [GitHub Actions](https://github.com/VietHieuNguyen/LumiKids/actions) · [Cài đặt và rollback](../infra/deploy/README.md) · [TC2.6](Rubric.md#L168)

GitHub gọi môi trường là `staging`. Job này cập nhật trực tiếp website công khai trên VPS, nơi Docker Compose dùng tên dự án `lumikids-prod`. Nhóm hiện dùng chung một máy cho bản demo và bản triển khai từ `dev`. Một lần merge vào `dev` có thể thay đổi website mà người dùng đang truy cập.

## Khi nào website thay đổi?

| Sự kiện | Kiểm tra | Phát hành lên GHCR | Cập nhật VPS |
|---|---|---|---|
| Mở hoặc cập nhật PR | CI và kiểm tra container nếu khớp nhánh, đường dẫn | Không | Không |
| Push vào main hoặc chạy CI thủ công | CI | Không | Không |
| Push vào dev, kể cả merge PR | CI | Khi kiểm tra đạt và có `STAGING_DOMAIN` | Sau khi publish thành công và `STAGING_ENABLED=true` |

Ngày kiểm tra, CD đang bật. Đặt biến kích hoạt thành `false` để tạm dừng các lần triển khai tiếp theo. Việc đổi biến không hoàn tác bản hiện tại. Khi xử lý sự cố, kiểm tra cả các run đang chạy.

### Luồng của một bản phát hành

1. [LumiKids CI](../.github/workflows/ci.yml) kiểm tra lịch sử Git bằng Gitleaks, chạy Ruff và Pytest, build ứng dụng, kiểm tra kiểu, lint, Vitest, HTTP, PostgreSQL và Playwright. SonarQube phân tích mã với báo cáo LCOV.
2. Job `publish` đóng gói Web, API, AI và công cụ migration. Runner kiểm tra metadata chia sẻ, HTTP, kết nối AI và đọc ghi object thử. Bốn image được gắn cùng SHA đầy đủ và đẩy lên GHCR. Thiếu một image thì không chạy job triển khai.
3. Job `staging` xác minh host SSH và gọi [release.sh](../infra/deploy/release.sh) với SHA cùng tên miền. Script khóa phiên triển khai, kiểm tra Compose, tải image, chạy migration và chờ dịch vụ sẵn sàng. Máy chủ cần có sẵn file hạ tầng tương ứng. CD chỉ cập nhật image.
4. VPS kiểm tra hai URL qua Nginx nội bộ. Runner kiểm tra lại từ bên ngoài. Lỗi kiểm tra bên ngoài sau khi VPS đã chấp nhận bản mới cần được xử lý riêng.
5. [Container smoke test](../.github/workflows/stack.yml) là workflow riêng cho PR phù hợp hoặc chạy thủ công. Kết quả phục hồi dữ liệu giả trên runner không chứng minh khả năng phục hồi dữ liệu thật trên VPS.

## Nhật ký triển khai tự động

Chỉ ghi một dòng cho mỗi deployment GitHub thành công. Tra SHA ở commit, thời điểm kết thúc ở trạng thái `success` của deployment. Các mốc dưới đây dùng cùng múi giờ UTC+7.

| Ngày | SHA | Commit | Deployment thành công | Thời gian | Minh chứng |
|---|---|---|---|---|---|
| 20/12/2026 | [272ef51](https://github.com/VietHieuNguyen/LumiKids/commit/272ef51e86438ba1ec1c0bc02a339d4bb154ce7d) | 22:06:57 | 22:23:57 | 17 phút | [Run 50641595869](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50641595869) · [Deployment 8706703567](https://api.github.com/repos/VietHieuNguyen/LumiKids/deployments/8706703567/statuses) |

Job SSH chạy từ 22:18:07 đến 22:23:56. Image API tải xong lúc 22:19:54, image migration lúc 22:22:42. Hai lần tải chồng thời gian nên không cộng thời lượng từng image. Ngày 21/12, tag Web trên VPS vẫn khớp SHA trên. Web, API, AI, PostgreSQL và MinIO đều báo healthy. Hai đường dẫn công khai trả HTTP 200 tại thời điểm kiểm tra.

### Thay đổi đang chờ merge

[PR #62](https://github.com/VietHieuNguyen/LumiKids/pull/62) tại `15a0e96` đã qua [CI](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50653065036) và [kiểm tra container](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50653065018). Hai job phát hành và triển khai được bỏ qua theo điều kiện workflow. Chưa có số đo CD sau tối ưu.

| Phép đo | Trước | Trên nhánh PR | Phạm vi |
|---|---:|---:|---|
| Từ khi application bắt đầu đến khi SonarQube kết thúc | 6 phút 49 giây | 4 phút 11 giây | Hai run khác nhau, không bao gồm chờ runner, publish hoặc SSH |
| Dung lượng image migrate | 2,41 GB | 537 MB | Image local, chưa nén. PostgreSQL 16 tạm đã áp dụng 56 migration và lần chạy lại còn 0 migration chờ |

Job coverage chạy song song với application. SonarQube chờ coverage và AI. Publish vẫn đợi đủ các job. Buildx Bake tách cache cho từng image và đẩy song song sau smoke test. Kiểm tra PR đã xác nhận định nghĩa Bake. Hiệu quả cache và tốc độ đẩy lên GHCR cần đo trên dev.

## Thu minh chứng sau mỗi lần merge

- [ ] Ghi SHA, URL run, kết quả từng job và link deployment. Phân biệt thất bại, bị hủy và bị bỏ qua. Lưu artifact trước khi hết hạn theo [hướng dẫn QA](../qa/README.md).
- [ ] Sau khi PR #62 được tích hợp, xem Actions Summary để biết kích thước image và thời gian đến khi kiểm tra công khai hoàn tất. Dùng thời điểm GitHub ghi nhận deployment thành công cho bảng trên. Ghi chú lần tạo cache đầu, các lần tái sử dụng và thời gian chờ.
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
| Tỷ lệ xanh | ≥90% | 22 thành công, 6 lỗi, 7 bị hủy. Đạt 22/28 = 78,57% khi loại lần hủy, 22/35 = 62,86% khi tính tất cả |
| Triển khai tự động | ≥10 trải đều trong kỳ | 1 deployment thành công được xác minh |
| Commit đến staging | ≤15 phút | 17 phút, vượt 2 phút |
| Giám sát sau triển khai | Health check, log tập trung, cảnh báo | Đã có cấu hình và dịch vụ chạy. Cần minh chứng nhận cảnh báo và phục hồi thật |

Không suy ra uptime 14 ngày từ một lần kiểm tra HTTP. Ngưỡng cuối cùng cần đối chiếu cam kết Bước 3.
