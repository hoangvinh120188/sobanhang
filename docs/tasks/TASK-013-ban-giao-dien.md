# TASK-013: Giao diện quản lý bàn, báo bếp, tự in khi thu tiền

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-xhigh`)

## Mục tiêu

Đợt 5 (chủ dự án chốt 17/11/2026). Quán có bàn được: **khu vực + giờ vào bàn**, **chuyển bàn, gộp bàn, tách hóa
đơn**, **in phiếu báo bếp**; mọi loại tiệm có tùy chọn **tự in hóa đơn khi thu tiền**. Phần dữ liệu đã làm xong ở
`docs/tasks/TASK-012-ban-loi.md` — **chỉ gọi các hàm trong `src/domain/table.ts`, không tự viết
logic gộp/tách/báo bếp, không sửa `src/domain/`, `src/db/schema.ts`**.

## Tài liệu cần đọc

- `CLAUDE.md` (mục Giao diện), `AGY.md`, `docs/tasks/TASK-012-ban-loi.md` (mục Thiết kế + Báo cáo)
- `src/domain/table.ts` (hàm `moveOrderToTable`, `mergeOrders`, `splitOrder`, `sendToKitchen`, kiểu `KitchenLine`)
- `src/db/schema.ts` (trường mới: `DiningTable.area`, `OrderItem.sentQty`, `Order.mergedInto`, `Settings.autoPrint`,
  `Settings.kitchenTicket`), `src/db/hooks.ts`
- `src/features/pos/CartPanel.tsx`, `OpenOrdersModal.tsx`, `ReceiptModal.tsx`, `PosPage.tsx`, `cartStore.ts`
- `src/features/settings/TablesPage.tsx`, `SettingsPage.tsx`, `src/features/orders/OrdersPage.tsx`
- `src/printing/receipt.ts`, `escpos.ts`, `share.ts`, `src/ui/dialogs.tsx`, `src/ui/Modal.tsx`, `src/ui/inputs.tsx`,
  `src/index.css`

## Việc cần làm

### 1. Khu vực bàn — `TablesPage.tsx`

- Ô thêm bàn có thêm ô "Khu vực" (không bắt buộc, gợi ý bằng `<datalist>` các khu vực đã có; nhớ khu vực vừa nhập
  để thêm nhiều bàn cùng khu liên tiếp).
- Mỗi dòng bàn: sửa được tên và khu vực (lưu khi rời ô như tên hiện nay). Danh sách nhóm theo khu vực.
- Ở 360px không cuộn ngang: được phép xếp ô khu vực xuống dòng dưới tên.

### 2. Sơ đồ bàn — `OpenOrdersModal.tsx`

- Nhóm bàn theo khu vực, có tiêu đề khu (class `label`). Không bàn nào có khu vực thì không hiện tiêu đề. Bàn không có
  khu vực để nhóm cuối, tiêu đề "Khác" (chỉ khi có khu khác).
- Một bàn có thể có **nhiều đơn mở** (sau khi tách đơn). Dùng `Map<tableId, Order[]>`. Ô bàn có khách hiện: tổng tiền
  các đơn, **thời gian ngồi** tính từ `createdAt` sớm nhất ("12 phút", "1 giờ 05"; dưới 1 phút "vừa vào"), và
  "2 đơn" nếu nhiều hơn 1. Cập nhật thời gian mỗi 30 giây.
- Bấm bàn trống → như cũ (`startAtTable`). Bàn có 1 đơn → mở đơn đó. Bàn có nhiều đơn → hiện danh sách đơn của bàn
  đó (mã, giờ, món, tiền) để chọn.

### 3. Chuyển / gộp / tách — file mới `src/features/pos/TableActions.tsx` + nút trong `CartPanel.tsx`

- Trong `CartPanel`, khi `settings.modules.tables` và giỏ có món: thêm một nút `btn-soft` "Chuyển · Gộp · Tách"
  (biểu tượng `table` nếu có trong `Icon`) ở hàng bàn/khách. Bấm → mở `TableActions` (dùng `Modal`) có 3 nút lớn.
- Trước mọi thao tác: lưu giỏ bằng `saveOpenOrder(cartDraft(cart))` rồi `cart.load(order)` để có `orderId` mới nhất.
- **Chuyển bàn**: lưới các bàn **trống** (nhóm theo khu) → `moveOrderToTable(orderId, {id, name})` →
  `cart.load(kết quả)` → toast "Đã chuyển sang <tên bàn>". Không còn bàn trống → dòng "Không còn bàn trống".
- **Gộp bàn**: danh sách các đơn mở khác (tên bàn hoặc "Mang đi", mã, tổng) có ô chọn; nút "Gộp vào đơn này" →
  `mergeOrders(orderId, ids)` → `cart.load(kết quả)` → toast "Đã gộp N đơn".
- **Tách hóa đơn**: danh sách món, mỗi món một `Stepper` từ 0 tới `qty` (mặc định 0); dòng tổng tiền phần tách; nút
  "Tách ra và thu tiền" (tắt khi chưa chọn gì) → `splitOrder(orderId, picks)` → `cart.load(part)` → đóng modal →
  gọi `onPay()` của CartPanel để mở thu tiền phần đó. Toast "Phần còn lại vẫn ở <bàn>".
- Lỗi từ các hàm (`throw new Error('...')`) báo bằng `toastError`, không đóng modal.

### 4. Báo bếp

- File mới `src/printing/kitchen.ts`: `renderKitchenTicket(order: Order, lines: KitchenLine[], settings: Settings):
  Promise<HTMLCanvasElement>`. Khổ giấy theo `settings.paperWidth` như `receipt.ts` (dùng lại các hàm vẽ: được export
  ra từ `receipt.ts`, không chép lại). Nội dung, **không có giá**: "PHIẾU BẾP" to, tên bàn (hoặc "Mang đi") rất to,
  mã đơn + giờ, rồi từng dòng `2 x Cafe sữa` chữ đậm cỡ ~30; dòng `qty < 0` ghi `HỦY 1 x Cafe sữa`; topping và ghi chú
  dòng dưới, chữ nhỏ hơn.
- Tách phần nút in của `ReceiptModal` thành thành phần dùng chung `src/features/pos/PrintModal.tsx`:
  `{ title, render: () => Promise<HTMLCanvasElement>, filename, autoPrint?: 'off'|'bluetooth'|'system', onClose }`.
  `ReceiptModal` dùng `PrintModal` (giao diện giữ y như cũ).
- `CartPanel`: khi `settings.kitchenTicket` và giỏ có món, thêm nút "Báo bếp" cạnh "Lưu đơn" (footer không được tràn
  ở 360px: 3 nút, "Thanh toán" vẫn to nhất). Bấm → `sendToKitchen(cartDraft(cart))` → `lines` rỗng thì toast "Không có
  món mới cần báo bếp" và `cart.load(order)`; có dòng thì mở `PrintModal` với phiếu bếp (`autoPrint =
  settings.autoPrint`); bấm "Xong" → `cart.clear()` + `onSaved?.()`.
- Khi `settings.kitchenTicket`: bấm giảm số lượng một món xuống dưới `sentQty` (kể cả xuống 0) → `confirmDialog`
  "Món này đã báo bếp. Vẫn bớt?" ; đồng ý mới đổi.

### 5. Tự in khi thu tiền

- `PrintModal` có `autoPrint`: khi ảnh vẽ xong lần đầu, tự chạy **một lần**: `'bluetooth'` → `printBluetooth`,
  `'system'` → `printCanvas`. Lỗi Bluetooth (chưa chọn máy in, máy tắt) → toast "Chưa in được. Bấm In Bluetooth để
  kết nối máy in" — không văng lỗi, modal vẫn mở để bấm in tay.
- `PosPage`: hóa đơn sau thanh toán truyền `autoPrint={settings.autoPrint ?? 'off'}`. In lại ở `OrdersPage` thì
  không tự in.

### 6. Cài đặt — `SettingsPage.tsx`, phần máy in (chỗ "Khổ giấy máy in")

- "Tự in hóa đơn khi thu tiền": 3 chip (giống chip khổ giấy) "Không" / "Máy in Bluetooth" (chỉ hiện khi
  `bluetoothSupported()`) / "Máy in thường". Lưu `saveSettings({ autoPrint })`.
- `Toggle` "Phiếu báo bếp" — mô tả "In món khách gọi cho bếp, pha chế (không có giá)". Lưu `kitchenTicket`.

### 7. `OrdersPage.tsx`

- Đơn `cancelled` có `mergedInto` hiện chữ "Đã gộp vào đơn khác" thay cho "Đã hủy" (chỉ đổi chữ hiển thị).

## Phạm vi file

`src/features/settings/TablesPage.tsx`, `src/features/settings/SettingsPage.tsx`, `src/features/pos/CartPanel.tsx`,
`OpenOrdersModal.tsx`, `ReceiptModal.tsx`, `PosPage.tsx`, `TableActions.tsx` (mới), `PrintModal.tsx` (mới),
`src/printing/kitchen.ts` (mới), `src/printing/receipt.ts` (chỉ export hàm vẽ dùng chung, không đổi hình hóa đơn),
`src/features/orders/OrdersPage.tsx`, `src/ui/Icon.tsx` (chỉ nếu cần thêm biểu tượng), mục Báo cáo của file này.

## Điều cấm

- Không sửa `src/domain/`, `src/db/`, `src/backup/`, `worker/`, `migrations/`. Không cài package. Không chạy
  wrangler, không triển khai. Không dùng `alert`/`confirm` (dùng `confirmDialog`, `toast`).
- Chữ trên màn hình tiếng Việt thường ngày, nút cao ≥ 44px, dùng class chung (`btn-primary`, `btn-soft`, `card`,
  `chip`...).

## Tiêu chí hoàn thành (kiểm tra được)

- [ ] `npm run test` và `npm run build` đạt.
- [ ] Không còn logic gộp/tách/tính phiếu bếp nào viết trong giao diện (chỉ gọi `src/domain/table.ts`).
- [ ] `ReceiptModal` vẫn in/chia sẻ như cũ qua `PrintModal`.
- [ ] Ghi trong Báo cáo những gì chưa thử được (khổ 360px, máy in thật).

## Báo cáo

### Đã làm
- **File tạo mới:**
  - `src/printing/kitchen.ts`: hàm `renderKitchenTicket` dùng lại `createTicketCanvas` từ `src/printing/receipt.ts` để vẽ phiếu bếp theo `settings.paperWidth` (không in giá, có "PHIẾU BẾP", tên bàn/"Mang đi", mã đơn + giờ, món `N x Tên`, món hủy `HỦY N x Tên`, topping và ghi chú dòng dưới).
  - `src/features/pos/PrintModal.tsx`: tách phần xem ảnh + in Bluetooth / in thường / chia sẻ + nút `Xong` từ `ReceiptModal`, hỗ trợ `autoPrint` chạy một lần sau khi vẽ xong lần đầu; lỗi Bluetooth báo `toast` không văng lỗi và giữ modal mở.
  - `src/features/pos/TableActions.tsx`: modal 3 nút lớn (`Chuyển bàn`, `Gộp bàn`, `Tách hóa đơn`), tự lưu giỏ qua `saveOpenOrder(cartDraft(...))` + `cart.load(...)` trước khi gọi `moveOrderToTable`, `mergeOrders`, `splitOrder` từ `src/domain/table.ts`; lỗi hiển thị bằng `toastError` và không đóng modal.
- **File đã sửa:**
  - `src/printing/receipt.ts`: tách và export `createTicketCanvas`, giữ nguyên bố cục hóa đơn.
  - `src/features/pos/ReceiptModal.tsx`: dùng `PrintModal`, nhận thêm `autoPrint`.
  - `src/features/settings/TablesPage.tsx`: thêm ô "Khu vực" có `<datalist>` gợi ý khu vực đã có và giữ giá trị vừa nhập để thêm nhiều bàn cùng khu; cho phép sửa tên và khu vực khi rời ô; nhóm danh sách theo khu vực (export `groupTablesByArea` dùng chung); xếp dọc khu vực dưới tên ở màn hình hẹp.
  - `src/features/pos/OpenOrdersModal.tsx`: nhóm bàn theo khu vực ("Khác" ở cuối khi có khu khác, ẩn tiêu đề nếu không có khu nào), gom đơn theo `Map<tableId, Order[]>`, hiện tổng tiền + thời gian ngồi từ `createdAt` sớm nhất (cập nhật mỗi 30 giây) + số đơn nếu > 1; bàn có nhiều đơn mở danh sách chọn đơn (mã, giờ, món, tiền).
  - `src/features/pos/CartPanel.tsx`: thêm nút `Chuyển · Gộp · Tách` (biểu tượng `table`) khi bật `tables` và giỏ có món; thêm nút `Báo bếp` khi bật `kitchenTicket` và giỏ có món (footer 3 nút, `Thanh toán` giữ `flex-1` lớn nhất); hỏi `confirmDialog` "Món này đã báo bếp. Vẫn bớt?" khi giảm số lượng dưới `sentQty`.
  - `src/features/pos/PosPage.tsx`: truyền `autoPrint={settings.autoPrint ?? 'off'}` vào `ReceiptModal` sau khi thu tiền.
  - `src/features/settings/SettingsPage.tsx`: thêm nhóm chip `Tự in hóa đơn khi thu tiền` (`Không` / `Máy in Bluetooth` chỉ khi `bluetoothSupported()` / `Máy in thường`) và `Toggle` `Phiếu báo bếp`.
  - `src/features/orders/OrdersPage.tsx`: đơn `cancelled` có `mergedInto` hiển thị chữ `Đã gộp vào đơn khác` (chỉ đổi chữ hiển thị ở danh sách và chi tiết đơn).
  - (`src/ui/Icon.tsx` đã có sẵn biểu tượng `table` nên không cần sửa.)

### Lệnh đã chạy và kết quả thật (chạy sau lần sửa code cuối)
- `npm run test`: đạt — 9 test files passed (9), 91 tests passed (91), thời gian 21.34s.
- `npm run build`: đạt — `tsc --noEmit && tsc -p worker --noEmit && vite build`, 135 modules transformed, tạo xong `dist/` và PWA service worker không lỗi.

### Việc chưa tự kiểm được (chưa thử)
- Mở ứng dụng trên trình duyệt / điện thoại thật ở khổ 360px để kiểm tra cuộn ngang, xuống dòng và thao tác chạm thực tế: **chưa thử**.
- Xem trực tiếp ảnh canvas phiếu bếp và hóa đơn trên màn hình: **chưa thử**.
- In thật qua máy in nhiệt Bluetooth (`printBluetooth`) và hộp thoại in hệ thống (`printCanvas`), gồm luồng `autoPrint` khi thu tiền và báo bếp: **chưa thử**.

### Giả định đã đặt & lưu ý
- Thứ tự hiển thị các khu vực giữ theo thứ tự xuất hiện đầu tiên trong danh sách bàn (`sortOrder`) thay vì sắp xếp theo bảng chữ cái.
- Trong `TableActions`, khi tách đơn từ đơn mang đi (`tableName` rỗng), toast báo `"Phần còn lại vẫn ở Mang đi"`.
- Trong `CartPanel`, khi `sendToKitchen` có dòng cần in, `cart.load(order)` chạy ngay trước khi mở `PrintModal`, và đóng `PrintModal` (bấm `Xong` hoặc đóng modal) sẽ `cart.clear()` + gọi `onSaved?.()`.
- Không tạo file `.test.ts` mới cho hàm giao diện/canvas do mục Phạm vi file không bao gồm file test.
