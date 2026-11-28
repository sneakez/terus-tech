# API vận hành TERUS TECH

Next.js dùng cùng origin với trình duyệt và chuyển request đến backend .NET. Tài khoản nhân viên dùng cookie riêng. Mỗi request admin đọc vai trò và chi nhánh hiện tại trên máy chủ.

| Đường dẫn | Thao tác |
| --- | --- |
| `POST /api/admin/session` · `GET /api/admin/session` · `POST /api/admin/logout` | Đăng nhập nhân viên, đọc phiên, đăng xuất |
| `GET /api/admin/workspace` | Dữ liệu vận hành theo quyền và chi nhánh |
| `POST /api/admin/orders/{code}/status` | Chuyển trạng thái hợp lệ, xử lý phần tồn giữ |
| `POST /api/admin/orders/{code}/refund` | Duyệt hoàn tiền demo khi đủ điều kiện |
| `PUT /api/admin/inventory/{id}` | Điều chỉnh tồn thực tế của một SKU tại một chi nhánh |
| `POST /api/admin/products` · `PUT /api/admin/products/{id}` | Tạo, chỉnh sửa và công bố sản phẩm |
| `POST /api/admin/promotions` · `PUT /api/admin/promotions/{code}` | Tạo, cập nhật và bật tắt voucher giảm tiền |
| `PATCH /api/admin/tickets/{code}` | Nhận và xử lý yêu cầu hỗ trợ, đổi trả, bảo hành |
| `POST /api/admin/staff` · `PUT /api/admin/staff/{email}` | Cấp tài khoản mẫu, đổi vai trò hoặc trạng thái |
| `GET /api/shop/catalog` | Sản phẩm đã công bố và voucher đang hoạt động |
| `GET /api/shop/orders/{code}` · `POST /api/shop/orders/{code}/cancel` | Theo dõi hoặc hủy đơn bằng token dành riêng cho đơn |

Checkout giữ tương thích với `POST /api/forms/checkout` hiện tại. Trường `items` có thể kèm màu, phiên bản và gói bảo vệ. Máy chủ tính giá và kiểm tồn, rồi trả mã đơn, token theo dõi, tổng tiền và các dòng đã chốt. Mã gửi lặp trên cùng yêu cầu sẽ trả về đơn đã có. Đây là mẫu cục bộ. Số dư thẻ quà tặng và OTP khách dùng dữ liệu demo.

Backend ghi dữ liệu vận hành vào `admin-commerce-v1.json` dưới `TERUS_DATA_DIR`. Lần chạy đầu có đơn, cửa hàng, hàng tồn và yêu cầu hỗ trợ mẫu. Nhật ký ghi trạng thái và tài khoản nhân viên thực hiện. Màn hình tài chính xử lý trạng thái mô phỏng.

## Chức năng bán lẻ

| Đường dẫn | Hành vi |
| --- | --- |
| `POST /api/shop/availability` | Kiểm tra số lượng yêu cầu của một SKU, gồm màu, phiên bản và mã vùng. Phản hồi chứa cách nhận khả dụng và phí giao nhanh. |
| `PUT /api/admin/delivery/{code}` | Quản lý cập nhật giao nhanh, nhận tại cửa hàng, thời gian và phí. Checkout đối chiếu với cùng cấu hình. |
| `GET /api/shop/member` · `PUT /api/admin/loyalty` | Thành viên dùng token của phiên demo. Quản lý đặt quy tắc tích điểm, thưởng giới thiệu, thời hạn và mốc hạng. |
| `POST /api/shop/trade-ins/quote` · `POST /api/shop/trade-ins` | Ước tính theo mẫu thiết bị cũ, tuổi và tình trạng. Gửi yêu cầu với email và mã gửi lặp. |
| `GET /api/shop/trade-ins/{code}` · `PATCH /api/admin/trade-ins/{code}` | Khách dùng token theo dõi. Quản lý hoặc CSKH nhận kiểm định, báo giá, từ chối hoặc hoàn tất. |
| `GET /api/shop/support/{code}` | Khách dùng token phát hành cùng yêu cầu hỗ trợ để đọc trạng thái. |
| `POST /api/shop/gifts` · `GET /api/shop/gifts/{code}` · `PUT /api/admin/gifts/{id}` | Phát hành, đọc số dư, khóa và mở thẻ demo. Tài khoản tài chính và quản lý xem sổ giao dịch với mã che. |
| `PUT /api/admin/campaign` | Quản lý hoặc nhân viên danh mục lưu khu trưng bày sale có giờ kết thúc. Giá bán vẫn lấy từ sản phẩm. |

Checkout chấp nhận mã `referral` trên đơn đầu tiên và lưu thông tin gói bảo vệ tại lúc mua. Khi hoàn tất, TePoint được ghi theo giá trị đơn sau giảm, trừ phí giao hàng. Khi hoàn tiền, hệ thống tính lại số dư TePoint và chi tiêu lên hạng. Số điểm lưu trong giao dịch ghi nhận thời hạn lúc cấp điểm.

## WordPress

WordPress cung cấp `GET /?rest_route=/terus/v1/content` cho danh sách bài và quy tắc SEO đã công bố. `GET /?rest_route=/terus/v1/articles/{slug}` trả nội dung đã lọc qua `wp_kses_post`. Plugin và dữ liệu nhập mẫu nằm trong `cms/wordpress/mu-plugins`. Frontend gọi REST API phía máy chủ với `TERUS_CMS_URL`. [Tài liệu REST API WordPress](https://developer.wordpress.org/rest-api/extending-the-rest-api/adding-custom-endpoints/).
