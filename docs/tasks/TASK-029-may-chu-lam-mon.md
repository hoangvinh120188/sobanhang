# TASK-029: Máy chủ cho màn hình làm món

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-xhigh`): phần lõi máy chủ

## Mục tiêu

Làm phần máy chủ để máy bán hàng gửi phiếu sang máy làm món qua WebSocket, máy làm món bấm Tôi làm / Xong. Đặc tả
đầy đủ ở `docs/KE-HOACH-MAN-HINH-LAM-MON.md` (đọc hết, làm **đúng** tên, kiểu, tin nhắn, luật trong đó). Đợt này
chỉ làm máy chủ, không đụng `src/`.

## Tài liệu cần đọc

- `CLAUDE.md`, `AGY.md`, `docs/KE-HOACH-MAN-HINH-LAM-MON.md`
- `worker/index.ts` (cách `requireUser`, `HttpError`, `json`, route, `wipeAccount`, `adminDelete`, `adminTransfer`)
- `worker/auth.ts` (`signSession`, `verifySession`), `worker/sub.ts` (`isActive`, `newPayCode`)
- `worker/worker.test.ts` (cách test với `getPlatformProxy` + D1 cục bộ), `migrations/*.sql`, `wrangler.jsonc`

## Việc cần làm

1. `migrations/0004_kitchen.sql`: đúng như trong kế hoạch.
2. `wrangler.jsonc`: thêm `durable_objects` và `migrations` (Durable Object) như kế hoạch. Không sửa gì khác.
3. `worker/auth.ts`: `signKitchenToken(userId, deviceId, secret, now?)` và `verifyKitchenToken(token, secret, now?)
   → {uid, did} | null`. Ký HMAC bằng khoá lấy từ `secret + ':kitchen'`, sống 365 ngày, cùng dạng
   "<nội dung>.<chữ ký>" như phiên. **Không** sửa hành vi `signSession` / `verifySession`.
4. `worker/kitchenRoom.ts` (mới):
   - Kiểu `KitchenLine`, `KitchenTicket`, `KitchenActor = {role: 'main' | 'kitchen', deviceId: string, name: string}`,
     kiểu tin nhắn lên/xuống, đúng kế hoạch.
   - Hàm thuần `applyKitchen(tickets: KitchenTicket[], msg: unknown, actor, now): {tickets, changed?: KitchenTicket[],
     error?: string}`: kiểm tra hình dạng `msg` (tin sai dạng → `error`), áp đúng luật phiếu trong kế hoạch, bỏ phiếu
     `createdAt` cũ quá 24 giờ, giữ tối đa 300 phiếu (bỏ cũ nhất). Không đụng `tickets` gốc (trả mảng mới).
     Giới hạn: `lines` 1–50 dòng, chuỗi tên/ghi chú cắt còn 200 ký tự, `qty` là số nguyên khác 0.
   - Lớp `KitchenRoom` (Durable Object, `DurableObject` từ `cloudflare:workers`):
     - `fetch`: nếu path `/kick` → đóng các socket có `deviceId` trong `?device=` (mã 4001, lý do `revoked`).
       Còn lại là nâng cấp WebSocket: đọc `x-kitchen-role/device/name`, `new WebSocketPair()`,
       `this.ctx.acceptWebSocket(server)`, `server.serializeAttachment(actor)`, gửi ngay `{t:'state', tickets, now}`,
       trả `101` kèm header `Sec-WebSocket-Protocol: sbh`.
     - `webSocketMessage`: parse JSON (lỗi → gửi `error`), lấy actor từ `deserializeAttachment()`, gọi `applyKitchen`,
       lưu `ctx.storage.put('tickets', …)`, phát `{t:'ticket', ticket}` cho **mọi** socket (`ctx.getWebSockets()`)
       với từng phiếu đổi; `error` chỉ gửi lại máy vừa gửi.
     - `webSocketClose` / `webSocketError`: đóng gọn, không ném lỗi.
5. `worker/index.ts`:
   - `Env` thêm `KITCHEN: DurableObjectNamespace`. `export { KitchenRoom } from './kitchenRoom'`.
   - `POST /api/kitchen/pair`, `POST /api/kitchen/join`, `GET /api/kitchen/devices`,
     `POST /api/kitchen/devices/remove`, `GET /api/kitchen/ws` đúng kế hoạch. Pair / devices / remove cần
     `requireUser`; pair còn cần gói còn hạn (`isActive`) → nếu hết hạn 402 "Cần gói sao lưu đám mây còn hạn".
     Mỗi tiệm tối đa 5 mã ghép còn sống; `name` khi join cắt khoảng trắng, 1–30 ký tự.
   - `/api/kitchen/ws`: không có header `Upgrade: websocket` → 426. Lấy mã từ `Sec-WebSocket-Protocol` (`m.` = phiên
     máy bán hàng qua `verifySession`, `k.` = máy làm món qua `verifyKitchenToken` + kiểm `kitchen_devices` chưa gỡ,
     đúng `user_id`). Kiểm tài khoản tồn tại, không khoá, gói còn hạn. Hợp lệ → cập nhật `last_seen_at` (máy làm
     món) rồi chuyển tiếp `env.KITCHEN.get(env.KITCHEN.idFromName(uid)).fetch(...)` với 3 header nội bộ (tên máy bán
     hàng là "Máy bán hàng", deviceId `main`). Không hợp lệ → tự tạo `WebSocketPair`, `accept()`, gửi
     `{t:'error', code, msg}` (`auth` | `expired` | `locked` | `revoked`), `close(4001, code)`, trả 101.
   - Gỡ máy: ghi `revoked_at`, gọi phòng `/kick?device=<id>`. Chỉ gỡ được máy của chính mình (máy người khác → 404).
   - `wipeAccount`, `adminDelete`: xoá cả dòng `kitchen_pairings`, `kitchen_devices` của người đó.
     `adminTransfer`: chuyển `user_id` của `kitchen_devices` sang người nhận (xem code hiện có làm gì với `backups`).
   - Header nội bộ `x-kitchen-*` từ request ngoài phải bị **bỏ qua** (chỉ Worker tự đặt khi gọi phòng).
6. `worker/worker.test.ts` thêm test (phần lõi, bắt buộc):
   - `applyKitchen`: đủ các nhánh luật trong kế hoạch: add trùng id, add sai quyền, claim/unclaim/done/undo đúng và sai
     máy, undo quá 10 phút, cancelOrder, served, bỏ phiếu > 24 giờ, giới hạn 300, tin sai dạng.
   - Mã máy làm món: ký/kiểm đúng; hết hạn → null; **mã máy làm món không qua được `verifySession` và phiên không
     qua được `verifyKitchenToken`**; gọi `GET /api/backups` bằng mã máy làm món → 401.
   - Ghép máy qua `worker.fetch`: pair khi gói hết hạn → 402; join đúng → có token; join lần 2 cùng mã → 400; mã quá
     10 phút → 400; máy thứ 6 → 400; devices chỉ thấy máy của mình; remove máy người khác → 404.
   - `/api/kitchen/ws` không có Upgrade → 426. Phần chuyển tiếp vào Durable Object: dùng `KITCHEN` giả (object có
     `idFromName`, `get` trả stub ghi lại request) để kiểm header nội bộ và mã sai → không gọi stub.
   - `getPlatformProxy` có thể không chạy được Durable Object trong cùng file; **không** viết test cần phòng thật.
     Các test cũ phải vẫn qua.

## Phạm vi file

- `migrations/0004_kitchen.sql` (mới), `wrangler.jsonc`
- `worker/auth.ts`, `worker/kitchenRoom.ts` (mới), `worker/index.ts`, `worker/worker.test.ts`
- `docs/tasks/TASK-029-may-chu-lam-mon.md` (mục Báo cáo)

## Điều cấm

- Không sửa file ngoài phạm vi, không đụng `src/`. Không cài package.
- **Không chạy wrangler** dưới mọi dạng (không `npm run dev:cloud`, không `npm run deploy`, không migrations apply).
- Không đổi migration cũ 0001–0003.

## Tiêu chí hoàn thành (kiểm tra được)

- [x] `npm run test` đạt, có các test mới nêu ở mục 6.
- [x] `npm run build` đạt (kể cả `tsc -p worker`).
- [x] Mã máy làm món và phiên đăng nhập không dùng lẫn được (có test).
- [x] Báo cáo ghi rõ test nào mới, giả định nào đã đặt.

## Báo cáo

### Đã làm & phạm vi file
- [migrations/0004_kitchen.sql](file:///E:/AI_Graphic/quanly_shop/migrations/0004_kitchen.sql) (mới): tạo bảng `kitchen_pairings`, `kitchen_devices` và chỉ mục `kitchen_devices_user` đúng theo `docs/KE-HOACH-MAN-HINH-LAM-MON.md`.
- [wrangler.jsonc](file:///E:/AI_Graphic/quanly_shop/wrangler.jsonc): thêm `durable_objects` (`KITCHEN` → `KitchenRoom`) và `migrations` (`tag: "v1"`, `new_sqlite_classes: ["KitchenRoom"]`). Không sửa cấu hình khác.
- [worker/auth.ts](file:///E:/AI_Graphic/quanly_shop/worker/auth.ts): thêm `signKitchenToken(userId, deviceId, secret, now?)` và `verifyKitchenToken(token, secret, now?) → { uid, did } | null`, ký HMAC bằng khoá `secret + ':kitchen'`, thời hạn 365 ngày; giữ nguyên hành vi `signSession` / `verifySession`.
- [worker/kitchenRoom.ts](file:///E:/AI_Graphic/quanly_shop/worker/kitchenRoom.ts) (mới):
  - Khai báo `KitchenLine`, `KitchenTicket`, `KitchenActor`, `KitchenTicketInput`, `KitchenClientMsg`, `KitchenServerMsg`.
  - Hàm thuần `applyKitchen(tickets, msg, actor, now)` kiểm tra hình dạng tin nhắn, giới hạn 1–50 dòng, cắt chuỗi tối đa 200 ký tự, `qty` nguyên khác 0, đầy đủ luật chuyển trạng thái (`add`, `claim`, `unclaim`, `done`, `undo` ≤ 10 phút, `cancelOrder`, `served`), lọc bỏ phiếu `createdAt` quá 24 giờ và giữ tối đa 300 phiếu (bỏ cũ nhất), không mutate mảng gốc.
  - Lớp `KitchenRoom extends DurableObject<unknown>`: xử lý `/kick?device=`, nâng cấp WebSocket Hibernation (`acceptWebSocket`, `serializeAttachment`, gửi `state`, trả `101` kèm `Sec-WebSocket-Protocol: sbh`), `webSocketMessage` lưu `tickets` vào `ctx.storage` và broadcast `ticket` cho mọi socket (riêng `error` chỉ gửi lại máy gửi), `webSocketClose` / `webSocketError` đóng gọn không ném lỗi.
- [worker/index.ts](file:///E:/AI_Graphic/quanly_shop/worker/index.ts):
  - Thêm `KITCHEN: DurableObjectNamespace` vào `Env` và `export { KitchenRoom } from './kitchenRoom'`.
  - Thêm `POST /api/kitchen/pair` (kiểm `requireUser`, `isActive` → 402 `"Cần gói sao lưu đám mây còn hạn"`, tối đa 5 mã còn sống, mã 6 ký tự sống 10 phút), `POST /api/kitchen/join` (cắt khoảng trắng tên 1–30 ký tự, kiểm mã dùng 1 lần/chưa hết hạn, tối đa 5 máy chưa gỡ), `GET /api/kitchen/devices`, `POST /api/kitchen/devices/remove` (chỉ gỡ máy của mình, máy người khác → 404, ghi `revoked_at` và gọi `/kick?device=...`), `GET /api/kitchen/ws` (thiếu `Upgrade: websocket` → 426; đọc `Sec-WebSocket-Protocol` `m.`/`k.`; kiểm user tồn tại, không khoá, gói còn hạn, thiết bị chưa gỡ; cập nhật `last_seen_at`; xoá bỏ mọi header `x-kitchen-*` từ client ngoài và tự gắn 3 header nội bộ rồi chuyển tiếp vào `KITCHEN`; nếu không hợp lệ thì trả `101` với `{ t: 'error', code, msg }` và đóng `4001`).
  - Cập nhật `wipeAccount` (dùng cho `DELETE /api/account` và `POST /api/admin/delete`) để xoá `kitchen_pairings` và `kitchen_devices`; cập nhật `adminTransfer` để chuyển `user_id` của `kitchen_devices` sang tài khoản nhận.
- [worker/worker.test.ts](file:///E:/AI_Graphic/quanly_shop/worker/worker.test.ts): nạp thêm `migrations/0004_kitchen.sql`, mock `cloudflare:workers` ở môi trường test Node, bổ sung các nhóm test mới:
  - `mã máy làm món`: ký/kiểm, sai khoá/sửa token/hết hạn 365 ngày, **không dùng lẫn được với `signSession`/`verifySession`**, gọi `/api/backups` và `/api/kitchen/devices` bằng mã máy làm món → 401.
  - `applyKitchen`: toàn bộ nhánh luật (`add` mới/chống giả `status`/trùng id/sai quyền, `claim`/`unclaim`/`done`/`undo` đúng và sai máy, `undo` đúng mốc 10 phút và quá 10 phút, `cancelOrder`, `served`, lọc > 24 giờ, giữ tối đa 300 phiếu bỏ cũ nhất, cắt chuỗi 200 ký tự, `qty` âm hợp lệ, từ chối các tin sai dạng).
  - `KitchenRoom` (dùng fake `DurableObjectState` và fake `WebSocketPair` trong Node): kiểm nâng cấp WS, gửi `state`, broadcast `ticket` nhiều máy, `error` chỉ gửi lại máy gửi, `/kick` đóng đúng socket `4001`, đóng/lỗi gọn.
  - `API màn hình làm món`: `pair` khi hết hạn → 402, giới hạn 5 mã còn sống, `join` tên 1–30 ký tự, dùng lại mã → 400, mã quá hạn → 400, máy thứ 6 → 400 và gỡ máy xong ghép lại được, `devices` cô lập theo tiệm, `remove` máy người khác → 404, `remove` máy mình gọi `/kick`, `wipeAccount` / `adminDelete` / `adminTransfer`, `/api/kitchen/ws` trả 426 khi thiếu Upgrade, kiểm `KITCHEN` giả nhận đúng 3 header nội bộ và bỏ qua `x-kitchen-*` giả, các lỗi `auth`/`revoked`/`expired`/`locked` trả 101 + error + close 4001 và không gọi stub.

### Lệnh đã chạy và kết quả thật
- `npm run build` (`tsc --noEmit && tsc -p worker --noEmit && vite build`): đạt (exit code 0, `dist/` built in 418ms).
- `npm run test` (`vitest run`): đạt (exit code 0, 19/19 file test, 187/187 tests passed, Duration 29.03s).

### Chưa thử
- Chưa thử chạy Durable Object `KitchenRoom` thật qua `wrangler dev` / `npm run dev:cloud` hoặc triển khai lên Cloudflare (theo điều cấm không chạy `wrangler`).
- Chưa thử giao diện trên trình duyệt, điện thoại thật hay khung 360px (đợt này chưa đụng `src/`).

### Giả định & câu hỏi mở
- **Giả định 1 (Mã hoá header `x-kitchen-name`):** Header HTTP chỉ nhận byte Latin-1 nên tên tiếng Việt (như `"Máy bán hàng"`, `"Tuấn"`) được `encodeURIComponent` ở `worker/index.ts` và `decodeURIComponent` trong `KitchenRoom.fetch`, tương tự cách `x-shop-name` đang làm ở `uploadBackup`.
- **Giả định 2 (Giới hạn 5 mã ghép còn sống):** Khi đạt 5 mã chưa dùng còn hạn (`used_at = 0 AND expires_at > now`), `POST /api/kitchen/pair` trả HTTP `400` cho đồng nhất với các giới hạn nghiệp vụ khác.
- **Giả định 3 (`applyKitchen` khi trùng/lặp):** `add` trùng `id`, `claim` lặp từ chính máy đang `doing` phiếu đó, hoặc `cancelOrder`/`served` không có phiếu nào khớp trạng thái `new | doing` đều không báo lỗi và trả `changed: []`.
- **Giả định 4 (Mã `error` trong phòng):** `KitchenRoom.webSocketMessage` luôn gửi `{ t: 'error', code, msg }` với `code` là `'bad_msg' | 'rejected' | 'auth'` cho thống nhất kiểu tin lỗi của phòng.
- **Giả định 5 (`kitchenJoin` khi tài khoản bị khoá/hết hạn sau lúc tạo mã):** `POST /api/kitchen/join` kiểm tra lại chủ tiệm còn tồn tại, chưa khoá (`403`) và còn hạn gói (`402`) trước khi cấp token máy làm món.
- **Câu hỏi mở:** Khi quản trị chuyển tài khoản (`adminTransfer`) chuyển `kitchen_devices.user_id` sang người nhận, token máy làm món cũ vẫn chứa `uid` của người gửi nên `verifyKitchenToken` + kiểm tra `WHERE id = ? AND user_id = ?` ở `/api/kitchen/ws` sẽ trả `revoked` (chủ tiệm cần gỡ và ghép lại ở tài khoản mới). Nếu muốn máy làm món cũ tự nối tiếp sang tài khoản mới mà không cần quét lại QR thì ở đợt sau cần đổi cách lưu/cấp token hoặc ký lại.
