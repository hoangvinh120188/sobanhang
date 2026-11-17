# TASK-021: Giữ tạm giỏ hàng khi tắt app

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-high`)

## Mục tiêu

Món đã bấm mà chưa lưu không được mất khi điện thoại tắt app / tải lại trang (hay gặp trên iPhone). Chủ dự án chốt
17/11/2026.

## Việc cần làm

1. `src/features/pos/cartStore.ts`: bọc store bằng `persist` của `zustand/middleware` (đã có sẵn trong gói zustand,
   **không cài thêm gì**). Khoá localStorage `sbh.cart`, `version: 1`. Chỉ lưu các trường dữ liệu: `orderId`,
   `orderCode`, `items`, `discount`, `tableId`, `tableName`, `customerId`, `customerName`, `note`, `dirty` (dùng
   `partialize`). Đọc/ghi localStorage lỗi (chế độ riêng tư) thì app vẫn chạy như cũ: dùng
   `createJSONStorage(() => localStorage)` và bọc try/catch nếu cần, giống `store` trong `src/features/auth/pin.ts`.
   Dữ liệu đọc lên hỏng (không phải mảng `items`...) thì bỏ, dùng giỏ trống (`merge` hoặc `migrate`).
2. Giỏ mở lại một đơn chờ đã bị đóng (đã thanh toán, đã huỷ, đã gộp ở nơi khác hoặc sau khi khôi phục sao lưu): trong
   `src/features/pos/PosPage.tsx`, khi mở trang, nếu `cart.orderId` có giá trị thì đọc `db.orders.get(orderId)`; nếu
   không có hoặc `!canDo(order, 'edit')` (`src/domain/orderState.ts`) thì `useCart.getState().clear()` và
   `toast('Đơn đang mở trước đó đã đóng')`. Chạy một lần khi vào trang.
3. Không đổi gì ở `src/db/`, `src/domain/`, `src/backup/`. Khôi phục sao lưu vẫn xoá giỏ như hiện tại
   (`BackupPage.tsx`, `CloudSection.tsx` đã gọi `clear()`; `clear()` sẽ tự ghi giỏ trống xuống máy).
4. Test bổ sung trong `src/features/pos/cartStore.test.ts`: thêm món → localStorage `sbh.cart` có món đó;
   `clear()` → giỏ trống trong localStorage; dữ liệu hỏng trong `sbh.cart` không làm vỡ store. Môi trường test nếu chưa
   có localStorage thì giả lập đơn giản trong test.

## Tài liệu cần đọc

`CLAUDE.md`, `docs/MAY-TRANG-THAI.md` mục 6, `src/features/pos/cartStore.ts`, `src/features/pos/cartStore.test.ts`,
`src/features/pos/PosPage.tsx`, `src/domain/orderState.ts`.

## Phạm vi file

`src/features/pos/cartStore.ts`, `src/features/pos/cartStore.test.ts`, `src/features/pos/PosPage.tsx`,
`docs/MAY-TRANG-THAI.md` (mục 6: sửa dòng "Giỏ chỉ ở bộ nhớ" thành giỏ được giữ ở `sbh.cart`; xoá dòng ở "Còn để
ngỏ"), mục Báo cáo của file này.

## Điều cấm

- **Không chạy wrangler.** Không gọi công cụ MCP. Không cài package. Không sửa file ngoài phạm vi.
- Chữ trên màn hình tiếng Việt thường ngày, không emoji, không dấu chấm than.
- Một tác vụ khác đang sửa `src/cloud/`, `worker/`, `src/features/auth/` cùng lúc. Build lỗi ở các file đó thì ghi
  vào Báo cáo, không sửa.

## Tiêu chí hoàn thành

- [ ] `npm run test` và `npm run build` đạt.
- [ ] Bấm 2 món, tải lại trang → 2 món vẫn còn.
- [ ] Mở đơn chờ, thanh toán ở chỗ khác, tải lại → giỏ trống và có thông báo.

## Báo cáo

### Đã làm gì và các file đã đổi
- [src/features/pos/cartStore.ts](file:///E:/AI_Graphic/quanly_shop/src/features/pos/cartStore.ts):
  - Bọc `useCart` bằng `persist` (`zustand/middleware`) với khóa `sbh.cart` (`CART_STORAGE_KEY`), `version: 1`.
  - Dùng `partialize` chỉ lưu các trường dữ liệu: `orderId`, `orderCode`, `items`, `discount`, `tableId`, `tableName`, `customerId`, `customerName`, `note`, `dirty`.
  - Tạo `safeStorage` truyền vào `createJSONStorage`, bọc `try/catch` cho `getItem` (kiểm tra luôn `JSON.parse`), `setItem`, `removeItem` và kiểm tra `typeof localStorage` để chạy an toàn trong chế độ riêng tư hoặc môi trường không có DOM.
  - Thêm hàm thuần `sanitizeCartData` kết hợp `merge` và `migrate`: nếu dữ liệu đọc lên hỏng (không phải object, `items` không phải mảng hoặc phần tử thiếu trường hợp lệ, sai kiểu `discount`/`note`/`dirty`, sai `version`) thì bỏ qua và dùng giỏ trống.
- [src/features/pos/PosPage.tsx](file:///E:/AI_Graphic/quanly_shop/src/features/pos/PosPage.tsx):
  - Thêm `useEffect` chạy một lần khi mở trang: nếu `useCart.getState().orderId` có giá trị thì đọc `db.orders.get(orderId)`; nếu không tìm thấy, bản ghi có `deletedAt`, hoặc `!canDo(order, 'edit')` thì gọi `useCart.getState().clear()` và `toast('Đơn đang mở trước đó đã đóng')`.
- [src/features/pos/cartStore.test.ts](file:///E:/AI_Graphic/quanly_shop/src/features/pos/cartStore.test.ts):
  - Giả lập `localStorage` trong bộ nhớ cho môi trường Vitest (`node`).
  - Bổ sung test: thêm món ghi vào `sbh.cart` và `rehydrate()` khôi phục lại được; `clear()` ghi giỏ trống xuống `sbh.cart`; dữ liệu hỏng (`{hỏng`, `items` không phải mảng, item thiếu trường, sai version) không làm vỡ store; `localStorage` ném lỗi vẫn hoạt động; unit test hàm `sanitizeCartData`.
- [docs/MAY-TRANG-THAI.md](file:///E:/AI_Graphic/quanly_shop/docs/MAY-TRANG-THAI.md):
  - Cập nhật mục 6 sang giữ giỏ tạm ở `sbh.cart` (và xóa giỏ nếu đơn chờ đã đóng khi mở lại trang).
  - Xóa dòng giỏ hàng ở mục `Còn để ngỏ`.

### Lệnh đã chạy và kết quả thật
- `npm run test` (`vitest run`): đạt — 14 file test, 125 test đều qua (`Command exited with code 0`).
- `npm run build` (`tsc --noEmit && tsc -p worker --noEmit && vite build`): đạt — không lỗi TypeScript, build ra `dist/` thành công (`Command exited with code 0`).

### Việc chưa tự kiểm được
- Mở app thật trên trình duyệt / điện thoại để thử luồng bấm 2 món rồi tải lại trang: **chưa thử**.
- Thử luồng mở đơn chờ, thanh toán ở chỗ khác rồi tải lại trang trên trình duyệt: **chưa thử**.
- Kiểm tra giao diện ở khổ điện thoại / 360px (dù task này không đổi layout UI): **chưa thử**.

### Giả định & câu hỏi mở
- Giả định: đơn chờ đã bị xóa mềm (`order.deletedAt` có giá trị) cũng xem như đã đóng và dọn giỏ tương tự `!order || !canDo(order, 'edit')`.
- Không có câu hỏi nghiệp vụ còn mở.

