# TASK-008: Tối giản cho người ít rành công nghệ

- **Giao cho:** agy Gemini 4 Hydrogen (`gemini-4-hydrogen-high`)

## Mục tiêu

App dễ dùng cho chủ tiệm lớn tuổi: thanh dưới ít nút hơn, nút chính to hơn, lỡ tay xóa thì có "Hoàn tác", lần đầu vào
bán hàng có hướng dẫn 3 bước.

## Tài liệu cần đọc

- `AGY.md`, `CLAUDE.md` (mục Giao diện)
- `src/ui/Layout.tsx` (mảng `NAV`, `Shell`), `src/features/settings/MorePage.tsx`, `src/db/schema.ts` (chỉ ĐỌC kiểu `Modules`)
- `src/ui/dialogs.tsx` (`toast`, `DialogHost`), `src/index.css` (class `btn-primary`)
- Các chỗ xóa mềm: `src/features/products/ProductForm.tsx` (hàm `remove`), `src/features/products/ProductsPage.tsx`
  (xóa danh mục ~dòng 130), `src/features/customers/CustomersPage.tsx` (hàm `remove`), `src/features/settings/CashPage.tsx`
  (~dòng 30), `src/features/settings/TablesPage.tsx` (~dòng 24)
- `src/features/pos/PosPage.tsx`

## Phạm vi file và việc cần làm

1. **Thanh dưới 4 nút.** Tạo `src/ui/navItems.ts`, hàm thuần `navItems(modules: Modules)` trả danh sách nút:
   `Bán hàng` (`/`, cart), `Đơn hàng` (`/orders`, receipt), nút thứ ba, `Thêm` (`/more`, menu).
   Nút thứ ba: nếu `modules.debt` thì `Sổ nợ` (`/customers`, users), không thì `Báo cáo` (`/reports`, chart).
   Tạo `src/ui/navItems.test.ts` (ít nhất 2 trường hợp). Sửa `src/ui/Layout.tsx` dùng `navItems(useSettings().modules)`
   thay mảng `NAV`; ô nút cao `min-h-16`, icon 26px.
2. **Trang Thêm.** Sửa `src/features/settings/MorePage.tsx`: đưa lên đầu danh sách (trước "Tài khoản") hai mục
   `Hàng hóa` (`/products`, box, gợi ý "Món, giá, danh mục") và `Báo cáo` (`/reports`, chart, gợi ý "Tiền hôm nay,
   lãi, món bán chạy") — `Báo cáo` chỉ hiện ở đây khi nó không nằm trên thanh dưới (tức khi `m.debt`). Mục "Khách hàng
   & nợ" giữ nguyên. Thêm mục cuối "Xem lại hướng dẫn" (icon check, gợi ý "3 bước bán hàng") — bấm thì xóa khóa
   `sbh.guideDone` rồi về `/`.
3. **Nút chính to hơn.** Sửa `src/index.css`: `.btn-primary` cao tối thiểu `min-h-14` (56px); không đổi các class khác.
4. **Hoàn tác khi xóa.** Sửa `src/ui/dialogs.tsx`: `toast(text, kind?, action?)` với
   `action?: { label: string; run: () => void | Promise<void> }`. Có action thì toast sống 6 giây, hiện nút chữ đậm
   (ví dụ "Hoàn tác") bên phải, cao ≥ 44px, bấm được (bỏ `pointer-events-none` cho riêng toast có nút); bấm thì chạy
   `run`, đóng toast, báo `toast('Đã lấy lại')`. Toast không có action giữ nguyên như cũ.
   Sau khi xóa mềm thành công ở 5 chỗ kể trên, gọi `toast('Đã xóa “<tên>”', 'ok', { label: 'Hoàn tác', run: ... })`,
   `run` đặt lại `deletedAt: undefined, updatedAt: Date.now()` cho đúng bản ghi đó (Dexie `update` với `undefined` sẽ bỏ
   trường). Giữ nguyên hộp hỏi xác nhận đang có. Chỉ sửa đúng các hàm xóa đó trong 5 file, không đụng phần khác.
   KHÔNG làm hoàn tác cho hủy đơn hàng.
5. **Hướng dẫn lần đầu.** Tạo `src/features/pos/FirstGuide.tsx`: hộp hướng dẫn giữa màn hình (nền mờ), 3 bước, mỗi
   bước một icon to (64px, nền tròn `brand-50`, màu `brand-700`), tiêu đề và một câu:
   - "Bấm vào món" — "Bấm món khách gọi, bấm nhiều lần để tăng số lượng." (icon cart)
   - "Thu tiền" — "Bấm thanh xanh ở dưới, chọn tiền mặt hoặc chuyển khoản rồi bấm Thanh toán." (icon cash)
   - "Xem tiền hôm nay" — "Vào Báo cáo để xem hôm nay bán được bao nhiêu." (icon chart)
   Có chấm chỉ bước (3 chấm), nút `btn-primary` "Tiếp" (bước cuối là "Bắt đầu bán"), nút chữ "Bỏ qua". Đóng thì lưu
   `sbh.guideDone = '1'` (localStorage, bọc try/catch). Sửa `src/features/pos/PosPage.tsx`: hiện `<FirstGuide />` khi
   chưa có `sbh.guideDone`.
6. Sửa `docs/tasks/TASK-008-toi-gian.md` (chỉ mục Báo cáo). Nếu thấy chỗ nào trong app dùng vuốt hay bấm giữ, chỉ
   ghi vào Báo cáo, không sửa.

## Kết quả mong đợi

- 360px, cỡ chữ "Cực lớn": thanh dưới 4 nút không tràn, hộp hướng dẫn không tràn, toast có nút Hoàn tác không tràn.
- Chữ tiếng Việt thường ngày, không emoji, không dấu chấm than, không màu chuyển sắc.

## Điều cấm

- Không sửa file ngoài phạm vi. Không cài package. Không sửa `src/db/`, `src/domain/`, `src/backup/`, `worker/`.
- Không đổi logic thanh toán, kho, nợ, hủy đơn. Không dùng `alert`/`confirm`.
- Tên file không trùng nhau khi bỏ qua hoa/thường trong cùng thư mục.

## Tiêu chí hoàn thành (kiểm tra được)

- [ ] `npm run test` đạt, có test mới của `navItems.ts`.
- [ ] `npm run build` đạt.
- [ ] Báo cáo ghi rõ file đã tạo/sửa; việc xem trên điện thoại thật ghi "chưa thử".

## Báo cáo

- **Đã làm:**
  1. **Thanh dưới 4 nút:**
     - Tạo `src/ui/navItems.ts` (hàm thuần `navItems(modules)` trả 4 mục: `Bán hàng`, `Đơn hàng`, `Sổ nợ` nếu `modules.debt` hoặc `Báo cáo` nếu tắt `debt`, `Thêm`).
     - Tạo `src/ui/navItems.test.ts` (2 test kiểm tra cả 2 trạng thái `modules.debt`).
     - Sửa `src/ui/Layout.tsx`: dùng `navItems(useSettings().modules)`, nút cao `min-h-16`, icon `size={26}`.
  2. **Trang Thêm (`src/features/settings/MorePage.tsx`):**
     - Đưa lên đầu (trước "Tài khoản") mục `Hàng hóa` (`/products`, icon `box`, gợi ý "Món, giá, danh mục") và `Báo cáo` (`/reports`, icon `chart`, gợi ý "Tiền hôm nay, lãi, món bán chạy", chỉ hiện khi `m.debt`). Giữ nguyên "Khách hàng & nợ".
     - Thêm mục cuối "Xem lại hướng dẫn" (icon `check`, gợi ý "3 bước bán hàng"): xóa khóa `sbh.guideDone` khỏi `localStorage` (bọc `try/catch`) và điều hướng về `/`.
  3. **Nút chính to hơn (`src/index.css`):**
     - Đặt `min-h-14` cho `.btn-primary`, giữ nguyên các class khác.
  4. **Hoàn tác khi xóa:**
     - Sửa `src/ui/dialogs.tsx`: thêm `action?: { label: string; run: () => void | Promise<void> }` vào `toast(text, kind?, action?)`. Toast có `action` sống 6 giây, bật `pointer-events-auto` riêng cho toast đó, nút chữ đậm bên phải cao `min-h-11` (≥ 44px), bấm thì đóng toast, chạy `run` rồi gọi `toast('Đã lấy lại')` (hoặc `toastError` nếu lỗi). Toast thường giữ nguyên.
     - Thêm toast hoàn tác sau khi xóa mềm ở 5 chỗ: `src/features/products/ProductForm.tsx` (`remove`), `src/features/products/ProductsPage.tsx` (`CategoryForm` -> `remove`), `src/features/customers/CustomersPage.tsx` (`CustomerDetail` -> `remove`), `src/features/settings/CashPage.tsx` (`remove`), `src/features/settings/TablesPage.tsx` (`remove`). Không thêm hoàn tác cho hủy đơn hàng.
  5. **Hướng dẫn lần đầu:**
     - Tạo `src/features/pos/FirstGuide.tsx`: hộp giữa màn hình nền mờ, 3 bước với icon 64px nền tròn `brand-50` màu `brand-700`, 3 chấm chỉ bước, nút `btn-primary` "Tiếp" / "Bắt đầu bán", nút "Bỏ qua" (`min-h-11`), lưu `sbh.guideDone = '1'` vào `localStorage` (bọc `try/catch`).
     - Sửa `src/features/pos/PosPage.tsx`: hiện `<FirstGuide />` khi chưa có `sbh.guideDone`.
- **File tạo mới:** `src/ui/navItems.ts`, `src/ui/navItems.test.ts`, `src/features/pos/FirstGuide.tsx`.
- **File đã sửa:** `src/ui/Layout.tsx`, `src/features/settings/MorePage.tsx`, `src/index.css`, `src/ui/dialogs.tsx`, `src/features/products/ProductForm.tsx`, `src/features/products/ProductsPage.tsx`, `src/features/customers/CustomersPage.tsx`, `src/features/settings/CashPage.tsx`, `src/features/settings/TablesPage.tsx`, `src/features/pos/PosPage.tsx`, `docs/tasks/TASK-008-toi-gian.md`.
- **Lệnh đã chạy và kết quả:**
  - `npm run test`: đạt (6 file test đạt, 54 test đạt, trong đó có 2 test mới ở `src/ui/navItems.test.ts`).
  - `npm run build`: đạt (`tsc --noEmit && tsc -p worker --noEmit && vite build` thoát mã 0).
- **Chưa thử:**
  - Mở app trên trình duyệt/điện thoại thật, kiểm tra hiển thị 360px với cỡ chữ "Cực lớn", bấm thử hướng dẫn 3 bước, toast Hoàn tác và khôi phục dữ liệu Dexie trên trình duyệt: chưa thử.
- **Vuốt / bấm giữ & giả định:**
  - Các màn hình đã đọc (`Layout.tsx`, `MorePage.tsx`, `PosPage.tsx`, `CartPanel.tsx`, `OrdersPage.tsx`, `ReportsPage.tsx`, `ProductsPage.tsx`, `ProductForm.tsx`, `CustomersPage.tsx`, `InventoryPage.tsx`, `PurchasePage.tsx`, `CashPage.tsx`, `TablesPage.tsx`, `SettingsPage.tsx`, `DisplayPage.tsx`, `OpenOrdersModal.tsx`, `PayModal.tsx`, `ModifierPicker.tsx`, `dialogs.tsx`, `Modal.tsx`) không có thao tác vuốt hay bấm giữ (chỉ có dải chip cuộn ngang `overflow-x-auto`).
  - Giả định: khi hoàn tác xóa danh mục trong `ProductsPage.tsx`, ngoài việc bỏ `deletedAt` của danh mục, code gắn lại `categoryId` cho các món vừa bị tách khỏi danh mục đó lúc xóa; với khoản thu/chi không có ghi chú trong `CashPage.tsx`, tên hiển thị trong toast là `Chi <số tiền>` hoặc `Thu <số tiền>`.
