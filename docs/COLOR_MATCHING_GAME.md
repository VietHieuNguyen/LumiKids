# Nối cùng màu (MATCHING v2, Chỉ số 51)

Cập nhật 11/12/2026. Một kiểu chơi của trò "Ghép đôi", không phải loại trò mới; không đổi DB, không gọi AI.

## Luật chơi
- Bàn ô vuông có mỗi màu hai viên. Trẻ kéo dây qua các ô từ viên này tới viên cùng màu; dây đi ngang/dọc, không đi chéo, không qua viên khác.
- Các dây không được cắt nhau. Dây mới hoàn thành mà đi qua dây cũ thì dây cũ bị gỡ; đang kéo thì dây cũ chỉ mờ đi, nhấc tay giữa chừng thì dây cũ trở lại.
- Nhấc tay giữa đường: phần dây đã vẽ được giữ, đặt tay vào đầu dây để kéo tiếp. Ấn vào viên đã nối rồi kéo để vẽ lại.
- Xong khi mọi màu cùng được nối một lúc. Không bắt buộc lấp đầy bàn.
- Trước lần chơi đầu, một bàn tay kéo mẫu hai ô đầu của cặp dài nhất (không kéo hết dây); chạm vào bàn là biến mất.
- Bàn phím: Enter trên viên màu, phím mũi tên để đi, Esc để bỏ.

## Theo nhóm tuổi (người lớn không chỉnh)
| Tuổi | Màu | Bàn | Ô trống trong lời giải | Tỉ lệ xong nếu chỉ kéo đường ngắn nhất |
|---|---|---|---|---|
| 3–4 | 5 | 5×5 | 4 | 50–90% |
| 4–5 | 7 | 6×6 | 3 | 20–50% |
| 5–6 | 9 | 7×7 | 0 | 0–20% |

Cột cuối là thước đo độ khó (`easeOf`): mô phỏng nối từng màu theo thứ tự ngẫu nhiên bằng đường ngắn nhất. Máy chủ sinh bàn từ một lời giải có sẵn (nên luôn giải được) và bỏ bàn ngoài khoảng trên; trong 400 lần không có bàn đạt thì lấy bàn gần nhất. Các khoảng này do nhóm phát triển đặt, chưa thử với trẻ.

## Dữ liệu và chấm điểm
- Yêu cầu tạo: `matching: { colorAgeGroupId }`. Nội dung: `schemaVersion: 2`, `relation: "COLOR"`, `gridSize`, mỗi viên có `cell` (= hàng × gridSize + cột), mỗi cặp có `path` là lời giải (dùng cho gợi ý). Không có `assetId`.
- Event `MATCH_DROP` có thêm `path`. `sourceId` là màu dây xuất phát, `targetId` là màu dây chạm tới. Máy chủ kiểm tra lại từng ô của dây.
- Mỗi màu là một nhiệm vụ. Chỉ tính **sai** khi trẻ nhấc tay trên viên **khác màu**; dây bị chặn, kéo dở, hoặc bị gỡ do cắt nhau không bị trừ điểm. Vì vậy điểm đo việc nhận ra hai màu giống nhau (Chỉ số 51), không đo khả năng tính đường.
- Trò chỉ lưu và giữ được ở đúng nhóm tuổi của số màu.
- Trẻ mù màu có thể không phân biệt được một số cặp; hiện chỉ có tên màu cho trình đọc màn hình.
- Ảnh viên màu (`apps/web/public/child-clay/colors/`) tô lại từ `claymorphism/redraw/shape-sphere-lavender.png`.

## Ảnh môi trường
`infra/asset-packs/clay-environments-01` thay ảnh Rừng cây, Biển, Thảo nguyên trong MinIO bằng `node dist/scripts/replace-asset-images.js clay-environments-01 --dry-run|--apply` (chạy trong `apps/api`), giữ nguyên mã học liệu; ảnh cũ lưu ở `tmp/`.
