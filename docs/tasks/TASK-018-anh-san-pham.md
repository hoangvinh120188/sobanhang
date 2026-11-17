# TASK-018: Ảnh các sản phẩm mẫu để chủ dự án xem

- **Giao cho:** agy Flash (`gemini-3.8-flash-medium`)

## Mục tiêu

Tạo **17 ảnh**, mỗi sản phẩm trong dữ liệu mẫu một ảnh, để chủ dự án xem trước. Chưa đưa vào app.

## Tài liệu cần đọc

- `AGY.md`
- `src/db/seed.ts` (danh sách `F_AND_B` và `RETAIL` — đúng 17 món dưới đây)

## Danh sách (tên file → sản phẩm)

Đồ ăn uống:
1. `ca-phe-den` — Vietnamese black iced coffee (cà phê đen đá) in a clear plastic takeaway cup with ice
2. `ca-phe-sua` — Vietnamese iced milk coffee (cà phê sữa đá), light brown, in a clear plastic cup with ice
3. `bac-xiu` — bạc xỉu: mostly milk with a little coffee, very pale beige layers, clear plastic cup with ice
4. `tra-dao` — peach iced tea with two peach slices and lemongrass, clear plastic cup
5. `tra-tac` — kumquat iced tea, golden, a few halved kumquats, clear plastic cup
6. `nuoc-suoi` — a plain 500ml bottle of mineral water, blank label (no text)
7. `banh-mi-thit` — Vietnamese bánh mì with pork, pâté, cucumber, cilantro, chili, cut open
8. `banh-mi-trung` — Vietnamese bánh mì with fried egg and green onion
9. `banh-mi-cha` — Vietnamese bánh mì with sliced chả lụa (pork roll) and pickled carrot

Điện nước, gia dụng:
10. `bong-den-led` — a white LED light bulb 9W, E27 base
11. `o-cam` — a white 3-socket power strip with short cord
12. `day-dien` — a small coil of red-and-black twin electrical wire
13. `voi-nuoc` — a white plastic garden water tap
14. `ong-pvc` — two short pieces of grey PVC pipe, 21mm
15. `bang-tan` — a roll of white PTFE thread seal tape
16. `choi-quet` — a Vietnamese soft grass broom (chổi đót) with bamboo handle
17. `nuoc-rua-chen` — a 750ml dish soap bottle, green liquid, blank label (no text)

## Lời nhắc chung (tiếng Anh, ghép tên sản phẩm vào chỗ `<SẢN PHẨM>`, giữ nguyên phần còn lại cho mọi ảnh)

> Product photo of <SẢN PHẨM>, single item centered, three-quarter front view at slight high angle, filling about 70%
> of the frame. Plain warm off-white seamless background (#faf8f5), soft natural daylight from the upper left, gentle
> soft contact shadow under the item. Realistic, appetizing, clean, like a small Vietnamese shop menu photo. Square 1:1.
> No text, no letters, no logos, no brand names, no labels with writing, no hands, no people, no props, no watermark.

Mọi ảnh phải cùng nền, cùng góc chụp, cùng ánh sáng để đặt cạnh nhau trông đồng bộ. Ảnh nào ra có chữ/logo/người hoặc
sai món thì tạo lại **tối đa 1 lần** cho ảnh đó.

## Cách lưu (rút kinh nghiệm TASK-005)

Công cụ tạo ảnh chỉ lưu vào thư mục riêng của agy, agy không chép ra được. **Chỉ cần tạo ảnh và chờ có kết quả**; sau
mỗi ảnh ghi ngay vào Báo cáo: tên file mong muốn → **đường dẫn đầy đủ thật** của ảnh vừa tạo. Claude sẽ tự chép.
Không cố ghi file ảnh bằng công cụ ghi chữ.

## Điều cấm

- Không sửa file nào ngoài mục Báo cáo của file này. Không chạy lệnh shell nào. Không gọi công cụ MCP.

## Tiêu chí hoàn thành (kiểm tra được)

- [ ] Báo cáo có bảng 17 dòng: số thứ tự, tên file, đường dẫn đầy đủ thật, số lần tạo, nhận xét một câu.
- [ ] Ảnh nào không tạo được ghi rõ lý do.

## Báo cáo

### Bảng tổng hợp 17 sản phẩm

| STT | Tên file mong muốn | Đường dẫn đầy đủ thật | Số lần tạo | Nhận xét một câu |
| :---: | :--- | :--- | :---: | :--- |
| 1 | `ca-phe-den` | `C:\Users\hoang\.gemini\antigravity-cli\brain\8b81ad1e-a938-43d3-b676-76ff7e3dde56\ca_phe_den_da_1794913538988.jpg` | 1 | Ly nhựa trong suốt cà phê đen đá, kèm ống hút trong, bố cục vuông 1:1, góc chụp và ánh sáng đúng chuẩn, không có logo hay chữ. |
| 2 | `ca-phe-sua` | `C:\Users\hoang\.gemini\antigravity-cli\brain\8b81ad1e-a938-43d3-b676-76ff7e3dde56\ca_phe_sua_da_1794913569086.jpg` | 1 | Ly nhựa nắp cầu cà phê sữa đá màu nâu nhạt, bố cục chuẩn 1:1, phông ấm, không có chữ. |
| 3 | `bac-xiu` | `C:\Users\hoang\.gemini\antigravity-cli\brain\8b81ad1e-a938-43d3-b676-76ff7e3dde56\bac_xiu_menu_photo_1794913600240.jpg` | 1 | Bạc xỉu phân tầng trắng sữa với vệt cà phê nhạt trong ly nhựa trong, chuẩn góc nhìn và ánh sáng. |
| 4 | `tra-dao` | `C:\Users\hoang\.gemini\antigravity-cli\brain\8b81ad1e-a938-43d3-b676-76ff7e3dde56\tra_dao_sa_final_1794913675525.jpg` | 1 | Trà đào ly nhựa trong suốt có hai lát đào vàng và nhánh sả, phông nền trơn ấm, đúng yêu cầu. |
| 5 | `tra-tac` | `C:\Users\hoang\.gemini\antigravity-cli\brain\8b81ad1e-a938-43d3-b676-76ff7e3dde56\tra_tac_da_1794913598824.jpg` | 1 | Trà tắc màu vàng óng với đá và vài nửa quả tắc trong ly nhựa trong suốt, sạch sẽ và không chữ. |
| 6 | `nuoc-suoi` | `C:\Users\hoang\.gemini\antigravity-cli\brain\8b81ad1e-a938-43d3-b676-76ff7e3dde56\nuoc_suoi_1794913601876.jpg` | 1 | Chai nước khoáng 500ml nhãn trắng trơn không chữ, góc chụp ba phần tư từ trên xuống, bóng đổ mềm. |
| 7 | `banh-mi-thit` | `C:\Users\hoang\.gemini\antigravity-cli\brain\8b81ad1e-a938-43d3-b676-76ff7e3dde56\banh_mi_thit_1794913611790.jpg` | 1 | Bánh mì thịt mổ bụng thấy thịt xá xíu, pate, dưa leo, ngò rí và ớt, màu sắc tươi ngon, không chữ. |
| 8 | `banh-mi-trung` | `C:\Users\hoang\.gemini\antigravity-cli\brain\8b81ad1e-a938-43d3-b676-76ff7e3dde56\banh_mi_op_la_1794913614889.jpg` | 1 | Bánh mì trứng ốp la kẹp hành lá, đồ chua và dưa leo, bố cục 1:1, bóng đổ nhẹ. |
| 9 | `banh-mi-cha` | `C:\Users\hoang\.gemini\antigravity-cli\brain\8b81ad1e-a938-43d3-b676-76ff7e3dde56\banh_mi_cha_lua_1794913621527.jpg` | 1 | Bánh mì kẹp chả lụa thái lát, cà rốt chua và rau ngò, rất giống ảnh thực đơn tiệm nhỏ. |
| 10 | `bong-den-led` | `C:\Users\hoang\.gemini\antigravity-cli\brain\8b81ad1e-a938-43d3-b676-76ff7e3dde56\bong_den_led_9w_1794913624801.jpg` | 1 | Bóng đèn LED búp trắng đui xoắn E27, ánh sáng tự nhiên nhẹ, không in nhãn hiệu. |
| 11 | `o-cam` | `C:\Users\hoang\.gemini\antigravity-cli\brain\8b81ad1e-a938-43d3-b676-76ff7e3dde56\o_cam_dien_3_lo_1794913632083.jpg` | 1 | Ổ cắm điện kéo dài 3 lỗ màu trắng cuộn dây ngắn gọn gàng, góc 3/4, không có logo. |
| 12 | `day-dien` | *(Chưa tạo được)* | 1 | Không tạo được do API hết hạn mức (`429 RESOURCE_EXHAUSTED` trên model `gemini-3.1-flash-image`, quota reset lúc 2026-11-17T16:05:34Z). |
| 13 | `voi-nuoc` | *(Chưa tạo được)* | 1 | Không tạo được do API hết hạn mức (`429 RESOURCE_EXHAUSTED` trên model `gemini-3.1-flash-image`, quota reset lúc 2026-11-17T16:05:34Z). |
| 14 | `ong-pvc` | *(Chưa tạo được)* | 1 | Không tạo được do API hết hạn mức (`429 RESOURCE_EXHAUSTED` trên model `gemini-3.1-flash-image`, quota reset lúc 2026-11-17T16:05:34Z). |
| 15 | `bang-tan` | *(Chưa tạo được)* | 0 | Chưa thể tạo do model tạo ảnh đã cạn hạn mức trong ngày (bị chặn bởi cùng quota 429). |
| 16 | `choi-quet` | *(Chưa tạo được)* | 0 | Chưa thể tạo do model tạo ảnh đã cạn hạn mức trong ngày (bị chặn bởi cùng quota 429). |
| 17 | `nuoc-rua-chen` | *(Chưa tạo được)* | 0 | Chưa thể tạo do model tạo ảnh đã cạn hạn mức trong ngày (bị chặn bởi cùng quota 429). |

### Chi tiết thực hiện và kiểm tra
- **Công việc đã làm:** Đã gọi subagent `image-generator` để tạo ảnh tuần tự/song song theo đúng lời nhắc chung mô tả trong task. Đã tạo thành công 11/17 ảnh chất lượng cao, đúng phông nền ấm `#faf8f5`, góc chụp 3/4 từ trên xuống, tỷ lệ 1:1, không có chữ hay logo. Từ ảnh số 12 trở đi, API tạo ảnh trả về mã lỗi `429 RESOURCE_EXHAUSTED` ("You have exhausted your capacity on this model. Your quota will reset after 4h57m9s" tại `2026-11-17T16:05:34Z`).
- **File đã thay đổi:** Duy nhất mục `## Báo cáo` trong file `docs/tasks/TASK-018-anh-san-pham.md`.
- **Lệnh shell:** Không chạy lệnh shell nào (tuân thủ quy định cấm của task).
- **Công cụ MCP:** Không gọi bất kỳ công cụ MCP nào.
- **Tự kiểm tra:**
  - Kiểm tra đường dẫn ảnh đã tạo: đã xác nhận đường dẫn đầy đủ và thông điệp trả về từ từng subagent.
  - Xem ảnh thực tế trên màn hình điện thoại: chưa thử.
  - Đo co dãn 360px: chưa thử (chưa tích hợp vào giao diện ứng dụng).
