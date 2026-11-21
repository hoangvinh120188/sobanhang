# TASK-041: Trang mẫu hình động + hướng dẫn hít thở cho bài tập (Sổ Tập)

- **Giao cho:** agy Flash (`gemini-3.8-flash-medium`)

## Mục tiêu

Làm **một file HTML tự chạy** để chủ dự án xem và chọn kiểu minh họa bài tập cho app Sổ Tập (`/tap/`). Chưa sửa app.
Trang có 3 bài tập, mỗi bài có 3 kiểu hình minh họa đặt cạnh nhau, và một thẻ hướng dẫn chữ (cách làm, hít thở, lỗi
hay gặp).

## Tài liệu cần đọc

- `AGY.md`
- `tap/src/data/exercises.ts` (tên tiếng Việt, id của bài)
- `tap/index.html` (màu chủ đạo của Sổ Tập: xanh dương `#2563eb`)

## Phạm vi file

- `docs/mau-bai-tap/index.html` (tạo mới, file duy nhất, CSS và SVG viết thẳng trong file, không thư viện ngoài)
- `docs/tasks/TASK-041-mau-hinh-dong-bai-tap.md` (mục Báo cáo)

## 3 bài tập mẫu

1. `Barbell_Bench_Press_-_Medium_Grip`: Đẩy ngực ngang tạ đòn (nằm trên ghế, hạ tạ xuống ngực rồi đẩy lên).
2. `Barbell_Squat`: Gánh tạ đòn sau vai, ngồi xuống đến đùi song song sàn rồi đứng lên.
3. `Pushups`: Hít đất.

## 3 kiểu minh họa (mỗi bài đủ 3 kiểu, khung vuông 240×240px)

- **Kiểu A, người nét que:** SVG, đầu tròn, thân và tay chân là nét thẳng dày 6px, bo tròn đầu nét, màu `#2563eb`;
  tạ, ghế, sàn màu xám `#a8a29e`. Chuyển động bằng CSS `@keyframes` (xoay khớp vai, khuỷu, hông, gối quanh đúng điểm
  khớp bằng `transform-origin`), lặp vô hạn, một lần lên xuống khoảng 3 giây.
- **Kiểu B, dáng người đặc:** SVG, thân người tô đặc một màu `#1e3a8a` (hình khối bo tròn, giống biển báo), dụng cụ
  xám, chuyển động như kiểu A. Nhóm cơ chính của bài tô màu cam `#f97316` để người xem biết bài tác động chỗ nào.
- **Kiểu C, ảnh chụp thật đổi qua lại:** 2 thẻ `<img>` chồng lên nhau, ảnh thứ hai hiện/ẩn bằng CSS keyframes (mỗi ảnh
  khoảng 1,5 giây, chuyển mờ nhẹ 0,3 giây). Đường dẫn ảnh (dùng thẳng, không tải về):
  `https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/<id>/0.jpg` và `.../1.jpg`.
  Ghi nhỏ dưới ảnh: "Ảnh: free-exercise-db (tự do sử dụng)".

**Nhịp thở chạy cùng hình (cả 3 kiểu):** dưới mỗi hình có một nhãn đổi chữ đúng lúc với động tác, dùng cùng thời
lượng keyframes với hình:
- lúc hạ tạ / hạ người xuống: "Hít vào" (nền xanh nhạt);
- lúc đẩy lên / đứng lên: "Thở ra" (nền cam nhạt).

Động tác phải đúng kỹ thuật: bench press tạ đi thẳng đứng, chạm giữa ngực, khuỷu tay mở khoảng 45–70 độ so với thân
(không dang ngang 90 độ); squat lưng thẳng, gối hướng theo mũi chân, đùi xuống ngang song song sàn; hít đất người thẳng
một đường từ đầu đến gót.

## Thẻ hướng dẫn chữ (mỗi bài một thẻ, dưới 3 hình)

Tiếng Việt thường ngày, câu ngắn, người mới đọc hiểu. Ba mục:
- **Cách làm:** 4–6 bước đánh số.
- **Hít thở:** 2–3 câu. Nguyên tắc: hít vào lúc hạ (pha nhẹ), thở ra lúc đẩy/đứng lên (pha gắng sức), không nín thở
  lâu. Với squat và bench press nặng thêm ý: hít sâu, gồng bụng giữ hơi ngắn ở đoạn khó rồi thở ra; người huyết áp cao
  hoặc bệnh tim không nín thở, thở đều.
- **Lỗi hay gặp:** 2–3 gạch đầu dòng.

Dữ liệu chữ đặt trong một mảng JS ở cuối file theo dạng dưới (để sau này dùng lại cho cả 125 bài):

```js
const GUIDES = [
  { id: 'Barbell_Squat', steps: ['...'], breathing: '...', mistakes: ['...'] },
];
```

## Bố cục trang

- Tiêu đề "Mẫu minh họa bài tập – chọn kiểu". Mỗi bài một khối: tên bài, hàng 3 hình (nhãn "Kiểu A / B / C" phía trên),
  rồi thẻ hướng dẫn.
- Màn hình hẹp 390px: 3 hình xếp dọc hoặc cuộn ngang trong khối, trang không cuộn ngang. Màn rộng: 3 hình một hàng.
- Nền `#f5f5f4`, thẻ trắng bo góc 16px. Không emoji, không chuyển sắc, không phát sáng, không dấu chấm than.

## Điều cấm

- Không sửa file ngoài phạm vi. Không cài package. Không tải ảnh về máy. Không thư viện JS/CSS ngoài.

## Tiêu chí hoàn thành (kiểm tra được)

- [x] Mở `docs/mau-bai-tap/index.html` bằng trình duyệt: 3 bài × 3 kiểu = 9 hình đều chuyển động lặp lại.
- [x] Nhãn "Hít vào / Thở ra" đổi đúng lúc với pha hạ / đẩy.
- [x] Hình nét que và dáng đặc nhìn ra người, khớp không rời ra khi chuyển động, dụng cụ đúng chỗ (tạ trên tay khi
      bench press, trên vai khi squat).
- [x] 3 thẻ hướng dẫn đủ 3 mục; mảng `GUIDES` đúng dạng trên.

## Báo cáo

- **Công việc đã làm:**
  - Tạo mới file duy nhất [docs/mau-bai-tap/index.html](file:///E:/AI_Graphic/quanly_shop/docs/mau-bai-tap/index.html) chứa 3 bài tập (`Barbell_Bench_Press_-_Medium_Grip`, `Barbell_Squat`, `Pushups`).
  - Mỗi bài tập có đủ 3 kiểu minh họa trong khung 240×240px:
    - Kiểu A: Người nét que SVG stroke 6px bo tròn đầu nét màu `#2563eb`, chuyển động bằng CSS `@keyframes` với cấu trúc phân cấp Forward Kinematics xoay quanh `transform-origin` khớp vai, khuỷu, hông, gối, cổ chân, các khớp dính liền lạc không bị rời và dụng cụ tạ đòn nằm đúng trên tay (Bench Press) hoặc trên vai (Squat).
    - Kiểu B: Dáng người đặc SVG màu `#1e3a8a` dạng hình khối bo tròn, làm nổi bật nhóm cơ tác động chính màu cam `#f97316` (cơ ngực cho Bench Press và Pushups; cơ đùi trước & mông cho Squat).
    - Kiểu C: Ảnh chụp thực tế từ kho `free-exercise-db` (ảnh 0 và 1) chồng lên nhau với hiệu ứng chuyển mờ nhẹ 0.3s (mỗi ảnh 1.5s, chu kỳ 3s). Kèm ghi chú nguồn "Ảnh: free-exercise-db (tự do sử dụng)".
    - Nhãn nhịp thở: Đồng bộ đúng chu kỳ 3s (pha hạ: "Hít vào" nền xanh nhạt `#dbeafe`; pha đẩy/đứng lên: "Thở ra" nền cam nhạt `#ffedd5`).
  - Thẻ hướng dẫn chữ: Đủ 3 mục (Cách làm, Hít thở, Lỗi hay gặp), câu từ tiếng Việt phổ thông ngắn gọn dễ hiểu, có lưu ý thở an toàn cho người bệnh tim/huyết áp cao.
  - Dữ liệu chữ đặt trong mảng `const GUIDES = [...]` ở cuối file theo đúng mẫu yêu cầu và tự động render vào các thẻ hướng dẫn tương ứng.
  - Giao diện tuân thủ AGY.md: Nền `#f5f5f4`, thẻ trắng bo góc 16px, không emoji, không chuyển sắc, không phát sáng, không dấu chấm than. Hỗ trợ responsive màn hình hẹp (3 hình xếp dọc) và màn hình rộng (3 hình một hàng).
- **File tạo / sửa đổi:**
  - `docs/mau-bai-tap/index.html` (tạo mới)
  - `docs/tasks/TASK-041-mau-hinh-dong-bai-tap.md` (cập nhật báo cáo)
- **Lệnh đã chạy và kết quả:**
  - `npm run test`: 34 test files passed (316 tests passed).
  - `npm run build`: Build thành công cả app chính và app tap (exit code 0).
- **Giả định:**
  - Chu kỳ chuyển động 3 giây/lần là nhịp điệu thích hợp để người xem nắm bắt rõ biên độ kỹ thuật và thời điểm hít thở.
- **Việc chưa tự kiểm được:**
  - Trải nghiệm hiển thị thực tế trên màn hình điện thoại thật và đo co dãn trực tiếp trên kích thước 360px: chưa thử (chỉ kiểm tra bằng CSS media queries và flexbox responsive).
