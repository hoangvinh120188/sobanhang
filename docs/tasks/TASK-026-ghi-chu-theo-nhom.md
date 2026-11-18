# TASK-026: Ghi chú nhanh theo nhóm món

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-xhigh`) — có đụng `src/db/schema.ts`

## Mục tiêu

Chủ dự án (18/11/2026): ghi chú nhanh phải gắn với nhóm món để khỏi chọn nhầm. Bấm ghi chú cho "Bánh mì thịt"
không được hiện "Ít đá"; cho "Cà phê sữa" không hiện "Không hành".

## Tài liệu cần đọc

- `CLAUDE.md` (Quy tắc dữ liệu, Giao diện), `docs/THIET-KE.md`
- `src/db/schema.ts`: `Category` (dòng ~52), `Settings.quickNotes` (dòng ~41), `DEFAULT_QUICK_NOTES`, `quickNotesOf` (dòng ~290)
- `src/db/quickNotes.test.ts`
- `src/features/pos/CartPanel.tsx` (dòng ~26 và ~210: mở `NoteModal` với `quickNotes` chung)
- `src/features/pos/NoteModal.tsx`
- `src/features/products/ProductsPage.tsx`: `CategoryForm` (dòng ~120)
- `src/features/settings/SettingsPage.tsx` (khối "Ghi chú nhanh", dòng ~272)
- `src/db/seed.ts` (dữ liệu mẫu)

## Phạm vi file

- `src/db/schema.ts` (chỉ thêm trường tùy chọn + hàm thuần; **không** thêm `this.version`, không đổi chỉ mục)
- `src/db/quickNotes.test.ts`
- `src/db/seed.ts`
- `src/features/pos/CartPanel.tsx`, `src/features/pos/NoteModal.tsx` (nếu cần)
- `src/features/products/ProductsPage.tsx`
- `src/features/settings/SettingsPage.tsx` (chỉ sửa câu chữ giải thích)
- `docs/tasks/TASK-026-ghi-chu-theo-nhom.md` (mục Báo cáo)

## Việc cần làm

1. **Dữ liệu** (`schema.ts`): thêm `quickNotes?: string[]` vào `Category`. Trường tùy chọn, không có chỉ mục, nên
   **không** cần version mới; ghi chú bằng một dòng comment. Bản sao lưu cũ không có trường này vẫn khôi phục được.
2. **Hàm thuần** `quickNotesForCategory(category: Pick<Category,'name'|'quickNotes'> | undefined, settings)`:
   - Nhóm có `quickNotes` (kể cả mảng rỗng) → dùng đúng danh sách đó.
   - Nhóm chưa đặt → **đoán theo tên nhóm** (không phân biệt hoa thường, bỏ dấu để so):
     - Đồ uống (tên chứa: cà phê, cafe, coffee, trà, nước, sinh tố, nước ép, sữa, đá xay, soda) →
       `['Ít đá', 'Không đá', 'Đá riêng', 'Ít ngọt', 'Không đường', 'Mang đi']`
     - Đồ ăn (bánh mì, cơm, bún, phở, mì, xôi, hủ tiếu, cháo, bánh) →
       `['Không hành', 'Không ớt', 'Không rau', 'Nhiều tương', 'Mang đi']`
     - Không khớp → danh sách chung `quickNotesOf(settings)` như hiện nay.
   - Món không có nhóm → danh sách chung.
   - Viết test đủ các trường hợp trên trong `quickNotes.test.ts` (gồm "BÁNH MÌ", "Trà & nước", tên không dấu "ca phe").
3. **Giỏ hàng** (`CartPanel.tsx`): khi mở ghi chú cho một dòng, tìm món theo `productId` của dòng → nhóm của món →
   `quickNotesForCategory`. Dòng không tìm được món (đã xóa) → danh sách chung. Dùng dữ liệu đã có từ hook
   (`useProducts`/`useCategories` trong `src/db/hooks.ts`), không truy vấn mới mỗi lần bấm nếu tránh được.
4. **Sửa nhóm món** (`CategoryForm`): thêm khối "Ghi chú nhanh cho nhóm này":
   - Hiện danh sách đang áp dụng (đã đặt hoặc đoán theo tên) dạng chip có nút xóa ×, ô nhập + nút "Thêm".
   - Nút "Dùng mặc định" (chỉ bật khi nhóm đã tự đặt) → lưu `quickNotes: undefined`.
   - Khi lưu nhóm: nếu người dùng chưa đụng vào danh sách thì **không** ghi `quickNotes` (để còn đoán theo tên).
   - Chữ trên màn hình tiếng Việt thường ngày, nút cao ≥ 44px, dùng class chung (`chip`, `input`, `btn-*`), báo bằng
     `toast`, không `alert`.
5. **Cài đặt** (`SettingsPage.tsx`): đổi câu giải thích khối "Ghi chú nhanh" thành: đây là danh sách dùng cho món
   không có nhóm hoặc nhóm không đoán được; muốn riêng cho từng nhóm thì vào Sản phẩm → Nhóm.
6. **Dữ liệu mẫu** (`seed.ts`): không cần đặt `quickNotes` cho nhóm mẫu (đoán theo tên đã đúng). Không đổi gì khác.

## Điều cấm

- Không thêm `this.version`, không đổi chỉ mục, không đổi `SCHEMA_VERSION`. Không sửa `src/backup/`, `worker/`, `migrations/`, `src/domain/`.
- Không đổi luật đơn hàng, kho, nợ. Không cài package. Không chạy `wrangler`.

## Tiêu chí hoàn thành (kiểm tra được)

- [ ] `npm run test` đạt, có test mới cho `quickNotesForCategory`.
- [ ] `npm run build` đạt.
- [ ] Tiệm mẫu cafe: ghi chú cho "Bánh mì thịt" không có "Ít đá"; cho "Cà phê sữa" không có "Không hành".
- [ ] Đặt riêng ghi chú cho một nhóm → giỏ hiện đúng danh sách đó; bấm "Dùng mặc định" → quay về đoán theo tên.

## Báo cáo

- **Đã làm:**
  - `src/db/schema.ts`: Thêm trường tùy chọn `quickNotes?: string[]` vào `Category` (không thêm `this.version`, không đổi chỉ mục, không đổi `SCHEMA_VERSION`; đã chú thích bằng comment). Thêm hàm thuần `quickNotesForCategory(category, settings)` ưu tiên `category.quickNotes` (kể cả mảng rỗng `[]`), nếu chưa đặt thì đoán theo tên nhóm đã bỏ dấu/viết thường (nhóm Đồ uống / Đồ ăn theo danh sách từ khóa quy định), không khớp hoặc không có nhóm thì dùng `quickNotesOf(settings)`.
  - `src/features/pos/CartPanel.tsx`: Dùng `useProducts()` và `useCategories()` (từ `src/db/hooks.ts`, không truy vấn thêm mỗi lần bấm) để tra từ `productId` → `categoryId` → `quickNotesForCategory`, truyền kết quả vào `NoteModal` (món đã xóa hoặc không có nhóm rơi về danh sách chung).
  - `src/features/products/ProductsPage.tsx`: Thêm khối "Ghi chú nhanh cho nhóm này" trong `CategoryForm` gồm các `chip` đang áp dụng kèm nút xóa `×` (`44×44px`), ô nhập (tối đa 30 ký tự, báo trùng bằng `toast`) + nút `Thêm` (`btn-secondary`), và nút `Dùng mặc định` (`btn-ghost`, chỉ bật khi nhóm đã tự đặt). Chưa chỉnh sửa danh sách thì không ghi `quickNotes` khi lưu (để giữ đoán theo tên); bấm `Dùng mặc định` rồi `Lưu` sẽ ghi `quickNotes: undefined`.
  - `src/features/settings/SettingsPage.tsx`: Thêm câu giải thích dưới tiêu đề khối "Ghi chú nhanh": dùng cho món không có nhóm hoặc nhóm không đoán được; muốn đặt riêng cho từng nhóm thì vào `Hàng hóa → Danh mục`.
  - `src/db/quickNotes.test.ts`: Thêm test cho `quickNotesForCategory` (ưu tiên danh sách riêng, mảng rỗng `[]`, đoán đồ uống/đồ ăn gồm `"BÁNH MÌ"`, `"Trà & nước"`, `"ca phe"`, không khớp, không có nhóm, trả về bản sao mới) và test lưu/đặt lại `Category.quickNotes` trong `ShopDB` (gồm dữ liệu mô phỏng tiệm mẫu cafe cho `"Bánh mì thịt"`, `"Cà phê sữa"`, món đã xóa).
  - `src/db/seed.ts`, `src/features/pos/NoteModal.tsx`: không sửa vì không cần thay đổi.
- **Lệnh đã chạy và kết quả thật:**
  - `npm run test`: đạt (`Test Files 18 passed (18)`, `Tests 163 passed (163)`).
  - `npm run build`: đạt (`tsc --noEmit && tsc -p worker --noEmit && vite build`, `✓ 147 modules transformed`, `✓ built in 327ms`, `PWA v2.0.0`).
- **Chưa thử (không tự kiểm được):**
  - Mở app trên trình duyệt / điện thoại để bấm thử luồng thêm/sửa danh mục và mở ghi chú trong giỏ hàng.
  - Kiểm tra hiển thị và tràn ngang ở khổ màn hình `360px`.
- **Giả định & câu hỏi còn mở:**
  - **Nhóm `"Đồ nước"` ở tiệm `retail` (`src/db/seed.ts`):** Theo đúng danh sách từ khóa được giao (`nước`), `quickNotesForCategory` hiện đoán không phụ thuộc `businessType` nên nhóm `"Đồ nước"` của tiệm điện nước sẽ khớp từ khóa `"nước"` và ra gợi ý đồ uống (`Ít đá`, `Không đá`...). Cần chốt xem có nên bỏ qua đoán theo tên khi `settings.businessType === 'retail'` hay không.
  - **Khớp từ khóa theo ranh giới từ:** Hàm chuẩn hóa đổi ký tự không phải chữ-số thành khoảng trắng trước khi so khớp trọn từ/cụm từ để tránh nhận nhầm (ví dụ `"Combo"` không khớp nhầm `"cơm"`, `"Tráng miệng"` không khớp nhầm `"trà"`/`"mì"`). Giả định tên nhóm có khoảng trắng hoặc dấu phân cách giữa các từ (không viết dính liền như `"caphe"`, `"banhmi"`).
  - **Nút "Dùng mặc định" trong `CategoryForm`:** Khi bấm sẽ đưa danh sách trong form về trạng thái mặc định/đoán theo tên (`undefined`), và ghi `quickNotes: undefined` xuống IndexedDB khi bấm `Lưu` (giống các trường khác trong modal).
  - **Câu chữ đường dẫn ở `SettingsPage.tsx`:** Task ghi `Sản phẩm → Nhóm`, nhưng giao diện thực tế của app là `Hàng hóa` và tab `Danh mục`, nên đã ghi `Hàng hóa → Danh mục` để chủ tiệm tìm đúng chỗ.
