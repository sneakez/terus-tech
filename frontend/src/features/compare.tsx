"use client";

import Link from "../components/shop-link";
import { useState, type CSSProperties } from "react";
import { catalogSearch, maxCompare, sampleComparison, selectProducts } from "../lib/catalog";
import { money } from "../lib/commerce";
import { useShop } from "../providers/shop";
import { Breadcrumb, ButtonLink, Icon, IconButton, Modal, ModalHeading } from "../components/ui";

function Picker({ close }: { close(): void }) {
  const { state, catalog, toggleCompare } = useShop();
  const [query, setQuery] = useState("");
  const first = selectProducts(state.compare, catalog)[0]?.categorySlug;
  const items = catalogSearch(query, catalog).filter(item => !state.compare.includes(item.id))
    .sort((a, b) => Number(b.categorySlug === first) - Number(a.categorySlug === first));
  return <Modal title="Thêm sản phẩm để so sánh" kind="compare-picker-overlay" onClose={close}>
    <div className="compare-picker">
      <ModalHeading className="compare-picker-header" title="Thêm sản phẩm để so sánh" close={close} />
      <div className="compare-picker-search"><input autoFocus aria-label="Tìm sản phẩm để so sánh" className="search-input" type="search" placeholder="Tìm sản phẩm…" value={query} onChange={event => setQuery(event.target.value)} /></div>
      <div className="compare-picker-results">
        {!items.length && <p className="compare-picker-empty" role="status">Không tìm thấy sản phẩm phù hợp.</p>}
        {items.map(item => <button className="compare-picker-option" key={item.id} onClick={() => { toggleCompare(item.id); close(); }}>
          <img src={item.image} alt="" loading="lazy" /><span><span className="visually-hidden">Thêm </span>{item.name}<strong>{money(item.price)}</strong></span><Icon name="plus" />
        </button>)}
      </div>
    </div>
  </Modal>;
}

export function CompareTray({ path }: { path: string }) {
  const { state, catalog, setState, toggleCompare } = useShop();
  const [picker, setPicker] = useState(false);
  const items = selectProducts(state.compare, catalog);
  const page = path.split("/")[1];
  if (!items.length || !["", "sale", "category", "search", "product", "wishlist"].includes(page)) return null;
  function collapse(closed: boolean) { setState(previous => ({ ...previous, compareClosed: closed })); }
  if (state.compareClosed) return <button className="btn btn-primary compare-reopen" aria-expanded={false} onClick={() => collapse(false)}><Icon name="compare" /> So sánh ({items.length})</button>;
  return <>
    <aside className="compare-tray tray-enter" aria-labelledby="compare-tray-title" onKeyDown={event => { if (event.key === "Escape") collapse(true); }}>
      <div className="compare-tray-inner">
        <div className="compare-tray-header"><h2 id="compare-tray-title">So sánh sản phẩm</h2><span>{items.length}/{maxCompare}</span>
          <IconButton icon="close" label="Thu gọn khay so sánh" className="compare-tray-close" aria-expanded={true} onClick={() => collapse(true)} />
        </div>
        <div className="compare-tray-body">
          <div className="compare-items" role="group" aria-label="Các ô so sánh" style={{ "--compare-slot-count": maxCompare } as CSSProperties}>
            {items.map(product => <div key={product.id} className="compare-item">
              <Link href={"/product/" + product.id} className="compare-item-link"><img src={product.image} alt="" /><span className="compare-item-name">{product.name}</span><strong>{money(product.price)}</strong></Link>
              <IconButton icon="close" label={"Bỏ " + product.name + " khỏi so sánh"} className="compare-item-remove" onClick={() => toggleCompare(product.id)} />
            </div>)}
            {Array.from({ length: maxCompare - items.length }, (_, index) => <button key={index} className="compare-add" aria-label="Thêm sản phẩm" aria-haspopup="dialog" tabIndex={index === 0 ? 0 : -1} onClick={() => setPicker(true)}><Icon name="plus" /></button>)}
          </div>
          <div className="compare-tray-actions">
            {items.length >= 2 ? <ButtonLink href="/compare" className="btn btn-primary">So sánh</ButtonLink> : <button className="btn btn-primary" disabled>So sánh</button>}
            <button className="btn compare-clear" onClick={() => setState(previous => ({ ...previous, compare: [] }))}>Xóa tất cả</button>
            {items.length < 2 && <p className="compare-tray-hint">Chọn thêm 1 sản phẩm để so sánh.</p>}
          </div>
        </div>
      </div>
    </aside>
    {picker && <Picker close={() => setPicker(false)} />}
  </>;
}

const aliases: Record<string, string[]> = { "Chip xử lý (CPU)": ["Chip", "CPU"], "Dung lượng lưu trữ": ["Ổ cứng"] };
const specGroups: [string, string[]][] = [
  ["Cấu hình & Bộ nhớ", ["Hệ điều hành", "Chip xử lý (CPU)", "Tốc độ CPU", "Chip đồ họa (GPU)", "RAM", "Dung lượng lưu trữ", "Dung lượng còn lại (khả dụng) khoảng"]],
  ["Camera & Màn hình", ["Camera", "Màn hình"]], ["Pin & Sạc", ["Pin"]], ["Tiện ích", ["Bảo hành"]], ["Kết nối", ["Kết nối"]], ["Thiết kế & Chất liệu", ["Layout", "Keycap", "Kháng nước"]],
];

export function Comparison() {
  const { state, catalog, setState, toggleCompare, ready } = useShop();
  const [picker, setPicker] = useState(false);
  const products = selectProducts(state.compare, catalog);
  const grouped = new Set([...specGroups.flatMap(([, keys]) => keys), ...Object.values(aliases).flat()]);
  const extras = [...new Set(products.flatMap(product => Object.keys(product.specs)))].filter(key => !grouped.has(key));
  const value = (specs: Record<string, string>, key: string) => [key, ...(aliases[key] ?? [])].map(alias => specs[alias]).find(Boolean);
  const sections: [string, string[]][] = [...specGroups, ["Thông số khác", extras]];
  const groups = sections.map(([title, keys]) => [title, keys.filter(key => products.some(product => value(product.specs, key)))] as const).filter(([, keys]) => keys.length);
  const add = products.length < maxCompare && <button className="btn compare-results-add" aria-haspopup="dialog" onClick={() => setPicker(true)}><Icon name="plus" /> Thêm sản phẩm</button>;
  return <main className="compare-page section"><div className="container">
    <Breadcrumb items={[["So sánh sản phẩm"]]} />
    <h1>So sánh sản phẩm</h1>
    <div className="compare-detail-heading"><h2 className="compare-detail-title">Chi tiết sản phẩm</h2>{add}</div>
    {products.length < 2 && <p>Chọn ít nhất 2 sản phẩm để so sánh.</p>}
    {ready && products.length === 0 && <button className="btn" onClick={() => setState(previous => ({ ...previous, compare: sampleComparison }))}>Xem so sánh mẫu</button>}
    {!!products.length && <div className="compare-card-grid" style={{ "--compare-card-columns": Math.max(4, products.length) } as CSSProperties}>
      {products.map(product => <article key={product.id}><button className="compare-remove" aria-label={"Bỏ " + product.name + " khỏi so sánh"} onClick={() => toggleCompare(product.id)}>×</button>
        <Link href={"/product/" + product.id} className="compare-image">{product.hot && <span className="hot-badge">HOT</span>}<img src={product.image} alt={product.name} /></Link>
        <h3>{product.name}</h3><strong>{money(product.price)}</strong><span>★ {product.rating} ({product.reviews} đánh giá)</span>
      </article>)}
    </div>}
    {groups.map(([title, keys], index) => <details key={title} className="compare-spec-accordion" open={index === 0 ? true : undefined}><summary>{title}</summary>
      <div className="compare-spec-scroll" tabIndex={0} aria-label={title}><div className="compare-spec-grid" style={{ "--compare-columns": products.length } as CSSProperties}>
        <div><b>Thông số</b>{products.map(product => <span key={product.id}><b>{product.name}</b></span>)}</div>
        {keys.map(key => <div key={key}><b>{key === "Layout" ? "Bố cục" : key}</b>{products.map(product => <span key={product.id}>{value(product.specs, key) ?? "—"}</span>)}</div>)}
      </div></div>
    </details>)}
  </div>{picker && <Picker close={() => setPicker(false)} />}</main>;
}
