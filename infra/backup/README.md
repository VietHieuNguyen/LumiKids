# Sao lưu và diễn tập phục hồi LumiKids

[Tra cứu công cụ và tài khoản](../../docs/CONG_CU_LUMIKIDS.md) · [Tổng quan LumiKids](../../Readme.md)

Phạm vi NFR-6, [issue #47](https://github.com/VietHieuNguyen/LumiKids/issues/47). Cần Linux, Docker, Bash, flock, OpenSSL, Python 3 và Node.js 22 trên host. Dùng tài khoản triển khai có quyền chạy Docker. Không đưa khóa, bản sao hoặc log có dữ liệu thật lên GitHub.

## Thử với dữ liệu giả

Chạy từ gốc repo sau khi đã build image API và migrate của [stack local](../stack/README.md). Hai script không đọc file môi trường triển khai.

```bash
cd infra/backup
./test-seal.sh
./test.sh
```

Bài thử tạo PostgreSQL 16 và MinIO mới, không mở cổng host. Các container trợ giúp chỉ dùng chung network namespace với container tạm. Script chạy Prisma migrations, tạo hai trẻ giả qua PrismaService và một GameAsset cùng tệp mẫu, sao lưu rồi hủy nguồn thử. Script tạo đích mới để khôi phục, đọc lại tên và ngày sinh qua Prisma, kiểm tra kiểu nội dung, SHA-256 từng tệp và liên kết ACTIVE. Khi kết thúc, script dọn container và dữ liệu thử do chính nó tạo. Cần đủ RAM và dung lượng Docker cho một bộ dữ liệu phục hồi riêng.

## Vận hành trên VPS

Chép thư mục này vào /opt/lumikids/infra/backup cùng phiên bản triển khai. Trong ví dụ, `lumikids` là user triển khai. Đổi tên trong unit và các lệnh nếu cần. Chuẩn bị một lần với thư mục dữ liệu riêng, quyền 0700. Lệnh tạo khóa từ chối ghi đè khóa đã tồn tại.

```bash
sudo install -d -o lumikids -g lumikids -m 0700 /var/backups/lumikids
sudo install -d -o root -g lumikids -m 0750 /etc/lumikids
sudo bash -ec 'umask 077; set -C; openssl rand 32 > /etc/lumikids/backup.key; chown lumikids /etc/lumikids/backup.key'
```

Giữ bản khóa sao lưu và các khóa ứng dụng gốc, đặc biệt CHILD_DATA_KEY, ở kho bí mật ngoài VPS có kiểm soát truy cập. Mất khóa ứng dụng thì dù khôi phục được PostgreSQL cũng không giải mã được tên và ngày sinh. Không lưu khóa cạnh snapshot. Khi đổi khóa cần giữ cả khóa cũ tương ứng.

Chạy thủ công bằng tài khoản triển khai trong infra/backup. Dùng `lumikids-stack` thay cho `lumikids-prod` chỉ khi chủ đích sao lưu local. Thư mục trả về có dạng `YYYYMMDDTHHMMSSZ-xxxxxxxx` theo UTC. Giữ nguyên tên thư mục và hai tệp khi di chuyển.

```bash
export BACKUP_DIR=/var/backups/lumikids
export BACKUP_KEY_FILE=/etc/lumikids/backup.key
snapshot=$(./backup.sh lumikids-prod) || exit 1
printf '%s\n' "$snapshot"
```

Sau khi thử thành công, cài timer trên máy có systemd. Lịch đề xuất mỗi ngày lúc **02:15 giờ Việt Nam**, chạy bù khi bỏ lỡ. Kiểm tra lần chạy gần nhất và trạng thái lỗi sau khi cài.

```bash
sudo install -m 0644 lumikids-backup.service lumikids-backup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now lumikids-backup.timer
systemctl list-timers lumikids-backup.timer
journalctl -u lumikids-backup.service -n 20
```

- PostgreSQL được đọc bằng pg_dump định dạng custom. MinIO lấy phiên bản hiện tại dưới lumikids-game-assets/game-assets/, tối đa 32 MiB mỗi object, gồm khóa, nội dung, loại MIME và checksum. Không bao gồm lịch sử phiên bản, IAM, cấu hình host, tài khoản DB toàn cụm hay khóa ứng dụng.
- Dữ liệu đi qua ống dẫn vào AES-256-GCM. Mỗi tệp có IV ngẫu nhiên, gắn tên snapshot và tên tệp vào dữ liệu xác thực. Chỉ công bố thư mục sau khi cả hai tệp xác thực được và đã thu đủ object theo danh sách ACTIVE đọc ngay sau pg_dump. Lỗi giữa chừng giữ nguyên các bản trước đó.
- Hai nguồn được đọc tuần tự. Tránh deploy, sửa hoặc xóa tài sản trong cửa sổ sao lưu. Nếu cần một mốc nhất quán, khóa luồng ghi ở tầng vận hành trong cả cửa sổ. Chỉ định giờ chạy không tạo giao dịch chung cho hai kho.
- Sau mỗi lần chạy, sao chép snapshot đã mã hóa sang kho ngoài máy và theo dõi dung lượng. Đề xuất giữ 7 bản ngày và 4 bản tuần theo chính sách dữ liệu được duyệt. Chưa tự động sao chép ngoài máy hay xóa bản cũ. Không xóa bản tốt gần nhất. Thử phục hồi hằng tuần và trước thay đổi schema lớn.

## Diễn tập trên bản sao đã có

Thực hiện trên máy phục hồi có quyền xử lý dữ liệu tương ứng và Docker storage được bảo vệ. Chuẩn bị trước image PostgreSQL, MinIO và API đúng phiên bản. Chỉ định API_IMAGE của bản phát hành nếu không dùng image local. Đặt BACKUP_KEY_FILE như trên. Từ infra/backup, truyền đường dẫn tuyệt đối của snapshot đã sao chép.

```bash
./drill.sh "$snapshot"
```

Script không nhận địa chỉ DB đích. Nó tạo môi trường mới không mở cổng, kiểm tra xác thực trước khi chuyển dữ liệu cho pg_restore và trình ghi MinIO, kiểm tra số dòng Child, mọi tham chiếu GameAsset ACTIVE và đọc lại từng tệp. Sau khi kiểm tra, đích tạm bị dọn. Không đặt DRILL_FIXTURE_KEY khi kiểm tra bản thật. Kiểm tra giải mã trường cá nhân qua Prisma chỉ chạy trên fixture.

Nếu phục hồi thất bại, giữ nguyên môi trường đang chạy, kiểm tra phiên bản image, dung lượng, cặp tệp, đúng khóa và thử bản tốt liền trước. Diễn tập không chuyển traffic hoặc ghi đè production. Khôi phục để phục vụ người dùng cần đích lâu dài, khôi phục quyền DB/MinIO và khóa ứng dụng, kiểm tra đăng nhập và tải tài sản trước khi chuyển traffic.

## Minh chứng GitHub Actions

[PR #56](https://github.com/VietHieuNguyen/LumiKids/pull/56) đã vào dev tại `4feacdd`. Trong [Container smoke test](https://github.com/VietHieuNguyen/LumiKids/actions/runs/50476960962/job/155750409137), mở bước **Exercise encrypted backup and restore with disposable fixtures** để xem kiểm thử trên runner. Thời gian dưới đây đo riêng trên máy cá nhân.

## Biên bản local ngày 19/12/2026

| Kiểm tra | Kết quả |
|---|---|
| Mã hóa rồi giải mã dữ liệu ngẫu nhiên | Khớp từng byte |
| Sai khóa, đổi tên tệp, ghép hai bản, sửa dữ liệu | Đều bị từ chối trước khi xuất bản rõ |
| Xóa tệp ACTIVE rồi thử riêng trường hợp mất bucket của fixture | Bản lỗi không được công bố, bản đầu phục hồi được |
| Phục hồi vào PostgreSQL và MinIO mới | 2 trẻ giả, 1 object và 1 tham chiếu ACTIVE khớp |
| Thời gian do drill.sh đo | 4 giây, gồm tạo đích và kiểm tra, chưa tính tải image, dọn môi trường hoặc khôi phục traffic |
| systemd-analyze verify | Hai unit hợp lệ, chưa cài trên VPS |

Đây là kết quả fixture nhỏ trên Podman với image có sẵn. Chưa đo RTO, RPO thực tế, sự cố mất VPS hoặc khả năng phục hồi đầy đủ trên dữ liệu vận hành.

## VPS dùng systemd của tài khoản triển khai và Node trong Docker

Dùng phương án này khi máy chủ chưa cài Node. Chỉ bật một timer sao lưu. Lệnh dưới đây chạy trong `/opt/lumikids/infra/backup` với tài khoản `lumikids`. Kiểm tra `loginctl show-user lumikids -p Linger` trả về `Linger=yes` để lịch chạy cả khi đã đăng xuất. Cần có sẵn API, PostgreSQL và MinIO đang chạy.

```bash
set -e
umask 077
install -d -m700 ~/.config/lumikids ~/.local/state/lumikids-backup
mkdir -p ~/.config/systemd/user
key="$HOME/.config/lumikids/backup.key"
if [ ! -e "$key" ]; then (set -C; openssl rand 32 > "$key"); fi
install -m600 user/lumikids-backup.service lumikids-backup.timer ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user start lumikids-backup.service
systemctl --user enable --now lumikids-backup.timer
systemctl --user list-timers lumikids-backup.timer
systemctl --user show lumikids-backup.service -p Result -p ExecMainStatus
```

Mỗi ngày lúc 02:15 giờ Việt Nam, dịch vụ dùng image của API để chạy Node trong container riêng, tắt mạng và chỉ đọc khóa. Mỗi thư mục trong `~/.local/state/lumikids-backup` chứa bản xuất PostgreSQL và các tệp dưới tiền tố `game-assets/` của MinIO. Hai tệp được mã hóa và xác minh trước khi công bố. Chỉ sau lần sao lưu thành công mới giữ lại 7 bộ gần nhất theo tên UTC. Kiểm tra quy tắc bằng `bash test-retention.sh`.

Bản sao cục bộ vẫn có thể mất cùng VPS. Việc xác minh tính toàn vẹn chưa chứng minh khả năng phục hồi. Khi diễn tập theo hướng dẫn phía trên, cần máy có Node 22, khóa backup và khóa ứng dụng tương ứng. Không đưa các khóa vào Git.
