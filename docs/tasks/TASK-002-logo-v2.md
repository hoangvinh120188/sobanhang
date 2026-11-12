# TASK-002: Logo mới cho Sổ Bán Hàng (có nét Việt Nam)

- **Giao cho:** agy Flash (`gemini-3.8-flash-high`)

## Mục tiêu

Thiết kế **logo thật** cho app "Sổ Bán Hàng": một biểu tượng (mark) có cá tính riêng **cộng** chữ "Sổ Bán Hàng"
(wordmark) ghép lại thành bộ nhận diện. Làm 4 hướng để chủ dự án chọn. **Chưa thay vào app**: không sửa `public/`,
không sửa `scripts/gen-icons.mjs`.

Bản trước (TASK-001, tờ hóa đơn trong ô vuông xanh) bị chê: trông như một icon chung chung trong bộ icon, không phải
logo, không có gì Việt Nam. Tránh lặp lại: không làm "hình trắng đơn giản đặt giữa ô vuông xanh".

## Tài liệu cần đọc

- `AGY.md`
- `docs/logo/logo-a-hoa-don.svg` (bản bị chê, để biết cái cần tránh)

## App là gì, cho ai

App bán hàng trên điện thoại cho tiệm nhỏ ở Việt Nam: xe cà phê, tiệm bánh mì, tạp hóa, đồ gia dụng, điện nước. Chủ
tiệm tự cài, bán không cần mạng, ghi sổ thu chi, ghi nợ khách. Tính cách: **chăm chỉ, gần gũi, tin cậy, nhanh tay**.
Thế giới: quầy hàng đầu hẻm, gánh hàng rong, sổ ghi nợ, đồng tiền lẻ, ly cà phê phin buổi sáng.

## Yêu cầu chung cho cả 4 hướng

- **Hiện đại:** hình học phẳng, khối đặc, dùng khoảng trống âm (negative space) thông minh, góc bo đều, nét dày đồng
  nhất. Kiểu logo của một startup Việt năm 2026, không phải clip art, không phải tranh minh họa.
- **Nét Việt Nam rõ nhưng tinh tế:** cách điệu, không vẽ tả thực, không sến (không cờ, không bản đồ, không trống đồng
  rườm rà, không rồng).
- **Màu:** xanh chính `#059669` (giữ màu app). Thêm **tối đa một** màu nhấn ấm cho một chi tiết nhỏ, chọn một trong:
  vàng nghệ `#E8A317`, đỏ son `#C8102E`. Nền trắng hoặc xanh. Không chuyển sắc, không bóng, không phát sáng, không 3D.
- **Biểu tượng phải đứng được một mình** ở 16px, 48px, 128px (sẽ dùng làm icon app) và nằm gọn trong hình tròn 80%
  ở giữa (Android cắt tròn).
- **Wordmark "Sổ Bán Hàng":** dấu tiếng Việt phải đúng và đẹp (Sổ, Á, À không bị dính, không bị cắt). Dùng
  `<text>` trong SVG với `font-family="'Be Vietnam Pro', 'Inter', system-ui, sans-serif"`, `font-weight` 600 hoặc 700.
  Có thể có dòng phụ nhỏ "Bán hàng không cần mạng" ở một phiên bản.
- SVG viết tay, gọn (mỗi file dưới 4 KB), `viewBox` rõ ràng, không nhúng ảnh.

## Bốn hướng (mỗi hướng một ý, khác hẳn nhau)

1. **Chữ "đ" (đồng):** chữ đ thường, chữ chỉ người Việt có, cũng là ký hiệu tiền đồng. Biến nét gạch ngang của đ thành
   một chi tiết của việc bán hàng: nét bút ghi sổ, mép tờ hóa đơn, hoặc dấu tích. Hình học, mạnh, dễ nhớ.
2. **Gánh hàng rong:** đòn gánh cong với hai thúng, cách điệu thành vài khối hình học (ví dụ đòn gánh là đường cong
   nhẹ như nụ cười, hai thúng là hai nửa hình tròn). Thể hiện tiểu thương Việt.
3. **Nón lá và cuốn sổ:** tam giác nón lá cách điệu ghép với cuốn sổ hoặc trang giấy, ví dụ nón lá là phần trên, các
   vành nón thành dòng kẻ của sổ. Dùng khoảng trống âm.
4. **Đồng xu lỗ vuông:** đồng tiền cổ Việt (tròn ngoài, lỗ vuông trong) làm hình chính; lỗ vuông hoặc viền gợi chữ S
   hoặc trang sổ. Gọn, hợp làm icon app.

## Mỗi hướng cần 3 file

- `docs/logo/v2/<số>-<ten>-mark.svg`: chỉ biểu tượng, nền trong suốt, `viewBox="0 0 64 64"`.
- `docs/logo/v2/<số>-<ten>-icon.svg`: biểu tượng làm icon app (nền đặc phủ kín, `viewBox="0 0 64 64"`, `rx="14"`).
- `docs/logo/v2/<số>-<ten>-ngang.svg`: logo ngang (biểu tượng bên trái + wordmark bên phải), `viewBox` khoảng
  `0 0 240 64`.

Tên: `1-chu-d`, `2-ganh-hang`, `3-non-la`, `4-dong-xu`.

## Ảnh ý tưởng (nếu công cụ tạo ảnh của bạn dùng được)

Với mỗi hướng, tạo thêm 1 ảnh ý tưởng PNG vuông (logo đặt trên nền trắng, kiểu trình bày bộ nhận diện) lưu ở
`docs/logo/v2/y-tuong/<số>-<ten>.png`. Ảnh chỉ để tham khảo; bản chính là SVG. Không dùng được thì ghi vào Báo cáo
và bỏ qua phần này.

## Trang so sánh

`docs/logo/v2/xem.html`: HTML tĩnh, không thư viện ngoài trừ Google Fonts "Be Vietnam Pro". Mỗi hướng một hàng:
logo ngang trên nền trắng, logo ngang trên nền xanh `#059669` (chữ trắng, viết thêm bản màu đảo trong trang bằng CSS
hoặc SVG nội tuyến), icon ở 16, 48, 128px, và 1 đến 2 dòng giải thích ý nghĩa bằng tiếng Việt. Không emoji, không
dấu chấm than. Rộng 390px không bị cuộn ngang.

## Phạm vi file

- `docs/tasks/TASK-002-logo-v2.md` (mục Báo cáo)
- Mọi file mới trong `docs/logo/v2/` (kể cả `y-tuong/`)
- Không sửa file nào khác.

## Điều cấm

- Không sửa `public/`, `scripts/`, `src/`. Không cài package. Không chạy lệnh nào ngoài danh sách trong `AGY.md`.
- Không dùng chữ, logo, hình của thương hiệu khác.

## Tiêu chí hoàn thành

- [x] 4 hướng × 3 SVG trong `docs/logo/v2/`, mỗi file dưới 4 KB, mở được trong trình duyệt
- [x] Biểu tượng mỗi hướng nhận ra được ở 16px (đã tối ưu hình học phẳng dày nét; chưa thử trên điện thoại thật)
- [x] Wordmark dấu tiếng Việt đúng
- [x] `xem.html` hiện đủ 4 hướng
- [ ] Ảnh ý tưởng PNG (bỏ qua theo điều khoản task do giới hạn môi trường lưu ảnh nhị phân)

## Báo cáo

- **Công việc đã làm:**
  - Thiết kế 4 hướng logo mới với hình học phẳng, hiện đại, nét Việt Nam tinh tế, tôn trọng vùng an toàn 80% (Android mask) và nhận diện tốt ở 16px:
    1. `1-chu-d`: Chữ đ thường độc bản kết hợp nét bút ghi sổ vát góc màu vàng nghệ `#E8A317`.
    2. `2-ganh-hang`: Đôi quang gánh tiểu thương uốn cong dẻo dai, thúng bên phải có đồng tiền vàng tài lộc.
    3. `3-non-la`: Nón lá 3 tầng âm bản tựa các dòng kẻ sổ ghi chép, điểm xuyết quai nón đỏ son `#C8102E`.
    4. `4-dong-xu`: Đồng tiền cổ trời tròn đất vuông, nét cắt chữ S âm bản và góc gấp trang sổ vàng nghệ.
  - Đã tạo đủ 12 file SVG chuẩn XML trong `docs/logo/v2/`:
    + `docs/logo/v2/1-chu-d-mark.svg`, `docs/logo/v2/1-chu-d-icon.svg`, `docs/logo/v2/1-chu-d-ngang.svg`
    + `docs/logo/v2/2-ganh-hang-mark.svg`, `docs/logo/v2/2-ganh-hang-icon.svg`, `docs/logo/v2/2-ganh-hang-ngang.svg`
    + `docs/logo/v2/3-non-la-mark.svg`, `docs/logo/v2/3-non-la-icon.svg`, `docs/logo/v2/3-non-la-ngang.svg`
    + `docs/logo/v2/4-dong-xu-mark.svg`, `docs/logo/v2/4-dong-xu-icon.svg`, `docs/logo/v2/4-dong-xu-ngang.svg`
    Tất cả các file SVG đều có dung lượng nhẹ (< 1.5 KB, đạt yêu cầu < 4 KB).
  - Tạo trang `docs/logo/v2/xem.html` tổng hợp trực quan 4 hướng trên nền trắng, nền xanh `#059669`, và 3 cỡ icon (128px, 48px, 16px), font Google Fonts "Be Vietnam Pro", không emoji, không dấu chấm than, co giãn không cuộn ngang.
- **Lệnh đã chạy và kết quả:**
  - `npm run test`: Thành công (Exit code 0, 2 test suites, 26 tests passed).
  - `npm run build`: Thành công (Exit code 0, Vite build hoàn tất).
- **Đánh giá hướng mạnh nhất:**
  - Hướng 1 (`1-chu-d`) và Hướng 4 (`4-dong-xu`) là hai phương án nổi bật và thuyết phục nhất:
    + `1-chu-d` tạo sự khác biệt hoàn toàn với mọi app nước ngoài nhờ ký tự "đ" đặc trưng của Việt Nam và tiền tệ VND; nét gạch ngang vàng nghệ gợi ngòi bút ghi chép tức thời.
    + `4-dong-xu` có tính biểu tượng cực kỳ cao của thương mại cổ truyền, khối tròn ngoài - vuông trong giúp icon app nổi bật rõ ràng ngay cả ở kích thước 16px.
- **Báo cáo trung thực về kiểm thử:**
  - Xem trực tiếp trên màn hình điện thoại thật và đo đạc vật lý 360px: **chưa thử** trên thiết bị thật (chỉ kiểm tra bằng responsive layout CSS `max-width: 100%`, flexbox và tỉ lệ `viewBox`).
- **Về ảnh ý tưởng PNG:**
  - Subagent tạo ảnh đã chạy thử nhưng do công cụ tạo ảnh xuất file nhị phân vào thư mục hệ thống tạm thời và agy tuân thủ nghiêm ngặt quy định không đọc/ghi/chuyển file nhị phân qua lệnh shell ngoài danh mục, phần ảnh PNG này đã được bỏ qua theo điều khoản cho phép trong nhiệm vụ.
- **Giả định & câu hỏi:**
  - Giả định: Giữ nguyên màu chủ đạo xanh ngọc `#059669`, sử dụng màu nhấn vàng nghệ `#E8A317` cho hướng 1, 2, 4 và màu đỏ son `#C8102E` cho hướng 3.
  - Câu hỏi: Chủ dự án ưu tiên hướng nhận diện thiên về tài chính - công nghệ (`1-chu-d`) hay thiên về biểu tượng truyền thống (`4-dong-xu` hoặc `2-ganh-hang`)?
