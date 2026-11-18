# TASK-025: Màn bán hàng sinh động hơn (ảnh món to, màu theo nhóm, thẻ doanh thu hôm nay)

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-high`)

## Mục tiêu

Chủ dự án thấy màn bán hàng đơn điệu (xám, ảnh nhỏ). Chốt 18/11/2026: **ảnh món to + nới màu vừa phải**.
Chỉ đổi giao diện, không đổi dữ liệu, không đổi luật bán hàng.

## Tài liệu cần đọc

- `CLAUDE.md` (mục Giao diện), `docs/THIET-KE.md` (quy chuẩn giao diện)
- `src/features/pos/PosPage.tsx` (header, chip nhóm món dòng ~164, lưới món dòng ~187)
- `src/index.css` (class `chip`, `chip-on`, `card`, biến `brand-*`)
- `src/domain/report.ts` (`summarize`) để tính doanh thu hôm nay
- `src/ui/` để dùng lại `Icon`, `vnd`

## Phạm vi file

- `src/features/pos/PosPage.tsx`
- Tạo mới `src/ui/categoryColor.ts` (+ `src/ui/categoryColor.test.ts`)
- `src/index.css` (chỉ thêm class mới nếu cần, không sửa class cũ)
- `docs/THIET-KE.md` (cập nhật mục Màu cho đúng luật mới bên dưới)
- `docs/tasks/TASK-025-ban-hang-sinh-dong.md` (mục Báo cáo)

## Việc cần làm

1. **Màu theo nhóm món** — `src/ui/categoryColor.ts`:
   - Bảng 8 màu nhạt cố định (Tailwind: amber, orange, rose, sky, teal, lime, violet, emerald), mỗi màu có
     `bg` (mức 100), `text` (mức 800), `ring` (mức 300). Viết thẳng tên class đầy đủ để Tailwind quét được.
   - `categoryColor(categoryId: string | undefined)` trả một màu, **ổn định theo id** (băm chuỗi id, không theo thứ
     tự). Không có id → màu xám stone. Không thêm cột vào database.
   - Test: cùng id luôn cùng màu; id rỗng ra xám; 50 id ngẫu nhiên đều ra màu trong bảng.
2. **Chip nhóm món**: chip chưa chọn có nền màu nhạt của nhóm (`bg` + `text`). Chip đang chọn vẫn là `chip-on`
   (màu `brand`). Chip "Tất cả" giữ như cũ.
3. **Ô món** (lưới):
   - Có ảnh: ảnh chiếm phần trên, tỉ lệ vuông (`aspect-square`, `object-cover`), bo theo thẻ.
   - Chưa có ảnh: cùng khung vuông, nền `bg` của nhóm, giữa là **chữ cái đầu** của tên món (cỡ 32, đậm 600,
     màu `text` của nhóm). Như vậy mọi ô cao bằng nhau.
   - Dưới ảnh: tên món (tối đa 2 dòng) và giá. Giữ dòng "Còn x / Hết" như cũ. Món hết hàng: ảnh mờ 50%.
   - Món đã có trong giỏ: viền `ring-2` màu `brand-600` thay cho viền đen; số lượng ở góc vẫn như cũ nhưng nền `brand-600`.
   - Lưới: điện thoại 390px hiện **3 cột**, 360px vẫn 3 cột không cuộn ngang; màn rộng tự thêm cột.
4. **Thẻ "Hôm nay"** ngay dưới thanh tiêu đề, trên chip: một dòng gọn, `card`, trái là "Hôm nay" + số đơn, phải là
   tổng tiền đã thu hôm nay (cỡ 18, đậm 600, màu `brand-700`, `tabular-nums`). Tính bằng `useLiveQuery`:
   `db.orders.where('paidAt').aboveOrEqual(<0h hôm nay>)`, lọc `status === 'paid'`, rồi `summarize`. Xem cách
   `ReportsPage` lấy đơn theo ngày để làm giống. Bấm vào thẻ → `/reports`.
   Chưa có đơn nào: hiện "Chưa bán đơn nào" màu chữ phụ.
5. Cập nhật `docs/THIET-KE.md` mục Màu: thêm "Màu nhóm món (`src/ui/categoryColor.ts`): chỉ cho chip nhóm chưa
   chọn và ô món chưa có ảnh; luôn là màu nhạt, không dùng cho nút".

## Điều cấm

- Không sửa `src/db/`, `src/domain/`, `src/backup/`, `worker/`, `migrations/`. Không đổi cấu trúc bảng.
- Không cài package. Không chạy `wrangler`, không triển khai.
- Không dùng chuyển màu (gradient), không đổ bóng màu, không chữ đậm 700+, không emoji.
- Không đổi hành vi bấm món, giỏ, thu tiền.

## Tiêu chí hoàn thành (kiểm tra được)

- [x] `npm run test` đạt (có test mới của `categoryColor`).
- [x] `npm run build` đạt.
- [ ] 390px: lưới 3 cột, ô có ảnh và ô chữ cái cao bằng nhau; 360px không cuộn ngang. (chưa thử trên trình duyệt/điện thoại)
- [ ] Thẻ "Hôm nay" hiện đúng tổng tiền đơn đã thanh toán hôm nay. (chưa thử trên trình duyệt/điện thoại)

## Báo cáo

- **Đã làm:**
  - Tạo [categoryColor.ts](file:///E:/AI_Graphic/quanly_shop/src/ui/categoryColor.ts): bảng 8 màu nhạt (`amber`, `orange`, `rose`, `sky`, `teal`, `lime`, `violet`, `emerald`) với `bg` mức 100, `text` mức 800, `ring` mức 300; hàm `categoryColor(categoryId)` băm FNV-1a 32-bit ổn định theo `id`, trả về màu `stone` khi không có `id` hoặc chuỗi rỗng.
  - Tạo [categoryColor.test.ts](file:///E:/AI_Graphic/quanly_shop/src/ui/categoryColor.test.ts): 3 test kiểm tra cùng `id` luôn cùng màu, `id` rỗng/undefined trả về `stone`, và 50 `id` ngẫu nhiên đều ra màu trong bảng 8 màu.
  - Sửa [PosPage.tsx](file:///E:/AI_Graphic/quanly_shop/src/features/pos/PosPage.tsx):
    - Thêm thẻ "Hôm nay" (ngay dưới hàng tìm kiếm, trên hàng chip nhóm món), tính bằng `useLiveQuery` truy vấn `db.orders.where('paidAt').aboveOrEqual(startOfDay(Date.now()))`, lọc `status === 'paid'`, tổng hợp qua `summarize`. Bấm vào đi tới `/reports`; chưa có đơn thì hiện "Chưa bán đơn nào" màu `stone-600`; có đơn thì hiện `"Hôm nay · X đơn"` bên trái và tổng tiền `text-lg font-semibold text-brand-700 tabular-nums` bên phải.
    - Chip nhóm món chưa chọn dùng `border-transparent` + `color.bg` + `color.text`; chip đang chọn giữ `chip-on`; chip "Tất cả" giữ nguyên.
    - Lưới món đổi thành `grid-cols-3 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(132px,1fr))]` để màn 360px và 390px luôn hiện 3 cột; mỗi ô dùng `min-w-0` tránh tràn ngang.
    - Ô món: ảnh dùng `aspect-square w-full shrink-0 rounded-t-2xl object-cover`; chưa có ảnh dùng khung vuông `aspect-square` nền `color.bg`, chữ cái đầu cỡ `text-[2rem]` (32px theo rem), `font-semibold`, màu `color.text`; món hết hàng thêm `opacity-50` ở phần ảnh/khung chữ cái; món có trong giỏ dùng `border-brand-600 ring-2 ring-brand-600` và huy hiệu số lượng `bg-brand-600`.
  - Cập nhật [THIET-KE.md](file:///E:/AI_Graphic/quanly_shop/docs/THIET-KE.md) mục Màu: bổ sung quy ước màu nhóm món (`src/ui/categoryColor.ts`).
- **Lệnh đã chạy và kết quả:**
  - `npm run test` → Đạt (18 test files passed, 158 tests passed).
  - `npm run build` → Đạt (`tsc --noEmit && tsc -p worker --noEmit && vite build` thoát mã 0).
- **Chưa tự kiểm tra được (chưa thử):**
  - Mở trình duyệt / điện thoại thật ở khổ 390px và 360px để kiểm tra trực quan lưới 3 cột, chiều cao đều nhau, không cuộn ngang, và hiển thị thực tế của thẻ "Hôm nay".
- **Giả định và lưu ý mở:**
  - Trong `src/index.css`, class `.chip-on` hiện có màu nền `stone-900` (theo quy định `docs/THIET-KE.md`), khác với ghi chú "(màu `brand`)" trong đề bài; vì đề bài yêu cầu không sửa class cũ trong `src/index.css` nên đã giữ nguyên `.chip-on`.
  - Ở `docs/THIET-KE.md` mục "Thành phần khác" vẫn còn câu cũ về thẻ món đang chọn dùng viền và huy hiệu `stone-900`; chưa tự ý sửa vì đề bài chỉ yêu cầu cập nhật mục Màu.
  - Với chip nhóm món chưa chọn, đã thêm `border-transparent` để viền `stone-300` mặc định của `.chip` không làm xỉn nền màu nhạt.
  - Phần khung vuông không có ảnh cũng áp dụng `opacity-50` khi món hết hàng (`out`) cho đồng nhất với món có ảnh.
