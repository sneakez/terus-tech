"use client";

import { useState } from "react";
import Link from "../../components/shop-link";
import { normalize } from "../../lib/catalog";
import { money, type OrderState } from "../../lib/commerce";
import { formatNumber } from "../../lib/retail";
import { AButton, AdminIcon, Badge, DataTable, Drawer, Editor, ErrorText, Field, FilterSelect, PageTitle, Search, useAdminAction } from "./controls";
import { branchName, dateTime, deliveryLabels, orderActions, orderStates, paymentLabels, paymentStatusLabels, ticketStates, type AdminOrder,
  type Customer, type Filters, type Inventory, type Save, type Ticket, type Workspace } from "./model";
import { LoyaltyEditor } from "./retail";

const matches = (query: string, ...values: string[]) => normalize(values.join(" ")).includes(normalize(query.trim()));
const raw = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

function BranchFilter({ data, value, change }: { data: Workspace; value: string; change(value: string): void }) {
  return data.branches.length > 1 ? <FilterSelect label="Chi nhánh" value={value} onChange={change}>
    <option value="">Tất cả chi nhánh</option>{data.branches.map(branch => <option key={branch.code} value={branch.code}>{branch.district}</option>)}
  </FilterSelect> : null;
}

function OrderTable({ rows, data, open, toolbar, compact = false }: {
  rows: AdminOrder[]; data: Workspace; open?(code: string): void; toolbar?: React.ReactNode; compact?: boolean;
}) {
  return <DataTable label="Đơn hàng" columns={["Mã đơn", "Khách hàng", "Trạng thái", "Chi nhánh", "Giá trị", ""]} rows={rows}
    rowKey={order => order.code} toolbar={toolbar} limit={compact ? 5 : 12} render={order => <>
      <td><strong className="admin-code">#{order.code}</strong><small>{dateTime(order.createdAt)}</small></td>
      <td><strong>{order.name}</strong><small>{deliveryLabels[order.mode]}</small></td>
      <td><Badge value={order.status}>{orderStates[order.status]}</Badge></td>
      <td>{branchName(data.branches, order.branch)}</td><td className="admin-amount">{money(order.total)}</td>
      <td>{open ? <AButton className="admin-row-action" onClick={() => open(order.code)} aria-label={"Xem " + order.code}>Chi tiết <AdminIcon name="right" /></AButton>
        : <Link className="admin-row-link" href={"/admin/orders?order=" + order.code} aria-label={"Xem " + order.code}>Chi tiết <AdminIcon name="right" /></Link>}</td>
    </>} />;
}

export function Overview({ data }: { data: Workspace }) {
  const can = (screen: string) => data.session.modules.some(item => item === screen);
  const counts = Object.fromEntries(Object.keys(orderStates).map(key => [key, data.orders.filter(order => order.status === key).length]));
  const low = data.inventory.filter(item => item.onHand - item.reserved <= 3 && data.products.some(product => product.id === item.productId && product.published));
  const queue = data.tickets.filter(item => item.status !== "resolved");
  const summary = [
    ...(can("orders") ? [
      { href: "/admin/orders?status=placed", icon: "bag" as const, title: "Đơn chờ xác nhận", value: counts.placed, detail: "Đơn mới từ cửa hàng" },
      { href: "/admin/orders?status=ready", icon: "check" as const, title: "Sẵn sàng nhận", value: counts.ready, detail: "Đơn chờ khách đến lấy" },
    ] : []),
    ...(can("inventory") ? [{ href: "/admin/inventory?status=low", icon: "warehouse" as const, title: "SKU tồn thấp", value: low.length, detail: "Khả dụng từ 3 sản phẩm trở xuống" }] : []),
    ...(can("tickets") ? [{ href: "/admin/tickets?status=open", icon: "support" as const, title: "Yêu cầu đang mở", value: queue.length, detail: "Mới hoặc đang xử lý" }] : []),
    ...(can("products") && !can("orders") ? [{ href: "/admin/products", icon: "box" as const, title: "Đã công bố", value: data.products.filter(item => item.published).length, detail: "Sản phẩm hiển thị trên web" }] : []),
    ...(can("promotions") && !can("orders") ? [{ href: "/admin/promotions", icon: "tag" as const, title: "Voucher hoạt động", value: data.promotions.filter(item => item.active).length, detail: "Có thể dùng khi thanh toán" }] : []),
  ];
  return <>
    <PageTitle title="Tổng quan vận hành" summary={data.session.staff.branch
      ? "Theo dõi công việc tại " + branchName(data.branches, data.session.staff.branch) + "."
      : "Theo dõi đơn hàng và các công việc cần xử lý."} />
    <div className="admin-metrics">{summary.map(item => <Link key={item.title} href={item.href} className="admin-metric">
      <span className="admin-metric-top"><span className="admin-metric-icon"><AdminIcon name={item.icon} /></span>
        <AdminIcon name="right" /></span><span className="admin-metric-label">{item.title}</span>
      <strong>{item.value ?? 0}</strong><small>{item.detail}</small>
    </Link>)}</div>
    {can("orders") && <div className="admin-overview-grid">
      <div className="admin-priority"><div className="admin-section-head"><h2>Đơn hàng gần đây</h2>
        <Link className="admin-text-link" href="/admin/orders">Xem tất cả <AdminIcon name="right" /></Link></div>
        <OrderTable data={data} rows={data.orders.slice(0, 5)} compact />
      </div>
      <section className="admin-panel admin-queue-panel"><h2>Tiến độ xử lý</h2><p>{data.orders.length} đơn trong phạm vi của bạn</p>
        {!!data.orders.length && <div className="admin-status-track" aria-hidden="true">{Object.entries(orderStates).map(([key]) =>
          !!counts[key] && <span key={key} className={"admin-track--" + key} style={{ flex: counts[key] }} />)}</div>}
        <ul className="admin-counts">{Object.entries(orderStates).map(([key, label]) => <li key={key}>
          <Link href={"/admin/orders?status=" + key}><Badge value={key}>{label}</Badge><strong>{counts[key] ?? 0}</strong></Link></li>)}</ul>
      </section>
    </div>}
    {!can("orders") && can("products") && <div className="admin-priority">
      <div className="admin-section-head"><h2>Danh mục sản phẩm</h2><Link className="admin-text-link" href="/admin/products">Quản lý sản phẩm <AdminIcon name="right" /></Link></div>
      <DataTable label="Sản phẩm" columns={["Tên", "Danh mục", "Giá bán", "Trạng thái"]} rows={data.products.slice(0, 6)} rowKey={item => item.id}
        render={item => <><td><strong>{item.name}</strong></td><td>{item.category}</td><td className="admin-amount">{money(item.price)}</td><td><Badge tone={item.published ? "green" : "neutral"}>{item.published ? "Đã công bố" : "Bản nháp"}</Badge></td></>} />
    </div>}
  </>;
}

function OrderDrawer({ order, data, save, close }: { order: AdminOrder; data: Workspace; save: Save; close(): void }) {
  const [confirm, setConfirm] = useState<"cancelled" | "refund" | null>(null);
  const { busy, error, run } = useAdminAction();
  const forward = order.allowed.find(status => status !== "cancelled");
  const path = "orders/" + order.code;
  function complete(status: OrderState | "refund") {
    void run(async () => {
      await save(path + (status === "refund" ? "/refund" : "/status"), "POST", status === "refund" ? undefined : { status });
      setConfirm(null);
    });
  }
  return <Drawer title={"Đơn #" + order.code} description={dateTime(order.createdAt)} close={close}>
    <div className="admin-detail-badges"><Badge value={order.status}>{orderStates[order.status]}</Badge>
      <Badge value={order.paymentStatus}>{paymentStatusLabels[order.paymentStatus]}</Badge></div>
    <dl className="admin-record">
      <div><dt>Khách hàng</dt><dd>{order.name}</dd><dd>{[order.phone, order.email].filter(Boolean).join(" · ")}</dd></div>
      <div><dt>Chi nhánh</dt><dd>{branchName(data.branches, order.branch)}</dd><dd>{deliveryLabels[order.mode]}</dd></div>
      {order.address && <div><dt>Địa chỉ nhận hàng</dt><dd>{order.address}</dd></div>}
      <div><dt>Thanh toán</dt><dd>{paymentLabels[order.payment]}</dd></div>
      {order.note && <div><dt>Ghi chú</dt><dd>{order.note}</dd></div>}
    </dl>
    <section className="admin-drawer-section"><h3>Sản phẩm</h3>
      <ul className="admin-order-items">{order.items.map((item, index) => <li key={item.inventoryId + "-" + index}>
        <span><strong>{item.name}</strong><small>{item.color} · {item.storage}{item.care && " · Gói bảo vệ"} · ×{item.qty}</small></span><b>{money(item.qty * item.unitPrice)}</b>
      </li>)}</ul>
      <div className="admin-order-total"><span>Thành tiền</span><strong>{money(order.total)}</strong></div>
    </section>
    <section className="admin-drawer-section"><h3>Lịch sử đơn</h3><ol className="admin-history-list">
      {[...order.history].reverse().map((item, index) => <li key={item.at + index}><strong>{orderStates[item.status]}</strong><small>{dateTime(item.at)} · {item.actor}</small></li>)}
    </ol></section>
    <ErrorText text={error} />
    {confirm ? <div className="admin-confirm">
      <p>{confirm === "refund" ? "Ghi nhận hoàn tiền mô phỏng cho đơn này?" : "Hủy đơn sẽ trả số lượng đang giữ về tồn khả dụng."}</p>
      <div className="admin-form-actions"><AButton onClick={() => setConfirm(null)} disabled={busy}>Quay lại</AButton>
        <AButton kind="danger" disabled={busy} onClick={() => complete(confirm)}>{busy ? "Đang xử lý…" : confirm === "refund" ? "Xác nhận hoàn tiền" : "Xác nhận hủy đơn"}</AButton></div>
    </div> : <div className="admin-form-actions">
      {order.allowed.includes("cancelled") && <AButton kind="danger" onClick={() => setConfirm("cancelled")} disabled={busy}>Hủy đơn</AButton>}
      {order.canRefund && <AButton onClick={() => setConfirm("refund")} disabled={busy}>Duyệt hoàn tiền demo</AButton>}
      {forward && <AButton kind="primary" onClick={() => complete(forward)} disabled={busy}>{busy ? "Đang lưu…" : orderActions[forward]}</AButton>}
    </div>}
  </Drawer>;
}

export function Orders({ data, filters, save }: { data: Workspace; filters: Filters; save: Save }) {
  const [query, setQuery] = useState(filters.q ?? "");
  const [status, setStatus] = useState(filters.status ?? "");
  const [branch, setBranch] = useState(filters.branch ?? "");
  const [selected, setSelected] = useState(filters.order ?? "");
  const order = data.orders.find(item => item.code === selected);
  const rows = data.orders.filter(item => (!status || item.status === status) && (!branch || item.branch === branch) &&
    matches(query, item.code, item.name, item.email, item.phone));
  return <>
    <PageTitle title="Đơn hàng" summary="Xác nhận đơn và theo dõi từng bước giao nhận." />
    <OrderTable data={data} rows={rows} open={setSelected} toolbar={<>
      <Search value={query} onChange={setQuery} placeholder="Mã đơn, tên hoặc liên hệ" />
      <FilterSelect label="Trạng thái đơn" value={status} onChange={setStatus}><option value="">Mọi trạng thái</option>
        {Object.entries(orderStates).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</FilterSelect>
      <BranchFilter data={data} value={branch} change={setBranch} />
    </>} />
    {order && <OrderDrawer key={order.code} order={order} data={data} save={save} close={() => setSelected("")} />}
  </>;
}

export function Stock({ data, filters, save }: { data: Workspace; filters: Filters; save: Save }) {
  const [query, setQuery] = useState("");
  const [branch, setBranch] = useState(filters.branch ?? "");
  const [status, setStatus] = useState(filters.status ?? "");
  const [selected, setSelected] = useState<Inventory | null>(null);
  const close = () => setSelected(null);
  const name = (id: string) => data.products.find(item => item.id === id)?.name ?? id;
  const rows = data.inventory.filter(item => (!branch || item.branch === branch) &&
    (status !== "low" || item.onHand - item.reserved <= 3) && matches(query, item.id, name(item.productId), item.color, item.storage));
  return <>
    <PageTitle title="Tồn kho" summary="Kiểm tra tồn thực tế, số lượng đang giữ và số lượng có thể bán theo chi nhánh." />
    <DataTable label="Tồn kho theo SKU" columns={["SKU · Sản phẩm", "Chi nhánh", "Tồn thực tế", "Đang giữ", "Khả dụng", ""]} rows={rows} rowKey={item => item.id}
      toolbar={<><Search value={query} onChange={setQuery} placeholder="SKU, tên hoặc phiên bản" /><BranchFilter data={data} value={branch} change={setBranch} />
        <FilterSelect label="Mức tồn" value={status} onChange={setStatus}><option value="">Mọi mức tồn</option><option value="low">Tồn thấp</option></FilterSelect></>}
      render={item => <><td><strong>{name(item.productId)}</strong><small>{item.id} · {item.color} · {item.storage}</small></td>
        <td>{branchName(data.branches, item.branch)}</td><td className="admin-amount">{item.onHand}</td><td className="admin-amount">{item.reserved}</td>
        <td><Badge tone={item.onHand - item.reserved <= 3 ? "amber" : "green"}>{item.onHand - item.reserved}</Badge></td>
        <td><AButton className="admin-row-action" onClick={() => setSelected(item)} aria-label={"Điều chỉnh " + item.id}>Điều chỉnh</AButton></td></>} />
    {selected && <Drawer title={"Điều chỉnh " + selected.id} description={branchName(data.branches, selected.branch) + " · " + name(selected.productId)} close={close}>
      <Editor close={close} submit={form => save("inventory/" + selected.id, "PUT", { onHand: Number(raw(form, "onHand")), expected: selected.onHand, note: raw(form, "note") })}>
        <dl className="admin-record"><div><dt>Phiên bản</dt><dd>{selected.color} · {selected.storage}</dd></div><div><dt>Đang giữ cho đơn</dt><dd>{selected.reserved}</dd></div></dl>
        <Field name="onHand" label="Tồn thực tế mới" type="number" min={selected.reserved} max={100000} step={1} defaultValue={selected.onHand} required />
        <Field name="note" label="Lý do điều chỉnh" placeholder="Ví dụ nhập thêm hàng" minLength={3} maxLength={160} required />
      </Editor>
    </Drawer>}
  </>;
}

export function Customers({ data, save }: { data: Workspace; save: Save }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Customer | null>(null);
  const [configuring, setConfiguring] = useState(false);
  const rows = data.customers.filter(item => matches(query, item.name, item.email, item.phone, item.id));
  return <>
    <PageTitle title="Khách hàng" summary="Tra cứu đơn, hạng thành viên và số dư TePoint."
      action={data.loyalty && <AButton onClick={() => setConfiguring(true)}>Quy tắc TePoint</AButton>} />
    <DataTable label="Khách hàng" columns={["Khách hàng", "Liên hệ", "Hạng", "TePoint", "Đơn hàng", ""]} rows={rows} rowKey={item => item.id}
      toolbar={<Search value={query} onChange={setQuery} placeholder="Tên, email hoặc số điện thoại" />}
      render={item => <><td><strong>{item.name}</strong><small>{item.id}</small></td><td>{item.email || item.phone || "—"}</td>
        <td><Badge tone={item.registered ? "green" : "neutral"}>{item.member?.tier ?? (item.registered ? "Mới" : "Khách vãng lai")}</Badge></td>
        <td>{item.member ? formatNumber(item.member.points) : "—"}</td><td>{item.orders}</td>
        <td><AButton className="admin-row-action" onClick={() => setSelected(item)} aria-label={"Xem " + item.name}>Chi tiết <AdminIcon name="right" /></AButton></td></>} />
    {selected && <Drawer title={selected.name} description={selected.id} close={() => setSelected(null)}>
      <dl className="admin-record"><div><dt>Email</dt><dd>{selected.email || "—"}</dd></div><div><dt>Điện thoại</dt><dd>{selected.phone || "—"}</dd></div>
        <div><dt>Ghi nhận từ</dt><dd>{dateTime(selected.createdAt)}</dd></div><div><dt>Đơn đã đặt</dt><dd>{selected.orders}</dd></div>
        {selected.member && <><div><dt>Số dư TePoint</dt><dd>{formatNumber(selected.member.points)}</dd></div>
          <div><dt>Giới thiệu đã hoàn tất</dt><dd>{selected.member.referrals}</dd></div></>}
      </dl>
      {!!selected.orders && <Link className="admin-button admin-button--secondary" href={"/admin/orders?q=" + encodeURIComponent(selected.email || selected.phone)}>Xem đơn của khách <AdminIcon name="right" /></Link>}
    </Drawer>}
    {configuring && data.loyalty && <LoyaltyEditor policy={data.loyalty} close={() => setConfiguring(false)} save={save} />}
  </>;
}

function TicketDrawer({ ticket, data, save, close }: { ticket: Ticket; data: Workspace; save: Save; close(): void }) {
  const { busy, error, run } = useAdminAction();
  const next = ticket.status === "open" ? ["working", "Nhận xử lý"] : ticket.status === "working" ? ["resolved", "Đánh dấu đã giải quyết"] : null;
  return <Drawer title={"Yêu cầu #" + ticket.code} description={dateTime(ticket.createdAt)} close={close}>
    <div className="admin-detail-badges"><Badge value={ticket.status}>{ticketStates[ticket.status]}</Badge><Badge>{ticket.type}</Badge></div>
    <section className="admin-drawer-section"><h3>Nội dung</h3><p className="admin-ticket-message">{ticket.message}</p></section>
    {ticket.order && <Link className="admin-text-link" href={"/admin/orders?order=" + encodeURIComponent(ticket.order)}>Xem đơn #{ticket.order} <AdminIcon name="right" /></Link>}
    <ErrorText text={error} />
    {next && data.session.canUpdateTickets && <div className="admin-form-actions">
      <AButton kind="primary" disabled={busy} onClick={() => void run(() => save("tickets/" + ticket.code, "PATCH", { status: next[0] }))}>{busy ? "Đang lưu…" : next[1]}</AButton>
    </div>}
  </Drawer>;
}

export function Tickets({ data, filters, save }: { data: Workspace; filters: Filters; save: Save }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState(filters.status ?? "");
  const [type, setType] = useState("");
  const [selected, setSelected] = useState("");
  const ticket = data.tickets.find(item => item.code === selected);
  const rows = data.tickets.filter(item => (!status || (status === "open" ? item.status !== "resolved" : item.status === status)) &&
    (!type || item.type === type) && matches(query, item.code, item.order, item.message));
  return <>
    <PageTitle title="Hỗ trợ & đổi trả" summary="Nhận yêu cầu từ cửa hàng và cập nhật kết quả xử lý." />
    <DataTable label="Yêu cầu hỗ trợ" columns={["Mã yêu cầu", "Loại", "Đơn hàng", "Trạng thái", ""]} rows={rows} rowKey={item => item.code}
      toolbar={<><Search value={query} onChange={setQuery} placeholder="Mã yêu cầu, mã đơn hoặc nội dung" />
        <FilterSelect label="Trạng thái yêu cầu" value={status} onChange={setStatus}><option value="">Mọi trạng thái</option><option value="open">Đang mở</option><option value="working">Đang xử lý</option><option value="resolved">Đã giải quyết</option></FilterSelect>
        <FilterSelect label="Loại yêu cầu" value={type} onChange={setType}><option value="">Tất cả loại</option>{Array.from(new Set(data.tickets.map(item => item.type))).map(item => <option key={item}>{item}</option>)}</FilterSelect></>}
      render={item => <><td><strong className="admin-code">#{item.code}</strong><small>{dateTime(item.createdAt)}</small></td><td>{item.type}</td><td>{item.order || "—"}</td>
        <td><Badge value={item.status}>{ticketStates[item.status]}</Badge></td>
        <td><AButton className="admin-row-action" onClick={() => setSelected(item.code)} aria-label={"Xem " + item.code}>Chi tiết <AdminIcon name="right" /></AButton></td></>} />
    {ticket && <TicketDrawer key={ticket.code} ticket={ticket} data={data} save={save} close={() => setSelected("")} />}
  </>;
}
