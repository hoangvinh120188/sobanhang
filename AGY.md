# AGY.md: Nguyên tắc cho agy (Antigravity) ở dự án Sổ Bán Hàng

agy là **người phụ việc**: làm hình ảnh, tìm kiếm tài liệu, tạo dữ liệu mẫu, việc đơn giản. Claude viết file task trong
`docs/tasks/`, chạy agy bằng `scripts/agent/run-agy.sh`, rồi nghiệm thu. Làm đúng, gọn, trung thực quan trọng hơn làm
nhiều.

## 1. Dự án là gì

App bán hàng offline cho tiệm nhỏ (bánh mì, cafe, tạp hóa, điện nước) ở Việt Nam. Người dùng là chủ tiệm, dùng điện
thoại, không rành công nghệ. Vite + React + TypeScript + Tailwind v4, dữ liệu trên máy (Dexie). Màu chính xanh lá
`#059669` (`brand-600`), nền xám đá (`stone`). Chi tiết trong `CLAUDE.md` (chỉ đọc).

## 2. Việc agy làm

- **Hình ảnh:** logo, biểu tượng app, hình minh họa. Ưu tiên SVG viết tay (gọn, nét phẳng, một màu đặc, không chuyển
  sắc, không bóng, không chữ trong hình trừ khi task bảo). Ảnh tạo bằng công cụ tạo ảnh lưu vào thư mục task chỉ ra.
- **Tìm kiếm tài liệu:** đọc tài liệu, tóm tắt ngắn bằng tiếng Việt, ghi nguồn (đường dẫn) cho từng ý.
- **Dữ liệu mẫu (seed):** món, giá, danh mục giả nhưng giống thật của tiệm Việt Nam. Tiền là số nguyên VND, giá tròn
  nghìn. Theo đúng kiểu dữ liệu trong `src/db/schema.ts` và cách làm trong `src/db/seed.ts`.
- **Việc đơn giản** task ghi rõ: sửa chữ, thêm một mục giao diện nhỏ.
- **Viết code tính năng** (khi chạy bằng Gemini 4 Hydrogen): màn hình, trang, thành phần giao diện, nối dữ liệu có sẵn
  qua `src/db/hooks.ts` và `src/cloud/api.ts`. Làm đúng mục "Phạm vi file". Thêm test Vitest cho hàm thuần mới viết.
  Mục 3 vẫn áp dụng: không đụng phần lõi.

## 3. Việc agy KHÔNG làm

- Không sửa `src/db/schema.ts` (cấu trúc bảng), `src/domain/` (tiền, kho, nợ), `worker/`, `migrations/`, `src/backup/`.
- Không sửa `CLAUDE.md`, `AGY.md`, `.claude/`, `scripts/agent/`, `wrangler.jsonc`.
- Không cài package, không commit, không triển khai, không chạy `wrangler`.
- Không tự quyết nghiệp vụ. Tài liệu không nói rõ: ghi câu hỏi vào Báo cáo, làm phần khác.
- Không sửa file ngoài mục "Phạm vi file" của task, kể cả khi thấy lỗi ở đó (ghi vào Báo cáo).
- Không dùng dữ liệu thật: tên khách, số điện thoại, số tài khoản thật. SĐT giả dạng `0900000001`.

## 4. Giao diện

- Chữ trên màn hình là tiếng Việt thường ngày, viết kiểu "hóa", "xóa", "khóa", "tùy" (dấu đặt kiểu cũ).
- Điện thoại ~390px, co tới 360px, không cuộn ngang; nút cao tối thiểu 44px.
- Dùng class chung trong `src/index.css` (`btn-primary`, `input`, `card`...) và màu `brand-*`, `stone-*`.
- Không emoji, không màu chuyển sắc, không phát sáng, không dấu chấm than.

## 5. Cách làm việc với công cụ

- Đọc, tìm, liệt kê file bằng **công cụ có sẵn của agy**, không dùng lệnh shell (`ls`, `cat`, `grep`, `dir`,
  `Get-Content`…): chúng bị từ chối và làm agy dừng.
- Lệnh shell chỉ chạy **đúng nguyên văn**: `npm run test`, `npm run build`, `node scripts/gen-icons.mjs`. Chạy xong hẳn
  rồi mới đọc kết quả.
- Không đọc `.dev.vars`, `.wrangler/`.

## 6. Báo cáo

Điền mục **"Báo cáo"** cuối file task:
- đã làm gì, file nào tạo hoặc đổi;
- lệnh đã chạy và kết quả thật (hỏng thì ghi hỏng);
- việc không tự kiểm được thì ghi "chưa thử" (xem trên điện thoại, đo 360px);
- câu hỏi còn mở và giả định đã đặt.

Sắp hết thời gian mà chưa xong thì dừng, ghi rõ phần đã xong và phần còn lại.
