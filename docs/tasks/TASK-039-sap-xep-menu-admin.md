# TASK-039: Kéo thả và sắp xếp menu cho admin

- **Giao cho:** agy Hydrogen (`gemini-4-hydrogen-high`)

## Mục tiêu

Thêm tính năng **kéo thả và sắp xếp thứ tự menu cho admin (chủ tiệm)** trên trang quản lý `ProductsPage` (áp dụng cho tab **Gói hội viên** ở gym, **Hàng hóa**, và **Danh mục**), lưu ngay vào Dexie (`sortOrder`) để màn bán hàng (`PosPage`) hiển thị đúng thứ tự mới.

## Tài liệu cần đọc

- `AGY.md`
- `CLAUDE.md`
- `src/db/schema.ts` (`Category.sortOrder`, `Product.sortOrder`)
- `src/db/hooks.ts` (`useProducts`, `useCategories`)
- `src/features/products/ProductsPage.tsx`
- `src/ui/Icon.tsx`
- `src/index.css`
- `src/domain/order.test.ts` (xem mẫu test với Dexie)

## Phạm vi file

- `docs/tasks/TASK-039-sap-xep-menu-admin.md` (mục Báo cáo)
- `src/domain/reorder.ts` (tạo mới)
- `src/domain/reorder.test.ts` (tạo mới)
- `src/db/hooks.ts` (thêm `reorderProducts`, `reorderCategories`)
- `src/ui/Icon.tsx` (thêm icon `grip`, `up`, `down` nếu cần)
- `src/features/products/ProductsPage.tsx` (thêm chế độ Sắp xếp với kéo thả + nút lên/xuống)

## Yêu cầu cụ thể

1. **Hàm thuần (`src/domain/reorder.ts`)**:
   - `moveItem<T>(list: readonly T[], fromIndex: number, toIndex: number): T[]`: di chuyển phần tử an toàn, trả về bản sao mới; giữ nguyên nếu index không hợp lệ hoặc `fromIndex === toIndex`.
   - `mergeReorderedIds(allIds: readonly string[], reorderedSubsetIds: readonly string[]): string[]`: giữ nguyên thứ tự các ID không nằm trong tập con, và điền các ID trong `reorderedSubsetIds` theo thứ tự mới vào đúng các vị trí cũ của tập con đó. (Đảm bảo ở chế độ gym khi sắp xếp riêng tab `Gói hội viên` hoặc `Hàng hóa`, tab kia không bị xáo trộn).

2. **Lưu thứ tự vào Dexie (`src/db/hooks.ts`)**:
   - `reorderProducts(orderedIds: string[]): Promise<void>`: chạy trong `db.transaction('rw', db.products, ...)`, lấy danh sách product chưa xoá (`!deletedAt`) theo đúng thứ tự hiện tại (`sortOrder`, rồi `name` tiếng Việt), gọi `mergeReorderedIds` để có thứ tự mới toàn cục, cập nhật `sortOrder = 0, 1, 2...` và `updatedAt = Date.now()` cho các bản ghi có `sortOrder` thay đổi.
   - `reorderCategories(orderedIds: string[]): Promise<void>`: tương tự cho `db.categories`.

3. **Giao diện kéo thả & sắp xếp (`src/features/products/ProductsPage.tsx`, `src/ui/Icon.tsx`)**:
   - Hỗ trợ cho cả 3 tab: **Gói hội viên** (gym), **Hàng hóa**, **Danh mục**.
   - Thêm nút **"Sắp xếp"** ở thanh công cụ (hoặc cạnh nút Thêm) khi tab hiện tại có từ 2 mục trở lên. Bấm **"Sắp xếp"** sẽ xoá ô tìm kiếm `q` (nếu có) và bật chế độ sắp xếp; nút đổi thành **"Xong"**. Đổi tab thì tự thoát chế độ sắp xếp.
   - Trong chế độ sắp xếp:
     - Hiện dòng hướng dẫn ngắn: `"Kéo giữ biểu tượng ⋮⋮ hoặc bấm mũi tên để đổi thứ tự hiển thị khi bán hàng."`
     - **Kéo thả mượt trên cả máy tính và điện thoại**: dùng Pointer Events (`onPointerDown` / `onPointerMove` / `onPointerUp` / `onPointerCancel` với `setPointerCapture` và `touch-none` trên tay cầm kéo) để kéo thả trực quan. Có phản hồi thị giác rõ (viền `brand-600`, nền `brand-50`, bóng đổ nhẹ cho dòng đang kéo; tự động hoán đổi / đánh dấu vị trí thả).
     - **Nút lên / xuống (`↑` / `↓`)** trên mỗi dòng (nút cao/rộng tối thiểu 44px, `disabled` ở đầu/cuối danh sách) để bấm từng nấc dễ dàng trên điện thoại nhỏ.
     - Khi đang ở chế độ sắp xếp, bấm vào dòng không mở form sửa món/danh mục.
     - Lưu ngay vào Dexie sau mỗi lần thả hoặc bấm lên/xuống (có `toastError` nếu lỗi).
   - Tuân thủ giao diện trong `CLAUDE.md`: khổ điện thoại 360px–390px không cuộn ngang, nút tối thiểu 44px, dùng class sẵn trong `src/index.css`.

4. **Test (`src/domain/reorder.test.ts`)**:
   - Test `moveItem` (di chuyển lên, xuống, biên, index không hợp lệ, không mutate mảng gốc).
   - Test `mergeReorderedIds` (đầy đủ và tập con như gym `Gói hội viên` / `Hàng hóa`).
   - Test `reorderProducts` và `reorderCategories` với Dexie (fake-indexeddb), kiểm tra `sortOrder` cập nhật đúng và không làm hỏng bản ghi đã xoá mềm hoặc tập con khác.

## Điều cấm

- Không sửa file ngoài phạm vi.
- Không sửa `SCHEMA_VERSION` hay thêm thư viện ngoài mới.
- Không cài package, không triển khai.

## Tiêu chí hoàn thành (kiểm tra được)

- [x] `src/domain/reorder.ts` và `src/domain/reorder.test.ts` có đầy đủ test.
- [x] `reorderProducts` và `reorderCategories` lưu đúng thứ tự trong Dexie transaction.
- [x] `ProductsPage.tsx` kéo thả và bấm lên/xuống hoạt động cho Gói hội viên, Hàng hóa và Danh mục (đã kiểm tra kiểu và build; thao tác kéo thả trực tiếp trên trình duyệt/điện thoại chưa thử).
- [x] `npm run test` đạt 100%.
- [x] `npm run build` đạt không lỗi TypeScript.

## Báo cáo

### Đã làm gì, file đã tạo / sửa
- Tạo [src/domain/reorder.ts](src/domain/reorder.ts):
  - `moveItem`: di chuyển phần tử trong mảng theo index an toàn, luôn trả về bản sao mới, giữ nguyên khi index trùng hoặc không hợp lệ.
  - `mergeReorderedIds`: trộn lại danh sách ID toàn cục sau khi sắp xếp một tập con (giữ nguyên vị trí các mục ngoài tập con, điền tập con theo thứ tự mới vào đúng các chỗ cũ).
- Tạo [src/domain/reorder.test.ts](src/domain/reorder.test.ts):
  - 7 test kiểm tra `moveItem`, `mergeReorderedIds`, `reorderProducts` (tập con gói hội viên không làm xáo trộn hàng hóa và bản ghi đã xóa mềm) và `reorderCategories` với Dexie (`fake-indexeddb`).
- Sửa [src/db/hooks.ts](src/db/hooks.ts):
  - Thêm `reorderProducts` và `reorderCategories` chạy trong `db.transaction('rw', ...)`, dùng `mergeReorderedIds` và chỉ cập nhật `sortOrder = 0, 1, 2...` kèm `updatedAt` cho bản ghi có `sortOrder` thay đổi.
- Sửa [src/ui/Icon.tsx](src/ui/Icon.tsx):
  - Thêm các biểu tượng `grip`, `up`, `down`.
- Sửa [src/features/products/ProductsPage.tsx](src/features/products/ProductsPage.tsx):
  - Thêm nút **Sắp xếp** (khi tab hiện tại là `Gói hội viên`, `Hàng hóa` hoặc `Danh mục` và có từ 2 mục trở lên); bấm **Sắp xếp** sẽ xóa ô tìm kiếm `q`, bật chế độ sắp xếp, đổi nút thành **Xong**; đổi tab tự thoát chế độ sắp xếp.
  - Thêm dòng hướng dẫn `"Kéo giữ biểu tượng ⋮⋮ hoặc bấm mũi tên để đổi thứ tự hiển thị khi bán hàng."` khi đang sắp xếp.
  - Thêm thành phần `SortableList` dùng chung cho 3 tab: hỗ trợ kéo thả bằng Pointer Events (`setPointerCapture`, `touch-none` trên nút kéo `44×44px`, phản hồi `bg-brand-50`, `ring-2 ring-brand-600`, `shadow-md`, hoán đổi vị trí theo tâm từng dòng) và nút lên/xuống (`btn-icon` `44×44px`, `disabled` ở đầu/cuối), không mở form sửa khi bấm vào dòng trong lúc sắp xếp, lưu ngay vào Dexie và báo `toastError` nếu lỗi.

### Lệnh đã chạy và kết quả thật
- `npm run build` (`tsc --noEmit && tsc -p worker --noEmit && tsc -p tap --noEmit && vite build && vite build -c vite.config.tap.ts`): đạt, thoát mã 0, không lỗi TypeScript.
- `npm run test` (`vitest run`): đạt, 34 file test / 316 test đều qua (trong đó `src/domain/reorder.test.ts`: 7/7 test qua).

### Việc chưa tự kiểm được
- Mở app thật trên trình duyệt và điện thoại khổ 360px–390px để kiểm tra thao tác kéo thả cảm ứng, nút lên/xuống và kiểm chứng không cuộn ngang: **chưa thử**.
- Kiểm tra trực quan hiển thị thứ tự mới trên `PosPage` sau khi kéo thả trong giao diện: **chưa thử**.

### Câu hỏi mở & giả định
- Giả định khi bấm **Sắp xếp**, ẩn ô tìm kiếm `SearchBox` (thay bằng dòng hướng dẫn) để người dùng luôn sắp xếp trên toàn bộ danh sách của tab thay vì danh sách đang lọc dở.
- Ở chế độ sắp xếp, `actions` trên thanh tiêu đề chỉ hiển thị nút **Xong** (ẩn nút **Thêm**) để tránh bấm nhầm và giữ đủ chỗ cho tiêu đề trên màn hình nhỏ 360px.
