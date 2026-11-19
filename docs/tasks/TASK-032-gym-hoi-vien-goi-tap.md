# TASK-032: Phòng gym đợt 1: hội viên và gói tập

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-xhigh`): có phần lõi (database, đơn hàng)

## Mục tiêu

Thêm loại hình "Phòng tập gym": bán gói tập theo tháng / theo buổi cho hội viên, giá theo cấp độ học viên, xem hội
viên còn hạn / sắp hết / hết hạn, gia hạn, bảo lưu. Đặc tả đầy đủ ở **`docs/KE-HOACH-GYM.md` mục 7**: đọc hết, làm
**đúng** tên, kiểu, luật trong đó. Các mục khác trong file đó là đợt sau, **không làm**.

## Tài liệu cần đọc

- `CLAUDE.md` (quy tắc dữ liệu, giao diện), `AGY.md`, `docs/KE-HOACH-GYM.md` mục 7, `docs/MAY-TRANG-THAI.md`
- `src/db/schema.ts` (cách thêm version, `TABLE_NAMES`, `MODULE_PRESETS`), `src/db/seed.ts`, `src/db/hooks.ts`
- `src/domain/order.ts` (`payOrder`, `cancelOrder`), `src/domain/util.ts` (`dayKey`), `src/domain/order.test.ts`,
  `src/domain/domain.test.ts` (cách test với Dexie giả)
- `src/backup/backup.ts` và test của nó
- `src/features/onboarding/Onboarding.tsx`, `src/features/customers/*`, `src/features/products/ProductForm.tsx`,
  `src/features/pos/*` (`PosPage`, `CartPanel`, `PayModal`, `ModifierPicker`, `cartStore.ts`),
  `src/features/settings/SettingsPage.tsx`, `src/App.tsx` (menu, đường dẫn)
- `src/ui/dialogs.tsx`, `src/index.css`

## Phạm vi file

- `src/db/schema.ts`, `src/db/seed.ts`, `src/db/hooks.ts`
- `src/domain/membership.ts` (mới), `src/domain/membership.test.ts` (mới), `src/domain/order.ts`,
  `src/domain/order.test.ts`
- `src/backup/backup.ts` và file test backup có sẵn
- `src/features/onboarding/Onboarding.tsx`, `src/features/customers/*` (được tạo file mới trong thư mục này),
  `src/features/products/ProductForm.tsx`, `src/features/pos/*`, `src/features/settings/SettingsPage.tsx`,
  `src/App.tsx`
- `docs/tasks/TASK-032-gym-hoi-vien-goi-tap.md` (mục Báo cáo)

## Việc cần làm

1. Dữ liệu: đúng mục 7 "Dữ liệu". `this.version(3).stores({ memberships: 'id, customerId, orderId, endDay' })`,
   `SCHEMA_VERSION = 3`. **Không sửa version 1, 2.** Thêm `memberships` vào `ShopDB` và `TABLE_NAMES`.
2. `src/domain/membership.ts`: các hàm thuần đúng mục 7 "Luật" (nhận `today` dạng `YYYY-MM-DD`, không gọi
   `Date.now()` bên trong hàm thuần), thêm hàm ghi `pauseMembership(id)`, `resumeMembership(id)` (transaction,
   cập nhật `updatedAt`).
3. `src/domain/order.ts`: đúng mục 7 "Bán gói". Kiểm "phải có hội viên" **trước khi ghi gì**, ném lỗi bằng
   `new Error('Gói tập cần chọn hội viên')`.
4. Giao diện: đúng mục 7 "Giao diện". Loại hình khác (cart, cafe, retail) phải **y như cũ**. Chữ tiếng Việt thường
   ngày, nút cao ≥ 44px, dùng class chung trong `src/index.css`, hỏi bằng `confirmDialog`, báo bằng `toast`.
   Khổ 360px không cuộn ngang.
5. Test (bắt buộc):
   - `membership.test.ts`: `addMonths` (31/01 → 28/02 năm thường, 29/02 năm nhuận, 31/12 → 31/01 năm sau),
     `planEndDay`, `renewalStart` (chưa có gói; còn gói; gói đã hết; gói đã huỷ bị bỏ qua; gói theo buổi luôn từ hôm
     nay), `membershipStatus` đủ 6 trạng thái, `daysLeft`, bảo lưu rồi tiếp tục sau 5 ngày → `endDay` cộng 5,
     tiếp tục cùng ngày → không cộng.
   - `order.test.ts`: thanh toán đơn có gói + hội viên → tạo đúng membership (số tháng × qty, nối tiếp gói cũ); hai
     dòng gói tháng trong cùng đơn nối tiếp nhau; đơn có gói không có khách → lỗi và **không** có đơn, kho, nợ,
     membership nào được ghi; huỷ đơn → membership có `cancelledAt`; lưu đơn chờ không tạo membership.
   - Backup: khôi phục file sao lưu `schemaVersion: 2` không có `memberships` → thành công; xuất rồi khôi phục giữ
     nguyên memberships.
6. Chạy `npm run test` và `npm run build`, cả hai phải đạt.

## Điều cấm

- Không sửa file ngoài phạm vi. Không cài package. Không chạy wrangler, không đụng `worker/`, `migrations/`.
- Không sửa `src/domain/orderState.ts`, không đổi hành vi bán hàng của các loại hình khác.
- Không sửa thẳng `product.stock`, `customer.debt` (đi qua `moveStock`, `addDebtEntry`).

## Tiêu chí hoàn thành (kiểm tra được)

- [x] `npm run test`, `npm run build` đạt.
- [x] Các test ở mục 5 có và đạt.
- [ ] Thiết lập tiệm mới chọn "Phòng tập gym" → có dữ liệu mẫu gói tập, đồ uống, 3 cấp độ.
- [ ] Bán "Gói 1 tháng · Sinh viên" cho một hội viên → trang Hội viên hiện "Còn hạn, đến <ngày>".
- [ ] Gia hạn thêm 1 tháng → ngày hết hạn nối tiếp ngày cũ. Bảo lưu / tiếp tục chạy đúng.
- [ ] Loại hình xe cafe / quán / tạp hóa không thấy gì khác.

## Báo cáo

### Đã làm gì
1. **Cấu trúc dữ liệu (`src/db/schema.ts`, `src/db/seed.ts`, `src/db/hooks.ts`)**:
   - Tăng `SCHEMA_VERSION = 3`, thêm `version(3).stores({ memberships: 'id, customerId, orderId, endDay' })` (giữ nguyên version 1, 2), thêm `'memberships'` vào `ShopDB` và `TABLE_NAMES`.
   - Thêm `'gym'` vào `BusinessType`, `BUSINESS_LABELS`, `MODULE_PRESETS`, `DEFAULT_QUICK_NOTES`; thêm `Settings.memberLevels`, `ProductPlan` (`Product.plan`), `Customer.level`, `Customer.birthday`, `Membership`.
   - Thêm dữ liệu mẫu `'gym'` trong `seedSampleData`: nhóm `"Gói tập"` (5 gói `trackStock: false`, giá `Thường` / `Sinh viên` -15% / `VIP` +30% làm tròn nghìn) và `"Đồ uống"` (3 món `trackStock: true`).
   - Thêm `useMemberships`, `useCustomerMemberships`, `addMemberLevel`, `renameMemberLevel`, `removeMemberLevel` (transaction cập nhật đồng bộ `settings.memberLevels`, `product.plan.levelPrices`, `customer.level`).
2. **Nghiệp vụ gói tập & đơn hàng (`src/domain/membership.ts`, `src/domain/order.ts`)**:
   - Tạo `src/domain/membership.ts`: `addMonths`, `planEndDay`, `renewalStart`, `membershipStatus` (6 trạng thái), `daysLeft`, `memberSummary`, `applyPause`, `applyResume`, `pauseMembership`, `resumeMembership` (transaction, cập nhật `updatedAt`), `planPrice`, `fmtDay`, `fmtShortDay`.
   - Cập nhật `src/domain/order.ts`: `payOrder` kiểm tra đơn có gói phải có `customerId` trước khi ghi bất kỳ bảng nào (ném `Error('Gói tập cần chọn hội viên')`), tạo membership cho từng dòng gói (`months * qty`, `sessions * qty`, nối tiếp cả giữa các dòng trong cùng đơn), `cancelOrder` gắn `cancelledAt` cho membership theo `orderId`, `sameLine` phân biệt theo `name`/`price` để hai mức giá/cấp của cùng gói không bị gộp dòng.
3. **Giao diện (chỉ kích hoạt khi `businessType === 'gym'`, các loại hình khác giữ nguyên)**:
   - `src/features/onboarding/Onboarding.tsx`: thêm lựa chọn `"Phòng tập gym"`, gắn `memberLevels: ['Thường', 'Sinh viên', 'VIP']` khi bật dữ liệu mẫu.
   - `src/features/settings/SettingsPage.tsx`: mục `"Cấp độ học viên"` (thêm / đổi tên cập nhật sang gói & hội viên / xóa có `confirmDialog`).
   - `src/features/products/ProductForm.tsx`: công tắc `"Đây là gói tập"`, số tháng, số buổi, giá theo từng cấp độ; khóa `trackStock: false` khi là gói tập.
   - `src/features/pos/*`: `LevelPicker.tsx` (hộp chọn cấp độ, mặc định cấp của hội viên đang gắn vào đơn, thêm dòng `"<tên gói> · <cấp>"`), `cartStore.ts` (nhận tên/giá theo cấp), `CartPanel.tsx` (nút `"Chọn hội viên"`), `PayModal.tsx` (chặn thanh toán nếu có gói mà chưa chọn hội viên, toast `"Chọn hội viên cho gói tập"` và mở `CustomerPicker`), `PosPage.tsx` (dải `"N hội viên sắp hết hạn"` bấm mở `/customers?filter=expiring`).
   - `src/features/customers/*` & `src/App.tsx`: `CustomersPage.tsx` (danh sách Hội viên có chip trạng thái, `"đến dd/mm"` / `"còn N buổi"`, lọc `Tất cả / Còn hạn / Sắp hết / Hết hạn`, sắp xếp sắp hết lên đầu; form thêm hội viên có cấp độ và ngày sinh), `MemberDetail.tsx` (SĐT bấm gọi `tel:`, sửa cấp độ/ngày sinh, gói đang dùng, lịch sử gói, nút Gia hạn / Bảo lưu / Tiếp tục tập dùng `confirmDialog`), `CustomerPicker.tsx` (đổi chữ sang hội viên khi là gym), `App.tsx` (thêm route alias `hoi-vien`).
4. **Test**:
   - Tạo `src/domain/membership.test.ts` (hàm thuần + bảo lưu/tiếp tục + quản lý cấp độ).
   - Cập nhật `src/domain/order.test.ts` (đơn gói + hội viên, nối tiếp trong đơn và nối tiếp gói cũ, thiếu hội viên không ghi gì, huỷ đơn gắn `cancelledAt`, đơn chờ không tạo gói).
   - Cập nhật `src/domain/domain.test.ts` (khôi phục sao lưu `schemaVersion: 2` không có `memberships`, xuất/nhập giữ nguyên `memberships`, dữ liệu mẫu gym).

### Danh sách file tạo mới / sửa đổi
- Tạo mới: `src/domain/membership.ts`, `src/domain/membership.test.ts`, `src/features/pos/LevelPicker.tsx`, `src/features/customers/MemberDetail.tsx`
- Sửa đổi: `src/db/schema.ts`, `src/db/seed.ts`, `src/db/hooks.ts`, `src/domain/order.ts`, `src/domain/order.test.ts`, `src/domain/domain.test.ts`, `src/features/onboarding/Onboarding.tsx`, `src/features/settings/SettingsPage.tsx`, `src/features/products/ProductForm.tsx`, `src/features/pos/cartStore.ts`, `src/features/pos/PosPage.tsx`, `src/features/pos/CartPanel.tsx`, `src/features/pos/PayModal.tsx`, `src/features/customers/CustomerPicker.tsx`, `src/features/customers/CustomersPage.tsx`, `src/App.tsx`, `docs/tasks/TASK-032-gym-hoi-vien-goi-tap.md`

### Lệnh đã chạy và kết quả thật
- `npm run test` (sau lần sửa cuối cùng): đạt — `Test Files 22 passed (22)`, `Tests 222 passed (222)` (36.14s).
- `npm run build` (`tsc --noEmit && tsc -p worker --noEmit && vite build`): đạt — exit code 0, build `dist/` thành công.

### Việc chưa thử
- Mở app chạy thật trên trình duyệt ở khổ điện thoại / 360px, kiểm tra cuộn ngang, bấm các luồng giao diện (Onboarding gym, bán gói trên PosPage, Hội viên, Bảo lưu, Sửa món, Cài đặt): **chưa thử** (chỉ kiểm tra bằng Vitest và TypeScript/Vite build).
- Bấm gọi `tel:` trên điện thoại thật: **chưa thử**.

### Ghi chú ngoài phạm vi file & giả định / câu hỏi
- **Menu ngoài phạm vi file**: Nhãn thanh điều hướng dưới (`"Sổ nợ"` cho `/customers`) nằm ở `src/ui/navItems.ts` (và `src/ui/Layout.tsx` gọi `navItems(useSettings().modules)`), còn mục trong trang Thêm (`"Khách hàng & nợ"`) nằm ở `src/features/settings/MorePage.tsx`. Ba file này không nằm trong `Phạm vi file` của task nên chưa sửa; cần mở rộng task/sửa thêm nếu muốn đổi chữ trên thanh điều hướng dưới và trang Thêm thành `"Hội viên"` khi `businessType === 'gym'`.
- **Giả định**:
  - Bộ lọc `"Còn hạn"` ở danh sách Hội viên hiện gồm cả trạng thái `active` và `expiring` (những hội viên hiện vẫn còn hiệu lực tập), còn `"Sắp hết"` lọc riêng `expiring`.
  - Khi xóa một cấp độ học viên trong Cài đặt, hệ thống hỏi xác nhận bằng `confirmDialog` rồi xóa luôn khóa giá đó trong `levelPrices` của các gói và xóa `level` trên các hội viên đang mang cấp đó để tránh dữ liệu mồ côi.
  - Khi bấm `"Gia hạn"` ở chi tiết hội viên mà giỏ hàng đang có món chưa lưu (`dirty`), hệ thống hỏi xác nhận trước khi xóa giỏ để bắt đầu đơn mới gắn hội viên đó.
