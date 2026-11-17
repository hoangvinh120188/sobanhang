# TASK-020: Giỏ hàng biết "có thay đổi chưa lưu" + luật trạng thái đơn gom một chỗ

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-xhigh`), có phần lõi (`src/domain/`)

## Phần A: giỏ hàng bị mất món khi mở đơn khác (lỗi thật)

`src/features/pos/OpenOrdersModal.tsx` `canReplace` coi `cart.orderId` có giá trị là "không có gì chưa lưu". Sai: mở
đơn chờ bàn 1, thêm 2 món, mở đơn bàn 2 → 2 món mất, không hỏi.

1. `src/features/pos/cartStore.ts`: thêm `dirty: boolean` (trong `EMPTY` là `false`). Các hàm làm đổi nội dung đơn
   (`add`, `setQty`, `setItemNote`, `setDiscount`, `setTable`, `setCustomer`, `setNote`) set `dirty: true`.
   `load`, `markSaved`, `clear` set `dirty: false`. `cartDraft` không đổi.
2. `OpenOrdersModal.tsx` `canReplace`: `cart.items.length === 0 || !cart.dirty || confirmDialog(...)`. Lời hỏi: tiêu
   đề "Bỏ thay đổi chưa lưu?", nội dung `cart.orderId ? 'Đơn đang mở có món vừa thêm hoặc sửa chưa lưu. Muốn giữ thì
   bấm "Lưu đơn" trước.' : 'Đơn hiện tại chưa lưu. Muốn giữ thì bấm "Lưu đơn" trước.'`, nút "Bỏ", `danger: true`.
   `startAtTable`: điều kiện giữ món đang bấm dở giữ nguyên.
3. `src/features/pos/CartPanel.tsx` `discard`: nếu `cart.orderId && !cart.dirty` thì `cart.clear()` luôn, không hỏi.
   Các trường hợp khác giữ nguyên lời hỏi hiện tại.
4. Test mới `src/features/pos/cartStore.test.ts`: `add` → dirty; `load` → không dirty; `load` rồi `setQty` → dirty;
   `markSaved` → không dirty; `clear` → không dirty.

## Phần B: luật "đơn ở trạng thái nào được làm gì" gom về một file (không đổi hành vi)

Hiện kiểm tra rải ở `src/domain/order.ts` (`buildOrder`, `cancelOrder`), `src/domain/table.ts` (`getOpen`),
`src/domain/serving.ts` (`markServed`).

1. File mới `src/domain/orderState.ts`:
   ```ts
   export type OrderPhase = 'open' | 'waiting' | 'served' | 'paid' | 'cancelled' | 'merged';
   export type OrderAction = 'edit' | 'pay' | 'kitchen' | 'move' | 'merge' | 'split' | 'serve' | 'unserve' | 'cancel';
   export function orderPhase(o: Pick<Order, 'status' | 'serving' | 'mergedInto'>): OrderPhase
   // cancelled + mergedInto → 'merged'; cancelled → 'cancelled'; paid + serving 'waiting' → 'waiting';
   // paid + serving 'done' → 'served'; paid → 'paid'; open → 'open'
   export const ORDER_ACTIONS: Record<OrderPhase, readonly OrderAction[]>
   // open: edit, pay, kitchen, move, merge, split, cancel
   // waiting: serve, cancel · served: unserve, cancel · paid: cancel · cancelled, merged: (không gì)
   export function canDo(o: Pick<Order, ...>, action: OrderAction): boolean
   ```
   Kèm chú thích ngắn đầu file: đây là nơi duy nhất ghi luật chuyển trạng thái của đơn.
2. Thay các kiểm tra cũ bằng `canDo`, **giữ nguyên chữ lỗi và hành vi**:
   - `buildOrder`: `!canDo(existing, 'edit')` → throw 'Đơn này đã đóng, không sửa được'.
   - `getOpen` (table.ts): `!canDo(o, 'edit')` → throw 'Đơn này đã đóng'.
   - `markServed`: `!canDo(order, done ? 'serve' : 'unserve')` → throw 'Đơn này không ở danh sách đang làm'. Lưu ý:
     hiện tại gọi `markServed(id, true)` với đơn đã 'done' vẫn được (ghi lại servedAt); chuyển sang `canDo` sẽ chặn
     việc đó. Đọc `src/features/pos/WaitingModal.tsx` xem có gọi như vậy không; nếu có, cho phép cả hai
     (`canDo(order,'serve') || canDo(order,'unserve')`) để không đổi hành vi, ghi vào Báo cáo.
   - `cancelOrder`: đơn không có hoặc `!canDo(order, 'cancel')` → return (như hiện tại với đơn đã huỷ).
3. `src/features/orders/OrdersPage.tsx` dòng 22: nhãn "Đã gộp vào đơn khác" lấy qua `orderPhase(o) === 'merged'`.
   Không đổi gì khác.
4. Test mới `src/domain/orderState.test.ts`: `orderPhase` cho đủ 6 trạng thái; bảng `canDo` cho mọi cặp
   trạng thái × hành động (vòng lặp qua `ORDER_ACTIONS`). Mọi test cũ (`domain.test.ts`, `table.test.ts`,
   `serving.test.ts`) phải đạt mà **không sửa** chúng.

## Tài liệu cần đọc

`CLAUDE.md` (Quy tắc dữ liệu), các file nêu trên, `src/db/schema.ts` (kiểu `Order`).

## Phạm vi file

`src/features/pos/cartStore.ts`, `src/features/pos/cartStore.test.ts` (mới), `src/features/pos/OpenOrdersModal.tsx`,
`src/features/pos/CartPanel.tsx`, `src/domain/orderState.ts` (mới), `src/domain/orderState.test.ts` (mới),
`src/domain/order.ts`, `src/domain/table.ts`, `src/domain/serving.ts`, `src/features/orders/OrdersPage.tsx`, mục Báo
cáo của file này.

## Điều cấm

- Không sửa `src/db/schema.ts` (không đổi bảng, không version mới). Không đổi transaction, kho, nợ.
- **Không chạy wrangler.** Không gọi công cụ MCP. Không cài package.
- Một tác vụ khác đang sửa `src/cloud/`, `worker/`, `src/features/auth/`, `src/features/settings/BackupPage.tsx` cùng
  lúc: không đụng. Nếu test/build lỗi ở file ngoài phạm vi thì ghi vào Báo cáo, không sửa.

## Tiêu chí hoàn thành

- [ ] `npm run test` và `npm run build` đạt; test cũ không bị sửa.
- [ ] Mở đơn chờ, thêm món, mở đơn khác → có hỏi. Mở đơn chờ, không đổi gì, mở đơn khác → không hỏi.

## Báo cáo

### Đã làm gì

**Phần A — Giỏ hàng theo dõi thay đổi chưa lưu (`dirty`):**
- Sửa `src/features/pos/cartStore.ts`: thêm `dirty: boolean` (mặc định `false` trong `EMPTY`); đặt `dirty: true` ở `add`, `setQty`, `setItemNote`, `setDiscount`, `setTable`, `setCustomer`, `setNote`; đặt `dirty: false` ở `load`, `markSaved`, `clear`. Giữ nguyên `cartDraft`.
- Sửa `src/features/pos/OpenOrdersModal.tsx`: cập nhật `canReplace` dùng `cart.items.length === 0 || !cart.dirty || confirmDialog(...)` với tiêu đề `"Bỏ thay đổi chưa lưu?"`, nội dung phân biệt theo `cart.orderId`, nút `"Bỏ"`, `danger: true`. Giữ nguyên điều kiện của `startAtTable`.
- Sửa `src/features/pos/CartPanel.tsx`: trong `discard`, nếu `cart.orderId && !cart.dirty` thì gọi `cart.clear()` luôn không hỏi; các trường hợp còn lại giữ nguyên lời hỏi cũ.
- Tạo `src/features/pos/cartStore.test.ts`: test khởi tạo không `dirty`, `add`, `load`, `load` rồi `setQty`, `markSaved`, `clear`, và các thao tác sửa khác (`setItemNote`, `setDiscount`, `setTable`, `setCustomer`, `setNote`).

**Phần B — Gom luật trạng thái đơn về một chỗ:**
- Tạo `src/domain/orderState.ts`: định nghĩa `OrderPhase`, `OrderAction`, `orderPhase`, `ORDER_ACTIONS`, `canDo` kèm chú thích đầu file.
- Sửa `src/domain/order.ts`: `buildOrder` kiểm tra `!canDo(existing, 'edit')` (giữ nguyên lỗi `'Đơn này đã đóng, không sửa được'`); `cancelOrder` kiểm tra `!order || !canDo(order, 'cancel')`.
- Sửa `src/domain/table.ts`: `getOpen` kiểm tra `!canDo(o, 'edit')` (giữ nguyên lỗi `'Đơn này đã đóng'`).
- Sửa `src/domain/serving.ts`: đã đọc `src/features/pos/WaitingModal.tsx` — màn hình này chỉ lấy danh sách từ `useWaitingOrders()` (`status === 'paid' && serving === 'waiting'`), bấm "Đã giao" gọi `markServed(o.id)` (có khóa `busyId`), bấm "Hoàn tác" trên toast gọi `markServed(o.id, false)`, không gọi `markServed(id, true)` cho đơn đã `'done'`. Do đó `markServed` dùng `!order || !canDo(order, done ? 'serve' : 'unserve')` (giữ nguyên lỗi `'Đơn này không ở danh sách đang làm'`).
- Sửa `src/features/orders/OrdersPage.tsx`: dòng 22–23 lấy nhãn `"Đã gộp vào đơn khác"` qua `orderPhase(o) === 'merged'`. Không sửa phần khác.
- Tạo `src/domain/orderState.test.ts`: test `orderPhase` cho đủ 6 trạng thái, kiểm tra `ORDER_ACTIONS`, và lặp qua toàn bộ cặp trạng thái × hành động với `canDo`. Không sửa test cũ (`domain.test.ts`, `table.test.ts`, `serving.test.ts`).

### File đã tạo / sửa
- Tạo mới: `src/features/pos/cartStore.test.ts`, `src/domain/orderState.ts`, `src/domain/orderState.test.ts`
- Chỉnh sửa: `src/features/pos/cartStore.ts`, `src/features/pos/OpenOrdersModal.tsx`, `src/features/pos/CartPanel.tsx`, `src/domain/order.ts`, `src/domain/table.ts`, `src/domain/serving.ts`, `src/features/orders/OrdersPage.tsx`, `docs/tasks/TASK-020-don-va-gio.md`

### Lệnh đã chạy và kết quả thật
- `npm run test` → **Đạt** (exit code 0): `Test Files 13 passed (13)`, `Tests 115 passed (115)`.
- `npm run build` (`tsc --noEmit && tsc -p worker --noEmit && vite build`) → **Hỏng** (exit code 1) ở bước `tsc --noEmit` do lỗi tại file ngoài phạm vi (thuộc `src/features/auth/` đang có tác vụ khác sửa):
  - `src/features/auth/AccountPage.tsx(4,10): error TS6133: 'GoogleButton' is declared but its value is never read.`
  - `src/features/auth/AccountPage.tsx(17,11): error TS6133: 'config' is declared but its value is never read.`
  - `src/features/auth/AccountPage.tsx(17,23): error TS6133: 'session' is declared but its value is never read.`
  - Không có lỗi TypeScript nào được báo ở các file trong phạm vi task; `tsc -p worker --noEmit` và `vite build` chưa chạy do lệnh dừng ở `tsc --noEmit`. Không đụng `src/features/auth/AccountPage.tsx` theo mục Điều cấm.

### Chưa thử
- Mở app trong trình duyệt, kiểm tra luồng mở đơn chờ → thêm món → mở đơn khác (có hỏi) và mở đơn chờ → không sửa gì → mở đơn khác (không hỏi): **chưa thử**.
- Xem trên điện thoại và đo giao diện ở khổ 360px: **chưa thử**.

### Giả định & câu hỏi còn mở
- Ở `src/domain/serving.ts`, giữ hành vi chặt theo `canDo(order, done ? 'serve' : 'unserve')` vì `WaitingModal.tsx` không gọi `markServed(id, true)` lên đơn đã `'done'`. Nếu có nhu cầu gọi lại `markServed(id, true)` một cách idempotent cho đơn `'done'` (ví dụ thao tác đồng thời giữa hai tab/bấm nhanh sau khi `busyId` vừa mở trước khi `useLiveQuery` kịp cập nhật), có thể đổi sang `!(canDo(order, 'serve') || canDo(order, 'unserve'))`.
- Ở `src/domain/table.ts` dòng 19 (`moveOrderToTable` lọc bàn đích bận bằng `o.status === 'open'`) và `src/features/orders/OrdersPage.tsx` (các chỗ `order.status === 'open'` / `!== 'cancelled'` ở `OrderDetail`) giữ nguyên vì ngoài các điểm nêu trong task.


