# TASK-031: Màn hình làm món trên máy người làm

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-high`)

## Mục tiêu

Máy người làm quét QR từ máy bán hàng, nhập tên, rồi chỉ thấy màn làm món: phiếu mới hiện ra, bấm "Tôi làm", "Xong".
Đặc tả ở `docs/KE-HOACH-MAN-HINH-LAM-MON.md` (mục "Máy làm món"). Làm sau TASK-030: dùng lại kiểu và hàm trong
`src/domain/kitchenFeed.ts`.

## Tài liệu cần đọc

- `CLAUDE.md`, `AGY.md`, `docs/KE-HOACH-MAN-HINH-LAM-MON.md`
- `src/features/auth/gate.ts` + `gate.test.ts`, `src/App.tsx` (chọn bộ route theo `entryStage`)
- `src/domain/kitchenFeed.ts`, `src/cloud/kitchenLink.ts` (cách nối lại, kêu, rung), `src/cloud/api.ts` (`apiFetch`)
- `src/ui/dialogs.tsx`, `src/index.css` (class chung)

## Việc cần làm

1. `src/features/kitchen/kitchenDevice.ts` (mới): đọc/ghi/xoá `sbh.kitchen` trong localStorage
   `{token, deviceId, name, shopName}` (bọc try/catch); `joinKitchen(code, name)` gọi `POST /api/kitchen/join`.
2. `gate.ts`: thêm đầu vào `kitchen: boolean` và bước `'kitchen'`: `!onboarded && kitchen` → `'kitchen'` (đứng trước
   `login`). Thêm test vào `gate.test.ts`; test cũ giữ nguyên kết quả.
3. `src/features/kitchen/KitchenJoinPage.tsx` (route `lam-mon/vao`, có ở **mọi** bộ route trong `App.tsx`):
   - Ô "Mã ghép máy" (tự điền từ `?ma=` trong hash, chữ hoa), ô "Tên người làm" (ví dụ "Tuấn"), nút
     `btn-primary` "Vào làm món". Lỗi máy chủ hiện bằng `toast`.
   - Máy đã thiết lập tiệm (`settings.onboarded`): không cho vào, ghi "Máy này đang là máy bán hàng của tiệm. Hãy quét
     mã bằng máy khác."
   - Xong → lưu `sbh.kitchen`, chuyển `#/lam-mon`.
4. `src/features/kitchen/kitchenClient.ts` (mới): nối `['sbh', 'k.' + token]`, nối lại như `kitchenLink.ts`, store
   `{status, tickets, error}`; `kitchenAct(msg)` gửi `claim`/`unclaim`/`done`/`undo` (mất mạng → toast "Mất mạng, chưa
   gửi được", không xếp hàng chờ). Phiếu mới (`ticket` có `status: 'new'` chưa từng thấy) → kêu + rung.
   Lỗi `revoked` → `status: 'revoked'`; `expired` → `'expired'`; dừng nối lại.
5. `src/features/kitchen/KitchenPage.tsx` (route `lam-mon`, bộ route của bước `kitchen`; mọi đường khác chuyển về
   `lam-mon`), đúng mô tả trong kế hoạch:
   - Đầu trang: tên tiệm, tên người làm, chấm nối mạng; dải vàng "Mất mạng, đang nối lại…" khi mất nối.
   - Thẻ "Cần làm (n)" (`new` + `doing`, cũ trước mới sau) và "Đã xong" (20 phiếu `done` gần nhất).
   - Thẻ phiếu: nhãn to, "x phút trước", từng dòng `2 x Tên` chữ to (≥ 20px), size/topping chữ nhỏ hơn, ghi chú nền
     vàng; dòng `qty < 0` màu đỏ gạch ngang "Huỷ 1 x …".
   - Nút theo kế hoạch: mới → "Tôi làm" + "Xong"; mình đang làm (`doingById === deviceId`) → "Xong" to + "Bỏ"; người
     khác làm → "<tên> đang làm", không nút. Đã xong trong 10 phút → "Làm lại". Bị huỷ → mờ, "Khách huỷ", nút "Đã
     biết" (ẩn trên máy này, nhớ trong state).
   - Giữ màn hình sáng: `navigator.wakeLock?.request('screen')`, xin lại khi trang hiện lại; lỗi thì bỏ qua.
   - `expired`: màn "Tiệm đã hết hạn gói đám mây. Báo chủ tiệm gia hạn." `revoked`: "Máy này đã bị gỡ khỏi tiệm" +
     nút "Vào lại bằng mã mới" (xoá `sbh.kitchen`, sang `lam-mon/vao`).
   - Nút nhỏ góc trên "Thoát" → `confirmDialog` → xoá `sbh.kitchen` → về trang đầu.
6. Khổ điện thoại 360–390px không cuộn ngang; máy tính bảng nằm ngang thì phiếu xếp 2–3 cột.

## Phạm vi file

- `src/features/kitchen/*` (mới), `src/features/auth/gate.ts`, `src/features/auth/gate.test.ts`, `src/App.tsx`
- `docs/tasks/TASK-031-man-lam-mon.md` (mục Báo cáo)

## Điều cấm

- Không đụng `worker/`, `migrations/`, `wrangler.jsonc`, `src/db/`, `src/domain/` (chỉ import). Không cài package.
  **Không chạy wrangler.**
- Máy làm món không mở, không ghi IndexedDB của tiệm, không hiện giá tiền.

## Tiêu chí hoàn thành (kiểm tra được)

- [x] `npm run test` đạt, có test bước `kitchen` trong `gate.test.ts`.
- [x] `npm run build` đạt.
- [x] Máy đã thiết lập tiệm không vào được chế độ làm món (đã kiểm qua `gate.ts` + `gate.test.ts` và chặn ở `KitchenJoinPage.tsx`; chưa thử mở trực tiếp trên trình duyệt).
- [x] Báo cáo ghi file đã sửa; việc cần máy chủ thật / điện thoại ghi "chưa thử".

## Báo cáo

### Đã làm
1. Tạo `src/features/kitchen/kitchenDevice.ts`: đọc/ghi/xóa `sbh.kitchen` trong `localStorage` (`readKitchenDevice`, `saveKitchenDevice`, `clearKitchenDevice`, bọc `try/catch`) kèm Zustand store `useKitchenDevice`; `joinKitchen(code, name)` gọi `POST /api/kitchen/join` qua `apiFetch`.
2. Cập nhật `src/features/auth/gate.ts` và `src/features/auth/gate.test.ts`: thêm đầu vào `kitchen?: boolean` (mặc định `false`) và bước `'kitchen'` khi `!onboarded && kitchen` (đứng trước `'login'`). Giữ nguyên các test cũ và thêm test cho trường hợp `!onboarded && kitchen` và `onboarded && kitchen`.
3. Tạo `src/features/kitchen/kitchenView.ts` và `src/features/kitchen/kitchenView.test.ts`: hàm thuần tách phiếu `splitTickets` (Cần làm: `new` + `doing` đếm số lượng, kèm `cancelled` chưa ẩn, sắp xếp cũ trước mới sau; Đã xong: 20 phiếu gần nhất), `canUndoTicket` (trong 10 phút), `formatMinutesAgo`, `mergeKitchenTicket`.
4. Tạo `src/features/kitchen/kitchenClient.ts`: kết nối WebSocket `/api/kitchen/ws` với giao thức `['sbh', 'k.' + token]`, tự nối lại theo backoff 1s–30s và sự kiện `online`/`visibilitychange`, store `{status, tickets, error}`, `kitchenAct` gửi `claim`/`unclaim`/`done`/`undo` (mất mạng báo `toast('Mất mạng, chưa gửi được', 'error')`, không xếp hàng chờ), phát âm thanh + rung khi có phiếu `new` chưa từng thấy, dừng nối lại khi gặp `revoked`/`expired`/`auth`/`locked`.
5. Tạo `src/features/kitchen/KitchenJoinPage.tsx`: route `lam-mon/vao`, tự điền `?ma=` chữ hoa, nhập tên người làm, gọi `joinKitchen`, lưu `sbh.kitchen` rồi chuyển `#/lam-mon`; chặn khi `onboarded === true`.
6. Tạo `src/features/kitchen/KitchenPage.tsx`: đầu trang hiển thị tên tiệm, tên người làm, chấm nối mạng, nút "Thoát" (hỏi `confirmDialog`), dải vàng khi mất mạng, 2 thẻ "Cần làm (n)" và "Đã xong", thẻ phiếu chữ món `>= 20px`, ghi chú nền vàng, dòng huỷ gạch ngang đỏ, các nút theo trạng thái, giữ màn hình sáng bằng Wake Lock, màn lỗi `expired`/`revoked`, lưới 1 cột trên điện thoại và 2–3 cột trên máy tính bảng ngang.
7. Cập nhật `src/App.tsx`: thêm route `lam-mon/vao` vào mọi bộ route (kể cả `PUBLIC_PATHS`), thêm bộ route của bước `'kitchen'` (`lam-mon`, `lam-mon/vao`, mọi đường khác chuyển về `/lam-mon`).

### File đã tạo hoặc sửa
- Tạo mới:
  - `src/features/kitchen/kitchenDevice.ts`
  - `src/features/kitchen/kitchenView.ts`
  - `src/features/kitchen/kitchenView.test.ts`
  - `src/features/kitchen/kitchenClient.ts`
  - `src/features/kitchen/KitchenJoinPage.tsx`
  - `src/features/kitchen/KitchenPage.tsx`
- Đã sửa:
  - `src/features/auth/gate.ts`
  - `src/features/auth/gate.test.ts`
  - `src/App.tsx`
  - `docs/tasks/TASK-031-man-lam-mon.md`

### Lệnh đã chạy và kết quả thật
- `npm run test`: đạt — 21 file test passed, 200 tests passed (gồm các test mới trong `gate.test.ts` và `kitchenView.test.ts`).
- `npm run build`: đạt — `tsc --noEmit && tsc -p worker --noEmit && vite build` thoát mã 0, build ra `dist/`.

### Chưa thử
- Chưa thử chạy thật với máy chủ Cloudflare / `npm run dev:cloud` (ghép máy qua `/api/kitchen/join`, WebSocket `KitchenRoom`, âm thanh/rung, gỡ máy, hết hạn gói).
- Chưa thử mở trên trình duyệt, điện thoại thật, đo khổ 360–390px và máy tính bảng nằm ngang, cũng như kiểm tra Wake Lock trên thiết bị thật.

### Câu hỏi / giả định
- Giả định: số đếm `(n)` ở thẻ `"Cần làm (n)"` chỉ đếm phiếu `new` + `doing` (không cộng phiếu `cancelled` đang chờ bấm "Đã biết", trong khi phiếu `cancelled` chưa ẩn vẫn hiện trong danh sách Cần làm để người làm nhìn thấy và xác nhận).
