# Kế hoạch: Sổ Bán Hàng cho phòng gym

Lập ngày 19/11/2026. Trạng thái: **phía phòng gym (đợt 1–3) và app Sổ Tập (đợt 4–5) đã xong, đã phát hành
19/11/2026** (Sổ Tập ở `/tap/`). Còn chờ chủ dự án: ảnh minh hoạ bài tập (đề xuất tự vẽ bằng agy).
Chưa thử: quét thẻ QR bằng camera thật, khổ 360px với thanh dưới 5 nút của gym.
Loại chi mặc định không có "Nhập hàng" (tiền hàng đã tính qua giá vốn/phiếu nhập, tránh trừ hai lần).

## 11. Đặc tả app học viên "Sổ Tập" (đợt 4–5, chủ dự án chốt 19/11/2026)

Chốt: **miễn phí, không cần đăng nhập, link và tên riêng**, không gắn phòng tập nào; dữ liệu là của người tập, chỉ
người được họ tự gửi mới xem được.

### Cách đặt app
- Thư mục riêng `tap/` (có `index.html`, `src/`), cấu hình build riêng `vite.config.tap.ts` → ra `dist/tap/`
  (`base: './'`, `emptyOutDir: false`, build **sau** app bán hàng). Link: `<địa chỉ app>/tap/`.
- PWA riêng: tên "Sổ Tập", tên ngắn "Sổ Tập", `scope`/`start_url` `./`, màu riêng (xanh dương `#2563eb`), icon riêng
  `tap/public/` (chữ "T" trên nền xanh dương; đợt đầu dùng SVG đơn giản, sinh PNG sau).
- Service worker của app bán hàng **không** được nuốt đường `/tap/`: thêm `/^\/tap\//` vào `navigateFallbackDenylist`
  và loại `tap/**` khỏi `globPatterns` của app bán hàng.
- Database Dexie riêng tên `so-tap` (không đụng `quanly-shop`). Không PIN, không đăng nhập, không gọi `/api`.
- Được dùng lại `src/index.css` (class chung), `src/ui/dialogs.tsx`, `src/ui/Icon.tsx`, `src/domain/util.ts`; không
  import gì từ `src/db`, `src/features`, `src/cloud`.
- `package.json`: `build` chạy thêm `vite build -c vite.config.tap.ts`; thêm `dev:tap`. Test của `tap/` nằm trong
  `tap/src/**/*.test.ts` (thêm vào `include` của Vitest).

### Dữ liệu (`tap/src/db.ts`, version 1)
- `exercises`: bài tập. Có sẵn danh sách tiếng Việt (`tap/src/data/exercises.ts`, ~120 bài, lấy từ free-exercise-db
  giấy phép tự do) + bài người tập tự thêm (`custom: true`). Trường: `id`, `name`, `muscle` (Ngực, Lưng, Vai, Tay
  trước, Tay sau, Chân, Mông, Bụng, Bắp chân, Toàn thân, Tim mạch), `equipment` (Tạ đòn, Tạ đơn, Máy, Cáp, Không
  dụng cụ, Khác), `kind`: `'weight'` (kg × lần) | `'reps'` (chỉ số lần, ví dụ hít đất) | `'time'` (giây, ví dụ
  plank) | `'cardio'` (phút + km).
- `workouts`: buổi tập (`startedAt`, `endedAt?`, `programDayId?`, `note`, `exercises: { exerciseId, sets: { kg?,
  reps?, seconds?, km?, done: boolean }[] }[]`).
- `programs`: giáo trình (tên, các ngày, mỗi ngày danh sách bài + số hiệp, số lần mục tiêu, nghỉ bao nhiêu giây).
  Có sẵn mẫu: "Người mới – toàn thân 3 buổi/tuần", "Đẩy – Kéo – Chân", "Ngực Lưng / Chân / Vai Tay".
- `bodyMetrics`: ngày, cân nặng (kg, 1 số lẻ), mỡ %, vòng ngực, eo, mông, tay, đùi (cm), ảnh (nén JPEG, lưu ngay
  trên máy), ghi chú.
- `settings`: tên người tập, chiều cao, mục tiêu cân nặng, thời gian nghỉ mặc định (90 giây), rung/âm báo.
- Mọi bản ghi có `id`, `createdAt`, `updatedAt`, `deletedAt` như app bán hàng.

### Luật (hàm thuần, có test; chép/sửa từ Repstack giấy phép MIT, giữ ghi chú bản quyền ở đầu file chép)
- 1RM ước tính (Epley), khối lượng hiệp/buổi (kg × lần), kỷ lục cá nhân theo bài (nặng nhất, 1RM cao nhất, nhiều
  lần nhất, khối lượng một hiệp lớn nhất), phát hiện **kỷ lục mới** ngay khi bấm xong hiệp.
- "Lần trước": các hiệp của buổi gần nhất có bài đó, để điền sẵn kg/lần.
- Gợi ý tăng tạ: buổi trước làm đủ mọi hiệp đạt số lần mục tiêu → gợi ý +2,5 kg (bài tạ đơn +1 kg).
- Thống kê: số buổi theo tuần, chuỗi tuần tập liên tục, tổng khối lượng tuần, BMI từ chiều cao + cân nặng mới nhất.

### Giao diện (điện thoại trước tiên, chữ to, nút ≥ 44px, tiếng Việt thường ngày)
- Thanh dưới 4 nút: **Tập**, **Lịch sử**, **Cơ thể**, **Thêm**.
- **Tập**: nút lớn "Bắt đầu buổi tập" (trống hoặc theo ngày của giáo trình đang theo). Trong buổi: mỗi bài một thẻ,
  mỗi hiệp một dòng (kg, lần, ô tick). Dòng hiện mờ số "lần trước". Tick xong hiệp → **đồng hồ nghỉ** tự chạy (đếm
  ngược lớn, +15s / −15s / bỏ qua, rung + chuông khi hết, vẫn chạy khi khoá màn hình trong giới hạn trình duyệt).
  Kỷ lục mới → báo "Kỷ lục mới!". Bài kiểu `'time'`: nút bấm giờ. Bài kiểu `'reps'`: **bộ đếm** (nút rất to, chạm để
  đếm). Kết thúc buổi → tóm tắt (thời gian, số hiệp, tổng kg, kỷ lục).
- **Lịch sử**: lịch tháng tô ngày đã tập, danh sách buổi; chọn một bài → biểu đồ 1RM / mức tạ theo thời gian và kỷ
  lục.
- **Cơ thể**: nhập chỉ số hôm nay, biểu đồ cân nặng (và mỡ, vòng eo), so sánh ảnh trước / sau, BMI.
- **Thêm**: giáo trình (chọn mẫu, tự tạo, sửa), thư viện bài tập (tìm không dấu, lọc theo nhóm cơ, thêm bài),
  cài đặt, **sao lưu ra file / khôi phục** (miễn phí), **chia sẻ tiến độ** (ảnh tóm tắt tháng: số buổi, cân nặng
  đầu–cuối, kỷ lục) qua Zalo.
- Mở lần đầu: 2 màn ngắn (tên, chiều cao, cân nặng hiện tại, mục tiêu: giảm cân / tăng cơ / khoẻ mạnh) → gợi ý giáo
  trình mẫu phù hợp. Có nút "Cài lên màn hình chính".

### Chia đợt
- **Đợt 4 (TASK-037)**: khung app + build riêng, database, thư viện bài tập, ghi buổi tập, đồng hồ nghỉ, bộ đếm, bấm
  giờ, lần trước, kỷ lục, lịch sử + biểu đồ theo bài, sao lưu file.
- **Đợt 5 (TASK-038)**: chỉ số cơ thể + ảnh, giáo trình (mẫu + tự tạo), gợi ý tăng tạ, thống kê, chia sẻ ảnh tiến
  độ, màn mở lần đầu, giáo trình qua QR/link (một chiều, người nhận bấm nhận).

## 1. Phòng gym cần gì

Gym có hai người dùng, hai nhu cầu khác nhau:

**A. Chủ phòng tập (lễ tân) – trên máy của phòng tập**
- Hội viên: tên, số điện thoại, ảnh, ngày sinh, ghi chú sức khoẻ.
- Gói tập: theo tháng (1, 3, 6, 12 tháng), theo số buổi (10, 20 buổi), gói PT (số buổi với huấn luyện viên).
- Bán gói, thu tiền mặt / chuyển khoản (QR), nợ lại một phần.
- Điểm danh khi hội viên tới: tìm tên hoặc quét thẻ QR của hội viên; gói theo buổi thì trừ một buổi.
- Danh sách **sắp hết hạn** và **đã hết hạn** để gọi mời gia hạn; gia hạn nối tiếp ngày cũ.
- Bảo lưu gói (đi công tác, ốm) để không mất ngày.
- Huấn luyện viên (PT): ghi buổi dạy, cuối tháng tính tiền công.
- Bán thêm nước, whey, khăn: dùng luôn màn bán hàng đang có.
- Báo cáo: doanh thu bán gói, số hội viên còn hạn, lượt tập theo ngày/giờ.

**B. Học viên – trên điện thoại của học viên**
- Ghi buổi tập: bài tập, số kg, số lần, số hiệp; bấm một lần là xong một hiệp.
- Đồng hồ nghỉ giữa hiệp tự chạy, rung báo hết giờ.
- Thấy ngay **lần trước nâng bao nhiêu** để lần này cố hơn.
- Kỷ lục cá nhân, tổng khối lượng tạ, lịch các ngày đã tập.
- Chỉ số cơ thể: cân nặng, mỡ %, vòng eo, ngực, tay, đùi; biểu đồ theo thời gian; ảnh trước/sau.
- Giáo trình: lịch tập theo tuần (ví dụ Ngực-Lưng-Chân), có sẵn mẫu hoặc do PT soạn gửi sang.

Những tính năng trên đúng với những gì các phần mềm gym ở Việt Nam đang có (hội viên, gói, check-in QR, PT, nhắc hết
hạn, báo cáo) và các app ghi tập phổ biến (Hevy, Strong: bấm một chạm, đồng hồ nghỉ tự chạy, hiện kết quả lần trước).
Điểm khác của mình: **chạy không cần mạng** — nhiều phần mềm gym hiện cần internet mới chạy.

## 2. Code lấy về được (đã tải vào `_ref/gym/`, không đưa lên git)

Chỉ code có giấy phép **MIT** hoặc **tự do hoàn toàn** mới được chép vào app, vì app có thu phí và không công khai mã
nguồn. Code giấy phép **GPL/AGPL** nếu chép vào thì buộc phải công khai toàn bộ mã nguồn app → chỉ xem để học cách
làm, không chép.

| Nguồn | Giấy phép | Dùng thế nào |
|---|---|---|
| **Repstack** (wulfland/Repstack) | MIT | **Chép và sửa**: cùng công nghệ (React, TypeScript, Dexie, PWA). Lấy phần tính kỷ lục / 1RM / khối lượng (`lib/progressTracking.ts`), đồng hồ nghỉ (`RestTimer`, `useRestTimer`), ô ghi hiệp (`SetLogger`), hiện lần trước (`PreviousPerformance`), lịch tập (`WorkoutCalendar`), giáo trình mẫu (`programTemplates`). Phải giữ ghi chú bản quyền MIT. |
| **free-exercise-db** (yuhonas) | Tự do (Unlicense) | **Lấy danh sách 876 bài tập** (nhóm cơ, dụng cụ, mức độ). Dịch sang tiếng Việt ~120 bài phổ biến nhất. Ảnh minh hoạ: quyền dùng thương mại chưa rõ → chưa dùng, sau tự vẽ/chụp. |
| Liftosaur, wger | AGPL | Chỉ xem ý tưởng (giáo trình, tăng tạ dần). Không chép. |
| gym-webapp (salah3x) | GPL | Chỉ xem cách quản lý gói + điểm danh. Không chép. |
| GrowFit | MIT | Quá sơ sài, không cần. |
| workouttracker (alexanderop) | Không có giấy phép | Không được chép. |

**Phần dùng lại nhiều nhất là chính app của mình**: khách hàng → hội viên, món → gói tập, màn thu tiền + QR ngân
hàng + ghi nợ + in bill, báo cáo, chốt ca, sao lưu file và đám mây, mã PIN. Phía chủ phòng tập chỉ cần thêm phần
"gói còn hạn tới ngày nào / còn mấy buổi" và điểm danh.

## 3. Thiết kế

### Một app, hai chế độ
Cùng đường link Sổ Bán Hàng. Lúc thiết lập chọn:
- "Phòng tập gym" (loại hình mới `gym`): giao diện chủ phòng tập.
- "Tôi là học viên": giao diện ghi tập, không có phần bán hàng, không cần PIN bán hàng.

Lợi: một chỗ phát hành, một chỗ cập nhật; phần khung (cài app, chạy không mạng, sao lưu) dùng chung.

### Dữ liệu mới (thêm `version(3)` trong `schema.ts`, không sửa version cũ)
Phía chủ phòng tập:
- `Product` thêm loại gói: `plan: { kind: 'days' | 'sessions' | 'pt', days?, sessions? }`.
- `Customer` (hội viên) thêm: ngày sinh, ảnh, mã thẻ.
- Bảng mới `memberships`: gói đã bán cho hội viên — hội viên, gói, đơn hàng, ngày bắt đầu, ngày hết hạn, số buổi
  còn, đang bảo lưu từ ngày nào.
- Bảng mới `checkIns`: hội viên, gói nào, giờ vào, PT nào (nếu là buổi PT).
- Bảng mới `trainers`: huấn luyện viên, tiền công mỗi buổi.

Phía học viên:
- `exercises` (bài tập, có sẵn danh sách tiếng Việt), `workouts` + các hiệp (kg, số lần), `programs` (giáo trình),
  `bodyMetrics` (cân nặng, mỡ, các vòng, ảnh).

Luật nghiệp vụ (phần lõi, có test): bán gói thì tạo `membership` trong cùng transaction với đơn; huỷ đơn thì huỷ gói;
gia hạn cộng nối tiếp ngày hết hạn cũ nếu còn hạn; bảo lưu dời ngày hết hạn; điểm danh gói theo buổi thì trừ 1 buổi,
huỷ điểm danh thì hoàn buổi.

### Gửi giáo trình từ phòng tập sang học viên
Đợt đầu **không cần máy chủ**: PT soạn giáo trình trên máy phòng tập → hiện mã QR / đường link → học viên quét là
giáo trình vào app của họ. Một chiều, không đồng bộ.

## 4. Chia đợt

1. **Hội viên và gói tập** (chủ phòng tập): loại hình gym, gói theo tháng/buổi, bán gói qua màn thu tiền có sẵn,
   trang hội viên (còn hạn tới ngày nào, còn mấy buổi), danh sách sắp/đã hết hạn, gia hạn, bảo lưu.
2. **Điểm danh**: màn điểm danh nhanh (tìm tên / quét thẻ QR bằng camera), cảnh báo hết hạn, in/chia sẻ thẻ hội
   viên có mã QR, báo cáo lượt tập.
3. **Huấn luyện viên (PT)**: gói PT, ghi buổi dạy, bảng tiền công PT cuối tháng.
4. **App học viên – ghi tập**: chép từ Repstack (ghi hiệp, đồng hồ nghỉ, lần trước, kỷ lục, lịch), danh sách bài
   tập tiếng Việt, giáo trình mẫu (người mới 3 buổi/tuần, Ngực-Lưng-Chân, Đẩy-Kéo-Chân).
5. **App học viên – chỉ số cơ thể**: cân nặng, mỡ, các vòng, biểu đồ, ảnh trước/sau.
6. **Giáo trình qua QR/link**: ai cũng gửi được (PT, bạn bè), học viên bấm nhận mới vào app. Học viên tự chia sẻ
   tiến độ (ảnh/file) nếu muốn. Không có nối hai chiều (đã chốt).

Mỗi đợt: Opus viết đề bài → Hydrogen viết code (`xhigh` cho phần dữ liệu, gói, điểm danh) → Opus đọc từng dòng phần
lõi, chạy test + build, mở app ở khổ điện thoại.

## 5. Rủi ro

- Thêm `version(3)` vào database: các tiệm đang bán thật không được mất dữ liệu → test nâng cấp từ bản 2, file sao
  lưu cũ phải khôi phục được.
- Ảnh bài tập: chưa rõ quyền → đợt đầu chỉ có tên + mô tả tiếng Việt.
- Hội viên đông (vài trăm người) + điểm danh giờ cao điểm: màn điểm danh phải tìm nhanh, nút lớn.

## 6. Đã chốt (chủ dự án, 19/11/2026)

1. **App học viên miễn phí, phổ biến rộng**, không gắn với phòng tập nào: là app tập gym / thể dục cá nhân. Ai cũng
   dùng được, không cần là hội viên.
2. **Mỗi phòng tập tự đặt giá gói của mình**, giá có thể khác nhau theo **cấp độ học viên** (ví dụ Thường, Sinh
   viên, VIP) do phòng tập tự đặt tên.
3. **Làm phía chủ phòng tập trước** (đợt 1–3).
4. **Không nối hai chiều.** Dữ liệu của học viên là của riêng học viên; phòng tập/PT chỉ xem được khi học viên tự
   chia sẻ (ví dụ gửi ảnh/file tiến độ). Bỏ đợt 7. Đợt 6 đổi thành: PT/bạn bè gửi giáo trình bằng QR/link, học viên
   bấm nhận mới vào (vẫn một chiều, học viên quyết định).

Chưa chốt (để mặc định, đổi sau được): phòng tập dùng giá như các tiệm khác (bán miễn phí, đám mây 25.000đ/tháng);
bảo lưu không giới hạn số ngày; "sắp hết hạn" = còn ≤ 7 ngày.

## 7. Đặc tả đợt 1: Hội viên và gói tập

### Dữ liệu (`src/db/schema.ts`)
- `BusinessType` thêm `'gym'`. `BUSINESS_LABELS.gym = 'Phòng tập gym'`.
  `MODULE_PRESETS.gym = { tables: false, callNumber: false, modifiers: false, stock: true, barcode: false, debt: true }`.
- `Settings.memberLevels?: string[]`: tên các cấp độ học viên. Không có / rỗng = không chia cấp.
- `Product.plan?: { months: number; sessions?: number; levelPrices?: Record<string, number> }`. Có `plan` = món này là
  gói tập. `months` ≥ 1: thời hạn tính theo tháng lịch. `sessions` có = gói theo buổi (dùng tối đa N buổi trong thời
  hạn). `levelPrices[tênCấp]` = giá cho cấp đó; không có thì dùng `price`. Gói tập luôn `trackStock: false`.
- `Customer` thêm `level?: string`, `birthday?: string` (`YYYY-MM-DD`).
- Bảng mới `memberships` (version 3, `SCHEMA_VERSION = 3`, index `'id, customerId, orderId, endDay'`):
  ```ts
  export interface Membership extends Base {
    customerId: string;
    productId: string;
    orderId: string;
    /** Tên gói chụp lúc bán, ví dụ "Gói 3 tháng · Sinh viên" */
    name: string;
    /** Ngày bắt đầu và ngày cuối cùng còn tập được (tính cả ngày này), YYYY-MM-DD */
    startDay: string;
    endDay: string;
    /** Có = gói theo buổi */
    sessionsTotal?: number;
    sessionsUsed: number;
    /** Đang bảo lưu từ ngày này */
    pausedFrom?: string;
    pausedDays: number;
    cancelledAt?: number;
  }
  ```
- `TABLE_NAMES` thêm `'memberships'`. File sao lưu cũ (không có bảng này) vẫn khôi phục được.

### Luật (`src/domain/membership.ts`, hàm thuần + test)
- `addMonths(day, n)`: cộng tháng lịch, ngày lớn hơn số ngày của tháng đích thì lấy ngày cuối tháng
  (31/01 + 1 tháng = 28/02 hoặc 29/02).
- `planEndDay(startDay, months)` = `addMonths(startDay, months)` lùi 1 ngày. Ví dụ 19/11/2026 + 1 tháng → 18/12/2026.
- `renewalStart(memberships, newPlanHasSessions, today)`: gói **theo tháng** (không `sessions`) nối tiếp: nếu hội
  viên còn gói theo tháng chưa huỷ có `endDay ≥ today` thì bắt đầu từ ngày sau `endDay` lớn nhất; không thì từ
  `today`. Gói **theo buổi** luôn bắt đầu `today`.
- `membershipStatus(m, today)`: `'cancelled'` (có `cancelledAt`) → `'paused'` (có `pausedFrom`) → `'upcoming'`
  (`startDay > today`) → `'expired'` (`endDay < today` hoặc đã dùng hết buổi) → `'expiring'` (còn ≤ 7 ngày, hoặc
  còn ≤ 2 buổi) → `'active'`.
- `daysLeft(m, today)`: số ngày còn lại tính cả hôm nay (hết hạn = 0). Đang bảo lưu: tính từ `pausedFrom`.
- `memberSummary(memberships, today)`: trạng thái "tốt nhất" của hội viên để hiện trong danh sách (ưu tiên
  active > expiring > paused > upcoming > expired > chưa có gói), kèm gói đang dùng.
- Bảo lưu: `pause` đặt `pausedFrom = today` (chỉ khi đang active/expiring). `resume`: số ngày nghỉ =
  `today − pausedFrom` (ngày); `endDay` cộng thêm đúng số đó, `pausedDays` cộng dồn, xoá `pausedFrom`. Bảo lưu và
  tiếp tục cùng ngày thì không cộng ngày nào.

### Bán gói (`src/domain/order.ts`)
- `payOrder`: thêm `db.memberships` vào transaction. Với mỗi dòng có `product.plan`: đơn **phải có khách**, không
  có → báo lỗi "Gói tập cần chọn hội viên" (huỷ cả transaction). Mỗi dòng tạo **một** membership: `months × qty`
  tháng, `sessions × qty` buổi, `startDay` theo `renewalStart` (tính cả các gói vừa tạo trong cùng đơn), `name` = tên
  dòng đơn. Đơn chờ (lưu đơn) không tạo gói.
- `cancelOrder`: đơn đã thanh toán bị huỷ thì mọi membership có `orderId` đó được đặt `cancelledAt`.
- Không sửa luật trạng thái đơn trong `orderState.ts`.

### Giao diện (chỉ khi `businessType === 'gym'`, loại hình khác giữ nguyên)
- **Thiết lập tiệm**: thêm lựa chọn "Phòng tập gym" (mô tả: "Hội viên, gói tháng, gói buổi, bán thêm nước, whey").
  Dữ liệu mẫu: nhóm "Gói tập" (Gói 1 tháng 300.000, Gói 3 tháng 800.000, Gói 6 tháng 1.500.000, Gói 12 tháng
  2.800.000, Gói 12 buổi trong 2 tháng 250.000), nhóm "Đồ uống" (Nước suối 10.000, Nước điện giải 15.000, Whey 1 lần
  25.000); cấp độ Thường / Sinh viên / VIP; giá Sinh viên thấp hơn ~15%, VIP cao hơn ~30% (làm tròn nghìn).
- **Bán hàng**: bấm vào gói tập mà phòng có chia cấp → hộp chọn cấp độ (nút lớn, mỗi nút ghi tên cấp + giá), mặc
  định chọn cấp của hội viên đang gắn vào đơn. Dòng đơn: tên `"<tên gói> · <cấp>"`, giá = giá cấp đó. Thanh toán đơn
  có gói mà chưa chọn hội viên → báo "Chọn hội viên cho gói tập" và mở ô chọn khách, không thanh toán.
- **Hội viên** (trang khách hàng đổi chữ thành "Hội viên" ở menu, tiêu đề, nút): mỗi dòng có chip trạng thái (Còn
  hạn / Sắp hết / Hết hạn / Bảo lưu / Chưa có gói) và "đến dd/mm" hoặc "còn N buổi". Lọc: Tất cả / Còn hạn / Sắp
  hết / Hết hạn. Sắp xếp mặc định: sắp hết lên đầu.
- **Chi tiết hội viên**: số điện thoại (bấm để gọi), cấp độ, ngày sinh; gói đang dùng (tên, từ ngày → đến ngày, còn
  N ngày / còn N buổi); lịch sử các gói. Nút: **Gia hạn** (về màn bán hàng, đơn mới đã gắn hội viên này), **Bảo
  lưu** / **Tiếp tục tập** (hỏi bằng `confirmDialog`). Sửa được cấp độ, ngày sinh.
- **Sửa món**: công tắc "Đây là gói tập" → ô số tháng, ô số buổi (để trống = không giới hạn buổi), mỗi cấp độ một
  ô giá (để trống = giá chung).
- **Cài đặt**: mục "Cấp độ học viên": thêm / đổi tên / xoá. Đổi tên thì cập nhật `levelPrices` của các gói và
  `level` của hội viên.
- **Màn bán hàng**: dải nhỏ "N hội viên sắp hết hạn" (khi N > 0), bấm vào mở danh sách Hội viên lọc Sắp hết.

## 9. Đặc tả đợt 2: Quầy lễ tân, vé ngày, điểm danh tuỳ chọn (chủ dự án yêu cầu 19/11/2026)

Thực tế các phòng gym:
- **Nhiều phòng không điểm danh.** Vào ngày 10 tháng này thì ngày 10 tháng sau đóng tiếp: gói tháng **tự hết ngày
  theo lịch** (đã có ở đợt 1, không cần điểm danh). App chỉ cần nhắc đúng **ngày đóng tiền tiếp**.
- **Có hội viên đóng theo ngày**: mỗi lần tới tập đóng tiền một lần (vé ngày).
- Lễ tân cần: **tìm hội viên → thấy ngay tình trạng → thu tiền → lưu**, ít bước.

### Dữ liệu (version 4, `SCHEMA_VERSION = 4`)
- `ProductPlan.days?: number`: gói tính theo **ngày** (vé ngày = `days: 1`, `months: 0`). Có `days` thì bỏ qua
  `months`: `endDay = startDay + days × qty − 1`. Gói ngày **luôn bắt đầu hôm nay** (không nối tiếp), không ảnh hưởng
  `renewalStart` của gói tháng (gói tháng chỉ nối tiếp gói tháng).
- `Settings.gymCheckIn?: boolean`: phòng có điểm danh hay không. Không có = **tắt**.
- Bảng mới `checkIns` (index `'id, customerId, membershipId, dayKey, at'`):
  ```ts
  export interface CheckIn extends Base {
    customerId: string;
    /** Gói dùng cho lượt này; không có = vào không theo gói (cho vào dù hết hạn) */
    membershipId?: string;
    /** Lượt này có trừ 1 buổi của gói buổi không */
    usedSession: boolean;
    dayKey: string;
    at: number;
  }
  ```
- `TABLE_NAMES` thêm `'checkIns'`. File sao lưu version 2, 3 vẫn khôi phục được.

### Luật (`src/domain/membership.ts` hoặc `src/domain/checkin.ts`, có test)
- Bán gói ngày cho **hội viên** → tạo membership như gói khác (để có lịch sử những ngày đã tập) **và** tự tạo một
  `checkIn` hôm nay gắn gói đó (`usedSession: false`), cùng transaction với đơn. Bán vé ngày **không** gắn hội viên
  (khách vãng lai) → chỉ là đơn bán bình thường, không tạo gì thêm, **không** báo lỗi "cần chọn hội viên".
  (Gói tháng / gói buổi vẫn bắt buộc có hội viên như đợt 1.)
- `checkIn(customerId, today)`: chọn gói để dùng: ưu tiên gói **buổi** còn hạn còn buổi (trừ 1 buổi:
  `sessionsUsed + 1`, `usedSession: true`), không có thì gói tháng/ngày còn hạn (không trừ gì). Không có gói nào
  dùng được (hết hạn, bảo lưu, chưa có) → ném lỗi có mã để giao diện hỏi "Vẫn cho vào?"; nếu lễ tân đồng ý →
  `checkIn(..., { force: true })` tạo lượt không có `membershipId`.
- Điểm danh lần 2 trong cùng ngày bằng gói buổi → ném lỗi có mã "đã điểm danh hôm nay" để giao diện hỏi lại trước
  khi trừ thêm buổi.
- `undoCheckIn(id)`: chỉ trong ngày; xoá mềm lượt đó, nếu đã trừ buổi thì hoàn lại 1 buổi. Tất cả trong transaction.
- Huỷ đơn bán vé ngày → huỷ membership (đã có) và xoá mềm `checkIn` tạo kèm đơn đó.
- `nextPaymentDay(summary)`: ngày đóng tiền tiếp = ngày sau hạn cuối chuỗi gói tháng (ví dụ gói 10/11 → 09/12 thì
  đóng tiếp 10/12).

### Giao diện (chỉ gym)
- **Màn Lễ tân** (mới, nút đầu tiên trên thanh dưới khi là gym, đường dẫn `#/le-tan`; màn Bán hàng vẫn còn để bán
  nước, dụng cụ):
  - Ô tìm lớn (tên / số điện thoại, không dấu vẫn tìm được) + nút **Quét thẻ** (dùng camera như quét mã vạch có sẵn).
  - Chưa gõ gì: danh sách "Hôm nay đã vào" (khi bật điểm danh hoặc có vé ngày) và "Sắp đến ngày đóng tiền".
  - Chọn một hội viên → thẻ lớn: tên, số điện thoại, cấp độ, **chip trạng thái**, "Đóng tiền tiếp: 10/12" hoặc
    "Còn 5 buổi", nợ (nếu có). Các nút lớn:
    - **Thu vé ngày** (khi phòng có món gói ngày): chọn giá theo cấp (mặc định cấp hội viên), chọn Tiền mặt /
      Chuyển khoản (hiện QR như màn thu tiền hiện có) → bấm **Đã thu** → lưu đơn + gói ngày + lượt vào. Một màn,
      không qua giỏ hàng.
    - **Đóng tiền tháng / Gia hạn**: chọn gói (danh sách gói tháng, gói buổi) → chọn cấp → cách trả → **Đã thu**.
      Cùng một màn thu tiền gọn như trên (dùng chung).
    - **Điểm danh** (chỉ khi bật điểm danh, hoặc hội viên có gói buổi): bấm một lần là xong, báo "Đã điểm danh ·
      còn N buổi". Hết hạn → hỏi "Hội viên đã hết hạn. Vẫn cho vào?" kèm nút nhanh "Thu vé ngày".
    - **Xem chi tiết** → trang chi tiết hội viên hiện có.
  - Không tìm thấy → nút "Thêm hội viên '<chữ đã gõ>'" (tên, số điện thoại, cấp độ) rồi quay lại thẻ hội viên đó.
  - Thu tiền xong có nút In / Chia sẻ bill như hiện có.
- **Thẻ hội viên**: ở chi tiết hội viên, nút "Thẻ hội viên" → ảnh thẻ (tên phòng, tên hội viên, mã QR chứa
  `SBH-HV:<id hội viên>`) để chia sẻ qua Zalo / in. Quét thẻ ở màn Lễ tân mở đúng hội viên đó.
- **Cài đặt** (gym): công tắc "Điểm danh khi hội viên tới" (mặc định tắt) kèm dòng giải thích: "Tắt: gói tháng tự
  hết theo ngày, không cần điểm danh. Gói buổi vẫn cần điểm danh để trừ buổi."
- **Danh sách / chi tiết hội viên**: thay "đến dd/mm" bằng "Đóng tiếp dd/mm" cho gói tháng; chi tiết hội viên hiện
  hạn cuối chuỗi (đã gia hạn trước) và "Lịch sử tới tập" (các lượt vào, mới nhất trên).
- Bán gói có cấp độ cho hội viên chưa có cấp → tự ghi cấp đó vào hồ sơ hội viên.
- Dữ liệu mẫu gym thêm "Vé tập 1 ngày" 30.000 (Sinh viên 25.000, VIP 40.000).
- **Báo cáo** (gym): "Lượt tập hôm nay", "Vé ngày bán được" trong báo cáo ngày.

## 10. Đặc tả đợt 3: Huấn luyện viên (PT) (chủ dự án chốt thứ tự 19/11/2026)

### Dữ liệu (version 5, `SCHEMA_VERSION = 5`)
- Bảng mới `trainers` (index `'id'`):
  ```ts
  export interface Trainer extends Base {
    name: string;
    phone: string;
    /** Tiền công mỗi buổi dạy, VND nguyên */
    sessionFee: number;
    /** false = nghỉ làm (ẩn khỏi danh sách chọn, vẫn giữ lịch sử) */
    active: boolean;
  }
  ```
- `ProductPlan.pt?: boolean`: gói PT (bắt buộc có `sessions`). Membership chụp lại `pt?: boolean` và
  `trainerId?: string` (PT phụ trách, chọn lúc bán, đổi được sau).
- `CheckIn.trainerId?: string`, `CheckIn.trainerFee?: number` (chụp tiền công lúc ghi buổi, đổi giá sau không làm
  sai tháng cũ).
- `TABLE_NAMES` thêm `'trainers'`. File sao lưu version 2–4 vẫn khôi phục được.

### Luật (có test)
- Điểm danh vào phòng (`checkIn`) **không** dùng gói PT (bỏ qua `pt` khi chọn gói).
- `recordPtSession(customerId, trainerId, today)`: dùng gói PT còn hạn còn buổi (ưu tiên hết hạn sớm nhất), trừ 1
  buổi, tạo `checkIn` có `trainerId`, `trainerFee = trainer.sessionFee`, `usedSession: true`. Không có gói PT dùng
  được → lỗi mã `'no-pt-plan'`. Đã ghi buổi PT cho hội viên đó hôm nay → lỗi mã `'already-today'` (giao diện hỏi lại,
  `force` cho ghi tiếp). `undoCheckIn` đã có dùng được cho buổi PT (hoàn buổi).
- Bán gói PT: membership có `pt: true`, `trainerId` = PT đã chọn (không bắt buộc).
- `trainerMonthReport(month)`: mỗi PT: số buổi, tổng tiền công (cộng `trainerFee` của các lượt chưa xoá trong
  tháng), danh sách buổi (ngày, hội viên). Tiền công đã trả trong tháng = các khoản chi có `trainerId` (xem dưới).
- `CashEntry.trainerId?: string`, `CashEntry.payMonth?: string` (`YYYY-MM`): đánh dấu khoản chi là trả tiền công PT.
  "Còn phải trả" = tổng tiền công − đã trả.

### Giao diện (chỉ gym)
- **Trang Huấn luyện viên** (mục trong Thêm, `#/pt`): danh sách PT (tên, số buổi tháng này, tiền công tháng này);
  thêm / sửa (tên, số điện thoại, tiền công mỗi buổi, đang làm / nghỉ). Chọn tháng (Tháng này / Tháng trước).
  Chi tiết PT: các buổi dạy trong tháng (ngày giờ, hội viên), tổng tiền công, đã trả, còn phải trả; nút
  **Trả tiền công** → nhập số tiền (mặc định = còn phải trả), chọn Lấy từ két / Chủ trả ngoài → tạo khoản chi loại
  "Lương nhân viên", ghi chú "Tiền công PT <tên> tháng MM/YYYY", có `trainerId`, `payMonth`.
- **Sửa món**: gói theo buổi có thêm công tắc "Gói PT (có huấn luyện viên kèm)".
- **Bán gói PT** (màn Lễ tân và màn Bán hàng): chọn PT phụ trách (danh sách PT đang làm, có "Chưa chọn").
- **Màn Lễ tân**: hội viên có gói PT còn hạn → dòng "Gói PT: còn N buổi · PT <tên>" và nút **Ghi buổi PT** → chọn PT
  (mặc định PT phụ trách) → ghi; báo "Đã ghi buổi PT · còn N buổi". Danh sách "Hôm nay đã vào" ghi rõ "Buổi PT · <tên
  PT>".
- **Chi tiết hội viên**: gói PT hiện PT phụ trách, đổi được; lịch sử tới tập ghi tên PT với buổi PT.
- **Báo cáo tháng** (gym): phần "Tiền công PT": từng PT, số buổi, tiền công; ảnh báo cáo tháng có phần này.
- Dữ liệu mẫu gym: PT "Thầy Hùng" 100.000/buổi, "Cô Mai" 120.000/buổi; gói "Gói PT 12 buổi" 2.400.000 (12 buổi
  trong 2 tháng, `pt: true`).

## 8. Đặc tả đợt 1b: Chốt ca, chốt tháng, chi phí (chủ dự án yêu cầu 19/11/2026)

Áp dụng cho **mọi loại hình** (tiệm nào cũng cần), không riêng gym. Làm sau TASK-032 (cùng sửa `schema.ts`).

Đã có sẵn, giữ nguyên: chốt ca đếm két (`src/domain/shift.ts`, `ShiftPage`), ghi thu/chi (`CashPage`), báo cáo
theo ngày / tháng (`ReportsPage`), bán nước và dụng cụ tập như món thường (có quản lý kho).

### Dữ liệu (trường không nằm trong index → **không** cần version mới)
- `CashEntry.category?: string`: loại chi/thu. Bản ghi cũ không có = "Khác".
- `CashEntry.paidFrom?: 'drawer' | 'outside'`: chi bằng tiền trong két hay chủ trả ngoài (chuyển khoản tiền
  điện...). Không có = `'drawer'`. Chỉ `'drawer'` mới tính vào "tiền phải có trong két" khi chốt ca.
- `Settings.expenseCategories?: string[]`: danh sách loại chi. Không có = mặc định: Tiền điện, Tiền nước, Mặt bằng,
  Lương nhân viên, Nhập hàng, Internet, Sửa chữa, Khác. Gym thêm "Sửa máy tập" (trong dữ liệu mẫu).
- `Shift.staffName?: string`: tên người trực ca, nhập khi mở ca (nhớ tên lần trước trên máy).

### Luật (hàm thuần, có test)
- `summarize` của ca: `cashOut` chỉ cộng khoản chi `paidFrom !== 'outside'`; bản ghi cũ không có trường vẫn tính
  như cũ (test: chốt ca cũ ra đúng số như trước).
- `monthReport(month)` (trong `src/domain/report.ts`): doanh thu theo **nhóm món** (ví dụ Gói tập, Đồ uống, Dụng cụ),
  tiền mặt / chuyển khoản / thu nợ, chi phí theo loại (gồm cả trong két và trả ngoài), **lãi gộp** (doanh thu − giá
  vốn), **lãi thực** = lãi gộp − tổng chi phí + thu khác. Đơn huỷ không tính.

### Giao diện
- **Ghi chi tiền**: chọn loại bằng nút (Tiền điện, Tiền nước...), số tiền, ghi chú; chọn "Lấy từ két" (mặc định) /
  "Chủ trả ngoài". Danh sách hiện loại chi. Cài đặt sửa được danh sách loại chi.
- **Mở ca**: ô "Người trực" (điền sẵn tên lần trước). **Chốt ca**: nút **Gửi báo cáo ca** → ảnh báo cáo (tên tiệm,
  người trực, giờ mở/chốt, bán tiền mặt, chuyển khoản, chi từ két theo loại, tiền phải có, tiền đếm được, chênh lệch)
  chia sẻ qua Zalo... dùng `src/printing/share.ts`. Xem lại ca cũ cũng gửi được.
- **Báo cáo tháng** (tab Tháng này / Tháng trước): thêm phần "Doanh thu theo nhóm", "Chi phí theo loại", "Lãi
  thực"; nút **Gửi báo cáo tháng** → ảnh tóm tắt để gửi chủ.
- Gym: dữ liệu mẫu thêm nhóm "Dụng cụ" (Găng tay tập 120.000, Đai lưng 250.000, Khăn tập 40.000, Bình nước 60.000,
  có quản lý kho).
