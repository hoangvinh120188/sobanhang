# TASK-006: Nút cài app khi mở bằng trình duyệt

- **Giao cho:** agy Gemini 4 Hydrogen (`gemini-4-hydrogen-high`)

## Mục tiêu

Người mở link bằng trình duyệt điện thoại thấy ngay nút **Cài app** ở đáy màn hình, bấm là cài (Android) hoặc thấy
hướng dẫn 2 bước (iPhone). Sau khi đăng nhập mà vẫn chưa cài thì nhắc thêm một lần trong app.

## Tài liệu cần đọc

- `AGY.md`, `CLAUDE.md` (mục Giao diện)
- `src/features/settings/install.ts` (đã có sẵn: `useInstall`, `promptInstall`, `isInstalled`, `isIOS`)
- `src/features/settings/MorePage.tsx` dòng 25–55 (khối "Cài ứng dụng lên máy" đang có, xem cách viết chữ)
- `src/features/public/PublicLayout.tsx`, `src/features/auth/LoginPage.tsx`, `src/ui/Layout.tsx` (hàm `BackupReminder`, `Shell`)
- `src/ui/Icon.tsx` (chỉ dùng icon có sẵn), `src/index.css` (class `btn-primary`, `btn-soft`, `card`)

## Phạm vi file

- Tạo `src/features/settings/installBar.ts`: hàm thuần, không đụng `window`:
  - `shouldShowInstallBar({ installed, dismissedAt, now }): boolean` → false nếu đã cài; false nếu đã bấm "Để sau"
    trong vòng 3 ngày (`now - dismissedAt < 3*24*3600*1000`); còn lại true.
  - `shouldShowInAppReminder({ installed, done }): boolean` → true chỉ khi chưa cài và chưa từng tắt.
- Tạo `src/features/settings/installBar.test.ts`: test Vitest cho 2 hàm trên (ít nhất 6 trường hợp, gồm mốc đúng 3 ngày).
- Tạo `src/features/settings/InstallBar.tsx`, xuất 2 thành phần:
  1. `InstallBar`: thanh cố định ở đáy màn hình (fixed bottom, nền trắng, viền trên, bóng nhẹ, có `pb-safe` như nav
     trong Layout). Nội dung: logo `favicon.svg` 40px, chữ "Cài Sổ Bán Hàng vào điện thoại", dòng nhỏ "Mở nhanh như
     app, bán không cần mạng"; nút **Cài app** (`btn-primary`, cao ≥ 48px) và nút chữ nhỏ **Để sau**.
     - Có `useInstall().event` (Android/Chrome): bấm Cài app gọi `promptInstall()`.
     - iPhone (`isIOS()`): bấm Cài app mở một bảng trượt lên từ đáy (nền mờ phía sau, bấm nền hoặc nút "Đã hiểu" để
       đóng) với 2 bước, chữ to: "1. Bấm nút **Chia sẻ** ở thanh dưới của Safari (ô vuông có mũi tên lên)" và
       "2. Kéo xuống, chọn **Thêm vào MH chính**, rồi bấm **Thêm**". Thêm link "Xem hướng dẫn có hình" tới `/huong-dan-cai`.
       Nếu không phải Safari (ví dụ mở trong Zalo, Facebook) thì thêm câu đầu: "Hãy mở link này bằng Safari trước."
       (nhận biết đơn giản: userAgent iPhone có `CriOS|FxiOS|Zalo|FBAN|FBAV|Instagram`).
     - Không phải iPhone mà chưa có `event`: bấm Cài app chuyển tới `/huong-dan-cai`.
     - "Để sau": lưu `Date.now()` vào localStorage `sbh.installBarDismissedAt` (bọc try/catch), ẩn thanh.
     - Chỉ hiện khi `shouldShowInstallBar(...)` đúng.
     - Thanh không được che nội dung: trang chứa nó phải có khoảng trống đáy bằng chiều cao thanh (ví dụ thêm một
       `div` cao bằng thanh khi thanh đang hiện).
  2. `InstallReminder`: dải nhắc ở đầu app (giống kiểu `BackupReminder`, nền `brand-50`, chữ `brand-800`): "Cài app vào
     màn hình chính để mở nhanh hơn" + nút nhỏ "Cài" (cùng cách xử lý như trên) + nút "Đóng" (icon X có sẵn hoặc chữ).
     Đóng thì lưu `sbh.installReminderDone = '1'` và không hiện lại. Chỉ hiện khi `shouldShowInAppReminder(...)` đúng.
- Sửa `src/features/public/PublicLayout.tsx`: hiện `<InstallBar />` ở mọi trang công khai.
- Sửa `src/features/auth/LoginPage.tsx`: hiện `<InstallBar />`.
- Sửa `src/ui/Layout.tsx`: trong `Shell`, đặt `<InstallReminder />` ngay trên `<BackupReminder />`.
- Sửa `docs/tasks/TASK-006-nut-cai-app.md` (chỉ mục Báo cáo).

## Kết quả mong đợi

- Mở `#/gioi-thieu` hoặc `#/dang-nhap` bằng trình duyệt ở khổ 360px: thanh Cài app ở đáy, không che nút "Dùng ngay"
  hay nút Google, không cuộn ngang.
- Đã cài (mở từ màn hình chính): không thấy thanh, không thấy dải nhắc.
- Chữ tiếng Việt thường ngày, không emoji, không dấu chấm than, không màu chuyển sắc.

## Điều cấm

- Không sửa file ngoài phạm vi. Không cài package. Không sửa `install.ts`, `src/db/`, `src/domain/`, `worker/`.
- Không dùng `alert`/`confirm`.

## Tiêu chí hoàn thành (kiểm tra được)

- [ ] `npm run test` đạt, có test mới của `installBar.ts`.
- [ ] `npm run build` đạt.
- [ ] Báo cáo ghi rõ file đã tạo/sửa; việc xem trên điện thoại thật ghi "chưa thử".

## Báo cáo

- **Đã tạo:**
  - `src/features/settings/installBar.ts`: hàm thuần `shouldShowInstallBar`, `shouldShowInAppReminder`, `isNonSafariIOSBrowser` (không đụng `window`).
  - `src/features/settings/installBar.test.ts`: 12 test cases Vitest cho các hàm thuần trên (bao gồm mốc đúng 3 ngày, trước/sau 3 ngày, đã cài, đã tắt nhắc trong app, nhận biết trình duyệt iPhone không phải Safari).
  - `src/features/settings/InstallBar.tsx`: xuất `InstallBar` (thanh cố định ở đáy với `pb-safe`, `favicon.svg` 40px, nút `Cài app` cao >= 48px, nút `Để sau` lưu `sbh.installBarDismissedAt` bọc `try/catch`, có `div` đệm chiều cao theo `ResizeObserver` để không che nội dung, bảng trượt từ đáy cho iPhone kèm cảnh báo nếu mở ngoài Safari và link tới `/huong-dan-cai`) và `InstallReminder` (dải nhắc nền `brand-50`, chữ `brand-800`, nút `Cài` và nút `Đóng` icon X lưu `sbh.installReminderDone = '1'`).
- **Đã sửa:**
  - `src/features/public/PublicLayout.tsx`: gắn `<InstallBar />`.
  - `src/features/auth/LoginPage.tsx`: gắn `<InstallBar />`.
  - `src/ui/Layout.tsx`: đặt `<InstallReminder />` ngay trên `<BackupReminder />` trong `Shell`.
- **Kết quả chạy lệnh:**
  - `npm run test`: **Đạt** (`Test Files 4 passed (4)`, `Tests 42 passed (42)`).
  - `npm run build`: **Hỏng** (exit code 1) ở bước `tsc --noEmit`:
    - Lỗi `TS1149` / `TS1261` / `TS2305`: trên hệ điều hành Windows không phân biệt hoa/thường, hai file `src/features/settings/installBar.ts` và `src/features/settings/InstallBar.tsx` trùng tên gốc (`installBar` vs `InstallBar`). Khi `PublicLayout.tsx`, `LoginPage.tsx`, `Layout.tsx` import `../settings/InstallBar`, TypeScript ưu tiên tìm `.ts` trước `.tsx` nên trỏ vào `installBar.ts` thay vì `InstallBar.tsx`.
    - (Đã thử tạm đổi sang `.jsx` ở các file gọi thì `tsc --noEmit` qua được nhưng `vite build` vẫn lỗi `MISSING_EXPORT` vì Rolldown cũng trỏ về `InstallBar.ts`; đã hoàn nguyên lại import chuẩn `../settings/InstallBar` để không giữ hack sai kiểu.)
- **Chưa thử:**
  - Mở trình duyệt kiểm tra giao diện thực tế ở khổ 360px / 390px và trên điện thoại thật (Android Chrome, iPhone Safari, Zalo/Facebook webview): **chưa thử**.
- **Câu hỏi còn mở / đề xuất xử lý:**
  - Do quy tắc không đổi tên file và không sửa `tsconfig.json` ngoài Phạm vi file, đề nghị người nghiệm thu đổi tên `src/features/settings/installBar.ts` (và `installBar.test.ts`) hoặc đổi tên `InstallBar.tsx` sang tên khác không trùng stem (ví dụ `installPrompt.ts` hoặc `InstallPromptBar.tsx`) để `npm run build` chạy qua trên Windows.
  - Ghi chú giả định: khi chưa bật `appinstalled` hoặc chưa mở ở chế độ standalone, nút "Để sau" ẩn thanh 3 ngày dựa trên `Date.now()` lưu ở `localStorage` (`sbh.installBarDismissedAt`).
