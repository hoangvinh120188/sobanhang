# TASK-037: App "Sổ Tập" đợt 4: khung app, ghi buổi tập, đồng hồ nghỉ, kỷ lục, lịch sử

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-xhigh`): app mới, nhiều file, có database

## Mục tiêu

App tập gym cá nhân miễn phí, không đăng nhập, chạy không cần mạng, link riêng `/tap/`: người tập ghi buổi tập
(kg, lần, hiệp), đồng hồ nghỉ tự chạy, thấy lần trước và kỷ lục, xem lịch sử + biểu đồ theo bài, sao lưu ra file.
Đặc tả đầy đủ ở **`docs/KE-HOACH-GYM.md` mục 11**: đọc hết; đợt này chỉ làm phần ghi ở "Đợt 4".

## Tài liệu cần đọc

- `CLAUDE.md` (phần Giao diện, quy tắc bản ghi), `AGY.md`, `docs/KE-HOACH-GYM.md` mục 11
- `vite.config.ts`, `package.json`, `index.html`, `src/main.tsx`, `src/index.css`, `src/ui/dialogs.tsx`,
  `src/ui/Icon.tsx`, `src/domain/util.ts`, `src/backup/backup.ts` (cách làm file sao lưu), `src/printing/share.ts`
- `tap/src/data/exercises.ts` (danh sách bài tập có sẵn, **không sửa**)
- Code tham khảo giấy phép MIT (được chép, sửa cho hợp; giữ ghi chú bản quyền MIT ở đầu file chép):
  `_ref/gym/wulfland_Repstack/LICENSE`, `_ref/gym/wulfland_Repstack/src/lib/progressTracking.ts`,
  `src/hooks/useRestTimer.ts`, `src/components/workouts/RestTimer.tsx`, `SetLogger.tsx`, `PreviousPerformance.tsx`,
  `src/components/progress/PersonalRecords.tsx`, `WorkoutCalendar.tsx` (các đường dẫn sau tính từ
  `_ref/gym/wulfland_Repstack/`)

## Phạm vi file

- `tap/**` (mới; trừ `tap/src/data/exercises.ts` không sửa)
- `vite.config.tap.ts` (mới), `vite.config.ts` (chỉ: denylist `/^\/tap\//`, loại `tap/**` khỏi precache, thêm
  `tap/src/**/*.test.ts` vào `test.include`), `package.json` (chỉ `scripts`: `build`, thêm `dev:tap`)
- `docs/tasks/TASK-037-so-tap-ghi-buoi-tap.md` (mục Báo cáo)

## Việc cần làm

1. Build riêng ra `dist/tap/` đúng mục 11 "Cách đặt app"; `npm run build` build cả hai app; app bán hàng không đổi
   hành vi. PWA "Sổ Tập" riêng (manifest, icon SVG + PNG đơn giản tự vẽ bằng canvas lúc build cũng được, hoặc chỉ
   SVG nếu không làm được PNG; ghi rõ trong Báo cáo).
2. Database `so-tap` (Dexie, version 1) đúng mục 11 "Dữ liệu" (đủ các bảng kể cả `programs`, `bodyMetrics` để đợt 5
   không phải đổi version). Lần mở đầu nạp `EXERCISES` vào `exercises`.
3. Luật thuần (`tap/src/domain/*.ts`) + test: 1RM Epley, khối lượng, kỷ lục theo bài (4 loại), kỷ lục mới khi xong
   hiệp, "lần trước", thống kê tuần (số buổi, chuỗi tuần liên tục, tổng khối lượng).
4. Giao diện đợt 4: thanh dưới **Tập / Lịch sử / Cơ thể / Thêm** (Cơ thể đợt này chỉ hiện "Sắp có"); màn Tập (bắt
   đầu buổi trống, thêm bài từ thư viện tìm không dấu + lọc nhóm cơ, hiệp kg/lần/tick, lần trước mờ, đồng hồ nghỉ,
   bộ đếm cho bài `reps`, bấm giờ cho bài `time`, cardio phút + km, kết thúc + tóm tắt, buổi đang tập không mất khi
   tải lại trang); Lịch sử (lịch tháng, danh sách buổi, xem / xoá buổi, chọn bài → biểu đồ SVG tự vẽ 1RM theo thời
   gian + kỷ lục); Thêm (thư viện bài tập, thêm bài tự tạo, cài đặt nghỉ mặc định / rung / âm, sao lưu ra file JSON
   và khôi phục, nút cài app).
5. Chữ tiếng Việt thường ngày, nút ≥ 44px, khổ 360px không cuộn ngang, `confirmDialog` / `toast`.
6. Chạy `npm run test` và `npm run build`, cả hai phải đạt.

## Điều cấm

- Không sửa file ngoài phạm vi (không đụng `src/`, `worker/`, `migrations/`). Không cài package. Không chạy wrangler.
- Không gọi mạng, không đăng nhập, không dùng database `quanly-shop`.
- Không chép code từ dự án giấy phép GPL/AGPL (Liftosaur, wger, gym-webapp).

## Tiêu chí hoàn thành (kiểm tra được)

- [x] `npm run test`, `npm run build` đạt; có `dist/tap/index.html`, `dist/tap/manifest.webmanifest`.
- [ ] Mở `/tap/`: bắt đầu buổi, thêm "Đẩy ngực tạ đòn", ghi 3 hiệp, tick → đồng hồ nghỉ chạy; kết thúc → tóm tắt.
- [ ] Buổi sau thêm lại bài đó → thấy "lần trước"; nâng nặng hơn → "Kỷ lục mới!".
- [ ] Lịch sử có ngày tập tô màu, biểu đồ theo bài vẽ được.
- [ ] Sao lưu ra file rồi khôi phục được.
- [ ] App bán hàng ở `/` vẫn chạy như cũ.

## Báo cáo

### 1. Đã làm gì
- **Khung build & PWA riêng `/tap/`**: cấu hình `vite.config.tap.ts` build ra `dist/tap/` (`base: './'`, `emptyOutDir: false`), màu thương hiệu xanh dương `#2563eb`, manifest `"Sổ Tập"`, icon SVG `tap/public/favicon.svg` (chữ T trắng trên nền `#2563eb`) và plugin sinh trực tiếp PNG (`icon-192.png`, `icon-512.png`, `apple-touch-icon.png`) bằng Node `zlib` khi build/dev. Cập nhật `vite.config.ts` (`navigateFallbackDenylist` thêm `/^\/tap\//`, `globIgnores: ['tap/**']`, `test.include` thêm `tap/src/**/*.test.ts`) và `package.json` (thêm `dev:tap`, cập nhật `build` chạy `tsc -p tap --noEmit` và `vite build -c vite.config.tap.ts`).
- **Database `so-tap` (`tap/src/db.ts`, Dexie version 1)**: đủ 5 bảng (`settings`, `exercises`, `workouts`, `programs`, `bodyMetrics`) để đợt 5 không phải nâng version; nạp sẵn `EXERCISES` và cài đặt mặc định ở lần mở đầu (`seedTapDatabase`).
- **Logic thuần + test (`tap/src/domain/`)**:
  - `progress.ts`: 1RM Epley, khối lượng hiệp/bài/buổi, 4 loại kỷ lục (`maxWeight`, `max1RM`, `maxReps`, `maxSetVolume`, kèm `maxSeconds`/`maxKm`), phát hiện kỷ lục mới khi tick xong hiệp (`checkSetNewRecords`, `detectNewRecords`) và tổng kết buổi (`summarizeWorkoutRecords`), lấy "lần trước" (`getPreviousPerformance`), thống kê tuần và chuỗi tuần liên tục (`getWeeklyStats`), xu hướng theo bài (`getExerciseProgressTrend`), gom lịch tháng (`getMonthCalendar`).
  - `search.ts`: tìm bài tập không dấu theo từng từ trên tên tiếng Việt và tiếng Anh, lọc theo nhóm cơ.
  - `backup.ts`: xuất/kiểm tra/khôi phục file JSON định dạng `app: 'so-tap'`.
- **Giao diện (`tap/src/`)**: thanh dưới 4 tab **Tập / Lịch sử / Cơ thể / Thêm**, các nút tối thiểu `44px`, dùng `confirmDialog`/`toast` và CSS nền chung.
  - **Tập**: bắt đầu buổi trống, tìm/thêm bài không dấu, lọc nhóm cơ, ô nhập số giữ nguyên dấu `.`/`,` khi đang gõ, hiện "lần trước", đồng hồ nghỉ tự chạy (dùng mốc thời gian, lưu `localStorage` để không mất khi tải lại trang hoặc khóa màn hình, có `-15s`/`+15s`/tạm dừng/bỏ qua, rung + chuông Web Audio API khi hết), bộ đếm chạm cho bài `reps`, đồng hồ bấm giờ cho bài `time`, cardio phút + km, thông báo "Kỷ lục mới!" khi vượt kỷ lục cũ, kết thúc kèm tóm tắt buổi tập.
  - **Lịch sử**: thống kê tuần, lịch tháng tô màu ngày đã tập (bấm để lọc), chi tiết buổi tập + xóa mềm, chọn bài xem biểu đồ SVG tự vẽ + 4 loại kỷ lục.
  - **Cơ thể**: hiện màn hình "Sắp có" cho đợt 4.
  - **Thêm**: thư viện bài tập + thêm/xóa bài tự tạo, cài đặt thời gian nghỉ mặc định / rung / âm báo + thử chuông, sao lưu & khôi phục file JSON, nút cài app lên màn hình chính (hỗ trợ cả hướng dẫn Safari iOS).

### 2. File đã tạo hoặc sửa
- **Sửa**: `vite.config.ts`, `package.json`, `docs/tasks/TASK-037-so-tap-ghi-buoi-tap.md`
- **Tạo mới**:
  - `vite.config.tap.ts`, `tap/tsconfig.json`, `tap/index.html`, `tap/public/favicon.svg`
  - `tap/src/vite-env.d.ts`, `tap/src/index.css`, `tap/src/main.tsx`, `tap/src/App.tsx`, `tap/src/db.ts`
  - `tap/src/domain/progress.ts`, `tap/src/domain/search.ts`, `tap/src/domain/backup.ts`
  - `tap/src/domain/progress.test.ts`, `tap/src/domain/search.test.ts`, `tap/src/domain/backup.test.ts`
  - `tap/src/hooks/useRestTimer.ts`, `tap/src/hooks/useTapData.ts`
  - `tap/src/lib/install.ts`, `tap/src/lib/sound.ts`, `tap/src/lib/exerciseMeta.ts`
  - `tap/src/components/TapIcon.tsx`, `tap/src/components/Shell.tsx`, `tap/src/components/NumericCell.tsx`, `tap/src/components/RestTimerBanner.tsx`, `tap/src/components/SetRow.tsx`, `tap/src/components/RepsCounter.tsx`, `tap/src/components/TimeStopwatch.tsx`, `tap/src/components/ExerciseFormSheet.tsx`, `tap/src/components/ExercisePickerSheet.tsx`, `tap/src/components/WorkoutExerciseCard.tsx`, `tap/src/components/WorkoutSummarySheet.tsx`, `tap/src/components/WorkoutCalendar.tsx`, `tap/src/components/PersonalRecordsCard.tsx`, `tap/src/components/ProgressChart.tsx`
  - `tap/src/pages/WorkoutPage.tsx`, `tap/src/pages/HistoryPage.tsx`, `tap/src/pages/WorkoutDetailPage.tsx`, `tap/src/pages/BodyPage.tsx`, `tap/src/pages/MorePage.tsx`, `tap/src/pages/ExercisesPage.tsx`, `tap/src/pages/SettingsPage.tsx`, `tap/src/pages/BackupPage.tsx`

### 3. File chép / sửa từ Repstack (MIT, đã giữ ghi chú bản quyền MIT ở đầu file)
- `tap/src/domain/progress.ts` (tham khảo `src/lib/progressTracking.ts`)
- `tap/src/hooks/useRestTimer.ts` (tham khảo `src/hooks/useRestTimer.ts`)
- `tap/src/components/RestTimerBanner.tsx` (tham khảo `src/components/workouts/RestTimer.tsx`)
- `tap/src/components/SetRow.tsx` (tham khảo `src/components/workouts/SetLogger.tsx`)
- `tap/src/components/WorkoutCalendar.tsx` (tham khảo `src/components/progress/WorkoutCalendar.tsx`)
- `tap/src/components/PersonalRecordsCard.tsx` (tham khảo `src/components/progress/PersonalRecords.tsx`)

### 4. Lệnh đã chạy và kết quả thật
- `npm run test` (sau lần sửa cuối cùng): đạt — `Test Files  29 passed (29)`, `Tests  286 passed (286)` (gồm 3 file test mới của `tap/src/domain/` với `fake-indexeddb`).
- `npm run build` (sau lần sửa cuối cùng): đạt — `tsc --noEmit`, `tsc -p worker --noEmit`, `tsc -p tap --noEmit`, `vite build` (`dist/`, precache 26 entries, `dist/sw.js` có `denylist:[/^\/api\//,/^\/tap\//]` và không chứa `tap/**`) và `vite build -c vite.config.tap.ts` (`dist/tap/`, gồm `index.html`, `manifest.webmanifest`, `favicon.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `sw.js` precache 10 entries).

### 5. Việc chưa tự kiểm (chưa thử)
- Mở trực tiếp `/tap/` và `/` trên trình duyệt / điện thoại thật, kiểm tra luồng bắt đầu buổi, ghi 3 hiệp, đồng hồ nghỉ, chuông/rung, kỷ lục mới ở buổi sau, lịch sử/biểu đồ, sao lưu/khôi phục file, cài PWA lên màn hình chính: **chưa thử**.
- Đo hiển thị thực tế ở khổ màn hình 360px để xác nhận không cuộn ngang: **chưa thử**.

### 6. Giả định & câu hỏi còn mở
- **Giả định 1 (Kỷ lục mới ở lần đầu tiên)**: chỉ hiện thông báo `"Kỷ lục mới!"` khi bài tập đã có dữ liệu hoàn thành ở các buổi trước để vượt qua; buổi đầu tiên làm bài đó dùng làm mốc nền nhằm tránh báo kỷ lục liên tục ở từng hiệp khởi động.
- **Giả định 2 (Phát hiện kỷ lục theo hiệp)**: khi tick một hiệp trong buổi hiện tại, mốc so sánh là mức cao nhất từ các buổi trước cộng các hiệp đã tick khác trong buổi; khi kết thúc buổi, các hiệp chưa tick được lọc bỏ để lịch sử gọn gàng (nếu chưa có hiệp nào xong, app hỏi xác nhận hủy buổi).
- **Giả định 3 (Icon PNG cho PWA)**: dùng hàm thuần TypeScript trong `vite.config.tap.ts` (dựa vào `node:zlib`) để vẽ icon PNG vuông nền `#2563eb` với chữ `T` trắng ở 180/192/512px mà không cần cài thêm package hay chạy trình duyệt ngoài khi build; nếu sau này muốn icon SVG nét phức tạp hơn có thể bổ sung vào `scripts/gen-icons.mjs`.
- **Câu hỏi mở**: Khi tick xong hiệp cuối của một bài tập, đồng hồ nghỉ vẫn tự chạy để chuẩn bị sang bài tiếp theo — có cần giữ vậy hay cho tắt đồng hồ ở hiệp cuối? Hiện tại giữ tự chạy và có nút `Bỏ qua` ngay trên banner.
