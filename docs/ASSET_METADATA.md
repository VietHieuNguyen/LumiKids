# Metadata học liệu dùng cho generation

Prompt để copy sang ChatGPT Web: [ASSET_METADATA_CHATGPT_PROMPT.txt](./ASSET_METADATA_CHATGPT_PROMPT.txt). Hướng dẫn này phản ánh mã hiện tại sau lần nâng cấp metadata, không phải đề xuất chưa triển khai.

Danh sách khóa chuyển tới AI lấy từ `AI_ASSET_ATTRIBUTE_KEYS` trong `packages/shared/src/game-content/asset-metadata.ts`; Web dùng cùng danh sách để cảnh báo trường không được gửi. Storage vẫn cho metadata JSON mở rộng, không đổi schema database.

Registry môi trường có thêm ARCTIC (Bắc cực), ANTARCTIC (Nam cực). Hai mã là vùng địa lý, không tự suy ra LAND/WATER và không thay thế cho nhau. Tên loài “gấu Bắc cực” không tự thêm một nhóm Bắc cực vào yêu cầu. Chim cánh cụt chung chung dùng LAND/SEA; chỉ thêm ANTARCTIC nếu đã xác định loài phù hợp, không gán ARCTIC. Ảnh môi trường cần `habitat` là mã cụ thể (FOREST/SEA/FARM…), không chỉ LAND/WATER và không chỉ `environmentType` vì trường đó không được gửi tới AI.

## Danh tính học liệu chung và tên gọi đồng nghĩa

Mọi loại học liệu dùng objectType cụ thể: MANGO, STRAWBERRY, JACKFRUIT, BOOK, CAR, PENCIL, CIRCLE… Không dùng chung FRUIT/TOY/SHAPE làm danh tính của nhiều đối tượng cần đếm riêng; đó là category. animalType chỉ bổ sung danh tính loài cho ảnh ANIMAL (hoặc ảnh cũ chưa khai category), không dùng thay objectType của trái cây/đồ vật.

`aliases` là mảng 1–12 chuỗi dài 1–40 ký tự, được whitelist gửi tới AI và dùng cùng nguồn dữ liệu cho nhận diện mục tiêu, composition và validation. Ví dụ ảnh tên “Quả dâu tây đỏ”, objectType STRAWBERRY, nên có aliases `["dâu tây", "quả dâu tây", "trái dâu tây", "strawberry"]`. Không nâng toàn bộ tags thành alias vì các tag màu/nhóm chung không chứng minh danh tính. Không cần sửa code để thêm loại học liệu mới có mã và alias rõ ràng.

COUNTING hỗ trợ đơn vị gọi như con/quả/trái/cái/chiếc/quyển/cuốn/tờ/viên/cây… và tên gọi có alias; có thể đếm một loại hoặc toàn bộ. Số lượng gắn màu được đối chiếu đúng loại–màu, tránh gom tất cả màu đỏ của các loại khác nhau vào cùng một số lượng. Phân biệt “quả cam” với “màu cam”. Mẫu chưa nhận diện hoặc alias trùng phải được làm rõ, không tự bịa học liệu. Giới hạn 20 hình tổng cộng, 2–6 đáp án và quyền/generation retry vẫn giữ nguyên.

## Ảnh sát thực tế có thể dùng cho nhiều bài

Ví dụ một bộ ba đã được quản trị viên xác nhận cặp:

| File | objectType | variant | lifeStage | matchKey | familyKey |
|---|---|---|---|---|---|
| lion-adult.png | LION | NORMAL | ADULT | LION_ADULT_POSE_01 | LION_FAMILY_01 |
| lion-adult-shadow.png | LION | SHADOW | ADULT | LION_ADULT_POSE_01 | bỏ trống |
| lion-young.png | LION | NORMAL | YOUNG | bỏ trống nếu chưa có cặp bóng | LION_FAMILY_01 |

Cả ba cùng `animalType: LION`, `visualStyle: REALISTIC`, `assetSet: ANIMALS_REALISTIC_01`. Hai ảnh thường có thể dùng cho đếm/phân loại mà không cần upload lại. Không thêm trường rỗng; bỏ trường chưa biết. matchKey chỉ xác nhận cặp hình ảnh, familyKey xác nhận quan hệ học liệu trưởng thành–con non, không chứng minh quan hệ huyết thống của hai cá thể trong ảnh.

Ví dụ attributes của ảnh trưởng thành (môi trường trong ví dụ cần được quản trị viên duyệt cho học liệu):

```json
{
  "category": "ANIMAL",
  "animalType": "LION",
  "variant": "NORMAL",
  "lifeStage": "ADULT",
  "visualStyle": "REALISTIC",
  "assetSet": "ANIMALS_REALISTIC_01",
  "matchKey": "LION_ADULT_POSE_01",
  "familyKey": "LION_FAMILY_01",
  "habitats": ["SAVANNA", "GRASSLAND"]
}
```

Màu của ảnh thật có thể không thuộc tám màu được đếm; không bắt buộc gán `color`. `visualStyle: REALISTIC` bao gồm ảnh chụp và tranh minh họa sát thực tế, không phải tuyên bố ảnh đó là ảnh chụp. Với bóng, phong cách là phong cách ảnh gốc.

## Quy tắc thực thi

- Mặc định loại SHADOW trước khi chọn ứng viên cho tất cả loại trò chơi. Chỉ giữ khi prompt yêu cầu rõ hình bóng. Ảnh cũ chưa có variant được xem là ảnh thường; nếu đó là bóng, quản trị viên cần khai báo SHADOW.
- Yêu cầu rõ ảnh thật/sát thực tế hoặc hoạt hình được lọc theo visualStyle đã khai báo. Nếu không yêu cầu phong cách, ảnh thường cũ thiếu visualStyle vẫn dùng được. Không tự đổi trạng thái hoặc bổ sung metadata cho ảnh có sẵn.
- Ghép bóng: mỗi cặp cần nguồn thường, đích bóng và cùng matchKey không rỗng. Nếu có animalType, visualStyle, assetSet ở cả hai ảnh thì chúng phải khớp. Cùng loài không đủ. Tối đa một cặp cho mỗi matchKey trong một lượt.
- Ghép trưởng thành–con non: nguồn ADULT, đích YOUNG, đều ảnh thường, cùng animalType và familyKey không rỗng. Nếu có visualStyle/assetSet ở cả hai thì phải khớp. Không bắt buộc cùng matchKey. Tối đa một cặp cho mỗi familyKey trong một lượt.
- Ghép hình giống nhau: cùng assetId hoặc matchKey; vẫn là hai item instance có local ID riêng.
- Ghép ngữ nghĩa khác vẫn cần người lớn duyệt khi thiếu bằng chứng. Các cặp khác loại (ví dụ đồ vật–chữ số) có thể thuộc bộ học liệu khác nhau; không ép assetSet giống nhau cho mọi cách ghép.
- Bộ chọn ưu tiên tên/mã/tags hơn metadata chung, dự trữ đối tượng/màu/ảnh nhóm được yêu cầu trước khi lấy các lựa chọn bổ sung. Bài bóng/trưởng thành–con non chọn cả cặp cùng lúc trong giới hạn 40 candidate; không chỉ giữ một nửa cặp. Truy hồi tối đa 120 dòng và không gọi DB trực tiếp từ generation module.
- Với CLASSIFICATION v2 thuần môi trường sống, nếu tất cả nhãn nhóm được xác định rõ và mọi item có ít nhất một nhóm đúng từ metadata, Nest chuẩn hóa toàn bộ correctGroupIds theo metadata. Ví dụ ảnh GRASSLAND có thể minh họa nhóm LAND theo quan hệ suy rộng; ảnh chỉ khai LAND không chứng minh nhóm GRASSLAND. Không đổi ảnh item, ID/nhãn nhóm hoặc tự đoán sinh thái. Phát cảnh báo METADATA_ANSWERS_NORMALIZED nếu có sửa đáp án. Nếu ảnh minh họa nhóm không đúng môi trường/không phải ENVIRONMENT/HABITAT, chọn ảnh môi trường phù hợp từ chính candidate whitelist, ưu tiên mã cụ thể khớp nhãn; không có ảnh thì bỏ assetId tùy chọn để hiện nhãn chữ. Phát GROUP_IMAGES_NORMALIZED khi sửa ảnh nhóm. Reference ngoài whitelist, nhãn mơ hồ hoặc item thiếu bằng chứng không được tự sửa. Vẫn validate đầy đủ và kiểm tra lại metadata ACTIVE sau model; lần kiểm tra cuối không tự sửa để phát hiện thay đổi metadata trong lúc generation.
- Không tăng số lần gọi model: tối đa hai; frontend không tự generation lại. Chưa có semantic search/vector hoặc cam kết mọi prompt đều tạo được. Ảnh, quan hệ, tiêu chí chưa khai báo và yêu cầu vượt contract vẫn có thể bị từ chối.

Hai lỗi mới có thông báo cụ thể trên UI: `SHADOW_PAIRS_INSUFFICIENT`, `OFFSPRING_PAIRS_INSUFFICIENT`. Bản Preview cũ vẫn được giữ nếu tạo lại thất bại.

## Prompt thử sau khi có đủ học liệu

```text
Tạo trò chơi ghép 3 cặp hình sư tử, hổ và khỉ với hình bóng tương ứng. Dùng ảnh sát thực tế.

Tạo trò chơi ghép 3 cặp con trưởng thành và con non của sư tử, hổ, lợn. Dùng ảnh sát thực tế.

Tạo trò chơi ghép 3 cặp hình giống nhau gồm sư tử, hổ, khỉ.

Tạo trò chơi đếm 5 con sư tử, chọn đáp án từ 4, 5 và 6. Dùng ảnh sát thực tế.
```

Khởi động lại API và AI Service để nạp logic/prompt mới. Build shared khi dùng package dist. Kiểm tra kiểu dữ liệu/lint có thể chạy offline; không gọi Gemini nếu chưa được người dùng cho phép. Không thay auth, quyền Library, preview proof, database hoặc nội dung GameContent contract.

## Bộ LUMI_PASTEL_01 (con vật 3D pastel)

Nguồn: `infra/asset-packs/lumi-pastel-01/` (`lumi-pastel-01.blend`, `webp/`, `manifest.json`). 8 con vật cùng phong cách gấu linh vật: thỏ, gà con, heo, mèo, ếch, cá, gấu, voi; `assetSet: LUMI_PASTEL_01`, `visualStyle: CARTOON_2D` (chưa có giá trị CARTOON_3D trong `ASSET_VISUAL_STYLES`), aliases tiếng Việt. Tải vào MinIO/DB qua API quản trị (không ghi DB trực tiếp):

```bash
node infra/asset-packs/upload-pack.mjs infra/asset-packs/lumi-pastel-01
```

Script hỏi tài khoản có `MANAGE_GAME_ASSETS` (mật khẩu ẩn, không lưu/in), bỏ qua ảnh đã có cùng tên + assetSet nên chạy lại an toàn.

## Bộ MEASUREMENT_01 (Chỉ số 44 — đo bằng đơn vị ước lệ, 30/11/2026)

Mười học liệu upload ngày 30/11/2026 được gắn metadata bằng `infra/asset-packs/measurement-01/metadata.json` và script:

```powershell
pnpm --filter api build
node apps/api/dist/scripts/enrich-measurement-assets.js --dry-run
node apps/api/dist/scripts/enrich-measurement-assets.js --apply
```

- Chỉ sửa đúng các id trong manifest, sau khi kiểm tra objectType và ACTIVE; gộp tags (giữ tag cũ), chỉ ghi các khóa trong manifest, giữ id/tên/objectKey/ảnh. Chạy lại báo `UNCHANGED`. Bản trước khi sửa lưu ở `tmp/measurement-assets-before-*.json` (gitignored).
- `measurementRoles` (khóa mới, có trong `AI_ASSET_ATTRIBUTE_KEYS`): `MEASURE_HORIZONTAL` (TRUCK, SCHOOL_BUS, TRAIN, PENCIL, RULER), `MEASURE_VERTICAL` (TREE, HOME), `CAPACITY_CONTAINER` (WATER_JAR), `CAPACITY_CUP` (CUP), `MEASUREMENT_UNIT` (khối vuông). `measurementAxis`: `HORIZONTAL`/`VERTICAL` cho vật được đo.
- `visualBounds` {left, top, right, bottom} (0..1) = khung phần không trong suốt của ảnh, script tính từ kênh alpha PNG. Giao diện dùng để cắt khoảng trắng, để chiều dài hiển thị của vật đúng bằng số khối × kích thước khối.
- Không lưu số đo/đáp án vào metadata: số khối, số cốc thuộc từng câu của trò chơi.
- Học liệu không có `measurementRoles` (PENCIL/RULER/BOOK cũ, bản INACTIVE, BOOK nghiêng) không bao giờ được chọn cho trò đo lường. BOOK mới chưa upload.

## Bộ SHAPES_01 (Chỉ số 45 — hình phẳng, hình khối, 30/11/2026)

34 học liệu upload ngày 30/11/2026 được gắn metadata bằng `infra/asset-packs/shapes-01/metadata.json` (đối chiếu từng ảnh) và script chung cho mọi bộ:

```powershell
pnpm --filter api build
node apps/api/dist/scripts/enrich-assets-cli.js shapes-01 --dry-run
node apps/api/dist/scripts/enrich-assets-cli.js shapes-01 --apply
```

Cùng cơ chế an toàn như MEASUREMENT_01 (chỉ đúng id, kiểm tra objectType + ACTIVE, gộp tags, chạy lại = `UNCHANGED`, bản cũ ở `tmp/shapes-01-assets-before-*.json`). `enrich-measurement-assets.js` vẫn dùng được (= `enrich-assets-cli.js measurement-01`).

- `shape` (khóa sẵn có): `CIRCLE`, `SQUARE`, `TRIANGLE`, `RECTANGLE` (`PLANE_SHAPES`) hoặc `SPHERE`, `CUBE`, `CYLINDER`, `RECTANGULAR_PRISM`, `CONE` (`SOLID_SHAPES`). Bốn hình chuẩn dùng chung objectType `SHAPE`, phân biệt bằng `shape`.
- `shapeDimension` (khóa mới): `2D` | `3D`, luôn khớp `shape`.
- `shapeFidelity` (khóa mới): `EXACT` — dùng được cho câu hỏi tự động; `APPROXIMATE` — chỉ gần giống (PIZZA_SLICE, WATERMELON_SLICE, SOAP_BAR, PENCIL_CASE); `PART` — chỉ một phần vật có hình đó (GIFT_BOX: mặt trước vuông, không gán CUBE; ROAD_SIGN: biển trên cột; GLOBE: quả cầu trên chân đế; TRAFFIC_CONE: nón trên đế vuông). Hai loại sau cần người lớn duyệt, không đưa vào bộ sinh câu hỏi tự động.
- `category`: `SHAPE` cho hình/khối chuẩn; đồ vật giữ nhóm thật (FOOD, FRUIT, TOY, KITCHENWARE, BUILDING_PART, TRAFFIC, SCHOOL_SUPPLY, HOUSEHOLD, OBJECT).
- `color` chỉ ghi khi rõ và thuộc bảng màu đếm được (`countingColorSchema`); hộp quà hồng, cửa nâu không ghi màu.
- Chưa gắn: BLACKBOARD, BOOK, PICTURE_FRAME, TELEVISION (cùng đợt upload, ngoài danh sách) và bản SPHERE INACTIVE.
- Lưu ý khi làm trò: bộ kiểm tra nhóm phân loại hiện chỉ nhận `CIRCLE/SQUARE/TRIANGLE` từ nhãn nhóm; `RECTANGLE` và hình khối cần bổ sung khi làm trò Chỉ số 45.

## Bộ DAILY_ROUTINE_01 (Chỉ số 48 — hôm qua, hôm nay, ngày mai; thứ tự các ngày trong tuần, 30/11/2026)

14 ảnh hoạt động hằng ngày upload ngày 30/11/2026 được gắn metadata bằng `infra/asset-packs/daily-routine-01/metadata.json`. Đã đối chiếu từng ảnh; ảnh hoạt hình, nền trong suốt.

```powershell
pnpm --filter api build
node apps/api/dist/scripts/enrich-assets-cli.js daily-routine-01 --dry-run
node apps/api/dist/scripts/enrich-assets-cli.js daily-routine-01 --apply
```

Cùng cơ chế an toàn như các bộ trên. Bản cũ lưu ở `tmp/daily-routine-01-assets-before-*.json`.

- **Danh sách:** WAKE_UP, BRUSH_TEETH, TAKE_BATH, EAT_BREAKFAST, TIDY_TOYS, RIDE_BICYCLE, PLAY_SOCCER, BUILD_BLOCKS, FEED_DOG, WATER_PLANTS, GO_TO_SCHOOL, READ_BOOK, FAMILY_READING, DRAW_PICTURE.
- **Attributes:** chỉ dùng khóa có sẵn.
  - `category: DAILY_ACTIVITY` (ảnh mô tả một hoạt động, không phải một đồ vật).
  - `assetSet: DAILY_ROUTINE_01`, `variant: NORMAL`, `visualStyle: CARTOON_2D`.
  - `aliases` gồm tên tiếng Việt, từ đồng nghĩa và tên tiếng Anh.
  - `visualBounds` do script tính.
- **Loại hoạt động** chưa có khóa riêng nên nằm trong tags, song ngữ:

  | Loại hoạt động | Asset |
  |---|---|
  | `sinh hoạt cá nhân`/`personal care`, `vệ sinh cá nhân`/`hygiene` | WAKE_UP, BRUSH_TEETH, TAKE_BATH, EAT_BREAKFAST |
  | `ăn uống`/`meal` | EAT_BREAKFAST |
  | `tự phục vụ`/`việc nhà`/`chores` | TIDY_TOYS |
  | `vui chơi`/`play`, `vận động`/`outdoor play` | RIDE_BICYCLE, PLAY_SOCCER, BUILD_BLOCKS (`indoor play`) |
  | `chăm sóc vật nuôi`/`pet care` | FEED_DOG |
  | `chăm sóc cây`/`plant care`/`gardening` | WATER_PLANTS |
  | `học tập`/`learning` | GO_TO_SCHOOL, READ_BOOK, DRAW_PICTURE (`nghệ thuật`/`art`) |
  | `gia đình`/`family` + `learning` | FAMILY_READING |

- **Tag chung:** `hoạt động hằng ngày`, `daily activity`, `daily routine`, `daily timeline`.
- **Tag buổi:** `buổi sáng`/`morning` chỉ gắn cho WAKE_UP và EAT_BREAKFAST, là ngữ cảnh, không phải thời gian bắt buộc.
- **Không gắn ngày vào học liệu.** Học liệu không chứa hôm qua/hôm nay/ngày mai hay thứ trong tuần. Thời điểm của hoạt động do câu hỏi hoặc câu chuyện quyết định; test manifest (`asset-enrichment.spec.ts`) chặn các từ này.
- **Chưa có trong DB (chưa gắn):** PRESCHOOL, PLAY_SLIDE, EAT_LUNCH, TAKE_NAP, HAVE_SNACK, EAT_DINNER, GO_TO_BED. Khi upload, thêm vào manifest với id thật rồi chạy lại script.
