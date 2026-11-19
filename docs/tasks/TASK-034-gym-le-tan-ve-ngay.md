# TASK-034: Phòng gym đợt 2: quầy lễ tân, vé ngày, điểm danh tuỳ chọn

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-xhigh`): có phần lõi (database, đơn hàng, gói tập)

## Lưu ý: làm tiếp lần 2

Lần chạy trước bị ngắt giữa chừng. Đã có thay đổi chưa xong trong: `schema.ts`, `seed.ts`, `hooks.ts`,
`membership.ts`, `checkin.ts`, `order.ts`, `report.ts` và test của chúng, `pos/*` (`PaymentSections.tsx`,
`PayModal`, `LevelPicker`, `BarcodeScanner`, `cartStore`, `PosPage`), `printing/memberCard.ts`. **Không làm lại từ
đầu**: đọc các file đó, đối chiếu với mục 9, sửa chỗ thiếu/sai, rồi làm phần còn lại (màn Lễ tân
`src/features/frontdesk/*`, thẻ hội viên, cài đặt điểm danh, danh sách/chi tiết hội viên, báo cáo, menu). Chạy
`npm run test` trước để biết đang hỏng chỗ nào.

## Mục tiêu

Lễ tân tìm hội viên → thấy tình trạng → thu vé ngày hoặc tiền tháng → lưu, trong một màn. Gói tháng tự hết theo
ngày (không cần điểm danh); điểm danh là tuỳ chọn của từng phòng; gói buổi trừ buổi khi điểm danh. Đặc tả đầy đủ ở
**`docs/KE-HOACH-GYM.md` mục 9**: đọc hết, làm **đúng** tên, kiểu, luật trong đó.

## Tài liệu cần đọc

- `CLAUDE.md`, `AGY.md`, `docs/KE-HOACH-GYM.md` mục 7 và 9, `docs/MAY-TRANG-THAI.md`
- `src/db/schema.ts`, `src/db/seed.ts`, `src/db/hooks.ts`
- `src/domain/membership.ts` + test, `src/domain/order.ts` (`payOrder`, `cancelOrder`) + test, `src/domain/util.ts`
- `src/backup/backup.ts`, `src/domain/domain.test.ts` (test sao lưu, dữ liệu mẫu gym)
- `src/features/customers/*` (`CustomersPage`, `MemberDetail`, `CustomerPicker`), `src/features/pos/*` (`PayModal`,
  `LevelPicker`, `BarcodeScanner`, `ReceiptModal`, `cartStore.ts`), `src/features/settings/SettingsPage.tsx`,
  `src/features/reports/ReportsPage.tsx`, `src/domain/report.ts`, `src/printing/*` (vẽ ảnh, chia sẻ),
  `src/domain/vietqr.ts`, `src/ui/navItems.ts`, `src/ui/Layout.tsx`, `src/App.tsx`
- `src/ui/dialogs.tsx`, `src/index.css`

## Phạm vi file

- `src/db/schema.ts`, `src/db/seed.ts`, `src/db/hooks.ts`
- `src/domain/membership.ts`, `src/domain/membership.test.ts`, `src/domain/checkin.ts` (mới),
  `src/domain/checkin.test.ts` (mới), `src/domain/order.ts`, `src/domain/order.test.ts`, `src/domain/report.ts`,
  `src/domain/report.test.ts`, `src/domain/domain.test.ts`
- `src/backup/backup.ts`
- `src/features/frontdesk/*` (mới), `src/features/customers/*`, `src/features/pos/*`,
  `src/features/settings/SettingsPage.tsx`, `src/features/reports/*`, `src/printing/*`
- `src/ui/navItems.ts`, `src/ui/navItems.test.ts`, `src/ui/Layout.tsx`, `src/App.tsx`
- `docs/tasks/TASK-034-gym-le-tan-ve-ngay.md` (mục Báo cáo)

## Việc cần làm

1. Dữ liệu: `this.version(4).stores({ checkIns: 'id, customerId, membershipId, dayKey, at' })`,
   `SCHEMA_VERSION = 4`. **Không sửa version 1, 2, 3.**
2. Luật: đúng mục 9 "Luật". Mọi ghi nhiều bảng nằm trong **một** transaction Dexie. Lỗi có mã (để giao diện hỏi
   lại): dùng lớp lỗi riêng có trường `code` (`'no-plan'`, `'already-today'`).
3. `payOrder`: gói **ngày** không có hội viên → không lỗi, không tạo membership; gói tháng/buổi vẫn lỗi
   "Gói tập cần chọn hội viên". Gói ngày có hội viên → membership + checkIn cùng transaction. `cancelOrder` xoá mềm
   checkIn gắn gói của đơn đó. Hội viên chưa có cấp mà mua gói có cấp → ghi `customer.level` (cùng transaction).
   Để biết cấp đã chọn: thêm trường không bắt buộc `OrderItem.level?: string` lúc chọn cấp ở `LevelPicker`.
4. Giao diện: đúng mục 9 "Giao diện". Màn thu tiền gọn ở Lễ tân **dùng chung** luồng thanh toán hiện có
   (`payOrder`, QR chuyển khoản, bill), không viết lại cách tính tiền. Loại hình khác (cart, cafe, retail) **y như
   cũ**. Chữ tiếng Việt thường ngày, nút cao ≥ 44px, khổ 360px không cuộn ngang, `confirmDialog` / `toast`.
5. Test (bắt buộc):
   - `checkin.test.ts`: gói buổi trừ 1 buổi; ưu tiên gói buổi trước gói tháng; gói tháng không trừ gì; hết hạn /
     bảo lưu / chưa có gói → lỗi `no-plan`, `force` tạo lượt không có gói; điểm danh lần 2 trong ngày bằng gói buổi
     → lỗi `already-today`; `undoCheckIn` hoàn buổi, chỉ trong ngày.
   - `membership.test.ts`: gói ngày `endDay` đúng (1 ngày, qty 3 → 3 ngày); gói ngày không làm gói tháng nối theo;
     `nextPaymentDay` (gói 2026-11-10 → 2026-12-09 thì 2026-12-10; có gia hạn nối tiếp thì lấy cuối chuỗi).
   - `order.test.ts`: vé ngày không hội viên → đơn bình thường, không membership/checkIn; vé ngày có hội viên →
     membership + checkIn; huỷ đơn → membership huỷ, checkIn xoá mềm; ghi cấp cho hội viên chưa có cấp, **không**
     ghi đè khi đã có cấp.
   - `domain.test.ts`: khôi phục file sao lưu version 3 không có `checkIns` → thành công; dữ liệu mẫu gym có vé ngày.
6. Chạy `npm run test` và `npm run build`, cả hai phải đạt. Sửa các test cũ bị ảnh hưởng cho đúng luật mới, ghi rõ
   trong Báo cáo test nào đã sửa và vì sao.

## Điều cấm

- Không sửa file ngoài phạm vi. Không cài package. Không chạy wrangler, không đụng `worker/`, `migrations/`.
- Không sửa `src/domain/orderState.ts`, `shift.ts`. Không sửa thẳng `product.stock`, `customer.debt`.

## Tiêu chí hoàn thành (kiểm tra được)

- [ ] `npm run test`, `npm run build` đạt; test mục 5 có và đạt.
- [ ] Phòng gym mở app → thanh dưới có "Lễ tân". Gõ tên hội viên → thẻ hội viên → Thu vé ngày → Đã thu → có đơn,
      lịch sử tới tập có hôm nay.
- [ ] Không bật điểm danh: không thấy nút Điểm danh với hội viên chỉ có gói tháng; hội viên gói buổi vẫn có.
- [ ] Gói tháng mua 10/11 hiện "Đóng tiếp 10/12".
- [ ] Thẻ hội viên có QR; quét QR ở Lễ tân mở đúng hội viên.
- [ ] Loại hình xe cafe / quán / tạp hóa không thấy gì khác.

## Báo cáo

### 1. Đã làm gì, file nào tạo hoặc đổi

**Đối chiếu phần đã có từ lần chạy trước:** đã đọc và đối chiếu với `docs/KE-HOACH-GYM.md` mục 9 các file đã sửa sẵn (`src/db/schema.ts`, `src/db/seed.ts`, `src/db/hooks.ts`, `src/domain/membership.ts`, `src/domain/checkin.ts`, `src/domain/order.ts`, `src/domain/report.ts` cùng các file test, `src/domain/domain.test.ts`, `src/backup/backup.ts`, `src/features/pos/PaymentSections.tsx`, `PayModal.tsx`, `LevelPicker.tsx`, `BarcodeScanner.tsx`, `cartStore.ts`, `PosPage.tsx`, `src/printing/memberCard.ts`). Các phần này đã khớp đặc tả và test đạt nên giữ nguyên.

**File mới tạo:**
- `src/features/frontdesk/frontdesk.ts`: các hàm thuần `filterMembers` (tìm không dấu theo tên/SĐT hoặc mã QR `SBH-HV:<id>`), `dueMembersList`, `canShowCheckIn`, `pickDefaultLevel`, `buildPlanOrderItem`.
- `src/features/frontdesk/frontdesk.test.ts`: 4 test Vitest cho các hàm thuần của màn Lễ tân.
- `src/features/frontdesk/FrontDeskPayModal.tsx`: màn thu tiền gọn tại Lễ tân (hỗ trợ cả Thu vé ngày và Đóng tiền tháng / Gia hạn, không qua giỏ hàng), chọn cấp độ mặc định theo hội viên, dùng chung `PaymentMethodTabs`, `CashPaymentSection`, `TransferPaymentSection`, `orderQrPayload`, `calcTotals`, `payOrder`.
- `src/features/frontdesk/FrontDeskPage.tsx`: màn Lễ tân (`#/le-tan`) với ô tìm hội viên, nút Quét thẻ (`BarcodeScanner` QR `SBH-HV:<id>`), danh sách "Hôm nay đã vào" và "Sắp đến ngày đóng tiền", thẻ hội viên lớn (trạng thái, Đóng tiền tiếp / Còn N buổi, nợ, Điểm danh theo `gymCheckIn` hoặc gói buổi, hỏi "Hội viên đã hết hạn. Vẫn cho vào?" kèm nút nhanh "Thu vé ngày", hỏi lại khi điểm danh lần 2 gói buổi, hoàn tác lượt điểm danh), thêm nhanh hội viên khi không tìm thấy rồi mở thẻ hội viên đó, và mở `ReceiptModal` để in/chia sẻ bill sau khi thu tiền.

**File đã sửa:**
- `src/features/pos/PrintModal.tsx`: thêm prop tùy chọn `shareTitle` để chia sẻ ảnh thẻ hội viên đúng tiêu đề.
- `src/features/customers/CustomersPage.tsx`: đổi hiển thị gói tháng từ `"đến dd/mm"` sang `"Đóng tiếp dd/mm"` theo `nextPaymentDay`; sắp xếp nhóm "Sắp hết" theo hạn cuối chuỗi `summary.endDay`.
- `src/features/customers/MemberDetail.tsx`: thêm nút **"Thẻ hội viên"** (xem, in, chia sẻ ảnh từ `renderMemberCard`), hiển thị hạn cuối chuỗi gia hạn nối tiếp và `"Đóng tiếp dd/mm"` ở khung Gói hiện tại, thêm mục **"Lịch sử tới tập"** (`useCustomerCheckIns`).
- `src/features/settings/SettingsPage.tsx`: thêm mục **"Điểm danh"** (chỉ hiện khi `businessType === 'gym'`) với công tắc `"Điểm danh khi hội viên tới"` (mặc định tắt) và dòng giải thích đúng đặc tả.
- `src/features/reports/ReportsPage.tsx`: thêm khung **"Hoạt động phòng tập"** (chỉ hiện khi `businessType === 'gym'`) gọi `summarizeGymActivity`, hiển thị `"Lượt tập hôm nay"` / `"Lượt tập"` và `"Vé ngày bán được"`.
- `src/ui/navItems.ts`, `src/ui/navItems.test.ts`, `src/ui/Layout.tsx`, `src/App.tsx`: thêm route `/le-tan` (chỉ cho `gym`), đưa nút `"Lễ tân"` lên đầu thanh điều hướng dưới khi là gym (giữ nguyên các loại hình khác), chỉnh padding `px-0.5` khi có 5 nút trên thanh dưới, thêm test trong `navItems.test.ts`.

### 2. Test cũ bị sửa
- Không sửa test cũ nào; toàn bộ test cũ vẫn giữ nguyên và chạy đạt.

### 3. Lệnh đã chạy và kết quả thật
- `npm run test` → **đạt** (25 file test passed, 251 tests passed, exit code 0).
- `npm run build` → **đạt** (`tsc --noEmit && tsc -p worker --noEmit && vite build` thành công, tạo `dist/`, exit code 0).

### 4. Việc chưa tự kiểm được (chưa thử)
- Mở ứng dụng thực tế trên trình duyệt hoặc điện thoại: **chưa thử**.
- Kiểm tra hiển thị và không cuộn ngang ở khổ 360px (gồm thanh dưới 5 nút của gym): **chưa thử**.
- Thao tác trực tiếp các luồng UI (quét QR camera, thu vé ngày, đóng tiền tháng, in/chia sẻ thẻ hội viên, bật/tắt điểm danh, xem báo cáo ngày, kiểm tra loại hình cafe/tạp hóa trên trình duyệt): **chưa thử**.

### 5. Giả định đã đặt và ghi chú ngoài phạm vi
- **Thanh điều hướng dưới của phòng gym:** để `"Lễ tân"` là nút đầu tiên mà vẫn giữ đủ `"Bán hàng"`, `"Đơn hàng"`, `"Hội viên"`, `"Thêm"` (do `MorePage.tsx` nằm ngoài phạm vi file), phòng gym dùng 5 nút trên thanh dưới (`Lễ tân`, `Bán hàng`, `Đơn hàng`, `Hội viên`, `Thêm`); các loại hình khác giữ nguyên 4 nút.
- **Mã đơn VietQR ở `FrontDeskPayModal`:** dùng `nextCode(Date.now())` để lấy mã đơn dự kiến hiển thị QR chuyển khoản thay vì lưu đơn chờ trước vào DB, tránh phát sinh đơn chờ rác nếu người dùng đóng màn thu tiền mà chưa bấm "Đã thu".
- **Hủy lượt gắn vé ngày:** ở danh sách "Hôm nay đã vào" và "Lịch sử tới tập", lượt `checkIn` tự tạo từ vé ngày không hiện nút Huỷ lẻ để tránh lệch giữa lịch sử tập và đơn vé ngày (huỷ vé ngày thực hiện qua chức năng Huỷ đơn).
- **Ngoài phạm vi file (không sửa):** `src/features/products/ProductForm.tsx` hiện chỉ cho nhập `months` (từ 1 trở lên) và `sessions`, chưa có ô nhập `days` để tự tạo/sửa thêm món gói theo ngày ngoài `"Vé tập 1 ngày"` trong dữ liệu mẫu.

### 6. Câu hỏi còn mở
- Thanh điều hướng dưới khi là phòng gym dùng 5 nút (`Lễ tân`, `Bán hàng`, `Đơn hàng`, `Hội viên`, `Thêm`) có ổn trên điện thoại nhỏ không, hay muốn gộp bớt một mục vào `MorePage.tsx` để giữ 4 nút?
- Có cần bổ sung thêm ô nhập "Số ngày" (`days`) trong `src/features/products/ProductForm.tsx` ở task tiếp theo để chủ phòng gym tự tạo thêm gói theo ngày (ví dụ vé tuần 7 ngày) không?
