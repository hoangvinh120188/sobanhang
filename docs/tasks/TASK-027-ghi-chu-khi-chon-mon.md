# TASK-027: Chọn ghi chú ngay lúc chọn size; 2 ly cùng món khác ghi chú

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-xhigh`) — đụng logic giỏ và phiếu bếp

## Mục tiêu

Chủ dự án (18/11/2026):
1. Hộp chọn size/topping (ModifierPicker) có luôn phần ghi chú nhanh, chọn một lần rồi bấm Thêm.
2. Cùng món, cùng size, 2 ly khác ghi chú (1 ly "Ít đá", 1 ly "Không đá") phải thành **2 dòng riêng** trong giỏ,
   bill và phiếu bếp in đúng từng ly.

## Luật (đã chốt, làm đúng như sau)

- **Gộp dòng**: bấm thêm món chỉ cộng dồn vào dòng có sẵn khi **cùng món + cùng size/topping + cùng ghi chú**
  (so ghi chú sau khi trim, không phân biệt hoa thường; rỗng = không ghi chú). Khác ghi chú → dòng mới.
  Hiện tại `add` chỉ gộp khi dòng cũ không có ghi chú (`cartStore.ts` dòng ~155) → sửa lại.
- **Hộp chọn món** (`ModifierPicker`): dưới các nhóm size/topping thêm khối "Ghi chú": chip ghi chú nhanh của nhóm
  món (`quickNotesForCategory`, dùng lại `hasQuickNote`/`toggleQuickNote` trong `NoteModal.tsx`) + ô "Ghi chú khác".
  `onAdd(modifiers, qty, note)`. Muốn 2 ly khác ghi chú: chọn "Ít đá" → Thêm; bấm món lần nữa → "Không đá" → Thêm.
  Mở lại hộp thì ghi chú trống (không nhớ lần trước).
  Món **không có** size/topping vẫn thêm thẳng 1 chạm như cũ (không mở hộp, giữ tốc độ bán); ghi chú sửa trong giỏ.
- **Sửa ghi chú trong giỏ** cho dòng có số lượng ≥ 2: trong `NoteModal`, khi bấm Xong mà ghi chú đổi, hiện hai nút
  rõ ràng: "Cả N ly" và "Chỉ 1 ly". "Chỉ 1 ly" → tách 1 ly ra dòng mới (id mới) mang ghi chú mới, dòng cũ còn N−1 ly
  giữ ghi chú cũ. Dòng 1 ly thì lưu thẳng như hiện nay.
  - Tách dòng phải giữ đúng `sentQty` (đã báo bếp): dòng cũ `sentQty = min(sent, N−1)`, dòng mới
    `sentQty = max(0, sent − (N−1))`. Xem cách `splitOrder` trong `src/domain/table.ts` (dòng ~81) làm tương tự.
  - Sau khi tách, nếu dòng mới trùng hẳn (món + size + ghi chú) với một dòng khác **chưa báo bếp** thì gộp vào dòng
    đó; đã báo bếp thì để riêng.
- Viết phần tách/gộp thành **hàm thuần** trong `src/domain/order.ts` (ví dụ `sameLine(a, b)`,
  `splitLineWithNote(items, itemId, note)`), `cartStore` chỉ gọi lại. Có test trong `src/domain/order.test.ts`.
- Kiểm tra `sendToKitchen`/phần so sánh dòng đã gửi bếp trong `src/domain/table.ts` (dòng ~120–135): dòng mới tách ra
  (id mới) với `sentQty` đúng không bị in lại lên phiếu bếp, và ly thật sự chưa gửi vẫn được in. Viết test cho trường
  hợp: dòng 2 ly đã báo bếp → tách 1 ly đổi ghi chú → báo bếp lần nữa không in lại ly nào (ghi chú đổi sau khi gửi
  thì nhắc bằng cách hiện như hiện nay, không cần in lại).

## Tài liệu cần đọc

- `CLAUDE.md`, `docs/THIET-KE.md`, `docs/MAY-TRANG-THAI.md` (mục giỏ)
- `src/features/pos/cartStore.ts`, `ModifierPicker.tsx`, `NoteModal.tsx`, `CartPanel.tsx`, `PosPage.tsx` (dòng ~85–120, ~296–325)
- `src/domain/order.ts`, `src/domain/table.ts`, test sẵn có cạnh chúng
- `src/db/schema.ts`: `OrderItem`, `quickNotesForCategory`

## Phạm vi file

- `src/domain/order.ts`, `src/domain/order.test.ts` (và `table.test.ts` nếu cần thêm test)
- `src/features/pos/cartStore.ts` (+ test nếu đã có)
- `src/features/pos/ModifierPicker.tsx`, `NoteModal.tsx`, `CartPanel.tsx`, `PosPage.tsx`
- `docs/MAY-TRANG-THAI.md` (ghi thêm luật gộp/tách dòng giỏ)
- `docs/tasks/TASK-027-ghi-chu-khi-chon-mon.md` (mục Báo cáo)

## Điều cấm

- Không đổi `src/db/schema.ts`, không thêm version Dexie, không đổi `src/domain/orderState.ts`.
- Không đổi cách trừ kho, ghi nợ, tính tiền. Không cài package. Không chạy `wrangler`.
- Giao diện: tiếng Việt thường ngày, nút ≥ 44px, class chung, `toast`/`confirmDialog`, không `alert`.

## Tiêu chí hoàn thành (kiểm tra được)

- [ ] `npm run test`, `npm run build` đạt; có test mới cho gộp theo ghi chú, tách dòng, `sentQty` khi tách, báo bếp sau tách.
- [ ] Cà phê sữa size Vừa: thêm 1 ly "Ít đá" rồi 1 ly "Không đá" → giỏ 2 dòng. Thêm tiếp 1 ly "Ít đá" → dòng "Ít đá" thành 2.
- [ ] Dòng 2 ly, sửa ghi chú → chọn "Chỉ 1 ly" → giỏ có 1 ly ghi chú cũ + 1 ly ghi chú mới, tổng tiền không đổi.
- [ ] Món không có size (Nước suối) bấm vẫn vào giỏ ngay.

## Báo cáo

### Đã làm
1. **Hàm thuần gộp/tách dòng trong `src/domain/order.ts`**:
   - Thêm `normalizeNote`, `sameModifiers`, `sameLine(a, b)`: khớp cùng `productId`, cùng `modifiers` và cùng `note` (sau `trim`, không phân biệt hoa thường; rỗng/`undefined` coi như không ghi chú).
   - Thêm `addOrderLine(items, candidate, createId)`: cộng dồn số lượng vào dòng khớp `sameLine`, khác ghi chú thì tạo dòng mới; chuẩn hóa ghi chú rỗng thành `undefined`.
   - Thêm `splitLineWithNote(items, itemId, note, createId)`: tách 1 ly từ dòng có `qty >= 2` sang dòng mới (`id` mới) mang ghi chú mới; giữ đúng `sentQty` (`dòng cũ = min(sent, N − 1)`, `dòng mới = max(0, sent − (N − 1))`); sau khi tách nếu dòng mới khớp `sameLine` với dòng khác chưa báo bếp (`(i.sentQty ?? 0) === 0`) thì gộp vào dòng đó (bảo toàn `sentQty`), đã báo bếp thì để riêng.
2. **Cập nhật giỏ hàng (`src/features/pos/cartStore.ts`)**:
   - `add(p, modifiers, qty, note)` gọi `addOrderLine`.
   - `setItemNote` chuẩn hóa trim (rỗng thành `undefined`).
   - Thêm `splitItemNote(itemId, note)` gọi `splitLineWithNote`.
3. **Giao diện POS**:
   - `src/features/pos/ModifierPicker.tsx`: thêm khối "Ghi chú" dưới các nhóm size/topping với chip ghi chú nhanh (`hasQuickNote`/`toggleQuickNote` từ `NoteModal.tsx`) và ô "Ghi chú khác", truyền `onAdd(modifiers, qty, note)`. Mỗi lần mở lại state `note` khởi tạo rỗng (`''`).
   - `src/features/pos/PosPage.tsx`: truyền `quickNotes` từ `quickNotesForCategory(category, settings)` vào `ModifierPicker` và nhận `note` ở `onAdd`. Món không có size/topping vẫn gọi `cart.add(p)` ngay một chạm.
   - `src/features/pos/NoteModal.tsx` & `src/features/pos/CartPanel.tsx`: nhận thêm `qty` và `onSplit`; khi `qty >= 2` và ghi chú thay đổi (so `trim().toLowerCase()`) lúc bấm "Xong" (hoặc "Xóa ghi chú" khi đang có ghi chú), chuyển sang bước chọn rõ ràng với 2 nút **"Cả N ly"** (`btn-secondary`) và **"Chỉ 1 ly"** (`btn-primary`), kèm nút **"Quay lại"** (`btn-ghost`). Dòng 1 ly hoặc ghi chú không đổi lưu thẳng như cũ.
4. **Tài liệu & Test**:
   - Cập nhật mục `6. Giỏ hàng` trong `docs/MAY-TRANG-THAI.md` với luật gộp/tách dòng và chia `sentQty`.
   - Tạo `src/domain/order.test.ts` (8 test cho `sameLine`, `addOrderLine`, `splitLineWithNote`, `sentQty`, gộp dòng chưa báo bếp / giữ riêng dòng đã báo bếp).
   - Thêm 3 test trong `src/features/pos/cartStore.test.ts` cho gộp/tách theo ghi chú, tổng tiền không đổi, `dirty`.
   - Thêm 2 test trong `src/domain/table.test.ts` cho `sendToKitchen` sau khi tách dòng (1 trường hợp ly chưa báo bếp tách từ dòng 3 ly đã báo 2; 1 trường hợp dòng 2 ly đã báo bếp tách 1 ly rồi báo bếp lại).

### File đã tạo / sửa (đều nằm trong Phạm vi file)
- Sửa: `src/domain/order.ts`, `src/domain/table.test.ts`, `src/features/pos/cartStore.ts`, `src/features/pos/cartStore.test.ts`, `src/features/pos/ModifierPicker.tsx`, `src/features/pos/NoteModal.tsx`, `src/features/pos/CartPanel.tsx`, `src/features/pos/PosPage.tsx`, `docs/MAY-TRANG-THAI.md`, `docs/tasks/TASK-027-ghi-chu-khi-chon-mon.md`
- Tạo: `src/domain/order.test.ts`

### Lệnh đã chạy và kết quả thật
- `npm run build` (`tsc --noEmit && tsc -p worker --noEmit && vite build`): **đạt** (exit code 0, build `dist/` xong sau 338ms).
- `npm run test` (`vitest run`): **hỏng 1 test** (exit code 1):
  - Đạt: **18/19 file test**, **177/178 test** (gồm toàn bộ 8 test mới trong `src/domain/order.test.ts`, 3 test mới trong `src/features/pos/cartStore.test.ts`, và test tách ly chưa báo bếp từ dòng 3 ly trong `src/domain/table.test.ts`).
  - Hỏng: `src/domain/table.test.ts` → `phiếu bếp` → `dòng 2 ly đã báo bếp → tách 1 ly đổi ghi chú → báo bếp lần nữa không in lại ly nào` (nhận `[{ name: 'A', qty: -1, note: 'Ít đá' }, { name: 'A', qty: 1, note: 'Không đá' }]` thay vì `[]`).

### Vấn đề phát hiện ở file ngoài Phạm vi file (`src/domain/table.ts`)
- Theo `AGY.md`, không sửa `src/domain/table.ts` vì không nằm trong mục `Phạm vi file`.
- Nguyên nhân gốc rễ khiến test báo bếp sau tách ở trên bị hỏng: trong `src/domain/table.ts` (dòng 113–134), `kitchenLines(prev, next)` chỉ tra số đã báo bếp từ bản ghi đã lưu trong DB theo `id` (`const sent = prevById.get(it.id)?.sentQty ?? 0`), bỏ qua `it.sentQty` trên các dòng trong `next`.
- Khi một dòng trong giỏ (`qty: 2, sentQty: 2`) được tách bằng `splitLineWithNote` (chưa lưu DB):
  - Dòng cũ giữ `id` cũ với `qty: 1, sentQty: 1`, nhưng `prev` trong DB vẫn ghi `sentQty: 2` → `kitchenLines` tính `1 - 2 = -1` (in HỦY 1).
  - Dòng mới mang `id` mới với `qty: 1, sentQty: 1`, không có trong `prevById` → `kitchenLines` coi `sent = 0`, tính `1 - 0 = +1` (in thêm 1).
- Gợi ý cho bước nghiệm thu/vòng sau: sửa `kitchenLines` (hoặc cách đối chiếu `prev`/`next` khi tách dòng trong giỏ) ở `src/domain/table.ts` sao cho vẫn giữ được test cũ ở `src/domain/table.test.ts:130` (`sentQty: 99` trên dòng đã tồn tại trong `prev`) đồng thời tôn trọng `sentQty` đã chia sang dòng mới khi tách.

### Chưa thử & giả định / câu hỏi
- **Chưa thử**: chưa mở trình duyệt để bấm thử trực tiếp luồng POS (chọn size + ghi chú trong `ModifierPicker`, sửa ghi chú trong `NoteModal`, kiểm tra trên điện thoại / đo 360px không cuộn ngang, in bill/phiếu bếp thực tế).
- **Giả định**:
  - Ở `splitLineWithNote`, khi dòng mới tách (có thể có `newSent = 1` nếu toàn bộ dòng cũ đã báo bếp) trùng với một dòng khác chưa báo bếp (`(other.sentQty ?? 0) === 0`), hiện gộp vào dòng đó và cộng `sentQty` (`(other.sentQty ?? 0) + newSent`) để không mất tổng `sentQty`. Nếu muốn chỉ gộp khi bản thân dòng mới cũng chưa báo bếp (`newSent === 0`), có thể siết thêm điều kiện ở `src/domain/order.ts`.
  - Khi đang ở `NoteModal` cho dòng `qty >= 2` và ghi chú đã đổi, bấm nút đóng `X` / nhấn `Esc` / chạm nền ngoài sẽ hủy thay đổi (không tự lưu cho cả N ly).
- **Câu hỏi mở**: Chủ dự án / Opus muốn xử lý `kitchenLines` trong `src/domain/table.ts` theo hướng nào (vì `table.test.ts:130` đang test rằng `kitchenLines` bỏ qua `sentQty: 99` trên `next` và chỉ tin `prevById`)? Có cho phép sửa `src/domain/table.ts` ở vòng tiếp theo hay Opus tự sửa khi nghiệm thu?
