# TASK-015: Bán theo số kiểu Highlands (gọi số) + màn "Đang làm"

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-xhigh`). Có phần lõi (`src/db/schema.ts`, `src/domain/`):
  Opus đọc từng dòng, phải có test.

## Mục tiêu

Chủ dự án chốt 17/11/2026: quán cafe/quán ăn nay **không cố định bàn**, bán như Highlands/Starbucks:
khách gọi món → **trả tiền trước** → app **tự đánh số** (mỗi ngày từ 1) → bill in **số to** → bếp làm → **màn "Đang
làm"** liệt kê các số chưa giao, làm xong bấm **"Đã giao"**. Chế độ bàn (TASK-012/013) **giữ lại làm tùy chọn**.

## Tài liệu cần đọc

- `CLAUDE.md` (Quy tắc dữ liệu), `AGY.md`, `docs/THIET-KE.md` (mục "Dấu riêng: thẻ số")
- `src/db/schema.ts`, `src/db/hooks.ts`, `src/domain/order.ts`, `src/domain/table.ts`, `src/domain/domain.test.ts`
  (cách dựng DB trong test), `src/domain/table.test.ts`
- `src/features/pos/PosPage.tsx`, `PayModal.tsx`, `ReceiptModal.tsx`, `PrintModal.tsx`, `CartPanel.tsx`
- `src/printing/receipt.ts`, `src/printing/kitchen.ts`
- `src/features/settings/SettingsPage.tsx`, `src/features/onboarding/Onboarding.tsx`, `src/ui/navItems.test.ts`

## Thiết kế đã chốt

### 1. Dữ liệu (`schema.ts`) — chỉ thêm trường không bắt buộc, **không** đổi index, không thêm version

- `Modules.callNumber?: boolean` — bật gọi số. Không có = tắt (tiệm cũ không bị đổi gì).
- `Order.serving?: 'waiting' | 'done'` — chỉ có ở đơn bán theo số. `Order.servedAt?: number`.
- `MODULE_PRESETS.cafe` = `{ tables: false, callNumber: true, modifiers: true, stock: false, barcode: false,
  debt: false }`. `cart`, `retail` thêm `callNumber: false`.
- `BUSINESS_LABELS.cafe` = `'Quán cafe, quán ăn'`.
- Cập nhật chú thích cạnh `version(1)` (danh sách trường thêm sau).

### 2. Logic (`src/domain/order.ts` hoặc file mới `src/domain/serving.ts`)

```ts
/** Số gọi của đơn = phần số sau dấu gạch trong mã (0811-012 → 12). */
export function orderNumber(order: Pick<Order, 'code'>): number;

// payOrder thêm tham số thứ ba (không bắt buộc, chỗ gọi cũ không phải sửa):
export async function payOrder(draft, pay, opts?: { serving?: boolean }): Promise<Order>;
// opts.serving = true → đơn lưu thêm serving: 'waiting', và mọi dòng món sentQty = qty (đã báo bếp lúc thu tiền).

/** Đánh dấu đã giao / hoàn tác. Chỉ với đơn status 'paid' có serving; đơn khác → throw 'Đơn này không ở danh sách đang làm'. */
export async function markServed(orderId: string, done = true): Promise<Order>;
// done=true → serving 'done', servedAt = now; done=false → serving 'waiting', servedAt undefined. Cập nhật updatedAt.
```

- Huỷ đơn đang chờ (`cancelOrder`) giữ nguyên logic; đơn đã hủy tự ra khỏi danh sách vì lọc theo `status === 'paid'`.
- `src/db/hooks.ts`: `useWaitingOrders()` — đơn `paidAt` trong 24 giờ qua (dùng index `paidAt`), `status === 'paid'`,
  `serving === 'waiting'`, sắp theo `paidAt` tăng dần.

### 3. In ấn

- `receipt.ts`: đơn có `serving` → ngay dưới tên tiệm vẽ "thẻ số": chữ `SỐ` nhỏ và **số rất to** (~96px ở khổ 58,
  đậm, giữa), khung chữ nhật viền 3px bao quanh. Đơn không có `serving`: bill giữ y như cũ.
- `kitchen.ts`: đơn có `serving` → thay tên bàn bằng `SỐ 12` rất to. Thêm hàm xuất các dòng của **cả đơn** để in phiếu
  bếp lúc thu tiền (dùng `kitchenLines([], order.items)` từ `table.ts`, không viết lại).

### 4. Giao diện

- **Bật gọi số** khi `settings.modules.callNumber` và giỏ **không gắn bàn** (`!cart.tableId`). Có bàn thì chạy như cũ.
- `PayModal`: gọi `payOrder(..., { serving: true })` khi đang bật gọi số.
- Sau thu tiền (`PosPage` → `ReceiptModal`): tiêu đề hộp thoại `Số 12`; phía trên ảnh bill hiện **thẻ số** to
  (số 48/600 `tabular-nums`, khung viền `stone-900` bo 16, mép dưới `.bill-edge`), dòng phụ "Đưa khách giữ số này".
- `PrintModal` thêm prop không bắt buộc `followUp?: { label: string; render: () => Promise<HTMLCanvasElement> }`:
  hiện nút `btn-secondary` với nhãn đó (in Bluetooth nếu có, không thì in thường); khi `autoPrint` bật thì in bill
  xong **tự in tiếp** `followUp`. Gọi số + `settings.kitchenTicket` → `followUp = { label: 'In phiếu bếp', render:
  phiếu bếp cả đơn }`.
- **Màn "Đang làm"** — file mới `src/features/pos/WaitingModal.tsx` (dùng `Modal`):
  - Mở từ nút ở thanh trên màn bán hàng (biểu tượng `clock`, nhãn "Đang làm" trên màn rộng, huy hiệu số lượng
    `stone-900`). Khi bật gọi số, nút này thay chỗ nút bàn/đơn chờ; nếu đồng thời bật `tables` thì hiện cả hai nút.
  - Lưới thẻ số 2 cột (3 cột từ `sm`): số 40/600, dưới là món (`2 Cà phê sữa, 1 Bánh mì`, tối đa 2 dòng) và thời gian
    chờ ("8 phút", cập nhật mỗi 30 giây; quá 15 phút chữ `amber-700`). Nút `btn-primary` "Đã giao" ở mỗi thẻ.
  - Bấm "Đã giao" → `markServed(id)` → `toast('Đã giao số 12', 'ok', { label: 'Hoàn tác', run: () =>
    markServed(id, false) })`. Danh sách trống → "Không có số nào đang chờ".
- `SettingsPage`: thêm dòng vào `MODULE_INFO`: `['callNumber', 'Gọi số', 'Khách trả tiền trước, nhận số trên bill,
  làm xong gọi số']`, đặt trước dòng "Bàn". Kiểu của `MODULE_INFO` phải chấp nhận khóa không bắt buộc.
- `Onboarding`: chữ loại hình lấy từ `BUSINESS_LABELS` nên tự đổi; kiểm lại không còn chữ "có bàn" cứng ở đâu khác
  (`grep "có bàn"`).

## Phạm vi file

`src/db/schema.ts`, `src/db/hooks.ts`, `src/domain/order.ts`, `src/domain/serving.ts` (nếu tách), `src/domain/
serving.test.ts` (mới), `src/printing/receipt.ts`, `src/printing/kitchen.ts`, `src/features/pos/PosPage.tsx`,
`PayModal.tsx`, `ReceiptModal.tsx`, `PrintModal.tsx`, `WaitingModal.tsx` (mới), `src/features/settings/
SettingsPage.tsx`, `src/features/onboarding/Onboarding.tsx`, `src/ui/navItems.test.ts` (chỉ nếu kiểu đổi làm test
lỗi), mục Báo cáo của file này.

## Điều cấm

- Không thêm `this.version(2)`, không đổi index, không đổi `SCHEMA_VERSION`. Không sửa `worker/`, `migrations/`,
  `src/backup/`. Không chạy wrangler. Không cài package.
- Giao diện theo `docs/THIET-KE.md` (class `btn-primary`, `btn-secondary`, `.bottom-bar`, `card`…; không màu nhấn cho
  thẻ số; không chuyển màu, không emoji).

## Tiêu chí hoàn thành (kiểm tra được)

- [ ] `src/domain/serving.test.ts`: `orderNumber` (`1711-001`→1, `1711-012`→12); `payOrder` có/không `serving`
      (có: `serving 'waiting'`, mọi `sentQty = qty`; không: không có trường `serving`); `markServed` (giao, hoàn tác,
      đơn chưa thanh toán → lỗi, đơn không có serving → lỗi); đơn đã hủy không còn trong kết quả lọc giống
      `useWaitingOrders` (test bằng chính hàm truy vấn — tách phần truy vấn thành hàm thường `listWaitingOrders(now)`
      để test được, hook chỉ gọi lại hàm này); file sao lưu cũ (không có `callNumber`, `serving`) vẫn khôi phục được.
- [ ] Test cũ vẫn đạt; `npm run test` và `npm run build` đạt.
- [ ] Báo cáo ghi rõ việc chưa thử (máy in thật, 360px).

## Báo cáo

### Đã làm gì & danh sách file
- `src/db/schema.ts` (sửa): thêm trường không bắt buộc `Modules.callNumber?: boolean`, `Order.serving?: 'waiting' | 'done'`, `Order.servedAt?: number`; cập nhật `MODULE_PRESETS` (`cafe` bật `callNumber: true, tables: false`; `cart` và `retail` đặt `callNumber: false`), `BUSINESS_LABELS.cafe = 'Quán cafe, quán ăn'`, và chú thích cạnh `version(1)` (không thêm version, không đổi index, không đổi `SCHEMA_VERSION`).
- `src/domain/order.ts` (sửa): thêm tham số thứ ba không bắt buộc `opts?: { serving?: boolean }` cho `payOrder`; khi `opts.serving` là `true`, lưu `serving: 'waiting'` và đặt `sentQty = qty` cho toàn bộ dòng món; khi không bật, không gắn trường `serving`.
- `src/domain/serving.ts` (tạo mới): thêm `orderNumber(order)` và `markServed(orderId, done = true)` (chỉ cho đơn `status === 'paid'` có `serving`, đơn khác báo lỗi `'Đơn này không ở danh sách đang làm'`; khi `done = false` đưa `serving` về `'waiting'` và xóa `servedAt`; luôn cập nhật `updatedAt`).
- `src/db/hooks.ts` (sửa): tách hàm truy vấn `listWaitingOrders(now)` (dùng index `paidAt` lấy trong 24 giờ qua, lọc `status === 'paid' && serving === 'waiting'`, sắp theo `paidAt` tăng dần) và thêm hook `useWaitingOrders()`.
- `src/printing/receipt.ts` (sửa): thêm `callNumberBox` trong `createTicketCanvas`; khi đơn có `serving`, `renderReceipt` vẽ ngay dưới tên tiệm khung chữ nhật viền 3px gồm chữ `SỐ` nhỏ và số rất to (96px ở khổ 58, đậm, giữa). Đơn không có `serving` giữ nguyên như cũ.
- `src/printing/kitchen.ts` (sửa): khi đơn có `serving`, `renderKitchenTicket` thay tên bàn bằng `SỐ <số>` cỡ 52 đậm; thêm `renderFullKitchenTicket(order, settings)` dùng `kitchenLines([], order.items)` từ `src/domain/table.ts`.
- `src/features/pos/PayModal.tsx` (sửa): truyền `{ serving: !!settings.modules.callNumber && !draft.tableId }` vào `payOrder`.
- `src/features/pos/PrintModal.tsx` (sửa): thêm prop `top?: ReactNode` và `followUp?: { label: string; render: () => Promise<HTMLCanvasElement> }`; hiện nút `btn-secondary` theo nhãn `followUp.label` (in Bluetooth nếu hỗ trợ, không thì in thường); khi `autoPrint` là `'bluetooth'` hoặc `'system'`, in bill xong tự in tiếp `followUp` (chế độ `'system'` chờ sự kiện `afterprint`).
- `src/features/pos/ReceiptModal.tsx` (sửa): khi đơn có `serving`, truyền thẻ số (số 48/600 `tabular-nums`, khung viền `stone-900` bo 16, mép dưới `.bill-edge`, dòng phụ `"Đưa khách giữ số này"`) vào `top` của `PrintModal`; nếu bật thêm `settings.kitchenTicket`, truyền `followUp` `"In phiếu bếp"` bằng `renderFullKitchenTicket`.
- `src/features/pos/WaitingModal.tsx` (tạo mới): màn "Đang làm" dùng `Modal` (`wide`), lưới 2 cột (3 cột từ `sm`), mỗi thẻ hiện số 40/600 `tabular-nums`, tối đa 2 dòng món, thời gian chờ cập nhật mỗi 30 giây (quá 15 phút đổi màu `amber-700`), nút `btn-primary` `"Đã giao"` gọi `markServed` kèm `toast` hoàn tác; danh sách trống hiện `"Không có số nào đang chờ"`.
- `src/features/pos/PosPage.tsx` (sửa): thêm nút `"Đang làm"` (biểu tượng `clock`, huy hiệu `stone-900` đếm `waitingOrders.length`) khi bật `callNumber`; ẩn nút bàn/đơn chờ trừ khi bật `tables` (bật cả hai thì hiện cả hai nút); đặt tiêu đề `ReceiptModal` là `Số <số>` cho đơn gọi số.
- `src/features/settings/SettingsPage.tsx` (sửa): thêm `['callNumber', 'Gọi số', 'Khách trả tiền trước, nhận số trên bill, làm xong gọi số']` trước dòng `"Bàn"` trong `MODULE_INFO`; ép kiểu boolean `!!s.modules[key]` cho `Toggle` để tương thích khóa không bắt buộc.
- `src/features/onboarding/Onboarding.tsx` (sửa): đổi mô tả `HINTS.cafe` sang luồng trả tiền trước, gọi số trên bill, màn Đang làm (bỏ chữ `"Có bàn"`). Kiểm tra các file giao diện trong `src/` bằng đọc file (không dùng shell `grep`) không thấy chỗ nào khác còn `"có bàn"` ngoài `schema.ts` và `Onboarding.tsx` đã sửa.
- `src/domain/serving.test.ts` (tạo mới): kiểm tra `MODULE_PRESETS`/`BUSINESS_LABELS`, `orderNumber`, `payOrder` có/không `serving` (và `kitchenLines([], order.items)`), `markServed` (giao, hoàn tác, lỗi với đơn mở/không có `serving`/đã hủy/không tồn tại), `listWaitingOrders` (lọc 24h, sắp xếp `paidAt` tăng dần, loại đơn đã giao và đơn đã hủy), và khôi phục file sao lưu cũ không có `callNumber`, `serving`, `servedAt`.

### Lệnh đã chạy và kết quả thật
- `npm run test`: **Đạt** — 10 test files passed (10), 99 tests passed (99) (chạy sau lần sửa code cuối cùng).
- `npm run build`: **Đạt** — `tsc --noEmit && tsc -p worker --noEmit && vite build` thoát mã 0, build xong ra `dist/` (chạy sau lần sửa code cuối cùng).

### Việc chưa thử
- Chưa mở app chạy thử trên trình duyệt thật (kiểm tra thao tác UI, `ReceiptModal`, `WaitingModal`, toast hoàn tác, `SettingsPage`, `Onboarding`).
- Chưa đo hiển thị thực tế ở bề rộng `360px` và các màn hình điện thoại thật.
- Chưa thử in bill / phiếu bếp ra máy in nhiệt Bluetooth thật hoặc hộp thoại in hệ điều hành (`autoPrint` `'bluetooth'` và `'system'` nối `followUp`).

### Câu hỏi mở & giả định / ghi chú thêm
- `src/db/seed.ts` (nằm ngoài Phạm vi file nên không sửa) vẫn tạo sẵn 8 bàn mẫu khi `type === 'cafe'`; không ảnh hưởng khi `tables: false` và có sẵn bàn nếu chủ quán bật lại chế độ bàn trong Cài đặt.
- `PrintModal` với `autoPrint === 'system'` và `followUp`: dùng sự kiện `afterprint` để nối lệnh in phiếu bếp sau khi hộp thoại in hóa đơn đóng lại (giả định trình duyệt phát `afterprint` đúng chuẩn; chưa kiểm chứng thực tế trên máy in/trình duyệt).
- Trong `WaitingModal`, điều kiện "quá 15 phút" áp dụng khi số phút làm tròn xuống `> 15` (tức từ `16 phút` trở lên chữ đổi sang `amber-700`) để khớp với con số hiển thị trên thẻ.
