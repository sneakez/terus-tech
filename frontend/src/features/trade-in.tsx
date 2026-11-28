"use client";

import Link from "../components/shop-link";
import { useState, type FormEvent } from "react";
import { Feedback, Field, formValues } from "../components/forms";
import { Modal, ModalHeading } from "../components/ui";
import { money } from "../lib/commerce";
import type { Product } from "../lib/catalog";
import type { TradeSelection } from "../lib/retail";
import { useShop } from "../providers/shop";
import { quoteTrade, sendTrade } from "../services/shop-operations";

const ages: Record<string, number> = { recent: .45, used: .28, old: .14 };
const conditions: Record<string, number> = { good: 1, worn: .65, broken: 0 };

export function TradeDialog({ product, close }: { product: Product; close(): void }) {
  const { state, store, catalog, setState } = useShop();
  const devices = catalog.filter(item => item.categorySlug === product.categorySlug);
  const [quoted, setQuoted] = useState<{ selection: TradeSelection; estimate: number; requestId: string }>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [reference, setReference] = useState("");
  async function quote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const { device, age, condition } = formValues(event.currentTarget);
    const selection = { product: product.id, device, age, condition };
    setBusy(true);
    setMessage("");
    try {
      const original = devices.find(item => item.id === device)?.price ?? 0;
      const estimate = store ? (await quoteTrade(selection)).estimate
        : Math.floor(Math.min(product.price / 2, original * ages[age] * conditions[condition]) / 10_000) * 10_000;
      setQuoted({ selection, estimate, requestId: crypto.randomUUID() });
    } catch (error) { setMessage(error instanceof Error ? error.message : "Chưa tính được giá trị thu cũ."); }
    finally { setBusy(false); }
  }
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !quoted) return;
    const { name, email } = formValues(event.currentTarget);
    setBusy(true);
    setMessage("");
    try {
      const record = await sendTrade(quoted.selection, { name, email, requestId: quoted.requestId });
      const device = devices.find(item => item.id === quoted.selection.device)?.name ?? quoted.selection.device;
      setState(previous => ({ ...previous, tradeIns: [{ ...record, device }, ...previous.tradeIns.filter(item => item.code !== record.code)] }));
      setReference(record.code);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Chưa gửi được yêu cầu thu cũ."); }
    finally { setBusy(false); }
  }
  return <Modal kind="storefront-overlay" title="Ước tính thu cũ" onClose={close}><div className="storefront-dialog next-dialog-panel">
    <ModalHeading title="Ước tính thu cũ" close={close} />
    {reference ? <div className="shop-form"><p role="status">Đã gửi yêu cầu #{reference}.</p><Link className="btn btn-primary" href="/account/trade-in" onClick={close}>Theo dõi yêu cầu</Link></div> : <>
      <form className="shop-form" onSubmit={quote} onChange={() => { setQuoted(undefined); setMessage(""); }}>
        <label>Mẫu thiết bị cũ<select name="device" defaultValue="" required autoFocus disabled={busy}><option value="" disabled>Chọn thiết bị</option>{devices.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Tuổi thiết bị<select name="age" disabled={busy}><option value="recent">Dưới 1 năm</option><option value="used">1–2 năm</option><option value="old">Trên 2 năm</option></select></label>
        <label>Tình trạng<select name="condition" disabled={busy}><option value="good">Hoạt động tốt</option><option value="worn">Trầy xước nhẹ</option><option value="broken">Không khởi động được</option></select></label>
        <button className="btn" disabled={busy}>Xem ước tính</button>
      </form>
      {quoted && <div className="trade-estimate"><strong>{quoted.estimate > 0 ? money(quoted.estimate) : "Thiết bị chưa đủ điều kiện"}</strong><small>Giá chính thức được báo sau khi kiểm định.</small></div>}
      {store && !!quoted?.estimate && <form className="shop-form" onSubmit={send}>
        <Field name="name" label="Họ và tên" autoComplete="name" minLength={2} maxLength={100} required defaultValue={state.profile.name} />
        <Field name="email" label="Email" type="email" autoComplete="email" maxLength={254} required defaultValue={state.identity.includes("@") ? state.identity : ""} />
        <button className="btn btn-primary" disabled={busy}>Gửi kiểm định</button>
      </form>}
      <Feedback message={message} error={!!message} />
    </>}
  </div></Modal>;
}
