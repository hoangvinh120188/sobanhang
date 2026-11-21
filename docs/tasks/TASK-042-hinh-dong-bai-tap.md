# TASK-042: Hình động bài tập (kiểu dáng người đặc) + màn "Cách tập" trong Sổ Tập

> **TẠM DỪNG (21/11/2026):** chủ dự án đổi sang hình vẽ minh họa chi tiết (người Việt, cơ tô màu), xem TASK-044. Không chạy task này.

- **Giao cho:** Gemini 4 Hydrogen (`gemini-4-hydrogen-xhigh`)

## Mục tiêu

Mỗi bài tập có sẵn trong Sổ Tập (`tap/`, 125 bài trong `tap/src/data/exercises.ts`) có một **hình người chuyển động**,
nhìn ngang, kiểu "dáng người đặc", kèm nhãn **Hít vào / Thở ra** đổi đúng lúc theo động tác, và một màn **Cách tập**
hiện hình động + hướng dẫn chữ. Mọi thứ là SVG vẽ bằng code, nằm trong app, chạy không cần mạng.

Trang mẫu đã duyệt kiểu: `docs/mau-bai-tap/index.html`, cột "Kiểu B". Giữ màu và cảm giác của cột đó, **nhưng không
làm theo cách xoay khớp bằng CSS** của trang mẫu: ở mẫu, tạ bench press nằm trên đầu và tay hít đất xuyên qua sàn.
Việc này phải làm bằng **động học ngược (IK)**: chỉ định vị trí tay, chân, hông, vai; code tính khớp khuỷu, gối.

## Tài liệu cần đọc

- `AGY.md`, `CLAUDE.md` (mục Giao diện)
- `docs/mau-bai-tap/index.html` (màu, nhãn hít thở)
- `tap/src/data/exercises.ts` (125 bài: id, nameEn, muscle, equipment, kind)
- `tap/src/data/exerciseGuides.ts` (kiểu `ExerciseGuide`, `EXERCISE_GUIDES`; task khác đang điền dần, **không sửa file
  này**, chỉ đọc. Bài chưa có khóa thì ẩn phần chữ)
- `tap/src/db.ts` (kiểu `Exercise`, có `custom`)
- `tap/src/pages/ExercisesPage.tsx`, `tap/src/components/WorkoutExerciseCard.tsx`,
  `tap/src/components/ExercisePickerSheet.tsx`, một sheet có sẵn (vd `WorkoutSummarySheet.tsx`) để làm theo kiểu sheet
- `tap/src/App.tsx` (định tuyến), `tap/src/index.css` (class chung)

## Phạm vi file

Tạo mới:
- `tap/src/anim/ik.ts` + `ik.test.ts`: hàm thuần IK hai đoạn.
- `tap/src/anim/patterns.ts`: các kiểu chuyển động gốc.
- `tap/src/anim/exerciseAnim.ts` + `exerciseAnim.test.ts`: gắn 125 bài vào kiểu chuyển động.
- `tap/src/components/ExerciseAnimation.tsx`: thành phần vẽ SVG + nhãn hít thở.
- `tap/src/components/ExerciseGuideSheet.tsx`: sheet "Cách tập".
- `tap/src/pages/AnimPreviewPage.tsx`: trang kiểm tra (xem dưới).

Sửa:
- `tap/src/pages/ExercisesPage.tsx`, `tap/src/components/WorkoutExerciseCard.tsx`,
  `tap/src/components/ExercisePickerSheet.tsx`, `tap/src/App.tsx` (thêm 1 route)
- `docs/tasks/TASK-042-hinh-dong-bai-tap.md` (mục Báo cáo)

## Yêu cầu chi tiết

### 1. IK (`ik.ts`, thuần, có test)

- `solveTwoBone(root, target, len1, len2, bend: 1 | -1)` → vị trí khớp giữa. Nếu target xa hơn `len1+len2` thì duỗi
  thẳng hướng về target; nếu gần hơn `|len1-len2|` thì kẹp lại. `bend` chọn phía gập (gối gập ra trước, khuỷu gập ra
  sau/xuống tùy bài).
- Test: độ dài hai đoạn luôn giữ đúng (sai số < 0.01); điểm cuối trùng target khi với tới được; trường hợp quá xa,
  quá gần; `bend` đổi phía khớp.

### 2. Người và khung hình

- viewBox `0 0 240 240`, sàn ở y = 212. Tỉ lệ người cố định (đặt hằng số): đầu, cổ, thân (vai → hông), cánh tay trên,
  cẳng tay, đùi, cẳng chân, bàn chân. Người cao khoảng 170 đơn vị khi đứng.
- Vẽ bằng nét dày bo tròn (`stroke-linecap: round`) như mẫu: thân 16, đùi 15, cẳng chân 13, tay 12, đầu tròn r = 12.
  Màu người `#1e3a8a`. Chi phía xa (tay/chân bên kia) vẽ trước, màu nhạt hơn `#3b5bb5`, để thấy có hai tay hai chân.
- **Nhóm cơ chính tô cam `#f97316`** theo `muscle` của bài: Ngực → nửa trên thân phía trước (vẽ thêm một đoạn ngắn
  ở ngực), Lưng → thân, Vai → khớp vai (hình tròn r = 9 tại vai), Tay trước / Tay sau → cánh tay trên, Chân / Mông →
  đùi (Mông thêm hình tròn tại hông), Bụng → nửa dưới thân, Bắp chân → cẳng chân. Toàn thân, Tim mạch: không tô.
- Dụng cụ màu xám `#a8a29e` (chỗ đậm `#78716c`): ghế phẳng, ghế dốc, thanh tạ đòn (nhìn ngang là đĩa tròn r = 17 ở
  tay), tạ đơn (đĩa nhỏ r = 9), cáp (dây mảnh nối tay tới ròng rọc ở mép khung), máy (ghế + tay đòn đơn giản), xà
  đơn, thảm. Tạ **luôn gắn ở bàn tay** (tạ đòn khi squat: gắn trên vai).
- Không bao giờ để tay, chân, tạ thấp hơn sàn y = 212 (trừ độ dày nét). Người không trôi khỏi khung.

### 3. Kiểu chuyển động gốc (`patterns.ts`)

Mỗi kiểu là dữ liệu, không phải code vẽ riêng:
- `start` và `end`: vị trí khung cho các điểm điều khiển (hông, vai, đầu, bàn tay trái/phải, bàn chân trái/phải,
  có thể có vị trí ghế, dụng cụ). Khớp khuỷu, gối tính bằng IK.
- `exertion: 'toEnd' | 'toStart'`: nửa nào là gắng sức (thở ra). Ví dụ bench press: `start` tạ trên cao, `end` tạ
  chạm ngực, gắng sức là `toStart`. Cuốn tạ tay: `start` tay duỗi, `end` tạ lên vai, gắng sức là `toEnd`.
- `mode: 'rep' | 'hold' | 'loop'`: `rep` lên xuống; `hold` (plank, giữ tư thế) đứng yên, chỉ "thở" nhẹ (thân phồng
  xẹp 1–2 đơn vị); `loop` (chạy, đạp xe, nhảy dây) chuyển động vòng đều.
- `props`: dụng cụ cần vẽ.

Cần đủ để phủ 125 bài, gợi ý (tự tách hoặc gộp nếu hợp lý, ghi vào Báo cáo):
đẩy ngực nằm (phẳng / dốc lên / dốc xuống), ép ngực (fly), hít đất, nhúng xà kép (dips), đẩy vai qua đầu (đứng/ngồi),
nâng tạ ngang vai (lateral raise), nâng tạ trước mặt, kéo xà (pull-up), kéo cáp xuống (pulldown), chèo tạ cúi người
(bent-over row), chèo cáp ngồi, deadlift / gập hông (RDL, good morning), squat (gánh sau / ôm trước / goblet), lunge,
đạp đùi máy (leg press), duỗi đùi máy, cuốn đùi máy, đẩy hông (hip thrust / glute bridge), nhón bắp chân, cuốn tạ tay
(biceps curl các kiểu), duỗi tay sau (overhead / nằm / cáp đẩy xuống), gập bụng (crunch), nâng chân, plank, chạy bộ,
đạp xe, nhảy dây, kéo tạ lên vai/toàn thân (nếu có trong danh sách).

**Đúng kỹ thuật là yêu cầu chính**: bench press tạ đi thẳng đứng, chạm giữa ngực, tạ ở trên vai khi duỗi; squat lưng
thẳng, nghiêng thân vừa phải (không gập gần nằm ngang), gối không đi quá xa mũi chân, đùi xuống ngang song song sàn;
hít đất người thẳng một đường đầu đến gót, bàn tay và mũi chân cố định trên sàn, chỉ khuỷu và vai chuyển động; deadlift
lưng thẳng, tạ sát chân; cuốn tạ khuỷu đứng yên bên hông.

### 4. Gắn bài (`exerciseAnim.ts`)

- `getExerciseAnim(exerciseId: string)` → `{ pattern, props, highlight }` hoặc `null`. Gắn theo id (bảng 125 dòng
  viết tay, dựa vào `nameEn` để chọn kiểu). Bài tự tạo (`custom`) hoặc id lạ → `null`.
- Test: **mọi id trong `EXERCISES` đều có hình** (không `null`); id lạ → `null`; mỗi pattern dùng ít nhất một lần.

### 5. Thành phần `ExerciseAnimation`

- Props: `exerciseId`, `size?` (mặc định full chiều rộng, tối đa 280px, vuông).
- Chạy bằng `requestAnimationFrame`, một lần lên xuống 3 giây, chuyển động mượt (ease in-out). Dừng khi thành phần
  ẩn/bị gỡ. `prefers-reduced-motion`: đứng yên ở tư thế `end`, nhãn ghi hai dòng thay vì đổi chữ.
- Nhãn dưới hình, đổi theo đúng nửa chu kỳ: nửa gắng sức "Thở ra" (nền `#ffedd5`, chữ `#9a3412`), nửa còn lại
  "Hít vào" (nền `#dbeafe`, chữ `#1e40af`). `hold` và `loop`: "Thở đều" (nền `stone-100`).
- `null` → không vẽ gì (sheet tự ẩn khung hình).

### 6. Sheet "Cách tập" (`ExerciseGuideSheet`)

- Mở từ: bấm vào một dòng bài trong `ExercisesPage`; nút nhỏ "Cách tập" (cao ≥ 44px vùng bấm, biểu tượng hoặc chữ)
  cạnh tên bài trong `WorkoutExerciseCard`; nút "i" nhỏ ở mỗi dòng trong `ExercisePickerSheet` (bấm dòng vẫn chọn bài
  như cũ, chỉ bấm nút "i" mới mở sheet).
- Nội dung từ trên xuống: tên bài, dòng nhỏ "nhóm cơ · dụng cụ"; hình động; ba mục chữ từ `EXERCISE_GUIDES[id]`:
  **Cách làm** (danh sách số), **Hít thở** (đoạn văn, đặt trong khung nền xanh nhạt cho nổi), **Lỗi hay gặp** (gạch
  đầu dòng). Không có hướng dẫn → dòng "Chưa có hướng dẫn cho bài này." Bài tự tạo không có hình → không có khung hình.
- Theo kiểu sheet có sẵn của app, nút Đóng, cuộn được khi dài, rộng 360px không cuộn ngang.

### 7. Trang kiểm tra `#/xem-hinh`

- Route `xem-hinh` trong `App.tsx` (không thêm vào menu). Lưới hiện **cả 125 bài**, mỗi ô: tên bài + `ExerciseAnimation`
  nhỏ (160px) + tên pattern. Thêm một hàng nút "Dừng ở đầu / Dừng ở cuối / Chạy" để Claude chụp tư thế đầu và cuối.

## Điều cấm

- Không sửa `tap/src/data/exercises.ts`, `tap/src/data/exerciseGuides.ts`, `tap/src/db.ts`, file ngoài phạm vi.
- Không cài package, không thư viện hoạt hình. Không chạy `wrangler`, không triển khai, không commit.
- Chữ trên màn hình tiếng Việt thường ngày, không emoji, không dấu chấm than, không chuyển sắc.

## Lệnh kiểm tra

`npm run test`, `npm run build` (phải đạt cả hai).

## Tiêu chí hoàn thành

- [ ] Test IK và test "125 bài đều có hình" đạt; `npm run test`, `npm run build` đạt.
- [ ] `#/xem-hinh` hiện 125 hình chuyển động; ở tư thế đầu và cuối không có chi nào xuyên sàn, tạ luôn ở tay/vai.
- [ ] Nhãn Hít vào / Thở ra đúng nửa gắng sức của từng kiểu.
- [ ] Sheet "Cách tập" mở được từ 3 chỗ, bài tự tạo không lỗi.

## Báo cáo

<điền: đã làm gì, danh sách pattern và số bài mỗi pattern, file tạo/sửa, lệnh đã chạy và kết quả thật, chỗ chưa chắc
về kỹ thuật động tác, việc "chưa thử">
