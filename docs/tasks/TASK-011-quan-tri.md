# TASK-011: Trang quản trị: khóa/mở, chuyển gói sang email mới, xóa tài khoản

- **Giao cho:** Sonnet (phần lõi: `worker/`, `migrations/`)

## Mục tiêu

Chủ dự án vào `#/admin` làm thêm 3 việc với một tài khoản: **khóa / mở khóa**, **chuyển gói và bản sao lưu sang
email mới** (khi chủ tiệm đổi tài khoản Google), **xóa tài khoản**. Mọi thao tác ghi nhật ký. (Đợt 4 trong
`docs/KE-HOACH-QUY-TRINH.md`, phần quản trị.)

## Tài liệu cần đọc

- `CLAUDE.md`, `worker/index.ts` (`requireUser`, `requireAdmin`, `login`, `adminUsers`, `adminActivate`,
  `deleteAccount`, `deleteBackup`, `uploadBackup` chỗ giữ 7 bản), `worker/sub.ts`, `worker/worker.test.ts`
- `migrations/0001_init.sql`, `migrations/0002_encrypted.sql`
- `src/cloud/AdminPage.tsx`, `src/cloud/api.ts` (`apiFetch` xử lý 401 thế nào), `src/ui/dialogs.tsx`

## Thiết kế đã chốt

### 1. Migration `migrations/0003_admin.sql` (không sửa file cũ)

- `ALTER TABLE users ADD COLUMN locked_at INTEGER NOT NULL DEFAULT 0;`
- Bảng nhật ký `admin_log (id TEXT PK, created_at INTEGER, admin_email TEXT, action TEXT, user_id TEXT,
  user_email TEXT, detail TEXT NOT NULL DEFAULT '')` + index theo `created_at`.
  `action` là `lock` | `unlock` | `transfer` | `delete`. Kích hoạt gói vẫn ghi vào `payments` như cũ.

### 2. Khóa / mở

- Tài khoản bị khóa (`locked_at > 0`): `login` trả **403** `'Tài khoản đã bị khóa. Hãy liên hệ chủ app để được hỗ
  trợ'`; `requireUser` cũng trả 403 câu đó cho mọi API (kể cả tải bản sao lưu). Không xóa gì cả. Dữ liệu trên máy
  tiệm không bị ảnh hưởng, vẫn bán được bình thường.
- Admin không tự khóa / tự xóa chính mình (400 `'Không thể làm việc này với chính tài khoản quản trị'`).
- `POST /api/admin/lock` `{ userId, locked: boolean }` → trả user đã cập nhật.
- Phía app (`api.ts`): 403 có câu khóa thì **không** đăng xuất, không xóa dữ liệu; chỉ báo lỗi (xem cách 401 đang xử
  lý và giữ nguyên 401).

### 3. Chuyển gói sang email mới

- `POST /api/admin/transfer` `{ fromUserId, toEmail }`. Người nhận phải **đã đăng nhập app ít nhất 1 lần** (có dòng
  trong `users`, so email không phân biệt hoa thường); không có → 404 `'Email này chưa đăng nhập app lần nào'`.
  Trùng người → 400. Người nhận đang bị khóa → 400.
- Thời gian gói còn lại: `left = max(0, from.paid_until - now)`. Người nhận:
  `paid_until = max(now, to.paid_until) + left` (chỉ khi `left > 0`). Người cũ: `paid_until = 0`. Thời gian dùng thử
  không chuyển.
- Bản sao lưu: `UPDATE backups SET user_id = to WHERE user_id = from`, sau đó người nhận chỉ giữ 7 bản mới nhất (tách
  đoạn dọn 7 bản trong `uploadBackup` thành hàm dùng chung). Bản sao lưu vẫn khóa bằng mật khẩu sao lưu cũ của chủ
  tiệm; máy chủ không cần biết.
- Tất cả trong một `env.DB.batch` nếu được (riêng phần dọn 7 bản làm sau). Ghi `admin_log` action `transfer`,
  `detail` = `"→ <email mới>, <số ngày> ngày, <số bản> bản"`.

### 4. Xóa tài khoản (admin)

- `POST /api/admin/delete` `{ userId, confirmEmail }`: `confirmEmail` phải trùng email của tài khoản (không phân
  biệt hoa thường), sai → 400. Xóa toàn bộ bản sao lưu + dòng `users` (dùng lại logic `deleteAccount`). **Giữ**
  bảng `payments` và ghi `admin_log` action `delete` để còn lịch sử tiền.

### 5. Danh sách và nhật ký

- `adminUsers` trả thêm `locked: boolean`, `backupCount: number`.
- `GET /api/admin/log` → 50 dòng `admin_log` mới nhất.
- Tất cả route admin mới đi qua `requireAdmin`.

### 6. Giao diện `src/cloud/AdminPage.tsx`

- Mỗi tài khoản trong danh sách: dòng nhỏ "Đang khóa" (màu đỏ) nếu bị khóa, số bản sao lưu. Nút "Kích hoạt tháng /
  năm" giữ nguyên. Thêm nút "Thêm" mở Modal thao tác của tài khoản đó với 3 nút lớn:
  - "Khóa tài khoản" / "Mở khóa": `confirmDialog` giải thích "Chủ tiệm sẽ không đăng nhập và sao lưu được. Dữ liệu
    trên máy họ vẫn còn."
  - "Chuyển sang email mới": ô nhập email + câu "Người nhận phải mở app và đăng nhập bằng email mới trước". Bấm
    chuyển → `confirmDialog` nhắc lại email cũ → mới.
  - "Xóa tài khoản" (nút đỏ): phải gõ lại đúng email mới bấm được; báo "Xóa vĩnh viễn mọi bản sao lưu trên mạng".
- Cuối trang: mục "Nhật ký" liệt kê 50 thao tác gần nhất (ngày giờ, việc, email, chi tiết). Chữ tiếng Việt thường
  ngày, nút ≥ 44px, dùng `toast`/`confirmDialog`, `Modal` có sẵn, không cuộn ngang ở 360px.

## Phạm vi file

- Mới: `migrations/0003_admin.sql`
- Sửa: `worker/index.ts`, `worker/worker.test.ts`, `src/cloud/api.ts`, `src/cloud/AdminPage.tsx`, mục Báo cáo của
  file này. Không đụng file khác trừ khi bắt buộc (ghi rõ trong Báo cáo).

## Điều cấm

- Không cài package. Không triển khai Cloudflare, không chạy migration `--remote`, không commit git.

## Tiêu chí hoàn thành (kiểm tra được)

- [ ] Test worker: người thường gọi 4 route admin mới → 403; khóa → login 403, `/api/me` 403, upload 403, tải về
      403; mở khóa → chạy lại; admin không tự khóa / tự xóa được.
- [ ] Test chuyển: còn 100 ngày chuyển sang người còn 10 ngày → người nhận còn 110 ngày, người cũ hết; bản sao lưu
      sang người nhận, người cũ 0 bản; người nhận có 5 bản + nhận 5 → còn 7, `backup_chunks` không sót; email chưa
      đăng nhập → 404; chuyển cho chính mình → 400.
- [ ] Test xóa: `confirmEmail` sai → 400 và không xóa gì; đúng → user + backups + chunks hết, `payments` còn,
      `admin_log` có dòng `delete`.
- [ ] `npm run test` và `npm run build` đạt (PowerShell ở `E:\AI_Graphic\quanly_shop`).
- [ ] Báo cáo ghi rõ chưa thử được gì.

## Báo cáo

**Đã làm**
- `migrations/0003_admin.sql` (mới): cột `users.locked_at`, bảng `admin_log` + index.
- `worker/index.ts`: `requireUser` và `login` trả 403 khi bị khóa; tách `pruneBackups` (dùng chung với upload) và
  `wipeAccount`; thêm `POST /api/admin/lock`, `/transfer`, `/delete`, `GET /api/admin/log` (đều qua `requireAdmin`);
  `adminUsers` trả thêm `locked`, `backupCount`. Chuyển gói và khóa ghi `admin_log` trong cùng `DB.batch`.
- `worker/worker.test.ts`: nạp thêm 0003; 4 test mới (người thường bị chặn, khóa/mở khóa + tự khóa/tự xóa, chuyển gói,
  xóa tài khoản).
- `src/cloud/api.ts`: kiểu `AdminUser` thêm trường, `AdminLogRow`, hàm `adminLock/adminTransfer/adminDelete/adminLog`.
  `apiFetch` vốn chỉ đăng xuất khi 401 nên 403 khóa chỉ báo lỗi, không sửa logic.
- `src/cloud/AdminPage.tsx`: dòng "Đang khóa" (đỏ), số bản sao lưu, nút "Thêm" mở Modal (khóa/mở, chuyển email mới,
  xóa phải gõ lại email), mục "Nhật ký" cuối trang.

**Lệnh và kết quả thật** (PowerShell): `npm run test` → 8 file, 79 test đạt. `npm run build` → đạt (chỉ có cảnh báo
chunk lớn đã có từ trước).

**Giả định**
- Xóa tài khoản: email sai trả 400 `'Email gõ lại chưa đúng'`; admin tự xóa mình trả 400 trước khi kiểm email.
- Chuyển gói: số ngày làm tròn khi ghi nhật ký; bản sao lưu chuyển cả khi `left = 0`.
- Nhật ký `delete` ghi sau khi xóa (không nằm trong batch với việc xóa).

**Chưa thử được**
- Chưa mở giao diện `#/admin` trên trình duyệt khổ điện thoại (chỉ build + test worker). Chưa chạy migration thật
  (local hay remote); chưa chạy `npm run dev:cloud`.
