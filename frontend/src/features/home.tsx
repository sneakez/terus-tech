"use client";

import Link from "../components/shop-link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { categories, categoryProducts, figma, heroSlides, iphoneBundle, selectProducts, type Product } from "../lib/catalog";
import { searchPath } from "../lib/paths";
import { ProductGrid } from "../components/product-card";
import { ButtonLink, IconButton, Rail } from "../components/ui";
import { SaleCountdown } from "../components/countdown";
import { useShop } from "../providers/shop";

export const phoneShelf = selectProducts(["iphone-16", "pixel-10", "iphone-17-pro", "iphone-air-black"]);
const officeShelf = selectProducts(["macbook-pro", "laptop-silver", "laptop-gaming", "oneplus-buds", "laptop-neo", "mecha-neo"]);
const accessoryShelf = selectProducts(["power-bank-urbn", "mecha-neo", "magsafe-power", "printer-hp", ...iphoneBundle]);

function Hero() {
  const [index, setIndex] = useState(0);
  const [play, setPlay] = useState(false);
  const [paused, setPaused] = useState(false);
  const touch = useRef<[number, number] | null>(null);
  const stage = heroSlides[index];
  const count = heroSlides.length;
  function move(direction: number) { setIndex(current => (current + direction + count) % count); }
  useEffect(() => {
    if (!play || paused) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") setIndex(current => (current + 1) % count);
    }, 6500);
    return () => clearInterval(timer);
  }, [count, play, paused]);
  return <section className="hero" data-hero role="region" aria-roledescription="bộ trình chiếu" aria-label="Bộ sưu tập TERUS TECH"
    onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
    onFocus={() => setPaused(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }}
    onKeyDown={event => { if (event.key === "ArrowRight" || event.key === "ArrowLeft") { event.preventDefault(); move(event.key === "ArrowRight" ? 1 : -1); } }}
    onTouchStart={event => { touch.current = [event.touches[0].clientX, event.touches[0].clientY]; }}
    onTouchEnd={event => { const start = touch.current; touch.current = null; if (!start) return; const x = event.changedTouches[0].clientX - start[0]; const y = event.changedTouches[0].clientY - start[1]; if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(y)) move(x < 0 ? 1 : -1); }}>
    <div key={index} className={`hero-stage hero-stage--entering hero-stage--${stage.theme}${stage.cover ? " hero-stage--cover" : ""}`} role="group" aria-label={`${index + 1} / ${count}`} style={stage.cover ? { "--hero-art": `url(${stage.art})` } as CSSProperties : undefined}>
      {!stage.cover && <img className="hero-art" src={stage.art} alt="" decoding="async" />}
      <div className="container hero-content"><h1 className="hero-title">{stage.title}</h1><p>{stage.copy}</p><ButtonLink className="figma-pill" href={stage.path}>{stage.action} <span aria-hidden="true">→</span></ButtonLink></div>
    </div>
    <IconButton className="hero-control hero-previous" icon="previous" label="Banner trước" onClick={() => move(-1)} />
    <IconButton className="hero-control hero-next" icon="next" label="Banner tiếp theo" onClick={() => move(1)} />
    <div className="hero-pagination">{heroSlides.map((slide, number) => <button key={slide.title} aria-label={`Banner ${number + 1}: ${slide.title}`} aria-current={index === number ? "true" : undefined} onClick={() => setIndex(number)} />)}</div>
    <IconButton className="hero-control hero-play" icon={play ? "pause" : "play"} label={play ? "Tạm dừng banner" : "Phát banner tự động"} onClick={() => { setPlay(!play); setPaused(false); }} />
    <p className="visually-hidden" aria-live={play ? "off" : "polite"}>{stage.title}</p>
  </section>;
}

function Reveal({ className, children }: { className: string; children: ReactNode }) {
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = section.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      node.classList.add("next-reveal");
      observer.disconnect();
    }, { threshold: .12 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return <section ref={section} className={className}>{children}</section>;
}

function Campaign({ name, title, copy, images, href }: { name: string; title: string[]; copy: string; images: string[]; href: string }) {
  return <Reveal className={"home-campaign " + name}><div className="container">
    <div className="campaign-copy"><h2>{title[0]}<br />{title[1]}</h2><p>{copy}</p><ButtonLink className="figma-pill" href={href}>{name === "campaign-work" ? "KHÁM PHÁ BỘ SƯU TẬP" : "MUA NGAY"} <span aria-hidden="true">→</span></ButtonLink></div>
    <div className="campaign-products">{images.map(file => <img key={file} src={figma + file} alt="" />)}</div>
  </div></Reveal>;
}

function Shelf({ id, title, items }: { id: string; title: string; items: Product[] }) {
  return <Reveal className="home-shelf"><div className="container"><h2>{title}</h2><ProductGrid items={items} showcase railId={id} title={title} /></div></Reveal>;
}

export function Home() {
  const { store, catalog } = useShop();
  const sale = store?.campaign;
  const saleItems = sale ? selectProducts(sale.products, catalog) : selectProducts(phoneShelf.map(item => item.id), catalog);
  return <main className="home-page">
    <Hero />
    <section className="section category-zone"><div className="container">
      <div className="section-head"><div><h2>DANH MỤC SẢN PHẨM</h2></div></div>
      <Rail id="home-categories" title="Danh mục sản phẩm" className="category-strip">{categories.map(item => <Link key={item.slug} className="category-card" href={"/category/" + item.slug}><span className={`category-icon${item.slug === "all" ? " category-icon--all" : ""}`}><img src={figma + item.image} alt="" /></span><span>{item.label}</span></Link>)}</Rail>
    </div></section>
    <section className="section-tight sale-zone"><div className="container sale-panel">
      <div className="sale-copy"><div><h2>{sale?.title ?? "SALE"}</h2><p>Ưu đãi trên các thiết bị công nghệ.</p></div>
        {(sale || !store) && <SaleCountdown endsAt={sale?.endsAt} />}
      </div>
      <ProductGrid items={saleItems} compact showcase railId="home-sale" title="Sản phẩm đang giảm giá" />
    </div></section>
    <section className="ad-ribbons"><div className="container ad-banner-grid">{[
      ["848a271b-09a5-4a4d-8a98-bf6dd3ef368f.png", "dien-thoai", "Ưu đãi Galaxy"],
      ["6b3bc0a0-e24f-4895-93eb-38409a843d97.png", "dien-thoai", "Ưu đãi điện thoại Motorola"],
      ["b2512c89-75e3-4d41-922b-7aa64423eefe.png", "laptop", "Ưu đãi laptop"],
      ["9be36831-a7e4-48c2-be5c-f60d03a3e5da.png", "dien-thoai", "Ưu đãi điện thoại vivo"],
    ].map(([file, slug, label]) => <Link key={file} href={"/category/" + slug}><img src={figma + file} alt={label} /></Link>)}</div></section>
    <Campaign name="campaign-gaming" title={["CHINH PHỤC ĐỈNH CAO", "CÙNG TERUS TECH"]} copy="Thắng cực nhanh | Ưu đãi lên đến 50%" images={["a69c2256-8c6d-4732-8fcd-c4296a82b7b0.png", "1da37807-6f8f-4b15-883c-f501de659470.png", "3da79eed-6b86-4de5-82fd-394e4079cf2b.png"]} href="/category/gaming" />
    <Shelf id="home-gaming" title="SẢN PHẨM GAMING" items={categoryProducts("gaming", catalog)} />
    <Campaign name="campaign-work" title={["LÀM VIỆC THÔNG MINH", "DẪN ĐẦU XU HƯỚNG"]} copy="Trải nghiệm sự mượt mà và chính xác trên từng điểm chạm." images={["41019435-fed9-479d-96da-406c02561395.png", "fe68cfad-b3de-48fb-870b-908ac3ac1a6e.png"]} href="/category/laptop" />
    <Shelf id="home-office" title="SẢN PHẨM VĂN PHÒNG" items={selectProducts(officeShelf.map(item => item.id), catalog)} />
    <Campaign name="campaign-master" title={["LÀM CHỦ CÔNG NGHỆ", "TRONG TẦM TAY"]} copy="Hệ sinh thái phụ kiện hoàn hảo cho mọi thiết bị của bạn." images={["5435aee2-647d-4b9e-b49f-d0e5202bd330.png"]} href="/category/phu-kien" />
    <Shelf id="home-accessories" title="PHỤ KIỆN THÔNG MINH" items={selectProducts(accessoryShelf.map(item => item.id), catalog)} />
    <section className="home-wide-ad"><div className="container"><Link href="/category/laptop"><img src={figma + "480dc0cc-3a17-4591-a9d0-b1c078f166c5.png"} alt="Xem laptop và MacBook" /></Link></div></section>
    <section className="home-trust"><div className="container">
      <div className="trust-row">{[
        ["f8997ca7-097e-4c1c-b130-0d34bea286b1.svg", "Free ship cho đơn từ 200k"],
        ["50975345-5bce-4636-8dab-4857c2cb1d79.svg", "Đến tận nơi nhận hàng trả, hoàn tiền trong 24h"],
        ["fc752d1d-bbd6-46e4-8956-b60f0e2c64d7.svg", "60 ngày đổi trả vì bất kỳ lý do gì"],
        ["cc85d15e-6a61-44d1-85f3-c7b309f9be64.svg", "Hotline 1900.27.27.37 hỗ trợ từ 8h30 – 22h"],
      ].map(([file, label]) => <span key={file}><img src={figma + file} alt="" /><b>{label}</b></span>)}</div>
      <Rail id="home-brands" title="Thương hiệu" className="brand-row">{[
        ["Apple", "aceb48e7-2e59-494c-a2cb-1d854daf5006.png"], ["Bose", "09d66fe1-7b59-4ce7-9c0f-66285f0e4934.png"],
        ["TERUS TECH", ""], ["Dell", "e8ba2e80-8997-46a7-8281-573ebc6cdf42.png"], ["Haier", "2dd73126-d883-46ee-993f-5afa043c5960.png"],
      ].map(([brand, file]) => <Link key={brand} href={searchPath(brand)}>{file ? <img src={figma + file} alt={brand} /> : <strong>{brand}</strong>}</Link>)}</Rail>
    </div></section>
    <Reveal className="community-banner"><div className="container"><div><small>Một thế giới mới cho</small><h2>TÍN ĐỒ CÔNG NGHỆ</h2><ButtonLink href="/explore" className="figma-pill">KHÁM PHÁ NGAY →</ButtonLink></div>
      <div className="community-art"><img src={figma + "54eaa992-d1d7-4af5-b952-1d250c9e8e73.png"} alt="" /><img src={figma + "95558d9d-bbd7-4ed0-9cba-1ae05f6154c0.png"} alt="" /></div>
    </div></Reveal>
  </main>;
}
