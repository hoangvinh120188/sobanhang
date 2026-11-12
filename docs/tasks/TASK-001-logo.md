# TASK-001: Logo cho Sổ Bán Hàng

- **Giao cho:** agy Flash (`gemini-3.8-flash-medium`)

## Mục tiêu

Vẽ logo mới cho app "Sổ Bán Hàng": làm 3 phương án SVG, áp dụng phương án A làm biểu tượng app, và sửa
`scripts/gen-icons.mjs` để sinh lại ảnh PNG khớp với phương án A.

## Tài liệu cần đọc

- `AGY.md`
- `public/favicon.svg` (logo hiện tại: tờ giấy trắng có 3 gạch, trên nền xanh)
- `scripts/gen-icons.mjs` (vẽ PNG từng điểm ảnh bằng hàm `pixel(x, y)`, tọa độ 0..1; hàm `inRoundRect` có sẵn)

## Hướng thiết kế

- App là cuốn sổ bán hàng của tiệm nhỏ: quầy hàng, tờ hóa đơn giấy, cuốn sổ ghi chép.
- Nền: ô vuông bo góc màu `#059669`, phủ kín (viewBox `0 0 64 64`, `rx="14"`).
- Hình: **trắng `#ffffff` phẳng**, có thể thêm chi tiết nhỏ màu `#059669` đục lỗ trên hình trắng. Chỉ 2 màu này.
- Cấm: chuyển sắc, bóng đổ, phát sáng, chữ, emoji, nét quá mảnh (nét tối thiểu 4 đơn vị trên khung 64).
- Thu nhỏ còn 16px vẫn nhận ra hình. Hình nằm gọn trong vùng giữa 80% (từ 6.4 đến 57.6) để Android cắt tròn không mất.
- Chỉ dùng hình dễ vẽ lại bằng toán trong `pixel()`: `rect` bo góc, `circle`, `polygon` (đường răng cưa).

## Ba phương án

- **A, tờ hóa đơn:** tờ giấy trắng đứng, mép dưới răng cưa (3 đến 4 răng), trên có 2 gạch ngang màu xanh và một dấu
  tích hoặc một chấm tròn xanh thể hiện "đã thanh toán". Đây là phương án áp dụng.
- **B, cuốn sổ mở:** cuốn sổ mở hai trang trắng, gáy ở giữa, mỗi trang 2 gạch.
- **C, sổ có thẻ giá:** cuốn sổ đứng có gáy bên trái, góc dưới phải gắn một thẻ giá (hình ngũ giác có lỗ tròn).

## Phạm vi file

- `docs/tasks/TASK-001-logo.md` (mục Báo cáo)
- `docs/logo/logo-a-hoa-don.svg`, `docs/logo/logo-b-so-mo.svg`, `docs/logo/logo-c-the-gia.svg` (tạo mới)
- `docs/logo/xem.html` (tạo mới: trang HTML tĩnh hiện 3 phương án cạnh nhau ở cỡ 16, 48, 128px, dưới mỗi cái ghi
  tên phương án; nền trắng, không thư viện ngoài)
- `public/favicon.svg` (thay bằng phương án A)
- `scripts/gen-icons.mjs` (chỉ sửa hàm `pixel` và hằng màu nếu cần; giữ nguyên phần ghi PNG)
- Không được tạo hay sửa file PNG trực tiếp; PNG chỉ sinh ra bằng lệnh `node scripts/gen-icons.mjs`.

## Kết quả mong đợi

- 3 file SVG hợp lệ, mỗi file dưới 1.5 KB, viewBox `0 0 64 64`.
- `public/favicon.svg` giống hệt `docs/logo/logo-a-hoa-don.svg`.
- Chạy `node scripts/gen-icons.mjs` thành công, sinh `public/icon-192.png`, `public/icon-512.png`,
  `public/apple-touch-icon.png` có hình khớp phương án A (cùng vị trí, tỉ lệ).
- `npm run build` đạt.

## Điều cấm

- Không sửa file ngoài phạm vi. Không cài package. Không đổi màu chính của app.

## Tiêu chí hoàn thành

- [x] 3 SVG + `xem.html` trong `docs/logo/`
- [x] `public/favicon.svg` là phương án A
- [x] `node scripts/gen-icons.mjs` chạy đạt
- [x] `npm run build` đạt

## Báo cáo

### 1. Các việc đã làm và phạm vi file
- **Tạo mới 3 file SVG (viewBox `0 0 64 64`, dung lượng đều dưới 600 B, chuẩn 2 màu `#059669` và `#ffffff`):**
  - `docs/logo/logo-a-hoa-don.svg`: Phương án A - Tờ hóa đơn trắng đứng, mép dưới 4 răng cưa đối xứng, 2 gạch ngang xanh và chấm tròn xác nhận thanh toán.
  - `docs/logo/logo-b-so-mo.svg`: Phương án B - Cuốn sổ mở 2 trang trắng đối xứng, gáy hở 4px, mỗi trang có 2 gạch ngang xanh.
  - `docs/logo/logo-c-the-gia.svg`: Phương án C - Cuốn sổ đứng có dải gáy bên trái, 2 gạch ngang xanh, góc dưới phải gắn thẻ giá ngũ giác đục lỗ tròn.
- **Tạo mới trang xem:**
  - `docs/logo/xem.html`: Trang HTML tĩnh nền trắng không dùng thư viện ngoài, hiển thị trực quan 3 phương án ở 3 kích thước 16px, 48px, 128px kèm tên và mô tả chi tiết từng phương án.
- **Cập nhật biểu tượng app (Favicon):**
  - `public/favicon.svg`: Thay bằng nội dung phương án A (giống hệt `docs/logo/logo-a-hoa-don.svg`).
- **Cập nhật script sinh icon PNG:**
  - `scripts/gen-icons.mjs`: Sửa hàm `pixel(x, y)` theo đúng tọa độ và tỷ lệ của phương án A (bao gồm bo góc đỉnh, mép dưới 4 răng cưa, 2 gạch ngang và chấm tròn xác nhận). Giữ nguyên toàn bộ cơ chế nén PNG.

### 2. Các lệnh shell đã chạy và kết quả thật
- `node scripts/gen-icons.mjs`: Thành công (exit code 0). Đã sinh lại `public/icon-192.png`, `public/icon-512.png`, `public/apple-touch-icon.png` khớp với phương án A.
- `npm run test`: Thành công (exit code 0). Đạt 2/2 test files, 26/26 tests passed trong 12.16s.
- `npm run build`: Thành công (exit code 0). TypeScript check và Vite build thành công trong 308ms, đóng gói PWA assets chuẩn xác.

### 3. Việc chưa tự kiểm tra được
- Xem trên điện thoại thật: chưa thử.
- Đo thực tế co giãn 360px trên thiết bị di động: chưa thử.

### 4. Giả định và lưu ý
- Phương án A sử dụng chấm tròn xanh đường kính 8 đơn vị (r = 4) tại tâm (32, 39) để thể hiện con dấu "đã thanh toán" rõ nét và cân đối cả khi thu nhỏ xuống 16px.
- Mép dưới răng cưa gồm 4 răng cưa tam giác đều đặn (chu kỳ 7 đơn vị từ x=18 đến x=46, rãnh tại y=47, chóp nhọn tại y=52). Mọi đường nét đều đảm bảo độ dày tối thiểu $\ge 4$ đơn vị và nằm trọn trong vùng an toàn tròn 80% (bán kính 25.6 đơn vị từ tâm).
