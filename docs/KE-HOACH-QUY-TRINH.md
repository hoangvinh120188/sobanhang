# Kế hoạch: làm lại quy trình vào app (chốt 12/11/2026)

## Quyết định của chủ dự án

- Bắt buộc đăng nhập. **Google trước**, Apple làm sau (cần Apple Developer 99 USD/năm).
- Mã PIN: hỏi khi mở lại app sau **5 phút** không dùng. Có công tắc "Bán hàng không cần PIN": bật thì chỉ hỏi PIN
  khi vào báo cáo, cài đặt, sửa giá (hợp tiệm có nhân viên).
- Trang giới thiệu nằm **cùng link**, là trang đầu tiên cho người chưa đăng nhập. Đã đăng nhập hoặc mở từ app đã cài
  thì vào thẳng app.
- Tiệm đang dùng bản cũ: lên bản mới thì **bắt đăng nhập và đặt PIN, giữ nguyên dữ liệu**.

- **Không có mật khẩu riêng.** Mật khẩu do Google giữ; PIN chỉ nằm trên máy tiệm (lưu dạng băm), không gửi lên
  máy chủ. Quên PIN thì chủ tiệm tự đăng nhập Google lại để đặt PIN mới; quản trị viên không cấp lại mật khẩu.
- **Sao lưu đám mây mã hóa trên điện thoại** (chốt 12/11/2026, đổi 17/11/2026): chủ tiệm tự đặt **mật khẩu sao
  lưu** (tối thiểu 6 ký tự, có chữ hoa và ký tự đặc biệt), thay cho mã khôi phục 12 ký tự. App không lưu mật khẩu,
  chỉ lưu chìa khóa tính ra từ mật khẩu. Bản sao lưu được mã hóa trước khi gửi; máy chủ và chủ dự án không đọc được.
  Quên mật khẩu thì không khôi phục được bản đám mây (dữ liệu trên máy vẫn còn). Không dùng PIN làm khóa (quá ngắn).
- **Trang quản trị** chỉ quản lý tài khoản, không xem dữ liệu bán hàng: danh sách tài khoản (email, tên tiệm, ngày
  đăng ký, gói, hạn, lần sao lưu gần nhất), kích hoạt/gia hạn, lịch sử thanh toán, khóa/mở tài khoản, **chuyển gói
  sang email mới** (khi chủ tiệm mất hẳn Gmail), xóa tài khoản và bản sao lưu theo yêu cầu.
- Pháp lý: dữ liệu có thông tin cá nhân (khách nợ, email chủ tiệm), máy chủ ở nước ngoài. Chủ dự án cần hỏi luật sư
  về Nghị định 13/2023 và Luật Bảo vệ dữ liệu cá nhân 2025. Trang chính sách ghi đúng: giữ gì, ở đâu, bao lâu, ai xem
  được, xóa thế nào.

## Quy trình

- Người lạ mở link → Trang giới thiệu → "Dùng ngay" → Đăng nhập Google → Đặt PIN (nhập 2 lần) → Thiết lập tiệm
  (tên, loại hình, món mẫu) → Bán hàng.
- Những lần sau → Nhập PIN (nếu quá 5 phút) → Bán hàng. Quên PIN → đăng nhập Google lại → đặt PIN mới.
- Đã đăng nhập thì **không cần mạng**: PIN kiểm trên máy. Phiên đăng nhập hết hạn khi đang không có mạng thì vẫn
  bán bình thường, có mạng lại mới gia hạn phiên.

## Danh sách trang

Công khai: Giới thiệu (tính năng, 3 bước bắt đầu, bảng giá, câu hỏi thường gặp), Hướng dẫn cài (iPhone, Android),
Chính sách bảo mật và điều khoản (Google bắt buộc có).

Vào app: Đăng nhập, Đặt PIN, Nhập PIN, Thiết lập tiệm.

Trong app (giữ nguyên): Bán hàng, Đơn hàng, Hàng hóa, Kho, Nhập hàng, Khách và nợ, Báo cáo, Thu chi, Bàn, Sao lưu,
Cài đặt, Thêm. Thêm mới: **Tài khoản** (gói, gia hạn, đổi PIN, đăng xuất). Quản trị `#/admin` giữ nguyên.

## Các đợt làm

1. **Trang công khai**: giới thiệu, hướng dẫn cài, chính sách. Không phụ thuộc Google, làm được ngay.
   agy soạn nội dung chữ và hình minh họa; Claude ghép và kiểm.
2. **Mã PIN**: đặt, nhập, đổi, quên, 5 phút, công tắc bán hàng không cần PIN. Chạy trên máy, thử được ngay.
3. **Đăng nhập bắt buộc**: luồng lần đầu, chuyển tiệm cũ sang (giữ dữ liệu), trang Tài khoản.
   **Cần chủ dự án tạo mã ứng dụng Google** (OAuth Client ID) trước đợt này.
4. **Mã hóa sao lưu đám mây + trang quản trị mới**: mã khôi phục, mã hóa trên máy, khôi phục bằng mã; trang quản trị
   thêm khóa/mở, chuyển gói sang email mới, xóa tài khoản. Bản cũ chưa mã hóa trên máy chủ thì xóa sau khi tiệm có
   bản mã hóa đầu tiên. Phần lõi: phải có test.
5. **Đăng nhập Apple**: khi chủ dự án có tài khoản Apple Developer.

## Lưu ý

- PIN chỉ khóa màn hình, không mã hóa dữ liệu; không quảng cáo là bảo mật tuyệt đối.
- Trang giới thiệu chỉ nói điều có thật: giá thật, hình app thật, không số liệu "hàng nghìn tiệm" khi chưa có.
