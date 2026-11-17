# TASK-012: Phần lõi quản lý bàn: chuyển, gộp, tách đơn, báo bếp

- **Giao cho:** Sonnet (phần lõi: `src/db/schema.ts`, `src/domain/`)

## Mục tiêu

Chủ dự án chốt 17/11/2026 (Đợt 5): quán có bàn cần **chuyển bàn, gộp bàn, tách hóa đơn, khu vực + giờ vào bàn,
in phiếu cho bếp**, và **tự in hóa đơn khi thu tiền**. Task này chỉ làm phần dữ liệu + logic + test. Giao diện làm ở
TASK-013 (sẽ gọi đúng các hàm dưới đây, nên giữ đúng tên và kiểu).

## Tài liệu cần đọc

- `CLAUDE.md` (Quy tắc dữ liệu)
- `src/db/schema.ts`, `src/domain/order.ts`, `src/domain/util.ts`, `src/domain/domain.test.ts` (cách test đang dựng
  DB), `src/features/pos/cartStore.ts`, `src/backup/` (để chắc file sao lưu cũ vẫn khôi phục được)

## Thiết kế đã chốt

### 1. Kiểu dữ liệu (`schema.ts`) — chỉ thêm trường **không bắt buộc**, không đổi index

Không đổi index nên **không** thêm `this.version(2)`, không tăng `SCHEMA_VERSION` (Dexie lưu nguyên object; bản ghi
cũ thiếu trường mới là hợp lệ). Ghi một dòng chú thích ngắn cạnh `version(1)` nói điều này.

- `DiningTable.area?: string` — khu vực ("Trong nhà", "Sân"...). Trống = không có khu vực.
- `OrderItem.sentQty?: number` — số lượng món này đã báo bếp. Không có = 0.
- `Order.mergedInto?: string` — id đơn nhận khi đơn này bị gộp đi.
- `Settings.autoPrint?: 'off' | 'bluetooth' | 'system'` — tự in khi thu tiền. Không có = `'off'`.
- `Settings.kitchenTicket?: boolean` — bật nút "Báo bếp". Không có = false.

### 2. File mới `src/domain/table.ts`

Mọi hàm ghi DB chạy trong **một** transaction `db.orders` (và `db.diningTables` nếu đọc bàn). Chỉ làm với đơn
`status === 'open'`; đơn khác → `throw new Error('Đơn này đã đóng')`. Đơn chờ chưa trừ kho, chưa ghi nợ, nên các
hàm này **không** đụng kho/nợ. Luôn cập nhật `updatedAt`, tính lại tổng bằng `calcTotals`.

```ts
/** Chuyển đơn sang bàn khác. Bàn đích đang có đơn mở → throw 'Bàn này đang có khách, hãy dùng Gộp bàn'. */
export async function moveOrderToTable(orderId: string, table: { id: string; name: string }): Promise<Order>;

/** Gộp các đơn nguồn vào đơn đích. Trả đơn đích sau khi gộp. */
export async function mergeOrders(targetId: string, sourceIds: string[]): Promise<Order>;

/** Tách một phần món ra đơn mở mới cùng bàn (cùng tableId/tableName, customer). Trả { rest, part }. */
export async function splitOrder(orderId: string, picks: { itemId: string; qty: number }[]): Promise<{ rest: Order; part: Order }>;

/** Dòng phiếu bếp: qty > 0 là gọi thêm, qty < 0 là bớt/hủy. Hàm thuần, không đụng DB. */
export interface KitchenLine { name: string; qty: number; modifiers: string[]; note?: string }
export function kitchenLines(prev: OrderItem[], next: OrderItem[]): KitchenLine[];

/** Lưu đơn (như saveOpenOrder) và đánh dấu đã báo bếp: trả đơn đã lưu + các dòng cần in. */
export async function sendToKitchen(draft: OrderDraft): Promise<{ order: Order; lines: KitchenLine[] }>;
```

Chi tiết:

- **mergeOrders**: `sourceIds` rỗng, chứa `targetId`, hoặc trùng → throw. Món nguồn nối vào cuối đơn đích (giữ
  nguyên `id`, `sentQty` của từng dòng; không gộp dòng trùng món). `discount` đích = tổng discount các đơn (rồi
  `calcTotals` tự chặn). `note` nối bằng `' · '` nếu có. Đơn nguồn: `status: 'cancelled'`, `cancelledAt`,
  `mergedInto: targetId`, `items` giữ nguyên để còn dấu vết. Đơn đích giữ bàn của nó.
- **splitOrder**: `qty` của mỗi pick là số nguyên 1..qty của dòng; itemId lạ, qty sai → throw. Tách hết sạch mọi món
  → throw `'Phải chừa lại ít nhất một món'`. Dòng tách một phần: đơn cũ giữ `qty - pick`, đơn mới có dòng mới
  (`uid()` mới) với `qty = pick`. `sentQty` chia theo: phần mới `min(sent, pick)`, phần cũ `max(0, sent - pick)`
  (tức coi món tách là món đã báo bếp trước). Giảm giá ở lại đơn cũ (`calcTotals` chặn nếu vượt). Đơn mới lấy mã
  mới bằng cách sinh mã như `nextCode` trong `order.ts` (export hàm đó ra hoặc tách sang `util`, đừng chép code).
- **kitchenLines(prev, next)**: so theo `item.id`. Với mỗi dòng của `next`: `sent = item.sentQty ?? 0` lấy từ
  **dòng cùng id trong prev** (dòng mới chưa có trong prev → sent = 0); `diff = next.qty - sent`, khác 0 thì ra một
  dòng. Dòng có trong `prev` với `sentQty > 0` mà không còn trong `next` → dòng `qty = -sentQty`. Thứ tự: theo thứ
  tự `next`, dòng bị xóa ở cuối. `modifiers` là tên, `note` lấy từ dòng.
  - Lưu ý: `prev` là đơn đang nằm trong DB (đã có `sentQty` đúng), `next` là giỏ hàng (có thể mang `sentQty` cũ copy
    từ lúc load). Chỉ tin `sentQty` của `prev`.
- **sendToKitchen(draft)**: trong một transaction: đọc đơn cũ nếu `draft.id` (không có → `prev = []`), tính
  `kitchenLines(prev, draft.items)`, đặt `sentQty = qty` cho mọi dòng, lưu như `saveOpenOrder` (dùng chung
  `buildOrder`). Không có dòng nào cần báo vẫn lưu và trả `lines: []`.

### 3. `payOrder` / `saveOpenOrder`

Không đổi hành vi. `sentQty` đi theo `items` nên tự được lưu. Kiểm lại `cartStore.load` giữ nguyên `sentQty` (đang
copy object nên chắc là giữ — chỉ sửa nếu không).

## Phạm vi file

- `src/db/schema.ts`, `src/domain/table.ts` (mới), `src/domain/order.ts` (chỉ để export/dùng chung `nextCode`,
  `buildOrder`), `src/domain/util.ts` nếu cần, `src/domain/table.test.ts` (mới), `src/features/pos/cartStore.ts` (chỉ
  nếu cần cho `sentQty`), mục Báo cáo của file này.
- Không sửa giao diện khác.

## Điều cấm

- Không chạy `wrangler`, không đụng `worker/`, `migrations/`, Cloudflare. Không cài package. Không git commit.

## Tiêu chí hoàn thành (kiểm tra được)

- [ ] `src/domain/table.test.ts` có test cho: chuyển bàn (được / bàn đích có khách / đơn đã đóng), gộp (món, giảm
      giá, nguồn thành cancelled + mergedInto, lỗi khi trùng id), tách (một phần dòng, cả dòng, chia `sentQty`, mã đơn
      mới, chặn tách hết, qty sai), `kitchenLines` (món mới, gọi thêm, bớt, xóa dòng đã báo, dòng chưa báo bị xóa thì
      không in), `sendToKitchen` (lần đầu, lần hai chỉ in phần thêm).
- [ ] Test có sẵn vẫn đạt; thêm 1 test: file sao lưu không có các trường mới vẫn khôi phục được (nếu `src/backup` đã
      có test khôi phục thì thêm vào đó).
- [ ] `npm run test` và `npm run build` đạt (chạy trong PowerShell ở `E:\AI_Graphic\quanly_shop`).

## Báo cáo

Đã làm: thêm trường không bắt buộc vào `schema.ts` (không đổi index/version, có chú thích cạnh version(1)); export
`nextCode`, `buildOrder` trong `order.ts`; viết `src/domain/table.ts` và `src/domain/table.test.ts`. `cartStore.load`
đã giữ nguyên `items` nên không sửa. Kết quả: `npm run test` 9 file, 91 test đạt; `npm run build` đạt.
Quyết định ngoài đề: bàn đích "có khách" tính theo đơn `open` khác đơn đang chuyển cùng `tableId`; tách cả dòng thì
dòng ở đơn mới giữ nguyên `id`; test sao lưu cũ đặt trong table.test.ts (không có test khôi phục riêng ở src/backup).
