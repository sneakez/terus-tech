"use client";

import { useState } from "react";
import { money } from "../../lib/commerce";
import { normalize } from "../../lib/catalog";
import { formatNumber, tradeLabels, type LoyaltyPolicy, type RetailBranch, type TradeState } from "../../lib/retail";
import { AButton, Badge, DataTable, Drawer, Editor, Field, FilterSelect, PageTitle, Search, useAdminAction, ErrorText } from "./controls";
import { dateTime, type AdminGift, type AdminTrade, type Save, type Workspace } from "./model";

const number = (form: FormData, key: string) => Number(form.get(key));
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

function DeliveryEditor({ branch, save, close }: { branch: RetailBranch; save: Save; close(): void }) {
  const { rule } = branch;
  return <Drawer title={branch.store} description={branch.city + " · " + branch.code} close={close}>
    <Editor label="Lưu cách giao nhận" close={close} submit={form => save("delivery/" + branch.code, "PUT", {
      pickup: form.has("pickup"), fast: form.has("fast"), expressFee: number(form, "expressFee"),
      standardEta: text(form, "standardEta"), expressEta: text(form, "expressEta"), pickupEta: text(form, "pickupEta"),
    })}>
      <Field name="standardEta" label="Thời gian giao tiêu chuẩn" defaultValue={rule.standardEta} minLength={2} maxLength={60} required />
      <div className="admin-config-group">
        <label className="admin-check"><input type="checkbox" name="fast" defaultChecked={rule.fast} /> Bật giao nhanh</label>
        <Field name="expressEta" label="Thời gian giao nhanh" defaultValue={rule.expressEta} minLength={2} maxLength={60} required />
        <Field name="expressFee" label="Phí giao nhanh (đ)" type="number" min={0} max={1000000} defaultValue={rule.expressFee} required />
      </div>
      <div className="admin-config-group">
        <label className="admin-check"><input type="checkbox" name="pickup" defaultChecked={rule.pickup} /> Cho nhận tại cửa hàng</label>
        <Field name="pickupEta" label="Lịch nhận tại cửa hàng" defaultValue={rule.pickupEta} minLength={2} maxLength={60} required />
      </div>
    </Editor>
  </Drawer>;
}

export function DeliverySettings({ data, save }: { data: Workspace; save: Save }) {
  const [chosen, setChosen] = useState<RetailBranch>();
  return <>
    <PageTitle title="Giao nhận theo chi nhánh" summary="Điều chỉnh thời gian, phí giao nhanh và lựa chọn nhận tại cửa hàng theo khu vực." />
    <DataTable label="Chi nhánh giao nhận" columns={["Cửa hàng", "Tiêu chuẩn", "Giao nhanh", "Nhận tại cửa hàng", ""]}
      rows={data.delivery ?? []} rowKey={item => item.code} render={item => <>
        <td><strong>{item.store}</strong><small>{item.city} · {item.code}</small></td><td>{item.rule.standardEta}</td>
        <td>{item.rule.fast ? <><Badge tone="green">{item.rule.expressEta}</Badge><small>{money(item.rule.expressFee)}</small></> : "Đã tắt"}</td>
        <td>{item.rule.pickup ? item.rule.pickupEta : "Đã tắt"}</td>
        <td><AButton className="admin-row-action" onClick={() => setChosen(item)}>Chỉnh sửa</AButton></td>
      </>} />
    {chosen && <DeliveryEditor branch={chosen} close={() => setChosen(undefined)} save={save} />}
  </>;
}

export function LoyaltyEditor({ policy, save, close }: { policy: LoyaltyPolicy; save: Save; close(): void }) {
  return <Drawer title="Quy tắc TePoint" close={close}>
    <Editor label="Lưu quy tắc" close={close} submit={form => save("loyalty", "PUT", {
      spendPerPoint: number(form, "spendPerPoint"), referralBonus: number(form, "referralBonus"),
      expiryDays: number(form, "expiryDays"), silver: number(form, "silver"), gold: number(form, "gold"), platinum: number(form, "platinum"),
    })}>
      <Field name="spendPerPoint" label="Chi tiêu để nhận 1 TePoint (đ)" type="number" min={1000} max={1000000} defaultValue={policy.spendPerPoint} required />
      <div className="admin-form-grid">
        <Field name="referralBonus" label="TePoint thưởng giới thiệu" type="number" min={0} max={10000} defaultValue={policy.referralBonus} required />
        <Field name="expiryDays" label="Thời hạn điểm (ngày)" type="number" min={30} max={730} defaultValue={policy.expiryDays} required />
      </div>
      <div className="admin-config-group">
        <Field name="silver" label="Chi tiêu lên hạng Bạc (đ)" type="number" min={1} max={1000000000} defaultValue={policy.silver} required />
        <Field name="gold" label="Chi tiêu lên hạng Vàng (đ)" type="number" min={1} max={1000000000} defaultValue={policy.gold} required />
        <Field name="platinum" label="Chi tiêu lên hạng Bạch kim (đ)" type="number" min={1} max={1000000000} defaultValue={policy.platinum} required />
      </div>
    </Editor>
  </Drawer>;
}

const tradeActions: Partial<Record<TradeState, string>> = { checking: "Tiếp nhận kiểm định", approved: "Báo giá thu", declined: "Từ chối", closed: "Hoàn tất thu cũ" };
const tradeTone: Partial<Record<TradeState, string>> = { received: "amber", checking: "blue", approved: "green", closed: "green" };
const tradeAges: Record<string, string> = { recent: "Dưới 1 năm", used: "1–2 năm", old: "Trên 2 năm" };
const tradeConditions: Record<string, string> = { good: "Hoạt động tốt", worn: "Trầy xước nhẹ", broken: "Không khởi động được" };

function TradeEditor({ item, close, save }: { item: AdminTrade; save: Save; close(): void }) {
  const [next, setNext] = useState<TradeState | "">(item.allowed[0] ?? "");
  return <Drawer title={"Yêu cầu #" + item.code} description={dateTime(item.createdAt)} close={close}>
    <div className="admin-detail-badges"><Badge tone={tradeTone[item.status]}>{tradeLabels[item.status]}</Badge></div>
    <dl className="admin-record">
      <div><dt>Thiết bị cũ</dt><dd>{item.device}</dd></div><div><dt>Sản phẩm khách muốn mua</dt><dd>{item.target}</dd></div>
      <div><dt>Tình trạng khai báo</dt><dd>{tradeConditions[item.condition]} · {tradeAges[item.age]}</dd></div><div><dt>Ước tính ban đầu</dt><dd>{money(item.estimate)}</dd></div>
      <div><dt>Khách hàng</dt><dd>{item.name}</dd></div><div><dt>Email</dt><dd>{item.email}</dd></div>
      {item.offer != null && <div><dt>Giá đã báo</dt><dd>{money(item.offer)}</dd></div>}
    </dl>
    {item.note && <p className="admin-ticket-message">{item.note}</p>}
    {next && <Editor label="Cập nhật yêu cầu" close={close} submit={form => save("trade-ins/" + item.code, "PATCH", {
      status: next, offer: next === "approved" ? number(form, "offer") : null, note: text(form, "note"),
    })}>
      <label className="admin-field"><span>Bước xử lý</span><select value={next} onChange={event => setNext(event.target.value as TradeState)}>
        {item.allowed.map(value => <option key={value} value={value}>{tradeActions[value]}</option>)}
      </select></label>
      {next === "approved" && <Field name="offer" label="Giá nhận thu (đ)" type="number" min={10000} max={100000000} defaultValue={item.estimate} required />}
      <label className="admin-field"><span>Ghi chú hiển thị cho khách</span><textarea name="note" rows={3} maxLength={500} defaultValue={item.note} /></label>
    </Editor>}
  </Drawer>;
}

export function TradeIns({ data, save }: { data: Workspace; save: Save }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [code, setCode] = useState("");
  const items = data.tradeIns ?? [];
  const selected = items.find(item => item.code === code);
  const term = normalize(query.trim());
  const rows = items.filter(item => (!status || item.status === status) && normalize([item.code, item.device, item.name].join(" ")).includes(term));
  return <>
    <PageTitle title="Thu cũ đổi mới" summary="Tiếp nhận yêu cầu, kiểm định và báo giá thu cũ để khách theo dõi." />
    <DataTable label="Yêu cầu thu cũ" columns={["Mã yêu cầu", "Thiết bị cũ", "Khách hàng", "Giá thu", "Trạng thái", ""]}
      rows={rows} rowKey={item => item.code} empty="Các yêu cầu gửi từ trang điện thoại sẽ xuất hiện tại đây."
      toolbar={<><Search value={query} onChange={setQuery} placeholder="Mã yêu cầu, thiết bị, khách hàng" />
        <FilterSelect label="Trạng thái thu cũ" value={status} onChange={setStatus}><option value="">Mọi trạng thái</option>
          {Object.entries(tradeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </FilterSelect></>}
      render={item => <><td><strong className="admin-code">#{item.code}</strong><small>{dateTime(item.createdAt)}</small></td>
        <td>{item.device}</td><td>{item.name}</td><td className="admin-amount">{money(item.offer ?? item.estimate)}</td>
        <td><Badge tone={tradeTone[item.status]}>{tradeLabels[item.status]}</Badge></td>
        <td><AButton className="admin-row-action" onClick={() => setCode(item.code)}>Chi tiết</AButton></td></>} />
    {selected && <TradeEditor key={selected.code + selected.status} item={selected} close={() => setCode("")} save={save} />}
  </>;
}

const giftEvents: Record<string, string> = { issued: "Phát hành", spent: "Thanh toán đơn", restored: "Hoàn vào thẻ", held: "Tạm khóa", enabled: "Mở lại" };
function giftState(item: AdminGift) {
  return item.expiresAt && Date.parse(item.expiresAt) < Date.now() ? "Đã hết hạn" : !item.active ? "Đang khóa" : item.balance > 0 ? "Có số dư" : "Hết số dư";
}

function GiftDetail({ item, save, close }: { item: AdminGift; save: Save; close(): void }) {
  const { busy, error, run } = useAdminAction();
  return <Drawer title={"Thẻ " + item.code} close={close}>
    <dl className="admin-record"><div><dt>Số dư</dt><dd>{money(item.balance)}</dd></div><div><dt>Mệnh giá gốc</dt><dd>{item.initial ? money(item.initial) : "—"}</dd></div>
      <div><dt>Trạng thái</dt><dd>{giftState(item)}</dd></div><div><dt>Hết hạn</dt><dd>{item.expiresAt ? dateTime(item.expiresAt) : "—"}</dd></div></dl>
    <section className="admin-drawer-section"><h3>Lịch sử số dư</h3>
      <ol className="admin-history-list">{item.history.map((entry, i) => <li key={entry.at + i}>
        <strong>{giftEvents[entry.kind] || entry.kind}{entry.amount ? " · " + (entry.amount > 0 ? "+" : "−") + formatNumber(Math.abs(entry.amount)) + "đ" : ""}</strong>
        <small>{dateTime(entry.at)}{entry.reference && " · " + entry.reference}</small></li>)}</ol>
      {!item.history.length && <p>Chưa có giao dịch trên thẻ này.</p>}
    </section>
    <ErrorText text={error} /><div className="admin-form-actions"><AButton disabled={busy} kind={item.active ? "danger" : "secondary"} onClick={() => void run(() =>
      save("gifts/" + item.id, "PUT", { active: !item.active }))}>{item.active ? "Tạm khóa thẻ" : "Mở lại thẻ"}</AButton></div>
  </Drawer>;
}

export function GiftLedger({ data, save }: { data: Workspace; save: Save }) {
  const [query, setQuery] = useState("");
  const [id, setId] = useState("");
  const items = data.gifts ?? [];
  const selected = items.find(item => item.id === id);
  return <>
    <PageTitle title="Thẻ quà tặng" summary="Tra cứu số dư, phát hành, lần sử dụng và hoàn vào thẻ." />
    <DataTable label="Sổ thẻ quà tặng" columns={["Mã thẻ", "Mệnh giá", "Số dư", "Trạng thái", ""]}
      rows={items.filter(item => item.code.toLowerCase().includes(query.trim().toLowerCase()))} rowKey={item => item.id}
      empty="Thẻ tạo từ cửa hàng sẽ xuất hiện tại đây." toolbar={<Search value={query} onChange={setQuery} placeholder="Tìm theo bốn ký tự cuối" />}
      render={item => <><td><strong>{item.code}</strong>{item.expiresAt && <small>Hạn {dateTime(item.expiresAt)}</small>}</td>
        <td>{item.initial ? money(item.initial) : "—"}</td><td className="admin-amount">{money(item.balance)}</td>
        <td><Badge tone={giftState(item) === "Có số dư" ? "green" : "neutral"}>{giftState(item)}</Badge></td>
        <td><AButton className="admin-row-action" onClick={() => setId(item.id)}>Chi tiết</AButton></td></>} />
    {selected && <GiftDetail item={selected} save={save} close={() => setId("")} />}
  </>;
}
