# TERUS TECH

Prototype cửa hàng công nghệ dựa trên thiết kế TERUS TECH. Project dùng cấu trúc frontend, backend và tài liệu của Noxus-AWS.

| Thư mục | Nội dung |
| --- | --- |
| `frontend/` | Next.js App Router, React, TypeScript, tài sản Figma lưu cục bộ và kiểm thử Playwright |
| `backend/src/TerusTech.Api/` | .NET 10 Minimal API cho cửa hàng và cổng quản trị demo |
| `backend/tests/` | Collection Postman chạy với Next.js hoặc .NET cục bộ |
| `cms/` | WordPress riêng cho TechExplore, BuySmart, UseTech và thiết lập SEO |
| `docs/` | Hợp đồng API và kết quả rà soát |

## Chạy frontend

Yêu cầu Node.js 24 và npm.

```powershell
cd frontend
npm ci
npm run dev
```

Mở [TERUS TECH demo](http://127.0.0.1:3000). Biểu mẫu mặc định dùng API demo cùng origin trong Next.js.

## Chạy cùng backend

Mở terminal ở thư mục gốc của project. Dùng .NET 10 SDK.

```powershell
dotnet run --project backend/src/TerusTech.Api --urls http://127.0.0.1:5156
```

Trong terminal của frontend, đặt URL API và khởi động lại dev server.

```powershell
$env:TERUS_API_URL = 'http://127.0.0.1:5156'
npm run dev
```

Docker Compose có thể khởi động cả hai ứng dụng bằng `docker compose up --build` từ thư mục gốc. Biến `TERUS_DATA_DIR` cấu hình nơi backend lưu dữ liệu demo. [Hợp đồng biểu mẫu](docs/api/demo-forms.md).

## Cổng quản trị demo

Sau khi chạy frontend với backend .NET, mở [Admin TERUS TECH](http://127.0.0.1:3000/admin). Chọn **Quản lý** để điền mẫu hoặc dùng `admin@terus.test` và mật khẩu `TerusDemo!26`. Có thêm tài khoản kho Tân Phú, CSKH, danh mục và tài chính ngay trên màn hình đăng nhập. Biến tùy chọn `TERUS_ADMIN_PASSWORD` đổi mật khẩu dùng chung của dữ liệu mẫu.

Admin gồm tổng quan, đơn hàng, tồn kho theo SKU và chi nhánh, sản phẩm, voucher, khách hàng, hỗ trợ, nhân viên và nhật ký. Đơn mới từ cửa hàng xuất hiện trong admin. Trạng thái nhân viên cập nhật được đồng bộ tới trang tra cứu và lịch sử đơn trên trình duyệt đặt hàng. Sản phẩm đã công bố và voucher hoạt động hiển thị ở cửa hàng khi tải lại trang.

Dữ liệu demo cục bộ lưu trong `admin-commerce-v1.json` dưới `TERUS_DATA_DIR`. Dùng thông tin giả khi diễn tập. OTP, thanh toán và hoàn tiền đều dùng luồng mô phỏng. [Hợp đồng API admin](docs/api/admin-prototype.md).

## Kiểm tra

```powershell
# Chạy từ frontend/
npm run typecheck
npm run build
npx playwright install firefox webkit
npm run test:ui
```

Playwright dùng thêm Chrome đã cài trên máy. Có thể đặt `TERUS_TEST_URL` để kiểm thử một bản build đã chạy. Collection Postman mặc định gọi Next.js trên cổng 3000. Đổi biến `baseUrl` thành `http://127.0.0.1:5156` để gọi .NET trực tiếp.

Để chạy các bài admin với API đã kết nối, đặt `TERUS_TEST_MODE=backend` và dùng `npm run test:ui -- --project=chrome admin.spec.ts` trong frontend. Nên dùng thư mục dữ liệu demo mới cho lượt kiểm tra.

```powershell
# Chạy từ thư mục gốc
postman collection run backend/tests/demo-forms.postman_collection.json --env-var 'baseUrl=http://127.0.0.1:5156'
```

## Dữ liệu và SEO

Tài khoản, OTP `123456`, thanh toán và giao hàng là luồng demo. Giỏ, địa chỉ và danh sách đơn của phiên được giữ trên trình duyệt. Khi kết nối .NET, đơn mới, giữ tồn, trạng thái giao nhận và số dư thẻ quà tặng được lưu ở máy chủ demo.

Đặt `SITE_URL` thành origin chính thức để canonical, Open Graph, sitemap và robots dùng đúng tên miền. Preview mặc định chặn lập chỉ mục.

## WordPress và SEO

WordPress giữ nội dung bài, ảnh, tiêu đề và mô tả SEO, canonical và lựa chọn noindex. Frontend phục vụ `/explore`, `/guides` và `/article/{slug}` trên tên miền cửa hàng, cùng sitemap theo bài đã công bố. Admin bán lẻ có lối mở **Nội dung & SEO** khi đặt `TERUS_CMS_ADMIN_URL`.

Chạy WordPress bằng PHP cục bộ trên Windows từ thư mục gốc. Lần đầu, script chuẩn bị PHP, WordPress và plugin SQLite từ các nguồn chính thức.

```powershell
.\cms\start-preview.ps1
```

Mở [WordPress cục bộ](http://127.0.0.1:5180/wp-admin/) với tài khoản mẫu `admin` và mật khẩu `TerusContent!26`. Lần đầu khởi động sẽ nhập 17 bài TERUS. WordPress chạy trên localhost. Cơ sở dữ liệu `terus.sqlite` và ảnh tải lên nằm trong `cms/.preview-data/`. Thư mục này được bỏ qua khi đưa mã nguồn lên Git.

Trong terminal frontend kết nối WordPress trước khi khởi động Next.js.

```powershell
$env:TERUS_CMS_URL = 'http://127.0.0.1:5180'
$env:TERUS_CMS_ADMIN_URL = 'http://127.0.0.1:5180/wp-admin/'
npm run dev
```

Trong WordPress, gán chuyên mục **TechExplore**, **BuySmart**, **UseTech** hoặc **TechVideo** cho mỗi bài. Khung **SEO TERUS** được dùng cho bài viết. Mục **SEO cửa hàng** dùng cho từng đường dẫn như `/`, `/category/dien-thoai` hoặc `/product/mecha-neo`. Sau khi chọn **Công bố**, tải lại trang cửa hàng trong vài giây để thấy thay đổi. Dùng một đường dẫn cho mỗi thiết lập SEO.

WordPress cũng có cấu hình Docker riêng. Sau bước cài đặt trong WordPress, vào **Tools → Bài mẫu TERUS** để nhập nội dung đã chuẩn bị. Trong Docker, thiết lập **Discourage search engines** ở WordPress để hệ thống tìm kiếm tập trung vào các URL của cửa hàng.

```powershell
# Chạy từ thư mục gốc sau khi đặt TERUS_WP_DB_PASSWORD
docker compose -f cms/compose.yml up -d
docker compose -f docker-compose.yml -f cms/connect-storefront.yml up -d --build
```

Khi WordPress gián đoạn, Next.js dùng nội dung đi kèm frontend. Blog động, theo dõi hỗ trợ, giá thu cũ, TePoint, referral và sổ thẻ quà tặng cần dịch vụ tương ứng đang chạy. Xem [báo cáo bố cục](docs/audit/verification.md) và [ghi chú đối chiếu Croma](docs/audit/refinement-croma.md).
