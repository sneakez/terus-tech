# Rà soát TERUS TECH

## Giao diện và tương tác

- Đối chiếu bản Next.js với prototype offline từ Figma. Ở 1440 px, banner giữ chiều cao 600 px, khung gallery bàn phím giữ 484 × 355 px, và section gaming bắt đầu ở vị trí 2098 px. Ở 390 px, đối chiếu header, banner, nút chính, gallery, thumbnail và biến thể.
- Giữ font Inter cục bộ, màu, gradient và ảnh từ prototype. Đo các ký tự tiếng Việt có dấu bằng canvas để xác nhận trình duyệt dùng glyph Inter. Catalogue, ảnh bài viết, favicon và logo footer đều có tài sản cục bộ.
- Zoom trên thẻ và theo vị trí chuột trong gallery, phóng ảnh qua hộp thoại, chuyển ảnh bằng nút hoặc thao tác vuốt, banner chuyển cảnh, rail cuộn và chuyển động khi cuộn tới section. Giao diện hỗ trợ bàn phím và lựa chọn giảm chuyển động.
- Khay so sánh có năm ô, bộ chọn tìm kiếm, chức năng xóa và thu gọn, cùng bảng thông số cuộn riêng trên điện thoại. Kiểm tra chồng khung ở header, dãy nút gallery, dòng giỏ hàng và các cột địa chỉ.
- Tham chiếu các luồng chọn khu vực, wishlist, tra cứu, hủy và mua lại. [Trang Croma](https://www.croma.com/), [FAQ Croma](https://www.croma.com/faq).

## Kiểm thử

| Hạng mục | Phạm vi |
| --- | --- |
| Responsive | Chrome kiểm tra 101 URL ở 360, 390, 768, 1024, 1440 và 1920 px. Firefox và WebKit kiểm tra 12 màn hình chính ở cả sáu kích thước. |
| WebKit mobile | Profile iPhone 15 cho menu, gallery, đăng ký bằng OTP và đặt hàng. |
| Điều hướng | Link cục bộ, mở trực tiếp và tải lại trang sản phẩm, tìm kiếm tiếng Việt có hoặc không dấu, lọc, sắp xếp, xem thêm, khay so sánh và HTTP 404. |
| Biểu mẫu | Login và OTP demo, đăng ký nhận tin, hỗ trợ, review, đặt đơn giao tiêu chuẩn và nhận tại cửa hàng. Đã thử lưu địa chỉ, trừ thẻ quà tặng và hoàn lại số dư khi hủy đơn. Collection Postman đạt 18/18 kiểm tra trên .NET và 18/18 trên Next.js mock. |
| Console và Network | 0 lỗi ngoài các mã lỗi kiểm thử có chủ đích trong 35 bài Playwright đã chạy. Các bài ngoài phạm vi của từng profile được bỏ qua theo cấu hình. |
| SEO | Title và description theo trang, Open Graph, favicon, canonical, sitemap và robots.txt. |
| Build | Production build Next.js, .NET build và kiểm tra cú pháp Docker Compose. |

Danh sách kiểm thử gồm 25 trang sản phẩm và 17 bài viết. Các yêu cầu tải trước trang động từng tạo lỗi khi đổi màn hình liên tiếp trên Firefox và WebKit. Link vẫn điều hướng trong Next.js và tải dữ liệu khi người dùng chọn trang. Sau thay đổi, các bài kiểm tra Console và Network đều đạt.

## Phạm vi xác minh

- WebKit chạy trên Windows với profile iPhone 15. Safari trên thiết bị Apple và iPhone vật lý cần kiểm tra riêng. [Tài liệu trình duyệt Playwright](https://playwright.dev/docs/browsers), [Tài liệu giả lập thiết bị](https://playwright.dev/docs/emulation).
- TechVideo đang hiển thị các thẻ bài viết từ prototype. Bộ tài sản hiện có chỉ chứa ảnh tĩnh cho khu vực này.
- Xác thực, giao hàng, thanh toán và đặt đơn sử dụng dữ liệu demo. Frontend chạy ở chế độ mock hoặc kết nối .NET cục bộ. Dữ liệu cùng origin từ prototype cũ được đọc vào phiên bản mới khi chưa có dữ liệu Next.js.
- Canonical, Open Graph và sitemap dùng `SITE_URL` khi build để phát hành. Nếu chưa có URL, preview dùng localhost và chặn lập chỉ mục.
- Docker Compose đã qua kiểm tra cấu hình. Docker Desktop trả lỗi API engine ở máy kiểm thử nên việc khởi động cả stack bằng container còn chờ xác minh. Hai ứng dụng đã chạy trực tiếp trong Windows.
