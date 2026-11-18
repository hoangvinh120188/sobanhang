# Kế hoạch: Màn hình làm món (chốt 18/11/2026)

Bài toán: xe bánh mì, quán cafe có 1 người lên đơn, 1–2 người làm. Đơn lên ở máy bán hàng thì máy người làm tự hiện ra,
làm xong bấm "Xong" thì máy bán hàng biết để gọi khách.

## Quyết định của chủ dự án

- Chỉ tiệm **có gói sao lưu đám mây còn hạn** mới dùng được (đang dùng thử 30 ngày cũng tính là còn hạn; đổi ở một chỗ
  là `isActive` trong `worker/sub.ts` nếu chủ dự án muốn khác).
- Đơn chạy sang máy làm món **khi thanh toán** hoặc **khi bấm "Gửi bếp"**. Không gửi lúc đang chọn món.
- Máy làm món **được bấm "Xong"**. Máy bán hàng nhận được thì tự chuyển đơn sang "đã xong" và báo gọi số.
- Không làm Bluetooth / Wi‑Fi nội bộ (trình duyệt không cho). Chuyển đơn qua máy chủ Cloudflare đang có, cần 4G hoặc
  Wi‑Fi (một máy phát Wi‑Fi cho máy kia là đủ). Mất mạng thì vẫn in phiếu bếp như cũ.
- **Đây không phải đồng bộ dữ liệu.** Sổ sách, kho, nợ vẫn chỉ ở máy bán hàng. Máy làm món chỉ nhận "phiếu" gồm tên
  món, số lượng, size/topping, ghi chú; **không có giá tiền, không có doanh thu**.

## Các máy và vai trò

- **Máy bán hàng** (máy chính): đã đăng nhập Google, gói còn hạn, bật "Màn hình làm món" trong Cài đặt.
- **Máy làm món**: quét mã QR từ máy bán hàng, nhập tên người làm. Không đăng nhập Google, không mã PIN, không thiết
  lập tiệm. Máy đã thiết lập tiệm thì **không** được biến thành máy làm món (tránh nhầm, mất dữ liệu).
- Tối đa **5 máy làm món** mỗi tiệm. Chủ tiệm xem danh sách và **gỡ** được từng máy.

## Cách chạy (cho người viết code)

```
Máy bán hàng ──WebSocket──▶ Worker /api/kitchen/ws ──▶ Durable Object "KitchenRoom" (mỗi tiệm một phòng)
Máy làm món  ──WebSocket──▶          (kiểm quyền)    ──▶ cùng phòng, nhận phiếu, bấm Tôi làm / Xong
```

- Durable Object `KitchenRoom` loại SQLite (gói miễn phí của Cloudflare dùng được), dùng **WebSocket Hibernation**
  (`ctx.acceptWebSocket`) để lúc không có đơn thì không tốn tiền. Phòng = `idFromName(userId)`.
- Phòng giữ danh sách phiếu trong `ctx.storage` (một khoá `tickets`, tối đa 300 phiếu, bỏ phiếu cũ quá 24 giờ).
- Mọi luật đổi trạng thái phiếu là **hàm thuần** `applyKitchen` trong `worker/kitchenRoom.ts`, có test. Lớp Durable
  Object chỉ nhận tin, gọi hàm, lưu, phát lại cho mọi máy.

### Phiếu

```ts
interface KitchenLine { name: string; qty: number; modifiers: string[]; note?: string } // qty âm = huỷ bớt
interface KitchenTicket {
  id: string;        // UUID máy bán hàng tạo; gửi lại cùng id thì bỏ qua (không trùng)
  orderId: string;
  code: string;      // mã đơn, vd 1811-012
  label: string;     // "Số 12" | "Bàn 3" | "Mang đi"
  lines: KitchenLine[];
  createdAt: number; // giờ máy bán hàng
  status: 'new' | 'doing' | 'done' | 'cancelled';
  doingById?: string; doingBy?: string;   // máy đang làm (id, tên)
  doneAt?: number; doneBy?: string;
}
```

### Tin nhắn

Máy gửi lên (JSON):
- Máy bán hàng: `{t:'add', ticket}` (ticket chưa có `status`/`doing*`/`done*`), `{t:'cancelOrder', orderId}`,
  `{t:'served', orderId}` (chủ tiệm tự bấm "Đã giao" ở máy bán hàng).
- Máy làm món: `{t:'claim', id}`, `{t:'unclaim', id}`, `{t:'done', id}`, `{t:'undo', id}`.

Phòng gửi xuống: `{t:'state', tickets, now}` ngay khi nối; `{t:'ticket', ticket}` mỗi lần một phiếu đổi;
`{t:'error', code, msg}` khi bị từ chối. Lỗi về quyền (`auth`, `expired`, `locked`, `revoked`) thì gửi `error` rồi
đóng với mã `4001`.

### Luật phiếu (`applyKitchen`)

```
new ──claim──▶ doing(máy A) ──done──▶ done ──undo (≤10 phút, máy nào cũng được)──▶ doing(máy bấm)
new ──done──▶ done                    doing(A) ──unclaim (chỉ A)──▶ new
new | doing ──cancelOrder──▶ cancelled          new | doing ──served──▶ done (doneBy "Máy bán hàng")
```
- `add`, `cancelOrder`, `served` chỉ máy bán hàng; `claim`, `unclaim`, `done`, `undo` chỉ máy làm món.
- Máy B bấm `claim` hoặc `done` phiếu đang do máy A làm → từ chối, báo "A đang làm". Phòng chạy một luồng nên hai
  người bấm cùng lúc thì người đến trước được.
- `add` trùng `id` → bỏ qua, không lỗi. `lines` rỗng → từ chối.

### Đăng nhập vào phòng

- Trình duyệt không gắn được header vào WebSocket, nên mã đăng nhập đi trong `Sec-WebSocket-Protocol`:
  `['sbh', 'm.<phiên đăng nhập>']` (máy bán hàng) hoặc `['sbh', 'k.<mã máy làm món>']`. Worker trả lại giao thức `sbh`.
- **Mã máy làm món ký bằng khoá khác** với phiên đăng nhập (khoá HMAC lấy từ `SESSION_SECRET + ':kitchen'`), nên mã
  máy làm món **không dùng được** cho các API khác (sao lưu, tài khoản), và ngược lại. Có test.
- Mỗi lần nối, Worker kiểm: chữ ký đúng, máy chưa bị gỡ, tài khoản không bị khoá, gói còn hạn. Sai thì vẫn nhận nối
  rồi gửi `error` + đóng `4001` để máy hiện đúng lý do.
- Worker chuyển tiếp vào phòng kèm header nội bộ `x-kitchen-role`, `x-kitchen-device`, `x-kitchen-name`. Phòng chỉ tin
  các header này (từ ngoài không gọi thẳng phòng được).

### Ghép máy

- `POST /api/kitchen/pair` (máy bán hàng, cần gói còn hạn) `{shopName}` → `{code, expiresAt}`: mã 6 ký tự (bảng chữ
  như `newPayCode`), sống **10 phút**, dùng **một lần**.
- QR chứa `https://<web app>/#/lam-mon/vao?ma=<code>`.
- `POST /api/kitchen/join` (không cần đăng nhập) `{code, name}` → `{token, deviceId, name, shopName}`. Mã sai / hết hạn
  / đã dùng → 400 "Mã không đúng hoặc đã hết hạn". Đủ 5 máy → 400 "Tiệm đã có đủ 5 máy làm món, hãy gỡ bớt máy cũ".
- `GET /api/kitchen/devices`, `POST /api/kitchen/devices/remove {id}` (máy bán hàng): gỡ máy thì ghi `revoked_at` và
  báo phòng đóng các kết nối của máy đó.
- Xoá tài khoản (`wipeAccount`, quản trị xoá, chuyển tài khoản) phải xoá / chuyển cả các bảng mới.

D1 thêm `migrations/0004_kitchen.sql`:
```sql
CREATE TABLE kitchen_pairings (code TEXT PRIMARY KEY, user_id TEXT NOT NULL, shop_name TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, used_at INTEGER NOT NULL DEFAULT 0);
CREATE TABLE kitchen_devices (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL,
  shop_name TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, last_seen_at INTEGER NOT NULL DEFAULT 0,
  revoked_at INTEGER NOT NULL DEFAULT 0);
CREATE INDEX kitchen_devices_user ON kitchen_devices (user_id);
```

`wrangler.jsonc` thêm:
```jsonc
"durable_objects": { "bindings": [{ "name": "KITCHEN", "class_name": "KitchenRoom" }] },
"migrations": [{ "tag": "v1", "new_sqlite_classes": ["KitchenRoom"] }]
```

## Máy bán hàng (app)

- `settings.kitchenScreen?: boolean` (trường không bắt buộc, không vào index → không cần version mới, thêm vào ghi chú
  ở `schema.ts` dòng ~227).
- Cài đặt có mục **"Màn hình làm món"**: chưa có gói → nói cần gói đám mây, dẫn sang trang Tài khoản. Có gói → công
  tắc bật/tắt, nút "Thêm máy làm món" (hiện QR + mã chữ to + đếm ngược 10 phút), danh sách máy kèm "Gỡ".
- Khi bật: giữ kết nối tới phòng; mất mạng tự nối lại (1 giây, tăng dần tới 30 giây; nối ngay khi có mạng lại hoặc
  mở lại app). Tin chưa gửi được nằm trong **hàng chờ** ở localStorage `sbh.kitchenOutbox` (bỏ tin cũ quá 12 giờ),
  có mạng thì gửi lần lượt. Gửi lại không sợ trùng vì phiếu có `id`.
- Gửi phiếu:
  - Sau `sendToKitchen` thành công: phiếu từ `lines` trả về (rỗng thì thôi).
  - Sau `payOrder` thành công: phiếu từ `kitchenLines(món đã lưu trước khi thanh toán, order.items)`; đơn mới thì món
    trước là rỗng nên gửi đủ, đơn bàn đã gửi bếp thì chỉ gửi phần chưa gửi.
  - Sau `cancelOrder`: `cancelOrder`. Sau khi chủ tiệm bấm "Đã giao" (`markServed`): `served`.
- Nhận `done`: nếu đơn đang `serving: 'waiting'` và mọi phiếu của đơn đó đã `done` → `markServed(orderId)`. Phiếu đổi
  sang `done` **lúc đang nối** thì kêu "ting", rung, báo "Số 12 đã xong". Lúc mới nối lại (`state`) thì chỉ cập nhật,
  không kêu.
- Màn bán hàng có chấm nhỏ "Bếp: đã nối / mất nối" khi tính năng bật.

## Máy làm món (app)

- `entryStage` thêm bước `kitchen`: máy chưa thiết lập tiệm mà có mã máy làm món (`sbh.kitchen` trong localStorage) →
  chỉ vào màn làm món.
- Trang `#/lam-mon/vao?ma=…` mở được ở mọi bước: ô mã (tự điền từ QR), ô "Tên người làm", nút "Vào làm món".
- Trang `#/lam-mon`: tên tiệm, tên máy, chấm nối mạng. Hai thẻ "Cần làm (n)" và "Đã xong".
  - Mỗi phiếu: nhãn to ("Số 12" / "Bàn 3"), mấy phút trước, từng dòng "2 x Bánh mì thịt" chữ to, size/topping, ghi
    chú nổi bật. Dòng huỷ bớt màu đỏ gạch ngang.
  - Phiếu mới: "Tôi làm" + "Xong". Mình đang làm: "Xong" to + "Bỏ". Người khác đang làm: "Tuấn đang làm", không có nút.
  - "Đã xong": 20 phiếu gần nhất, "Làm lại" trong 10 phút.
  - Phiếu bị huỷ: mờ, chữ "Khách huỷ", nút "Đã biết" (ẩn trên máy này).
- Phiếu mới đến: kêu + rung. Giữ màn hình sáng (Wake Lock). Mất mạng: dải báo "Mất mạng, đang nối lại…".
- Gói hết hạn: màn báo "Tiệm đã hết hạn gói đám mây, báo chủ tiệm gia hạn". Bị gỡ: "Máy này đã bị gỡ khỏi tiệm" + nút
  "Vào lại bằng mã mới". Menu "Thoát chế độ làm món" (hỏi xác nhận).

## Các đợt làm

1. **TASK-029 máy chủ** (Hydrogen xhigh, phần lõi): D1 0004, mã máy làm món, ghép máy, danh sách/gỡ máy, Worker
   `/api/kitchen/ws`, Durable Object + `applyKitchen`, test.
2. **TASK-030 máy bán hàng** (Hydrogen xhigh): kết nối + hàng chờ, gửi phiếu khi thanh toán / gửi bếp / huỷ / đã giao,
   nhận "Xong", mục Cài đặt + QR.
3. **TASK-031 máy làm món** (Hydrogen high): bước `kitchen`, trang vào bằng mã, màn làm món.
4. Opus nghiệm thu: `npm run dev:cloud`, mở 3 cửa sổ khổ điện thoại (1 bán, 2 làm), thử bấm cùng lúc, tắt mạng một
   máy, gỡ máy, gói hết hạn.

Phát hành: lần đầu có Durable Object nên `npm run deploy` tự tạo lớp `KitchenRoom`; trước đó vẫn phải
`npx wrangler d1 migrations apply so-ban-hang --remote` cho bảng 0004. Chỉ làm khi chủ dự án bảo.

## Chưa thử được / giới hạn

- iPhone: màn làm món chỉ nhận đơn khi app đang mở trên màn hình (iPhone tắt kết nối khi app chạy nền).
- Máy làm món bấm "Làm lại" sau khi máy bán hàng đã chuyển đơn sang đã xong thì máy bán hàng **không** tự lùi lại;
  chủ tiệm lùi tay nếu cần.
- Chi phí: gói miễn phí Cloudflare đủ giai đoạn đầu; nhiều tiệm thì có thể cần gói 5 USD/tháng.
