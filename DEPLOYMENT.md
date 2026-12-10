# Triển khai độc lập TERUS TECH

## Cấu hình

- Cấp cấu hình backend qua `APP_CONFIG_ENV_FILE`, mặc định `.env.production.local` đã được bỏ qua trong Git. Khi triển khai qua công cụ quản lý container, cấp các khóa tương đương từ kho bí mật.
- Tài khoản và phạm vi ban đầu cần `TerusStaff__0__Email`, `TerusStaff__0__Name`, `TerusStaff__0__Role=manager`, `TerusStaff__0__PasswordHash`, `TerusBranches__0__Code`, `TerusBranches__0__City`, `TerusBranches__0__District`, `TerusBranches__0__Store`. Tăng chỉ số `__0__` để bổ sung tài khoản.
- `PasswordHash` dùng định dạng ASP.NET Core Identity PasswordHasher V3. Tạo hash bằng `new PasswordHasher<string>().HashPassword(username, password)` trong một công cụ nội bộ có nhập mật khẩu ẩn. Chỉ cấp hash qua cấu hình backend.
- Đặt `ASPNETCORE_ENVIRONMENT=Production` trước khi chạy Compose. Đặt frontend sau reverse proxy HTTPS và chuyển tiếp nguyên host. Cổng mặc định của Compose bind loopback. Các cookie phiên ở Production có cờ Secure.
- Dùng một replica backend với volume bền vững `/app/data`. Lưu cùng volume cả dữ liệu và khóa phiên. Sao lưu trước khi cập nhật, và khôi phục thử vào volume riêng. Nếu sao lưu ở mức file, dừng backend trước khi sao chép toàn bộ volume để giữ nhất quán các file SQLite.

```powershell
$env:ASPNETCORE_ENVIRONMENT = 'Production'
docker compose config --quiet
docker compose up -d --build --wait
docker compose ps
```

## Nghiệm thu

Kiểm tra endpoint backend `/health` trả 200. Mở frontend qua HTTPS. Kiểm tra đăng nhập thành công với tài khoản đã cấp, đăng nhập sai bị từ chối, và dữ liệu vẫn còn sau khi khởi động lại backend.

Đặt biến Compose `SITE_URL` bằng URL HTTPS công khai của cửa hàng. Gateway chuyển toàn bộ yêu cầu tới frontend, gồm cả các tuyến `/api`. Tạo sản phẩm và số lượng tồn bằng tài khoản quản trị. Đặt đơn COD, xử lý đơn rồi tra cứu bằng mã và token của đơn. Production dùng `commerce.db`. Development tự nhập `admin-commerce-v1.json` vào `commerce-demo.db` ở lần mở đầu và giữ file cũ.

## Phần cần cấu hình thêm

OTP, thanh toán online, hoàn tiền qua cổng, quà tặng trả tiền và tích điểm dựa trên tài khoản khách cần tích hợp ngoài.
