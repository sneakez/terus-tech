"use client";

import Link from "../components/shop-link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ComponentPropsWithoutRef, type CSSProperties, type FormEvent, type PointerEvent } from "react";
import { imageViews, iphoneBundle, sampleReviews, selectProducts, type Product } from "../lib/catalog";
import { carePlan, dateLabel, defaultSelection, deliveryOptions, deliveryTiming, money, variantPrice, variantTitle, zoneFor } from "../lib/commerce";
import type { Availability } from "../lib/retail";
import { useShop } from "../providers/shop";
import { useFormSubmission } from "../services/forms";
import { readAvailability } from "../services/shop-operations";
import { Feedback, Field, formValues } from "../components/forms";
import { ProductGrid } from "../components/product-card";
import { DeliveryDialog } from "../components/storefront";
import { Breadcrumb, Icon, IconButton, Modal, ModalHeading } from "../components/ui";
import { TradeDialog } from "./trade-in";

type ImageView = ReturnType<typeof imageViews>[number];

function ImageFrame({ view, decorative, ...props }: ComponentPropsWithoutRef<"span"> & { view: ImageView; decorative?: boolean }) {
  return <span {...props} className="gallery-frame" data-image-view={view.frame ?? "full"}><img src={view.src} alt={decorative ? "" : view.label} draggable={false} /></span>;
}

function zoomOrigin(point: number, magnification: number) {
  const origin = (point * magnification - .5) / (magnification - 1);
  return Math.min(1, Math.max(0, origin)) * 100 + "%";
}

function Gallery({ product }: { product: Product }) {
  const { state, toggleWish, toggleCompare } = useShop();
  const [index, setIndex] = useState(0);
  const [preview, setPreview] = useState(false);
  const gesture = useRef<[number, number] | null>(null);
  const gallery = useRef<HTMLDivElement>(null);
  const dismissedZoom = useRef(false);
  const views = imageViews(product);
  const chosen = views[index];
  const magnification = chosen.frame === "neo-mouse" ? 1.3 : chosen.frame ? 1.7 : 2.15;
  const wish = state.wishlist.includes(product.id);
  const compare = state.compare.includes(product.id);
  const wide = ["ban-phim", "laptop", "tivi", "man-hinh"].includes(product.categorySlug);
  useEffect(() => {
    function dismissWithEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || !gallery.current?.hasAttribute("data-zoom-active")) return;
      dismissedZoom.current = true;
      gallery.current.removeAttribute("data-zoom-active");
    }
    window.addEventListener("keydown", dismissWithEscape);
    return () => window.removeEventListener("keydown", dismissWithEscape);
  }, []);
  function positionZoom(event: PointerEvent<HTMLSpanElement>) {
    const viewer = gallery.current;
    if (!viewer || event.pointerType !== "mouse" || dismissedZoom.current || preview) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    viewer.style.setProperty("--zoom-x", x * 100 + "%");
    viewer.style.setProperty("--zoom-y", y * 100 + "%");
    viewer.style.setProperty("--zoom-preview-x", zoomOrigin(x, magnification));
    viewer.style.setProperty("--zoom-preview-y", zoomOrigin(y, magnification));
    viewer.setAttribute("data-zoom-active", "");
  }
  function leaveZoom() {
    dismissedZoom.current = false;
    gallery.current?.removeAttribute("data-zoom-active");
  }
  function move(direction: number) { setIndex(current => (current + views.length + direction) % views.length); }
  return <>
    <div ref={gallery} className={`detail-gallery${views.length === 1 ? " detail-gallery--single" : ""}${wide ? " detail-gallery--wide" : ""}`}>
      <div className="gallery-actions">
        <button className={`mini-action${wish ? " active" : ""}`} aria-label="Yêu thích" aria-pressed={wish} onClick={() => toggleWish(product.id)}><Icon name="heart" /></button>
        <button className={`swatch gallery-compare${compare ? " active" : ""}`} aria-pressed={compare} onClick={() => toggleCompare(product.id)}><Icon name="compare" /> So sánh</button>
      </div>
      <button type="button" className="gallery-main" aria-haspopup="dialog" aria-label="Phóng to hình ảnh sản phẩm" onClick={() => { leaveZoom(); setPreview(true); }}>
        <ImageFrame key={index} view={chosen} onPointerEnter={positionZoom} onPointerMove={positionZoom} onPointerLeave={leaveZoom} onPointerCancel={leaveZoom} />
        <span className="gallery-zoom" aria-hidden="true"><Icon name="zoom" /></span>
      </button>
      <div className="gallery-hover-preview" aria-hidden="true" style={{ "--zoom-preview-scale": magnification } as CSSProperties}>
        <ImageFrame view={chosen} decorative />
      </div>
      {views.length > 1 && <div className="thumb-row" role="group" aria-label="Hình ảnh sản phẩm">{views.map((view, number) => <button type="button" key={view.label} className={`thumb${index === number ? " active" : ""}`} aria-label={view.label} title={view.label} aria-pressed={index === number} onClick={() => { leaveZoom(); setIndex(number); }}><ImageFrame view={view} decorative /></button>)}</div>}
    </div>
    {preview && <Modal title={product.name} kind="gallery-overlay" onClose={() => setPreview(false)}><div className="gallery-dialog"
      onKeyDown={event => { if (["ArrowRight", "ArrowLeft"].includes(event.key)) { event.preventDefault(); move(event.key === "ArrowRight" ? 1 : -1); } }}>
      <ModalHeading className="gallery-dialog-head" title={product.name} close={() => setPreview(false)} />
      <div className="gallery-dialog-art" onTouchStart={event => { gesture.current = [event.touches[0].clientX, event.touches[0].clientY]; }}
        onTouchEnd={event => { const start = gesture.current; gesture.current = null; if (!start) return; const x = event.changedTouches[0].clientX - start[0]; const y = event.changedTouches[0].clientY - start[1]; if (Math.abs(x) > 46 && Math.abs(x) > Math.abs(y)) move(x < 0 ? 1 : -1); }}>
        <ImageFrame key={index} view={chosen} />
        {views.length > 1 && <><IconButton icon="previous" label="Ảnh trước" className="gallery-previous" onClick={() => move(-1)} /><IconButton icon="next" label="Ảnh tiếp theo" className="gallery-next" onClick={() => move(1)} /></>}
      </div>
      <p className="gallery-caption" role="status">{index + 1}/{views.length} · {chosen.label}</p>
    </div></Modal>}
  </>;
}

export function Fulfilment({ items, id, onAvailability }: { items: { id: string; color?: string; storage?: string }[]; id: string; onAvailability?(value: string): void }) {
  const { state, catalog, store } = useShop();
  const [open, setOpen] = useState(false);
  const [quote, setQuote] = useState<{ key: string; result?: Availability; error?: boolean }>();
  const zone = zoneFor(state.postal);
  const { id: product, color, storage } = items[0] ?? {};
  const key = id === "product-delivery" && store?.branches && zone && product && color && storage ? [product, color, storage, zone.code].join("|") : "";
  useEffect(() => {
    if (!key || !product || !color || !storage || !zone?.code) return;
    let active = true;
    const timer = setTimeout(() => {
      void readAvailability({ postal: zone.code, product, color, storage, quantity: 1 }).then(result => {
        if (!active) return;
        setQuote({ key, result });
        onAvailability?.(result.available ? "" : key);
      }).catch(() => {
        if (active) setQuote({ key, error: true });
      });
    }, 120);
    return () => { active = false; clearTimeout(timer); };
  }, [key, product, color, storage, zone?.code, onAvailability]);
  const live = key && quote?.key === key ? quote : undefined;
  const active = deliveryOptions(state.postal, items, catalog, store?.branches);
  const status = live?.result ? live.result.available ? "Có hàng tại " + live.result.district : "Tạm hết phiên bản này tại " + live.result.district
    : live?.error ? "Chưa kiểm tra được tồn kho. Hãy thử lại sau."
    : key ? "Đang kiểm tra phiên bản đã chọn…" : zone ? active.map(mode => deliveryTiming(mode, state.postal, store?.branches).label).join(" · ")
      : "Xem thời gian giao và điểm nhận gần bạn.";
  return <div className={"delivery-block" + (id === "product-delivery" ? " delivery-block--live" : " on-light")} id={id}>
    <span className="shipping-icon"><Icon name="pin" /></span>
    <div><strong>{zone?.city ?? "Chọn khu vực nhận hàng"}</strong><small role={key ? "status" : undefined}>{status}</small></div>
    <button type="button" className="text-button" aria-haspopup="dialog" onClick={() => setOpen(true)}>{zone ? "Thay đổi" : "Chọn khu vực"}</button>
    {live?.result?.available && <ul className="delivery-options-live">
      {live.result.standardEta && <li><span>Giao tiêu chuẩn</span><strong>{live.result.standardEta}</strong></li>}
      {live.result.expressEta && <li><span>Giao nhanh</span><strong>{live.result.expressEta} · {live.result.expressFee ? money(live.result.expressFee) : "Miễn phí"}</strong></li>}
      {live.result.pickupEta && <li><span>Nhận tại {live.result.district}</span><strong>{live.result.pickupEta}</strong></li>}
    </ul>}
    {open && <DeliveryDialog close={() => setOpen(false)} />}
  </div>;
}

function OfferDialog({ product, price, close }: { product: Product; price: number; close(): void }) {
  const { store } = useShop();
  const [months, setMonths] = useState(6);
  const title = "Ưu đãi và trả góp";
  return <Modal kind="storefront-overlay" title={title} onClose={close}><div className="storefront-dialog next-dialog-panel">
    <ModalHeading title={title} close={close} />
    <div className="shop-form">
      <p>{product.name} · {money(price)}</p>
      <label>Kỳ hạn minh họa<select autoFocus value={months} onChange={event => setMonths(Number(event.target.value))}>{[3, 6, 12].map(number => <option key={number} value={number}>{number} tháng</option>)}</select></label>
      <output className="shop-quote">{money(Math.ceil(price / months))} / tháng</output>
      <details><summary>Voucher đang áp dụng</summary>
        <p>{store ? store.promotions.filter(item => price >= item.minimum).map(item => item.code + " giảm " + money(item.reduction)).join(" · ") || "Chưa có voucher phù hợp." : "Dùng mã S25, T49 hoặc T99 ở giỏ hàng."}</p>
      </details>
    </div>
  </div></Modal>;
}

function Reviews({ product }: { product: Product }) {
  const { state, setState } = useShop();
  const [rating, setRating] = useState("");
  const [sort, setSort] = useState("newest");
  const { busy, message, error, submit } = useFormSubmission();
  const reviews = [...(state.reviews[product.id] ?? []), ...sampleReviews];
  const average = reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length;
  const filtered = reviews.filter(item => !rating || item.rating === Number(rating))
    .sort((a, b) => (sort === "highest" ? b.rating - a.rating : 0) || b.date - a.date);
  async function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = formValues(form);
    const item = { name: data.name, text: data.text, rating: Number(data.rating), date: Date.now() };
    if (!await submit("review", { ...item, product: product.id })) return;
    setState(previous => ({ ...previous, reviews: { ...previous.reviews, [product.id]: [item, ...(previous.reviews[product.id] ?? [])] } }));
    setRating("");
    form.reset();
  }
  return <section id="product-reviews" className="product-reviews"><h2>Đánh giá sản phẩm</h2>
    <div className="review-section"><div className="review-score"><strong>{average.toFixed(1)}</strong><span aria-label={average.toFixed(1) + " sao"}>{"★".repeat(Math.round(average))}{"☆".repeat(5 - Math.round(average))}</span><small>{reviews.length} đánh giá demo</small></div>
      <div className="review-list">
        <div className="review-controls"><label>Lọc điểm <select value={rating} onChange={event => setRating(event.target.value)}><option value="">Tất cả</option>{[5, 4, 3, 2, 1].map(score => <option key={score}>{score}</option>)}</select></label>
          <label>Sắp xếp <select value={sort} onChange={event => setSort(event.target.value)}><option value="newest">Mới nhất</option><option value="highest">Điểm cao</option></select></label></div>
        {!filtered.length && <p role="status">Chưa có đánh giá ở mức sao này.</p>}
        <div>{filtered.map(item => <article key={item.date + item.name}><b>{item.name}</b><span aria-label={item.rating + " sao"}>{"★".repeat(item.rating)}{"☆".repeat(5 - item.rating)}</span><p>{item.text}</p><small>{dateLabel(item.date)}</small></article>)}</div>
        <details id="write-review"><summary>Viết đánh giá</summary><form className="shop-form" onSubmit={review}>
          <Field name="name" label="Tên hiển thị" required maxLength={40} />
          <label>Số sao<select name="rating">{[5, 4, 3, 2, 1].map(score => <option key={score} value={score}>{score} sao</option>)}</select></label>
          <label>Nội dung<textarea name="text" minLength={5} maxLength={400} required /></label>
          <button className="btn btn-primary" disabled={busy}>{busy ? "Đang lưu…" : "Lưu đánh giá demo"}</button>
          <Feedback message={message} error={error} />
        </form></details>
      </div>
    </div>
  </section>;
}

function Specs({ items }: { items: [string, string][] }) {
  return <table className="spec-table"><tbody>{items.map(([key, value]) => <tr key={key}><th scope="row">{key === "Layout" ? "Bố cục" : key}</th><td>{value}</td></tr>)}</tbody></table>;
}

const iphoneHighlights = [
  "Thiết kế nhôm nguyên khối chắc chắn.",
  "Màn hình Super Retina XDR với màu sắc sống động.",
  "Chụp ảnh với bộ camera 48 MP.",
  "Chip Apple A18 cho hiệu năng nhanh và tiết kiệm điện.",
  "Cho phép xem video đến 22 giờ.",
];

export function ProductDetail({ product }: { product: Product }) {
  const router = useRouter();
  const { state, catalog, ready, setState, addToCart } = useShop();
  const id = product.id;
  const [choice, setChoice] = useState(() => defaultSelection(product));
  const [dialog, setDialog] = useState<"offers" | "exchange" | null>(null);
  const bundleIds = product.bundle ?? (product.id === "iphone-16" ? iphoneBundle : []);
  const [bundle, setBundle] = useState<string[]>(bundleIds);
  const [dock, setDock] = useState(false);
  const [unavailable, setUnavailable] = useState("");
  const buyButtons = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ready) setState(previous => ({ ...previous, recent: [id, ...previous.recent.filter(item => item !== id)].slice(0, 12) }));
  }, [id, ready, setState]);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setDock(!entry.isIntersecting &&
      (entry.boundingClientRect.bottom <= 65 || entry.boundingClientRect.top >= window.innerHeight)), { rootMargin: "-65px 0px 0px" });
    if (buyButtons.current) observer.observe(buyButtons.current);
    return () => observer.disconnect();
  }, []);
  const name = variantTitle(product, choice.storage);
  const price = variantPrice(product, choice.storage);
  const oldPrice = product.oldPrice + price - product.price;
  const percent = Math.max(0, Math.round(100 * (1 - price / oldPrice)));
  const service = carePlan(product);
  const specs = Object.entries(product.specs);
  const similar = catalog.filter(item => item.id !== id && item.categorySlug === product.categorySlug).slice(0, 4);
  const recent = selectProducts(state.recent.filter(item => item !== id).slice(0, 4), catalog);
  const bundleChoices = selectProducts(bundleIds, catalog);
  const selectedBundle = bundle.filter(id => bundleChoices.some(item => item.id === id));
  const iphone = id === "iphone-16";
  const outOfStock = !!unavailable && unavailable === [id, choice.color, choice.storage, state.postal].join("|");
  const buy = (now: boolean, extras?: string[]) => { addToCart(id, choice, 1, extras); if (now) router.push("/cart"); };
  return <main className="section product-page"><div className="container">
    <Breadcrumb items={[[product.category, "/category/" + product.categorySlug], [name]]} />
    <div className="product-detail">
      <Gallery product={product} />
      <div className="product-detail-info">
        <h1>{name}</h1>
        {product.reviews > 0 && <a className="detail-rating-link" href="#product-reviews"><span aria-hidden="true">★</span> <strong>{product.rating}</strong> <small>{product.reviews} đánh giá</small></a>}
        <div className="detail-price"><strong>{money(price)}</strong>{percent > 0 && <><span className="old-price">{money(oldPrice)}</span><span className="card-discount">-{percent}%</span></>}</div>
        <div className="option-group"><h3>Màu sắc</h3><div className="swatches">{product.colors.map(color => <button key={color} className={`swatch${choice.color === color ? " active" : ""}`} aria-pressed={choice.color === color} onClick={() => setChoice({ ...choice, color })}>{color}</button>)}</div></div>
        {product.storage.length > 1 && <div className="option-group"><h3>Phiên bản</h3><div className="storage-options">{product.storage.map(storage => <button key={storage} className={`storage-option${choice.storage === storage ? " active" : ""}`} aria-pressed={choice.storage === storage} onClick={() => setChoice({ ...choice, storage })}>{storage}</button>)}</div></div>}
        <section className="purchase-services" aria-label="Giao hàng và dịch vụ">
          <Fulfilment id="product-delivery" items={[{ id, ...choice }]} onAvailability={setUnavailable} />
          {service && <label className="care-plan"><input type="checkbox" checked={Boolean(choice.care)} onChange={event => setChoice({ ...choice, care: event.target.checked })} />
            <span><strong>{service.label}</strong><small>Hiệu lực từ khi hoàn tất đơn</small></span><b>{money(service.price)}</b></label>}
        </section>
        <div className="buy-actions purchase-cta" ref={buyButtons}>
          <button className="btn" disabled={outOfStock} onClick={() => buy(false)}>Thêm vào giỏ <Icon name="bag" /></button>
          <button className="btn btn-primary" disabled={outOfStock} onClick={() => buy(true)}>{outOfStock ? "Tạm hết hàng" : "Mua ngay"}</button>
        </div>
        <div className="purchase-options" aria-label="Ưu đãi mua sản phẩm"><button className="btn" aria-haspopup="dialog" onClick={() => setDialog("offers")}>Ưu đãi và trả góp</button>
          {product.categorySlug === "dien-thoai" && <button className="btn" aria-haspopup="dialog" onClick={() => setDialog("exchange")}>Ước tính thu cũ</button>}
        </div>
        <div className="detail-highlights"><h2>Đặc điểm nổi bật</h2><ul>{(iphone ? iphoneHighlights : [product.short]).map(item => <li key={item}>{item}</li>)}</ul></div>
        {!!bundleChoices.length && <section className="product-bundle"><h2>Sản phẩm mua kèm</h2><div className="bundle-panel">
          <div className="bundle-item"><img src={product.image} alt="" /><div>Đang chọn: {name}<small>{money(price)}</small></div></div>
          {bundleChoices.map(item => <label className="bundle-item" key={item.id}><input type="checkbox" checked={bundle.includes(item.id)} onChange={event => setBundle(event.target.checked ? [...bundle, item.id] : bundle.filter(other => other !== item.id))} /><img src={item.image} alt="" /><div>{item.name}<small>{money(item.price)}</small></div></label>)}
          <p>Tổng tiền <strong>{money(price + selectProducts(selectedBundle, catalog).reduce((sum, item) => sum + item.price, 0) + (choice.care ? service?.price ?? 0 : 0))}</strong></p>
          <button className="btn btn-primary btn-block" disabled={outOfStock} onClick={() => buy(true, selectedBundle)}>Mua {selectedBundle.length + 1} sản phẩm</button>
        </div></section>}
      </div>
    </div>
    <nav className="product-section-nav" aria-label="Nội dung sản phẩm">{[["specs", "Thông số"], ["description", "Mô tả"], ["reviews", "Đánh giá"]].map(([section, label]) => <a key={section} href={"#product-" + section}>{label}</a>)}</nav>
    <section id="product-specs" className="technical-frame"><h2>Thông số kỹ thuật</h2><h3>{iphone ? "Cấu hình và bộ nhớ" : product.categorySlug === "ban-phim" ? "Thiết kế và kết nối" : "Thông số chính"}</h3>
      <Specs items={specs.slice(0, iphone ? 7 : 5)} />{specs.length > (iphone ? 7 : 5) && <details><summary>Xem thêm</summary><Specs items={specs.slice(iphone ? 7 : 5)} /></details>}
    </section>
    <section id="product-description" className="detail-description"><h2>Mô tả sản phẩm</h2>
      <div className="description-overview"><div className="description-intro"><h3>{name}</h3><p>{product.short}</p></div><dl className="description-facts">{specs.slice(0, 3).map(([label, value]) => <div key={label}><dt>{label === "Layout" ? "Bố cục" : label}</dt><dd>{value}</dd></div>)}</dl></div>
      {!!product.descriptionDetails?.length && <details className="description-details"><summary><span className="description-show">Xem chi tiết</span><span className="description-hide">Thu gọn</span></summary><div className="description-points">{product.descriptionDetails.map(([title, text]) => <section key={title}><h4>{title}</h4><p>{text}</p></section>)}</div></details>}
    </section>
    {!!similar.length && <section className="section-tight"><div className="section-head"><h2>SẢN PHẨM TƯƠNG TỰ</h2></div><ProductGrid items={similar} /></section>}
    <section className="section-tight"><div className="section-head"><h2>{recent.length ? "SẢN PHẨM BẠN ĐÃ XEM" : "PHỤ KIỆN NỔI BẬT"}</h2></div><ProductGrid items={recent.length ? recent : selectProducts(["power-bank-urbn", "apple-usbc-20w", "apple-magsafe-case", "printer-hp"]).filter(item => item.id !== id)} /></section>
    <Reviews product={product} />
    <Link href="/help" className="text-button">Trợ giúp mua hàng</Link>
  </div>
    <div className={`product-buy-dock${dock ? " is-visible" : ""}`} aria-label="Mua sản phẩm"><strong>{money(price)}</strong><button className="btn" disabled={outOfStock} onClick={() => buy(false)}>Thêm giỏ</button><button className="btn btn-primary" disabled={outOfStock} onClick={() => buy(true)}>{outOfStock ? "Tạm hết hàng" : "Mua ngay"}</button></div>
    {dialog === "offers" && <OfferDialog product={product} price={price} close={() => setDialog(null)} />}
    {dialog === "exchange" && <TradeDialog product={product} close={() => setDialog(null)} />}
  </main>;
}
