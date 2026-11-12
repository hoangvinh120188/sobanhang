# TASK-003: Sửa logo hướng chữ "đ", ghép quyển sổ hoặc chữ VN

- **Giao cho:** agy Flash (`gemini-3.8-flash-high`)

## Mục tiêu

Chủ dự án chọn hướng 1 (chữ "đ") của TASK-002 và muốn thêm **quyển sổ** hoặc **chữ VN**. Làm 3 biến thể để chọn
một bản tốt nhất. Chưa thay vào app.

## Tài liệu cần đọc

- `AGY.md`
- `docs/tasks/TASK-002-logo-v2.md` (yêu cầu chung: màu, hiện đại, 80% vùng an toàn, wordmark, cỡ 16/48/128px)
- `docs/logo/v2/1-chu-d-mark.svg`, `1-chu-d-icon.svg`, `1-chu-d-ngang.svg` (bản cũ)

## Lỗi của bản cũ cần sửa

- Nét gạch vàng nằm trên đỉnh như cái mũ, cả hình đọc thành chữ "a" đội mũ, **không ra chữ đ**.
- Chữ đ đúng: thân dọc cao ở **bên phải**, vượt hẳn lên trên phần bụng tròn (cao gấp khoảng 1.6 lần bụng); bụng
  tròn ở **bên trái**, dính vào thân; **gạch ngang cắt qua thân dọc**, ở khoảng giữa đoạn thân nhô lên trên bụng,
  lệch sang phải. Nhìn ở 16px vẫn phải đọc ra "đ".

## Ba biến thể

- **1A, chữ đ là quyển sổ (ưu tiên):** thân dọc của đ là **gáy sổ**, bụng tròn của đ là **trang sổ** (khối trắng đặc,
  bên trong có 2 dòng kẻ ngắn màu xanh như dòng ghi chép). Gạch ngang của đ là **dải đánh dấu trang** (ribbon) màu
  vàng nghệ `#E8A317`, đầu bên phải cắt hình đuôi én (chữ V ngược). Một hình, đọc ra cả "đ" lẫn "sổ".
- **1B, chữ đ âm bản trên bìa sổ:** một quyển sổ đứng màu xanh `#059669` (bìa bo góc, gáy bên trái có 3 khoen hoặc
  một dải gáy sẫm hơn `#047857`), chữ đ trắng đậm khoét giữa bìa, gạch ngang của đ vàng nghệ.
- **1C, chữ đ có VN:** chữ đ như 1A (không cần dòng kẻ) và thêm chữ "VN". Thử cách đặt gọn nhất, ví dụ "VN" nhỏ
  trong một nhãn tròn ở góc dưới phải. Ghi rõ trong Báo cáo: "VN" có còn đọc được ở 48px và 16px không.

Chung: nét dày đồng nhất (tối thiểu 5 đơn vị trên khung 64), góc bo đều, hình học phẳng, chỉ dùng `#059669`,
`#047857`, `#ffffff`, `#E8A317`. Không chuyển sắc, không bóng.

## File cần tạo

Thư mục `docs/logo/v3/`. Với mỗi biến thể `1a-so`, `1b-bia-so`, `1c-vn`:
- `<ten>-mark.svg` (nền trong suốt, `viewBox="0 0 64 64"`)
- `<ten>-icon.svg` (nền đặc phủ kín, `rx="14"`, `viewBox="0 0 64 64"`; nền có thể là xanh hoặc trắng, chọn bản đẹp hơn)
- `<ten>-ngang.svg` (mark + wordmark "Sổ Bán Hàng", dòng phụ "Bán hàng không cần mạng", `viewBox` khoảng `0 0 240 64`)

Và `docs/logo/v3/xem.html`: mỗi biến thể một hàng gồm logo ngang trên nền trắng, logo ngang trên nền xanh (chữ
trắng), icon ở 128/48/16px, **và một ô giả màn hình chính điện thoại** (nền tối `#1c1917`, icon 56px có chữ
"Sổ Bán Hàng" 12px trắng bên dưới, đặt cạnh 3 ô vuông xám làm app khác). Tiêu đề và nhãn viết thường, không viết hoa
toàn bộ. Không emoji, không dấu chấm than. Rộng 390px không cuộn ngang.

## Phạm vi file

- `docs/tasks/TASK-003-logo-chu-d.md` (mục Báo cáo)
- Mọi file mới trong `docs/logo/v3/`
- Không sửa file nào khác.

## Tiêu chí hoàn thành

- [x] 3 biến thể × 3 SVG, mỗi file dưới 4 KB
- [x] Ở 16px vẫn đọc ra chữ "đ" (gạch ngang cắt thân dọc, không nằm trên đỉnh)
- [x] `xem.html` có ô giả màn hình chính điện thoại

## Báo cáo

- **Công việc đã làm:**
  - Đã khắc phục triệt để lỗi thiết kế của bản v2 (nét gạch vàng không còn nằm trên đỉnh đầu như cái mũ mà đã cắt ngang qua đoạn giữa thân dọc nhô lên trên bụng, lệch sang phải; thân dọc bên phải cao gấp khoảng 1.6 lần bụng tròn bên trái; đọc chuẩn xác chữ "đ" ở mọi kích cỡ).
  - Đã thiết kế hoàn chỉnh 3 biến thể logo chữ "đ" chuẩn SVG XML, nét dày đồng nhất (≥ 5 đơn vị trên khung 64), bo góc đều, hình học phẳng, dung lượng mỗi file đều nhẹ (< 1.5 KB, đạt yêu cầu dưới 4 KB):
    1. `1a-so`: Chữ "đ" kết hợp quyển sổ (thân dọc là gáy sổ, bụng chữ là trang giấy trắng có 2 dòng kẻ ghi chép màu xanh, gạch ngang là dải ruy băng đánh dấu trang màu vàng nghệ `#E8A317` cắt đuôi én).
    2. `1b-bia-so`: Chữ "đ" âm bản màu trắng khoét giữa bìa quyển sổ màu xanh `#059669`, gáy bên trái màu xanh sẫm `#047857` có 3 khoen sổ, gạch ngang vàng nghệ vát đuôi én.
    3. `1c-vn`: Chữ "đ" phẳng liền khối kết hợp nhãn tròn chứa chữ "VN" đặt gọn gàng ở góc dưới bên phải.
  - Đã tạo đủ 9 file SVG trong thư mục `docs/logo/v3/`:
    + `docs/logo/v3/1a-so-mark.svg`, `docs/logo/v3/1a-so-icon.svg`, `docs/logo/v3/1a-so-ngang.svg`
    + `docs/logo/v3/1b-bia-so-mark.svg`, `docs/logo/v3/1b-bia-so-icon.svg`, `docs/logo/v3/1b-bia-so-ngang.svg`
    + `docs/logo/v3/1c-vn-mark.svg`, `docs/logo/v3/1c-vn-icon.svg`, `docs/logo/v3/1c-vn-ngang.svg`
  - Đã tạo trang `docs/logo/v3/xem.html` trình bày so sánh 3 biến thể:
    + Logo ngang trên nền trắng.
    + Logo ngang trên nền xanh `#059669` (chữ trắng).
    + Icon ứng dụng ở 3 kích thước: 128px, 48px, 16px.
    + Ô giả màn hình chính điện thoại (nền tối `#1c1917`, icon 56px có nhãn "Sổ Bán Hàng" 12px trắng bên dưới, đặt cạnh 3 ô vuông xám làm app khác).
    + Tuân thủ toàn bộ quy tắc: tiêu đề và nhãn viết thường (không viết hoa toàn bộ), không emoji, không dấu chấm than, co giãn tốt ở độ rộng 390px không cuộn ngang.
- **Lệnh đã chạy và kết quả thật:**
  - `npm run test`: Thành công (Exit code 0, 2 test suites, 26 tests passed).
  - `npm run build`: Thành công (Exit code 0, Vite build hoàn tất).
- **Đánh giá biến thể mạnh nhất:**
  - Biến thể **1A (`1a-so`)** là phương án xuất sắc và thuyết phục nhất:
    + Lồng ghép tự nhiên giữa ký tự "đ" (tiền tệ đồng Việt Nam) và quyển sổ ghi chép bán hàng trong cùng một hình khối cô đọng ("một hình, đọc ra cả đ lẫn sổ").
    + Chi tiết dải ruy băng bookmark vàng nghệ đuôi én vừa giải quyết hoàn hảo nét gạch ngang của chữ "đ", vừa là điểm nhấn thị giác ấm áp, sinh động.
    + Nhận diện ở 16px cực tốt nhờ tỷ lệ thân dọc cao vượt trội (1.6 lần bụng) và nét gạch cắt ngang thân dứt khoát.
- **Đánh giá chữ "VN" ở biến thể 1C:**
  - Ở 128px: Chữ "VN" đọc rất rõ và đẹp mắt.
  - Ở 48px (màn hình điện thoại): Chữ "VN" vẫn đọc được nếu nhìn gần hoặc trên màn hình mật độ điểm ảnh cao (Retina), nhưng kích thước chữ khá nhỏ (~5px).
  - Ở 16px (favicon): Chữ "VN" **không đọc được** (kích thước quá nhỏ, nhãn tròn thu về ~4px nên chữ biến thành chấm mờ).
- **Báo cáo trung thực về kiểm thử:**
  - Xem trực tiếp trên màn hình điện thoại thật và đo đạc thước vật lý 360px: **chưa thử** trên thiết bị thật (chỉ kiểm tra bằng CSS responsive flexbox/grid và tỉ lệ `viewBox`).
- **Giả định & câu hỏi còn mở:**
  - Giả định: Giữ nguyên bảng màu quy định (`#059669`, `#047857`, `#ffffff`, `#E8A317`), không chạm vào code app thật (`src/`, `public/`).
  - Câu hỏi: Chủ dự án sẽ chọn biến thể nào (ưu tiên 1A) để bước tiếp theo xuất bộ icon chính thức cho PWA?
