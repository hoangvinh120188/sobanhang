# TASK-010: Mã hóa sao lưu đám mây bằng mã khôi phục

- **Giao cho:** Sonnet (phần lõi: `src/backup/`, `worker/`, `migrations/`)

## Mục tiêu

Bản sao lưu đám mây được mã hóa trên điện thoại trước khi gửi, bằng **mã khôi phục 12 ký tự** do chủ tiệm tự giữ.
Máy chủ và chủ dự án không đọc được nội dung. Bản cũ chưa mã hóa vẫn lấy lại được, và bị xóa trên máy chủ ngay khi
tiệm có bản mã hóa đầu tiên. (Đợt 4 trong `docs/KE-HOACH-QUY-TRINH.md`, chỉ phần mã hóa; trang quản trị làm sau.)

## Tài liệu cần đọc

- `CLAUDE.md` (quy tắc dữ liệu, giao diện, lệnh), `docs/KE-HOACH-QUY-TRINH.md` (mục quyết định + đợt 4)
- `src/cloud/cloudBackup.ts`, `src/cloud/api.ts`, `src/cloud/CloudSection.tsx`, `src/cloud/CloudRestore.tsx`
- `src/backup/backup.ts`, `worker/index.ts` (`listBackups`, `uploadBackup`, `downloadBackup`), `worker/worker.test.ts`
- `migrations/0001_init.sql`, `src/features/auth/pin.ts` (`checkPin`, cách lưu localStorage có try/catch)
- `src/features/public/content.ts` dòng ~218 (câu "chưa được mã hóa")

## Thiết kế đã chốt (làm đúng như sau)

### 1. Module mã hóa mới `src/backup/crypto.ts` (logic thuần, có test)

- Bảng chữ **Crockford base32** (32 ký tự, bỏ I L O U): `0123456789ABCDEFGHJKMNPQRSTVWXYZ`. Mã 12 ký tự = 60 bit, sinh bằng `crypto.getRandomValues` (không dùng
  `Math.random`).
- `generateRecoveryCode(): string` → 12 ký tự. `formatRecoveryCode(c)` → `XXXX-XXXX-XXXX`.
- `normalizeRecoveryCode(input): string | null` → bỏ khoảng trắng và gạch, viết hoa, đổi `O→0`, `I→1`, `L→1`;
  trả `null` nếu không đủ 12 ký tự hợp lệ.
- Khóa: PBKDF2-SHA256, **600.000 vòng**, salt ngẫu nhiên 16 byte **mỗi bản sao lưu**, ra khóa AES-GCM 256 bit.
  IV ngẫu nhiên 12 byte.
- Định dạng file mã hóa (nhị phân):
  `"SBHE"` (4 byte ASCII) | phiên bản `1` (1 byte) | `keyId` (8 byte) | salt (16) | iv (12) | dữ liệu AES-GCM.
  Phần đầu (header, 41 byte) đưa vào `additionalData` của AES-GCM để không sửa được header.
- `keyId`: 8 byte ngẫu nhiên sinh **cùng lúc với mã**, lưu kèm mã trên máy. Dùng để nhận ra "bản này dùng mã khác"
  mà không lộ gì về mã. **Không** dùng băm của mã làm keyId.
- Hàm: `encryptBackup(plain: Uint8Array, code: string, keyId: Uint8Array): Promise<Uint8Array>`,
  `decryptBackup(data: Uint8Array, code: string): Promise<Uint8Array>` (sai mã → ném
  `Error('Mã khôi phục không đúng')`), `isEncrypted(data): boolean` (kiểm 4 byte đầu), `readKeyId(data)`.
- Số vòng PBKDF2 nhận tham số tùy chọn để test chạy nhanh, mặc định 600.000.

### 2. Lưu mã trên máy (`src/cloud/recoveryKey.ts`)

- localStorage `sbh.recoveryCode` + `sbh.recoveryKeyId` (hex), bọc try/catch như `pin.ts`.
- `getRecoveryKey(): { code, keyId } | null`, `saveRecoveryKey(code, keyId)`, `createRecoveryKey()` (sinh mới, lưu,
  trả về), `clearRecoveryKey()`. Store Zustand nhỏ để giao diện cập nhật.
- Đăng xuất **không** xóa mã (giống PIN). Xóa tài khoản đám mây thì xóa mã.

### 3. Sao lưu / khôi phục (`src/cloud/cloudBackup.ts`)

- `uploadCloudBackup`: gzip như cũ → `encryptBackup` → gửi, thêm header `x-encrypted: 1`. **Chưa có mã thì ném lỗi**
  `'Chưa tạo mã khôi phục'`, không bao giờ gửi bản không mã hóa nữa.
- `autoCloudBackup`: chưa có mã thì bỏ qua im lặng (chủ tiệm phải tự tạo mã trước, để chắc đã thấy mã).
- `restoreCloudBackup(id, code?)`: tải về; nếu `isEncrypted` → cần mã: dùng `code` truyền vào, không có thì mã trên
  máy; giải mã → gunzip → `parseBackup` → `restoreBackup`. Bản cũ không mã hóa → khôi phục như cũ, không cần mã.
  Giải mã thành công bằng mã nhập tay thì **lưu mã đó + keyId đọc từ file** vào máy (máy mới tiếp tục sao lưu
  bằng đúng mã cũ).
- Giải mã + kiểm tra xong hết rồi mới `restoreBackup` (sai mã thì dữ liệu trên máy không bị đụng).

### 4. Máy chủ (`worker/`, `migrations/0002_encrypted.sql`)

- Migration mới: `ALTER TABLE backups ADD COLUMN encrypted INTEGER NOT NULL DEFAULT 0;`. Không sửa `0001`.
- `uploadBackup`: `encrypted = 1` khi header `x-encrypted: 1` **và** 4 byte đầu là `SBHE`; header có mà byte sai →
  400 `'File sao lưu mã hóa không hợp lệ'`. Sau khi lưu xong một bản `encrypted = 1`: xóa mọi bản `encrypted = 0`
  của **chính người đó** (dùng `deleteBackup` có sẵn). Vẫn giữ quy tắc 7 bản.
- `listBackups` trả thêm `encrypted: boolean`. `api.ts` thêm trường này vào `CloudBackup`.
- Tải về không đổi.

### 5. Giao diện (tiếng Việt thường ngày, nút ≥ 44px, `confirmDialog`/`toast`, không `alert`)

- `CloudSection`: khi đã đăng nhập mà **chưa có mã** → khối "Tạo mã khôi phục" giải thích 2 câu: "Bản sao lưu được
  khóa bằng mã này. Mất mã thì không lấy lại được bản trên mạng (dữ liệu trên máy vẫn còn)." Nút "Tạo mã" mở Modal
  hiện mã chữ to dạng `XXXX-XXXX-XXXX`, nút "Chép mã", lời nhắc "Chép ra giấy hoặc chụp màn hình", ô đánh dấu
  "Tôi đã chép mã" rồi mới bấm "Xong" được. Nút "Sao lưu ngay" ẩn/khóa khi chưa có mã.
- Đã có mã → dòng "Đã khóa bằng mã khôi phục" + nút "Xem mã" (hỏi PIN trước bằng `checkPin`, dùng `PinPad`
  trong Modal; chưa đặt PIN thì hiện luôn).
- `CloudRestore`: mỗi dòng bản sao lưu hiện "Đã khóa" hoặc "Bản cũ chưa khóa". Bấm bản đã khóa mà máy chưa có mã
  (hoặc keyId khác mã trên máy) → Modal nhập mã khôi phục (ô `input`, chấp nhận có/không gạch, chữ thường), sai
  thì báo "Mã khôi phục không đúng" và cho nhập lại. Vẫn giữ hộp xác nhận "thay toàn bộ dữ liệu" như hiện tại.
- `content.ts`: sửa câu chính sách thành nói thật: bản sao lưu đám mây được mã hóa ngay trên điện thoại bằng mã
  khôi phục 12 ký tự bạn tự giữ; máy chủ chỉ thấy tên tiệm, loại máy, số đơn, ngày giờ và dung lượng; mất mã thì
  không ai lấy lại được bản trên mạng.

## Phạm vi file

- Mới: `src/backup/crypto.ts`, `src/backup/crypto.test.ts`, `src/cloud/recoveryKey.ts`, `migrations/0002_encrypted.sql`
- Sửa: `src/cloud/cloudBackup.ts`, `src/cloud/api.ts`, `src/cloud/CloudSection.tsx`, `src/cloud/CloudRestore.tsx`,
  `worker/index.ts`, `worker/worker.test.ts`, `src/features/public/content.ts`, mục Báo cáo của file này.
- Không đụng `src/db/schema.ts`, `src/features/auth/*` (chỉ import), `src/App.tsx`.

## Điều cấm

- Không cài package mới (dùng `crypto.subtle` có sẵn). Không gửi mã khôi phục hay keyId riêng lên máy chủ (keyId chỉ
  nằm trong file). Không ghi log mã. Không triển khai Cloudflare, không chạy migration `--remote`.

## Tiêu chí hoàn thành (kiểm tra được)

- [ ] `crypto.test.ts`: mã sinh ra đúng 12 ký tự trong bảng chữ; normalize (gạch, khoảng, chữ thường, O/I/L);
      mã hóa → giải mã ra đúng dữ liệu; sai mã ném đúng lỗi; sửa 1 byte header hoặc dữ liệu → lỗi; hai lần mã hóa
      cùng dữ liệu ra kết quả khác nhau; `isEncrypted`/`readKeyId` đúng. Test dùng số vòng nhỏ.
- [ ] `worker.test.ts`: upload có `x-encrypted` + byte `SBHE` → `encrypted: true` trong danh sách; header có mà byte
      sai → 400; có 2 bản cũ không mã hóa, upload 1 bản mã hóa → chỉ còn bản mã hóa, `backup_chunks` không sót;
      bản không mã hóa của **người khác** không bị xóa; upload không header vẫn chạy (`encrypted: false`).
- [ ] `npm run test` và `npm run build` đạt (chạy bằng PowerShell ở `E:\AI_Graphic\quanly_shop`).
- [ ] Báo cáo ghi rõ những gì chưa thử được.

## Báo cáo

**Đã làm**
- Mới: `src/backup/crypto.ts` (mã 12 ký tự Crockford, PBKDF2 600.000 vòng + AES-GCM, header SBHE 41 byte làm additionalData, số vòng là tham số tùy chọn), `src/backup/crypto.test.ts`, `src/cloud/recoveryKey.ts` (localStorage + store Zustand), `migrations/0002_encrypted.sql`.
- Sửa: `src/cloud/cloudBackup.ts` (upload luôn mã hóa + `x-encrypted: 1`, chưa có mã thì ném `Chưa tạo mã khôi phục`; auto bỏ qua khi chưa có mã; restore giải mã xong mới `restoreBackup`, nhập tay đúng mã thì lưu mã + keyId đọc từ file), `src/cloud/api.ts` (`encrypted` trong `CloudBackup`; xóa tài khoản đám mây thì `clearRecoveryKey`), `src/cloud/CloudSection.tsx` (khối Tạo mã, Modal hiện mã + Chép mã + ô "Tôi đã chép mã", dòng "Đã khóa bằng mã khôi phục" + Xem mã hỏi PIN bằng `checkPin`/`PinPad`; nút Sao lưu ngay chỉ hiện khi có mã), `src/cloud/CloudRestore.tsx` (nhãn "Đã khóa"/"Bản cũ chưa khóa", Modal nhập mã), `worker/index.ts`, `worker/worker.test.ts` (nạp thêm migration 0002 + test mới), `src/features/public/content.ts`.

**Lệnh đã chạy (PowerShell, E:\AI_Graphic\quanly_shop)**
- `npm run test`: 8 file, 74 test, đạt hết.
- `npm run build`: đạt (chỉ có cảnh báo chunk > 500kB như trước).

**Giả định / quyết định**
- Mã chỉ được lưu vào máy khi bấm "Xong" (sau khi tick "Tôi đã chép mã"); đóng Modal giữa chừng thì bỏ mã vừa sinh. Vì vậy chưa có mã thì không có sao lưu nào ra khỏi máy.
- Danh sách máy chủ không có keyId nên "keyId khác mã trên máy" được xử lý bằng cách thử mã trên máy trước, nếu giải mã sai thì mở ô nhập mã.
- Máy chủ chỉ kiểm 4 byte đầu `SBHE` (không kiểm độ dài header).
- Không đụng `src/db/schema.ts`, `src/features/auth/*`, `src/App.tsx`; không cài package, không commit, không deploy.

**Chưa thử được**
- Chưa mở app thật ở khổ điện thoại, chưa đi qua luồng tạo mã / xem mã / nhập mã khôi phục trên giao diện (chỉ test logic và build).
- Chưa chạy migration 0002 trên D1 thật (`--remote`), chưa thử với Google đăng nhập thật; mã hóa với 600.000 vòng trên điện thoại thật chưa đo thời gian (test dùng 1000 vòng).
- Chưa có test tự động cho `cloudBackup.ts` / giao diện (cần IndexedDB + trình duyệt).

### Vòng 2: đổi sang mật khẩu sao lưu (chủ dự án chốt)

**Đã làm**
- `src/backup/crypto.ts` viết lại: bỏ mã 12 ký tự. Thêm `isValidBackupPassword` (NFC, >= 6 ký tự, có chữ hoa kể cả có dấu, có ký tự đặc biệt, không khoảng trắng đầu/cuối), `deriveBackupKey` (PBKDF2-SHA256 600.000 vòng ra 32 byte), `encryptBackup(plain, rawKey, keyId, salt)`, `decryptBackup(data, rawKey)`, `decryptWithPassword` (trả plain, rawKey, keyId, salt), `readKeyId`, `readSalt`. Định dạng file giữ nguyên; sai thì `Mật khẩu sao lưu không đúng`.
- `src/cloud/recoveryKey.ts` đổi thành `src/cloud/backupKey.ts`: chỉ lưu `sbh.backupKey` = JSON {keyId, salt, key} dạng hex, không lưu mật khẩu; tự xóa `sbh.recoveryCode` / `sbh.recoveryKeyId` cũ. Có `getBackupKey`, `setBackupPassword`, `saveBackupKey`, `clearBackupKey`, `useBackupKey`.
- `cloudBackup.ts`: upload bằng khóa trên máy (chưa có thì ném `Chưa đặt mật khẩu sao lưu`); restore dùng khóa máy nếu cùng keyId, không thì cần mật khẩu, lưu khóa của file vào máy sau khi `restoreBackup` xong.
- `CloudSection.tsx` (giữ phần Opus sửa: cảnh báo máy chưa có đơn, bộ đếm sai PIN failState/registerFail/saveFails/clearFails, nay nằm ở `PinGateModal`): khối "Đặt mật khẩu sao lưu", modal 2 ô mật khẩu + nút Hiện/Ẩn + danh sách luật có dấu `check`, nút "Lưu mật khẩu" chỉ bật khi đạt luật và hai ô khớp, "Đang lưu..." khi derive. Đã có khóa: "Đã khóa bằng mật khẩu sao lưu" + "Đặt mật khẩu mới" (hỏi PIN nếu có, rồi confirmDialog cảnh báo, rồi modal đặt). Không có nút xem mật khẩu.
- `CloudRestore.tsx`: modal "Nhập mật khẩu sao lưu". Ô mới `src/cloud/PasswordInput.tsx` (nút Hiện/Ẩn cao >= 44px). `content.ts` và `api.ts` đã đổi chữ.
- `crypto.test.ts` viết lại theo đề (luật mật khẩu, derive ổn định, mã hóa/giải mã, decryptWithPassword khớp header, sai mật khẩu, sửa byte, hai lần mã hóa khác nhau). Worker không đổi.

**Lệnh đã chạy (PowerShell)**: `npm run test` 8 file, 75 test đạt; `npm run build` đạt.

**Chưa thử được**: giao diện trên điện thoại (đặt mật khẩu, đổi mật khẩu qua PIN, nhập mật khẩu khi lấy lại), thời gian derive 600.000 vòng trên máy thật, D1 thật, đăng nhập Google thật.
