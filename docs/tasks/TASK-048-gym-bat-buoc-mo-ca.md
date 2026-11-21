# TASK-048: Gym phải mở ca mới thu tiền được

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-xhigh`). Có phần lõi (`src/domain/`): Opus đọc từng dòng.

## Mục tiêu

Chốt sổ giao tiền (TASK-047) chỉ gom tiền **trong các ca**. Nếu bán lúc chưa mở ca, tiền đó không vào phiếu giao chủ
mà vẫn bị khóa sổ. Chủ dự án chốt (21/11/2026): **với loại hình gym, mọi khoản làm tiền két thay đổi phải có ca đang
mở**. Loại hình khác (cart, cafe, retail) **giữ nguyên** như hiện nay.

## Tài liệu cần đọc

- `CLAUDE.md`, `AGY.md` (mục 4)
- `src/domain/shift.ts` (`getOpenShift`), `src/domain/handover.ts` (cách đọc bảng trong transaction)
- `src/domain/order.ts` (`payOrder`), `src/domain/debt.ts` (`collectDebt`), `src/domain/trainer.ts` (`payTrainerFee`)
- `src/db/schema.ts` (`Settings.businessType`, bảng `settings`), `src/db/hooks.ts` (hook đọc settings, ca)
- Các màn thu tiền: `src/features/frontdesk/FrontDeskPayModal.tsx`, `src/features/frontdesk/FrontDeskPage.tsx`,
  `src/features/pos/PayModal.tsx`, `src/features/pos/PosPage.tsx`, `src/features/customers/AddMemberModal.tsx`,
  `src/features/customers/MemberDetail.tsx`, `src/features/customers/CustomersPage.tsx`,
  `src/features/settings/CashPage.tsx`, `src/features/trainers/TrainersPage.tsx`
- `src/domain/shift.test.ts`, `src/domain/handover.test.ts` (mẫu test `fake-indexeddb`)

## Phạm vi file

- Tạo mới: `src/domain/shiftGuard.ts` + `src/domain/shiftGuard.test.ts`; `src/ui/NeedShiftBanner.tsx`
- Sửa: `src/domain/order.ts`, `src/domain/debt.ts`, `src/domain/trainer.ts`, `src/features/settings/CashPage.tsx`
  (thêm khoản thu chi qua hàm domain mới `addCashEntry` đặt trong `shiftGuard.ts` hoặc `src/domain/handover.ts`), và
  các màn thu tiền ở trên (chỉ thêm banner/khóa nút, không đổi luồng khác)
- Sửa test có sẵn nếu chúng tạo dữ liệu gym mà chưa mở ca (mở ca trong test, **không** nới luật)
- `docs/MAY-TRANG-THAI.md` (thêm 2–3 dòng vào mục "Chốt sổ giao tiền"), `docs/tasks/TASK-048-gym-bat-buoc-mo-ca.md`
  (mục Báo cáo)

## Luật (`shiftGuard.ts`)

- `assertShiftOpenForGym(): Promise<void>`: đọc `settings` (bản ghi duy nhất); nếu `businessType === 'gym'` và **không có
  ca đang mở** (`closedAt == null`, chưa xóa) → ném `Error('Chưa mở ca. Hãy mở ca rồi thu tiền.')`. Loại hình khác hoặc
  chưa có settings → không làm gì. Gọi **bên trong** transaction của thao tác (thêm `db.settings`, `db.shifts` vào danh
  sách bảng của transaction đó).
- Chặn khi chưa mở ca (gym):
  - `payOrder` với `method` là `'cash'` hoặc `'transfer'`. **Ghi nợ (`'debt'`) vẫn cho**, vì không có tiền vào két.
  - `collectDebt` (thu nợ).
  - `payTrainerFee` khi `paidFrom === 'drawer'`. `'outside'` (chủ trả ngoài) vẫn cho.
  - `addCashEntry` (mới, `CashPage` dùng thay cho `db.cashEntries.add`): loại `in`, hoặc `out` với `paidFrom` khác
    `'outside'`. Chi "Chủ trả ngoài" vẫn cho.
- Không chặn: đọc dữ liệu, điểm danh, ghi buổi PT, hủy đơn (đã có luật khóa sổ riêng), mở/chốt ca, chốt sổ.

## Giao diện

- `NeedShiftBanner`: khối nền vàng nhạt (`amber-50`, viền `amber-200`), chữ "Chưa mở ca. Mở ca để bắt đầu thu tiền."
  + nút "Mở ca" (đi tới `/ca`). Chỉ hiện khi gym và không có ca mở (dùng `useLiveQuery`).
- Đặt banner ở đầu: màn Lễ tân, màn Bán hàng (gym), `CashPage` (khi đang chọn Thu tiền hoặc Chi "Lấy từ két"), modal thu
  tiền tại quầy / thu tiền bán hàng / thêm hội viên có thu tiền / thu nợ, màn trả tiền công PT (khi chọn từ két).
- Ở các modal thu tiền: khi chưa mở ca, nút thu tiền mặt / chuyển khoản **bị mờ, không bấm được**, banner nằm ngay trên
  nút. Ghi nợ vẫn bấm được.
- Lỗi từ domain (trường hợp lọt) hiện bằng `toast(..., 'error')`, không làm treo màn.
- Không emoji, không dấu chấm than, chữ "hóa/hủy" kiểu cũ, nút cao ≥ 44px, 360px không cuộn ngang.

## Test bắt buộc (`shiftGuard.test.ts`)

- Gym, chưa mở ca: `payOrder` tiền mặt → lỗi; chuyển khoản → lỗi; ghi nợ → được; `collectDebt` → lỗi;
  `payTrainerFee` từ két → lỗi, chủ trả ngoài → được; `addCashEntry` thu → lỗi, chi từ két → lỗi, chi chủ trả ngoài →
  được.
- Gym, đã mở ca: tất cả các thao tác trên đều được.
- Loại hình `cafe`, chưa mở ca: `payOrder` tiền mặt và `addCashEntry` đều được (không đổi hành vi cũ).
- Chạy lại toàn bộ test cũ: phải đạt (sửa dữ liệu test gym bằng cách mở ca, không nới luật).

## Điều cấm

- Không đổi cấu trúc bảng (`schema.ts`), không tăng `SCHEMA_VERSION`. Không sửa thẳng `product.stock`,
  `customer.debt`. Không đổi hành vi loại hình khác gym.
- Không cài package, không chạy `wrangler`, không triển khai, không commit. Không sửa file ngoài phạm vi.

## Lệnh kiểm tra

`npm run test`, `npm run build` (phải đạt cả hai).

## Báo cáo

### Đã làm gì
- Tạo `src/domain/shiftGuard.ts`:
  - `assertShiftOpenForGym()`: đọc `db.settings.get('main')`, nếu `businessType === 'gym'` và `getOpenShift()` không có ca mở (`closedAt == null`, chưa xóa mềm) thì ném `Error('Chưa mở ca. Hãy mở ca rồi thu tiền.')`. Loại hình khác hoặc chưa có settings thì bỏ qua.
  - `addCashEntry(...)`: kiểm tra `assertShiftOpenForGym()` bên trong transaction `[db.cashEntries, db.settings, db.shifts]` khi `type === 'in'` hoặc `type === 'out'` với `paidFrom !== 'outside'`; chi `paidFrom === 'outside'` vẫn cho ghi.
- Sửa phần domain (gọi `assertShiftOpenForGym()` bên trong transaction và bổ sung `db.settings`, `db.shifts` vào danh sách bảng):
  - `src/domain/order.ts`: `payOrder` chặn khi `method === 'cash' || method === 'transfer'`; `'debt'` vẫn cho phép.
  - `src/domain/debt.ts`: `collectDebt` chặn khi chưa mở ca.
  - `src/domain/trainer.ts`: `payTrainerFee` chặn khi `paidFrom === 'drawer'`; `'outside'` vẫn cho phép.
- Tạo `src/ui/NeedShiftBanner.tsx`:
  - Hook `useNeedsShiftForGym()` (dùng `useSettings()` + `useLiveQuery` gọi `getOpenShift()`).
  - Thành phần `NeedShiftBanner` nền `amber-50`, viền `amber-200`, chữ `"Chưa mở ca. Mở ca để bắt đầu thu tiền."` + nút `"Mở ca"` (`<Link to="/ca">`, `min-h-11`).
- Các chỗ đặt banner và khóa nút:
  - `src/features/frontdesk/FrontDeskPage.tsx`: đặt `<NeedShiftBanner />` ở đầu màn Lễ tân.
  - `src/features/pos/PosPage.tsx`: đặt `<NeedShiftBanner />` ở đầu danh sách hàng màn Bán hàng (chỉ hiện khi `gym` chưa mở ca).
  - `src/features/settings/CashPage.tsx`: đặt `<NeedShiftBanner />` ở đầu trang khi đang chọn `Thu tiền` hoặc `Chi tiền` nguồn `Lấy từ két`; khóa nút `Ghi lại` khi bị chặn; chuyển sang dùng `addCashEntry` và bắt lỗi qua `toastError`.
  - `src/features/frontdesk/FrontDeskPayModal.tsx`: đặt `<NeedShiftBanner />` ngay trên nút trong `footer` và khóa nút thu tiền khi `method !== 'debt'`; `Ghi nợ` vẫn bấm được.
  - `src/features/pos/PayModal.tsx`: đặt `<NeedShiftBanner />` ngay trên nút trong `footer` và khóa nút thanh toán khi `method !== 'debt'`; `Ghi nợ` vẫn bấm được.
  - `src/features/customers/AddMemberModal.tsx`: đặt `<NeedShiftBanner />` ngay trên nút trong `footer` và khóa nút khi có chọn gói và `method !== 'debt'`; chỉ tạo hồ sơ hoặc `Ghi nợ` vẫn bấm được.
  - `src/features/customers/MemberDetail.tsx`: trong mục `Thu nợ` (`customer.debt > 0`), đặt `<NeedShiftBanner />` ngay trên nút `Xác nhận đã thu` và khóa nút này khi chưa mở ca.
  - `src/features/trainers/TrainersPage.tsx` (`PayTrainerModal`): đặt `<NeedShiftBanner />` ngay trên nút trong `footer` và khóa nút `Xác nhận trả` khi `paidFrom === 'drawer'`; `Chủ trả ngoài` vẫn bấm được.
  - Ghi chú về `src/features/customers/CustomersPage.tsx`: không sửa file này vì `GymMembersPage` không có thao tác thu tiền trực tiếp (chỉ mở `AddMemberModal` và `MemberDetail` đã xử lý ở trên), còn `RetailCustomersPage` chỉ dùng cho loại hình khác `gym`.
- Test & tài liệu:
  - Tạo `src/domain/shiftGuard.test.ts`: kiểm tra đủ các trường hợp gym chưa mở ca (tiền mặt, chuyển khoản, ghi nợ, thu nợ, trả công PT từ két/ngoài két, thu chi khác, các thao tác không bị chặn như lưu đơn chờ/hủy đơn/điểm danh/ghi buổi PT/mở-chốt ca/chốt sổ), gym đã mở ca, và loại hình `cafe` chưa mở ca.
  - Sửa `src/domain/domain.test.ts`: mở ca (`await openShift(0)`) trước `payOrder` tiền mặt trong test `"xuất rồi khôi phục giữ nguyên memberships và dữ liệu gym"`.
  - Cập nhật `docs/MAY-TRANG-THAI.md` (mục 9 "Chốt sổ giao tiền"): thêm 2 gạch đầu dòng về luật bắt buộc mở ca ở phòng gym.

### File tạo mới và chỉnh sửa
- Tạo mới: `src/domain/shiftGuard.ts`, `src/domain/shiftGuard.test.ts`, `src/ui/NeedShiftBanner.tsx`
- Sửa: `src/domain/order.ts`, `src/domain/debt.ts`, `src/domain/trainer.ts`, `src/domain/domain.test.ts`, `src/features/frontdesk/FrontDeskPage.tsx`, `src/features/frontdesk/FrontDeskPayModal.tsx`, `src/features/pos/PosPage.tsx`, `src/features/pos/PayModal.tsx`, `src/features/customers/AddMemberModal.tsx`, `src/features/customers/MemberDetail.tsx`, `src/features/settings/CashPage.tsx`, `src/features/trainers/TrainersPage.tsx`, `docs/MAY-TRANG-THAI.md`, `docs/tasks/TASK-048-gym-bat-buoc-mo-ca.md`

### Lệnh đã chạy và kết quả thật
- `npm run test` (sau khi sửa `src/domain/domain.test.ts`): thoát mã `0` — `36 passed (36)` file test, `330 passed (330)` test (trước khi sửa `domain.test.ts` có 1 test gym chưa mở ca bị chặn đúng như dự kiến, 329/330 đạt).
- `npm run build` (sau tất cả chỉnh sửa code): thoát mã `0` — `tsc --noEmit`, `tsc -p worker --noEmit`, `tsc -p tap --noEmit`, `vite build`, `vite build -c vite.config.tap.ts` đều thành công.

### Giả định đã đặt
- Khi `useLiveQuery` ở lần render đầu tiên chưa trả kết quả (`hasOpen === undefined`), `useNeedsShiftForGym()` trả `false` để tránh nháy banner vàng lúc đang có ca mở; nếu người dùng bấm lọt trong vài mili-giây đầu, domain transaction vẫn chặn và hiện lỗi qua `toastError`.
- Ở các modal và form có chọn nguồn/hình thức (`FrontDeskPayModal`, `PayModal`, `AddMemberModal`, `CashPage`, `PayTrainerModal`), banner ẩn khi người dùng chọn nhánh không làm thay đổi tiền két (`Ghi nợ`, `Chủ trả ngoài`, hoặc không chọn gói ở `AddMemberModal`) để tránh gây hiểu nhầm khi nút đang cho phép bấm.
- Ngoài các modal thu tiền, ở `CashPage` (khi chọn Thu tiền hoặc Chi từ két) và `PayTrainerModal` (khi chọn từ két) cũng khóa nút ghi/xác nhận để đồng bộ với banner cảnh báo.

### Việc chưa thử
- Chưa mở app thật trên trình duyệt hoặc điện thoại để kiểm tra hiển thị thực tế, luồng bấm nút "Mở ca" đi tới `/ca`, và đo kiểm ở khung 360px không cuộn ngang.
