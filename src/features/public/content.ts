export interface Section {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface Faq {
  q: string;
  a: string;
}

export interface Step {
  title: string;
  text: string;
}

export const INTRO: {
  headline: string;
  subline: string;
  cta: string;
  features: { title: string; text: string }[];
  steps: Step[];
  shopTypes: string;
  pricing: { name: string; price: string; note: string; items: string[] }[];
  faqs: Faq[];
} = {
  headline: 'Sổ Bán Hàng trên điện thoại cho tiệm nhỏ',
  subline:
    'Bán hàng không cần mạng sau lần mở đầu. Mở bằng link trên điện thoại và thêm vào màn hình chính để dùng ngay mà không cần tải từ kho ứng dụng.',
  cta: 'Dùng ngay',
  features: [
    {
      title: 'Bán hàng và chọn món',
      text: 'Chạm chọn món nhanh, có tùy chọn cỡ và thêm topping, hỗ trợ quét mã vạch bằng camera, lưu đơn chờ và quản lý bàn.',
    },
    {
      title: 'Tính tiền và in bill',
      text: 'Thu tiền mặt hoặc chuyển khoản bằng mã VietQR, in bill qua máy in Bluetooth trên Android hoặc chia sẻ ảnh bill.',
    },
    {
      title: 'Quản lý hàng và kho',
      text: 'Theo dõi danh mục món, kiểm soát số lượng tồn kho và ghi chép các lần nhập hàng giúp quản lý tiệm dễ dàng.',
    },
    {
      title: 'Khách hàng và ghi nợ',
      text: 'Lưu tên và số điện thoại khách hàng, ghi nhận chi tiết các khoản nợ và theo dõi lịch sử trả nợ rõ ràng.',
    },
    {
      title: 'Báo cáo doanh thu',
      text: 'Xem doanh thu và tiền lãi theo từng ngày, nắm rõ món bán chạy nhất để có kế hoạch nhập hàng phù hợp.',
    },
    {
      title: 'Sổ thu chi tiền mặt',
      text: 'Ghi chép các khoản thu chi ngoài tiền bán hàng để theo dõi dòng tiền mặt của tiệm chặt chẽ mỗi ngày.',
    },
    {
      title: 'Bán hàng không cần mạng',
      text: 'Dữ liệu lưu ngay trên điện thoại, sau lần mở đầu tiên bạn vẫn bán hàng và tính tiền bình thường khi mất mạng.',
    },
    {
      title: 'Sao lưu và khôi phục',
      text: 'Tự lưu dữ liệu ra file trên máy hoặc dùng tính năng sao lưu đám mây để tránh mất dữ liệu khi đổi máy.',
    },
  ],
  steps: [
    {
      title: 'Mở link và đăng nhập Google',
      text: 'Mở link trên trình duyệt điện thoại và đăng nhập bằng tài khoản Google để bắt đầu.',
    },
    {
      title: 'Đặt mã PIN 4 số',
      text: 'Đặt mã PIN 4 số để khóa màn hình khi để máy lâu không dùng, mã chỉ lưu trên máy bạn.',
    },
    {
      title: 'Thiết lập tiệm và bán hàng',
      text: 'Đặt tên tiệm, chọn loại hình có sẵn món mẫu để chỉnh sửa theo ý bạn và bắt đầu bán hàng.',
    },
  ],
  shopTypes:
    'Phù hợp cho tiệm bánh mì, quán cafe, xe cafe, tiệm tạp hóa, đồ gia dụng và điện nước.',
  pricing: [
    {
      name: 'Miễn phí',
      price: '0đ',
      note: 'Miễn phí mãi mãi',
      items: [
        'Bán hàng, quản lý đơn và bàn',
        'Quản lý hàng hóa, tồn kho và ghi nợ',
        'Báo cáo doanh thu và lãi theo ngày',
        'Sao lưu và khôi phục từ file trên máy',
      ],
    },
    {
      name: 'Sao lưu đám mây',
      price: '25.000đ/tháng',
      note: 'Dùng thử 30 ngày, sau đó 25.000đ/tháng hoặc 199.000đ/năm',
      items: [
        'Tự động sao lưu mỗi ngày lên đám mây',
        'Lưu giữ 7 bản sao lưu gần nhất',
        'Đổi máy hoặc mất máy vẫn lấy lại được dữ liệu',
        'Hết hạn vẫn tải lại được bản sao lưu cũ',
        'Chuyển khoản theo mã và kích hoạt trong ngày',
      ],
    },
  ],
  faqs: [
    {
      q: 'Mất mạng có bán hàng được không?',
      a: 'Có, toàn bộ dữ liệu nằm trên điện thoại của bạn nên sau lần mở đầu tiên, bạn vẫn bán hàng và tính tiền bình thường mà không cần mạng.',
    },
    {
      q: 'Khi đổi máy thì chuyển dữ liệu thế nào?',
      a: 'Bạn có thể xuất dữ liệu ra file trên máy cũ rồi gửi sang máy mới để khôi phục, hoặc dùng gói sao lưu đám mây để tải lại toàn bộ dữ liệu.',
    },
    {
      q: 'Nếu bị mất máy thì có lấy lại được dữ liệu không?',
      a: 'Được, nếu bạn có dùng gói sao lưu đám mây (đăng nhập Google trên máy mới rồi tải về) hoặc từng gửi file sao lưu ra nơi khác như Zalo, Google Drive.',
    },
    {
      q: 'Tôi quên mã PIN thì phải làm thế nào?',
      a: 'Bạn chỉ cần đăng nhập lại tài khoản Google để đặt mã PIN mới. Mã PIN chỉ lưu trên điện thoại của bạn nên chúng tôi không biết mã này.',
    },
    {
      q: 'Dữ liệu bán hàng của tiệm được lưu ở đâu?',
      a: 'Dữ liệu được lưu ngay trên chính điện thoại của bạn. Chúng tôi không xem được dữ liệu này trừ khi bạn bật tính năng sao lưu đám mây.',
    },
    {
      q: 'Điện thoại iPhone có in được bill không?',
      a: 'iPhone hiện chưa in được qua máy in nhiệt Bluetooth từ trình duyệt web, nhưng bạn có thể chia sẻ ảnh bill cho khách xem hoặc gửi qua tin nhắn.',
    },
    {
      q: 'Nhiều máy có thể dùng chung một dữ liệu được không?',
      a: 'Hiện tại app chưa hỗ trợ nhiều máy dùng chung một dữ liệu bán hàng. Mỗi máy hoạt động độc lập như một sổ bán hàng riêng.',
    },
    {
      q: 'Tôi thanh toán gói sao lưu đám mây như thế nào?',
      a: 'Bạn chuyển khoản ngân hàng theo thông tin hiển thị trong app và ghi đúng mã tài khoản trong nội dung. Chúng tôi sẽ kích hoạt bằng tay trong ngày.',
    },
    {
      q: 'Hết hạn gói sao lưu đám mây thì dữ liệu có bị mất không?',
      a: 'Không, app chỉ tạm ngừng tạo bản sao lưu mới. Bạn vẫn có thể tải lại 7 bản sao lưu cũ và tiếp tục bán hàng trên máy hoàn toàn bình thường.',
    },
  ],
};

export const INSTALL: {
  intro: string;
  iphone: Step[];
  android: Step[];
  notes: string[];
} = {
  intro:
    'Bạn chỉ cần mở link trên trình duyệt điện thoại rồi thêm vào màn hình chính để dùng như một app bình thường mà không cần tải từ kho ứng dụng.',
  iphone: [
    {
      title: 'Mở bằng Safari hoặc Chrome',
      text: 'Mở link Sổ Bán Hàng bằng trình duyệt Safari hoặc Chrome trên iPhone.',
    },
    {
      title: 'Bấm nút Chia sẻ',
      text: 'Bấm nút Chia sẻ hình ô vuông có mũi tên hướng lên ở thanh dưới Safari hoặc thanh địa chỉ Chrome.',
    },
    {
      title: 'Thêm vào màn hình chính',
      text: 'Chọn Thêm vào màn hình chính trong danh sách tùy chọn rồi bấm Thêm ở góc trên.',
    },
  ],
  android: [
    {
      title: 'Mở bằng Chrome',
      text: 'Mở link Sổ Bán Hàng bằng trình duyệt Chrome trên điện thoại Android.',
    },
    {
      title: 'Chọn cài đặt',
      text: 'Bấm nút Cài ứng dụng nếu có thông báo hiện lên, hoặc bấm biểu tượng menu ba chấm ở góc phải.',
    },
    {
      title: 'Xác nhận cài đặt',
      text: 'Chọn Cài đặt ứng dụng hoặc Thêm vào màn hình chính rồi bấm Cài đặt để hoàn tất.',
    },
  ],
  notes: [
    'Khi có phiên bản mới, app sẽ hiện thông báo Có bản mới ở dưới màn hình và bạn chỉ cần bấm Cập nhật.',
    'iPhone không in được máy in nhiệt Bluetooth từ web, bạn có thể dùng tính năng chia sẻ ảnh bill thay thế.',
    'Dữ liệu lưu trên điện thoại nên bạn chú ý không xóa dữ liệu trình duyệt để tránh mất số liệu bán hàng.',
  ],
};

export const POLICY: {
  updated: string;
  intro: string;
  sections: Section[];
} = {
  updated: '12/11/2026',
  intro:
    'Chính sách bảo mật và điều khoản sử dụng của Sổ Bán Hàng. Chúng tôi cam kết bảo vệ quyền riêng tư và công khai rõ ràng về nơi lưu trữ dữ liệu của bạn.',
  sections: [
    {
      title: 'Dữ liệu lưu trên điện thoại của bạn',
      paragraphs: [
        'Toàn bộ dữ liệu bán hàng gồm tên tiệm, hàng hóa, đơn hàng, thông tin khách hàng, số nợ, sổ thu chi và mã PIN đều được lưu trên chính điện thoại của bạn.',
        'Mã PIN được lưu dạng đã băm và không thể đọc ngược lại. Chúng tôi không xem được những dữ liệu này của tiệm.',
        'Nếu bạn xóa app hoặc xóa dữ liệu của trình duyệt thì dữ liệu sẽ mất, vì vậy bạn nên thường xuyên sao lưu ra file hoặc dùng sao lưu đám mây.',
      ],
    },
    {
      title: 'Dữ liệu lưu trên máy chủ khi đăng nhập Google',
      paragraphs: [
        'Khi bạn đăng nhập bằng tài khoản Google, máy chủ lưu: địa chỉ email, tên tài khoản Google, mã tài khoản Google, ngày đăng ký, lần đăng nhập gần nhất, hạn gói và lịch sử thanh toán.',
        'Chúng tôi không lấy mật khẩu Google của bạn do Google tự quản lý. Ứng dụng cũng không tạo mật khẩu riêng.',
      ],
    },
    {
      title: 'Sao lưu đám mây',
      paragraphs: [
        'Khi bạn bật tính năng sao lưu đám mây, máy chủ sẽ lưu bản sao lưu đã nén gồm toàn bộ dữ liệu của tiệm, cộng thêm tên tiệm, tên máy và số lượng đơn hàng.',
        'Hệ thống giữ 7 bản sao lưu gần nhất trên máy chủ, các bản cũ hơn sẽ tự động xóa.',
        'Bản sao lưu đám mây được mã hóa ngay trên điện thoại bằng mật khẩu sao lưu do bạn tự đặt (app không lưu mật khẩu, chỉ lưu chìa khóa trên máy). Máy chủ chỉ thấy tên tiệm, loại máy, số đơn, ngày giờ và dung lượng, không đọc được nội dung. Quên mật khẩu thì không ai lấy lại được bản trên mạng (dữ liệu trên máy của bạn vẫn còn).',
        'Dịch vụ máy chủ do Cloudflare (công ty Mỹ) cung cấp nên dữ liệu có thể nằm tại các máy chủ ngoài lãnh thổ Việt Nam.',
      ],
    },
    {
      title: 'Ai xem được dữ liệu của bạn',
      paragraphs: [
        'Chỉ chủ dự án mới có quyền xem thông tin tài khoản trên trang quản trị để kích hoạt gói và hỗ trợ kỹ thuật khi bạn yêu cầu.',
        'Trang quản trị chỉ hiện thông tin tài khoản, không hiện dữ liệu bán hàng của tiệm. Chúng tôi không mở bản sao lưu của bạn, trừ khi bạn nhờ hỗ trợ khôi phục.',
        'Chúng tôi cam kết không bán, không chia sẻ dữ liệu cho bên khác và không đặt quảng cáo trong ứng dụng.',
      ],
    },
    {
      title: 'Xóa dữ liệu và liên hệ',
      paragraphs: [
        'Bạn có thể yêu cầu xóa tài khoản và mọi bản sao lưu trên máy chủ bất kỳ lúc nào.',
        'Để yêu cầu xóa hoặc cần giải đáp thắc mắc, vui lòng liên hệ với chúng tôi qua [LIÊN HỆ].',
      ],
    },
    {
      title: 'Điều khoản sử dụng',
      paragraphs: [
        'Ứng dụng Sổ Bán Hàng được cung cấp theo nguyên tắc như hiện có. Bạn tự chịu trách nhiệm về số liệu bán hàng, việc tính thuế và hóa đơn của tiệm.',
        'Bạn nên chủ động sao lưu dữ liệu thường xuyên để tránh rủi ro mất mát khi hỏng máy hoặc mất thiết bị.',
        'Phí dịch vụ đã thanh toán không được hoàn lại, trừ trường hợp phát sinh lỗi kỹ thuật từ phía chúng tôi.',
        'Chúng tôi có thể thay đổi biểu phí dịch vụ nhưng sẽ thông báo trước ít nhất 30 ngày ngay trong app.',
      ],
    },
  ],
};
