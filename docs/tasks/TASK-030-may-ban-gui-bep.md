# TASK-030: Máy bán hàng gửi phiếu sang màn hình làm món

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-xhigh`)

## Mục tiêu

Máy bán hàng nối tới phòng làm món của tiệm (máy chủ đã làm ở TASK-029), gửi phiếu khi thanh toán / gửi bếp, báo
huỷ / đã giao, nhận "Xong" để tự chuyển đơn sang đã xong và báo gọi số. Có mục Cài đặt để bật, thêm máy bằng QR, gỡ
máy. Đặc tả ở `docs/KE-HOACH-MAN-HINH-LAM-MON.md` (mục "Máy bán hàng"): làm đúng tên, tin nhắn, luật trong đó.

## Tài liệu cần đọc

- `CLAUDE.md`, `AGY.md`, `docs/KE-HOACH-MAN-HINH-LAM-MON.md`, `docs/MAY-TRANG-THAI.md`
- `worker/kitchenRoom.ts` (kiểu phiếu, tin nhắn), route `/api/kitchen/*` trong `worker/index.ts`
- `src/cloud/api.ts` (`apiFetch`, `useCloud`, cách lưu phiên localStorage, `Me.active`)
- `src/domain/table.ts` (`kitchenLines`, `sendToKitchen`), `src/domain/order.ts` (`payOrder`, `cancelOrder`),
  `src/domain/serving.ts` (`markServed`, `orderNumber`)
- `src/features/pos/PayModal.tsx`, `CartPanel.tsx` (`sendKitchen`), `WaitingModal.tsx`, `PosPage.tsx`,
  `src/features/orders/OrdersPage.tsx` (huỷ đơn), `src/features/settings/SettingsPage.tsx`,
  `src/cloud/CloudSection.tsx` (cách vẽ QR bằng `qrcode`), `src/ui/dialogs.tsx`

## Việc cần làm

1. `src/db/schema.ts`: thêm `kitchenScreen?: boolean` vào `Settings`; thêm tên trường vào ghi chú ở dòng ~227.
   **Không** thêm version mới.
2. `src/domain/kitchenFeed.ts` (mới, thuần, không đọc DB, có test `kitchenFeed.test.ts`):
   - Kiểu `KitchenLine`, `KitchenTicket`, tin nhắn: chép đúng từ `worker/kitchenRoom.ts` (không import từ `worker/`).
   - `ticketLabel(order)`: có `serving` → `Số ${orderNumber}`; có `tableName` → tên bàn; còn lại `Mang đi`.
   - `buildTicket(order, lines, now, id)` → tin `{t:'add', ticket}` (bỏ dòng `qty === 0`; không còn dòng → `null`).
   - Hàng chờ: `pushOutbox(list, msg, now)`, `pruneOutbox(list, now)` (bỏ tin cũ quá 12 giờ, tối đa 200 tin).
   - `ordersToServe(tickets, changed)`: trả các `orderId` mà mọi phiếu (trừ `cancelled`) đều `done` và có ít nhất một
     phiếu vừa đổi sang `done`.
3. `src/cloud/kitchenLink.ts` (mới): store Zustand `useKitchenLink` `{status: 'off'|'connecting'|'online'|'offline'|
   'expired'|'error', tickets}`.
   - `startKitchenLink()` / `stopKitchenLink()`; mở `new WebSocket(<origin ws/wss>/api/kitchen/ws, ['sbh', 'm.' +
     token])`. Chỉ chạy khi `settings.kitchenScreen` bật, có phiên đăng nhập, `Me.active`.
   - Nối lại: chờ 1s, 2s, 4s… tối đa 30s; nối ngay khi `online` hoặc `visibilitychange` về hiện. Nhận `error` mã
     `expired`/`locked`/`auth` → dừng nối lại, `status` tương ứng.
   - `kitchenSend(msg)`: cho vào hàng chờ localStorage `sbh.kitchenOutbox` (đọc/ghi bọc try/catch), có mạng thì gửi
     lần lượt; bỏ tin khỏi hàng chờ ngay khi `ws.send` không lỗi lúc socket đang `OPEN` (phòng không trả lời xác
     nhận; `add` trùng id bị bỏ qua êm nên gửi lại an toàn). Phòng trả `{t:'error', code:'rejected'}` cho tin của
     máy bán hàng thì chỉ `console.warn`, **không** gửi lại. Tính năng tắt thì không làm gì.
   - Nhận `state` / `ticket`: cập nhật `tickets`; gọi `ordersToServe` → `markServed(orderId)` cho đơn còn
     `serving: 'waiting'` (lỗi thì bỏ qua). Chỉ với tin `ticket` (lúc đang nối): kêu "ting" ngắn bằng WebAudio,
     `navigator.vibrate?.(200)`, `toast('Số 12 đã xong')` (hoặc `Bàn 3 xong món`).
   - Gọi `startKitchenLink` ở chỗ app khởi động phần đám mây (xem nơi gọi `refreshMe`/`autoCloudBackup`) và mỗi khi
     bật/tắt trong Cài đặt.
4. Gửi phiếu (chỉ khi `settings.kitchenScreen`):
   - `PayModal.tsx`: trước `payOrder` lấy món đã lưu (`draft.id` → `db.orders.get`, không có → `[]`); sau khi thanh
     toán thành công: `buildTicket(order, kitchenLines(prev, order.items), …)` → `kitchenSend`.
   - `CartPanel.tsx` `sendKitchen`: sau `sendToKitchen` thành công, có `lines` → `kitchenSend`. Nút "Gửi bếp" hiện khi
     `kitchenTicket` **hoặc** `kitchenScreen` bật (giữ điều kiện bàn/số như cũ). Chỉ mở hộp in phiếu khi
     `kitchenTicket` bật; không in thì `toast('Đã gửi bếp')`.
   - Sau `cancelOrder` (`OrdersPage.tsx` và mọi chỗ khác gọi nó, tìm bằng Grep) → `{t:'cancelOrder', orderId}`.
   - `WaitingModal.tsx`: sau `markServed(o.id)` → `{t:'served', orderId}` (không gửi khi hoàn tác).
5. Cài đặt: component `src/cloud/KitchenSection.tsx`, đặt trong `SettingsPage.tsx` cạnh mục phiếu bếp / in.
   - Chưa đăng nhập hoặc gói hết hạn: chữ "Cần gói sao lưu đám mây để dùng màn hình làm món" + nút sang trang Tài
     khoản (`#/tai-khoan`).
   - Có gói: công tắc "Màn hình làm món" (lưu `settings.kitchenScreen`), dòng trạng thái "Đã nối" / "Mất nối, đang nối
     lại" / "Gói đã hết hạn".
   - Nút "Thêm máy làm món": gọi `/kitchen/pair` với tên tiệm → hộp có QR của
     `${location.origin}${location.pathname}#/lam-mon/vao?ma=<code>`, mã chữ to, đếm ngược 10 phút, hướng dẫn 1 dòng
     "Mở camera máy kia quét mã này".
   - Danh sách máy (`/kitchen/devices`): tên, lần nối gần nhất; nút "Gỡ" → `confirmDialog` → remove → toast.
6. `PosPage.tsx`: khi tính năng bật, chấm nhỏ cạnh tiêu đề: xanh "Bếp" khi `online`, xám "Bếp mất nối" khi khác.
7. `docs/MAY-TRANG-THAI.md`: thêm mục "8. Màn hình làm món — `worker/kitchenRoom.ts` (`applyKitchen`)" tóm tắt luật
   phiếu (chép sơ đồ từ kế hoạch) và hàng chờ `sbh.kitchenOutbox`.

## Phạm vi file

- `src/db/schema.ts` (chỉ mục 1), `src/domain/kitchenFeed.ts`, `src/domain/kitchenFeed.test.ts` (mới)
- `src/cloud/kitchenLink.ts`, `src/cloud/KitchenSection.tsx` (mới), `src/cloud/api.ts` (thêm hàm gọi API làm món)
- `src/features/pos/PayModal.tsx`, `CartPanel.tsx`, `WaitingModal.tsx`, `PosPage.tsx`,
  `src/features/orders/OrdersPage.tsx`, file khác có gọi `cancelOrder`, `src/features/settings/SettingsPage.tsx`,
  file khởi động phần đám mây (nơi gọi `autoCloudBackup`)
- `docs/MAY-TRANG-THAI.md`, `docs/tasks/TASK-030-may-ban-gui-bep.md` (mục Báo cáo)

## Điều cấm

- Không đụng `worker/`, `migrations/`, `wrangler.jsonc`. Không cài package. **Không chạy wrangler.**
- Không đổi luật đơn hàng (`orderState.ts`), không đổi `payOrder`/`sendToKitchen`/`cancelOrder`.
- Lỗi mạng khi gửi phiếu **không bao giờ** được làm hỏng việc thanh toán (bọc try/catch, thanh toán xong trước).
- Chữ trên màn hình: tiếng Việt thường ngày, nút cao ≥ 44px, không cuộn ngang ở 360px. Dùng `toast`, `confirmDialog`.

## Tiêu chí hoàn thành (kiểm tra được)

- [x] `npm run test` đạt, có `kitchenFeed.test.ts` (nhãn, phiếu rỗng → null, hàng chờ bỏ tin cũ, `ordersToServe`).
- [x] `npm run build` đạt.
- [ ] Tắt tính năng thì bán hàng, gửi bếp, in phiếu chạy y như cũ. *(Chưa thử trực tiếp trên trình duyệt; đã kiểm tra trên mã nguồn các nhánh `settings.kitchenScreen` đều bỏ qua hoàn toàn khi tắt.)*
- [x] Báo cáo ghi file đã sửa, giả định; việc cần máy chủ thật / điện thoại ghi "chưa thử".

## Báo cáo

### Đã làm gì, file tạo mới và file đã sửa

- **File tạo mới:**
  - `src/domain/kitchenFeed.ts`: sao chép đúng kiểu dữ liệu/tin nhắn từ `worker/kitchenRoom.ts` (không import `worker/`), viết các hàm thuần `ticketLabel`, `buildTicket`, `pruneOutbox`, `pushOutbox`, `ordersToServe`.
  - `src/domain/kitchenFeed.test.ts`: test Vitest cho `ticketLabel`, `buildTicket` (rỗng / `qty === 0` → `null`, giữ `qty` âm), `pruneOutbox` / `pushOutbox` (bỏ tin > 12 giờ, giữ mốc 12 giờ, tối đa 200 tin), `ordersToServe`.
  - `src/cloud/kitchenLink.ts`: store Zustand `useKitchenLink`, `startKitchenLink` / `stopKitchenLink`, kết nối WebSocket `/api/kitchen/ws` với giao thức `['sbh', 'm.' + token]`, nối lại theo backoff 1s → 2s → 4s… tối đa 30s và nối ngay khi `online` / `visibilitychange`, dừng khi nhận lỗi `expired`/`locked`/`auth`/`revoked`; hàng chờ `localStorage` `sbh.kitchenOutbox` qua `kitchenSend`; xử lý `state` / `ticket` gọi `ordersToServe` → `markServed(orderId)` cho đơn đang `serving: 'waiting'`, phát âm báo WebAudio + `navigator.vibrate?.(200)` + `toast` khi nhận phiếu chuyển `done` lúc đang nối (bỏ qua nếu `doneBy === 'Máy bán hàng'`).
  - `src/cloud/KitchenSection.tsx`: khối "Màn hình làm món" trong Cài đặt — báo cần gói đám mây + link `#/tai-khoan` khi chưa đăng nhập/hết hạn; khi có gói có công tắc bật/tắt, dòng trạng thái ("Đã nối" / "Mất nối, đang nối lại" / "Gói đã hết hạn"), nút "Thêm máy làm món" mở modal QR (`${location.origin}${location.pathname}#/lam-mon/vao?ma=<code>`) + mã chữ to + đếm ngược 10 phút + hướng dẫn 1 dòng, và danh sách máy kèm nút "Gỡ" có `confirmDialog` + `toast`.
- **File đã sửa:**
  - `src/db/schema.ts`: thêm `kitchenScreen?: boolean` vào `Settings` và thêm tên trường vào ghi chú ở dòng 229 (không tăng `SCHEMA_VERSION`).
  - `src/cloud/api.ts`: thêm `getSessionToken`, kiểu `KitchenDevice` / `KitchenPairing` và các hàm `kitchenPair`, `listKitchenDevices`, `removeKitchenDevice`.
  - `src/main.tsx`: gọi `void startKitchenLink()` lúc khởi động cùng `startAutoCloudBackup()`.
  - `src/features/pos/PayModal.tsx`: đọc danh sách món đã lưu (`prev`) trước khi `payOrder`, sau khi thanh toán thành công (trong `try/catch` riêng) dựng phiếu bằng `buildTicket(order, kitchenLines(prev, order.items))` và gửi qua `kitchenSend` khi bật `settings.kitchenScreen`.
  - `src/features/pos/CartPanel.tsx`: hiện nút "Báo bếp" khi bật `kitchenTicket` hoặc `kitchenScreen`; trong `sendKitchen` gửi phiếu qua `kitchenSend` nếu bật `kitchenScreen`, chỉ mở hộp in `PrintModal` khi bật `kitchenTicket` (còn không thì `toast('Đã gửi bếp')`, xoá giỏ và gọi `onSaved?.()`); truyền `!!(settings.kitchenTicket || settings.kitchenScreen)` vào `changeCartLineQty`.
  - `src/features/pos/WaitingModal.tsx`: gửi `{t:'served', orderId: o.id}` qua `kitchenSend` sau `markServed(o.id)` khi bật `settings.kitchenScreen` (không gửi khi bấm Hoàn tác).
  - `src/features/orders/OrdersPage.tsx`: gửi `{t:'cancelOrder', orderId: order.id}` qua `kitchenSend` sau `cancelOrder(order.id)` khi bật `settings.kitchenScreen`.
  - `src/features/pos/PosPage.tsx`: gọi `startKitchenLink()` nếu tính năng bật mà link đang `off`; hiện dòng tên tiệm + chấm xanh "Bếp" / xám "Bếp mất nối" trong header khi bật `settings.kitchenScreen`.
  - `src/features/settings/SettingsPage.tsx`: đặt `<KitchenSection />` ngay sau mục "In hóa đơn" (chứa "Phiếu báo bếp").
  - `docs/MAY-TRANG-THAI.md`: thêm mục `8. Màn hình làm món — worker/kitchenRoom.ts (applyKitchen)`.

### Lệnh đã chạy và kết quả thật

- `npm run test`: đạt (thoát mã 0) — 20 file test đạt (20), 193 test đạt (193), gồm `src/domain/kitchenFeed.test.ts`.
- `npm run build`: đạt (thoát mã 0) — `tsc --noEmit && tsc -p worker --noEmit && vite build` thành công, tạo `dist/`.

### Việc chưa thử

- **Chưa thử** chạy thực tế với máy chủ cục bộ/cloud (`npm run dev:cloud`), kết nối WebSocket tới Durable Object `KitchenRoom`, ghép máy qua `/api/kitchen/pair`, gỡ máy `/api/kitchen/devices/remove`, nhận phiếu "Xong" từ máy làm món thật, thử tiếng WebAudio / rung / lỗi `4001`.
- **Chưa thử** mở app trên trình duyệt và trên điện thoại thật, đo hiển thị 360px / 390px không cuộn ngang, bấm thực tế các luồng bật/tắt tính năng, bán hàng, báo bếp, huỷ đơn, đã giao.

### Giả định đã đặt và câu hỏi còn mở

- **Giả định về giao diện `CartPanel.tsx` và `PosPage.tsx`:**
  - Giữ nhãn nút trên `CartPanel.tsx` là `"Báo bếp"` (đồng bộ với `SettingsPage` và thông báo `"Không có món mới cần báo bếp"`); khi chỉ bật `kitchenScreen` và tắt `kitchenTicket`, bấm nút này sẽ gửi phiếu, hiện `toast('Đã gửi bếp')`, xoá giỏ và đóng hộp giỏ (giống luồng đóng `PrintModal`).
  - `PosPage.tsx` không có thẻ tiêu đề riêng trong header nên đặt chấm trạng thái `"Bếp"` / `"Bếp mất nối"` cạnh `settings.shopName` ngay phía trên thẻ `"Hôm nay"` để không làm chật ô tìm kiếm và thẻ `"Hôm nay"` ở khổ 360px.
  - Khi nhận `{t:'ticket', ticket}` có `doneBy === 'Máy bán hàng'` (tức phản hồi của thao tác bấm "Đã giao" từ chính máy bán hàng), không phát tiếng "ting"/rung/toast lặp lại.
- **Câu hỏi còn mở (ngoài phạm vi file hiện tại):**
  - Trong `src/features/pos/TableActions.tsx`, hàm `mergeOrders` (gộp bàn) đặt các đơn nguồn sang `status: 'cancelled'` (`mergedInto`). Vì `TableActions.tsx` và `mergeOrders` không nằm trong phạm vi file của task này nên chưa sửa; cần xác nhận cho task sau xem khi gộp đơn bàn đã báo bếp sang bàn khác có cần gửi `cancelOrder` cho các đơn nguồn (hoặc xử lý riêng) trên màn hình làm món hay không.
