"use client";

import Link from "../components/shop-link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { catalogSearch, categoryProducts, editorial, figma, productBrand, selectProducts, type Product, type Story } from "../lib/catalog";
import { deliveryOptions, discount, type Delivery } from "../lib/commerce";
import { searchPath, type ShopRoute } from "../lib/paths";
import { useShop } from "../providers/shop";
import { ProductGrid } from "../components/product-card";
import { Breadcrumb, Empty, Modal, ModalHeading } from "../components/ui";
import { phoneShelf } from "./home";
import { SaleCountdown } from "../components/countdown";
import { EditorialCards } from "./editorial";

const prices: [string, string][] = [
  ["", "Giá"], ["0-10000000", "Dưới 10 triệu"], ["10000000-20000000", "10 đến 20 triệu"],
  ["20000000-30000000", "20 đến 30 triệu"], ["30000000-40000000", "30 đến 40 triệu"], ["40000000", "Từ 40 triệu"],
];
const sorters: Record<string, (a: Product, b: Product) => number> = {
  ascending: (a, b) => a.price - b.price, descending: (a, b) => b.price - a.price, discount: (a, b) => discount(b) - discount(a),
  rating: (a, b) => b.rating - a.rating || b.reviews - a.reviews, popular: (a, b) => b.reviews - a.reviews,
};
type Filter = "price" | "brand" | "discount" | "category" | "rating" | "delivery" | "sort";
type Filters = Partial<Record<Filter, string>>;

function PhoneLanding({ articles }: { articles?: Story[] }) {
  const { catalog } = useShop();
  const cards = (articles ?? editorial.slice(3, 6)).slice(0, 3);
  const promotions = [
    ["848a271b-09a5-4a4d-8a98-bf6dd3ef368f.png", "Samsung Galaxy S26 Ultra"], ["6b3bc0a0-e24f-4895-93eb-38409a843d97.png", "Motorola"],
    ["9be36831-a7e4-48c2-be5c-f60d03a3e5da.png", "vivo"], ["08d2f8df-e0e0-4535-be0a-c50012774688.png", "Ưu đãi công nghệ"],
    ["46f549e8-cbcd-4cba-927b-1148339e204a.png", "Apple iPhone"],
  ];
  return <main className="catalog-page phone-landing"><div className="container">
    <Breadcrumb items={[["Điện thoại"]]} />
    <header className="phone-landing-head"><div><h1>Điện thoại</h1><p>Chọn điện thoại theo nhu cầu, ngân sách và khu vực nhận hàng.</p></div>
      <Link className="btn btn-primary" href="/category/dien-thoai/san-pham">Xem tất cả điện thoại</Link>
    </header>
    <section><h2>Điện thoại mới ra mắt</h2><div className="phone-tiles">{promotions.slice(0, 3).map(([file, label]) => <Link href="/sale" key={file}><img src={figma + file} alt={label} /></Link>)}</div></section>
    <section><h2>Điện thoại nổi bật</h2><ProductGrid items={selectProducts(phoneShelf.map(item => item.id), catalog)} /></section>
    <section><h2>Chọn theo khoảng giá</h2><div className="phone-price-tiles">{prices.slice(1, 5).map(([value, title]) => <Link key={value} href={"/category/dien-thoai/san-pham/" + value}><strong>{title}</strong></Link>)}</div></section>
    <section><h2>Khám phá phụ kiện điện thoại</h2><ProductGrid items={selectProducts(["power-bank-urbn", "magsafe-power", "apple-usbc-20w", "apple-magsafe-case"], catalog)} /></section>
    <section><h2>Ưu đãi nổi bật</h2><div className="phone-feature-links">{promotions.slice(3).map(([file, label]) => <Link href="/sale" key={file}>
      <img src={figma + file} alt="" loading="lazy" /><span>{label} →</span>
    </Link>)}</div></section>
    {!!cards.length && <section><h2>Khám phá công nghệ</h2><EditorialCards cards={cards} /></section>}
    <Link className="figma-pill phone-all" href="/category/dien-thoai/san-pham">Xem tất cả điện thoại →</Link>
  </div></main>;
}

export function Browse({ route, query, articles }: { route: ShopRoute; query: string; articles?: Story[] }) {
  if (route.kind === "category" && route.slug === "dien-thoai" && route.tab !== "san-pham") return <PhoneLanding articles={articles} />;
  return <Catalog key={route.path + "?" + query} route={route} query={query} />;
}

function Catalog({ route, query }: { route: ShopRoute; query: string }) {
  const router = useRouter();
  const { state, catalog, store, setState } = useShop();
  const [input, setInput] = useState(query);
  const [filter, setFilter] = useState<Filters>({ price: route.price });
  const [draft, setDraft] = useState<Filters | null>(null);
  const [limit, setLimit] = useState(12);
  const items = route.kind === "search" ? catalogSearch(query, catalog) : route.kind === "sale" ? catalog.filter(product => discount(product) > 0) : categoryProducts(route.slug, catalog);
  const options: Record<Filter, [string, string][]> = {
    price: prices,
    brand: [["", "Thương hiệu"], ...[...new Set(items.map(productBrand).filter(Boolean))].sort((a, b) => a.localeCompare(b, "vi")).map(brand => [brand, brand] as [string, string])],
    discount: [["", "Giảm giá"], ["10", "Giảm từ 10%"], ["20", "Giảm từ 20%"], ["30", "Giảm từ 30%"]],
    category: [["", "Loại sản phẩm"], ...new Map(items.map(item => [item.categorySlug, item.category] as const)).entries()],
    rating: [["", "Đánh giá"], ["4.5", "Từ 4,5 sao"], ["4.8", "Từ 4,8 sao"], ["4.9", "Từ 4,9 sao"]],
    delivery: [["", "Hình thức nhận hàng"], ["express", "Giao nhanh trong 24 giờ"], ["pickup", "Nhận tại cửa hàng"]],
    sort: [["", "Mặc định"], ["ascending", "Giá tăng dần"], ["descending", "Giá giảm dần"], ["discount", "Giảm nhiều nhất"], ["rating", "Đánh giá cao"], ["popular", "Nhiều đánh giá nhất"]],
  };
  const [low, high = Infinity] = (filter.price ?? "").split("-").map(Number);
  const filtered = items.filter(product =>
    (!filter.price || product.price >= low && product.price < high) &&
    (!filter.brand || productBrand(product) === filter.brand) &&
    (!filter.discount || discount(product) >= Number(filter.discount)) &&
    (!filter.category || product.categorySlug === filter.category) &&
    (!filter.rating || product.rating >= Number(filter.rating)) &&
    (!filter.delivery || deliveryOptions(state.postal, [product], catalog, store?.branches).includes(filter.delivery as Delivery)));
  if (filter.sort && sorters[filter.sort]) filtered.sort(sorters[filter.sort]);
  const active = (Object.keys(options) as Filter[]).filter(key => key !== "sort" && filter[key]);
  const visible = filtered.slice(0, limit);
  const heading = route.kind === "search" && query ? `Kết quả cho “${query}”` : route.title;
  function apply(next: Filters) { setFilter(next); setLimit(12); }
  function select(name: Filter, form: Filters, change: (next: Filters) => void) {
    return <select className="filter-chip" aria-label={name === "sort" ? "Sắp xếp" : options[name][0][1]} value={form[name] ?? ""} onChange={event => change({ ...form, [name]: event.target.value })}>
      {options[name].map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select>;
  }
  function search(event: FormEvent) {
    event.preventDefault();
    const term = input.trim();
    if (term) setState(previous => ({ ...previous, searches: [term, ...previous.searches.filter(item => item !== term)].slice(0, 8) }));
    router.push(searchPath(term));
  }
  return <main className="catalog-page"><div className="container">
    <Breadcrumb items={[[route.title]]} />
    <h1>{heading}</h1>
    {route.kind === "sale" && <div className="catalog-intro"><p>{store?.campaign?.title ?? "Ưu đãi trên các sản phẩm công nghệ."}</p>
      {(store?.campaign || !store) && <SaleCountdown endsAt={store?.campaign?.endsAt} />}
    </div>}
    {route.kind === "search" && <form className="next-search-page" onSubmit={search} role="search"><input aria-label="Từ khóa" maxLength={120} value={input} onChange={event => setInput(event.target.value)} placeholder="Tìm tên sản phẩm hoặc danh mục" /><button className="btn btn-primary">Tìm kiếm</button></form>}
    <div className="catalog-toolbar"><button className="filter-chip" aria-haspopup="dialog" onClick={() => setDraft(filter)}>Bộ lọc{active.length ? " (" + active.length + ")" : ""}</button>
      {select("price", filter, apply)}{options.brand.length > 1 && select("brand", filter, apply)}{select("discount", filter, apply)}{select("sort", filter, apply)}
    </div>
    {!!active.length && <div className="chip-row catalog-active-filters">{active.map(key => <button className="filter-chip" key={key} onClick={() => apply({ ...filter, [key]: "" })}>{options[key].find(([value]) => value === filter[key])?.[1] ?? filter[key]} ×</button>)}<button className="text-button" onClick={() => apply({ sort: filter.sort })}>Xóa bộ lọc</button></div>}
    <p className="catalog-count" role="status">Hiển thị {visible.length} trên {filtered.length} sản phẩm phù hợp</p>
    {visible.length ? <ProductGrid items={visible} /> : <Empty title="Không tìm thấy sản phẩm">Thử đổi từ khóa hoặc bỏ bớt bộ lọc.</Empty>}
    {visible.length < filtered.length && <div className="catalog-more"><button className="btn" onClick={() => setLimit(limit + 12)}>Xem thêm sản phẩm</button></div>}
    {draft && <Modal title="Bộ lọc sản phẩm" kind="storefront-overlay" onClose={() => setDraft(null)}><div className="storefront-dialog next-dialog-panel">
      <ModalHeading title="Bộ lọc sản phẩm" close={() => setDraft(null)} />
      <form className="shop-form" onSubmit={event => { event.preventDefault(); apply(draft); setDraft(null); }}>
        <div className="facet-grid">{(Object.keys(options) as Filter[]).filter(key => key !== "sort" && options[key].length > 1).map(key => <label key={key}>{options[key][0][1]}{select(key, draft, setDraft)}</label>)}</div>
        {!state.postal && <p className="form-note">Chọn khu vực để kiểm tra giao nhanh và nhận tại cửa hàng.</p>}
        <div className="shop-form-actions"><button type="button" className="btn" onClick={() => setDraft({ sort: draft.sort })}>Xóa bộ lọc</button><button className="btn btn-primary">Áp dụng</button></div>
      </form>
    </div></Modal>}
  </div></main>;
}

export function Wishlist() {
  const { state, catalog } = useShop();
  const items = selectProducts(state.wishlist, catalog);
  return <main className="catalog-page section"><div className="container"><Breadcrumb items={[["Sản phẩm yêu thích"]]} /><h1>Sản phẩm yêu thích</h1>
    {items.length ? <ProductGrid items={items} /> : <Empty title="Danh sách yêu thích đang trống">Nhấn biểu tượng trái tim trên sản phẩm để lưu lại.</Empty>}
  </div></main>;
}
