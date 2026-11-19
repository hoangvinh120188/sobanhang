# TASK-038: App "Sổ Tập" đợt 5: chỉ số cơ thể, giáo trình, gợi ý tăng tạ, chia sẻ tiến độ

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-xhigh`)

## Mục tiêu

Hoàn thiện app Sổ Tập theo **`docs/KE-HOACH-GYM.md` mục 11, phần "Đợt 5"**: chỉ số cơ thể + ảnh trước/sau, giáo
trình (mẫu + tự tạo, bắt đầu buổi theo ngày của giáo trình), gợi ý tăng tạ, BMI, chia sẻ ảnh tiến độ tháng, màn mở
lần đầu, gửi / nhận giáo trình qua QR hoặc link.

## Tài liệu cần đọc

- `CLAUDE.md` (Giao diện), `AGY.md`, `docs/KE-HOACH-GYM.md` mục 11
- Toàn bộ `tap/src/` (đợt 4 đã làm: `db.ts`, `domain/*`, `pages/*`, `components/*`, `hooks/*`)
- `src/printing/share.ts`, `src/printing/reportImage.ts` (cách vẽ ảnh và chia sẻ), `src/features/pos/BarcodeScanner.tsx`
  (quét QR bằng camera, dùng `jsqr` có sẵn), cách dùng `qrcode` có sẵn trong `src/printing/memberCard.ts`
- Tham khảo MIT: `_ref/gym/wulfland_Repstack/src/lib/programTemplates.ts` (giữ ghi chú bản quyền nếu chép)

## Phạm vi file

- `tap/**` (trừ `tap/src/data/exercises.ts`)
- `docs/tasks/TASK-038-so-tap-co-the-giao-trinh.md` (mục Báo cáo)

## Việc cần làm

1. **Không đổi version database** (`programs`, `bodyMetrics` đã có từ đợt 4). Nếu thật sự phải thêm index thì thêm
   `version(2)` kèm `upgrade`, không sửa version 1, ghi rõ lý do trong Báo cáo.
2. **Cơ thể**: nhập chỉ số hôm nay (cân nặng, mỡ %, ngực, eo, mông, tay, đùi, ghi chú, ảnh chụp/chọn ảnh, nén JPEG
   cạnh dài ≤ 1080px); một ngày một bản ghi (nhập lại thì sửa); biểu đồ SVG cân nặng / mỡ / eo theo thời gian; BMI và
   mức (gầy / bình thường / thừa cân / béo phì theo chuẩn châu Á: < 18,5 / 18,5–22,9 / 23–24,9 / ≥ 25); so sánh ảnh
   hai ngày chọn được.
3. **Giáo trình** (Thêm → Giáo trình): 3 mẫu ở mục 11 (bài lấy đúng `id` có trong `EXERCISES`); chọn "Đang theo";
   tự tạo / sửa / xoá (ngày, bài, số hiệp, số lần mục tiêu, giây nghỉ). Màn Tập: nút "Tập ngày tiếp theo: <tên ngày>"
   (xoay vòng theo buổi gần nhất) điền sẵn bài + số hiệp + nghỉ; vẫn còn "Bắt đầu buổi trống".
4. **Gợi ý tăng tạ** (hàm thuần + test): đúng mục 11; hiện dòng "Gợi ý hôm nay: 47,5 kg" ở bài có giáo trình.
5. **Thống kê**: BMI, cân nặng đầu tháng → hiện tại ở màn Tập hoặc Cơ thể.
6. **Chia sẻ tiến độ**: ảnh tháng (số buổi, tổng tạ, cân nặng đầu → cuối tháng, các kỷ lục trong tháng) → chia sẻ
   qua Zalo / tải ảnh.
7. **Mở lần đầu**: 2 màn ngắn (tên, chiều cao, cân nặng, mục tiêu) → gợi ý giáo trình mẫu → vào app. Bỏ qua được.
8. **Gửi / nhận giáo trình**: nút "Gửi giáo trình" → QR + link `…/tap/#/nhan?d=<dữ liệu nén base64url>`; mở link
   hoặc quét QR → xem trước → bấm "Nhận giáo trình" mới lưu. Dữ liệu nhận về phải được kiểm tra (bài không có thì bỏ,
   giới hạn kích thước, không chạy gì từ dữ liệu). Chỉ có giáo trình, không gửi dữ liệu cá nhân.
9. Test (bắt buộc): gợi ý tăng tạ, BMI + mức, xoay vòng ngày giáo trình, mã hoá / giải mã giáo trình (dữ liệu hỏng →
   báo lỗi, không ném lỗi lạ), sao lưu / khôi phục có cả `programs` và `bodyMetrics`.
10. Chữ tiếng Việt thường ngày, nút ≥ 44px, 360px không cuộn ngang. `npm run test`, `npm run build` phải đạt.

## Điều cấm

- Không sửa file ngoài phạm vi (không đụng `src/`, `worker/`, `vite.config*.ts`, `package.json`). Không cài package.
- Không gọi mạng, không đăng nhập. Không chép code GPL/AGPL.

## Tiêu chí hoàn thành (kiểm tra được)

- [ ] Nhập cân nặng 3 ngày → biểu đồ, BMI đúng.
- [ ] Chọn mẫu "Đẩy – Kéo – Chân" → màn Tập có "Tập ngày tiếp theo: Đẩy" điền sẵn bài.
- [ ] Gửi giáo trình → mở link ở tab khác → xem trước → nhận → có trong danh sách giáo trình.
- [ ] Ảnh tiến độ tháng tạo được.
- [x] `npm run test`, `npm run build` đạt.

## Báo cáo

### 1. Đã làm gì
- **Database (`tap/src/db.ts`)**: giữ nguyên `SCHEMA_VERSION = 1` và các index của `programs`, `bodyMetrics` (không đổi version DB). Bổ sung trường tùy chọn không lập chỉ mục `goal?: 'lose' | 'gain' | 'fit'` trong `TapSettings`, và nạp 3 giáo trình mẫu trong `seedTapDatabase` khi bảng `programs` chưa có bản ghi nào.
- **Cơ thể (`tap/src/domain/body.ts`, `tap/src/lib/image.ts`, `tap/src/components/BodyTrendChart.tsx`, `tap/src/pages/BodyPage.tsx`)**:
  - Nhập/sửa chỉ số theo ngày (mỗi ngày 1 bản ghi, chọn lại ngày cũ sẽ tải sẵn dữ liệu để cập nhật): cân nặng, mỡ %, eo, ngực, mông, tay, đùi, ghi chú.
  - Chụp ảnh / chọn ảnh và nén sang JPEG với cạnh dài ≤ 1080px (`compressBodyPhoto`).
  - Tính BMI và phân loại theo chuẩn châu Á (`< 18,5` Gầy · `18,5–22,9` Bình thường · `23–24,9` Thừa cân · `≥ 25` Béo phì), biểu đồ SVG cân nặng / mỡ / eo theo thời gian, và so sánh ảnh giữa 2 ngày chọn được.
- **Giáo trình & gợi ý tăng tạ (`tap/src/data/programTemplates.ts`, `tap/src/domain/program.ts`, `tap/src/pages/ProgramsPage.tsx`, `tap/src/components/ProgramEditorSheet.tsx`, `tap/src/pages/WorkoutPage.tsx`, `tap/src/components/WorkoutExerciseCard.tsx`)**:
  - 3 giáo trình mẫu ("Người mới – toàn thân 3 buổi/tuần", "Đẩy – Kéo – Chân", "Ngực Lưng / Chân / Vai Tay") dùng đúng `id` từ `EXERCISES`.
  - Tạo, sửa, xóa mềm, khôi phục mẫu, chọn/bỏ "Đang theo".
  - Màn Tập hiển thị nút `"Tập ngày tiếp theo: <tên ngày>"` (xoay vòng theo buổi hoàn thành gần nhất có `programDayId`), điền sẵn bài, số hiệp và giây nghỉ; vẫn giữ nút `"Bắt đầu buổi trống"`.
  - Hiển thị thống kê BMI và cân nặng đầu tháng → hiện tại trên cả màn Tập và màn Cơ thể.
  - Gợi ý tăng tạ (`suggestNextWeight`): nếu buổi trước hoàn thành đủ số hiệp và mọi hiệp đạt số lần mục tiêu, hiển thị `"Gợi ý hôm nay: ... kg"` (+2,5 kg; bài tạ đơn +1 kg) kèm nút `"Áp dụng"` cho các hiệp chưa xong.
- **Chia sẻ tiến độ tháng (`tap/src/domain/monthProgress.ts`, `tap/src/lib/progressImage.ts`, `tap/src/components/MonthProgressShareSheet.tsx`)**:
  - Tổng hợp số buổi, số hiệp, tổng tạ, cân nặng đầu → cuối tháng và kỷ lục trong tháng; vẽ ảnh PNG khổ 720px màu `#2563eb` để chia sẻ qua Zalo / ứng dụng khác hoặc tải về máy (mở từ Thêm → Chia sẻ tiến độ tháng hoặc nút Chia sẻ ở Lịch sử).
- **Mở lần đầu (`tap/src/components/OnboardingFlow.tsx`, `tap/src/App.tsx`)**:
  - Luồng 2 bước (tên, chiều cao, cân nặng, mục tiêu → gợi ý giáo trình mẫu phù hợp + gợi ý cài lên màn hình chính), có nút "Bỏ qua". Link nhận giáo trình `/nhan` vẫn mở thẳng xem trước kể cả khi chưa qua bước mở lần đầu.
- **Gửi / nhận giáo trình (`tap/src/domain/programShare.ts`, `tap/src/components/ProgramShareSheet.tsx`, `tap/src/components/QrScannerSheet.tsx`, `tap/src/pages/ReceiveProgramPage.tsx`)**:
  - Nút "Gửi" tạo mã QR và link `…/tap/#/nhan?d=<nén base64url>` (nén `deflate-raw` có cờ nhận diện + fallback raw UTF-8, chỉ chứa khung giáo trình, không có dữ liệu cá nhân).
  - Mở link hoặc quét QR (bằng `BarcodeDetector` / `jsqr` hoặc dán link) → màn xem trước, kiểm tra kích thước token (≤ 8192 ký tự) và kích thước giải nén (≤ 32 KB), loại bỏ các bài không có trong thư viện, chỉ lưu vào `db.programs` khi người dùng bấm `"Nhận giáo trình"`.
- **Test Vitest**: thêm test cho `body.test.ts`, `program.test.ts`, `programShare.test.ts`, `monthProgress.test.ts` và mở rộng `backup.test.ts` kiểm tra xuất/khôi phục `programs` và `bodyMetrics`.

### 2. File tạo mới và sửa đổi
- Tạo mới:
  - `tap/src/data/programTemplates.ts`
  - `tap/src/domain/body.ts`, `tap/src/domain/body.test.ts`
  - `tap/src/domain/program.ts`, `tap/src/domain/program.test.ts`
  - `tap/src/domain/programShare.ts`, `tap/src/domain/programShare.test.ts`
  - `tap/src/domain/monthProgress.ts`, `tap/src/domain/monthProgress.test.ts`
  - `tap/src/lib/image.ts`, `tap/src/lib/progressImage.ts`
  - `tap/src/components/BodyTrendChart.tsx`, `tap/src/components/ProgramEditorSheet.tsx`, `tap/src/components/ProgramShareSheet.tsx`, `tap/src/components/QrScannerSheet.tsx`, `tap/src/components/MonthProgressShareSheet.tsx`, `tap/src/components/OnboardingFlow.tsx`
  - `tap/src/pages/ProgramsPage.tsx`, `tap/src/pages/ReceiveProgramPage.tsx`
- Sửa đổi:
  - `tap/src/db.ts`, `tap/src/hooks/useTapData.ts`, `tap/src/domain/backup.test.ts`
  - `tap/src/components/TapIcon.tsx`, `tap/src/components/WorkoutExerciseCard.tsx`
  - `tap/src/pages/BodyPage.tsx`, `tap/src/pages/WorkoutPage.tsx`, `tap/src/pages/HistoryPage.tsx`, `tap/src/pages/MorePage.tsx`, `tap/src/pages/SettingsPage.tsx`, `tap/src/pages/BackupPage.tsx`, `tap/src/App.tsx`
  - `docs/tasks/TASK-038-so-tap-co-the-giao-trinh.md`

### 3. Lệnh đã chạy và kết quả thật
- `npm run test` (sau lần sửa code cuối): đạt — `33 passed (33)` file test, `308 passed (308)` test cases (chạy trên Vitest `environment: 'node'`).
- `npm run build` (sau lần sửa code cuối): đạt — kiểm tra TypeScript (`tsc --noEmit && tsc -p worker --noEmit && tsc -p tap --noEmit`) và build cả app chính (`dist/`) lẫn Sổ Tập (`dist/tap/`) thành công, exit code 0.

### 4. Chưa thử (cần kiểm tra thêm trên trình duyệt / thiết bị thật)
- Chưa thử giao diện thực tế trên trình duyệt, điện thoại thật và khung 360px (kiểm tra cuộn ngang, kích thước chạm thực tế).
- Chưa thử nhập cân nặng 3 ngày, chụp/nén ảnh thực tế từ camera, so sánh ảnh trước/sau trên trình duyệt.
- Chưa thử quét QR bằng camera thật, mở link `#/nhan?d=...` sang tab khác, tạo và chia sẻ ảnh tiến độ tháng qua Zalo.
- Chưa thử luồng mở lần đầu (onboarding) và cài lên màn hình chính trên trình duyệt di động.

### 5. Giả định & câu hỏi mở
- **Giả định**: Khi `db.programs` rỗng ở lần mở đầu (hoặc nâng cấp từ đợt 4 / khôi phục file sao lưu cũ không có `programs`), `seedTapDatabase` tự nạp 3 giáo trình mẫu với ID cố định; nếu người dùng xóa mẫu thì xóa mềm (`deletedAt`) để không bị tự nạp lại khi mở lại app, và có nút "Khôi phục giáo trình mẫu" ở màn Giáo trình.
- **Giả định**: Chuỗi mã hóa chia sẻ giáo trình dùng `deflate-raw` qua Web API `CompressionStream` / `DecompressionStream` (kèm byte cờ đầu để dự phòng chế độ không nén UTF-8 khi trình duyệt cũ thiếu `CompressionStream`).
- **Câu hỏi mở**: Khi người dùng bắt đầu một bài trong giáo trình có `targetReps` nhưng chưa có lịch sử trước đó, hiện app điền sẵn số `reps` mục tiêu (giữ trống `kg`); nếu muốn để trống cả `reps` để người dùng tự nhập thì có thể đổi ở `startProgramWorkout`.
