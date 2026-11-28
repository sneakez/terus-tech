"use client";

import Link from "./shop-link";
import { byProduct, type Product } from "../lib/catalog";
import { deliveryOptions, discount, money } from "../lib/commerce";
import { useShop } from "../providers/shop";
import { Icon, Rail } from "./ui";

export function ProductCard({ product, showcase }: { product: Product; showcase?: boolean }) {
  const { state, catalog, toggleCompare, toggleWish } = useShop();
  const comparing = state.compare.includes(product.id);
  const wished = state.wishlist.includes(product.id);
  const href = "/product/" + product.id;
  return (
    <article className={`product-card product-${product.categorySlug}`}>
      <div className="product-media">
        {(product.hot || showcase) && <span className="hot-badge">HOT</span>}
        <Link href={href} className="media-link" aria-label={product.name}><img src={product.image} alt={product.name} loading="lazy" decoding="async" /></Link>
        <div className="card-actions">
          <button type="button" className={`mini-action card-compare ${comparing ? "active" : ""}`} aria-label={"So sánh " + product.name} aria-pressed={comparing} onClick={() => toggleCompare(product.id)}><Icon name="compare" /></button>
          <button type="button" className={`mini-action ${wished ? "active" : ""}`} aria-label={"Yêu thích " + product.name} aria-pressed={wished} onClick={() => toggleWish(product.id)}><Icon name="heart" /></button>
        </div>
      </div>
      <div className="product-info">
        <div className="product-kicker">{product.category}</div>
        <Link href={href} className="product-name">{product.name}</Link>
        <div className="card-price-line"><span className="price">{money(product.price)}</span>{discount(product) > 0 && <><span className="card-discount">-{discount(product)}%</span><span className="old-price">{money(product.oldPrice)}</span></>}</div>
        <div className="rating"><span aria-hidden="true">★</span> {product.rating} ({product.reviews} đánh giá)</div>
        {!showcase && state.postal && <small className="card-delivery">{deliveryOptions(state.postal, [product], catalog).includes("express") ? "Có giao nhanh" : "Giao tiêu chuẩn"} · Demo</small>}
      </div>
    </article>
  );
}

export function ProductGrid({ items, showcase, compact, railId, title }: { items: Product[]; showcase?: boolean; compact?: boolean; railId?: string; title?: string }) {
  const { catalog } = useShop();
  const className = ["product-grid", compact && "compact", showcase && "showcase"].filter(Boolean).join(" ");
  const cards = items.flatMap(item => {
    const product = byProduct(item.id, catalog);
    return product ? [<ProductCard key={product.id} product={product} showcase={showcase} />] : [];
  });
  return railId ? <Rail id={railId} title={title ?? "Sản phẩm"} className={className}>{cards}</Rail> : <div className={className}>{cards}</div>;
}
