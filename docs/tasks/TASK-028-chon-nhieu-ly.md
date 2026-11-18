# TASK-028: Hộp chọn món thêm được nhiều ly khác size, khác ghi chú

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-high`)

## Mục tiêu

Chủ dự án (18/11/2026): bấm "Cà phê đen" mở hộp chọn size + ghi chú, nhưng mỗi lần chỉ thêm được 1 kiểu rồi hộp
đóng; muốn 1 ly Vừa ít đá + 1 ly Lớn không đường phải mở lại. Muốn hộp **giữ mở**, thêm liên tục nhiều kiểu, và
**thấy ngay danh sách ly đã chọn giống phần đơn hàng** (sửa số lượng, xóa ngay trong hộp).

## Thiết kế (làm đúng như sau)

Hộp `ModifierPicker` chia 2 phần, cuộn chung trong thân hộp:

1. **Phần chọn** (như hiện nay): các nhóm size/topping, ghi chú nhanh + "Ghi chú khác", và một hàng:
   `Stepper` số lượng + nút **"Thêm · <giá>"** (`btn-secondary` hoặc `btn-primary`, cao ≥ 44px).
   - Bấm "Thêm": gọi `cart.add(product, modifiers, qty, note)` **ngay vào giỏ** (không có danh sách tạm riêng),
     hộp **không đóng**. Sau khi thêm: ghi chú về trống, số lượng về 1, **giữ nguyên size đang chọn**.
   - Enter trong ô ghi chú = bấm Thêm.
   - Toast ngắn "Đã thêm" không cần; danh sách bên dưới tự cập nhật là đủ.
2. **Phần "Đã chọn"** (ngay dưới, chỉ hiện khi giỏ có dòng của món này): tiêu đề "Đã chọn · N ly". Liệt kê các dòng
   trong giỏ có `productId === product.id`, mỗi dòng giống dòng trong `CartPanel`: size/topping, ghi chú (nếu có),
   giá dòng (`lineTotal`), nút −/+ (`cart.setQty`, về 0 thì xóa dòng). Dòng mới thêm hiện ở cuối.
   Dòng đã báo bếp xử lý giống `CartPanel` (xem cách CartPanel hiện `sentQty`, không cho trừ dưới số đã gửi nếu
   CartPanel đang chặn như vậy — làm giống hệt, không tự đặt luật mới).
3. **Chân hộp**: một nút lớn **"Xong"** (`btn-primary btn-lg w-full`) đóng hộp. Nếu đã có ly của món trong giỏ,
   nút ghi "Xong · N ly · <tổng tiền các dòng của món>".
   - Trường hợp người dùng chọn size rồi bấm "Xong" luôn mà **chưa bấm Thêm lần nào trong lần mở hộp này**: thêm
     1 lần theo lựa chọn hiện tại rồi đóng (giữ thói quen cũ: chọn size → bấm nút lớn là xong). Đã bấm Thêm ít nhất
     1 lần thì "Xong" chỉ đóng hộp.

Lấy dữ liệu giỏ bằng `useCart` bên trong `ModifierPicker` (không truyền `onAdd` nữa); `PosPage.tsx` sửa chỗ gọi cho
khớp (dòng ~314–328). Giữ `quickNotes` như hiện tại.

## Tài liệu cần đọc

- `CLAUDE.md` (Giao diện), `docs/THIET-KE.md`
- `src/features/pos/ModifierPicker.tsx`, `PosPage.tsx` (dòng ~85–120, ~314–328), `CartPanel.tsx` (cách vẽ một dòng, `sentQty`)
- `src/features/pos/cartStore.ts` (`add`, `setQty`), `src/domain/order.ts` (`lineTotal`, `addOrderLine`)
- `src/ui/Modal.tsx`, `src/ui/inputs.tsx` (`Stepper`)

## Phạm vi file

- `src/features/pos/ModifierPicker.tsx`, `src/features/pos/PosPage.tsx`
- Nếu tách dòng giỏ thành component dùng chung thì được thêm `src/features/pos/CartLine.tsx` và sửa `CartPanel.tsx`
  để dùng chung, **không đổi hành vi** CartPanel.
- `docs/tasks/TASK-028-chon-nhieu-ly.md` (mục Báo cáo)

## Điều cấm

- Không sửa `src/domain/`, `src/db/`, `cartStore.ts`, `worker/`, `migrations/`. Không cài package.
- KHÔNG CHẠY BẤT KỲ LỆNH `wrangler` NÀO. Chỉ `npm run test`, `npm run build`.
- Tiếng Việt thường ngày, nút ≥ 44px, class chung, không `alert`. Khổ 360px không cuộn ngang.

## Tiêu chí hoàn thành (kiểm tra được)

- [x] `npm run test`, `npm run build` đạt.
- [ ] Mở Cà phê đen: chọn Vừa + "Ít đá" → Thêm; chọn Lớn + "Không đường" → Thêm; hộp vẫn mở, "Đã chọn · 2 ly"
      hiện 2 dòng đúng size/ghi chú; bấm + ở dòng đầu thành 2 ly; bấm Xong → giỏ có đúng 3 ly.
- [ ] Mở Cà phê đen, chọn Lớn, bấm Xong ngay → giỏ thêm 1 ly Lớn.
- [ ] Món không có size vẫn bấm một chạm vào giỏ.

## Báo cáo

- **Đã làm:**
  - Tạo mới `src/features/pos/CartLine.tsx`: tách component `CartLine` (hiển thị tên hoặc size/topping khi `hideName`, `lineTotal`, ghi chú, `Stepper` số lượng) và hàm `changeCartLineQty` (hỏi xác nhận `confirmDialog` khi giảm dưới `sentQty` nếu bật `settings.kitchenTicket`).
  - Sửa `src/features/pos/CartPanel.tsx`: dùng `CartLine` và `changeCartLineQty`, giữ nguyên hành vi và giao diện.
  - Sửa `src/features/pos/ModifierPicker.tsx`:
    - Bỏ prop `onAdd`, lấy giỏ trực tiếp qua `useCart` và cài đặt qua `useSettings`.
    - Phần chọn giữ các nhóm size/topping, ghi chú nhanh + ô "Ghi chú khác", thêm hàng `Stepper` (min 1) + nút `btn-secondary` `"Thêm · <giá>"`. Bấm "Thêm" (hoặc Enter trong ô ghi chú) gọi `cart.add(product, modifiers, qty, note.trim())`, đưa ghi chú về trống và số lượng về 1, giữ nguyên size đang chọn, hộp không đóng.
    - Thêm phần `"Đã chọn · N ly"` ngay bên dưới (chỉ hiện khi giỏ có dòng của món `product.id`), dùng `CartLine` với `hideName` và `changeCartLineQty` để tăng/giảm/xóa dòng trực tiếp trong hộp.
    - Chân hộp đổi thành một nút `btn-primary btn-lg w-full`: `"Xong"` (hoặc `"Xong · N ly · <tổng tiền của món>"` khi đã có ly của món trong giỏ). Nếu chưa thao tác thêm/sửa dòng nào trong lần mở hộp này, bấm "Xong" sẽ thêm 1 lần lựa chọn hiện tại rồi đóng; nếu đã bấm "Thêm" hoặc sửa số lượng ở phần "Đã chọn", bấm "Xong" chỉ đóng hộp.
  - Sửa `src/features/pos/PosPage.tsx`: bỏ prop `onAdd` ở chỗ gọi `ModifierPicker`.
- **File tạo / sửa:**
  - Tạo mới: `src/features/pos/CartLine.tsx`
  - Sửa: `src/features/pos/ModifierPicker.tsx`, `src/features/pos/CartPanel.tsx`, `src/features/pos/PosPage.tsx`, `docs/tasks/TASK-028-chon-nhieu-ly.md`
- **Lệnh đã chạy và kết quả thật (sau lần sửa code cuối):**
  - `npm run build` (`tsc --noEmit && tsc -p worker --noEmit && vite build`): đạt (exit code 0, built in 387ms).
  - `npm run test` (`vitest run`): đạt (exit code 0, 19 test files, 178 tests passed).
- **Chưa thử:**
  - Chưa thử bấm trực tiếp trên trình duyệt / điện thoại thật và chưa đo cuộn ngang ở khổ 360px (các tiêu chí kiểm tra giao diện tương tác ở trên để nguyên `[ ]`).
- **Giả định:**
  - Khi người dùng mở hộp và sửa số lượng/xóa ở phần `"Đã chọn"` (ví dụ bấm `-` để xóa ly đã có) rồi bấm `"Xong"` mà chưa bấm `"Thêm"`, coi như đã thao tác giỏ trong lần mở hộp nên `"Xong"` chỉ đóng hộp (không tự động thêm lại một ly theo lựa chọn mặc định đang hiện ở trên).
  - Nút `"Thêm · <giá>"` dùng `btn-secondary` (cao tối thiểu 48px ≥ 44px) để giữ đúng quy tắc mỗi màn chỉ có một `btn-primary` (dành cho nút `"Xong"` ở chân hộp).
- **Câu hỏi:** Không có.
