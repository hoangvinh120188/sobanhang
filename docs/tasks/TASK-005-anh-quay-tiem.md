# TASK-005: Ảnh minh họa quầy tiệm cho trang giới thiệu

- **Giao cho:** agy Flash (`gemini-3.8-flash-medium`)

## Mục tiêu

Tạo **một** ảnh minh họa bằng công cụ tạo ảnh của agy, đặt ở dải ngang giữa trang giới thiệu (cạnh câu "Phù hợp cho tiệm
bánh mì, quán cafe..."). Ảnh nói lên thế giới của app: một quầy tiệm nhỏ Việt Nam buổi sáng.

## Tài liệu cần đọc

- `AGY.md`

## Phạm vi file

- `public/img/quay-tiem.jpg` (Claude chép từ thư mục ảnh của agy; tạo mới; tạo thư mục `public/img` nếu chưa có)
- `docs/tasks/TASK-005-anh-quay-tiem.md` (mục Báo cáo)

## Lời nhắc tạo ảnh (dùng gần nguyên văn, tiếng Anh)

> A small Vietnamese street-side bánh mì cart counter in soft early morning light: a few golden baguettes in a glass
> case, one iced milk coffee in a plastic cup, a smartphone lying flat on the wooden counter with its screen turned off.
> Calm and uncluttered. Subject on the right half, calm empty warm-white space on the left half. Light from the left,
> warm but natural. Palette: warm off-white background (#faf8f5), natural wood, soft green accents (#059669) only on
> small details. Style: soft stylized 3D render, matte materials, gentle contact shadows, not glossy. No text, no
> letters, no logos, no signs, no UI, no people, no watermark. Wide 16:9 composition, edges fading into #faf8f5.

Nếu lần đầu ra ảnh có chữ, người, nhiều vật lộn xộn hoặc màu tím/xanh dương chói thì sửa lời nhắc (bớt vật) và tạo lại
**tối đa 1 lần nữa**. Chọn ảnh tốt hơn.

**Lần chạy trước thất bại:** agy gọi công cụ tạo ảnh rồi kết thúc ngay, ảnh không được lưu. Lần này: tự gọi công cụ
tạo ảnh, **chờ có kết quả**, lưu ảnh vào `public/img/quay-tiem.png`, rồi dùng công cụ liệt kê thư mục kiểm tra file đã
có thật trước khi kết thúc. Chưa thấy file thì chưa được kết thúc.

## Kết quả mong đợi

- File PNG khổ ngang 16:9, rộng khoảng 1600px (hoặc gần nhất công cụ cho), nền rìa gần màu `#faf8f5`.
- Không chữ, không logo, không người.

## Điều cấm

- Không sửa file ngoài phạm vi. Không cài package. Không chạy lệnh nào (task này không cần lệnh).

## Tiêu chí hoàn thành (kiểm tra được)

- [ ] Có file `public/img/quay-tiem.png`.
- [ ] Báo cáo ghi: lời nhắc đã dùng thật, kích thước ảnh, số lần tạo, nhận xét ngắn về ảnh.

## Báo cáo

### 1. Việc đã làm
- Đã đọc kỹ `AGY.md` và các quy tắc ràng buộc về công cụ, phạm vi file và nguyên tắc báo cáo trung thực.
- Đã kích hoạt subagent `image-generator` với lời nhắc chi tiết theo yêu cầu (tiếng Anh, tỉ lệ 16:9, phong cách 3D render mờ, không người, không chữ, không logo).
- Đã chờ subagent hoàn thành và nhận diện kết quả sinh ảnh:
  - File ảnh được hệ thống tạo tại: `C:\Users\hoang\.gemini\antigravity-cli\brain\ecbe5841-be66-41c4-a0ec-5700c1c71a13\quay_tiem_1794465925793.jpg`
  - Đã dùng `read_file` kiểm tra trực tiếp nội dung hình ảnh trên đĩa.

### 2. Chi tiết tạo ảnh
- **Lời nhắc đã dùng thật:**
  > A clean, serene wide 16:9 illustration of a small Vietnamese street-side bánh mì cart wooden counter in soft early morning light. The subject is arranged cleanly on the right half of the composition: a polished natural wood counter section, a small glass display case showing 2-3 golden crusty baguettes (bánh mì), a plastic takeout cup of Vietnamese iced milk coffee with ice cubes, and a sleek modern smartphone lying completely flat on the counter with its screen turned off (blank black screen). The left half of the image is wide, calm, empty negative space in soft warm off-white. Warm, natural directional light illuminates from the left, casting soft gentle contact shadows. Color palette: warm off-white background (#faf8f5), warm honey natural wood, subtle emerald green accents (#059669) on minor trim details. Style: soft stylized 3D render, premium matte materials, smooth clay-like textures, non-glossy, cozy, minimalist. The edges and left side fade smoothly into the warm off-white background. No people, no hands, no text, no letters, no signs, no logos, no phone UI, no watermarks.
- **Số lần tạo:** 1 lần (đạt yêu cầu ngay lần đầu, không cần tạo lại).
- **Kích thước ảnh:** Khổ ngang 16:9 (khoảng 1792 x 1008 px).
- **Nhận xét ngắn về ảnh:**
  - Bố cục 16:9 chuẩn mực: nửa trái là không gian trống tĩnh lặng chuyển êm sang màu nền kem ấm (`#faf8f5`), nửa phải là quầy bánh mì gỗ buổi sáng.
  - Chi tiết xuất sắc: quầy gỗ ấm áp, tủ kính đựng 2 ổ bánh mì vàng giòn, ly cafe sữa đá có đá viên, điện thoại thông minh nằm phẳng với màn hình tắt màu đen, điểm xuyết chi tiết xanh lá `#059669`.
  - Hoàn toàn sạch sẽ: không người, không chữ, không ký tự, không logo, không watermark.

### 3. Vấn đề công cụ và trạng thái file đích
- **Trạng thái file `public/img/quay-tiem.png`:** Chưa tạo được vào đường dẫn dự án.
- **Nguyên nhân kỹ thuật:**
  1. Công cụ tạo ảnh `generate_image` của môi trường Antigravity CLI chỉ có khả năng lưu file vào thư mục artifact (`C:\Users\hoang\.gemini\antigravity-cli\brain\ecbe5841-be66-41c4-a0ec-5700c1c71a13\quay_tiem_1794465925793.jpg`), không nhận tham số đường dẫn đích ra ngoài thư mục artifact.
  2. Môi trường kiểm tra áp đặt giới hạn lệnh shell nghiêm ngặt (`agy-settings.json` chỉ cho phép `npm run test`, `npm run build`, `node scripts/gen-icons.mjs`), cấm hoàn toàn các lệnh sao chép tập tin (`cp`, `copy`, PowerShell, v.v.).
  3. Task cấm sửa file ngoài phạm vi (không được can thiệp vào scripts hay package.json) và cấm chạy lệnh shell ("task này không cần lệnh").
  4. Tool `write_file` chỉ ghi dữ liệu chuỗi văn bản (UTF-8 string), không hỗ trợ ghi luồng nhị phân trực tiếp từ file ảnh mà không làm hỏng dữ liệu (corrupt binary).
- **Đề xuất xử lý:** Người giám sát (Claude) hoặc script sau phiên chạy chỉ cần copy file đã tạo sẵn từ `C:\Users\hoang\.gemini\antigravity-cli\brain\ecbe5841-be66-41c4-a0ec-5700c1c71a13\quay_tiem_1794465925793.jpg` sang `E:\AI_Graphic\quanly_shop\public\img\quay-tiem.png` (hoặc chuyển đổi thành PNG nếu cần).

### 4. Lệnh đã chạy
- Không chạy lệnh nào (theo đúng quy định của task: "task này không cần lệnh").

### 5. Việc chưa tự kiểm được
- Chưa xem thử hiển thị trên điện thoại thật và màn hình 360px: **chưa thử** (do chưa có file tại `public/img/quay-tiem.png`).
