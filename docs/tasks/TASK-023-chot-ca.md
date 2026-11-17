# TASK-023: Chốt ca, đếm két

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-xhigh`): phần lõi (bảng mới, tiền)

## Mục tiêu

Đầu ca chủ tiệm nhập tiền lẻ có sẵn trong két. Cuối ca app tính "tiền mặt phải có", chủ tiệm đếm thật, app ghi
chênh lệch thừa/thiếu. Xem lại các ca trước. Ý tưởng học từ bukulapak (`.agent-runs/ref/bukulapak__Shift.tsx`, MIT,
chỉ đọc để tham khảo luồng; code viết mới theo kiểu app, không chép giao diện của họ).

## Công thức (đã chốt)

Trong khoảng `[openedAt, closedAt hoặc bây giờ]`:
- `cashSales` = tổng `total` các đơn `status === 'paid'`, `paymentMethod === 'cash'`, `paidAt` trong khoảng, không
  `deletedAt`. Đơn đã huỷ không tính (đã hoàn tiền).
- `transferSales` = như trên với `'transfer'` (chỉ để xem, **không** cộng vào két).
- `debtCollected` = tổng `-amount` các `debtEntries` có `amount < 0`, **không** có `orderId` (thu nợ qua
  `collectDebt`), `at` trong khoảng, không `deletedAt`. Coi là tiền mặt.
- `cashIn` / `cashOut` = tổng `cashEntries` loại `in` / `out` trong khoảng, không `deletedAt`.
- `expectedCash = openingCash + cashSales + debtCollected + cashIn - cashOut`.
- `diff = countedCash - expectedCash` (dương: thừa, âm: thiếu).
Mọi số là số nguyên VND.

## Việc cần làm

1. `src/db/schema.ts` (theo đúng quy tắc trong CLAUDE.md):
   - Kiểu `Shift extends Base { openedAt: number; openingCash: number; closedAt?: number; countedCash?: number;
     summary?: ShiftSummary; note?: string }`, `ShiftSummary { cashSales; transferSales; debtCollected; cashIn;
     cashOut; expectedCash; orderCount }` (số).
   - `shifts!: EntityTable<Shift, 'id'>`; **giữ nguyên** `this.version(1)`, thêm `this.version(2).stores({ shifts:
     'id, openedAt, closedAt' })` (Dexie tự giữ các bảng cũ; không cần `upgrade` vì bảng mới rỗng).
   - `SCHEMA_VERSION = 2`. Thêm `'shifts'` vào cuối `TABLE_NAMES`.
2. `src/backup/backup.ts`: kiểm tra file sao lưu cũ (`schemaVersion: 1`, không có `data.shifts`) vẫn khôi phục được:
   bảng `shifts` bị xoá trắng, không lỗi. Không cần sửa nếu code hiện tại đã đúng; viết test chứng minh.
3. `src/domain/shift.ts` (mới):
   - `summarize(input: { openingCash; orders; debtEntries; cashEntries }, range: { from; to }): ShiftSummary` thuần,
     không đọc DB.
   - `getOpenShift(): Promise<Shift | undefined>` (ca chưa `closedAt`, không `deletedAt`).
   - `openShift(openingCash: number)`: số nguyên ≥ 0; đang có ca mở → throw 'Đang có ca chưa chốt'. Trong transaction.
   - `shiftSummary(shift, now)`: đọc DB theo index `paidAt` (orders), `at` (debtEntries, cashEntries) rồi gọi
     `summarize`.
   - `closeShift(id, countedCash, note?)`: trong một transaction: ca phải đang mở, tính summary tại thời điểm chốt, lưu
     `closedAt`, `countedCash`, `summary`, `note`, `updatedAt`. Ca đã chốt → throw 'Ca này đã chốt'.
4. `src/domain/shift.test.ts`: `summarize` với đủ loại (đơn tiền mặt / chuyển khoản / ghi nợ / đã huỷ / ngoài khoảng /
   xoá mềm, thu nợ có và không có `orderId`, thu chi két); `openShift` hai lần → lỗi; `closeShift` lưu đúng
   `summary`, chốt lần hai → lỗi; khôi phục file sao lưu bản 1 không có `shifts` chạy được.
   Xem cách test DB hiện có trong `src/domain/domain.test.ts`.
5. Giao diện `src/features/shift/ShiftPage.tsx` (mới), route `ca` trong `src/App.tsx` bọc `guard(...)` như `cash`,
   mục "Chốt ca" trong `src/features/settings/MorePage.tsx` (xem cách các mục khác khai báo, cạnh "Thu chi").
   - Chưa có ca mở: ô "Tiền có sẵn trong két" (dùng ô nhập tiền sẵn có trong `src/ui/inputs.tsx`) + nút
     `btn-primary` "Mở ca".
   - Đang có ca: giờ mở ca; các dòng "Tiền đầu ca", "Bán tiền mặt", "Thu nợ", "Thu thêm", "Chi ra", gạch ngang,
     "Tiền mặt phải có" (chữ to); dòng phụ "Chuyển khoản (không tính vào két): …". Ô "Tiền đếm được", hiện ngay
     "Thừa …" (xanh) / "Thiếu …" (đỏ) / "Khớp". Ô ghi chú. Nút "Chốt ca" → `confirmDialog` → `closeShift` → toast.
     Số liệu tự cập nhật khi có đơn mới (`useLiveQuery`).
   - Bên dưới: "Các ca trước" (30 ca gần nhất): ngày, giờ mở–chốt, phải có, đếm được, thừa/thiếu.
6. Cập nhật `docs/MAY-TRANG-THAI.md`: thêm mục "7. Ca bán — `src/domain/shift.ts`": `chưa mở` → `đang mở` →
   `đã chốt`; mỗi lúc chỉ một ca mở; công thức tiền mặt phải có.

## Phạm vi file

`src/db/schema.ts`, `src/backup/backup.ts` (chỉ nếu cần), `src/domain/shift.ts`, `src/domain/shift.test.ts`,
`src/features/shift/ShiftPage.tsx`, `src/App.tsx`, `src/features/settings/MorePage.tsx`, `docs/MAY-TRANG-THAI.md`,
mục Báo cáo.

## Điều cấm

- **Không sửa `this.version(1)`.** Không đổi index cũ. Không chạy wrangler. Không gọi MCP. Không cài package.
- Một tác vụ khác đang sửa `BankInfo` trong `src/db/schema.ts`, `src/domain/vietqr*`, `src/features/settings/SettingsPage.tsx`,
  `src/features/settings/BankQrScan.tsx`, `src/printing/receipt.ts` cùng lúc: không đụng các chỗ đó. Build lỗi ở file
  của tác vụ kia thì ghi Báo cáo, không sửa.
- Chữ tiếng Việt thường ngày, không emoji, không dấu chấm than. Màn 360px không cuộn ngang. `docs/THIET-KE.md`.

## Tiêu chí hoàn thành

- [ ] `npm run test`, `npm run build` đạt.
- [ ] Mở ca 200.000đ, bán 1 đơn tiền mặt 25.000đ, chi 10.000đ → phải có 215.000đ; đếm 210.000đ → "Thiếu 5.000đ".

## Báo cáo

- **Đã làm:**
  - `src/db/schema.ts` (sửa): thêm kiểu `ShiftSummary`, `Shift`, bảng `shifts` trên `ShopDB`, giữ nguyên `this.version(1)`, thêm `this.version(2).stores({ shifts: 'id, openedAt, closedAt' })`, tăng `SCHEMA_VERSION = 2`, thêm `'shifts'` vào cuối `TABLE_NAMES`. Không đụng `BankInfo`.
  - `src/backup/backup.ts` (không sửa): đã kiểm tra và xác nhận logic khôi phục hiện tại bỏ qua bảng thiếu (`data.shifts === undefined`) và xoá trắng bảng `shifts` khi khôi phục file sao lưu bản 1.
  - `src/domain/shift.ts` (mới): cài đặt `summarize`, `getOpenShift`, `openShift`, `shiftSummary`, `closeShift`, `listClosedShifts` đúng công thức và ràng buộc transaction.
  - `src/domain/shift.test.ts` (mới): test `summarize` với đủ loại đơn (tiền mặt, chuyển khoản, ghi nợ, đã huỷ, đơn mở, ngoài khoảng, xoá mềm, đúng hai biên), `debtEntries` (có/không `orderId`, thu/nợ mới, ngoài khoảng, xoá mềm), `cashEntries` (thu/chi, ngoài khoảng, xoá mềm), `openShift` hai lần báo `'Đang có ca chưa chốt'`, `closeShift` lưu `summary`/`note` và chốt lần hai báo `'Ca này đã chốt'`, ví dụ `200.000 + 25.000 - 10.000 = 215.000` (đếm `210.000` thiếu `5.000`), và khôi phục sao lưu `schemaVersion: 1` không có `shifts`.
  - `src/features/shift/ShiftPage.tsx` (mới): giao diện mở ca (`Tiền có sẵn trong két`, nút `Mở ca`), xem ca đang mở cập nhật realtime qua `useLiveQuery` (giờ mở, các dòng tiền, `Tiền mặt phải có`, dòng phụ chuyển khoản, ô `Tiền đếm được` hiện ngay `Thừa …` / `Thiếu …` / `Khớp`, ô ghi chú, nút `Chốt ca` qua `confirmDialog` -> `closeShift` -> `toast`), danh sách `Các ca trước` (30 ca gần nhất).
  - `src/App.tsx` (sửa): thêm route `ca` bọc `guard(<ShiftPage />)`.
  - `src/features/settings/MorePage.tsx` (sửa): thêm mục `Chốt ca` (`/ca`) cạnh `Thu chi khác`.
  - `docs/MAY-TRANG-THAI.md` (sửa): thêm mục `7. Ca bán — src/domain/shift.ts`.
- **Kết quả kiểm tra:**
  - `npm run test`: **Đạt** — 16/16 file test, 139/139 test passed (lần chạy cuối sau khi sửa xong toàn bộ code).
  - `npm run build`: **Hỏng tại `tsc --noEmit` ở file của tác vụ song song** (không sửa theo đúng Điều cấm). Lần chạy cuối báo lỗi ở `src/features/settings/SettingsPage.tsx(1,10)` (`TS6133: 'useEffect' is declared but its value is never read`) và `src/features/settings/SettingsPage.tsx(10,10)` (`TS6133: 'BankQrScan' is declared but its value is never read`); lần chạy trước đó báo lỗi ở `src/domain/vietqrParse.test.ts(98,7)`. Không có lỗi TypeScript nào ở các file thuộc phạm vi TASK-023.
- **Chưa thử:**
  - Mở app thật trên trình duyệt/điện thoại, kiểm tra tràn ngang ở khổ 360px, thử bấm luồng Mở ca / bán hàng cập nhật live / Chốt ca trực tiếp trên UI: **chưa thử**.
- **Giả định & ghi chú:**
  - `orderCount` trong `ShiftSummary` đếm tất cả đơn `status === 'paid'` (gồm tiền mặt, chuyển khoản, ghi nợ), không `deletedAt`, `paidAt` trong khoảng `[openedAt, closedAt hoặc bây giờ]` (nhất quán với `src/domain/report.ts`).
  - `shiftSummary` dùng `to = Math.max(from, shift.closedAt ?? now)` để tránh lỗi `IDBKeyRange` nếu đồng hồ máy bị chỉnh lùi sau khi mở ca.
  - Trên `ShiftPage.tsx`, `countedCash` khởi tạo là `null` để không hiện đỏ `Thiếu …` trước khi người dùng bắt đầu đếm; nếu bấm `Chốt ca` khi chưa nhập số sẽ báo lỗi `'Chưa nhập tiền đếm được'`.


