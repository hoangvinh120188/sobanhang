# TASK-022: Quét mã QR ngân hàng để điền tài khoản nhận tiền

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-xhigh`): liên quan tiền vào đúng tài khoản

## Mục tiêu

Chủ tiệm gõ sai số tài khoản là tiền khách chuyển đi nhầm chỗ. Cho chủ tiệm quét (hoặc chọn ảnh chụp) mã QR "Nhận
tiền" trong app ngân hàng / MoMo / ZaloPay, app tự điền ngân hàng + số tài khoản. Thêm đủ danh sách ngân hàng.

## Code nguồn được dùng lại (MIT, đã tải về `.agent-runs/ref/`)

- `vietnam-qr-pay__qr-pay.ts` (lớp `QRPay`, các hàm `parse`, `parseRootContent`, `parseProviderInfo`,
  `parseVietQRConsumer`, `parseAdditionalData`, `verifyCRC`, `sliceContent`), `vietnam-qr-pay__constants-qr-pay.ts`,
  `vietnam-qr-pay__crc16.ts`, `vietnam-qr-pay__banks.ts`, `vietnam-qr-pay__LICENSE`.
- Viết lại gọn theo kiểu code của app (hàm thuần, không class), **giữ ghi công**: đầu file mới ghi
  `// Phần đọc mã QR chuyển thể từ vietnam-qr-pay (MIT, © xuannghia) https://github.com/xuannghia/vietnam-qr-pay`.

## Việc cần làm

1. File mới `src/domain/vietqrParse.ts`:
   - `parseBankQR(content: string): { bin: string; accountNo: string; merchantName?: string; reference?: string } | null`.
     Chỉ nhận VietQR (GUID `A000000727`, trường 38) có CRC đúng; dùng `crc16` sẵn có trong `src/domain/vietqr.ts`
     (so sánh kết quả với `vietnam-qr-pay__crc16.ts`, phải ra cùng giá trị). Sai CRC, không phải VietQR, thiếu
     bin/số tài khoản → `null`. Không throw.
   - Lấy `reference` (trường 62 → 05) để giữ mã tham chiếu MoMo (`MOMOW2W…`) nếu có.
2. `src/domain/vietqr.ts`:
   - `BANKS`: thay bằng danh sách đầy đủ lấy từ `vietnam-qr-pay__banks.ts` (bỏ các ngân hàng `deprecated: true`).
     Giữ đúng kiểu `{ bin: string; name: string }[]`, `name` = `shortName` (ví dụ "Vietcombank", "MB Bank"), sắp
     theo tên. Mọi `bin` đang có trong danh sách cũ phải vẫn còn (test). Có MoMo, ZaloPay nếu nguồn có `bin` riêng
     (xem `BanksObject.momo`/`zalopay` trong nguồn và README).
   - `buildVietQR`: nếu cài đặt có `reference` thì thêm trường 62 → 05 (để QR MoMo kiểu mới chạy được). Không đổi kết quả
     cho trường hợp không có `reference` (các test cũ phải đạt nguyên vẹn).
3. `src/db/schema.ts`: `BankInfo` thêm trường tuỳ chọn `reference?: string`. **Không** đổi index, không thêm version.
   `src/printing/receipt.ts` `orderQrPayload` và mọi chỗ gọi `buildVietQR` với `settings.bank`: truyền `reference`.
4. File mới `src/features/settings/BankQrScan.tsx`: hộp thoại "Quét mã QR nhận tiền":
   - Nút "Chọn ảnh mã QR" (input file `accept="image/*"`): vẽ ảnh lên canvas, đọc bằng `BarcodeDetector` nếu máy có, không
     thì `import('jsqr')` (đã cài sẵn, chỉ tải khi cần). Ảnh lớn thì thu nhỏ cạnh dài về ~1200px trước khi đọc.
   - Nút "Mở camera" chỉ hiện khi máy có `BarcodeDetector`: dùng lại `src/features/pos/BarcodeScanner.tsx` (đọc xem nó
     nhận QR chưa; nếu chỉ nhận mã vạch thì thêm prop `formats` tuỳ chọn, mặc định giữ nguyên như cũ).
   - Đọc được → hiện "Ngân hàng: … · Số tài khoản: …" và nút "Dùng tài khoản này". Không đọc được / không phải QR
     ngân hàng → báo "Không đọc được mã QR ngân hàng. Hãy chụp rõ mã QR Nhận tiền trong app ngân hàng".
   - Bấm dùng: gọi `onPick({ bin, accountNo, reference })`. Ngân hàng không có trong `BANKS` vẫn nhận (ô "Mã ngân
     hàng khác" đã có sẵn trong Cài đặt).
5. `src/features/settings/SettingsPage.tsx` thẻ ngân hàng: thêm nút `btn-secondary` "Quét mã QR nhận tiền" phía trên ô
   chọn ngân hàng → mở `BankQrScan`; nhận kết quả thì `saveSettings({ bank: { ...s.bank, bin, accountNo, reference } })`
   và `toast('Đã điền tài khoản. Hãy kiểm tra lại tên chủ tài khoản')`. Tên chủ tài khoản vẫn để chủ tiệm tự gõ
   (QR thường không có). Sửa tay số tài khoản thì xoá `reference`.
6. File `THIRD-PARTY-NOTICES.md` ở gốc dự án (mới): ghi tên, đường dẫn, giấy phép và dán nguyên văn LICENSE của
   vietnam-qr-pay (MIT) và ghi jsQR (Apache-2.0, https://github.com/cozmo/jsQR, dùng nguyên gói npm).
7. Test `src/domain/vietqrParse.test.ts`:
   - Đọc chuỗi mẫu trong README nguồn: `00020101021138530010A0000007270123000697041601092576788590208QRIBFTTA53037045802VN6304AE9F`
     → bin `970416`, số `257678859`.
   - Chuỗi MoMo mẫu: `00020101021138620010A000000727013200069710250118PSP1234567890000000208QRIBFTTA53037045802VN62190515MOMOW2W123456786304821F`
     → bin `971025`, số `PSP123456789000000`, reference `MOMOW2W12345678`.
   - Vòng tròn: `parseBankQR(buildVietQR({bin, accountNo, amount, memo}))` trả đúng bin + số.
   - Sửa 1 ký tự → `null`. Chuỗi rác, chuỗi rỗng → `null`.
   - Mọi `bin` của danh sách cũ (sao chép danh sách cũ vào test trước khi sửa) vẫn có trong `BANKS`.

## Phạm vi file

`src/domain/vietqrParse.ts` (mới), `src/domain/vietqrParse.test.ts` (mới), `src/domain/vietqr.ts`,
`src/db/schema.ts` (chỉ `BankInfo.reference`), `src/printing/receipt.ts` (chỉ truyền `reference`),
`src/features/settings/BankQrScan.tsx` (mới), `src/features/settings/SettingsPage.tsx` (chỉ thẻ ngân hàng),
`src/features/pos/BarcodeScanner.tsx` (chỉ nếu cần prop `formats`), `THIRD-PARTY-NOTICES.md` (mới), mục Báo cáo.
Nếu chỗ khác cũng gọi `buildVietQR` với tài khoản tiệm (grep), truyền `reference` ở đó và ghi vào Báo cáo.

## Điều cấm

- **Không chạy wrangler.** Không gọi công cụ MCP. Không cài thêm package (jsqr đã cài). Không sửa file ngoài phạm vi.
- Không đổi kiểu trả về / chữ ký của `buildVietQR`, `bankReady`.
- Một tác vụ khác đang sửa `src/db/schema.ts` (thêm bảng ca), `src/domain/shift*`, `src/features/shift/`,
  `src/backup/`, `src/App.tsx`, `src/features/settings/MorePage.tsx` cùng lúc. Trong `schema.ts` chỉ sửa đúng
  `BankInfo`, không đụng phần khác. Build lỗi ở file của tác vụ kia thì ghi Báo cáo, không sửa.
- Chữ trên màn hình: tiếng Việt thường ngày, không emoji, không dấu chấm than. Nút cao tối thiểu 44px. `docs/THIET-KE.md`.

## Tiêu chí hoàn thành

- [x] `npm run test`, `npm run build` đạt; test cũ của vietqr không sửa mà vẫn đạt.
- [ ] Chọn ảnh QR mẫu → điền đúng ngân hàng và số tài khoản.

## Báo cáo

### 1. Đã làm và các file tạo / sửa

- **`src/domain/vietqrParse.ts` (tạo mới):**
  - Thêm ghi công MIT của `vietnam-qr-pay` ở đầu file.
  - Viết hàm thuần `parseBankQR(content)` tách chuỗi TLV EMVCo, kiểm tra CRC bằng `crc16` có sẵn trong `src/domain/vietqr.ts`, chỉ nhận VietQR (`38` → `00` = `A000000727`) có đủ `bin` (`38` → `01` → `00`) và `accountNo` (`38` → `01` → `01`), lấy thêm `merchantName` (trường `59`) và `reference` (`62` → `05`). Sai CRC, không phải VietQR, thiếu dữ liệu hoặc chuỗi hỏng trả về `null`, không ném lỗi.
- **`src/domain/vietqr.ts` (sửa):**
  - Mở rộng `BANKS` lên 58 mục từ `.agent-runs/ref/vietnam-qr-pay__banks.ts` (bỏ `deprecated: true`, gồm `MoMo` `971025`), giữ kiểu `{ bin: string; name: string }[]` với `name = shortName` và sắp theo tên (`localeCompare(..., 'vi')`).
  - Bổ sung tham số tuỳ chọn `reference?: string` cho `buildVietQR` để chèn `62` → `05` trước `08` khi có `reference`, giữ nguyên hoàn toàn chuỗi sinh ra khi không có `reference`. Không đổi chữ ký gọi cũ hay kiểu trả về của `buildVietQR` và `bankReady`.
- **`src/db/schema.ts` (sửa đúng `BankInfo`):**
  - Thêm `reference?: string` vào `BankInfo`. Không sửa index, không sửa version hay phần khác của file.
- **`src/printing/receipt.ts` (sửa):**
  - Truyền `reference: settings.bank.reference` trong `orderQrPayload`.
  - Đã kiểm tra các chỗ gọi `buildVietQR` khác: `src/features/pos/PayModal.tsx` gọi qua `orderQrPayload`; `src/cloud/CloudSection.tsx` (`RenewModal`) gọi `buildVietQR` cho `config.pay` (tài khoản nhận gia hạn của hệ thống, không phải `settings.bank`) nên giữ nguyên.
- **`src/features/pos/BarcodeScanner.tsx` (sửa):**
  - Thêm prop tuỳ chọn `formats?: string[]`, `title?: string`, `hint?: string` (mặc định giữ nguyên hành vi và chữ của quét mã vạch cho `PosPage` và `ProductForm`).
- **`src/features/settings/BankQrScan.tsx` (tạo mới):**
  - Hộp thoại `Quét mã QR nhận tiền`: nút `Chọn ảnh mã QR` vẽ ảnh lên canvas (thu nhỏ cạnh dài về tối đa 1200px), đọc bằng `BarcodeDetector` nếu máy hỗ trợ rồi dự phòng `import('jsqr')` (nạp động khi cần).
  - Nút `Mở camera` chỉ hiện khi `scannerSupported()` đúng, dùng lại `BarcodeScanner` với `formats={['qr_code']}`.
  - Đọc được thì hiện `Ngân hàng: … · Số tài khoản: …` và nút `Dùng tài khoản này`; lỗi hoặc không phải QR ngân hàng thì báo `Không đọc được mã QR ngân hàng. Hãy chụp rõ mã QR Nhận tiền trong app ngân hàng`.
- **`src/features/settings/SettingsPage.tsx` (sửa chỉ thẻ ngân hàng):**
  - Thêm nút `btn-secondary` `Quét mã QR nhận tiền` phía trên ô chọn ngân hàng, mở `BankQrScan`.
  - Khi chọn kết quả QR: lưu `bin`, `accountNo`, `reference` vào `settings.bank` và hiện toast `Đã điền tài khoản. Hãy kiểm tra lại tên chủ tài khoản`.
  - Chuyển ô `Số tài khoản` và `Mã BIN ngân hàng (6 số)` sang đồng bộ trạng thái với `s.bank` để giao diện cập nhật ngay sau khi quét QR; khi sửa tay `Số tài khoản` (hoặc đổi ngân hàng / mã BIN bằng tay) thì xoá `reference`.
- **`THIRD-PARTY-NOTICES.md` (tạo mới):**
  - Ghi nhận thông tin và dán nguyên văn `LICENSE` của `vietnam-qr-pay` (MIT), kèm thông tin `jsQR` (Apache-2.0, https://github.com/cozmo/jsQR, dùng nguyên gói npm).
- **`src/domain/vietqrParse.test.ts` (tạo mới):**
  - Test chuỗi mẫu ACB và MoMo, kiểm tra `crc16` khớp giá trị tham chiếu, vòng tròn `buildVietQR` → `parseBankQR`, `orderQrPayload` kèm `reference`, sửa từng ký tự / chuỗi rác / chuỗi rỗng / non-VietQR → `null`, và kiểm tra đủ 30 BIN cũ trong `BANKS` mới.

### 2. Lệnh đã chạy và kết quả thật

- `npm run test`: đạt — `16` file test đạt (`16 passed`), `139` test đạt (`139 passed`), thời gian `23.80s`, gồm cả `src/domain/domain.test.ts` (test `VietQR` cũ không sửa) và `src/domain/vietqrParse.test.ts`.
- `npm run build`: đạt (`tsc --noEmit && tsc -p worker --noEmit && vite build`), thoát mã `0`, `jsQR` được tách thành chunk riêng `dist/assets/jsQR-DT38onxf.js` (129.97 kB / gzip 47.49 kB).

### 3. Việc chưa tự kiểm được

- Mở app thật trên trình duyệt / điện thoại để chọn ảnh QR mẫu (`jsqr` / `BarcodeDetector`) và kiểm tra hiển thị hộp thoại ở khổ 360px / 390px: **chưa thử**.
- Quét trực tiếp bằng camera (`Mở camera` qua `BarcodeScanner`): **chưa thử**.
- Quét lại mã QR do app tạo từ tài khoản MoMo (`reference`) bằng app MoMo / app ngân hàng thật: **chưa thử**.

### 4. Giả định đã đặt và điểm cần lưu ý

- Trong `.agent-runs/ref/vietnam-qr-pay__banks.ts`:
  - `BIDC` có `bin: ''` (`NOT_SUPPORTED`) nên đã bỏ qua vì không có mã BIN hợp lệ và sẽ trùng `<option value="">Chưa chọn</option>`.
  - `DONG_A_BANK` (`RECEIVE_ONLY`, không gắn `deprecated`) và `VIKKI` (`TRANSFER_SUPPORTED`) dùng chung BIN `970406`. Để tránh trùng `key={b.bin}` và lỗi `<select>` trong `SettingsPage.tsx`, tạm giữ một mục cho `970406` là `Vikki Bank`. Nếu muốn hiển thị tên ghép `Vikki Bank (DongA Bank)` thì cần xác nhận thêm.
  - `BanksObject` bản nguồn hiện có `MOMO` (`971025`), không có `zalopay` có BIN riêng nên chưa thêm ZaloPay.
- Ghi nhận khi đọc `src/db/schema.ts`: `SCHEMA_VERSION` đang là `2` (do tác vụ song song sửa), tác vụ này chỉ thêm `reference?: string` trong `BankInfo` và không sửa phần nào khác của `schema.ts`.

