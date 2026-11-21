# TASK-045: Vẽ thử bảng khung hình động (sprite sheet) cho 3 bài tập

> **NGƯNG (21/11/2026):** chủ dự án tạm ngưng phần hình ảnh bài tập, sẽ quyết sau. Không chạy.

- **Giao cho:** agy Flash (`gemini-3.8-flash-medium`), dùng **công cụ tạo ảnh**

## Mục tiêu

TASK-044 vẽ 2 tư thế thành 2 ảnh riêng nên người bị lệch chỗ giữa hai ảnh. Lần này vẽ **mỗi bài thành MỘT ảnh duy
nhất** chứa các khung hình liên tiếp của động tác (như bảng khung phim hoạt hình). Claude sẽ tự cắt và ghép thành ảnh
động. Chỉ vẽ ảnh, không làm trang HTML.

## Tài liệu cần đọc

- `AGY.md`
- `docs/tasks/TASK-044-mau-hinh-ve-bai-tap.md` (phong cách nhân vật đã duyệt: dùng y nguyên)

## Phạm vi file

- `docs/tasks/TASK-045-ve-khung-hinh-dong.md` (mục Báo cáo). Ảnh để nguyên chỗ công cụ lưu, ghi đường dẫn vào Báo cáo.

## Phong cách (giống TASK-044, chủ dự án đã duyệt)

Tranh vector kiểu sách hướng dẫn gym, nét viền mảnh, tô phẳng đổ bóng nhẹ, nền trắng trơn, không chữ, không số, không
khung viền, không đường kẻ chia ô. Nam người Việt 25–30 tuổi, tóc đen, áo ba lỗ xám, quần short đen, giày trắng. Nhóm
cơ đang tập tô cam đỏ **trên da** (không tô lên quần áo).

## Bảng khung hình: lưới 2×2, ảnh vuông

- 4 ô bằng nhau, đọc theo thứ tự: trên trái (1) → trên phải (2) → dưới trái (3) → dưới phải (4).
- Khung 1 là tư thế bắt đầu, khung 4 là tư thế cuối, khung 2 và 3 là hai tư thế ở giữa chia đều quãng chuyển động.
- **Quan trọng nhất:** như các khung của một đoạn phim quay bằng máy đặt cố định. Trong cả 4 ô: cùng góc nhìn ngang,
  cùng cỡ người, **ghế, sàn, bàn chân/bàn tay đang tựa cố định nằm đúng cùng một chỗ trong ô**. Chỉ phần đang chuyển
  động thay đổi.
- Mỗi ô có nhiều khoảng trắng quanh người (lề ≥ 8%), không chi tiết nào tràn sang ô bên cạnh.

Gợi ý câu lệnh tạo ảnh (tiếng Anh thường cho kết quả tốt hơn), tự chỉnh nếu cần:
"Animation sprite sheet, 2x2 grid of 4 sequential keyframes of the same Vietnamese man performing <động tác>, fixed
camera, identical side view, identical scale and position in every cell, stationary <ghế/sàn> at exactly the same place
in each cell, clean vector fitness illustration, thin dark outlines, flat colors with soft shading, white background,
no text, no numbers, no borders, no grid lines, working muscles highlighted in orange-red on skin."

## 3 bài

1. **Đẩy ngực tạ đòn:** khung 1 tay duỗi thẳng, tạ trên vai → khung 4 thanh tạ chạm giữa ngực. Người nằm yên trên ghế,
   chỉ tay và tạ chuyển động. Cơ ngực tô màu.
2. **Squat gánh tạ:** khung 1 đứng thẳng gánh tạ sau vai → khung 4 đùi song song sàn, lưng thẳng nghiêng vừa phải, gót
   chạm sàn. Bàn chân đứng yên một chỗ. Đùi trước và mông tô màu (trên da, không lên quần).
3. **Hít đất:** khung 1 tay duỗi, người thẳng → khung 4 ngực cách sàn khoảng một nắm tay, người vẫn thẳng. Bàn tay và
   mũi chân đứng yên một chỗ. Ngực và tay sau tô màu.

Thêm một lần thử cho bài **Hít đất** bằng lưới **3×3** (9 khung, khung 1 → 9) để so độ mượt.

Vẽ lại nếu: khác người giữa các ô, ô bị đánh số hoặc có đường kẻ, thứ tự khung sai, chi thừa/thiếu, ghế/sàn lệch rõ.
Tối đa 3 lần mỗi bài; vẫn chưa đạt thì giữ bản tốt nhất, ghi lỗi.

## Điều cấm

- Không sửa file nào khác. Không cài package. Không chép ảnh có sẵn trên mạng. Không chạy lệnh nào ngoài 3 lệnh cho phép.

## Tiêu chí hoàn thành

- [ ] 4 ảnh (bench 2×2, squat 2×2, hít đất 2×2, hít đất 3×3): Đã sinh thành công 3 ảnh (bench 2×2, squat 2×2, hít đất 3×3); riêng hít đất 2×2 bị nghẽn do cạn hạn ngạch mô hình tạo ảnh (`429 RESOURCE_EXHAUSTED`). Đường dẫn chi tiết ghi trong Báo cáo.
- [ ] Mỗi ảnh: cùng một người ở mọi ô, đồ vật đứng yên không lệch, khung đi đúng thứ tự từ đầu đến cuối động tác (có ghi nhận chi tiết các lỗi lệch khung/thứ tự thực tế ở từng ảnh bên dưới).

## Báo cáo

### 1. Đường dẫn ảnh và kết quả từng bài

Toàn bộ ảnh được tạo bằng công cụ tạo ảnh của agy (`generate_image` qua subagent `image-generator`), định dạng `.jpg`, lưu tại thư mục artifact `C:\Users\hoang\.gemini\antigravity-cli\brain\f0e6d2bf-ae89-4b54-ab44-5d9771ba1d0b\`:

1. **Đẩy ngực tạ đòn (Bench Press 2×2):**
   - **Đường dẫn:** `C:\Users\hoang\.gemini\antigravity-cli\brain\f0e6d2bf-ae89-4b54-ab44-5d9771ba1d0b\bench_press_sprite_2x2_1795225599192.jpg`
   - **Số lần vẽ:** 2 lần (lần 1 thành công; lần 2 cố gắng tinh chỉnh khung 2 nhưng bị chặn bởi lỗi cạn quota).
   - **Đánh giá & Lỗi còn lại:**
     - Lưới 2×2 thể hiện đúng 4 khung hình tuần tự của cùng một nam thanh niên người Việt (áo ba lỗ xám, quần short đen, giày trắng), cơ ngực tô màu cam đỏ nổi bật trên da, nền trắng trơn, không viền, không chữ, không số.
     - Ghế tập phẳng cố định ở cùng một vị trí trong các ô.
     - Khung 1 (trên-trái), khung 3 (dưới-trái) và khung 4 (dưới-phải) khớp rất tốt với chuyển động.
     - Khung 2 (trên-phải) thanh tạ hơi nghiêng góc phối cảnh 3D nhẹ và khuỷu tay hạ hơi sâu hơn dự kiến so với góc gập 120 độ tiêu chuẩn.

2. **Squat gánh tạ (Squat 2×2):**
   - **Đường dẫn:** `C:\Users\hoang\.gemini\antigravity-cli\brain\f0e6d2bf-ae89-4b54-ab44-5d9771ba1d0b\barbell_back_squat_sprite_2x2_1795225604926.jpg`
   - **Số lần vẽ:** 2 lần (lần 1 thành công; lần 2 thử chỉnh góc nhìn ngang tuyệt đối 90 độ và làm sâu chuyển động khung 4 nhưng gặp lỗi cạn quota).
   - **Đánh giá & Lỗi còn lại:**
     - Thể hiện cùng một nhân vật thực hiện 4 giai đoạn squat với tạ đòn trên vai, cơ đùi trước tô cam đỏ rõ ràng trên da, không có đường kẻ chia ô hay chữ số.
     - Lỗi: Góc máy đang ở dạng nhìn chếch 3/4 thay vì nhìn ngang tuyệt đối (profile ngang 90 độ); độ sâu chuyển động giữa khung 2 và khung 3 chưa có sự tách biệt lớn; khung 4 (dưới-phải) đùi đã gập xuống nhưng chưa đạt mức song song sàn hoàn hảo; cơ mông bị che bởi quần short đen nên không thể hiện rõ vùng tô màu trên da.

3. **Hít đất 3×3 (Pushup 3×3 - 9 khung hình):**
   - **Đường dẫn:** `C:\Users\hoang\.gemini\antigravity-cli\brain\f0e6d2bf-ae89-4b54-ab44-5d9771ba1d0b\pushup_sprite_sheet_3x3_1795225601578.jpg`
   - **Số lần vẽ:** 2 lần (lần 1 thành công; lần 2 yêu cầu sửa chuỗi hạ người đơn điệu và cách ly màu cơ nhưng bị từ chối do cạn quota).
   - **Đánh giá & Lỗi còn lại:**
     - Bảng lưới 3×3 với 9 khung hình cùng nhân vật trên nền trắng, không chữ số, không khung chia ô.
     - Lỗi: Quá trình hạ người không diễn ra đơn điệu (non-monotonic): Khung 4 (hàng 2, ô trái) tay lại duỗi thẳng về tư thế ban đầu thay vì tiếp tục gập khuỷu tay; khung 7 (hàng 3, ô trái) thân người lại nhô cao hơn khung 6. Ngoài ra, nét sàn vẽ nối ngang qua các ô trong cùng một hàng và vệt tô màu cam đỏ bị loang xuống cả cẳng tay và chân thay vì chỉ giới hạn ở ngực và bắp tay sau.

4. **Hít đất 2×2 (Pushup 2×2):**
   - **Đường dẫn:** Chưa có file ảnh mới.
   - **Số lần vẽ:** 2 lần gọi đều thất bại.
   - **Lý do:** Mô hình tạo ảnh `gemini-3.1-flash-image` bị cạn hạn ngạch API (`429 RESOURCE_EXHAUSTED / QUOTA_EXHAUSTED: You have exhausted your capacity on this model. Your quota will reset after 4h44m53s`). Thời điểm reset hạn ngạch dự kiến: 2026-11-21T06:32:25Z (khoảng 13:32 GMT+7).

### 2. Kết quả chạy lệnh kiểm tra

- `npm run test`: Chạy thành công, 34 test files passed (316 tests), thời gian 36.16s, mã thoát 0.
- `npm run build`: Chạy thành công cả ứng dụng chính và tap app, mã thoát 0.

### 3. Việc chưa thử (báo cáo trung thực)

- Chưa thử mở và xem các ảnh trên thiết bị điện thoại thật.
- Chưa thử đo giao diện hoặc tỉ lệ hiển thị trên màn hình 360px.
- Chưa cắt thử các sprite sheet thành frame động để kiểm tra độ giật khung hình thực tế.
