# Phong cách giao diện khu trẻ (claymorphism)

Trạng thái: **đề xuất, chưa áp dụng vào app.** Mục tiêu hiện tại là tạo bản xem thử, rồi QC trước khi nối vào giao diện.

## 1. Phạm vi

**Trong phạm vi**
- Khu trẻ sau khi đăng nhập: màn chọn trò, màn trò chơi, màn kết quả và phản hồi đúng/sai trong trò chơi.
- Bộ asset đối tượng (con vật, hình khối, đồ vật, biểu tượng, nhân vật hướng dẫn) cho trò chơi.

**Ngoài phạm vi, không sửa**
- **Trang đăng nhập bằng mã của trẻ.** Trang này đang dùng phong cách pastel + low-poly của landing. Không đổi màu, font, asset hay bố cục của trang này.
- Landing page, trang phụ huynh, trang giáo viên, trang admin.
- Dữ liệu, API, logic chấm điểm và engine trò chơi. Chỉ đổi lớp hiển thị.

## 2. Mẫu tham chiếu (nguồn gốc)

Thư mục: `claymorphism/` ở gốc repo.

| File | Nội dung | Dùng để tham chiếu |
|---|---|---|
| `claymorphism/image.png` | Nhân vật bé trai 3D đất sét, nền kem, áo kem, quần xanh sage, ba lô vàng, tóc nâu | Phong cách nhân vật, độ bo, độ bóng, nguồn sáng |
| `claymorphism/image copy.png` | Ngôi sao vàng 3D có đế hồng, mắt và má hồng, nền gradient xanh dương sang hồng | Phong cách đối tượng đơn lẻ, bóng đổ mềm |
| `claymorphism/image copy 2.png` | Bộ giao diện mobile: tím lavender, thẻ bo tròn, nút tròn, icon 3D, thanh điều hướng dưới, thanh tiến độ | Cấu trúc UI: thẻ, nút, tiến độ, điều hướng |
| `claymorphism/image copy 3.png` | Màn chào: nền đào nhạt, nhân vật 3D lavender và hồng, tiêu đề sans bo tròn, nút tím dạng viên | Phong cách màn chào và không gian trống |

Các mẫu này chỉ dùng để học phong cách, **không sao chép nguyên bản**. Nguồn gốc ảnh: do bạn tạo bằng Codex (2D) và các công cụ AI khác. Ghi rõ nguồn trong danh mục asset trước khi đưa vào sản phẩm.

## 3. Token (gợi ý ban đầu, cần chỉnh khi thử)

**Màu**
- Nền chính: kem `#FDF6EB`.
- Nền phụ: đào nhạt `#FFEFE3` (từ mẫu 3), có thể dùng gradient nhẹ.
- Tím chính (nút, tiến độ): `#7C5CE0` đến `#8B6CF0`.
- Xanh sage: `#8FC9A0`.
- Vàng bơ: `#FFD86B`.
- Hồng má: `#F5A3B5`.
- Nâu chữ: `#4A3424`. Không dùng đen thuần.
- Không dùng đỏ và xanh lá làm cặp đối lập duy nhất để báo đúng/sai. Đúng dùng vàng và sao; sai dùng lắc nhẹ và màu cam nhạt.

**Hình và bóng**
- Bo góc thẻ: 28–32px. Nút: bo tròn hoàn toàn.
- Bóng: một lớp bóng mềm dưới (`0 10px 24px rgba(74, 52, 36, 0.12)`) và một lớp sáng nhẹ ở mép trên trong (`inset 0 2px 0 rgba(255,255,255,0.7)`) để tạo cảm giác phồng.
- Viền: không viền đen. Nếu cần viền, dùng màu đậm hơn nền một bậc.

**Chữ**
- Font bo tròn có đủ dấu tiếng Việt. Ứng viên: Nunito, cần kiểm tra trước khi chốt.
- Cỡ chữ tối thiểu 20px trên màn chơi. Tiêu đề màn chơi 36–48px.

**Chạm và khoảng cách**
- Vùng chạm tối thiểu 96px. Nút chính tối thiểu 120px.
- Khoảng cách giữa hai vùng chạm tối thiểu 24px.

**Chuyển động**
- Đúng: nảy nhẹ 1 lần, sao hoặc icon vui. Thời lượng 300–500ms.
- Sai: lắc nhẹ 2 lần, không đỏ, không chữ lớn.
- Không đếm giờ, không điểm số hiện lên trước mặt trẻ.

## 4. Quy cách asset

- Định dạng: PNG nền trong suốt cho đối tượng; WebP cho ảnh nền.
- Kích thước: đối tượng 512×512 px; nút ≥ 256 px.
- Góc nhìn: chính diện hoặc 3/4 nhẹ, một nguồn sáng từ trên trái, bóng mềm dưới đối tượng.
- Tên file: `<nhom>-<ten>-<bien-the>.png`, ví dụ `animal-duck-default.png`.
- Mỗi asset phải có dòng trong danh mục: tên, nguồn (Codex/Blender/AI), người duyệt, ngày, giấy phép.
- Không có chữ, logo hay chi tiết nhỏ hơn 8px trong asset đối tượng.

## 5. Tiêu chí QC (chốt trước khi duyệt)

1. Không chạm vào trang đăng nhập trẻ và landing (kiểm tra diff).
2. Mọi nút chính đạt vùng chạm tối thiểu 96px.
3. Độ tương phản chữ nâu trên nền kem và trên thẻ đạt ít nhất 4.5:1.
4. Không có màu đỏ-xanh lá làm cặp đối lập duy nhất khi báo đúng/sai.
5. Các asset cùng nguồn sáng, cùng góc, cùng mức bóng.
6. Có danh mục asset với nguồn và giấy phép.
7. Chạy được trên màn hình 1024×768 và 768×1024 (máy tính bảng).

## 6. Quy trình

1. Codex làm bản xem thử trong thư mục riêng, ví dụ `design-preview/child-claymorphism/`, **không nối vào app**.
2. Codex tạo bảng token và trang mẫu gồm nút, thẻ, tiến độ, phản hồi đúng/sai, và 4–6 đối tượng thử.
3. Người duyệt QC theo mục 5, ghi kết quả.
4. Nếu đạt, mới nối vào khu trẻ theo từng màn, có commit riêng.

## 7. Điều chưa rõ

- Bạn có thêm mẫu nào không (màn chơi, nút, đối tượng cụ thể)?
- Font chữ có được phép dùng không (Nunito có giấy phép mở).

## 8. Công cụ đã sẵn sàng

- **Blender 4.5 LTS** (`/home/hieu/.local/bin/blender`): chạy nền bằng `blender -b --factory-startup -P script.py`. Đã kiểm tra chạy được.
- **Impeccable CLI 0.1.35** (`impeccable`, liên kết trong `~/.local/bin`): dùng `impeccable detect <đường dẫn>` để quét các mẫu thiết kế kém trong file HTML/CSS/JSX. Dùng ở bước QC mục 5.
- Chưa cài skill nào vào Codex. Lệnh `impeccable install` có thể ghi vào cấu hình harness, nên chỉ chạy khi bạn xác nhận.

## 9. Tránh "AI slop" (bắt buộc)

Codex không được dùng các mẫu sau, vì chúng làm giao diện trông như sinh hàng loạt:
- Gradient tím sang hồng hoặc xanh sang tím làm nền chính.
- Emoji làm icon (dùng icon SVG hoặc đối tượng 3D đã duyệt).
- Thẻ nổi đều nhau lặp lại, không có điểm nhấn hay thứ bậc.
- Chữ đậm khắp nơi, dấu gạch ngang nhiều, câu khen sáo rỗng ("Tuyệt vời!!!").
- Hình minh họa gần giống nhau, chỉ đổi màu.
- Bóng đổ hoặc glow lớn trên mọi phần tử.
- Trang trí không có chức năng (sao, tia, hạt bay) xuất hiện liên tục.

Thay vào đó: mỗi màn có một điểm nhấn rõ, đối tượng có mục đích học, chữ ngắn và cụ thể, phản hồi đúng/sai ngắn gọn. Chạy `impeccable detect` trên bản xem thử và ghi kết quả vào báo cáo. Mọi mục vi phạm phải được sửa trước khi QC.

Model Codex đang dùng: `gpt-6.1-sol`, suy luận `xhigh` (theo `~/.codex/config.toml`, ghi ngày 06/12/2026).
