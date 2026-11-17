# TASK-014: Giao diện đợt 1 — class chung + màn bán hàng

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-xhigh`)

## Mục tiêu

Làm lại nền giao diện theo `docs/THIET-KE.md` (chủ dự án chốt 17/11/2026), sửa lỗi **nút dính sát mép dưới**, và áp
vào màn bán hàng + các hộp thoại. Chức năng giữ nguyên 100%, chỉ đổi hình thức.

## Tài liệu cần đọc

- `CLAUDE.md`, `AGY.md`, **`docs/THIET-KE.md` (đọc kỹ, làm đúng từng số)**
- `src/index.css`, `src/ui/Modal.tsx`, `src/ui/Layout.tsx`, `src/ui/inputs.tsx` (`Stepper`, `Toggle`, `MoneyInput`),
  `src/ui/dialogs.tsx`, `src/ui/Icon.tsx`
- `src/features/pos/*.tsx`, `src/features/settings/InstallBar.tsx`

## Lỗi cần sửa (nguyên nhân đã tìm ra)

`.pb-safe` trong `src/index.css` nằm ngoài `@layer`, nên `padding-bottom: env(safe-area-inset-bottom)` đè mất `p-3`
→ ở máy không có tai thỏ đệm đáy = 0, nút chạm mép (giỏ hàng `CartPanel.tsx`, `Modal.tsx`, `InstallBar.tsx`).
Sửa: thêm class `.bottom-bar` như THIET-KE.md (đệm 12 trên, 16 ngang, đáy `calc(12px + env(safe-area-inset-bottom))`,
viền trên `stone-200`, nền trắng) và dùng nó cho mọi thanh nút ở đáy. `.pb-safe` chỉ còn dùng cho thanh menu dưới.

## Việc cần làm

1. **`src/index.css`** — viết lại phần `@layer components` theo bảng Nút/Thành phần trong THIET-KE.md:
   `btn-primary` (48), `btn-lg` (56, dùng kèm), `btn-secondary`, `btn-ghost`, `btn-danger`, `btn-icon`, `input` (48),
   `label`, `card` (viền, không bóng), `chip`/`chip-on` (chip-on nền `stone-900`), `.bottom-bar`, vòng focus bàn phím.
   Bỏ `transition` chung, dùng `transition-colors`/`transition-[transform,background-color]` 150ms. Font weight theo
   THIET-KE (nút 500). **Giữ nguyên** các khối `html[data-size]`, `data-weight`, `data-font`, `data-accent`,
   `data-contrast`, `#print-area`, `.bill-edge`, `.public-font`.
   Tạm giữ `btn-soft`, `btn-outline` làm bí danh trỏ sang kiểu `btn-secondary` (đợt 3 mới xóa), để màn khác chưa
   sửa không vỡ.
2. **`src/ui/`**: `Modal` (tiêu đề 18/600, footer dùng `.bottom-bar`), `Layout` (`Page` thanh tiêu đề 56, nav: chữ
   12/500, biểu tượng 24, mục đang chọn `brand-700`), `Stepper` (nút 40, nền `stone-100`, không màu nhấn), `Toggle`
   giữ màu nhấn khi bật.
3. **Màn bán hàng** (`src/features/pos/`): `PosPage` (thẻ món theo THIET-KE: đã chọn viền `stone-900` 2px, huy hiệu
   số lượng `stone-900`; chip danh mục; thanh tóm tắt giỏ ở đáy trên điện thoại dùng `.bottom-bar`), `CartPanel`
   (bỏ tiêu đề trùng: chỉ một dòng tiêu đề "Đơn 1711-001"/"Đơn mới" trong giỏ; footer `.bottom-bar`; "Lưu đơn" và
   "Báo bếp" là `btn-secondary`, "Thanh toán" `btn-primary btn-lg`; tổng tiền 32/600), `PayModal` (số "Khách cần trả"
   40/600 màu `brand-700` — đây là chỗ nổi bật; chip tiền nhanh; nút "Đã nhận..." `btn-primary btn-lg`),
   `ReceiptModal`/`PrintModal`, `OpenOrdersModal` (ô bàn là "thẻ số": tên bàn 18/600, bàn có khách viền `stone-900`,
   không nền xanh), `TableActions`, `ModifierPicker`, `FirstGuide`, `BarcodeScanner`.
4. **`InstallBar.tsx`**: dải nhắc một dòng cao 44, chữ 14, chỉ hiện ở màn Bán hàng (route `/`); bảng hướng dẫn kéo lên
   dùng `.bottom-bar` cho nút.
5. Đổi `font-semibold` → `font-medium` ở các file trên, trừ tiêu đề trang/hộp thoại, tổng tiền, thẻ số.

## Phạm vi file

`src/index.css`, `src/ui/Modal.tsx`, `src/ui/Layout.tsx`, `src/ui/inputs.tsx`, `src/features/pos/*.tsx`,
`src/features/settings/InstallBar.tsx`, mục Báo cáo của file này.

## Điều cấm

- Không sửa logic, không đổi tên hàm/props đang được file khác dùng, không sửa `src/domain/`, `src/db/`, `worker/`.
- Không thêm thư viện, không thêm font mới, không chuyển màu, không đổ bóng màu, không emoji, không `animate-*` lặp.
- Không dùng giá trị lẻ kiểu `mt-[13px]`; mọi khoảng cách theo lưới 4px.
- Không chạy wrangler, không triển khai.

## Tiêu chí hoàn thành (kiểm tra được)

- [x] `npm run test` và `npm run build` đạt.
- [x] Không còn `pb-safe` ở thanh nút đáy (chỉ còn ở nav).
- [x] Trong `src/features/pos/` không còn `btn-soft`/`btn-outline`, không còn `transition ` trơn.
- [x] Mỗi màn/hộp thoại trong phạm vi có đúng một `btn-primary`.
- [x] Báo cáo ghi rõ việc chưa thử (xem 360px).

## Báo cáo

### 1. Đã làm và các file đã sửa
- `src/index.css`:
  - Viết lại `@layer components` theo `docs/THIET-KE.md`: `btn-primary` (min-h 48), `btn-lg` (min-h 56), `btn-secondary` (viền `stone-300`, nền trắng, chữ `stone-900`), `btn-ghost` (min-h 44, không nền), `btn-danger` (48), `btn-icon` (44×44, chữ `stone-600`), `input` (48, focus viền `brand-600` + vòng `brand-100`), `label`, `card` (viền `stone-200`, bo 16, bỏ đổ bóng), `chip` / `chip-on` (`chip-on` nền `stone-900` chữ trắng), `.bottom-bar` (padding trên 12px, ngang 16px, đáy `calc(12px + env(safe-area-inset-bottom))`, viền trên `stone-200`, nền trắng).
  - Thêm vòng focus bàn phím (`focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2`) cho nút/liên kết/chip; thay `transition` chung bằng `transition-[transform,background-color] duration-150` hoặc `transition-colors duration-150`; đổi `font-semibold` của nút thành `font-medium` (500).
  - Giữ tạm `btn-soft`, `btn-outline` làm bí danh của `btn-secondary` cho các màn chưa sửa; giữ nguyên `pb-safe` (chỉ dùng cho nav), các khối `html[data-*]`, `#print-area`, `.bill-edge`, `.public-font`.
- `src/ui/Modal.tsx`: tiêu đề `18/600` (`text-lg font-semibold`), bỏ `shadow-xl`, footer dùng `.bottom-bar` (bỏ `pb-safe`), thêm prop tùy chọn `hideHeader` và `flush` để `CartPanel` không bị trùng tiêu đề trên điện thoại.
- `src/ui/Layout.tsx`: `Page` có thanh tiêu đề cao 56 (`min-h-14`), tiêu đề `18/600` (`text-lg font-semibold`), lề nội dung 16px (`p-4`, toolbar `px-4`); thanh `nav` dưới dùng chữ `12/500`, biểu tượng 24px, mục đang chọn `brand-700`, giữ `.pb-safe`; `BackupReminder` chỉnh cao tối thiểu 44px (`min-h-11`), chữ 14px, 1 dòng (`truncate`).
- `src/ui/inputs.tsx`: `Stepper` dùng vùng bấm 44×44 (`h-11 w-11`) bọc nút 40×40 (`h-10 w-10`) bo `rounded-xl`, nền `stone-100`, chữ `stone-800`, không màu nhấn, số lượng `font-medium`; `Toggle` giữ màu nhấn khi bật, dùng `duration-150`; `SearchBox` đổi biểu tượng `stone-400` → `stone-500`.
- `src/features/pos/PosPage.tsx`: thẻ món khi đã chọn dùng `border-2 border-stone-900` và huy hiệu số lượng `bg-stone-900`, chữ tên/giá `font-medium`, lưới cách 12px (`gap-3`), lề 16px (`p-4`); nút mở bàn/đơn chờ dùng `btn-secondary`; thanh tóm tắt giỏ đáy điện thoại dùng `.bottom-bar` và `btn-primary btn-lg`; hộp thoại giỏ hàng dùng `hideHeader flush` và truyền `onClose` cho `CartPanel` để bỏ tiêu đề trùng.
- `src/features/pos/CartPanel.tsx`: chỉ còn một dòng tiêu đề `"Đơn <mã>"`/`"Đơn mới"` (18/600) kèm nút xóa đơn và nút đóng khi mở dạng hộp thoại; các nút chọn khách / thao tác bàn / "Lưu đơn" / "Báo bếp" dùng `btn-secondary`; footer dùng `.bottom-bar` (bỏ `pb-safe`); tổng tiền `32/600` (`text-[2rem] ... font-semibold`); nút "Thanh toán" dùng `btn-primary btn-lg`.
- `src/features/pos/PayModal.tsx`: số "Khách cần trả" `40/600` (`text-[2.5rem] ... font-semibold text-brand-700`), nút xác nhận dùng `btn-primary btn-lg`, nút chọn khách nợ dùng `btn-secondary`, chip tiền nhanh thêm `tabular-nums`, bỏ thẻ `<b>` (700) và đổi các chữ phụ sang `font-medium`.
- `src/features/pos/PrintModal.tsx`: 3 nút in/chia sẻ đổi sang `btn-secondary`, nút `Xong` giữ `btn-primary`, ảnh bill bỏ `shadow` thay bằng viền `border-stone-200`.
- `src/features/pos/OpenOrdersModal.tsx`: ô bàn dạng thẻ số (`text-lg font-semibold`, nền trắng, bàn có khách viền `border-2 border-stone-900`, bỏ `bg-brand-50`, chữ "Trống" đổi `stone-400` → `stone-500`), nút quay lại dùng `btn-ghost`, hàng đơn đổi `font-semibold` → `font-medium`.
- `src/features/pos/TableActions.tsx`: nút menu dùng `btn-secondary`, nút "Quay lại" dùng `btn-ghost`, nút chính ở footer (gộp/tách) dùng `btn-primary btn-lg`, ô chọn bàn chuyển giữ thẻ số `text-lg font-semibold` không nền xanh khi hover, đổi `font-semibold` khác sang `font-medium` và `stone-400` → `stone-500`.
- `src/features/pos/ModifierPicker.tsx`: nút "Thêm" dùng `btn-primary btn-lg tabular-nums`.
- `src/features/pos/FirstGuide.tsx`: bỏ `shadow-xl`, tiêu đề `text-lg font-semibold`, đổi `transition-all` sang `transition-[width,background-color] duration-150`, nút "Bỏ qua" dùng `btn-ghost`.
- `src/features/settings/InstallBar.tsx`: `InstallReminder` chỉ hiện ở route `/` (`useLocation().pathname === '/'`), cao 44px (`h-11`), 1 dòng chữ 14px có nút đóng và nút `Cài` cao 44px (không dùng `btn-primary`); `IosInstallSheet` dùng `.bottom-bar` cho nút "Đã hiểu" (bỏ `pb-safe`, `shadow-xl`, `<strong>`); `InstallBar` dùng `.bottom-bar` (bỏ `pb-safe`, bóng tùy chỉnh) và `btn-ghost` cho nút "Để sau".

### 2. Kết quả lệnh kiểm tra (chạy sau lần sửa cuối)
- `npm run test`: **Đạt** (9 test files passed, 91 tests passed, thời gian 22.98s).
- `npm run build`: **Đạt** (`tsc --noEmit && tsc -p worker --noEmit && vite build` thoát mã 0, 135 modules, sinh `dist/`).

### 3. Việc chưa tự kiểm được (chưa thử)
- Mở app trực tiếp trên trình duyệt hoặc điện thoại thật: **chưa thử**.
- Đo hiển thị ở khổ màn hình 360px / 390px (kiểm tra cuộn ngang, xuống dòng khi có 3 nút `Lưu đơn` + `Báo bếp` + `Thanh toán` ở cỡ chữ `rat-lon`/`cuc-lon`): **chưa thử**.
- Kiểm tra `env(safe-area-inset-bottom)` của `.bottom-bar` trên thiết bị có/không có tai thỏ: **chưa thử**.
- Kiểm tra tương tác bàn phím thực tế cho vòng `focus-visible`: **chưa thử**.

### 4. Câu hỏi còn mở & ghi chú ngoài phạm vi
- **Câu hỏi về `BackupReminder` (`src/ui/Layout.tsx`):** `docs/THIET-KE.md` ghi dải nhắc (cài app, sao lưu) có nút đóng, nhưng `TASK-014` không nêu đổi hành vi `BackupReminder` ("Chức năng giữ nguyên 100%"). Hiện đã chỉnh `BackupReminder` thành 1 dòng cao 44px chữ 14px nhưng **chưa thêm nút đóng**; cần xác nhận có muốn ẩn theo phiên hay theo thời gian khi bấm đóng hay giữ luôn hiện tới khi sao lưu.
- **Lưu ý ở file ngoài phạm vi (để xử lý ở đợt sau, không sửa trong task này):**
  - `src/ui/dialogs.tsx` (dòng 73) còn `btn-soft`, `src/features/customers/CustomerPicker.tsx` (dòng 28) còn `btn-outline`, `src/features/orders/OrdersPage.tsx` (dòng 133, 142) còn `btn-soft`/`btn-outline`.
  - Ở màn hình rộng (`lg:`) khi tiệm chưa có món nào (`products.length === 0`), màn POS đồng thời hiển thị nút `Thêm món đầu tiên` (`btn-primary`) ở vùng trống và nút `Thanh toán` (`btn-primary btn-lg`, đang `disabled`) ở `CartPanel` bên phải.
