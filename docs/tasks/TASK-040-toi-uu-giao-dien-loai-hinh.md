# TASK-040: Tối ưu và đơn giản hóa giao diện theo từng loại hình cửa hàng

- **Giao cho:** agy Hydrogen (`gemini-4-hydrogen-high`)

## Mục tiêu

Tối ưu và đơn giản hóa giao diện cho 4 loại hình cửa hàng (`cart`, `cafe`, `retail`, `gym`) để mỗi loại chỉ hiện đúng thứ cần dùng, ít rối mắt, gọn hơn trên màn hình điện thoại 360px–390px.

## Tài liệu cần đọc

- `AGY.md`
- `CLAUDE.md`
- `src/App.tsx`
- `src/ui/navItems.ts`
- `src/ui/navItems.test.ts`
- `src/features/settings/MorePage.tsx`
- `src/features/settings/SettingsPage.tsx`
- `src/features/pos/PosPage.tsx`
- `src/features/customers/MemberDetail.tsx`
- `src/features/orders/OrdersPage.tsx`
- `src/index.css`

## Phạm vi file

- `docs/tasks/TASK-040-toi-uu-giao-dien-loai-hinh.md` (mục Báo cáo)
- `src/App.tsx`
- `src/ui/navItems.ts`
- `src/ui/navItems.test.ts`
- `src/features/settings/MorePage.tsx`
- `src/features/settings/SettingsPage.tsx`
- `src/features/pos/PosPage.tsx`
- `src/features/customers/MemberDetail.tsx`
- `src/features/orders/OrdersPage.tsx`

## Yêu cầu cụ thể

### 1. Phòng tập gym: vào thẳng Lễ tân & thanh dưới 4 nút thoáng
- `src/ui/navItems.ts`: Khi `businessType === 'gym'`, trả về đúng **4 nút**:
  1. `{ to: '/le-tan', label: 'Lễ tân', icon: 'check' }`
  2. `{ to: '/customers', label: 'Hội viên', icon: 'users' }`
  3. `{ to: '/ban-hang', label: 'Bán hàng', icon: 'cart' }`
  4. `{ to: '/more', label: 'Thêm', icon: 'menu' }`
- `src/ui/navItems.test.ts`: Cập nhật test cho `gym` đúng 4 nút mới.
- `src/App.tsx`:
  - Route `index`: nếu `settings.businessType === 'gym'` thì `<Navigate to="/le-tan" replace />`, ngược lại `<PosPage />`.
  - Thêm route `<Route path="ban-hang" element={<PosPage />} />`.
- `src/features/customers/MemberDetail.tsx` (hàm `renew`), `src/features/orders/OrdersPage.tsx` (hàm `reopen`), và `src/features/settings/MorePage.tsx` (nút "Xem lại hướng dẫn"): khi `settings.businessType === 'gym'` điều hướng sang `'/ban-hang'` thay vì `'/'`.

### 2. Trang Thêm (`src/features/settings/MorePage.tsx`): gom 3 nhóm rõ ràng
- Chia các mục thành **3 nhóm** có tiêu đề nhỏ (`text-xs font-semibold uppercase tracking-wide text-stone-500 px-1`), mỗi nhóm nằm trong 1 `.card`:
  1. **Quản lý**: Gói hội viên (gym), Hàng hóa, Đơn hàng (**chỉ hiện cho gym**, vì đã bỏ khỏi thanh dưới), Tồn kho, Nhập hàng, Hội viên / Khách hàng & nợ, Huấn luyện viên (gym), Bàn, Báo cáo.
  2. **Tiền & Ca**: Thu chi khác, Chốt ca.
  3. **Hệ thống**: Cài đặt, Chữ và màu, Sao lưu dữ liệu, Tài khoản.
- Nhóm các mục phụ (**Hướng dẫn cài**, **Chính sách bảo mật**, **Xem lại hướng dẫn**) thành hàng nút nhỏ/gọn ở cuối trang (vẫn đảm bảo nút cao tối thiểu 44px) để danh sách chính đỡ dài.

### 3. Trang Cài đặt (`src/features/settings/SettingsPage.tsx`): ẩn thứ không liên quan
- **Bếp / Làm món**:
  - Công tắc **"Phiếu báo bếp"** và `<KitchenSection />` chỉ hiện khi `s.businessType === 'cart' || s.businessType === 'cafe' || !!s.kitchenTicket || !!s.kitchenScreen` (tránh hiện cho tạp hóa và phòng gym trừ khi họ đang bật sẵn).
- **Chế độ phục vụ riêng cho `cafe`**:
  - Trong thẻ "Loại hình tiệm", khi `s.businessType === 'cafe'`, hiện 2 nút chọn rõ ràng:
    - **"Gọi số (trả trước)"** → lưu `modules: { ...s.modules, callNumber: true, tables: false }`
    - **"Ngồi bàn (tính sau)"** → lưu `modules: { ...s.modules, tables: true, callNumber: false }`
- **Tính năng nâng cao**:
  - Danh sách 6 công tắc `MODULE_INFO` mặc định **thu gọn** sau một nút bấm `"Tuỳ chỉnh tính năng nâng cao"` (cao tối thiểu 44px, bấm để mở/đóng) để màn Cài đặt ngắn gọn hơn nhiều.

### 4. Màn Bán hàng (`src/features/pos/PosPage.tsx`): gọn hơn & đúng nghề
- **Ngôn ngữ theo loại hình**:
  - Placeholder ô tìm: `retail` → `'Tìm hàng hoặc mã vạch'`, `gym` → `'Tìm gói, nước, dụng cụ'`, còn lại → `'Tìm món'`.
  - Chữ đếm trên thanh giỏ hàng điện thoại & thông báo trống: `retail` dùng `'mặt hàng'`, còn lại dùng `'món'`.
- **Ẩn nút Đơn chờ khi thừa**:
  - `showOpenBtn = !!settings.modules.tables || openCount > 0` (với `cart` và `gym` không bật bàn và chưa có đơn chờ nào thì không hiện nút Đơn chờ gây rối).
- **Thu gọn phần đầu màn Bán hàng**:
  - Dải **Hôm nay** gọn hơn (`mt-2 min-h-10 py-1.5 px-3` dạng thanh nhẹ) để phần danh sách món bên dưới hiển thị được nhiều hơn trên điện thoại.
- **Nút Quét mã vạch nổi bật hơn cho `retail`**:
  - Khi `settings.modules.barcode && scannerSupported()`: dùng nút `btn-secondary shrink-0 px-3` có `<Icon name="scan" size={20} />` kèm chữ `Quét` (hoặc giữ gọn không tràn 360px).
- **Chế độ danh sách ngang (1 cột) mặc định cho `retail`**:
  - Thêm trạng thái `viewMode: 'grid' | 'list'`, mặc định `'list'` cho `retail` và `'grid'` cho các loại hình khác (có lưu `localStorage` theo khóa `sbh.posView.<businessType>`).
  - Thêm nút nhỏ chuyển đổi `Danh sách` / `Ô vuông` (tối thiểu 44px) ở hàng danh mục hoặc cạnh ô tìm kiếm cho phép đổi linh hoạt.
  - Ở dạng `'list'` (danh sách 1 cột): mỗi dòng là 1 button cao tối thiểu 56px trong `.card divide-y divide-stone-100`, hiện ảnh nhỏ 40×40 (nếu có, không vẽ chữ cái to tốn chỗ), **tên hàng đầy đủ** (`line-clamp-2` không bị cắt cụt), dòng phụ gồm tồn kho (`Còn N` / `Hết` màu đỏ nếu `trackStock`), bên phải hiện **giá bán** (`tabular-nums`) và huy hiệu số lượng đang trong giỏ (`inCart > 0`, màu `bg-brand-600 text-white`).

## Điều cấm

- Không sửa file ngoài phạm vi.
- Không sửa `SCHEMA_VERSION` hay thêm thư viện ngoài mới.
- Không phá vỡ luồng bán hàng, thanh toán, giỏ hàng, bàn, gọi số hay lễ tân hiện có.
- Không cài package, không triển khai.

## Tiêu chí hoàn thành (kiểm tra được)

- [ ] Phòng gym vào thẳng `/le-tan`, thanh dưới còn 4 nút (`Lễ tân`, `Hội viên`, `Bán hàng`, `Thêm`), nút Gia hạn / Bán tiếp đi đúng `/ban-hang`.
- [ ] `MorePage` chia 3 nhóm rõ ràng, có mục `Đơn hàng` cho gym.
- [ ] `SettingsPage` ẩn phần Bếp/Làm món với `retail`/`gym`, có chọn kiểu phục vụ cho `cafe`, thu gọn `Tuỳ chỉnh tính năng nâng cao`.
- [ ] `PosPage` ẩn nút Đơn chờ khi thừa, thẻ Hôm nay gọn hơn, đúng ngôn ngữ theo loại hình, `retail` mặc định dạng danh sách ngang rõ tên hàng + tồn kho + giá + nút Quét mã rõ ràng.
- [ ] `npm run test` đạt 100%.
- [ ] `npm run build` đạt không lỗi TypeScript.

## Báo cáo

### Đã làm gì & file đã đổi
1. **Phòng tập gym (`src/ui/navItems.ts`, `src/ui/navItems.test.ts`, `src/App.tsx`, `src/features/customers/MemberDetail.tsx`, `src/features/orders/OrdersPage.tsx`, `src/features/settings/MorePage.tsx`):**
   - `navItems`: khi `businessType === 'gym'`, trả về đúng 4 nút (`Lễ tân` `/le-tan`, `Hội viên` `/customers`, `Bán hàng` `/ban-hang`, `Thêm` `/more`).
   - `navItems.test.ts`: cập nhật test cho `gym` kiểm tra đúng 4 nút mới.
   - `App.tsx`: route `index` điều hướng sang `/le-tan` khi `settings.businessType === 'gym'`, các loại hình khác giữ `<PosPage />`; thêm route `<Route path="ban-hang" element={<PosPage />} />`.
   - `MemberDetail.tsx` (`renew`), `OrdersPage.tsx` (`reopen`), `MorePage.tsx` (nút "Xem lại hướng dẫn"): điều hướng sang `/ban-hang` khi `settings.businessType === 'gym'`.
2. **Trang Thêm (`src/features/settings/MorePage.tsx`):**
   - Chia menu chính thành 3 nhóm có tiêu đề nhỏ (`Quản lý`, `Tiền & Ca`, `Hệ thống`), mỗi nhóm trong 1 `.card`; thêm mục `Đơn hàng` (`/orders`) chỉ hiện cho `gym`.
   - Gom 3 mục phụ (`Hướng dẫn cài`, `Chính sách bảo mật`, `Xem lại hướng dẫn`) thành hàng nút gọn (`btn-ghost min-h-11`) ở cuối trang.
3. **Trang Cài đặt (`src/features/settings/SettingsPage.tsx`):**
   - Công tắc `Phiếu báo bếp` và `<KitchenSection />` chỉ hiện khi `s.businessType === 'cart' || s.businessType === 'cafe' || !!s.kitchenTicket || !!s.kitchenScreen`.
   - Trong thẻ `Loại hình tiệm`, khi `s.businessType === 'cafe'`, hiện 2 nút chọn `Gọi số (trả trước)` và `Ngồi bàn (tính sau)` cập nhật `callNumber` / `tables`.
   - Danh sách 6 công tắc `MODULE_INFO` mặc định thu gọn sau nút `"Tùy chỉnh tính năng nâng cao"` (cao tối thiểu `min-h-12`, bấm để mở/đóng).
4. **Màn Bán hàng (`src/features/pos/PosPage.tsx`):**
   - Ngôn ngữ theo loại hình: placeholder ô tìm (`Tìm hàng hoặc mã vạch` cho `retail`, `Tìm gói, nước, dụng cụ` cho `gym`, `Tìm món` cho còn lại); chữ đếm giỏ hàng & thông báo trống dùng `mặt hàng` cho `retail`, `món` cho còn lại.
   - Đổi điều kiện nút Đơn chờ/Bàn thành `showOpenBtn = !!settings.modules.tables || openCount > 0`.
   - Thu gọn thẻ `Hôm nay` thành thanh nhẹ `mt-2 min-h-10 py-1.5 px-3`.
   - Nút quét mã vạch dùng `btn-secondary shrink-0 px-3` có `<Icon name="scan" size={20} />` kèm chữ `Quét`.
   - Thêm trạng thái `viewMode` (`'grid' | 'list'`), mặc định `'list'` cho `retail` và `'grid'` cho loại khác, lưu `localStorage` theo khóa `sbh.posView.<businessType>`; thêm nút chuyển đổi `Ô vuông` / `Danh sách` (`min-h-11`) cạnh hàng danh mục; giao diện `list` hiển thị danh sách 1 cột cao tối thiểu `min-h-14` (56px) trong `.card divide-y divide-stone-100` với ảnh nhỏ 40×40 (nếu có), tên `line-clamp-2`, tồn kho `Còn N` / `Hết`, giá bán `tabular-nums` và huy hiệu số lượng trong giỏ `bg-brand-600 text-white`.

### Lệnh đã chạy & kết quả thật
- `npm run test`: **Đạt** (exit code `0` — 34 file test, 316 test đều đạt, bao gồm `src/ui/navItems.test.ts` 3/3 đạt).
- `npm run build`: **Đạt** (exit code `0` — `tsc --noEmit && tsc -p worker --noEmit && tsc -p tap --noEmit && vite build && vite build -c vite.config.tap.ts` hoàn tất không lỗi).

### Việc chưa tự kiểm được
- Mở app thật trên trình duyệt ở khổ điện thoại 360px–390px để kiểm tra trực quan bố cục, không tràn ngang và thao tác chạm các luồng vừa sửa: **chưa thử**.

### Giả định & lưu ý
- Dùng cách viết `"Tùy chỉnh tính năng nâng cao"` theo quy tắc chính tả kiểu cũ trong `AGY.md` (`"tùy"`).
- Nút chuyển chế độ xem trên `PosPage` đặt ở cuối hàng danh mục (hiển thị nhãn chế độ sẽ chuyển sang: `Ô vuông` khi đang xem `list`, `Danh sách` khi đang xem `grid`) để ô tìm kiếm và nút `Quét` / `Bàn` không bị chật ở màn hình 360px.
- Trong `FirstGuide.tsx` (ngoài phạm vi file của task) vẫn giữ nội dung hướng dẫn cũ cho các loại hình; chưa đụng vào file này.
