# CLAUDE.md: Sổ Bán Hàng – PWA bán hàng offline cho tiệm nhỏ

File này là quy ước làm việc của Claude trong dự án. Kế hoạch gốc đã duyệt:
`C:\Users\hoang\.claude\plans\t-i-c-n-l-m-m-t-cheerful-lampson.md`.

## Dự án là gì

- App bán hàng cho tiệm nhỏ: bánh mì, cafe, xe cafe, tạp hóa, đồ gia dụng, điện nước. Gym để giai đoạn sau.
- **Mỗi tiệm tự cài và tự quản lý**: chủ tiệm mở link, bấm "Thêm vào màn hình chính", đặt tên tiệm, chọn loại hình rồi
  bán. Không cần tài khoản, không cần mạng sau lần mở đầu tiên.
- **Dữ liệu nằm trên máy của từng tiệm** (IndexedDB). Bán hàng và sao lưu bằng file **miễn phí mãi mãi**, không cần
  tài khoản.
- Phát hành: **Cloudflare** (trang tĩnh + Worker nhỏ cho `/api/*`), người dùng tự vào link để cài.
- **Sao lưu đám mây có thu phí** (chủ dự án chốt 11/11/2026):
  - Đăng nhập Google. Dùng thử 30 ngày, sau đó 25.000đ/tháng hoặc 199.000đ/năm (đổi ở `vars` trong `wrangler.jsonc`).
  - Kích hoạt **bằng tay**: chủ tiệm chuyển khoản ghi mã `SBH…`, chủ dự án thấy tiền về rồi vào trang `#/admin` bấm
    kích hoạt. Không có cổng thanh toán tự động.
  - Mỗi ngày app tự đẩy một bản sao lưu; máy chủ giữ 7 bản gần nhất. Hết hạn thì ngừng sao lưu nhưng **vẫn lấy lại
    được** bản cũ.
  - Chưa làm: dùng chung nhiều máy (đồng bộ thật). Không tự làm khi chủ dự án chưa bảo.
  - **Màn hình làm món** (chốt 18/11/2026, chỉ tiệm có gói còn hạn): máy bán hàng gửi phiếu (không giá) qua Durable
    Object sang máy người làm, bấm Xong thì máy bán hàng gọi số. Không phải đồng bộ. Kế hoạch:
    `docs/KE-HOACH-MAN-HINH-LAM-MON.md`.
- **Đang làm lại quy trình vào app** (chốt 12/11/2026): trang giới thiệu, đăng nhập Google bắt buộc, mã PIN, rồi mới
  thiết lập tiệm. Quyết định và các đợt làm ở `docs/KE-HOACH-QUY-TRINH.md`. Điều này thay lời hứa "không cần tài
  khoản" ở trên: đăng nhập lần đầu cần mạng, sau đó bán không cần mạng.

## Người dùng & cách làm việc

- Chủ dự án **không phải lập trình viên**. Trả lời bằng **tiếng Việt**, ngắn gọn, nêu kết quả + bước tiếp theo; giải
  thích đơn giản, không thuật ngữ, không bảng dài.
- Hỏi khi cần quyết định nghiệp vụ hoặc cần chi tiền. Những gì tự kiểm tra được thì không hỏi.
- **Không bao giờ nhập mật khẩu/khoá/thẻ hộ, không tự tạo tài khoản.** Chủ dự án tự đăng nhập Cloudflare, GitHub.
- Đang chờ chủ dự án trả lời thì làm việc khác, không đứng chờ.
- Người dùng cuối là chủ tiệm, dùng điện thoại, không rành công nghệ: chữ trên màn hình là tiếng Việt thường ngày, nút
  lớn, ít bước.

## Ai viết code

- **Phân vai (chủ dự án chốt 12/11/2026):**
  - **Opus (cuộc chat chính) chỉ lên kế hoạch và kiểm tra kết quả**: viết đề bài rõ ràng, nghiệm thu (đọc thay đổi,
    chạy test + build, mở app ở khổ điện thoại), đọc từng dòng phần lõi. Chỉ tự sửa chỗ rất nhỏ.
  - **Gemini 4 Hydrogen (qua agy) làm việc viết code bình thường** (chủ dự án chốt 16/11/2026, thay Sonnet): giao
    bằng file task + `scripts/agent/run-agy.sh TASK-xxx.md gemini-4-hydrogen-high` (chạy nền). Việc khó, nhiều file
    dùng `gemini-4-hydrogen-xhigh`. Đề bài ghi rõ file, việc cần làm, quy tắc của CLAUDE.md, lệnh kiểm tra.
  - **Không dùng Sonnet** (chủ dự án chốt 17/11/2026): kể cả phần lõi (`src/db/schema.ts`, `src/domain/`,
    `src/backup/`, `worker/`, `migrations/`) cũng giao Hydrogen `xhigh`, Opus đọc từng dòng phần lõi.
  - Lỗi người viết code làm sai: trả lại với lỗi cụ thể, tối đa 2 vòng, sau đó Opus tự sửa.
- **Không dùng Codex.**
- **agy Gemini 3.8 Flash làm việc phụ** (chủ dự án chốt 12/11/2026): hình ảnh, logo, tìm kiếm tài liệu, tạo dữ liệu
  mẫu (seed), việc đơn giản. Không giao agy phần lõi (dữ liệu, tiền, kho, nợ, máy chủ). Quy tắc cho agy ở `AGY.md`.
  - Viết task ngắn từ `docs/tasks/_TEMPLATE.md` (mục tiêu, file cần đọc, phạm vi file, kết quả mong đợi cụ thể).
  - Chạy nền (Bash `run_in_background`): `scripts/agent/run-agy.sh TASK-001-<slug>.md [model]`. Mặc định
    `gemini-3.8-flash-medium`. Log ở `.agent-runs/`. agy chỉ chạy được `npm run test`, `npm run build`,
    `node scripts/gen-icons.mjs` (đúng nguyên văn, khai trong `scripts/agent/agy-settings.json`).
  - Claude nghiệm thu: đọc Báo cáo, chạy test + build, mở xem kết quả. Tối đa 2 vòng sửa bằng agy, sau đó Claude tự sửa.
- Công cụ Agent: không dùng để viết code; loại agent khác chỉ khi chủ dự án yêu cầu.

## Tiết kiệm hạn mức và ngữ cảnh

- Tìm trước, đọc sau: Grep/Glob rồi chỉ đọc đoạn cần.
- Cho chủ dự án xem kết quả và thay đổi chính, không dán cả file.
- Không nhắc lại điều đã chốt; chỉ nêu khi có thay đổi.
- Cuộc chat dài thì báo chủ dự án nên nén lại hoặc mở chat mới, kèm vài dòng tóm tắt việc đang dở.

## Công nghệ và cấu trúc

Vite + React + TypeScript, Tailwind v4, Dexie (IndexedDB), Zustand, React Router (hash), `vite-plugin-pwa`, Vitest.

```
src/db/        schema.ts (bảng, kiểu dữ liệu), hooks.ts, seed.ts (dữ liệu mẫu)
src/domain/    order, stock, debt, report, money, vietqr  ← logic thuần, có test
src/features/  onboarding, pos, products, inventory, customers, orders, reports, settings
src/printing/  vẽ bill ra canvas, in Bluetooth, chia sẻ
src/backup/    xuất / khôi phục file sao lưu
src/ui/        thành phần dùng chung
src/cloud/     phần đám mây phía app: gọi API, tự sao lưu, đăng nhập Google, gia hạn, trang quản trị
worker/        máy chủ Cloudflare: auth.ts (Google + phiên), sub.ts (quy tắc thuê bao), index.ts (API)
migrations/    cấu trúc database D1 của máy chủ
```

Phần lõi của máy chủ (đọc từng dòng khi sửa, phải có test trong `worker/worker.test.ts`): kiểm tra mã Google,
phiên đăng nhập, kiểm quyền quản trị, kiểm hạn thuê bao, và việc mỗi người chỉ đọc được file của mình.

## Lệnh

Chạy bằng **PowerShell** ở `E:\AI_Graphic\quanly_shop`. Git Bash dùng ổ `e:` chữ thường làm Vitest báo
"failed to find the runner".

- `npm run dev` — chạy thử
- `npm run test` — test logic nghiệp vụ
- `npm run build` — kiểm kiểu + build ra `dist/`
- `node scripts/gen-icons.mjs` — sinh lại icon PNG từ `public/favicon.svg` (dùng Edge/Chrome chạy ngầm). Logo gốc ở
  `docs/logo/final/` (chữ đ trên bìa sổ, chủ dự án chọn 12/11/2026)
- `npm run dev:cloud` — chạy app kèm máy chủ sao lưu trên máy (cổng 8787, database cục bộ, không đụng Cloudflare
  thật). Cần file `.dev.vars` (gitignore) có `SESSION_SECRET`.

## Quy tắc dữ liệu (phần lõi, sửa phải có test)

- Tiền là **số nguyên VND**.
- Bản ghi có `id` (UUID), `createdAt`, `updatedAt`, `deletedAt` (xoá mềm). Giữ nguyên để sau này đồng bộ được.
- Dòng đơn hàng chụp lại tên, giá bán, giá vốn lúc bán.
- Trừ kho khi **thanh toán**, không trừ khi lưu đơn chờ. Huỷ đơn đã thanh toán thì hoàn kho và hoàn nợ.
- Tồn kho đi qua `moveStock`, công nợ đi qua `addDebtEntry`; không sửa thẳng `product.stock`, `customer.debt`.
- Tạo đơn + trừ kho + ghi nợ nằm trong một transaction Dexie.
- **Đổi cấu trúc bảng**: thêm `this.version(n+1)` kèm `upgrade` trong `schema.ts`, tăng `SCHEMA_VERSION`, không sửa
  version cũ. Máy của các tiệm đang có dữ liệu thật, làm sai là mất dữ liệu của họ.
- File sao lưu cũ phải luôn khôi phục được ở bản mới.

- Luật trạng thái (vào app, PIN, đơn hàng, phiên đám mây, tự sao lưu, giỏ): bản đồ ở `docs/MAY-TRANG-THAI.md`. Luật
  đơn hàng chỉ sửa ở `src/domain/orderState.ts`.

## Giao diện

- Điện thoại ~390px, co tới 360px, **không cuộn ngang**; nút cao tối thiểu 44px.
- Dùng class chung trong `src/index.css` (`btn-primary`, `input`, `card`...) và màu `brand-*`.
- Hỏi xác nhận bằng `confirmDialog`, báo bằng `toast` (`src/ui/dialogs.tsx`), không dùng `alert`/`confirm`.

## Kiểm tra trước khi báo xong

1. `npm run test` và `npm run build` đạt.
2. Mở app thật trong trình duyệt ở khổ điện thoại, đi qua đúng luồng vừa sửa.
3. Việc không tự thử được (máy in Bluetooth, cài trên iPhone, quét QR bằng app ngân hàng) thì nói rõ "chưa thử".

## Git và Cloudflare

- Thư mục chưa là kho git. Khi chủ dự án bảo thì `git init`; commit ở mốc có ý nghĩa, sau khi báo chủ dự án.
- Đã phát hành (12/11/2026): Worker `sobanhang` → https://sobanhang.appquanly.workers.dev, D1 `so-ban-hang`
  (`database_id` đã ghi trong `wrangler.jsonc`). Chưa có tên miền riêng.
- **Triển khai lên Cloudflare chỉ khi chủ dự án bảo**, và chỉ sau khi test + build đạt. Chủ dự án tự đăng nhập
  (`npx wrangler login`).
- Không đụng app, database khác trong tài khoản Cloudflare của chủ dự án (`quanlyshopee`, `hunglaundry`...).
- Lần đầu phát hành cần chủ dự án tự làm: `npx wrangler login`; tạo mã ứng dụng Google (OAuth Client ID loại Web,
  khai báo đúng địa chỉ web của app); `npx wrangler secret put SESSION_SECRET`. Claude không tạo tài khoản, không nhập
  khoá hộ.
- Claude làm khi được bảo: `npx wrangler d1 create so-ban-hang` rồi ghi `database_id` vào `wrangler.jsonc`; điền
  `vars`; `npx wrangler d1 migrations apply so-ban-hang --remote` **trước** khi `npm run deploy`.
- Database D1 chứa dữ liệu thật của các tiệm: chỉ đọc khi cần; ghi/xoá phải báo chủ dự án và được đồng ý trước.
- Trước khi đẩy code: quét không có mật khẩu, token, khoá trong file.
- Sau mỗi lần phát hành: app đang cài sẽ hiện "Có bản mới", người dùng bấm cập nhật.

## Bẫy đã gặp

- Không đặt tên bảng Dexie là `tables` (đè lên `db.tables` có sẵn) → dùng `diningTables`.
- iPhone không in được máy in nhiệt Bluetooth từ web; chỉ chia sẻ ảnh bill hoặc AirPrint.
