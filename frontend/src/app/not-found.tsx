import Link from "../components/shop-link";

export default function NotFound() {
  return <main className="section not-found-page"><div className="container">
    <div className="empty-state"><p>404</p><h1>Không tìm thấy trang</h1><p>Đường dẫn đã thay đổi hoặc trang không tồn tại.</p><Link className="btn btn-primary" href="/">Về trang chủ</Link></div>
  </div></main>;
}
