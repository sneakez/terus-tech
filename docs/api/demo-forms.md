# TERUS TECH Demo API

Frontend gửi JSON đến `POST /api/forms/{action}` trên cùng origin. Next.js xử lý bằng dữ liệu demo khi `TERUS_API_URL` để trống. Khi có cấu hình, request hợp lệ được chuyển đến backend .NET.

| Action | Trường bắt buộc | Kết quả |
| --- | --- | --- |
| `login` | `identity` là email hoặc số điện thoại, `password` từ 6 đến 128 ký tự | Mở phiên demo trong trình duyệt |
| `register` | `name`, `identity`, `password` | Chuyển sang bước nhập OTP |
| `forgot` | `identity` | Chuyển sang bước nhập OTP |
| `verify` | `identity`, `code` | Xác minh bằng mã demo `123456` |
| `newsletter` | `email` | Xác nhận đăng ký demo |
| `support` | `type`, `message` 10–600 ký tự. `order` là tùy chọn, tối đa 24 ký tự | Mã yêu cầu |
| `review` | `product`, `name`, `rating` nguyên từ 1 đến 5, `text` 5–400 ký tự | Xác nhận đánh giá |
| `checkout` | `name`, `email`, `phone`, `mode`, `payment`, `items` gồm `id`, `qty`. Giao đến nhà cần `city`, `address`. Giao nhanh và nhận tại cửa hàng cần `postal` | Mã đơn demo |

`GET /health` trả về `{"status":"ok","mode":"demo"}` trên backend. Form phản hồi `200` với `{"message":"…","mode":"mock"|"backend","reference":"…"}`. `reference` chỉ có ở checkout và gửi hỗ trợ. Phản hồi `400` cho dữ liệu sai, `404` cho action chưa biết và `503` khi backend đã cấu hình bị gián đoạn.

Khi chạy mock, giỏ, tài khoản demo, chi tiết đơn, đánh giá, hỗ trợ và thẻ quà tặng tồn tại ở trình duyệt hiện tại. Khi chạy .NET, backend lưu thông tin khách demo, đơn và yêu cầu hỗ trợ vào dữ liệu vận hành cục bộ. Phản hồi checkout có thêm `trackingToken`, tổng tiền trên máy chủ và các dòng sản phẩm đã chốt. Backend có thể trả `409` khi tồn kho hoặc điều kiện áp dụng voucher thay đổi. Đăng nhập khách demo chấp nhận email hoặc số điện thoại hợp lệ và mật khẩu từ 6 ký tự. [API vận hành](admin-prototype.md).
