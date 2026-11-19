# TASK-035: Phòng gym đợt 3: huấn luyện viên (PT)

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-xhigh`): có phần lõi (database, gói tập, tiền công)

## Mục tiêu

Bán gói PT có PT phụ trách, lễ tân ghi buổi PT (trừ buổi), cuối tháng xem và trả tiền công từng PT. Đặc tả đầy đủ ở
**`docs/KE-HOACH-GYM.md` mục 10**: đọc hết, làm **đúng** tên, kiểu, luật trong đó.

## Tài liệu cần đọc

- `CLAUDE.md`, `AGY.md`, `docs/KE-HOACH-GYM.md` mục 7, 9, 10
- `src/db/schema.ts`, `src/db/seed.ts`, `src/db/hooks.ts`
- `src/domain/membership.ts`, `src/domain/checkin.ts`, `src/domain/order.ts`, `src/domain/report.ts` và test của chúng,
  `src/domain/domain.test.ts`, `src/backup/backup.ts`
- `src/features/frontdesk/*`, `src/features/customers/MemberDetail.tsx`, `src/features/pos/*` (`LevelPicker`,
  `cartStore`, `PayModal`), `src/features/products/ProductForm.tsx`, `src/features/settings/MorePage.tsx`,
  `src/features/settings/CashPage.tsx`, `src/features/reports/*`, `src/printing/reportImage.ts`, `src/App.tsx`
- `src/ui/dialogs.tsx`, `src/index.css`

## Phạm vi file

- `src/db/schema.ts`, `src/db/seed.ts`, `src/db/hooks.ts`
- `src/domain/membership.ts`, `src/domain/checkin.ts`, `src/domain/trainer.ts` (mới), `src/domain/order.ts`,
  `src/domain/report.ts` và các file test tương ứng (được tạo `src/domain/trainer.test.ts`), `src/domain/domain.test.ts`
- `src/backup/backup.ts`
- `src/features/trainers/*` (mới), `src/features/frontdesk/*`, `src/features/customers/*`, `src/features/pos/*`,
  `src/features/products/ProductForm.tsx`, `src/features/settings/MorePage.tsx`, `src/features/reports/*`,
  `src/printing/*`, `src/App.tsx`
- `docs/tasks/TASK-035-gym-huan-luyen-vien.md` (mục Báo cáo)

## Việc cần làm

1. Dữ liệu: `this.version(5).stores({ trainers: 'id' })`, `SCHEMA_VERSION = 5`. **Không sửa version 1–4.**
2. Luật, giao diện: đúng mục 10. Ghi nhiều bảng trong **một** transaction Dexie. Lỗi có mã dùng lại lớp
   `CheckInError` (thêm mã `'no-pt-plan'`).
3. Loại hình khác (cart, cafe, retail) **y như cũ**. Chữ tiếng Việt thường ngày, nút cao ≥ 44px, khổ 360px không cuộn
   ngang, `confirmDialog` / `toast`.
4. Test (bắt buộc):
   - `trainer.test.ts`: `recordPtSession` trừ 1 buổi, ghi `trainerId` + `trainerFee`; không có gói PT → `no-pt-plan`;
     lần 2 trong ngày → `already-today`, `force` ghi được; gói PT hết buổi không dùng được; `undoCheckIn` hoàn buổi;
     `trainerMonthReport`: 2 PT, buổi tháng trước/sau không lọt vào, buổi đã huỷ không tính, đổi `sessionFee` sau khi
     ghi không làm đổi tiền công cũ, đã trả / còn phải trả đúng.
   - `checkin.test.ts`: điểm danh vào phòng không trừ buổi của gói PT (hội viên chỉ có gói PT → `no-plan`).
   - `order.test.ts`: bán gói PT → membership `pt: true`, `trainerId` đúng.
   - `domain.test.ts`: khôi phục file sao lưu version 4 không có `trainers` → thành công; dữ liệu mẫu gym có 2 PT và
     gói PT.
5. Chạy `npm run test` và `npm run build`, cả hai phải đạt. Test cũ bị ảnh hưởng thì sửa cho đúng luật mới và ghi rõ
   trong Báo cáo.

## Điều cấm

- Không sửa file ngoài phạm vi. Không cài package. Không chạy wrangler, không đụng `worker/`, `migrations/`.
- Không sửa `src/domain/orderState.ts`, `shift.ts`. Không sửa thẳng `product.stock`, `customer.debt`.

## Tiêu chí hoàn thành (kiểm tra được)

- [x] `npm run test`, `npm run build` đạt; test mục 4 có và đạt.
- [ ] Bán "Gói PT 12 buổi" chọn Thầy Hùng → Lễ tân hiện "Gói PT: còn 12 buổi · PT Thầy Hùng" → Ghi buổi PT → còn 11.
- [ ] Trang Huấn luyện viên: Thầy Hùng tháng này 1 buổi, 100.000đ → Trả tiền công → còn phải trả 0đ, có khoản chi.
- [ ] Báo cáo tháng có phần Tiền công PT.
- [ ] Loại hình xe cafe / quán / tạp hóa không thấy gì khác.

## Báo cáo

### Đã làm
1. **Cấu trúc dữ liệu & dữ liệu mẫu**:
   - Tăng `SCHEMA_VERSION = 5`, thêm bảng `trainers` (`'id'`) ở `this.version(5)` (giữ nguyên version 1–4), thêm `Trainer`, `ProductPlan.pt`, `OrderItem.trainerId`, `Membership.pt`, `Membership.trainerId`, `CheckIn.trainerId`, `CheckIn.trainerFee`, `CashEntry.trainerId`, `CashEntry.payMonth`, và thêm `'trainers'` vào `TABLE_NAMES`.
   - Thêm dữ liệu mẫu gym: PT `Thầy Hùng` (100.000đ/buổi), `Cô Mai` (120.000đ/buổi) và gói `Gói PT 12 buổi` (2.400.000đ, 2 tháng, 12 buổi, `pt: true`). Loại hình khác không đổi.
   - Đã kiểm tra `src/backup/backup.ts`: đang duyệt theo `TABLE_NAMES` và chấp nhận các bản sao lưu cũ thiếu bảng mới nên không cần sửa file; đã bổ sung test khôi phục bản sao lưu version 4 không có `trainers`.
2. **Logic nghiệp vụ phần lõi**:
   - `src/domain/checkin.ts`: thêm mã `'no-pt-plan'` vào `CheckInErrorCode`, `pickCheckInMembership` bỏ qua gói `pt`, `checkIn` chỉ chặn `already-today` với lượt điểm danh thường (`!ci.trainerId`).
   - `src/domain/trainer.ts`: viết `pickPtMembership`, `recordPtSession` (trừ 1 buổi gói PT hết hạn sớm nhất, chụp `trainerId` + `trainerFee`, báo `no-pt-plan` / `already-today`, hỗ trợ `force`), `saveTrainer`, `setMembershipTrainer`, `payTrainerFee` (tạo khoản chi loại `"Lương nhân viên"`, ghi chú `"Tiền công PT <tên> tháng MM/YYYY"`, gắn `trainerId` và `payMonth`), `summarizeTrainerMonth` và `trainerMonthReport`.
   - `src/domain/order.ts`: `sameLine` phân biệt `trainerId`; `payOrder` ghi `pt: true` và `trainerId` vào `Membership` khi bán gói PT.
   - `src/domain/membership.ts`: bổ sung `gymMemberSummary` để gói tháng sắp hết hạn không bị che bởi gói PT đang còn hạn, đồng thời hội viên chỉ có gói PT vẫn hiện trạng thái hoạt động bình thường.
3. **Giao diện (chỉ `businessType === 'gym'`)**:
   - `src/features/trainers/TrainersPage.tsx`, `src/features/settings/MorePage.tsx`, `src/App.tsx`: thêm mục "Huấn luyện viên" và trang `#/pt` (chọn Tháng này / Tháng trước, thêm/sửa PT, xem buổi dạy, nút **Trả tiền công** chọn Lấy từ két / Chủ trả ngoài).
   - `src/features/products/ProductForm.tsx`: thêm công tắc "Gói PT (có huấn luyện viên kèm)" khi nhập số buổi.
   - `src/features/pos/*` (`cartStore.ts`, `LevelPicker.tsx`, `PosPage.tsx`, `CartLine.tsx`, `CartPanel.tsx`, `PayModal.tsx`) và `src/features/frontdesk/FrontDeskPayModal.tsx`: cho chọn PT phụ trách (có "Chưa chọn") khi bán gói PT ở cả Bán hàng và Lễ tân.
   - `src/features/frontdesk/*` (`frontdesk.ts`, `FrontDeskPage.tsx`): hiện dòng `"Gói PT: còn N buổi · PT <tên>"`, nút **Ghi buổi PT**, modal chọn PT (mặc định PT phụ trách), ghi nhận `"Buổi PT · <tên PT>"` trong danh sách hôm nay và hỗ trợ huỷ hoàn buổi.
   - `src/features/customers/*` (`CustomersPage.tsx`, `MemberDetail.tsx`): xem/đổi PT phụ trách cho gói PT, hiện nhãn `Buổi PT` và tên PT trong lịch sử tới tập.
   - `src/features/reports/ReportsPage.tsx`, `src/printing/reportImage.ts`: thêm phần "Tiền công PT" trong báo cáo tháng và ảnh báo cáo tháng của gym.

### File đã tạo / sửa
- Tạo mới: `src/domain/trainer.ts`, `src/domain/trainer.test.ts`, `src/features/trainers/TrainersPage.tsx`.
- Sửa: `src/db/schema.ts`, `src/db/seed.ts`, `src/db/hooks.ts`, `src/domain/membership.ts`, `src/domain/membership.test.ts`, `src/domain/checkin.ts`, `src/domain/checkin.test.ts`, `src/domain/order.ts`, `src/domain/order.test.ts`, `src/domain/domain.test.ts`, `src/features/products/ProductForm.tsx`, `src/features/pos/cartStore.ts`, `src/features/pos/cartStore.test.ts`, `src/features/pos/LevelPicker.tsx`, `src/features/pos/PosPage.tsx`, `src/features/pos/CartLine.tsx`, `src/features/pos/CartPanel.tsx`, `src/features/pos/PayModal.tsx`, `src/features/frontdesk/frontdesk.ts`, `src/features/frontdesk/frontdesk.test.ts`, `src/features/frontdesk/FrontDeskPayModal.tsx`, `src/features/frontdesk/FrontDeskPage.tsx`, `src/features/customers/CustomersPage.tsx`, `src/features/customers/MemberDetail.tsx`, `src/features/settings/MorePage.tsx`, `src/features/reports/ReportsPage.tsx`, `src/printing/reportImage.ts`, `src/App.tsx`, `docs/tasks/TASK-035-gym-huan-luyen-vien.md`.
- Sửa test cũ bị ảnh hưởng trong `src/domain/domain.test.ts`:
  - `before.schemaVersion` từ `4` → `5` (do tăng `SCHEMA_VERSION = 5`).
  - `plans` trong dữ liệu mẫu gym từ `6` → `7` (do thêm `Gói PT 12 buổi`).

### Lệnh đã chạy và kết quả thật
- `npm run test` (sau lần sửa cuối cùng): **đạt** — 26 file test đạt (`26 passed`), 268 test đạt (`268 passed`), thoát mã `0`.
- `npm run build` (sau lần sửa cuối cùng): **đạt** — `tsc --noEmit && tsc -p worker --noEmit && vite build` thành công, sinh `dist/`, thoát mã `0`.

### Chưa thử
- Mở app thật trên trình duyệt / điện thoại và đo thực tế ở khổ 360px (các luồng bán gói PT ở Bán hàng/Lễ tân, ghi buổi PT, trang Huấn luyện viên, báo cáo tháng + xuất ảnh báo cáo, và đối chiếu hiển thị trên loại hình xe cafe / quán / tạp hóa): **chưa thử**.

### Giả định và câu hỏi còn mở
- **Giả định**:
  - Tiền công đã trả PT được đối chiếu theo `payMonth` (`YYYY-MM`) nếu có (fallback theo `at` nếu bản ghi thiếu `payMonth`), để khi sang đầu tháng mới trả tiền công tháng trước thì khoản trả vẫn trừ vào "Còn phải trả" của đúng tháng trước đó, trong khi sổ chi tiền và báo cáo tài chính vẫn ghi nhận dòng tiền chi vào thời điểm thực trả `at`.
  - Lãi thực trong `monthReport` không trừ trùng phần tiền công PT chưa trả (chỉ tính khoản chi thực tế khi đã tạo `CashEntry` trả lương nhân viên).
  - Trong `recordPtSession` và các danh sách chọn PT, PT đã đánh dấu nghỉ (`active: false`) bị ẩn khỏi danh sách chọn mới và không cho ghi buổi mới, nhưng vẫn hiển thị tên ở lịch sử gói cũ, lịch sử buổi tập và báo cáo tháng của những tháng có phát sinh buổi/chi.
  - Khi bán gói PT ở màn Bán hàng (`PosPage`), nếu `memberLevels` rỗng vẫn mở hộp chọn để chọn PT phụ trách; ở `PayModal` cũng cho chỉnh lại PT phụ trách trước khi thu tiền.
- **Câu hỏi**: Không có điểm tắc nghẽn; nhờ anh/chủ dự án kiểm tra lại 3 giả định trên nếu muốn đổi cách tính.
