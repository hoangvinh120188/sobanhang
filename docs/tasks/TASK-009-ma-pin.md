# TASK-009: Mã PIN khóa màn hình

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-high`)

## Mục tiêu

Thêm mã PIN 4 số khóa màn hình app, theo `docs/KE-HOACH-QUY-TRINH.md` (đợt 2). Chạy hoàn toàn trên máy, không cần mạng.

## Tài liệu cần đọc

- `AGY.md`, `CLAUDE.md` (mục Giao diện, Quy tắc dữ liệu)
- `docs/KE-HOACH-QUY-TRINH.md` (mục Quyết định, Quy trình)
- `src/App.tsx` (cách chia `stage`), `src/features/auth/gate.ts` + `gate.test.ts`
- `src/features/auth/LoginPage.tsx`, `src/features/auth/AccountPage.tsx` (kiểu giao diện, cách dùng `confirmDialog`)
- `src/cloud/api.ts` dòng 39–86 (cách lưu phiên ở localStorage, hàm `logout`)
- `src/ui/dialogs.tsx`, `src/index.css` (class `btn-primary`, `btn-outline`, `card`, `input`)

## Phạm vi file

- `src/features/auth/pin.ts` (mới): logic thuần + lưu trữ
- `src/features/auth/pin.test.ts` (mới)
- `src/features/auth/PinPad.tsx` (mới): bàn phím số dùng chung
- `src/features/auth/PinSetupPage.tsx` (mới): đặt PIN / đổi PIN
- `src/features/auth/PinLock.tsx` (mới): màn hình nhập PIN + nút "Quên mã PIN"
- `src/features/auth/gate.ts`, `src/features/auth/gate.test.ts`
- `src/features/auth/AccountPage.tsx`
- `src/App.tsx`
- `docs/tasks/TASK-009-ma-pin.md` (mục Báo cáo)

**Không sửa** `src/db/schema.ts`, `src/domain/`, `src/backup/`, `worker/`, `src/cloud/`.

## Yêu cầu chi tiết

### 1. Lưu trữ (`pin.ts`)
- Lưu ở **localStorage** (không vào IndexedDB, để không lọt vào file sao lưu), bọc try/catch như `src/cloud/api.ts`.
  Khóa: `sbh.pin` (JSON `{ salt, hash }`), `sbh.pinLastActive` (số ms), `sbh.pinSellFree` (`'1'` = bật công tắc),
  `sbh.pinFails` (JSON `{ count, until }`).
- Băm: PBKDF2-SHA256 qua `crypto.subtle`, salt ngẫu nhiên 16 byte, 100000 vòng, lưu base64. Không bao giờ lưu PIN gốc.
- Hàm xuất ra: `hasPin()`, `setPin(pin)`, `checkPin(pin): Promise<boolean>`, `clearPin()` (xóa cả 4 khóa),
  `isValidPin(pin)` (đúng 4 chữ số), `touchActive(now)`, `getLastActive()`, `getSellFree()`, `setSellFree(on)`.
- Hàm thuần có test:
  - `shouldLock(lastActive: number | null, now: number): boolean` → true khi `lastActive` null hoặc
    `now - lastActive > 5 * 60 * 1000`.
  - `failState(fails, now)` / `registerFail(fails, now)`: sai 5 lần liên tiếp thì khóa 30 giây (`until = now + 30000`),
    hết 30 giây được thử lại và đếm lại từ 0. Đúng PIN thì xóa đếm.

### 2. Cổng vào (`gate.ts`)
Thêm `hasPin` vào đầu vào của `entryStage`, thứ tự: chưa đăng nhập → `'login'`; đã đăng nhập mà chưa có PIN →
`'pin-setup'`; chưa thiết lập tiệm → `'setup'`; còn lại `'app'`. Tiệm cũ (đã đăng nhập, đã có dữ liệu, chưa có PIN)
phải ra `'pin-setup'`, **không đụng dữ liệu**. Cập nhật `gate.test.ts` đủ các trường hợp.

### 3. `App.tsx`
- `stage === 'pin-setup'`: hiện `PinSetupPage` (đặt xong thì vào bước kế tiếp, dùng state React để render lại).
- `stage === 'app'`:
  - Ghi `touchActive(Date.now())` khi app chạy, mỗi khi người dùng chạm/gõ (giới hạn tối đa mỗi 15 giây một lần), và khi
    `visibilitychange` sang ẩn.
  - Khi mở app và khi `visibilitychange` sang hiện: nếu `shouldLock(getLastActive(), Date.now())` thì khóa.
  - Công tắc **tắt** (mặc định): khóa = phủ `PinLock` toàn màn hình lên trên app (app vẫn giữ nguyên, ví dụ giỏ hàng
    đang chọn không mất).
  - Công tắc **bật** ("Bán hàng không cần PIN"): không khóa toàn màn hình. Thay vào đó, khi đang khóa mà vào các trang
    `reports`, `products`, `inventory`, `purchase`, `cash`, `backup`, `settings`, `hien-thi`, `tai-khoan`, `admin` thì
    hiện `PinLock` thay cho trang đó. Nhập đúng thì mở khóa (cũng tính 5 phút như trên).
  - Không khóa các trang công khai (`gioi-thieu`, `huong-dan-cai`, `chinh-sach`).

### 4. Giao diện (chữ tiếng Việt thường ngày, nút ≥ 44px, không cuộn ngang ở 360px)
- `PinPad`: 4 chấm tròn hiện số ký tự đã nhập; bàn phím 3×4 (1–9, ô trống, 0, nút xóa ⌫), nút số to ≥ 64px. Đủ 4 số
  thì tự gửi. Cho gõ bằng bàn phím máy tính (phím số, Backspace).
- `PinSetupPage`: tiêu đề "Đặt mã PIN", dòng giải thích "Mã 4 số để mở app trên máy này. Đừng dùng 1234 hay ngày sinh."
  Nhập lần 1 → "Nhập lại mã PIN" → không khớp thì báo "Hai lần nhập không giống nhau, nhập lại từ đầu." và quay lại lần 1.
  Khớp thì `setPin`, `touchActive`, `toast('Đã đặt mã PIN')`. Dùng được cho cả đổi PIN (có prop `mode: 'create' | 'change'`
  và `onDone`; mode change có nút "Hủy").
- `PinLock`: tiêu đề "Nhập mã PIN", tên tiệm nếu có (`settings.shopName` hoặc trường tương đương trong `Settings`). Sai thì
  rung nhẹ/đỏ chấm và báo "Sai mã PIN, còn N lần thử". Bị khóa 30 giây thì hiện "Thử lại sau N giây" và đếm ngược, không
  cho nhập. Nút chữ "Quên mã PIN?" → `confirmDialog` "Đăng nhập Google lại để đặt mã mới? Dữ liệu bán hàng vẫn giữ
  nguyên. Cần có mạng." → đồng ý thì `clearPin()` + `logout()` (từ `src/cloud/api.ts`), về trang đăng nhập.
- `AccountPage`: thêm mục "Mã PIN" gồm nút "Đổi mã PIN" (phải nhập PIN cũ đúng trước, rồi mới đặt mã mới) và công tắc
  "Bán hàng không cần PIN" kèm dòng giải thích "Hợp tiệm có nhân viên: bán hàng không cần mã, chỉ hỏi mã khi vào báo cáo,
  hàng hóa, cài đặt." Đổi công tắc phải nhập đúng PIN trước.
- Đăng xuất (nút đã có) **không** xóa PIN.

## Điều cấm

- Không sửa file ngoài phạm vi. Không cài package. Không dùng `alert`/`confirm`. Không đổi cấu trúc bảng Dexie.

## Tiêu chí hoàn thành (kiểm tra được)

- [x] `npm run test` đạt, có test mới cho `shouldLock`, đếm sai/khóa 30 giây, `isValidPin`, `entryStage` có `hasPin`.
- [x] `npm run build` đạt (không lỗi kiểu).
- [x] Ghi rõ trong Báo cáo những gì chưa tự thử được trên điện thoại.

## Báo cáo

### Đã làm gì và các file đã tạo / sửa
- Tạo [src/features/auth/pin.ts](file:///E:/AI_Graphic/quanly_shop/src/features/auth/pin.ts): lưu trữ trong `localStorage` (`sbh.pin`, `sbh.pinLastActive`, `sbh.pinSellFree`, `sbh.pinFails`) bọc `try/catch`; băm PIN bằng PBKDF2-SHA256 (`crypto.subtle`, salt ngẫu nhiên 16 byte, 100.000 vòng, lưu base64); xuất các hàm `hasPin`, `setPin`, `checkPin`, `clearPin`, `isValidPin`, `touchActive`, `getLastActive`, `getSellFree`, `setSellFree`, `shouldLock`, `failState`, `registerFail`, `getFails`, `saveFails`, `clearFails` và store `usePin` (Zustand) để đồng bộ trạng thái PIN giữa các màn hình.
- Tạo [src/features/auth/pin.test.ts](file:///E:/AI_Graphic/quanly_shop/src/features/auth/pin.test.ts): test cho `isValidPin`, `shouldLock`, `failState`/`registerFail` (sai 5 lần khóa 30 giây, đếm ngược và reset về 0 sau 30 giây), và kiểm tra `setPin`/`checkPin`/`hasPin`/`clearPin` với `localStorage` giả lập.
- Sửa [src/features/auth/gate.ts](file:///E:/AI_Graphic/quanly_shop/src/features/auth/gate.ts) và [src/features/auth/gate.test.ts](file:///E:/AI_Graphic/quanly_shop/src/features/auth/gate.test.ts): thêm `hasPin` vào `entryStage` theo thứ tự `'login'` → `'pin-setup'` → `'setup'` → `'app'`, bổ sung đủ các ca test kể cả tiệm cũ đã có dữ liệu nhưng chưa có PIN.
- Tạo [src/features/auth/PinPad.tsx](file:///E:/AI_Graphic/quanly_shop/src/features/auth/PinPad.tsx): 4 chấm tròn, bàn phím số 3×4 nút cao 64px (`h-16`), tự gửi khi đủ 4 số, hỗ trợ gõ phím số và `Backspace` trên máy tính, hiệu ứng rung nhẹ và đỏ chấm khi lỗi.
- Tạo [src/features/auth/PinSetupPage.tsx](file:///E:/AI_Graphic/quanly_shop/src/features/auth/PinSetupPage.tsx): màn hình đặt/đổi PIN 2 bước (nhập và nhập lại), báo lỗi và quay lại bước 1 khi không khớp, hỗ trợ `mode: 'create' | 'change'` và nút "Hủy" ở chế độ đổi.
- Tạo [src/features/auth/PinLock.tsx](file:///E:/AI_Graphic/quanly_shop/src/features/auth/PinLock.tsx): màn hình nhập PIN hiển thị tên tiệm, đếm lần sai, đếm ngược 30 giây khi khóa, nút "Quên mã PIN?" gọi `confirmDialog` rồi `clearPin()` + `logout()` về `/dang-nhap`.
- Sửa [src/features/auth/AccountPage.tsx](file:///E:/AI_Graphic/quanly_shop/src/features/auth/AccountPage.tsx): thêm mục "Mã PIN" với nút "Đổi mã PIN" (kiểm tra PIN cũ trước) và công tắc "Bán hàng không cần PIN" (kiểm tra PIN trước khi đổi); giữ nguyên nút "Đăng xuất" không xóa PIN.
- Sửa [src/App.tsx](file:///E:/AI_Graphic/quanly_shop/src/App.tsx): gắn giai đoạn `'pin-setup'`, theo dõi `touchActive` (khi mở/chạy app lúc chưa khóa, giới hạn tối đa 15 giây/lần khi chạm/gõ, và khi `visibilitychange` sang ẩn), kiểm tra `shouldLock` khi mở app và `visibilitychange` sang hiện, phủ `PinLock` toàn màn hình khi công tắc tắt (giữ nguyên app bên dưới), hoặc thay thế nội dung 10 trang cần bảo vệ khi công tắc bật; không khóa 3 trang công khai.

### Lệnh đã chạy và kết quả thật
- `npm run test` → Đạt (exit code 0): `Test Files 7 passed (7)`, `Tests 66 passed (66)`.
- `npm run build` → Đạt (exit code 0): `tsc --noEmit && tsc -p worker --noEmit && vite build` thành công, tạo `dist/` và service worker PWA.

### Những gì chưa tự thử được
- Chưa thử mở app trên trình duyệt thật / điện thoại thật, chưa đo trực tiếp giao diện ở chiều rộng 360px/390px, chưa thử thao tác chạm trên màn hình cảm ứng thật và chưa thử luồng `visibilitychange` thực tế trên iOS/Android.

### Giả định và câu hỏi còn mở
- Giả định: khi công tắc "Bán hàng không cần PIN" đang bật và app đang bị khóa (`locked = true`), các chạm/gõ ở màn hình bán hàng không được ghi `touchActive` để tránh tự gia hạn phiên khóa trước khi chủ tiệm nhập PIN vào trang bảo vệ.
- Giả định: nếu app đang mở ở nền trước quá 5 phút không chạm (dù không kích hoạt `visibilitychange`), lần chạm tiếp theo sẽ kiểm tra `shouldLock` và khóa ngay thay vì ghi đè `pinLastActive`.
- Không có câu hỏi mở về nghiệp vụ.
