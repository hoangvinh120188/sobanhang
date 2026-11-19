# TASK-033: Chốt ca gửi báo cáo, chốt tháng, chi phí theo loại

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-xhigh`): có phần lõi (chốt ca, báo cáo tiền)

## Mục tiêu

Nhân viên trực ghi chi phí theo loại (điện, nước...), chốt ca rồi gửi ảnh báo cáo cho chủ; cuối tháng xem và gửi
báo cáo tháng có doanh thu theo nhóm, chi phí theo loại, lãi thực. Đặc tả đầy đủ ở **`docs/KE-HOACH-GYM.md` mục 8**:
đọc hết, làm **đúng** tên, kiểu, luật trong đó.

## Tài liệu cần đọc

- `CLAUDE.md`, `AGY.md`, `docs/KE-HOACH-GYM.md` mục 8
- `src/db/schema.ts` (`CashEntry`, `Shift`, `Settings`), `src/db/seed.ts` (phần gym)
- `src/domain/shift.ts`, `src/domain/shift.test.ts`, `src/domain/report.ts`, `src/domain/domain.test.ts`
- `src/features/settings/CashPage.tsx`, `src/features/settings/SettingsPage.tsx`, `src/features/shift/ShiftPage.tsx`,
  `src/features/reports/*`, `src/printing/share.ts` và cách `ReceiptModal` vẽ bill ra ảnh
- `src/ui/dialogs.tsx`, `src/index.css`

## Phạm vi file

- `src/db/schema.ts` (chỉ thêm trường không bắt buộc, **không** thêm version), `src/db/seed.ts`
- `src/domain/shift.ts`, `src/domain/shift.test.ts`, `src/domain/report.ts`, `src/domain/report.test.ts` (mới)
- `src/features/settings/CashPage.tsx`, `src/features/settings/SettingsPage.tsx`, `src/features/shift/*`,
  `src/features/reports/*`, `src/printing/*` (được tạo file mới để vẽ ảnh báo cáo)
- `docs/tasks/TASK-033-chot-ca-chot-thang-chi-phi.md` (mục Báo cáo)

## Việc cần làm

1. Dữ liệu, luật, giao diện đúng mục 8.
2. Test (bắt buộc):
   - `shift.test.ts`: chi `outside` không trừ vào tiền phải có; chi không có `paidFrom` vẫn trừ như cũ; các test cũ
     vẫn đạt không sửa số.
   - `report.test.ts`: `monthReport` với dữ liệu giả: 2 nhóm món, 1 đơn huỷ (không tính), đơn chuyển khoản, thu nợ,
     chi điện (ngoài két), chi nước (từ két), chi cũ không có loại (vào "Khác"), thu khác → đúng từng con số; đơn
     ngày cuối tháng trước / đầu tháng sau không lọt vào.
3. Chạy `npm run test` và `npm run build`, cả hai phải đạt.

## Điều cấm

- Không sửa file ngoài phạm vi. Không cài package. Không chạy wrangler, không đụng `worker/`, `migrations/`.
- Không thêm `this.version(...)`, không đổi `SCHEMA_VERSION`. Không sửa `src/domain/order.ts`, `orderState.ts`,
  `membership.ts`.

## Tiêu chí hoàn thành (kiểm tra được)

- [ ] `npm run test`, `npm run build` đạt; test mục 2 có và đạt.
- [ ] Ghi "Tiền điện 500.000, chủ trả ngoài" → chốt ca không trừ khoản này; báo cáo tháng có trong "Chi phí".
- [ ] Chốt ca → bấm Gửi báo cáo ca ra ảnh có người trực, các khoản, chênh lệch.
- [ ] Báo cáo tháng có doanh thu theo nhóm, chi phí theo loại, lãi thực, nút gửi.

## Báo cáo

### Đã làm
1. **Dữ liệu (`src/db/schema.ts`, `src/db/seed.ts`):**
   - Thêm các trường không bắt buộc (không đổi `SCHEMA_VERSION = 3`, không thêm `this.version`): `CashEntry.category`, `CashEntry.paidFrom`, `Settings.expenseCategories`, `Shift.staffName`.
   - Thêm `DEFAULT_EXPENSE_CATEGORIES`, `DEFAULT_GYM_EXPENSE_CATEGORIES` (thêm `Sửa máy tập`), và hàm `expenseCategoriesOf(settings)`.
   - Cập nhật `seedSampleData('gym')` thêm nhóm `"Dụng cụ"` (`Găng tay tập` 120.000, `Đai lưng` 250.000, `Khăn tập` 40.000, `Bình nước` 60.000, `trackStock: true`).
2. **Nghiệp vụ chốt ca & báo cáo tháng (`src/domain/shift.ts`, `src/domain/report.ts`):**
   - `summarize` trong `shift.ts`: `cashOut` chỉ cộng khoản chi `paidFrom !== 'outside'`; khoản chi cũ không có `paidFrom` vẫn trừ như cũ; giữ nguyên hình dạng kết quả.
   - `openShift(openingCash, staffName?)`: lưu tên người trực vào ca; thêm `summarizeShiftCashOut` và `shiftCashOutDetails` để gom chi từ két theo loại.
   - `report.ts`: thêm `monthKeyOf`, `monthRange`, `summarizeMonth` (hàm thuần) và `monthReport(month)` (đọc DB) tính doanh thu theo nhóm món, tiền mặt/chuyển khoản/ghi nợ/thu nợ, chi phí theo loại (gồm cả trong két và trả ngoài, thiếu loại vào `"Khác"`), lãi gộp, thu khác, lãi thực (`lãi gộp − tổng chi phí + thu khác`), bỏ qua đơn huỷ/đơn chờ/đã xóa mềm và đơn ngoài tháng.
3. **Test (`src/domain/shift.test.ts`, `src/domain/report.test.ts`):**
   - `shift.test.ts`: giữ nguyên các test cũ, bổ sung test `outside` không trừ tiền phải có, chi không có `paidFrom` vẫn trừ, `summarizeShiftCashOut`, và luồng `openShift` + `closeShift` với `staffName`.
   - `report.test.ts` (mới): test `monthReport('2026-11')` với 2 nhóm món, 1 đơn huỷ, đơn chuyển khoản, thu nợ, chi điện ngoài két, chi nước từ két, chi cũ không có loại vào `"Khác"`, thu khác, đơn cuối tháng trước / đầu tháng sau không lọt vào; test phân bổ giảm giá theo nhóm và `expenseCategoriesOf`.
4. **Ảnh báo cáo & giao diện (`src/printing/*`, `src/features/settings/*`, `src/features/shift/*`, `src/features/reports/*`):**
   - `src/printing/share.ts` (thêm `canvasToBlob` và tham số `title` cho `shareCanvas`) và `src/printing/reportImage.ts` (mới: `renderShiftReport`, `renderMonthReport` vẽ ảnh PNG khổ 720px).
   - `src/features/reports/ReportShareModal.tsx` (mới): xem trước ảnh báo cáo, nút gửi qua `shareCanvas` (Zalo/chia sẻ) và tải ảnh.
   - `src/features/settings/CashPage.tsx`: chọn loại chi bằng nút, chọn `"Lấy từ két"` (mặc định) / `"Chủ trả ngoài"`, danh sách hiển thị loại chi và nhãn trả ngoài.
   - `src/features/settings/SettingsPage.tsx`: mục `"Loại chi tiền"` thêm/xóa/về mặc định cho mọi loại hình.
   - `src/features/shift/ShiftPage.tsx`: ô `"Người trực"` nhớ tên lần trước trên máy (`localStorage` khóa `sbh.lastShiftStaff`), hiện chi từ két theo loại, nút `"Gửi báo cáo ca"` ngay sau khi chốt ca và trên từng ca cũ.
   - `src/features/reports/ReportsPage.tsx`: tab `Tháng này` / `Tháng trước` dùng `monthReport`, hiển thị Doanh thu theo nhóm, Chi phí theo loại, Lãi thực, phân biệt chi từ két/trả ngoài, và nút `"Gửi báo cáo tháng"`.

### Lệnh đã chạy và kết quả thật
- `npm run test` → **Thoát mã 1 (1 test hỏng ngoài phạm vi, 230/231 test đạt):**
  - 22/23 file test đạt (bao gồm toàn bộ `src/domain/shift.test.ts` và `src/domain/report.test.ts`).
  - 1 test cũ thất bại ở `src/domain/domain.test.ts:319` (`dữ liệu mẫu gym > tạo đúng nhóm Gói tập, Đồ uống và giá theo 3 cấp độ`): kỳ vọng `['Gói tập', 'Đồ uống']` và 3 món không phải gói, nhận `['Gói tập', 'Đồ uống', 'Dụng cụ']` do TASK-033 yêu cầu thêm nhóm `"Dụng cụ"` vào `src/db/seed.ts` nhưng `src/domain/domain.test.ts` nằm ngoài `Phạm vi file` nên không được phép sửa.
- `npm run build` → **Đạt (thoát mã 0):** `tsc --noEmit && tsc -p worker --noEmit && vite build` thành công, sinh `dist/`.
- Kiểm tra trên trình duyệt thật / điện thoại / khổ 360px / chia sẻ Zalo: **chưa thử** (chỉ kiểm tra bằng logic, test đơn vị và biên dịch TypeScript/Vite).

### Giả định & lưu ý (câu hỏi / việc còn mở)
1. **Cần Opus cập nhật `src/domain/domain.test.ts` (ngoài phạm vi task):** dòng 319–325 đang chốt cứng dữ liệu mẫu gym của TASK-032 (`['Gói tập', 'Đồ uống']`, `drinks.toHaveLength(3)`). Cần cập nhật test này khớp với nhóm `"Dụng cụ"` mới thêm.
2. **`"Gym thêm Sửa máy tập (trong dữ liệu mẫu)"`:** Vì `src/features/onboarding/Onboarding.tsx` nằm ngoài `Phạm vi file` và ghi đè `db.settings` sau `seedSampleData`, mình đặt logic mặc định trong `expenseCategoriesOf` (`src/db/schema.ts`): khi `businessType === 'gym'` và `settings.expenseCategories` chưa đặt thì tự có `"Sửa máy tập"` (nên cả tiệm tạo mới lẫn tiệm chuyển sang gym đều có sẵn). Nếu muốn lưu tường minh vào `Settings` lúc onboarding thì cần thêm ở `Onboarding.tsx`.
3. **Phân bổ giảm giá theo nhóm món:** Khi một đơn có `discount > 0` và nhiều món thuộc các nhóm khác nhau, `summarizeMonth` phân bổ `order.total` theo tỷ lệ `lineTotal` của từng món để tổng doanh thu theo nhóm luôn bằng tổng doanh thu sau giảm giá.
4. **Dữ liệu giá vốn mẫu của nhóm `"Dụng cụ"`:** Đặc tả ghi giá bán (`120.000`, `250.000`, `40.000`, `60.000`) nhưng chưa ghi giá vốn và tồn kho ban đầu; đã đặt tạm giá vốn/tồn kho hợp lý (`70.000`/12 đôi, `150.000`/10 cái, `20.000`/20 cái, `35.000`/15 cái).
