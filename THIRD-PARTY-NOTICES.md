# Thông báo mã nguồn bên thứ ba (Third-Party Notices)

Dự án này sử dụng và chuyển thể các thư viện mã nguồn mở sau:

## 1. vietnam-qr-pay

- **Đường dẫn:** https://github.com/xuannghia/vietnam-qr-pay
- **Giấy phép:** MIT
- **Nơi sử dụng:**
  - `src/domain/vietqrParse.ts` (chuyển thể phần đọc chuỗi VietQR)
  - `src/domain/vietqr.ts` (danh sách mã BIN ngân hàng)

```text
MIT License

Copyright (c) xuannghia <xuannghia.dev@gmail.com> (https://xuannghia.dev)

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

## 2. jsQR

- **Đường dẫn:** https://github.com/cozmo/jsQR
- **Giấy phép:** Apache-2.0
- **Cách sử dụng:** Dùng nguyên gói npm (`jsqr`, nạp động qua `import('jsqr')` trong `src/features/settings/BankQrScan.tsx`).

## 3. web-escpos-printer

- **Đường dẫn:** https://github.com/GomdimApps/web-escpos-printer
- **Giấy phép:** MIT
- **Nơi sử dụng:**
  - `src/printing/usb.ts` (chuyển thể phần kết nối cổng Serial/USB, bảng hồ sơ thiết bị USB và chia khúc ghi dữ liệu)

```text
MIT License

Copyright (c) 2026 GomdimApps

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
