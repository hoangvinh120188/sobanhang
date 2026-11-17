# TASK-017: Ghi chú từng món dễ thấy, có ghi chú nhanh

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-high`)

## Mục tiêu

Ghi chú cho từng món đã có (bấm tên món trong giỏ → ô nhập, in ra bill và phiếu bếp) nhưng chủ tiệm không biết mà
bấm. Làm cho dễ thấy và nhanh: mỗi món có nút "Ghi chú" rõ ràng, bấm vào có **chip ghi chú nhanh** ("Ít đá", "Không
hành"...) bấm một cái là xong, vẫn gõ thêm được. Chủ tiệm tự sửa danh sách ghi chú nhanh trong Cài đặt.

## Tài liệu cần đọc

- `CLAUDE.md`, `AGY.md`, `docs/THIET-KE.md`
- `src/features/pos/CartPanel.tsx` (biến `noteFor`, ô ghi chú hiện có), `src/features/pos/cartStore.ts`
  (`setItemNote`, `add` — món có ghi chú không bị gộp với món cùng loại không ghi chú, giữ nguyên)
- `src/db/schema.ts` (`Settings`, `defaultSettings`), `src/db/hooks.ts` (`saveSettings`)
- `src/features/settings/SettingsPage.tsx`, `src/ui/Modal.tsx`, `src/ui/inputs.tsx`

## Việc cần làm

1. **Dữ liệu** (`src/db/schema.ts`, được phép sửa trong task này, Opus sẽ đọc lại): thêm `Settings.quickNotes?:
   string[]` (không bắt buộc, không đổi index, không thêm version). Thêm hàm thuần
   `export function quickNotesOf(s: Pick<Settings, 'quickNotes' | 'businessType'>): string[]`: có `quickNotes` thì trả
   nó; không có thì mặc định theo loại hình:
   - `cart`, `cafe`: `['Ít đá', 'Không đá', 'Ít ngọt', 'Không đường', 'Không hành', 'Không ớt', 'Mang đi']`
   - `retail`: `[]`
   Viết test cho `quickNotesOf` trong `src/db/quickNotes.test.ts`.
2. **Giỏ hàng** (`CartPanel.tsx`): dưới tên + giá mỗi món, thêm nút nhỏ kiểu `btn-ghost` cao 44 (chữ 14, biểu tượng
   `edit`/bút nếu có trong `Icon`, chữ `stone-600`): món chưa ghi chú → "Ghi chú"; đã có → hiện chính ghi chú (màu
   `amber-700`, tối đa 1 dòng, cắt bớt). Bỏ cách mở bằng bấm tên món.
   Bấm nút → mở `Modal` "Ghi chú · <tên món>":
   - Hàng chip ghi chú nhanh (`chip`, chip đang có trong ghi chú thì `chip-on`), xuống dòng được, không cuộn ngang.
     Bấm chip: chưa có thì thêm vào cuối ghi chú (nối bằng `, `), có rồi thì bỏ ra.
   - Ô nhập chữ tự do (`input`, gợi ý "Ghi chú khác"), giá trị là toàn bộ ghi chú, sửa trực tiếp được.
   - Đáy hộp thoại: "Xóa ghi chú" (`btn-ghost`, chỉ hiện khi có ghi chú) và "Xong" (`btn-primary`). Đóng hộp
     thoại cũng giữ ghi chú đã chọn. Lưu bằng `cart.setItemNote` (giá trị đã `trim`, rỗng thì bỏ ghi chú).
   - Loại hình không có ghi chú nhanh (danh sách rỗng) thì chỉ hiện ô nhập.
3. **Cài đặt** (`SettingsPage.tsx`): thẻ "Ghi chú nhanh" (chỉ khi loại hình không phải `retail` hoặc đã có
   `quickNotes`): danh sách chip có nút xóa từng cái (vùng bấm 44), ô nhập + nút "Thêm" (`btn-secondary`), nút
   "Về mặc định" (`btn-ghost`). Lưu bằng `saveSettings({ quickNotes })`. Không cho thêm trùng, tối đa 30 ký tự mỗi cái.

## Phạm vi file

`src/db/schema.ts` (chỉ thêm `quickNotes` + `quickNotesOf`), `src/db/quickNotes.test.ts` (mới),
`src/features/pos/CartPanel.tsx`, `src/features/pos/NoteModal.tsx` (mới), `src/features/settings/SettingsPage.tsx`,
mục Báo cáo của file này.

## Điều cấm

- Không đổi index, không `this.version(2)`, không sửa `src/domain/`, `src/backup/`, `worker/`. Không chạy wrangler.
  Không cài package. Không gọi công cụ MCP.
- Giao diện theo `docs/THIET-KE.md`; không emoji, không dấu chấm than.

## Tiêu chí hoàn thành (kiểm tra được)

- [ ] `npm run test` và `npm run build` đạt; có test cho `quickNotesOf`.
- [ ] Ghi chú vẫn in ra bill và phiếu bếp như cũ (không sửa `src/printing/`).
- [ ] Báo cáo ghi việc chưa thử (360px).

## Báo cáo

- **Đã làm:**
  - `src/db/schema.ts`: thêm trường tùy chọn `Settings.quickNotes?: string[]` (không đổi index, không tăng version) và hàm thuần `quickNotesOf(s)` trả `s.quickNotes` nếu có, hoặc mặc định `['Ít đá', 'Không đá', 'Ít ngọt', 'Không đường', 'Không hành', 'Không ớt', 'Mang đi']` cho `cart`/`cafe` và `[]` cho `retail`.
  - `src/db/quickNotes.test.ts` (mới): thêm 7 test cho `quickNotesOf`, `hasQuickNote`, `toggleQuickNote` và việc lưu/đặt lại `quickNotes` qua Dexie (`ShopDB`).
  - `src/features/pos/NoteModal.tsx` (mới): tạo hộp thoại `Ghi chú · <tên món>` gồm hàng chip ghi chú nhanh xuống dòng (`chip` / `chip-on`, ẩn khi danh sách rỗng), ô nhập `input` ("Ghi chú khác"), nút đáy `"Xóa ghi chú"` (`btn-ghost`, chỉ hiện khi có nội dung) và `"Xong"` (`btn-primary`); đóng hộp thoại cũng lưu ghi chú đã chọn (đã `trim`, rỗng thì xóa ghi chú) qua `onSave` → `cart.setItemNote`.
  - `src/features/pos/CartPanel.tsx`: bỏ mở ô ghi chú bằng cách bấm tên món và bỏ ô nhập inline; thêm nút `btn-ghost` cao 44 (`h-11 min-h-11`, chữ 14, biểu tượng `edit`) dưới tên + giá mỗi món (chưa có ghi chú hiện `"Ghi chú"` màu `stone-600`, đã có hiện nội dung ghi chú màu `amber-700` tối đa 1 dòng `truncate`), bấm vào mở `NoteModal`.
  - `src/features/settings/SettingsPage.tsx`: thêm thẻ `"Ghi chú nhanh"` (chỉ hiện khi `businessType !== 'retail'` hoặc đã có `quickNotes`) gồm danh sách chip kèm nút xóa vùng bấm `h-11 w-11` (44×44), ô nhập (tối đa 30 ký tự) + nút `"Thêm"` (`btn-secondary`, chặn trùng không phân biệt hoa thường), và nút `"Về mặc định"` (`btn-ghost`, lưu `quickNotes: undefined` để quay về mặc định).
- **Lệnh đã chạy và kết quả:**
  - `npm run test`: đạt — 11 file test đạt, 106 test đạt (bao gồm 7 test mới trong `src/db/quickNotes.test.ts`).
  - `npm run build`: đạt — `tsc --noEmit && tsc -p worker --noEmit && vite build` thoát mã 0, sinh `dist/` (138 modules).
- **Chưa thử:**
  - Mở app trong trình duyệt ở khổ điện thoại / đo thực tế 360px để kiểm tra tràn ngang và thao tác chạm.
  - Chạy thử luồng bán hàng, mở hộp thoại ghi chú, sửa cài đặt và xuất ảnh bill / phiếu bếp thực tế trên giao diện (đã đọc `src/printing/kitchen.ts` và thấy vẫn dùng `line.note` từ `OrderItem.note`, chưa sửa `src/printing/`).
- **Giả định & ghi chú:**
  - Chọn cách khớp chip ghi chú nhanh theo từng đoạn phân cách bởi dấu phẩy (không phân biệt hoa thường) trong `hasQuickNote` / `toggleQuickNote` để tránh bật nhầm chip con (ví dụ `"Đá"` khi ghi chú là `"Ít đá"`).
  - Nút `"Xóa ghi chú"` trong `NoteModal` xóa ghi chú và đóng hộp thoại ngay (1 chạm); bấm `×`, nền tối hoặc `Esc` lưu giá trị đã chọn/nhập hiện tại rồi đóng.
  - Nút `"Về mặc định"` trong Cài đặt gọi `saveSettings({ quickNotes: undefined })` (tương tự `logo: undefined`), vì vậy nếu tiệm `retail` trước đó có `quickNotes` riêng và bấm `"Về mặc định"`, thẻ `"Ghi chú nhanh"` sẽ ẩn đi theo quy tắc hiển thị.
