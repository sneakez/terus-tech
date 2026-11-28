# Rà soát nghiệp vụ và giao diện TERUS TECH

| Dấu hiệu trong giao diện TERUS | Luồng vận hành |
| --- | --- |
| Chọn khu vực nhận hàng, đổi màu hoặc phiên bản | Kiểm tra tồn thực theo SKU. Quản lý đặt cách giao nhận, thời gian và phí theo chi nhánh. |
| Ước tính thu cũ | Khách chọn thiết bị cũ rồi gửi kiểm định. Nhân viên báo giá và khách xem lại trong tài khoản. |
| Gói bảo vệ, thiết bị của tôi, yêu cầu hỗ trợ | Giá và thời hạn được chốt theo đơn. Khách xem hiệu lực và gửi yêu cầu bảo hành theo mã đơn, rồi theo dõi trạng thái xử lý. |
| TePoint, hạng thành viên, giới thiệu bạn bè | Điểm và thưởng phát sinh khi đơn hoàn tất. Admin cấu hình tỉ lệ, thời hạn và hạng. |
| Tạo và tra cứu thẻ quà tặng | Thẻ có số dư và hạn dùng. Admin xem phát hành, sử dụng, hoàn tiền vào thẻ và trạng thái khóa. |
| Gallery, thông số so sánh, sản phẩm mua kèm | Nhân viên danh mục chỉnh nội dung kèm sản phẩm, ảnh và thông số xuất hiện tại trang sản phẩm và màn so sánh. |
| Khu sale và đồng hồ | Admin chọn sản phẩm, tiêu đề và giờ đóng khu trưng bày. |
| TechExplore, BuySmart, UseTech và chuyên mục video | Bài viết, ảnh và SEO dùng WordPress. Next.js hiển thị trên đường dẫn cửa hàng. |

Trang chi tiết đặt vùng giao nhận cạnh biến thể và đưa nút mua lên trước mô tả. Banner điện thoại giữ tỷ lệ ảnh có chữ. TechExplore có cụm bài nổi bật, chuyên mục và bài liên quan. Trang thẻ quà tặng có thẻ trực quan, các mệnh giá chọn nhanh và vùng kiểm tra số dư.

Mẫu tham chiếu là các luồng công khai của Croma về kiểm tra mã khu vực trên trang sản phẩm, gói bảo vệ và số dư còn lại trên thẻ quà tặng. [Giao hàng của Croma](https://www.croma.com/shipping-information) · [Croma ZipCare Protect](https://www.croma.com/zipcare-protect) · [Croma eGift Card](https://www.croma.com/giftcard).

Thu cũ, trả góp, TePoint, thẻ và hoàn tiền trong project sử dụng dữ liệu demo. WordPress có dữ liệu và đăng nhập riêng với cổng admin bán lẻ.

## Kiểm tra bản cập nhật

- Playwright Chrome đạt 21 bài, gồm toàn bộ tuyến trang của bộ kiểm thử cửa hàng, thu cũ, giao nhận, phân quyền, checkout, giỏ, so sánh, SEO và hover zoom.
- Mười hai màn hình admin được kiểm ở 360, 390, 768, 1024, 1440 và 1920 px. Bảng giữ vùng cuộn riêng khi cần.
- Firefox và WebKit đạt lượt kiểm 390 px. Menu mobile đạt trên Chrome và WebKit giả lập iPhone 15. Lượt WebKit sau bản sửa tra tồn chạy sạch Console và Network trong bộ kiểm thử.
- Backend đã kiểm tồn theo SKU, tích điểm, thưởng giới thiệu, đối soát hoàn tiền vào thẻ, gói bảo vệ tại thời điểm mua và lịch sale.
- WordPress PHP đã kiểm đăng nhập, đọc 17 bài mẫu, công bố bài nháp và áp dụng title, description, canonical và sitemap trên Next.js từ thiết lập SEO.
