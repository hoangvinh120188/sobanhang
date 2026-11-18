# Quy chuẩn giao diện Sổ Bán Hàng

Chủ dự án chốt 17/11/2026. Mọi màn trong app (không tính trang giới thiệu công khai) theo file này. Class chung nằm
ở `src/index.css`; màn hình chỉ ghép class chung, không tự đặt cỡ nút, bo góc, đổ bóng riêng.

## Hướng

- **Sản phẩm:** sổ bán hàng cho tiệm nhỏ, chủ tiệm và nhân viên bấm nhanh trên điện thoại, nhiều người lớn tuổi.
- **Tính cách:** nhanh, chắc tay, ấm.
- **Thế giới:** quầy tính tiền, cuốn sổ ghi, tờ bill giấy nhiệt.
- **Chỗ nổi bật (chỉ ở đây mới đậm màu, to):** con số tổng tiền (giỏ hàng, thu tiền, báo cáo) và tờ bill.
- **Dấu riêng:** **thẻ số** — số order hiện như tấm thẻ (chữ số đơn cách, to, khung bo góc, mép răng cưa
  `.bill-edge` ở đáy). Chỉ dùng cho số order (gọi số) và tên bàn, không dùng chỗ khác.

## Màu

- Nền, mặt thẻ, viền, chữ: thang `stone` (xám ấm). Nền app `stone-100`, mặt thẻ trắng, viền `stone-200`.
- Chữ 3 vai: chính `stone-900`, phụ `stone-600`, mờ `stone-500`. Không dùng `stone-400` cho chữ cần đọc.
- Màu nhấn `brand-*` (người dùng đổi được ở "Chữ và màu", nên luôn dùng biến `brand-*`, không ghi mã màu):
  **chỉ** cho nút chính của màn, mục đang chọn (tab, chip, nav), số tổng tiền, trạng thái đang chọn.
  Nút +/− số lượng, biểu tượng, viền thẻ món thường **không** dùng màu nhấn.
- Màu ý nghĩa: đỏ `red-600` cho xóa/lỗi, hổ phách `amber` cho chờ/nhắc. Không dùng chuyển màu, không bóng màu.
- Màu nhóm món (`src/ui/categoryColor.ts`): chỉ cho chip nhóm chưa chọn và ô món chưa có ảnh; luôn là màu nhạt, không dùng cho nút.

## Chữ

- Cỡ (theo rem để chức năng "cỡ chữ" vẫn chạy): 12 phụ chú · 14 nhãn · 16 thân · 18 tiêu đề hộp thoại/tiêu đề trang ·
  24 số tiền phụ · 32–40 tổng tiền/thẻ số.
- Độ đậm: 400 thân, 500 nhãn + tên món + nút, 600 chỉ cho tiêu đề trang, số tổng tiền, thẻ số. **Không** dùng 700+
  (trừ chữ vẽ trên bill). Phân cấp bằng cỡ và màu, không bằng đậm.
- Số tiền luôn `tabular-nums`, dạng `25.000đ`.
- Không chữ in hoa có giãn chữ, không chấm cuối nhãn/nút, không dấu chấm than.

## Khoảng cách (lưới 4px)

- Lề trang 16. Trong thẻ 16. Giữa các thẻ 12. Giữa các nhóm 24.
- Danh sách: mỗi dòng cao tối thiểu 56, đệm ngang 16.
- **Thanh nút ở đáy** (giỏ hàng, hộp thoại, trang có nút lưu): dùng class `.bottom-bar` — đệm 12 trên, 16 ngang,
  **đáy = 12 + vùng an toàn của máy** (`calc(12px + env(safe-area-inset-bottom))`). Không bao giờ để nút chạm mép.
- Thanh menu dưới (nav) chỉ cộng vùng an toàn (`.pb-safe`), vì mục nav đã cao 64.

## Bo góc

- Nút, ô nhập, ô chọn: 12 (`rounded-xl`).
- Thẻ, ô món: 16 (`rounded-2xl`).
- Hộp thoại kéo từ dưới: 24 ở hai góc trên.
- Chip lọc (danh mục, khoảng thời gian, chọn nhanh tiền): tròn hẳn (`rounded-full`) — chỉ chip mới tròn hẳn.
- Nút bên trong thẻ: bo nhỏ hơn thẻ.

## Nút

| Class | Dùng khi | Cao |
| --- | --- | --- |
| `btn-primary` | 1 việc chính của màn (Thanh toán, Lưu, Thêm) | 48 |
| `btn-primary btn-lg` | việc chính ở thanh đáy (Thanh toán, Đã nhận tiền) | 56 |
| `btn-secondary` | việc phụ cạnh nút chính (Lưu đơn, Báo bếp) — nền trắng, viền `stone-300` | 48 |
| `btn-ghost` | việc nhẹ (Bỏ qua, Quay lại) — không nền | 44 |
| `btn-danger` | xóa, hủy đơn | 48 |
| `btn-icon` | nút chỉ có biểu tượng, 44×44, chữ `stone-600` | 44 |

- `btn-soft`, `btn-outline` cũ: đổi hết sang `btn-secondary` (hoặc `btn-ghost`); xóa class cũ khi không còn dùng.
- Mỗi màn chỉ **một** `btn-primary`. Nút ở tiêu đề trang dùng `btn-primary` cỡ thường (48), không được cao hơn thanh
  tiêu đề.
- Trạng thái: bấm → thu nhỏ 0.98; tắt → mờ 40%; bàn phím → viền `ring-2 ring-brand-600 ring-offset-2`.
- Chuyển động: `transition-colors` hoặc `transition-[transform,background-color]` 150ms. Không `transition` chung.
- Nút +/− số lượng (`Stepper`): 40×40 trong vùng bấm 44, nền `stone-100`, chữ `stone-800`; không màu nhấn.

## Thành phần khác

- `card`: nền trắng, viền `stone-200`, bo 16, **không** đổ bóng.
- `input`: cao 48, viền `stone-300`, bo 12, focus viền `brand-600` + vòng `brand-100`.
- `chip` / `chip-on`: cao 40, chip-on nền `stone-900` chữ trắng (không dùng màu nhấn cho chip lọc, để màu nhấn dành
  cho nút chính). Ngoại lệ: chip chọn hình thức thanh toán dùng `chip-on` như nhau.
- `Modal`: tiêu đề 18/600, nút đóng `btn-icon`; phần nút ở đáy dùng `.bottom-bar`.
- `Page`: thanh tiêu đề cao 56, tiêu đề 18/600; nút hành động bên phải là `btn-primary` (48) hoặc `btn-icon`.
- Thẻ món ở màn bán (chốt 18/11/2026): ảnh vuông ở trên, chưa có ảnh thì chữ cái đầu trên nền màu nhóm; đã chọn
  thì viền `brand-600` 2px và huy hiệu số lượng nền `brand-600`. Đầu màn bán có thẻ "Hôm nay" (tiền đã thu).
- Dải nhắc (cài app, sao lưu): một dòng cao 44, chữ 14, có nút đóng; nhắc cài app chỉ hiện ở màn Bán hàng.
