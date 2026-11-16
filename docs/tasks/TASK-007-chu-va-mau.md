# TASK-007: Chữ và màu tùy người dùng

- **Giao cho:** agy Gemini 4 Hydrogen (`gemini-4-hydrogen-high`)

## Mục tiêu

Chủ tiệm (kể cả người lớn tuổi) tự chỉnh cỡ chữ, độ đậm, kiểu chữ, màu chủ đạo và chế độ tương phản cao. Chỉnh xong
cả app đổi theo ngay, mở lại app vẫn giữ. Cỡ chữ hỏi luôn ở bước thiết lập tiệm.

## Tài liệu cần đọc

- `AGY.md`, `CLAUDE.md` (mục Giao diện)
- `src/index.css` (khối `@theme` màu `brand-*`, class chung, `.public-font`)
- `src/main.tsx`, `src/App.tsx`, `src/features/settings/MorePage.tsx`, `src/features/settings/SettingsPage.tsx` (xem cách
  dùng `Page`, `card`)
- `src/features/onboarding/Onboarding.tsx`
- `vite.config.ts` (khối `workbox`), `index.html` (đang nạp font Be Vietnam Pro từ Google Fonts)
- `src/ui/Icon.tsx` (chỉ dùng icon có sẵn)

## Thiết kế đã chốt

Lưu trong localStorage khóa `sbh.display` (JSON, bọc try/catch), riêng từng máy, KHÔNG lưu vào Dexie (không đổi
`src/db/schema.ts`). Áp dụng bằng thuộc tính trên thẻ `<html>`.

- **Cỡ chữ** `size`: `vua` 100%, `lon` 112.5%, `rat-lon` 125%, `cuc-lon` 140% → đặt `font-size` của `html`
  (Tailwind dùng rem nên cả app phóng to theo). **Mặc định `lon`.** Nhãn: "Vừa", "Lớn", "Rất lớn", "Cực lớn".
- **Độ đậm** `weight`: `thuong` | `dam`. Đậm: chữ thường thành 500, `font-medium` thành 600, `font-semibold` thành
  700 (Tailwind v4 dùng biến `--font-weight-*`, ghi đè biến dưới `html[data-weight="dam"]`). Mặc định `thuong`.
- **Kiểu chữ** `font`: `may` (chữ của máy, như hiện nay) | `be-vietnam` ('Be Vietnam Pro'). Mặc định `may`.
  Nhãn: "Chữ của máy", "Be Vietnam Pro".
- **Màu chủ đạo** `accent`: `xanh-la` (mặc định, giữ đúng màu hiện có), `xanh-duong`, `cam`, `do`, `tim`. Ghi đè
  các biến `--color-brand-50/100/200/500/600/700/800` dưới `html[data-accent="..."]` bằng bảng màu Tailwind tương ứng
  (blue, orange, red, violet). Nhãn: "Xanh lá", "Xanh dương", "Cam", "Đỏ", "Tím".
- **Tương phản cao** `contrast`: boolean. Bật thì nền trang trắng (`body` trắng thay `stone-100`), chữ phụ đậm hơn
  (ghi đè `--color-stone-400/500/600` thành tông tối hơn), viền `stone-200/300` đậm hơn. Mặc định tắt.

## Phạm vi file

- Tạo `src/ui/display.ts`:
  - kiểu `DisplayPrefs`, hằng `DEFAULT_DISPLAY`, danh sách lựa chọn kèm nhãn tiếng Việt;
  - `parseDisplay(raw: string | null): DisplayPrefs` (hàm thuần: JSON hỏng, thiếu trường, giá trị lạ → dùng mặc định
    cho trường đó);
  - `displayAttrs(p): Record<string, string>` (hàm thuần, trả `{ 'data-size', 'data-weight', 'data-font',
    'data-accent', 'data-contrast' }`);
  - `loadDisplay()`, `saveDisplay(p)`, `applyDisplay(p)` (đặt thuộc tính lên `document.documentElement`), và store
    zustand `useDisplay` để giao diện cập nhật ngay.
- Tạo `src/ui/display.test.ts`: test Vitest cho `parseDisplay` và `displayAttrs` (ít nhất 8 trường hợp: rỗng, JSON
  hỏng, giá trị lạ, đủ trường, thiếu một trường…).
- Sửa `src/main.tsx`: gọi `applyDisplay(loadDisplay())` TRƯỚC khi render để không bị nháy.
- Sửa `src/index.css`: thêm các luật `html[data-size=...]`, `html[data-weight="dam"]`, `html[data-font="be-vietnam"]`
  (áp cho `body`), `html[data-accent=...]`, `html[data-contrast="1"]`. Không đổi class chung đang có.
- Tạo `src/features/settings/DisplayPage.tsx`, đường `#/hien-thi`, tiêu đề "Chữ và màu":
  - Ô xem trước ở đầu trang (một `card` giả một món: "Cà phê sữa" – "18.000đ", một nút `btn-primary` "Thanh toán",
    một dòng chữ phụ) — đổi tới đâu thấy tới đó.
  - Mỗi mục là một nhóm nút chọn to (cao ≥ 48px, nút đang chọn có viền `brand-600` và dấu `check`). Cỡ chữ: mỗi nút
    hiện chữ "Aa" đúng cỡ đó. Màu: ô tròn màu + tên màu. Tương phản cao: công tắc bật/tắt (xem cách làm công tắc ở
    `Onboarding.tsx` "Thêm vài món mẫu").
  - Nút chữ "Trả về mặc định" ở cuối (hỏi lại bằng `confirmDialog`).
- Sửa `src/App.tsx`: thêm route `hien-thi` trong nhánh app (cạnh `tai-khoan`).
- Sửa `src/features/settings/MorePage.tsx`: thêm mục "Chữ và màu" (gợi ý "Cỡ chữ, độ đậm, màu", icon `edit`) ngay
  sau mục "Tài khoản".
- Sửa `src/features/onboarding/Onboarding.tsx`: thêm mục "Cỡ chữ" (4 nút "Aa" như trên, mặc định đang chọn "Lớn")
  ngay dưới ô Tên tiệm; chọn là đổi ngay cả màn hình và lưu luôn.
- Sửa `vite.config.ts`: trong `workbox` thêm `runtimeCaching` kiểu `CacheFirst` cho `https://fonts.googleapis.com` và
  `https://fonts.gstatic.com` (tên cache `google-fonts`, giữ 1 năm, tối đa 20 mục) để font Be Vietnam Pro dùng được
  khi không có mạng sau lần mở đầu.
- Sửa `docs/tasks/TASK-007-chu-va-mau.md` (chỉ mục Báo cáo).

## Kết quả mong đợi

- Ở khổ 360px với cỡ "Cực lớn": trang Chữ và màu, màn bán hàng, thanh dưới không bị cuộn ngang (chữ dài thì xuống
  dòng hoặc cắt bằng `truncate`, chỉ sửa trong file thuộc phạm vi; chỗ tràn ở file khác thì ghi vào Báo cáo).
- Chữ tiếng Việt thường ngày, không emoji, không dấu chấm than, không màu chuyển sắc.

## Điều cấm

- Không sửa file ngoài phạm vi. Không cài package. Không sửa `src/db/`, `src/domain/`, `src/backup/`, `worker/`.
- Không dùng `alert`/`confirm`.
- Đặt tên file không trùng nhau khi bỏ qua hoa/thường (Windows): ví dụ không được có cả `display.ts` và `Display.tsx`
  trong cùng thư mục.

## Tiêu chí hoàn thành (kiểm tra được)

- [ ] `npm run test` đạt, có test mới của `display.ts`.
- [ ] `npm run build` đạt.
- [ ] Báo cáo ghi rõ file đã tạo/sửa; việc xem trên điện thoại thật ghi "chưa thử".

## Báo cáo

- **Đã làm:**
  - Tạo [src/ui/display.ts](file:///E:/AI_Graphic/quanly_shop/src/ui/display.ts): kiểu `DisplayPrefs`, hằng `DEFAULT_DISPLAY` (mặc định `size: 'lon'`, `weight: 'thuong'`, `font: 'may'`, `accent: 'xanh-la'`, `contrast: false`), các danh sách lựa chọn kèm nhãn tiếng Việt (`SIZE_OPTIONS`, `WEIGHT_OPTIONS`, `FONT_OPTIONS`, `ACCENT_OPTIONS`), hàm thuần `parseDisplay` và `displayAttrs`, các hàm `loadDisplay`, `saveDisplay`, `applyDisplay` (lưu `sbh.display` trong `localStorage` có `try/catch`, gắn `data-*` lên `document.documentElement`), và store Zustand `useDisplay`.
  - Tạo [src/ui/display.test.ts](file:///E:/AI_Graphic/quanly_shop/src/ui/display.test.ts): 10 test case cho `parseDisplay` và `displayAttrs` (giá trị `null`, chuỗi rỗng, JSON hỏng, JSON không phải object, đủ trường, thiếu trường, giá trị lạ kèm trường hợp lệ, bất biến `DEFAULT_DISPLAY`, chuyển đổi thuộc tính tương phản tắt/bật).
  - Sửa [src/main.tsx](file:///E:/AI_Graphic/quanly_shop/src/main.tsx): gọi `applyDisplay(loadDisplay())` trước khi render.
  - Sửa [src/index.css](file:///E:/AI_Graphic/quanly_shop/src/index.css): thêm các luật cho `html[data-size=...]`, `html[data-weight="dam"]`, `html[data-font="be-vietnam"] body`, `html[data-accent=...]`, `html[data-contrast="1"]` (nền `body` trắng, tăng độ đậm cho `--color-stone-200/300/400/500/600`); giữ nguyên các class dùng chung hiện có.
  - Tạo [src/features/settings/DisplayPage.tsx](file:///E:/AI_Graphic/quanly_shop/src/features/settings/DisplayPage.tsx): trang `#/hien-thi` tiêu đề "Chữ và màu", có ô xem trước ("Cà phê sữa" – "18.000đ", dòng chữ phụ, nút `btn-primary` "Thanh toán"), các nhóm nút chọn cao ≥ 48px (`min-h-12`) với viền `brand-600` và icon `check` (cỡ chữ hiện "Aa" theo cỡ tương ứng, màu hiện ô tròn màu + tên màu), công tắc `Toggle` cho tương phản cao, và nút chữ "Trả về mặc định" có hỏi lại bằng `confirmDialog`.
  - Sửa [src/App.tsx](file:///E:/AI_Graphic/quanly_shop/src/App.tsx): thêm route `hien-thi` trong nhánh app ngay sau `tai-khoan`.
  - Sửa [src/features/settings/MorePage.tsx](file:///E:/AI_Graphic/quanly_shop/src/features/settings/MorePage.tsx): thêm mục "Chữ và màu" (gợi ý "Cỡ chữ, độ đậm, màu", icon `edit`) ngay sau mục "Tài khoản".
  - Sửa [src/features/onboarding/Onboarding.tsx](file:///E:/AI_Graphic/quanly_shop/src/features/onboarding/Onboarding.tsx): thêm mục "Cỡ chữ" (4 nút "Aa", mặc định chọn "Lớn") ngay dưới ô Tên tiệm, chọn là áp dụng ngay cho toàn màn hình và lưu xuống `localStorage`.
  - Sửa [vite.config.ts](file:///E:/AI_Graphic/quanly_shop/vite.config.ts): thêm `runtimeCaching` kiểu `CacheFirst` (tên cache `google-fonts`, giữ 1 năm, tối đa 20 mục, `statuses: [0, 200]`) cho `fonts.googleapis.com` và `fonts.gstatic.com`.
- **Kiểm tra đã chạy:**
  - `npm run test`: đạt — 5 file test, 52/52 test đạt (trong đó có 10 test mới ở `src/ui/display.test.ts`).
  - `npm run build`: đạt — `tsc --noEmit`, `tsc -p worker --noEmit` và `vite build` thành công (122 module, PWA sinh `dist/sw.js` kèm route cache `google-fonts`).
- **Chưa thử (không tự kiểm được):**
  - Xem trực tiếp trên điện thoại thật: **chưa thử**.
  - Mở trình duyệt đo trực tiếp giao diện ở khổ 360px với cỡ "Cực lớn" (trang Chữ và màu, màn bán hàng, thanh dưới): **chưa thử**.
  - Kiểm tra tải lại font Be Vietnam Pro khi tắt mạng sau lần mở đầu: **chưa thử**.
- **Ghi nhận ngoài phạm vi & giả định:**
  - Theo code hiện tại ở `src/ui/Layout.tsx` (ngoài phạm vi sửa của task), thanh điều hướng dưới dùng 5 `NavLink` với `flex-1 text-xs` chưa có `min-w-0` hay `truncate`; ở khổ 360px khi bật cỡ "Cực lớn" (140%, `text-xs` = 16.8px), nhãn 2 từ như "Bán hàng", "Đơn hàng", "Hàng hóa" trong ô ~72px có khả năng chật hoặc xuống dòng (chưa mở trình duyệt để kiểm chứng thực tế).
  - Giả định: chế độ tương phản cao giữ nguyên `--color-stone-100` để không làm tối nền icon ở `MorePage` / `PosPage`, chỉ làm đậm `--color-stone-200` (`oklch(80% 0.006 56)`), `--color-stone-300` (`oklch(68% 0.008 56)`) cho viền và `--color-stone-400/500/600` thành tông `600/700/800` cho chữ phụ.
  - Câu hỏi mở: không có.
