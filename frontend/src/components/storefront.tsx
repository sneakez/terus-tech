"use client";

import Link from "./shop-link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { categories, catalogSearch, deliveryZones, figma, selectProducts } from "../lib/catalog";
import { zoneFor } from "../lib/commerce";
import { searchPath } from "../lib/paths";
import { useShop } from "../providers/shop";
import { ProductGrid } from "./product-card";
import { Icon, IconButton, Modal, ModalHeading } from "./ui";
import { CompareTray } from "../features/compare";

const navigation = [
  ["/category/all", "HÀNG MỚI VỀ"], ["/category/dien-thoai", "ĐIỆN THOẠI"], ["/category/laptop", "LAPTOP"],
  ["/category/phu-kien", "PHỤ KIỆN"], ["/gift-card", "THẺ QUÀ TẶNG"], ["/sale", "SALE"],
];
const shoppingLinks = [
  ["/sale", "Khuyến mãi"], ["/wishlist", "Sản phẩm yêu thích"], ["/compare", "So sánh sản phẩm"], ["/track", "Tra cứu đơn hàng"], ["/stores", "Tìm cửa hàng"],
  ["/gift-card", "Thẻ quà tặng"], ["/guides", "Hướng dẫn chọn mua"], ["/explore", "TechExplore"], ["/help", "Trợ giúp và hỗ trợ"],
];

function SearchOverlay({ close }: { close(): void }) {
  const [query, setQuery] = useState("");
  const { state, catalog, setState } = useShop();
  const router = useRouter();
  const search = query.trim();
  const items = search ? catalogSearch(search, catalog) : selectProducts(state.recent.length ? state.recent : ["iphone-16", "pixel-10", "iphone-17-pro", "iphone-air-black"], catalog);
  const heading = search ? "Kết quả tìm kiếm" : state.recent.length ? "Sản phẩm bạn đã xem gần đây" : "Sản phẩm nổi bật";
  function submit(event: FormEvent) {
    event.preventDefault();
    if (search) setState(previous => ({ ...previous, searches: [search, ...previous.searches.filter(term => term !== search)].slice(0, 8) }));
    close();
    router.push(searchPath(search));
  }
  return <Modal title="Tìm kiếm" kind="search-overlay" onClose={close}>
    <div className="overlay-panel">
      <div className="search-box-row">
        <form id="search-form" role="search" className="search-control" onSubmit={submit}>
          <input autoFocus className="search-input" aria-label="Tìm kiếm" aria-controls="search-suggestions" autoComplete="off" maxLength={120} placeholder="Tìm kiếm..." value={query} onChange={event => setQuery(event.target.value)} />
          <IconButton icon="search" label="Xem kết quả tìm kiếm" type="submit" />
        </form>
        <IconButton icon="close" label="Đóng tìm kiếm" onClick={close} />
      </div>
      <div className="search-content" id="search-suggestions" onClick={event => { if ((event.target as HTMLElement).closest("a")) close(); }}>
        {!search && <>
          {!!state.searches.length && <div className="search-history"><h2>Tìm kiếm gần đây</h2><div className="chip-row">
            {state.searches.map(term => <button key={term} className="search-chip" onClick={() => setQuery(term)}>{term}</button>)}
            <button className="text-button" onClick={() => setState(previous => ({ ...previous, searches: [] }))}>Xóa lịch sử</button>
          </div></div>}
          <h2>Từ khóa nổi bật hôm nay</h2><div className="chip-row">{["Bàn phím cơ", "iPhone", "Laptop", "Sạc dự phòng", "Tai nghe"].map(term => <button key={term} className="search-chip" onClick={() => setQuery(term)}>{term}</button>)}</div>
        </>}
        <h2>{heading}</h2>
        {search && <p className="visually-hidden" role="status">{items.length} sản phẩm phù hợp</p>}
        {items.length ? <ProductGrid items={items.slice(0, 4)} title={heading} railId="search-suggestions" showcase={!search && !state.recent.length} /> : <p className="search-empty">Không tìm thấy sản phẩm phù hợp. Thử tên sản phẩm hoặc danh mục khác.</p>}
        {search && items.length > 0 && <button type="submit" form="search-form" className="text-button search-all">Xem tất cả {items.length} kết quả →</button>}
      </div>
    </div>
  </Modal>;
}

export function DeliveryDialog({ close }: { close(): void }) {
  const { state, setState, toast } = useShop();
  const [postal, setPostal] = useState(state.postal);
  const [invalid, setInvalid] = useState(false);
  function choose(event: FormEvent) {
    event.preventDefault();
    if (!zoneFor(postal.trim())) { setInvalid(true); return; }
    setState(previous => ({ ...previous, postal: postal.trim() }));
    toast("Đã cập nhật khu vực nhận hàng");
    close();
  }
  return <Modal title="Chọn khu vực nhận hàng" kind="storefront-overlay" onClose={close}>
    <div className="storefront-dialog next-dialog-panel">
      <ModalHeading title="Chọn khu vực nhận hàng" close={close} />
      <p>Nhập mã bưu chính trong danh sách khu vực demo để xem lựa chọn giao hàng.</p>
      <form className="shop-form" onSubmit={choose}>
        <label>Mã bưu chính<input autoFocus required inputMode="numeric" pattern="[0-9]{5}" maxLength={5} value={postal} onChange={event => { setPostal(event.target.value); setInvalid(false); }} placeholder="70000" /></label>
        <div className="chip-row">{deliveryZones.map(zone => <button key={zone.code} type="button" className="search-chip" onClick={() => { setPostal(zone.code); setInvalid(false); }}>{zone.city} · {zone.code}</button>)}</div>
        {invalid && <p className="form-error" role="alert">Khu vực này chưa có trong dữ liệu giao hàng demo.</p>}
        <button className="btn btn-primary">Áp dụng</button>
      </form>
    </div>
  </Modal>;
}

function Header({ path }: { path: string }) {
  const { state } = useShop();
  const [menu, setMenu] = useState(false);
  const [modal, setModal] = useState<"search" | "delivery" | null>(null);
  const menuTrigger = useRef<HTMLButtonElement | null>(null);
  const count = state.cart.reduce((sum, item) => sum + item.qty, 0);
  const zone = zoneFor(state.postal);
  useEffect(() => {
    if (!menu) return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !modal) { setMenu(false); menuTrigger.current?.focus(); }
    };
    document.addEventListener("keydown", dismiss);
    return () => document.removeEventListener("keydown", dismiss);
  }, [menu, modal]);
  const menuProps = {
    icon: menu ? "close" : "menu" as const,
    label: "Danh mục và tiện ích",
    "aria-expanded": menu,
    "aria-controls": menu ? "shop-menu" : undefined,
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => { menuTrigger.current = event.currentTarget; setMenu(!menu); },
  } as const;
  return <>
    <header className="site-header">
      <div className="container header-inner">
        <div className="header-actions header-left"><IconButton id="compact-menu" className="menu-button" {...menuProps} /><IconButton id="compact-search" icon="search" label="Tìm kiếm" aria-haspopup="dialog" onClick={() => setModal("search")} /></div>
        <Link href="/" className="brand"><span>TERUS TECH</span></Link>
        <nav className="wide-nav" aria-label="Điều hướng chính"><IconButton id="wide-menu" {...menuProps} />
          {navigation.map(([href, label]) => <Link key={href} href={href} aria-current={path === href || path.startsWith(href + "/") ? "page" : undefined}>{label}</Link>)}
        </nav>
        <div className="header-actions">
          <button className="wide-search" aria-label="Mở tìm kiếm" aria-haspopup="dialog" onClick={() => setModal("search")}><span>Tìm kiếm...</span><Icon name="search" /></button>
          <IconButton className="header-delivery" icon="pin" label="Chọn khu vực nhận hàng" title={zone?.city} aria-haspopup="dialog" onClick={() => setModal("delivery")} />
          <Link href={state.identity ? "/account" : "/account/login"} className="icon-button" aria-label="Tài khoản"><Icon name="user" /></Link>
          <Link href="/cart" className="icon-button" aria-label="Giỏ hàng"><Icon name="bag" />{count > 0 && <span className="count-badge">{count}</span>}</Link>
        </div>
      </div>
    </header>
    {menu && <>
      <div className="shop-menu-backdrop" onClick={() => { setMenu(false); menuTrigger.current?.focus(); }} aria-hidden="true" />
      <nav className="mobile-menu shop-menu" id="shop-menu" aria-label="Danh mục và tiện ích" onClick={event => { if ((event.target as HTMLElement).closest("a")) setMenu(false); }}>
        <div className="shop-menu-inner">
          <section><h2>Danh mục sản phẩm</h2><div className="shop-menu-categories">{[...categories, { slug: "ban-phim", label: "Bàn phím" }, { slug: "tai-nghe", label: "Tai nghe" }, { slug: "dong-ho", label: "Đồng hồ" }].map(category => <Link key={category.slug} href={"/category/" + category.slug}>{category.label}</Link>)}</div></section>
          <section><h2>Tiện ích mua sắm</h2><button aria-haspopup="dialog" onClick={() => setModal("delivery")}>{zone?.city ?? "Chọn khu vực"}</button>{shoppingLinks.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}</section>
        </div>
      </nav>
    </>}
    {modal === "search" && <SearchOverlay close={() => setModal(null)} />}
    {modal === "delivery" && <DeliveryDialog close={() => setModal(null)} />}
  </>;
}

function Footer() {
  return <footer className="site-footer"><div className="container">
    <Link className="footer-logo brand" href="/">TERUS TECH</Link>
    <div className="footer-grid">
      <div><h4>Về chúng tôi</h4><ul><li><Link href="/stores">Tìm cửa hàng Terus Tech</Link></li><li>Thứ 2 – Thứ 7 | 9h – 18h</li><li>123 đường 13, Phường Tân Phú, Hồ Chí Minh</li></ul></div>
      <div><h4>Chính sách & điều khoản</h4><ul><li><Link href="/help/thanh-toan">Chính sách thanh toán</Link></li><li><Link href="/help/bao-hanh">Chính sách bảo hành</Link></li><li><Link href="/help/doi-tra">Chính sách đổi trả sản phẩm</Link></li><li><Link href="/help/bao-mat">Chính sách bảo mật thông tin</Link></li></ul></div>
      <div><h4>Chăm sóc khách hàng</h4><ul><li><Link href="/help">Các câu hỏi thường gặp</Link></li><li><Link href="/track">Tra cứu đơn hàng</Link></li><li><Link href="/guides">Hướng dẫn chọn mua</Link></li><li><Link href="/explore">TechExplore</Link></li></ul></div>
      <div><h4>Kết nối với chúng tôi</h4><ul><li><Link href="/explore/newsletter">Đăng ký nhận tin</Link></li><li><Link href="/account/support">Gửi yêu cầu hỗ trợ</Link></li></ul></div>
    </div>
    <div className="footer-bottom"><span>© Bản quyền thuộc về TERUS TECH</span><div className="footer-marks">
      {[["1283ff7c-5e1b-4f6a-84fb-541c27fddb95.png", "Mẫu dấu Bộ Công Thương"], ["9369c1af-ee9a-4d04-91e6-972b5c49f052.png", "Mẫu dấu DMCA"], ["eddc7a2f-a17d-45f0-8e32-64f8421eef4c.png", "Mẫu dấu tín nhiệm mạng"]].map(([file, label]) => <img key={file} src={figma + file} alt={label} loading="lazy" />)}
    </div></div>
  </div></footer>;
}

function DockClearance({ path }: { path: string }) {
  useEffect(() => {
    const app = document.getElementById("app")!;
    const docks = ".compare-tray, .compare-reopen, .product-buy-dock";
    const resize = new ResizeObserver(measure);
    function measure() {
      const height = Math.max(0, ...Array.from(app.querySelectorAll(docks), dock => {
        const box = dock.getBoundingClientRect();
        const style = getComputedStyle(dock);
        return box.height > 0 && style.visibility !== "hidden" ? Math.ceil(box.height + (parseFloat(style.bottom) || 0)) + 10 : 0;
      }));
      app.style.setProperty("--dock-clearance", height + "px");
      document.documentElement.style.setProperty("--dock-clearance", height + "px");
    }
    function observe() {
      resize.disconnect();
      for (const dock of app.querySelectorAll(docks)) resize.observe(dock);
      measure();
    }
    const updates = new MutationObserver(observe);
    updates.observe(app, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    window.addEventListener("resize", measure);
    observe();
    return () => { resize.disconnect(); updates.disconnect(); window.removeEventListener("resize", measure); app.style.removeProperty("--dock-clearance"); document.documentElement.style.removeProperty("--dock-clearance"); };
  }, [path]);
  return null;
}

export function Storefront({ children }: { children: ReactNode }) {
  const path = usePathname();
  if (path === "/admin" || path.startsWith("/admin/")) return children;
  return <div id="app"><div className="shell">
    <a href="#main-content" className="skip-link">Bỏ qua điều hướng</a>
    <Header key={path} path={path} />
    <div id="main-content" tabIndex={-1}>{children}</div>
    <Footer />
    <CompareTray path={path} />
    <DockClearance path={path} />
  </div></div>;
}
