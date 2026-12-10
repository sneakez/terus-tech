"use client";

import Link from "../components/shop-link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { byProduct, cartVouchers } from "../lib/catalog";
import { carePlan, cartKey, cartTotal, dateLabel, deliveryOptions, deliverySteps, deliveryTiming, demoCode, mergeCart, money, orderStage, orderStatus, pickupSteps, sampleOrder, unitPrice, variantTitle, voucherAmount, zoneFor, type Address, type CartLine, type Delivery, type Order } from "../lib/commerce";
import { validEmail } from "../lib/forms";
import { applyOrderStatus, useShop, useTrackedOrders } from "../providers/shop";
import { useFormSubmission } from "../services/forms";
import { readGift, trackStatus } from "../services/shop-operations";
import { Feedback, Field, formValues } from "../components/forms";
import { Breadcrumb, ButtonLink, Empty } from "../components/ui";
import { Fulfilment } from "./product";

const payments = [["cod", "Thanh toán khi nhận hàng"], ["online", "Thanh toán online demo"], ["installment", "Trả góp demo"]];

function Amounts({ subtotal, fee = 0, reduction, children }: { subtotal: number; fee?: number; reduction: number; children?: ReactNode }) {
  return <aside className="order-summary">
    <h2>Chi tiết thanh toán</h2>
    <div className="summary-line"><span>Tạm tính</span><strong>{money(subtotal)}</strong></div>
    <div className="summary-line"><span>Phí giao hàng</span><strong>{fee ? money(fee) : "Miễn phí"}</strong></div>
    {reduction > 0 && <div className="summary-line"><span>Ưu đãi</span><strong>−{money(reduction)}</strong></div>}
    <div className="summary-line total"><span>Thành tiền</span><strong>{money(subtotal + fee - reduction)}</strong></div>
    {children}
  </aside>;
}

function VoucherPicker({ subtotal }: { subtotal: number }) {
  const { state, store, setState } = useShop();
  const [input, setInput] = useState(state.voucher);
  const [invalid, setInvalid] = useState(false);
  const [busy, setBusy] = useState(false);
  const cards = store ? store.promotions.slice(0, 3).map((item, index) => ({ ...item, color: ["blue", "red", "green"][index] })) : cartVouchers;
  async function apply(code: string) {
    const normalized = code.trim().toUpperCase();
    setInput(normalized);
    if (normalized && store && /^GC(?:[A-Z0-9]{8}|[A-Z0-9]{16})$/.test(normalized)) {
      if (busy) return;
      setBusy(true);
      try {
        const gift = await readGift(normalized);
        if (!gift.balance || gift.available === false) {
          setInvalid(true);
          setState(previous => ({ ...previous, gifts: [gift, ...previous.gifts.filter(item => item.code !== gift.code)],
            voucher: previous.voucher === normalized ? "" : previous.voucher }));
          return;
        }
        setState(previous => ({ ...previous, gifts: [gift, ...previous.gifts.filter(item => item.code !== gift.code)], voucher: normalized }));
        setInvalid(false);
      } catch { setInvalid(true); }
      finally { setBusy(false); }
      return;
    }
    if (normalized && !voucherAmount(normalized, state.gifts, store?.promotions, subtotal)) { setInvalid(true); return; }
    setInvalid(false);
    setState(previous => ({ ...previous, voucher: normalized }));
  }
  return <div className="voucher-picker">
    <div className="voucher-cards">{cards.map(voucher => <button key={voucher.code} className={"voucher-card voucher-" + voucher.color} aria-pressed={state.voucher === voucher.code} onClick={() => void apply(state.voucher === voucher.code ? "" : voucher.code)} disabled={busy}>
      <strong>{voucher.code}</strong><span>Giảm {money(voucher.reduction)} cho đơn hàng</span><small>TERUS TECH <b>{state.voucher === voucher.code ? "✓" : "○"}</b></small>
    </button>)}</div>
    <form className="voucher-row" onSubmit={event => { event.preventDefault(); void apply(input); }}>
      <input value={input} maxLength={24} placeholder="Mã voucher hoặc thẻ quà tặng" aria-label="Mã voucher hoặc thẻ quà tặng" onChange={event => { setInput(event.target.value); setInvalid(false); }} /><button className="btn" disabled={busy}>{busy ? "Đang kiểm tra…" : "Áp dụng"}</button>
    </form>
    {invalid && <p role="alert" className="form-error">Mã không còn khả dụng hoặc đơn chưa đủ điều kiện.</p>}
    {state.voucher && <p className="voucher-applied">Đã áp dụng mã {state.voucher} <button className="text-button" onClick={() => apply("")}>Gỡ mã</button></p>}
  </div>;
}

type ShopState = ReturnType<typeof useShop>["state"];
const selectedItems = (state: ShopState) => state.forCheckout === null ? state.cart : state.cart.filter(item => state.forCheckout!.includes(cartKey(item)));

export function Cart() {
  const { state, catalog, store, ready, setState, toast } = useShop();
  const buyable = state.cart.filter(item => byProduct(item.id, catalog));
  const selected = selectedItems(state).filter(item => byProduct(item.id, catalog));
  const subtotal = cartTotal(selected, catalog);
  const reduction = Math.min(subtotal, voucherAmount(state.voucher, state.gifts, store?.promotions, subtotal));
  function select(key: string, checked: boolean) {
    setState(previous => {
      const current = selectedItems(previous).map(cartKey);
      return { ...previous, forCheckout: checked ? [...current, key] : current.filter(item => item !== key) };
    });
  }
  function remove(key: string, wish?: string) {
    setState(previous => ({
      ...previous, cart: previous.cart.filter(item => cartKey(item) !== key),
      forCheckout: previous.forCheckout?.filter(item => item !== key) ?? null,
      wishlist: wish && !previous.wishlist.includes(wish) ? [...previous.wishlist, wish] : previous.wishlist,
    }));
    if (wish) toast("Đã chuyển sản phẩm sang danh sách yêu thích");
  }
  function quantity(key: string, delta: number) {
    setState(previous => ({ ...previous, cart: previous.cart.map(item => cartKey(item) === key ? { ...item, qty: Math.max(1, Math.min(99, item.qty + delta)) } : item) }));
  }
  return <main className="cart-page transaction-page"><section className="container"><div className="transaction-panel"><h1>Giỏ hàng</h1>
    {!ready ? <p role="status">Đang tải giỏ hàng…</p> : !state.cart.length ? <Empty title="Giỏ hàng đang trống" action="Tiếp tục mua sắm" href="/">Khám phá sản phẩm mới nhất tại TERUS TECH.</Empty> : <>
      <div className="cart-heading"><label><input type="checkbox" checked={!!buyable.length && selected.length === buyable.length} disabled={!buyable.length} onChange={event => setState(previous => ({ ...previous, forCheckout: event.target.checked ? null : [] }))} /> Tất cả sản phẩm</label>
        <button className="text-button" onClick={() => setState(previous => ({ ...previous, cart: [], forCheckout: null, voucher: "" }))}>Xóa tất cả</button></div>
      <div className="cart-list">{state.cart.map(item => {
        const key = cartKey(item);
        const product = byProduct(item.id, catalog);
        if (!product) return <div className="cart-row" key={key}>
          <input type="checkbox" aria-label="Sản phẩm tạm dừng bán" disabled /><img src={byProduct(item.id)?.image ?? "/assets/terus-icon.svg"} alt="" />
          <div className="cart-line-content"><h3>{byProduct(item.id)?.name ?? item.id}</h3><small className="cart-variant">Sản phẩm tạm dừng bán</small>
            <button className="text-button" onClick={() => remove(key)}>Xóa</button></div>
        </div>;
        const variant = [item.color, item.storage, item.care && carePlan(product)?.label].filter(Boolean).join(" · ");
        return <div className="cart-row" key={key}>
          <input type="checkbox" aria-label={"Chọn " + product.name + " " + variant} checked={state.forCheckout === null || state.forCheckout.includes(key)} onChange={event => select(key, event.target.checked)} />
          <img src={product.image} alt={product.name} />
          <div className="cart-line-content"><h3><Link href={"/product/" + item.id}>{variantTitle(product, item.storage)}</Link></h3><small className="cart-variant">{variant}</small>
            <div className="cart-line-actions"><button className="text-button" aria-label={"Xóa " + product.name} onClick={() => remove(key)}>Xóa</button><button className="text-button" onClick={() => remove(key, item.id)}>Lưu yêu thích</button></div>
          </div>
          <div className="qty"><button aria-label="Giảm số lượng" disabled={item.qty <= 1} onClick={() => quantity(key, -1)}>−</button><span>{item.qty}</span><button aria-label="Tăng số lượng" disabled={item.qty >= 99} onClick={() => quantity(key, 1)}>+</button></div>
          <strong className="row-price">{money(unitPrice(item, catalog) * item.qty)}</strong>
        </div>;
      })}</div>
      <Fulfilment id="cart-delivery" items={selected} />
      <VoucherPicker subtotal={subtotal} />
      <Amounts subtotal={subtotal} reduction={reduction}>{selected.length ? <ButtonLink className="btn btn-primary btn-block" href="/checkout">Đặt hàng</ButtonLink> : <button className="btn btn-primary btn-block" disabled>Đặt hàng</button>}</Amounts>
    </>}
  </div></section></main>;
}

export function Checkout() {
  const { state, catalog, store, ready, setState } = useShop();
  const availablePayments = store?.checkoutMode === "cod" ? payments.slice(0, 1) : payments;
  const router = useRouter();
  const { busy, message, error, submit } = useFormSubmission();
  const [delivery, setDelivery] = useState<Delivery>("standard");
  const [draft, setDraft] = useState({ name: "", phone: "", email: undefined as string | undefined, address: "", city: "", district: "", ward: "" });
  const [savedId, setSavedId] = useState("");
  const submission = useRef<{ signature: string; id?: string } | null>(null);
  const items = selectedItems(state).filter(item => byProduct(item.id, catalog));
  const modes = deliveryOptions(state.postal, items, catalog, store?.branches);
  const mode = modes.includes(delivery) ? delivery : "standard";
  const subtotal = cartTotal(items, catalog);
  const reduction = Math.min(subtotal, voucherAmount(state.voucher, state.gifts, store?.promotions, subtotal));
  const fee = deliveryTiming(mode, state.postal, store?.branches).fee;
  const total = subtotal + fee - reduction;
  const zone = zoneFor(state.postal);
  function chooseAddress(id: string) {
    setSavedId(id);
    const address = state.addresses.find(item => item.id === id);
    if (!address) return;
    setDraft(previous => ({ ...previous, name: address.name, phone: address.phone, address: address.address, city: address.city, district: address.district ?? "", ward: address.ward ?? "" }));
    if (address.postal) setState(previous => ({ ...previous, postal: address.postal! }));
  }
  async function place(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = formValues(event.currentTarget);
    const payload = { ...values, mode, postal: state.postal, voucher: state.voucher, items };
    const signature = JSON.stringify(payload);
    if (submission.current?.signature !== signature) submission.current = { signature, id: globalThis.crypto.randomUUID?.() };
    const result = await submit("checkout", { ...payload, requestId: submission.current.id });
    if (!result?.reference) return;
    const gift = state.gifts.find(item => item.code === state.voucher);
    const order: Order = {
      code: result.reference, date: Date.now(), mode, postal: state.postal, payment: values.payment,
      total: result.total ?? total, fee: result.fee ?? fee, reduction: result.reduction ?? reduction,
      giftCode: gift?.code, trackingToken: result.trackingToken, status: result.trackingToken ? "placed" : undefined,
      items: result.items ?? items.map(item => {
        const product = byProduct(item.id, catalog);
        return { ...item, unitPrice: unitPrice(item, catalog), protection: item.care && product ? carePlan(product) : undefined };
      }),
    };
    const address: Address | null = values.saveAddress && mode !== "pickup" ? {
      id: savedId || demoCode("DC"), name: values.name, phone: values.phone, address: values.address, city: values.city,
      district: values.district, ward: values.ward, postal: state.postal,
    } : null;
    setState(previous => {
      const ordered = new Map(items.map(item => [cartKey(item), item.qty]));
      return {
        ...previous, orders: [order, ...previous.orders], voucher: "", referral: "", forCheckout: null,
        cart: previous.cart.flatMap(item => {
          const quantity = item.qty - (ordered.get(cartKey(item)) ?? 0);
          return quantity > 0 ? [{ ...item, qty: quantity }] : [];
        }),
        gifts: gift ? previous.gifts.map(item => item.code === gift.code ? { ...item, balance: Math.max(0, item.balance - (order.reduction ?? 0)) } : item) : previous.gifts,
        addresses: address ? [address, ...previous.addresses.filter(item => item.id !== address.id)] : previous.addresses,
      };
    });
    router.replace("/success/" + order.code);
  }
  function field(name: keyof typeof draft, label: string, full = false) {
    return <div className={"field" + (full ? " full" : "")}><Field name={name} label={label} autoComplete={{ name: "name", phone: "tel", email: "email", address: "street-address", city: "address-level1", district: "address-level2", ward: "address-level3" }[name]} type={name === "phone" ? "tel" : name === "email" ? "email" : "text"}
      required={!["district", "ward"].includes(name)} minLength={name === "address" ? 5 : name === "phone" ? 9 : 2} maxLength={name === "email" ? 254 : name === "address" ? 200 : name === "phone" ? 16 : name === "name" ? 100 : 80}
      value={draft[name] ?? (validEmail(state.identity) ? state.identity : "")}
      onChange={event => setDraft(previous => ({ ...previous, [name]: event.target.value }))} /></div>;
  }
  return <main className="checkout-page transaction-page"><section className="container">
    {!ready ? <p role="status">Đang tải giỏ hàng…</p> : !items.length ? <Empty title="Chưa có sản phẩm để đặt" action="Về giỏ hàng" href="/cart" /> : <form className="checkout-card" id="checkout-form" onSubmit={place}>
      <ol className="checkout-progress"><li><Link href="/cart">Giỏ hàng</Link></li><li aria-current="step">Nhận hàng và thanh toán</li><li>Xác nhận</li></ol>
      <h1 className="next-checkout-title">Thanh toán</h1>
      <Fulfilment id="checkout-delivery" items={items} />
      <fieldset className="fulfillment-section"><legend>Hình thức nhận hàng</legend>{modes.map(option => {
        const timing = deliveryTiming(option, state.postal, store?.branches);
        return <label className="fulfillment-choice" key={option}><input type="radio" name="delivery" value={option} checked={mode === option} onChange={() => setDelivery(option)} /><span><strong>{timing.label}</strong><small>{option === "pickup" ? zone?.store + " · " + timing.time : timing.time + (timing.fee ? " · " + money(timing.fee) : "")}</small></span></label>;
      })}</fieldset>
      <h2>Thông tin người nhận</h2>
      <div className="form-grid">
        {!!state.addresses.length && <label className="field full">Dùng địa chỉ đã lưu<select value={savedId} onChange={event => chooseAddress(event.target.value)}><option value="">Nhập địa chỉ mới</option>{state.addresses.map(item => <option key={item.id} value={item.id}>{item.name} · {item.address}</option>)}</select></label>}
        {field("name", "Họ và tên")}{field("phone", "Số điện thoại")}{field("email", "Email", true)}
        {mode !== "pickup" && <div className="field full checkout-address-fields">
          {field("address", "Địa chỉ", true)}
          <div className="delivery-location">{field("city", "Tỉnh/thành phố")}{field("district", "Quận/huyện")}{field("ward", "Phường/xã")}</div>
          <label className="checkout-save"><input name="saveAddress" type="checkbox" /> Lưu địa chỉ cho lần sau</label>
        </div>}
        <label className="field full">Ghi chú<textarea name="note" maxLength={400} placeholder="Nhập ghi chú" /></label>
      </div>
      <div className="checkout-section"><h2>Người nhận thay (nếu có)</h2><div className="form-grid"><Field name="recipient" label="Tên người nhận thay" maxLength={100} /><Field name="recipientPhone" label="Số điện thoại người nhận thay" type="tel" maxLength={16} /></div></div>
      {store && <details className="checkout-section checkout-referral" open={state.referral ? true : undefined}><summary>Mã giới thiệu</summary><div className="form-grid">
        <Field name="referral" label="Mã giới thiệu cho đơn đầu tiên" maxLength={24} value={state.referral} onChange={event => setState(previous => ({ ...previous, referral: event.target.value.toUpperCase() }))} />
      </div></details>}
      <div className="checkout-section"><h2>Phương thức thanh toán</h2><div className="payment-options">{availablePayments.map(([value, label]) => <label className="radio-card" key={value}><input name="payment" type="radio" value={value} defaultChecked={value === "cod"} /><span>{label}</span></label>)}</div></div>
      <Amounts subtotal={subtotal} fee={fee} reduction={reduction}>
        <Feedback message={message} error={error} />
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>{busy ? "Đang đặt hàng…" : "Đặt hàng"}</button>
      </Amounts>
    </form>}
  </section></main>;
}

export function Success({ code }: { code?: string }) {
  const { state, ready } = useShop();
  const order = code ? state.orders.find(item => item.code === code.toUpperCase()) : state.orders[0];
  return <main className="success-screen"><section className="success-card">
    {!ready ? <p role="status">Đang tải thông tin đơn…</p> : order ? <>
      <div className="success-mark" aria-hidden="true">✓</div><p className="eyebrow">Đặt hàng thành công</p><h1>Đơn hàng đã được ghi nhận.</h1>
      <p>Mã đơn demo <strong>#{order.code}</strong> · {money(order.total)}</p>
      <div className="button-row next-center-actions"><ButtonLink className="btn btn-primary" href={"/track/" + order.code}>Theo dõi đơn</ButtonLink><ButtonLink href="/">Về trang chủ</ButtonLink></div>
    </> : <Empty title="Không tìm thấy đơn trong phiên này" href="/track" action="Tra cứu đơn hàng" />}
  </section></main>;
}

export function Track({ code }: { code?: string }) {
  const { state, catalog, setState, ready, toast } = useShop();
  const router = useRouter();
  const [query, setQuery] = useState(code ?? "");
  const [clock, setClock] = useState(0);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");
  useEffect(() => {
    setClock(Date.now());
    const timer = setInterval(() => setClock(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const key = code?.toUpperCase();
  const order = key === sampleOrder.code ? sampleOrder : state.orders.find(item => item.code === key);
  useTrackedOrders(!!key, key);
  const stage = order ? orderStage(order, clock) : 0;
  function lookup(event: FormEvent) {
    event.preventDefault();
    const requested = query.trim().toUpperCase().replace(/^#/, "");
    if (requested) router.push("/track/" + encodeURIComponent(requested));
  }
  async function cancel(item: Order) {
    if (cancelling || item.cancelled || orderStage(item, Date.now()) > 1) return;
    setCancelError("");
    setCancelling(true);
    try {
      if (item.trackingToken) await trackStatus(item, true);
      setState(previous => applyOrderStatus(previous, item.code, "cancelled"));
      toast("Đã ghi nhận hủy đơn demo");
    } catch (failure) {
      setCancelError(failure instanceof Error ? failure.message : "Chưa hủy được đơn.");
    } finally { setCancelling(false); }
  }
  function rebuy(items: CartLine[]) {
    const available = items.filter(item => byProduct(item.id, catalog));
    if (!available.length) { toast("Các sản phẩm trong đơn đang tạm dừng bán"); return; }
    setState(previous => ({ ...previous, cart: available.reduce(mergeCart, previous.cart), forCheckout: null }));
    router.push("/cart");
  }
  return <main className="section shop-page"><div className="container"><Breadcrumb items={[["Tra cứu đơn hàng"]]} /><h1>Tra cứu đơn hàng</h1>
    <form className="shop-form tracking-form" onSubmit={lookup}>
      <Field name="code" label="Mã đơn hàng" required pattern={"#?[A-Za-z0-9\\-]{1,40}"} maxLength={41} placeholder="Ví dụ TT426019" value={query} onChange={event => setQuery(event.target.value)} />
      <button className="btn btn-primary">Tra cứu</button>
    </form>
    {!code && <p>Thử mã mẫu <Link href={"/track/" + sampleOrder.code}>{sampleOrder.code}</Link> hoặc nhập mã đơn đã đặt.</p>}
    {ready && code && !order && <Feedback error message="Không tìm thấy đơn với mã này trên trình duyệt hiện tại." />}
    {order && <section className="shop-card order-tracking">
      <h2>Đơn #{order.code}</h2><p>{dateLabel(order.date)} · <strong>{orderStatus(order, clock)}</strong></p>
      {!order.cancelled && <ol className="order-progress">{(order.mode === "pickup" ? pickupSteps : deliverySteps).map((step, index) => <li key={step} aria-current={index === stage ? "step" : undefined} className={index <= stage ? "reached" : undefined}><span aria-hidden="true">{index < stage ? "✓" : index + 1}</span>{step}</li>)}</ol>}
      <ul className="next-order-lines">{order.items.map((item, index) => <li key={cartKey(item) + index}>
        {byProduct(item.id, catalog) ? <Link href={"/product/" + item.id}>{item.name ?? byProduct(item.id, catalog)!.name}</Link> : <span>{item.name ?? item.id}</span>}
        <span>×{item.qty} · {money(item.unitPrice * item.qty)}</span></li>)}</ul>
      <p>Tổng đơn <strong>{money(order.total)}</strong></p>
      <div className="button-row"><button className="btn" onClick={() => rebuy(order.items.map(({ unitPrice: _, ...item }) => item))}>Mua lại</button><ButtonLink href="/account/support">Yêu cầu hỗ trợ</ButtonLink></div>
      {!order.cancelled && order.code !== sampleOrder.code && stage <= 1 && <details className="order-cancel"><summary>Hủy đơn demo</summary><p>Xác nhận hủy đơn #{order.code}.</p><button className="btn" disabled={cancelling} onClick={() => void cancel(order)}>{cancelling ? "Đang hủy…" : "Xác nhận hủy"}</button><Feedback error message={cancelError} /></details>}
    </section>}
  </div></main>;
}
