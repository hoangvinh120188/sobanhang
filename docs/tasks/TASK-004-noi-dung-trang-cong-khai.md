# TASK-004: Nội dung chữ cho 3 trang công khai

- **Giao cho:** agy Flash (`gemini-3.8-flash-medium`)

## Mục tiêu

Soạn toàn bộ chữ cho 3 trang công khai của app "Sổ Bán Hàng": Giới thiệu, Hướng dẫn cài, Chính sách bảo mật và điều
khoản. Ghi vào một file TypeScript chỉ chứa dữ liệu chữ (không có giao diện). Người khác sẽ dựng giao diện từ file này.

## Tài liệu cần đọc

- `AGY.md`
- `docs/KE-HOACH-QUY-TRINH.md` (mục "Lưu ý": chỉ nói điều có thật)
- `src/db/schema.ts`: chỉ đọc `BUSINESS_LABELS` để biết các loại tiệm

## Phạm vi file

- `src/features/public/content.ts` (tạo mới)
- `docs/tasks/TASK-004-noi-dung-trang-cong-khai.md` (mục Báo cáo)

## Sự thật được phép dùng (chỉ dùng những điều này, không bịa thêm)

App:
- Tên: "Sổ Bán Hàng". Mở bằng link trên điện thoại, thêm vào màn hình chính là dùng như app. Không phải tải từ kho ứng dụng.
- Dữ liệu bán hàng nằm trên chính điện thoại của tiệm. Bán hàng không cần mạng (sau lần mở đầu tiên).
- Hợp với: bánh mì, cafe, xe cafe, tạp hóa, đồ gia dụng, điện nước.
- Tính năng có thật: bán hàng chạm món, món có tùy chọn (size, thêm topping), quét mã vạch bằng camera, lưu đơn chờ,
  quản lý bàn; thu tiền mặt hoặc chuyển khoản bằng mã QR ngân hàng (VietQR); in bill qua máy in nhiệt Bluetooth (Android)
  hoặc chia sẻ ảnh bill; hàng hóa và tồn kho, nhập hàng; khách hàng và ghi nợ, trả nợ; báo cáo doanh thu, lãi theo ngày,
  món bán chạy; sổ thu chi; sao lưu ra file và khôi phục.
- Bắt đầu 3 bước: 1) Mở link, đăng nhập Google. 2) Đặt mã PIN 4 số. 3) Đặt tên tiệm, chọn loại hình, có sẵn món mẫu để sửa.
- Mã PIN: khóa màn hình khi để máy lâu không dùng. Có thể chọn "bán hàng không cần PIN", chỉ hỏi PIN khi xem báo cáo,
  cài đặt, sửa giá. PIN chỉ lưu trên máy, không gửi đi đâu. Quên PIN thì đăng nhập Google lại để đặt PIN mới.
- Giá:
  - Bán hàng, báo cáo, sao lưu ra file: **miễn phí mãi mãi**.
  - Sao lưu đám mây (tự động mỗi ngày, giữ 7 bản gần nhất, đổi máy hay mất máy vẫn lấy lại được): **dùng thử 30 ngày**,
    sau đó **25.000đ/tháng** hoặc **199.000đ/năm**. Trả bằng chuyển khoản, ghi mã trong nội dung; kích hoạt bằng tay
    trong ngày. Hết hạn thì ngừng sao lưu mới nhưng vẫn lấy lại được bản cũ.
- Cài trên iPhone: mở link bằng **Safari** → bấm nút Chia sẻ (ô vuông có mũi tên lên) → "Thêm vào màn hình chính" → "Thêm".
  Chrome trên iPhone cũng có nút Chia sẻ ở thanh địa chỉ, làm tương tự. iPhone không in được máy in nhiệt Bluetooth
  từ web, chỉ chia sẻ ảnh bill.
- Cài trên Android: mở link bằng **Chrome** → bấm nút "Cài ứng dụng" nếu hiện, hoặc menu ba chấm → "Cài đặt ứng dụng"
  (hoặc "Thêm vào màn hình chính") → "Cài đặt".
- Cập nhật: khi có bản mới, app hiện "Có bản mới", bấm "Cập nhật".

Dữ liệu (cho trang Chính sách, viết đúng như sau):
- Trên điện thoại của tiệm: tên tiệm, hàng hóa, đơn hàng, khách hàng (tên, số điện thoại, nợ), thu chi, mã PIN (lưu dạng
  đã băm, không đọc ngược được). Chúng tôi không xem được dữ liệu này. Xóa app hoặc xóa dữ liệu trình duyệt là mất,
  nên hãy sao lưu.
- Khi đăng nhập Google, máy chủ lưu: email, tên Google, mã tài khoản Google, ngày đăng ký, lần đăng nhập gần nhất, hạn
  gói, lịch sử thanh toán. Không lấy mật khẩu Google (Google giữ). Không có mật khẩu riêng của app.
- Khi bật sao lưu đám mây: máy chủ lưu bản sao lưu (đã nén) gồm toàn bộ dữ liệu tiệm, cộng tên tiệm, tên máy, số đơn.
  Giữ 7 bản gần nhất, bản cũ hơn tự xóa. **Hiện tại bản sao lưu chưa được mã hóa**; sắp tới sẽ mã hóa ngay trên điện thoại
  bằng mã khôi phục 12 ký tự do chủ tiệm giữ, khi đó máy chủ không đọc được.
- Máy chủ: Cloudflare (công ty Mỹ), dữ liệu có thể nằm ngoài Việt Nam.
- Ai xem được: chỉ chủ dự án, để kích hoạt gói và hỗ trợ; trang quản trị chỉ hiện thông tin tài khoản, không hiện dữ
  liệu bán hàng. Không bán, không chia sẻ dữ liệu cho bên khác, không quảng cáo.
- Xóa: chủ tiệm liên hệ để xóa tài khoản và mọi bản sao lưu trên máy chủ.
- Liên hệ: dùng đúng chữ `[LIÊN HỆ]` (chủ dự án sẽ điền sau). Ngày hiệu lực: `12/11/2026`.
- Điều khoản: app cung cấp "như hiện có"; chủ tiệm tự chịu trách nhiệm số liệu, thuế, hóa đơn; nên sao lưu thường xuyên;
  phí đã trả không hoàn lại trừ khi lỗi từ phía chúng tôi; chúng tôi có thể đổi giá, báo trước ít nhất 30 ngày trong app.

## Kết quả mong đợi

File `src/features/public/content.ts` xuất đúng các hằng sau (đúng tên, đúng kiểu):

```ts
export interface Section { title: string; paragraphs?: string[]; bullets?: string[] }
export interface Faq { q: string; a: string }
export interface Step { title: string; text: string }

export const INTRO: {
  headline: string;        // 1 câu, tối đa 60 ký tự
  subline: string;         // 1-2 câu
  cta: string;             // chữ nút chính, ví dụ "Dùng ngay"
  features: { title: string; text: string }[];  // 6-8 mục, text tối đa 120 ký tự
  steps: Step[];           // đúng 3 bước
  shopTypes: string;       // 1 câu liệt kê loại tiệm hợp
  pricing: { name: string; price: string; note: string; items: string[] }[]; // đúng 2 gói: Miễn phí, Sao lưu đám mây
  faqs: Faq[];             // 8-10 câu: mất mạng, đổi máy, mất máy, quên PIN, dữ liệu ở đâu, iPhone in bill, nhiều máy dùng chung (trả lời: chưa hỗ trợ), trả tiền thế nào, hết hạn thì sao
};

export const INSTALL: { intro: string; iphone: Step[]; android: Step[]; notes: string[] };

export const POLICY: { updated: string; intro: string; sections: Section[] }; // gồm cả phần Điều khoản ở cuối
```

Giọng văn: tiếng Việt thường ngày, câu ngắn, xưng "bạn", "chúng tôi". Không thuật ngữ (không "IndexedDB", "PWA",
"server", "OAuth"; dùng "máy chủ", "điện thoại"). Viết "hóa", "xóa", "khóa", "tùy". Không emoji, không dấu chấm than,
không số liệu kiểu "hàng nghìn tiệm".

## Điều cấm

- Không sửa file ngoài phạm vi. Không cài package. Không thêm sự thật ngoài danh sách trên.
- Không tạo giao diện, không import gì trong `content.ts`.

## Tiêu chí hoàn thành (kiểm tra được)

- [x] `content.ts` có đủ `INTRO`, `INSTALL`, `POLICY` đúng kiểu ở trên.
- [x] `npm run build` đạt.
- [x] Không có chữ "IndexedDB", "PWA", "OAuth", "server", emoji, "!".
- [x] Chính sách có câu "chưa được mã hóa" và `[LIÊN HỆ]`.

## Báo cáo

- **Công việc đã làm:**
  - Tạo mới file `src/features/public/content.ts` chứa dữ liệu văn bản cho 3 trang công khai (Giới thiệu, Hướng dẫn cài, Chính sách bảo mật và điều khoản).
  - Xuất đầy đủ các kiểu dữ liệu `Section`, `Faq`, `Step` và các hằng số `INTRO`, `INSTALL`, `POLICY` đúng theo đặc tả interface trong task.
  - Văn phong thuần tiếng Việt, câu từ gãy gọn xưng "bạn" và "chúng tôi", tuân thủ chính tả dấu cũ ("hóa", "xóa", "khóa", "tùy"), không dùng các thuật ngữ cấm ("IndexedDB", "PWA", "OAuth", "server"), không emoji, không dấu chấm than ("!").
  - Trong chính sách có đầy đủ nội dung "chưa được mã hóa" và thông tin liên hệ giữ nguyên `[LIÊN HỆ]`.

- **File tạo mới / thay đổi:**
  - `src/features/public/content.ts` (tạo mới)
  - `docs/tasks/TASK-004-noi-dung-trang-cong-khai.md` (cập nhật mục Báo cáo và tiêu chí hoàn thành)

- **Lệnh đã chạy và kết quả thật:**
  - `npm run build`: Thành công (exit code 0, không có lỗi TypeScript hay build).
  - `npm run test`: Thành công (exit code 0, 2/2 test files passed, 26/26 tests passed).

- **Việc chưa tự kiểm được:**
  - Hiển thị thực tế trên màn hình điện thoại (360px - 390px): Chưa thử (do task này chỉ tạo file dữ liệu chữ thuần túy `content.ts`, chưa dựng component giao diện).

- **Câu hỏi còn mở và giả định:**
  - Giữ nguyên chữ `[LIÊN HỆ]` làm vị trí chờ để chủ dự án tự điền email hoặc thông tin liên hệ chính thức sau.
