# TASK-019: Hết phiên đăng nhập không được đá chủ tiệm ra khỏi app

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-xhigh`), phần lõi (worker + đăng nhập)

## Vấn đề

`src/cloud/api.ts` `apiFetch`: gặp 401 thì gọi `logout()` → `signedIn = false` → `entryStage` (`src/features/auth/gate.ts`)
trả `'login'` → cả app thành màn đăng nhập. Phiên (`worker/auth.ts` `SESSION_DAYS = 90`) không bao giờ được gia hạn,
nên sau 90 ngày, lần tự sao lưu đầu tiên có mạng sẽ đá chủ tiệm ra giữa ca bán. Trái với quyết định trong
`docs/KE-HOACH-QUY-TRINH.md` dòng 30-31: hết phiên vẫn bán bình thường, có mạng thì gia hạn phiên.

## Tách hai trạng thái đang bị gộp làm một

- `signedIn` (cửa vào app): máy này đã đăng nhập Google ít nhất một lần, chủ tiệm chưa tự đăng xuất. Lưu ở
  localStorage khoá mới `sbh.signedIn` = `'1'`.
- `session` (dùng được đám mây): đang có token hợp lệ ở `sbh.session`.

## Việc cần làm

1. `worker/index.ts`: `GET /api/me` trả thêm `token` mới (gọi `signSession(user.id, env.SESSION_SECRET)`), tức
   `json({ ...publicUser(...), token })`. Như vậy phiên tự kéo dài 90 ngày mỗi lần app hỏi `/me` (mở trang Sao lưu,
   Tài khoản, tự sao lưu mỗi ngày). Không đổi gì khác ở worker. Tài khoản bị khoá vẫn 403 như cũ (không cấp token).
2. `worker/worker.test.ts`: thêm test: `/me` với token hợp lệ trả `token` mới, dùng token mới gọi `/me` được 200;
   token hết hạn vẫn 401; tài khoản bị khoá vẫn 403 và không có `token`.
3. `src/cloud/api.ts`:
   - Thêm `session: boolean` vào `CloudState`. Khởi tạo: `session = !!token`,
     `signedIn = !!token || store.get('sbh.signedIn') === '1'`. Nếu có token mà chưa có khoá `sbh.signedIn` thì ghi
     `'1'` (để máy đang dùng không bị đá ra).
   - `loginWithGoogle`: ghi token, ghi `sbh.signedIn = '1'`, set `{ me, signedIn: true, session: true }`.
   - `logout()` (chủ tiệm tự bấm đăng xuất, Quên PIN, xoá tài khoản): xoá token **và** `sbh.signedIn`, set
     `{ me: null, signedIn: false, session: false }`. Giữ nguyên hành vi hiện tại.
   - Hàm mới `dropSession()`: chỉ xoá token, set `{ me: null, session: false }`, **không** đụng `signedIn`.
   - `apiFetch` gặp 401: gọi `dropSession()` thay cho `logout()`.
   - `refreshMe`: nếu response có `token` dạng chuỗi khác rỗng thì ghi vào `sbh.session`. Kiểu `Me` không thêm
     `token` (tách ra trước khi `setState`).
4. Chỗ đang dùng `signedIn` với nghĩa "gọi được máy chủ" đổi sang `session`:
   - `src/cloud/CloudSection.tsx`: dòng 41 (thông báo mất mạng), dòng 97 và 111. Khi `!session`: hiện
     `GoogleButton`; nếu `signedIn` (tức hết phiên) thì thêm dòng chữ "Phiên đăng nhập đã hết. Đăng nhập lại để
     tiếp tục sao lưu tự động." Khi `session && !me`: "Đang kết nối..." như cũ.
   - `src/cloud/CloudRestore.tsx`: mọi chỗ `signedIn` đổi sang `session`.
   - `src/features/settings/BackupPage.tsx` dòng 15: `s.signedIn` → `s.session`.
   - `src/features/auth/AccountPage.tsx`: nếu `!session` thì hiện cùng dòng chữ hết phiên + `GoogleButton` (xem cách
     CloudSection lấy `config.googleClientId`, gọi `loadConfig()`). Nút Đăng xuất giữ nguyên.
   - Giữ `signedIn` ở `App.tsx`, `gate.ts`, `LandingPage.tsx`, `PublicLayout.tsx` (nghĩa cửa vào app).
5. `src/cloud/cloudBackup.ts` không cần sửa (đã dùng `hasSession()`).

## Tài liệu cần đọc

`CLAUDE.md`, `docs/KE-HOACH-QUY-TRINH.md` (mục đăng nhập), các file nêu trên, `src/cloud/GoogleButton.tsx`.

## Phạm vi file

`worker/index.ts`, `worker/worker.test.ts`, `src/cloud/api.ts`, `src/cloud/CloudSection.tsx`,
`src/cloud/CloudRestore.tsx`, `src/features/settings/BackupPage.tsx`, `src/features/auth/AccountPage.tsx`, mục Báo
cáo của file này. Có thể thêm `src/cloud/session.test.ts` nếu test được logic khởi tạo (không bắt buộc).

## Điều cấm

- **Không chạy wrangler** (không deploy, không migrations, không `--remote`). Không gọi công cụ MCP. Không cài package.
- Không sửa `worker/auth.ts`, `worker/sub.ts`, `migrations/`, `src/features/auth/gate.ts`, `src/features/auth/pin.ts`.
- Một tác vụ khác đang sửa `src/features/pos/`, `src/domain/`, `src/features/orders/` cùng lúc: không đụng các thư mục
  đó. Nếu test/build lỗi ở file ngoài phạm vi thì ghi vào Báo cáo, không sửa.
- Chữ trên màn hình: tiếng Việt thường ngày, không emoji, không dấu chấm than. Theo `docs/THIET-KE.md`.

## Tiêu chí hoàn thành

- [ ] `npm run test` và `npm run build` đạt; có test mới trong `worker/worker.test.ts`.
- [ ] Máy đang có token cũ (chưa có `sbh.signedIn`): mở app vẫn vào thẳng màn bán.
- [ ] Gặp 401: vẫn ở màn bán, trang Sao lưu/Tài khoản hiện "Phiên đăng nhập đã hết..." và nút Google.
- [ ] Bấm Đăng xuất / Quên PIN: vẫn về màn đăng nhập như cũ.

## Báo cáo

### Đã làm và các file thay đổi / tạo mới

- `worker/index.ts`: ở route `GET /api/me`, sau `requireUser(req, env)` trả về `{ ...publicUser(user, env, Date.now()), token: await signSession(user.id, env.SESSION_SECRET) }`. Tài khoản bị khoá vẫn bị `requireUser` chặn 403 (không có `token`), token sai/hết hạn vẫn 401.
- `worker/worker.test.ts`: thêm test kiểm tra `GET /api/me` với token hợp lệ trả về `token` mới khác token cũ và dùng token mới gọi `/api/me` trả 200; token hết hạn trả 401; tài khoản bị khoá trả 403 và không trả `token`.
- `src/cloud/api.ts`:
  - Thêm `session: boolean` vào `CloudState`. Khi khởi tạo đọc `sbh.session` và `sbh.signedIn`; nếu có `sbh.session` mà chưa có `sbh.signedIn` thì ghi `'1'` vào `sbh.signedIn`.
  - `loginWithGoogle`: ghi `sbh.session`, ghi `sbh.signedIn = '1'`, cập nhật `{ me, signedIn: true, session: true }`.
  - `logout()`: xoá cả `sbh.session` và `sbh.signedIn`, đặt `{ me: null, signedIn: false, session: false }`.
  - Thêm `dropSession()`: chỉ xoá `sbh.session` và đặt `{ me: null, session: false }`, giữ nguyên `signedIn`.
  - `apiFetch` gặp 401 gọi `dropSession()` thay cho `logout()`.
  - `refreshMe()`: tách `token` trước khi gán `me` vào store; nếu `token` là chuỗi khác rỗng thì ghi lại vào `sbh.session` (và bỏ qua nếu đã mất phiên trong lúc chờ mạng).
- `src/cloud/session.test.ts` (tạo mới): 5 unit test cho `src/cloud/api.ts` (khởi tạo máy mới / máy có token cũ chưa có `sbh.signedIn` / máy đã hết phiên; `loginWithGoogle` + `refreshMe` xoay vòng token không lọt vào `me`; 403 giữ phiên; 401 hạ phiên nhưng giữ `signedIn`; `logout()` xoá sạch cả hai khoá; bỏ qua `token` rỗng).
- `src/cloud/CloudSection.tsx`: đổi `signedIn` sang `session` ở nhánh mất mạng (`config === null && session`), điều kiện `!session || !me`, và hiển thị bên trong; khi `!session` hiện `GoogleButton`, nếu `signedIn` thì thêm thông báo `"Phiên đăng nhập đã hết. Đăng nhập lại để tiếp tục sao lưu tự động."`; khi `session && !me` vẫn hiện `"Đang kết nối..."`.
- `src/cloud/CloudRestore.tsx`: đổi các chỗ kiểm tra `signedIn` sang `session` (và đặt `list` về `null` khi `!session`).
- `src/features/settings/BackupPage.tsx`: đổi `s.signedIn` sang `s.session` ở `hasCloudPrimary`.
- `src/features/auth/AccountPage.tsx`: gọi `loadConfig()` khi mở trang; khi `!session` thì hiện `"Phiên đăng nhập đã hết. Đăng nhập lại để tiếp tục sao lưu tự động."` cùng `GoogleButton` (hoặc `"Đang tải…"` / `"Cần có mạng để đăng nhập lại."` nếu chưa có `config.googleClientId`), giữ nguyên nút `Đăng xuất`.

### Lệnh đã chạy và kết quả thật

- `npm run test` → đạt (`Test Files 14 passed (14)`, `Tests 120 passed (120)`, thời gian `26.79s`).
- `npm run build` → đạt (`tsc --noEmit && tsc -p worker --noEmit && vite build` thoát mã `0`, `139 modules transformed`, build `dist/` trong `321ms`).

### Việc chưa tự kiểm được

- Xem và thao tác trực tiếp trên trình duyệt / điện thoại thật, kiểm tra hiển thị ở khổ `360px`, test bấm `GoogleButton` thật khi hết phiên (401), test bấm `Đăng xuất` / `Quên mã PIN?` trên UI: **chưa thử**.

### Giả định đã đặt và câu hỏi còn mở

- Giả định ở `AccountPage.tsx`: khi `!session` nhưng đang ngoại tuyến (`config === null`) hoặc chưa có `googleClientId`, vẫn hiển thị thông báo hết phiên kèm dòng `"Cần có mạng để đăng nhập lại."` (khi `config === undefined` hiện `"Đang tải…"`).
- Ghi chú ở `CloudSection.tsx`: khi `!config?.googleClientId` và `!session` (vừa hết phiên vừa mất mạng), khối sao lưu đám mây vẫn trả `null` (chủ tiệm vẫn dùng phần sao lưu bằng file bên dưới).
- Câu hỏi còn mở: không có.

