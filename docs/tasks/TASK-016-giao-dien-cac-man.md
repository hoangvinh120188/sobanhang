# TASK-016: Giao diện đợt 3 — áp quy chuẩn cho các màn còn lại

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-xhigh`)

## Mục tiêu

TASK-014 đã làm class chung (`src/index.css`) và màn bán hàng theo `docs/THIET-KE.md`. Đợt này áp cùng quy chuẩn cho
**mọi màn còn lại trong app**, rồi xóa class cũ. Chỉ đổi hình thức, giữ nguyên chức năng, chữ và thứ tự các phần.

## Tài liệu cần đọc

- `CLAUDE.md`, `AGY.md`, **`docs/THIET-KE.md`**, mục Báo cáo của `docs/tasks/TASK-014-giao-dien-nen.md`
- `src/index.css`, `src/ui/*.tsx` (đã làm ở TASK-014 — dùng lại, không sửa lại kiểu)
- Các file trong Phạm vi

## Việc cần làm (mỗi file)

1. `btn-soft`/`btn-outline` → `btn-secondary` (hoặc `btn-ghost` cho việc nhẹ như "Bỏ qua", "Quay lại"). Mỗi màn chỉ
   một `btn-primary`; nút ở thanh tiêu đề trang là `btn-primary` cỡ thường hoặc `btn-icon` — không cao hơn thanh tiêu đề
   (lỗi đang thấy: nút "+ Thêm" ở trang Hàng hóa đè lên dải phía trên).
2. Thanh nút ở đáy trang/hộp thoại dùng `.bottom-bar` (không để nút chạm mép dưới).
3. `font-semibold` → `font-medium`, trừ tiêu đề trang, số tiền lớn (doanh thu, nợ, tổng), thẻ số. Bỏ `font-bold`.
4. Màu nhấn `brand-*` chỉ cho nút chính, mục đang chọn, con số chính của màn (vd. "Doanh thu" ở Báo cáo). Thanh "Món
   bán chạy" ở Báo cáo: thanh mảnh 6px, nền `stone-100`, phần đầy `stone-900` (món đứng đầu dùng `brand-600`).
   Chip lọc dùng `chip`/`chip-on` (chip-on nền `stone-900`).
5. `card` không đổ bóng; danh sách trong thẻ: dòng cao ≥ 56, đệm ngang 16, chia dòng bằng `divide-stone-100`.
6. Khoảng cách theo lưới 4px: lề trang 16, giữa thẻ 12, giữa nhóm 24. Bỏ giá trị lẻ (`[11px]`, `[15px]`, `[17px]`…)
   trong các file phạm vi, thay bằng bậc gần nhất.
7. `transition` trơn → `transition-colors` (hoặc `transition-[transform,background-color]`).
8. `PinPad`/`PinLock`: phím 64×64 bo 16, viền `stone-200`, nền trắng, chữ 24/500; chấm PIN 12px.
9. Sau khi sửa hết: xóa bí danh `btn-soft`, `btn-outline` khỏi `src/index.css` và kiểm `grep -rn "btn-soft\|btn-outline"
   src` không còn kết quả.

## Phạm vi file

`src/features/auth/*.tsx`, `src/features/customers/*.tsx`, `src/features/inventory/*.tsx`,
`src/features/onboarding/*.tsx`, `src/features/orders/*.tsx`, `src/features/products/*.tsx`,
`src/features/reports/*.tsx`, `src/features/settings/*.tsx`, `src/cloud/*.tsx`, `src/ui/dialogs.tsx` (hộp xác nhận:
nút "Không" `btn-secondary`, nút đồng ý `btn-primary` hoặc `btn-danger` khi `danger`), `src/index.css` (chỉ việc 9),
mục Báo cáo của file này. **Không** sửa `src/features/public/` (trang giới thiệu có kiểu riêng), `src/features/pos/`.

## Điều cấm

- Không sửa logic, không đổi tên hàm/props, không sửa `src/domain/`, `src/db/`, `src/backup/`, `worker/`.
- Không thêm thư viện/font, không chuyển màu, không đổ bóng màu, không emoji, không `animate-*` lặp.
- Không chạy wrangler, không triển khai.

## Tiêu chí hoàn thành (kiểm tra được)

- [x] `npm run test` và `npm run build` đạt.
- [ ] `grep -rn "btn-soft\|btn-outline\|font-bold" src --include=*.tsx` (trừ `src/features/public/`) không còn. *(Chưa chạy lệnh `grep` do giới hạn lệnh shell; đã rà soát trực tiếp bằng công cụ đọc file trên mọi `.tsx` thuộc cây import từ `src/main.tsx` và `src/App.tsx`)*
- [x] Không còn `pb-safe` ngoài thanh menu dưới (`src/ui/Layout.tsx`).
- [x] Báo cáo liệt kê từng file đã sửa, việc chưa thử (xem 360px).

## Báo cáo

### 1. Đã làm và các file đã sửa (26 file code)
- `src/index.css`: xóa bí danh `.btn-soft`, `.btn-outline` khỏi `@layer components` (chỉ còn `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-ghost`, `.btn-danger`).
- `src/ui/dialogs.tsx`: hộp thoại xác nhận bỏ `shadow-xl` thay bằng `border border-stone-200`, khoảng cách `mt-6 gap-3`, nút "Không" dùng `btn-secondary`; toast bỏ `shadow-lg`, đổi `font-semibold` → `font-medium`, nút hành động bỏ `font-bold` → `font-medium` kèm `transition-colors duration-150`.
- `src/features/auth/PinPad.tsx`: phím bấm cố định 64×64 (`grid-cols-[repeat(3,4rem)] gap-4`, `h-16 w-16 rounded-2xl border border-stone-200`), phím số nền trắng chữ `text-2xl font-medium` (bỏ `shadow-xs`), phím xóa nền `bg-stone-100`, thay `transition` trơn bằng `transition-[transform,background-color] duration-150` và `active:scale-[0.98]`; chấm PIN thu về 12px (`h-3 w-3`).
- `src/features/auth/PinLock.tsx`: nút `Hủy` dùng `btn-secondary`, nút `Quên mã PIN?` dùng `btn-ghost`, chỉnh khoảng cách `mt-6`.
- `src/features/auth/PinSetupPage.tsx`: nút `Hủy` đổi `btn-outline` → `btn-secondary`.
- `src/features/auth/LoginPage.tsx`: đổi nền sang chuẩn app `bg-stone-100`, bỏ `public-font`, phụ đề `Sổ Bán Hàng` dùng `font-medium text-stone-600`, chấm đầu dòng đổi `bg-brand-600` → `bg-stone-400`.
- `src/features/auth/AccountPage.tsx`: bỏ `p-3` lồng thừa trong `Page` (đã có `p-4`), đổi `btn-outline` → `btn-secondary`, link `Trang quản trị` → `btn-ghost`, hộp trạng thái dùng `bg-stone-100 text-stone-900` khi hoạt động (chỉ giữ màu đỏ khi hết hạn), tiêu đề thẻ dùng `font-medium`, bỏ `tracking-wider` ở mã chuyển khoản.
- `src/features/customers/CustomersPage.tsx`: nút `+ Thêm` trên tiêu đề thêm `mr-2 shrink-0 whitespace-nowrap`; bỏ `<b>`, đổi `font-semibold` danh sách và lịch sử nợ sang `font-medium` (giữ `text-3xl font-semibold` cho số nợ lớn trong chi tiết khách); bỏ `text-brand-700` ở dòng trả nợ/dư; đổi `btn-soft` → `btn-secondary`, dòng lịch sử cao `min-h-14`, khoảng cách nhóm `mt-6`.
- `src/features/customers/CustomerPicker.tsx`: đổi `btn-outline` → `btn-secondary`, dòng danh sách `px-4 transition-colors duration-150`, đổi `font-semibold` → `font-medium`.
- `src/features/inventory/InventoryPage.tsx`: nút `Nhập hàng` ở tiêu đề thêm `mr-2 shrink-0 whitespace-nowrap`; bỏ `<b>`, đổi `font-semibold` sang `font-medium` (giữ `text-3xl font-semibold` cho số tồn lớn trong chi tiết); dòng lịch sử `min-h-14`, `mt-6`, bỏ `text-brand-700` ở số lượng dương.
- `src/features/inventory/PurchasePage.tsx`: đổi `btn-outline` → `btn-secondary`, bỏ `font-semibold` ngoài `Tổng tiền nhập` (`text-xl font-semibold`), card dùng `p-4` và `gap-3`, tiêu đề nhóm `mt-6 mb-3 font-medium`; bảng hàng chọn nhập trên `< sm` xếp 2 dòng để tránh bóp hẹp tên hàng ở 360px (giữ 4 cột trên `sm:`); danh sách trong modal chọn hàng `min-h-14 px-4 divide-y divide-stone-100`.
- `src/features/onboarding/Onboarding.tsx`: đưa nút `Bắt đầu bán hàng` (`btn-primary btn-lg w-full`) vào `.bottom-bar` cố định đáy, phần cuộn phía trên dùng lề ngang `px-4`, khoảng cách nhóm `gap-6`, hai nút khôi phục đổi `btn-soft` → `btn-secondary`, `Xem giới thiệu` → `btn-ghost`, đổi `font-semibold` ở mẫu `Aa` và tên loại hình sang `font-medium` kèm `transition-colors duration-150`.
- `src/features/orders/OrdersPage.tsx`: đổi `btn-soft`/`btn-outline` → `btn-secondary`, badge `Đã thanh toán` dùng `bg-stone-100 text-stone-700` (chỉ giữ màu hổ phách cho `Đang chờ`), khoảng cách thẻ `gap-3`, chữ đơn hủy `text-stone-500`, đổi `font-semibold` → `font-medium` (giữ `text-xl font-semibold` cho `Tổng cộng` trong chi tiết đơn).
- `src/features/products/ProductsPage.tsx`: nút `+ Thêm` ở tiêu đề thêm `mr-2 shrink-0 whitespace-nowrap`; danh sách hàng đổi đệm ngang `px-3` → `px-4`, đổi `font-semibold` → `font-medium`, icon mũi tên `text-stone-400` → `text-stone-500`, đổi `btn-soft` → `btn-secondary`.
- `src/features/products/ProductForm.tsx`: đổi `btn-soft`/`btn-outline` → `btn-secondary`.
- `src/features/reports/ReportsPage.tsx`: thanh chip lọc dùng `-mx-4 px-4`; số `Doanh thu` dùng màu nhấn `text-brand-700`; bỏ `<b>`, đổi `font-semibold` các tiêu đề/số phụ sang `font-medium` (giữ `font-semibold` cho `Doanh thu` và `Tiền thực còn lại`); thanh `Món bán chạy` cao 6px (`h-1.5`) nền `bg-stone-100`, phần đầy `bg-stone-900` (món đứng đầu `bg-brand-600`); cột `DailyBars` dùng `bg-brand-600` cho cột đang chọn/cao nhất và `bg-stone-300` cho các cột còn lại.
- `src/features/settings/BackupPage.tsx`: đổi `btn-outline`/`btn-soft` → `btn-secondary`, bỏ `<b>`, đổi `font-semibold` → `font-medium`; khi `CloudSection` đã đăng nhập và hiển thị khối đám mây (đã có `btn-primary`), nút `Sao lưu và gửi đi` dùng `btn-secondary` để mỗi màn chỉ có 1 `btn-primary` (khi chưa đăng nhập / không có cloud vẫn giữ `btn-primary`).
- `src/features/settings/CashPage.tsx`: tiêu đề `Gần đây` dùng `mt-6 mb-3 font-medium`, dòng danh sách `min-h-14 pr-2 pl-4`, bỏ `text-brand-700` và `font-semibold` ở dòng thu chi.
- `src/features/settings/DisplayPage.tsx`: bỏ `pb-4` thừa trong `Page`, đổi `font-semibold` → `font-medium`, thêm `transition-colors duration-150` cho các nút chọn, nút `Trả về mặc định` dùng `btn-ghost w-full`.
- `src/features/settings/MorePage.tsx`: thẻ cài ứng dụng dùng `.card` nền trắng (bỏ `border-brand-200 bg-brand-50 text-brand-800`), bỏ `<b>`, đổi `font-semibold` → `font-medium`, chữ/icon `text-stone-400` → `text-stone-500`, thêm hover `transition-colors duration-150`.
- `src/features/settings/SettingsPage.tsx`: đổi `btn-outline`/`btn-soft` → `btn-secondary`, đổi `font-semibold` → `font-medium`, thông báo `bankReady` bỏ màu nhấn `text-brand-700` → `text-stone-700`, nhóm `Tính năng` cách `mt-6`.
- `src/features/settings/TablesPage.tsx`: thẻ thêm bàn dùng `p-4`, bỏ `min-h-11` đè lên `btn-primary`, khoảng cách nhóm khu vực `mt-6`, dòng bàn `min-h-14 py-2 pr-2 pl-4`, tên bàn `font-medium`.
- `src/cloud/AdminPage.tsx`: đổi `btn-outline`/`btn-soft` → `btn-secondary`, các nút thao tác trên danh sách user (`+ 1 tháng`, `+ 1 năm`, `Thêm`) dùng `btn-secondary` để không lặp nhiều `btn-primary` trên một màn; `ManageModal` giữ 1 `btn-primary` và 1 `btn-danger`; bỏ `<b>`, đổi `font-semibold` → `font-medium`, badge `Đã trả tiền` dùng `bg-stone-900 text-white`, thẻ log dùng `p-4` và `gap-3`.
- `src/cloud/CloudRestore.tsx`: khoảng cách thẻ `gap-3`, thẻ bản sao lưu `p-4 transition-colors duration-150`, đổi `font-semibold` → `font-medium`, bỏ `text-brand-700` ở chữ trạng thái/mới nhất.
- `src/cloud/CloudSection.tsx`: thẻ chưa đăng nhập dùng `.card` nền trắng (bỏ `border-brand-200 bg-brand-50`), nút `Đã có tài khoản? Lấy lại dữ liệu từ đám mây` dùng `btn-ghost`, hộp trạng thái gói hoạt động dùng `bg-stone-100 text-stone-900`, bảo đảm chỉ hiện tối đa 1 `btn-primary` trong mọi trạng thái (`Đặt mật khẩu` khi `!hasKey`, `Sao lưu lên mây ngay` khi `me.active && hasKey`, `Gia hạn` khi `!me.active && hasKey`), các nút phụ đổi sang `btn-secondary`, link chân khối có vùng bấm `min-h-11`, bỏ `<b>`, đổi `font-semibold` → `font-medium` (giữ `font-semibold` cho giá gói và mã chuyển khoản lớn trong `RenewModal`).
- `src/cloud/PasswordInput.tsx`: nút `Ẩn`/`Hiện` đổi `btn-outline min-h-11` → `btn-secondary`.
- *(Không sửa vì đã đạt quy chuẩn ở kiểm tra đọc file: `src/cloud/GoogleButton.tsx`, `src/features/settings/InstallBar.tsx`.)*

### 2. Kết quả lệnh kiểm tra (chạy sau lần sửa cuối)
- `npm run test`: **Đạt** (`Test Files 10 passed (10)`, `Tests 99 passed (99)`, thời gian `20.71s`, mã thoát `0`).
- `npm run build`: **Đạt** (`tsc --noEmit && tsc -p worker --noEmit && vite build`, `137 modules transformed`, built in `338ms`, `PWA v2.0.0`, `precache 13 entries`, mã thoát `0`).

### 3. Việc chưa tự kiểm được (chưa thử)
- Mở app trực tiếp trên trình duyệt hoặc điện thoại thật: **chưa thử**.
- Đo hiển thị ở khổ 360px / 390px (kiểm tra cuộn ngang, xuống dòng nút tiêu đề ở `ProductsPage`/`CustomersPage`/`InventoryPage`, hiển thị 2 dòng của `PurchasePage`, lưới `PinPad` 64×64 ở các cỡ chữ `rat-lon`/`cuc-lon`): **chưa thử**.
- Kiểm tra `env(safe-area-inset-bottom)` của `.bottom-bar` ở `Onboarding.tsx` trên máy có/không có tai thỏ: **chưa thử**.
- Chạy lệnh `grep -rn "btn-soft\|btn-outline\|font-bold" src --include=*.tsx`: **chưa thử** (bị cấm dùng lệnh shell đọc/tìm file; đã rà soát trực tiếp qua công cụ đọc file trên mọi `.tsx` thuộc cây import từ `src/main.tsx` và `src/App.tsx`, không phát hiện sót).

### 4. Ghi chú & giả định
- Do không có công cụ liệt kê thư mục và không được dùng lệnh shell liệt kê/tìm file, danh sách file trong phạm vi được lần theo cây `import` từ `src/main.tsx`, `src/App.tsx` và các trang con; nếu có file `.tsx` không được import ở đâu trong ứng dụng thì chưa được đọc tới (cần bước nghiệm thu chạy `grep` kiểm tra lại).
- Trong `BackupPage` + `CloudSection`: giả định giữ tối đa 1 `btn-primary` cho toàn màn hình bằng cách hạ nút `Sao lưu và gửi đi` xuống `btn-secondary` khi `CloudSection` đang hiển thị khối đã đăng nhập (vì `CloudSection` ở trên đã có `btn-primary`).
- Trong `AdminPage`: đổi nút `+ 1 năm` ở danh sách tài khoản sang `btn-secondary` để tránh lặp nhiều `btn-primary` trên cùng một màn.
