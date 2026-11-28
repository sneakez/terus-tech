"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { deliveryZones, guideTopics, helpTopics, normalize, type Story } from "../lib/catalog";
import { dateLabel, demoCode, money, type Gift } from "../lib/commerce";
import { supportLabels } from "../lib/retail";
import { useShop } from "../providers/shop";
import { useFormSubmission } from "../services/forms";
import { createGift, readGift, readSupport } from "../services/shop-operations";
import { Feedback, Field, formValues } from "../components/forms";
import { Breadcrumb, ButtonLink, Icon } from "../components/ui";
import { EditorialCards } from "./editorial";

function Page({ title, children }: { title: string; children: ReactNode }) {
  return <main className="section shop-page"><div className="container"><Breadcrumb items={[[title]]} /><h1>{title}</h1>{children}</div></main>;
}

export function SupportForm({ defaultOrder }: { defaultOrder?: string }) {
  const { state, setState } = useShop();
  const { busy, message, error, submit } = useFormSubmission();
  const pending = state.support.filter(item => item.trackingToken && item.status !== "resolved").map(item => item.code + "/" + item.trackingToken).join("|");
  useEffect(() => {
    if (!pending) return;
    const controller = new AbortController();
    async function update() {
      await Promise.allSettled(pending.split("|").map(async value => {
        const [code, token] = value.split("/");
        const { status } = await readSupport(code, token, controller.signal);
        if (!controller.signal.aborted) setState(previous => ({
          ...previous, support: previous.support.map(item => item.code === code ? { ...item, status } : item),
        }));
      }));
    }
    void update();
    const timer = setInterval(() => { if (!document.hidden) void update(); }, 6000);
    window.addEventListener("focus", update);
    return () => { controller.abort(); clearInterval(timer); window.removeEventListener("focus", update); };
  }, [pending, setState]);
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = formValues(form);
    const result = await submit("support", data);
    if (!result?.reference) return;
    const code = result.reference;
    setState(previous => ({ ...previous, support: [{ code, type: data.type, order: data.order, message: data.message,
      trackingToken: result.trackingToken, status: "open" }, ...previous.support] }));
    form.reset();
  }
  return <>
    <section className="shop-card"><h2>Tạo yêu cầu hỗ trợ</h2><form className="shop-form" onSubmit={send}>
      <label>Loại yêu cầu<select name="type" defaultValue={defaultOrder ? "Bảo hành" : "Tư vấn mua hàng"}>{["Tư vấn mua hàng", "Đơn hàng", "Đổi trả", "Bảo hành"].map(type => <option key={type}>{type}</option>)}</select></label>
      <Field name="order" label="Mã đơn nếu có" maxLength={24} defaultValue={defaultOrder} placeholder="Ví dụ TT426019" />
      <label>Nội dung<textarea name="message" required minLength={10} maxLength={600} /></label>
      <button className="btn btn-primary" disabled={busy}>{busy ? "Đang gửi…" : "Gửi yêu cầu"}</button>
      <Feedback error={error} message={message} />
    </form></section>
    {!!state.support.length && <section className="shop-records"><h2>Yêu cầu đã gửi</h2>{state.support.map(item => <article key={item.code} className="shop-card"><span className="shop-record-state">{supportLabels[item.status ?? "open"]}</span><h3>{item.type} · {item.code}</h3><p>{item.message}</p>{item.order && <p>Đơn #{item.order}</p>}</article>)}</section>}
  </>;
}

export function Help({ topic }: { topic?: string }) {
  return <Page title="Trợ giúp và hỗ trợ">
    <div className="shop-chips support-links"><ButtonLink href="/track">Tra cứu đơn hàng</ButtonLink><ButtonLink href="/stores">Tìm cửa hàng</ButtonLink><ButtonLink href="/guides">Hướng dẫn chọn mua</ButtonLink></div>
    <div className="help-layout">
      <section className="help-topics"><h2>Câu hỏi thường gặp</h2>{helpTopics.map(([id, question, answer]) => <details key={id} open={id === topic ? true : undefined}><summary>{question}</summary><p>{answer}</p></details>)}</section>
      <div><SupportForm /></div>
    </div>
  </Page>;
}

export function Stores() {
  const [query, setQuery] = useState("");
  const { state, store, setState, toast } = useShop();
  const term = normalize(query.trim());
  const stores = deliveryZones.filter(zone => normalize([zone.city, zone.district, zone.code, zone.store].join(" ")).includes(term));
  return <Page title="Tìm cửa hàng">
    <p className="page-note">Danh sách cửa hàng và khu vực nhận hàng mẫu.</p>
    <label>Tìm theo tỉnh thành, quận hoặc mã khu vực<input className="shop-input" type="search" placeholder="Ví dụ Hà Nội" value={query} onChange={event => setQuery(event.target.value)} /></label>
    <div className="shop-card-grid store-results">{stores.length ? stores.map(zone => {
      const rule = store?.branches?.find(branch => branch.code === zone.code)?.rule;
      return <article key={zone.code} className="shop-card">
        <div className="store-pin"><Icon name="pin" /></div><h2>{zone.store}</h2><p>{zone.district}, {zone.city}</p><p>Mở cửa 9h–18h · Mã khu vực {zone.code}</p>
        <div className="store-amenities">{(rule?.pickup ?? true) && <span>Nhận tại cửa hàng</span>}{(rule?.fast ?? zone.fast) && <span>Giao nhanh</span>}</div>
        <button className="btn" aria-pressed={state.postal === zone.code} onClick={() => { setState(previous => ({ ...previous, postal: zone.code })); toast("Đã chọn " + zone.city); }}>{state.postal === zone.code ? "Đang chọn" : "Chọn khu vực này"}</button>
      </article>;
    }) : <p className="shop-empty" role="status">Không tìm thấy cửa hàng mẫu tại khu vực này.</p>}</div>
  </Page>;
}

export function Guides({ articles }: { articles?: Story[] }) {
  return <Page title="Hướng dẫn chọn mua">
    {!!articles?.length && <section className="shop-records journal-shopping"><h2>Tư vấn từ BuySmart</h2><EditorialCards cards={articles} /></section>}
    <div className="shop-card-grid">{guideTopics.map(([slug, title, description]) => <article className="shop-card" key={slug}><h2>{title}</h2><p>{description}</p><ButtonLink href={"/category/" + slug}>Xem sản phẩm</ButtonLink></article>)}</div><ButtonLink href="/explore">Xem TechExplore</ButtonLink>
  </Page>;
}

export function GiftCards() {
  const [balance, setBalance] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [amount, setAmount] = useState(200_000);
  const { state, store, setState, toast } = useShop();
  function remember(gift: Gift) {
    setState(previous => ({ ...previous, gifts: [gift, ...previous.gifts.filter(item => item.code !== gift.code)] }));
  }
  async function issue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || ![200_000, 500_000, 1_000_000].includes(amount)) return;
    setBusy(true);
    setError("");
    try {
      const gift = store ? await createGift(amount) : { code: demoCode("GC"), balance: amount };
      remember(gift);
      setBalance("");
      toast("Đã tạo thẻ " + gift.code);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Chưa tạo được thẻ demo."); }
    finally { setBusy(false); }
  }
  async function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = formValues(event.currentTarget).code.toUpperCase();
    if (busy) return;
    setBusy(true);
    try {
      const gift = store ? await readGift(code) : state.gifts.find(item => item.code === code);
      if (gift && store) remember(gift);
      setBalance(gift ? gift.code + " · " + (gift.available === false ? "Tạm khóa hoặc đã hết hạn" : "Số dư " + money(gift.balance)) : "Không tìm thấy mã thẻ.");
    } catch (failure) { setBalance(failure instanceof Error ? failure.message : "Chưa kiểm tra được thẻ."); }
    finally { setBusy(false); }
  }
  async function copy(code: string) {
    try { await navigator.clipboard.writeText(code); toast("Đã sao chép mã thẻ"); }
    catch { toast("Mã thẻ " + code); }
  }
  return <Page title="Thẻ quà tặng">
    <div className="gift-hero">
      <div><p>Thẻ quà tặng điện tử</p><h2>Gửi một món quà, để người nhận tự chọn.</h2><small>Dùng mã thẻ lúc thanh toán. Phần số dư còn lại có thể dùng cho đơn sau.</small></div>
      <div className="gift-visual" aria-hidden="true"><img src="/assets/terus-icon.svg" alt="" /><span>TERUS TECH</span><strong>{money(amount)}</strong><small>THẺ QUÀ TẶNG</small></div>
    </div>
    <div className="help-layout gift-layout">
      <section className="shop-card"><h2>Tạo thẻ demo</h2><form className="shop-form" onSubmit={issue}>
        <fieldset className="gift-denominations"><legend>Mệnh giá</legend>{[200_000, 500_000, 1_000_000].map(value =>
          <label key={value}><input type="radio" name="amount" value={value} checked={amount === value} onChange={() => setAmount(value)} />{money(value)}</label>
        )}</fieldset>
          <button className="btn btn-primary" disabled={busy}>Tạo thẻ</button><Feedback error message={error} />
      </form></section>
        <section className="shop-card"><h2>Kiểm tra số dư</h2><form className="shop-form" onSubmit={check}>
          <Field label="Mã thẻ" name="code" required maxLength={24} /><button className="btn" disabled={busy}>Kiểm tra</button><output>{balance}</output>
      </form></section>
    </div>
    {!!state.gifts.length && <section className="shop-records"><h2>Thẻ của bạn</h2><div className="shop-card-grid">{state.gifts.map(gift => <article className="shop-card" key={gift.code}>
      <strong>{gift.code}</strong><p>Số dư {money(gift.balance)}{gift.expiresAt && " · Hạn " + dateLabel(Date.parse(gift.expiresAt))}</p>
      {gift.available === false ? <p>Thẻ tạm khóa hoặc đã hết hạn.</p> : <button type="button" className="btn" onClick={() => void copy(gift.code)}>Sao chép mã</button>}
    </article>)}</div></section>}
  </Page>;
}
