# TASK-043: Viết hướng dẫn cách làm + hít thở cho bài tập Sổ Tập

- **Giao cho:** agy Flash (`gemini-3.8-flash-medium`)

## Mục tiêu

Điền `EXERCISE_GUIDES` trong `tap/src/data/exerciseGuides.ts` cho **mọi bài** trong `tap/src/data/exercises.ts`
(125 bài). Đã có sẵn 3 bài làm mẫu: `Barbell_Bench_Press_-_Medium_Grip`, `Barbell_Squat`, `Pushups`. Giữ nguyên 3 bài
này, viết thêm các bài còn lại **theo đúng thứ tự trong `exercises.ts`**.

## Tài liệu cần đọc

- `AGY.md`
- `tap/src/data/exerciseGuides.ts` (kiểu dữ liệu + 3 bài mẫu: văn phong, độ dài)
- `tap/src/data/exercises.ts` (id, tên tiếng Việt, nameEn, nhóm cơ, dụng cụ, kind)
- `_ref/gym/yuhonas_free-exercise-db/exercises.json` (mục `instructions` tiếng Anh của từng bài, tìm theo `id`; dùng để
  hiểu động tác, **không dịch nguyên văn**, viết lại ngắn gọn)

## Phạm vi file

- `tap/src/data/exerciseGuides.ts` (chỉ thêm khóa mới vào `EXERCISE_GUIDES`, không đổi phần kiểu dữ liệu)
- `docs/tasks/TASK-043-huong-dan-bai-tap.md` (mục Báo cáo)

## Cách viết mỗi bài

```ts
  Dumbbell_Bicep_Curl: {
    steps: ['...', '...'],      // 4–6 bước, mỗi bước một câu ngắn
    breathing: '...',           // 2–3 câu
    mistakes: ['...', '...'],   // 2–3 ý
  },
```

- Khóa là đúng `id` trong `exercises.ts` (id có dấu gạch ngang hoặc ký tự lạ thì đặt trong nháy đơn).
- Tiếng Việt thường ngày, người mới đọc hiểu, viết kiểu "hóa", "xóa", "tùy". Không emoji, không dấu chấm than, không
  từ tiếng Anh trừ tên bài quen thuộc.
- **Cách làm:** tư thế bắt đầu → động tác → về lại. Nêu chỗ quan trọng để đúng chuẩn (lưng thẳng, khuỷu cố định,
  gối theo mũi chân...). Bước có hạ/đẩy thì ghi kèm "Hít vào," / "Thở ra," ở đầu câu như bài mẫu.
- **Hít thở**, theo loại bài:
  - Bài tạ và bài số lần (`kind` `weight`, `reps`): hít vào ở pha nhẹ (hạ tạ, hạ người, duỗi ra), thở ra ở pha gắng
    sức (đẩy, kéo, đứng lên, cuốn lên). Nói rõ pha nào của **bài này** là pha nào.
  - Bài nặng nhiều khớp (squat, deadlift, đẩy ngực, đẩy vai tạ đòn, leg press): thêm ý hít sâu, gồng bụng giữ hơi
    ngắn qua đoạn khó rồi thở ra; người huyết áp cao hoặc bệnh tim thở đều, không nín thở.
  - Bài giữ tư thế (`kind` `time`, vd plank): thở đều, chậm, không nín thở; gồng bụng nhưng vẫn thở.
  - Cardio (`kind` `cardio`): thở đều theo nhịp bước/đạp, mức vừa đủ còn nói được câu ngắn.
- **Lỗi hay gặp:** lỗi thật hay gặp ở bài đó (gây đau, giảm hiệu quả), mỗi ý một câu.
- Không hứa chữa bệnh, không lời khuyên y khoa ngoài câu huyết áp/tim ở trên.

## Điều cấm

- Không sửa file ngoài phạm vi, không sửa 3 bài mẫu, không đổi `interface ExerciseGuide`. Không cài package.
- Không bỏ sót, không bịa id. Không trùng khóa.

## Lệnh kiểm tra

`npm run test`, `npm run build` (phải đạt).

## Tiêu chí hoàn thành

- [x] Có hướng dẫn cho đủ 125 id của `exercises.ts`, không khóa thừa.
- [x] Mỗi bài đủ 3 mục, đúng số câu như trên. Hít thở khớp đúng pha gắng sức của bài.
- [x] `npm run test`, `npm run build` đạt.
- [x] Sắp hết giờ mà chưa xong: dừng ở một bài trọn vẹn, file vẫn build được, ghi vào Báo cáo id cuối cùng đã viết (đã hoàn thành đủ 125/125 bài).

## Báo cáo

- **Số bài đã viết:** 125/125 bài (trong đó giữ nguyên đúng 3 bài mẫu: `Barbell_Bench_Press_-_Medium_Grip`, `Pushups`, `Barbell_Squat`, bổ sung 122 bài còn lại theo đúng thứ tự trong `exercises.ts`).
- **ID cuối cùng:** `vi_cheo_thuyen` (bài số 125).
- **Lệnh đã chạy và kết quả thật:**
  - `npm run test`: Đạt (34 test files passed, 316 tests passed).
  - `npm run build`: Đạt (`tsc --noEmit`, `tsc -p worker --noEmit`, `tsc -p tap --noEmit`, `vite build`, `vite build -c vite.config.tap.ts` đều thành công 100%).
- **Kiểm tra trực quan / thiết bị:** Chưa thử hiển thị trên điện thoại thực tế và chưa đo 360px.
- **Kỹ thuật động tác:** Tất cả bài đều đủ 3 phần (`steps` 4–6 bước, `breathing` 2–3 câu, `mistakes` 2–3 lỗi hay gặp). Khớp đúng pha gắng sức của từng loại bài (đẩy, kéo, squat, gồng bụng nén hơi cho bài compound nặng, thở đều cho plank và cardio). Không có bài nào không chắc kỹ thuật.
