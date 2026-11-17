# TASK-024: In bill qua cáp USB (máy tính ở quầy)

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-xhigh`)

## Mục tiêu

Máy tính ở quầy (Chrome/Edge trên Windows, Android có cổng OTG) in thẳng ra máy in nhiệt nối cáp USB, không hiện hộp
thoại in của trình duyệt, và tự in khi thu tiền như máy in Bluetooth. Dùng lại cách kết nối của web-escpos-printer.

## Code nguồn được dùng lại (MIT, `.agent-runs/ref/`)

`web-escpos-printer__src_interfaces_serial_SerialTransport.ts`, `web-escpos-printer__src_interfaces_usb_UsbTransport.ts`,
`web-escpos-printer__src_interfaces_usb_profiles.ts`, `web-escpos-printer__src_interfaces_bluetooth_writeChunked.ts`,
`web-escpos-printer__LICENSE`. Chuyển thể gọn (chỉ phần mở cổng, ghi dữ liệu, đóng; không lấy phần dựng nội dung bill vì
app đã có `canvasToEscPos`). Đầu file mới ghi: `// Phần kết nối USB chuyển thể từ web-escpos-printer (MIT, © 2026
GomdimApps) https://github.com/GomdimApps/web-escpos-printer`. Thêm mục web-escpos-printer (kèm nguyên văn LICENSE) vào
`THIRD-PARTY-NOTICES.md` (file đã có, do TASK-022 tạo).

## Việc cần làm

1. File mới `src/printing/usb.ts`:
   - `usbSupported(): boolean`: có `navigator.serial` hoặc `navigator.usb`.
   - Hai cách nối: `'serial'` (Web Serial, cổng COM: cách chắc ăn nhất trên Windows khi máy in có driver cổng COM ảo) và
     `'usb'` (WebUSB trực tiếp: chỉ chạy khi chưa có driver nào chiếm máy in). Cách nối đã chọn lưu localStorage
     `sbh.usbPrinterKind` (bọc try/catch như `src/features/auth/pin.ts`).
   - `printUsb(canvas, opts?: { pick?: boolean })`: lấy thiết bị đã cấp quyền trước đó (`navigator.serial.getPorts()` /
     `navigator.usb.getDevices()`), không có hoặc `pick` thì mới gọi `requestPort` / `requestDevice` (phải trong lúc
     người dùng bấm). Gửi `canvasToEscPos(canvas)` theo từng khúc (xem `writeChunked`). Serial: `baudRate` 9600 mặc
     định; giữ cổng mở để in lần sau, lỗi thì đóng và báo. USB: chọn interface + endpoint OUT theo `profiles.ts`.
   - Lỗi trả về chữ dễ hiểu: chưa chọn máy in → 'Chưa chọn máy in'; máy in bị driver khác giữ (USB) → 'Máy in đang
     được Windows giữ. Hãy chọn cách nối "Cổng COM" hoặc dùng "In thường"'; mất kết nối → 'Mất kết nối máy in, hãy thử
     lại'.
   - `forgetUsbPrinter()`: đóng cổng, quên thiết bị đang giữ trong bộ nhớ, xoá `sbh.usbPrinterKind`.
   - Kiểu dữ liệu Web Serial / WebUSB: khai báo tối thiểu trong file (kiểu `any` như `escpos.ts` đang làm), không cài
     `@types`.
2. `src/db/schema.ts`: `Settings.autoPrint` thêm giá trị `'usb'` (chỉ sửa kiểu, không index, không version).
   `src/features/pos/PrintModal.tsx`: `AutoPrintMode` thêm `'usb'`.
3. `src/features/pos/PrintModal.tsx`:
   - Nút "In USB" (biểu tượng như In Bluetooth) hiện khi `usbSupported()`. Lần đầu (chưa có `sbh.usbPrinterKind`) mở
     hộp chọn nhỏ: "Máy in nối cáp USB" với 2 nút "Cổng COM (nên chọn)" và "USB trực tiếp", kèm một dòng giải thích ngắn;
     chọn xong mới gọi `printUsb(c, { pick: true })` (vẫn trong cùng cú bấm của người dùng). Máy chỉ có một trong hai
     API thì bỏ hộp chọn, dùng luôn cái có.
   - Tự in: `autoPrint === 'usb'` làm giống nhánh `'bluetooth'` (in bill, rồi in phiếu kèm theo `followUp` nếu có),
     dùng `printUsb(c)` không `pick`; lỗi → toast 'Chưa in được. Bấm In USB để kết nối máy in'.
   - `runFollowUp`: thứ tự ưu tiên: `autoPrint === 'usb'` và `usbSupported()` → `printUsb`; còn lại giữ nguyên như cũ.
4. `src/features/settings/SettingsPage.tsx` thẻ máy in:
   - Lựa chọn "Tự in hóa đơn khi thu tiền" thêm `{ value: 'usb', label: 'Máy in USB' }` khi `usbSupported()`.
   - Nút "Chọn lại máy in" (đang gọi `forgetPrinter()`) gọi thêm `forgetUsbPrinter()`.
5. Test `src/printing/usb.test.ts`: chia khúc đúng (độ dài, không mất byte); khi không có `navigator.serial`/`usb` thì
   `usbSupported()` là false và `printUsb` báo lỗi rõ ràng; lưu/đọc `sbh.usbPrinterKind`. Giả lập `navigator.serial`
   bằng đối tượng giả có `getPorts`, `requestPort`, port có `open`, `writable.getWriter()` để kiểm tra dữ liệu ghi ra
   đúng bằng `canvasToEscPos` (có thể tách hàm thuần nhận `Uint8Array` để test, không cần canvas thật).

## Phạm vi file

`src/printing/usb.ts` (mới), `src/printing/usb.test.ts` (mới), `src/features/pos/PrintModal.tsx`,
`src/features/settings/SettingsPage.tsx` (chỉ thẻ máy in), `src/db/schema.ts` (chỉ kiểu `autoPrint`),
`THIRD-PARTY-NOTICES.md`, mục Báo cáo.

## Điều cấm

- Không sửa `src/printing/escpos.ts` ngoài việc `export` thêm nếu cần. Bluetooth và "In thường" phải chạy như cũ.
- **Không chạy wrangler.** Không gọi MCP. Không cài package.
- Chữ tiếng Việt thường ngày, không emoji, không dấu chấm than. Nút cao tối thiểu 44px.

## Tiêu chí hoàn thành

- [ ] `npm run test`, `npm run build` đạt.
- [ ] Máy không có USB API (iPhone): không thấy nút "In USB", không thấy lựa chọn "Máy in USB".
- [ ] Báo cáo ghi rõ: chưa thử với máy in thật.

## Báo cáo

### Đã làm và các file tạo/đổi

1. **`src/printing/usb.ts` (mới):**
   - Chuyển thể phần kết nối Web Serial (cổng COM, `baudRate: 9600`), WebUSB (`profiles.ts` gồm 11 profile và chọn interface/endpoint OUT), chia khúc ghi dữ liệu (`splitChunks`, `writeChunked`, mặc định 512 byte/khúc) và giữ cổng/thiết bị mở cho lần in sau từ `web-escpos-printer` (kèm dòng ghi nguồn MIT ở đầu file).
   - Hàm `usbSupported()`, `serialSupported()`, `usbDirectSupported()`.
   - Lưu/đọc cách nối trong `localStorage` qua khóa `sbh.usbPrinterKind` (bọc `try/catch` tương tự `src/features/auth/pin.ts`).
   - Hàm `printUsb(canvas, opts?: { pick?: boolean; kind?: UsbPrinterKind })`, `printUsbBytes(bytes, opts)` và `forgetUsbPrinter()` (đóng cổng/thiết bị, xóa bộ nhớ đệm, gọi `forget()` nếu trình duyệt hỗ trợ và xóa `sbh.usbPrinterKind`).
   - Ánh xạ thông báo lỗi tiếng Việt: `'Chưa chọn máy in'`, `'Máy in đang được Windows giữ. Hãy chọn cách nối "Cổng COM" hoặc dùng "In thường"'`, `'Mất kết nối máy in, hãy thử lại'`.
2. **`src/db/schema.ts` (sửa):**
   - Thêm `'usb'` vào kiểu `Settings['autoPrint']` (`'off' | 'bluetooth' | 'usb' | 'system'`). Không sửa index hay version.
3. **`src/features/pos/PrintModal.tsx` (sửa):**
   - Cập nhật `AutoPrintMode` thêm `'usb'`.
   - Thêm nút `In USB` (hiện khi `usbSupported()`). Khi chưa có `sbh.usbPrinterKind` và máy có cả Web Serial lẫn WebUSB, mở hộp chọn nhỏ `"Máy in nối cáp USB"` với 2 nút `"Cổng COM (nên chọn)"` và `"USB trực tiếp"` kèm dòng giải thích ngắn rồi gọi `printUsb(c, { pick: true, kind })` ngay trong cùng cú bấm; nếu máy chỉ có 1 API thì bỏ hộp chọn và gọi thẳng `printUsb(c, { pick: true })`.
   - Hỗ trợ tự in `autoPrint === 'usb'` (gọi `printUsb(c)` không `pick`, in kèm `followUp` nếu có, lỗi hiện toast `'Chưa in được. Bấm In USB để kết nối máy in'`).
   - Cập nhật `runFollowUp` ưu tiên `autoPrint === 'usb' && usbSupported()` → `printUsb`, các nhánh khác giữ nguyên.
4. **`src/features/settings/SettingsPage.tsx` (sửa thẻ máy in):**
   - Thêm `{ value: 'usb', label: 'Máy in USB' }` vào mục `"Tự in hóa đơn khi thu tiền"` khi `usbSupported()`.
   - Cập nhật nút chọn lại máy in (đổi nhãn thành `"Chọn lại máy in"`) gọi cả `forgetPrinter()` và `forgetUsbPrinter()`.
5. **`THIRD-PARTY-NOTICES.md` (sửa):**
   - Thêm mục `web-escpos-printer` kèm đường dẫn và nguyên văn giấy phép MIT.
6. **`src/printing/usb.test.ts` (mới):**
   - Kiểm thử `splitChunks`, `writeChunked`, `usbSupported` khi không có API, đọc/ghi `sbh.usbPrinterKind`, giả lập `navigator.serial` (kiểm tra byte ghi ra khớp `canvasToEscPos`, giữ cổng mở, `getPorts`, `forgetUsbPrinter`, hủy chọn cổng, mất kết nối) và giả lập `navigator.usb` (`findUsbProfile`, `transferOut`, lỗi `SecurityError` khi Windows giữ máy in).

### Lệnh đã chạy và kết quả thật

- `npm run test` → Đạt (exit code `0`): `Test Files 17 passed (17)`, `Tests 153 passed (153)`.
- `npm run build` → Đạt (exit code `0`): `tsc --noEmit && tsc -p worker --noEmit && vite build` thành công (`146 modules transformed`, tạo `dist/`).

### Chưa thử / Giới hạn kiểm tra

- **Chưa thử với máy in thật** (cả qua cổng COM Web Serial trên Windows lẫn WebUSB trực tiếp / OTG Android).
- **Chưa thử** trên trình duyệt thật (Chrome/Edge desktop, iPhone Safari để kiểm tra trực tiếp ẩn nút trên máy không có USB API).
- **Chưa thử** xem trên điện thoại và đo giao diện ở chiều rộng `360px` (chỉ kiểm tra bằng bố cục Tailwind `flex-wrap`, `min-w-32`, `min-h-12` trong mã nguồn).

### Giả định và ghi chú

- Giữ cổng Serial/thiết bị WebUSB mở giữa các lần in; chỉ giải phóng khóa `writer.releaseLock()` sau mỗi lần gửi lệnh in xong để tránh kẹt stream, và đóng cổng khi gặp lỗi ghi hoặc khi gọi `forgetUsbPrinter()`.
- Trong `requestDevice` của WebUSB, ngoài `ALL_FILTERS` từ `profiles.ts` có kèm `{ classCode: 7 }` (USB Printer Class) và dự phòng chọn interface có endpoint `out` đầu tiên nếu máy in nhiệt phổ thông không nằm trong 11 profile mẫu.
- Nút `"Chọn lại máy in Bluetooth"` trong `SettingsPage.tsx` được rút gọn nhãn thành `"Chọn lại máy in"` vì nay xóa cả thiết bị Bluetooth lẫn USB.


