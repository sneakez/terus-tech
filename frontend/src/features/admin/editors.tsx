"use client";

import { useState } from "react";
import Link from "../../components/shop-link";
import { iphoneBundle, normalize } from "../../lib/catalog";
import { money } from "../../lib/commerce";
import { tradeLabels, type TradeState } from "../../lib/retail";
import type { ShopPromotion } from "../../lib/store-snapshot";
import { AButton, AdminIcon, Badge, DataTable, Drawer, Editor, Field, FilterSelect, PageTitle, Search } from "./controls";
import { branchName, dateTime, orderStates, roleLabel, ticketStates, type AdminProduct, type Role, type Save, type Staff, type Workspace } from "./model";

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const selected = (form: FormData, key: string) => form.get(key) === "on";
const split = (value: string) => value.split(",").map(item => item.trim()).filter(Boolean);
const searchFor = (query: string, ...values: string[]) => normalize(values.join(" ")).includes(normalize(query.trim()));
const placeholderImage = "/assets/terus-icon.svg";
function pairs(value: string, label: string): [string, string][] {
  return value.split(/\r?\n/).filter(line => line.trim()).map(line => {
    const delimiter = line.indexOf("|");
    const key = line.slice(0, delimiter).trim();
    const content = line.slice(delimiter + 1).trim();
    if (delimiter < 1 || !key || !content) throw new Error(label + " cần hai phần cách nhau bằng dấu |.");
    return [key, content];
  });
}

function ProductEditor({ item, data, save, close }: { item?: AdminProduct; data: Workspace; save: Save; close(): void }) {
  const [name, setName] = useState(item?.name ?? "");
  const [customId, setCustomId] = useState<string | null>(item?.id ?? null);
  const [image, setImage] = useState(item?.image ?? placeholderImage);
  const [protection, setProtection] = useState(item?.protection ? item.protection.enabled ? "custom" : "off" : "default");
  const initialBundle = item?.bundle ?? (item?.id === "iphone-16" ? iphoneBundle : []);
  const suggested = normalize(name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50);
  const assets = new Map(data.products.map(product => [product.image, product.name]));
  assets.delete(placeholderImage);
  return <Drawer title={item ? "Chỉnh sửa sản phẩm" : "Thêm sản phẩm"} description={item?.name} close={close}>
    <Editor close={close} label={item ? "Lưu sản phẩm" : "Tạo sản phẩm"} submit={form => {
      const specRows = pairs(text(form, "specs"), "Thông số");
      if (new Set(specRows.map(row => row[0])).size !== specRows.length) throw new Error("Tên thông số bị lặp.");
      return save(item ? "products/" + item.id : "products", item ? "PUT" : "POST", {
        id: customId ?? suggested, name, categorySlug: text(form, "categorySlug"), image,
        price: Number(text(form, "price")), oldPrice: Number(text(form, "oldPrice") || text(form, "price")),
        short: text(form, "short"), colors: split(text(form, "colors")), storage: split(text(form, "storage")), published: selected(form, "published"),
        specs: Object.fromEntries(specRows), bundle: form.getAll("bundle").map(String),
        gallery: pairs(text(form, "gallery"), "Ảnh thư viện").map(([src, label]) => ({ src, label })),
        resetProtection: protection === "default", protection: protection === "default" ? undefined : {
          enabled: protection === "custom", months: Number(text(form, "protectionMonths")), price: Number(text(form, "protectionPrice")),
        },
      });
    }}>
      <Field name="name" label="Tên sản phẩm" value={name} required minLength={2} maxLength={140} onChange={event => setName(event.target.value)} />
      <div className="admin-form-grid"><Field name="id" label="Mã sản phẩm" value={customId ?? suggested} readOnly={!!item} required minLength={2} maxLength={50}
        pattern="[a-z0-9][a-z0-9\x2D]{1,49}" onChange={event => setCustomId(event.target.value)} />
        <label className="admin-field"><span>Danh mục</span><select name="categorySlug" defaultValue={item?.categorySlug ?? ""} required>
          <option value="" disabled>Chọn danh mục</option>{data.categories.map(category => <option key={category.slug} value={category.slug}>{category.label}</option>)}
        </select></label></div>
      <div className="admin-form-grid">
        <Field name="price" label="Giá bán (đ)" type="number" min={1000} max={500000000} defaultValue={item?.price} required />
        <Field name="oldPrice" label="Giá niêm yết (đ)" type="number" min={1000} max={500000000} defaultValue={item?.oldPrice} />
      </div>
      <div className="admin-form-grid">
        <Field name="colors" label="Màu, cách nhau bằng dấu phẩy" placeholder="Đen, Bạc" defaultValue={item?.colors.join(", ")} maxLength={420} required />
        <Field name="storage" label="Phiên bản, cách nhau bằng dấu phẩy" placeholder="128GB, 256GB" defaultValue={item?.storage.join(", ")} maxLength={420} required />
      </div>
      <label className="admin-field"><span>Mô tả ngắn</span><textarea name="short" rows={3} defaultValue={item?.short} minLength={3} maxLength={600} required /></label>
      <div className="admin-product-image-field">
        <img src={image} alt="" />
        <label className="admin-field"><span>Ảnh sản phẩm</span><select value={image} onChange={event => setImage(event.target.value)}>
          <option value={placeholderImage}>Logo TERUS TECH</option>{Array.from(assets).map(([src, label]) => <option key={src} value={src}>{label}</option>)}
        </select></label>
      </div>
      <details className="admin-config">
        <summary>Thông số, ảnh và mua kèm</summary>
        <div className="admin-config-body">
          <label className="admin-field"><span>Thông số hiển thị khi so sánh</span>
            <textarea name="specs" rows={5} maxLength={8000} placeholder="Màn hình | OLED 6,3 inch"
              defaultValue={Object.entries(item?.specs ?? {}).map(row => row.join(" | ")).join("\n")} />
          </label>
          <label className="admin-field"><span>Ảnh thư viện, mỗi dòng một đường dẫn và tên góc nhìn</span>
            <textarea name="gallery" rows={3} maxLength={3000} placeholder="/assets/iphone-16-ultramarine-front.png | Mặt trước"
              defaultValue={item?.gallery?.map(({ src, label }) => src + " | " + label).join("\n")} />
          </label>
          <fieldset className="admin-bundle-choices"><legend>Sản phẩm mua kèm, tối đa năm</legend>
            {data.products.filter(product => product.id !== item?.id && product.published).map(product =>
              <label className="admin-check" key={product.id}><input type="checkbox" name="bundle" value={product.id} defaultChecked={initialBundle.includes(product.id)} />{product.name}</label>)}
          </fieldset>
        </div>
      </details>
      <details className="admin-config"><summary>Gói bảo vệ</summary><div className="admin-config-body">
        <label className="admin-field"><span>Cách áp dụng</span><select value={protection} onChange={event => setProtection(event.target.value)}>
          <option value="default">Mặc định theo danh mục</option><option value="custom">Gói riêng</option><option value="off">Tắt gói bảo vệ</option>
        </select></label>
        {protection === "custom" && <div className="admin-form-grid">
          <Field name="protectionMonths" label="Thời hạn (tháng)" type="number" min={1} max={60} defaultValue={item?.protection?.months || 12} required />
          <Field name="protectionPrice" label="Giá gói (đ)" type="number" min={0} max={50000000} defaultValue={item?.protection?.price ?? 190000} required />
        </div>}
      </div></details>
      <label className="admin-check"><input name="published" type="checkbox" defaultChecked={item?.published ?? false} /> Công bố trên cửa hàng</label>
    </Editor>
  </Drawer>;
}

export function Products({ data, save }: { data: Workspace; save: Save }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [selectedProduct, choose] = useState<AdminProduct | "new" | null>(null);
  const rows = data.products.filter(item => (!status || (status === "published") === item.published) &&
    (!category || item.categorySlug === category) && searchFor(query, item.id, item.name, item.category));
  return <>
    <PageTitle title="Sản phẩm" summary="Chỉnh sửa danh mục, giá và phiên bản trước khi công bố trên cửa hàng."
      action={<AButton kind="primary" onClick={() => choose("new")}><AdminIcon name="plus" /> Thêm sản phẩm</AButton>} />
    <DataTable label="Danh mục sản phẩm" columns={["Sản phẩm", "Danh mục", "Giá bán", "Trạng thái", ""]} rows={rows} rowKey={item => item.id}
      toolbar={<><Search value={query} onChange={setQuery} placeholder="Tên hoặc mã sản phẩm" />
        <FilterSelect label="Danh mục sản phẩm" value={category} onChange={setCategory}><option value="">Tất cả danh mục</option>
          {data.categories.map(item => <option key={item.slug} value={item.slug}>{item.label}</option>)}</FilterSelect>
        <FilterSelect label="Trạng thái sản phẩm" value={status} onChange={setStatus}><option value="">Mọi trạng thái</option><option value="published">Đã công bố</option><option value="draft">Bản nháp</option></FilterSelect>
      </>} render={item => <>
        <td><div className="admin-product-cell"><span className="admin-product-thumb"><img src={item.image} alt="" loading="lazy" /></span>
          <span><strong>{item.name}</strong><small>{item.id}</small></span></div></td>
        <td>{item.category}<small>{item.colors.length * item.storage.length} tổ hợp SKU</small></td>
        <td className="admin-amount">{money(item.price)}</td>
        <td><Badge tone={item.published ? "green" : "neutral"}>{item.published ? "Đã công bố" : "Bản nháp"}</Badge></td>
        <td><AButton className="admin-row-action" aria-label={"Sửa " + item.name} onClick={() => choose(item)}>Chỉnh sửa</AButton></td>
      </>} />
    {selectedProduct && <ProductEditor data={data} item={selectedProduct === "new" ? undefined : selectedProduct} save={save} close={() => choose(null)} />}
  </>;
}

export function Promotions({ data, save }: { data: Workspace; save: Save }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState("");
  const [chosen, choose] = useState<ShopPromotion | "new" | null>(null);
  const [campaignOpen, setCampaignOpen] = useState(false);
  const item = chosen && chosen !== "new" ? chosen : undefined;
  const close = () => choose(null);
  const rows = data.promotions.filter(entry => (!active || entry.active === (active === "active")) && searchFor(query, entry.code, entry.name));
  return <>
    <PageTitle title="Khuyến mãi" summary="Lên lịch trưng bày sale và đặt điều kiện áp dụng voucher."
      action={<div className="admin-heading-actions"><AButton onClick={() => setCampaignOpen(true)}>Chiến dịch sale</AButton><AButton kind="primary" onClick={() => choose("new")}><AdminIcon name="plus" /> Tạo voucher</AButton></div>} />
    {data.campaign?.active && <div className="admin-campaign-note"><strong>{data.campaign.title}</strong><span>Kết thúc {dateTime(data.campaign.endsAt)}</span></div>}
    <DataTable label="Voucher" columns={["Mã / Tên", "Giảm", "Đơn tối thiểu", "Trạng thái", ""]} rows={rows} rowKey={entry => entry.code}
      toolbar={<><Search value={query} onChange={setQuery} placeholder="Tìm tên hoặc mã voucher" />
        <FilterSelect label="Trạng thái voucher" value={active} onChange={setActive}><option value="">Mọi trạng thái</option><option value="active">Đang hoạt động</option><option value="paused">Tạm dừng</option></FilterSelect></>}
      render={entry => <><td><strong className="admin-code">{entry.code}</strong><small>{entry.name}</small></td><td className="admin-amount">{money(entry.reduction)}</td>
        <td>{entry.minimum > 0 ? money(entry.minimum) : "Mọi đơn"}</td>
        <td><Badge tone={entry.active ? "green" : "neutral"}>{entry.active ? "Đang hoạt động" : "Tạm dừng"}</Badge></td>
        <td><AButton className="admin-row-action" aria-label={"Sửa voucher " + entry.code} onClick={() => choose(entry)}>Chỉnh sửa</AButton></td></>} />
    {chosen && <Drawer title={item ? "Chỉnh sửa voucher" : "Tạo voucher"} description={item?.code} close={close}>
      <Editor close={close} label="Lưu voucher" submit={form => save(item ? "promotions/" + item.code : "promotions", item ? "PUT" : "POST",
        { code: text(form, "code"), name: text(form, "name"), reduction: Number(text(form, "reduction")), minimum: Number(text(form, "minimum")), active: selected(form, "active") })}>
        <Field name="code" label="Mã voucher" minLength={3} maxLength={20} pattern="[A-Za-z0-9]{3,20}" defaultValue={item?.code} readOnly={!!item} placeholder="TERUS50" required />
        <Field name="name" label="Tên voucher" minLength={2} maxLength={100} defaultValue={item?.name} required />
        <div className="admin-form-grid"><Field name="reduction" label="Số tiền giảm (đ)" type="number" min={1000} max={50000000} defaultValue={item?.reduction} required />
          <Field name="minimum" label="Đơn tối thiểu (đ)" type="number" min={0} max={500000000} defaultValue={item?.minimum ?? 0} required /></div>
        <label className="admin-check"><input type="checkbox" name="active" defaultChecked={item?.active ?? true} /> Cho phép áp dụng</label>
      </Editor>
    </Drawer>}
    {campaignOpen && <CampaignEditor data={data} save={save} close={() => setCampaignOpen(false)} />}
  </>;
}

function CampaignEditor({ data, save, close }: { data: Workspace; save: Save; close(): void }) {
  const current = data.campaign;
  const vietnamTime = current ? new Date(Date.parse(current.endsAt) + 7 * 3600_000).toISOString().slice(0, 16) : undefined;
  return <Drawer title="Chiến dịch sale" close={close}>
    <Editor label="Lưu chiến dịch" close={close} submit={form => save("campaign", "PUT", {
      title: text(form, "title"), endsAt: text(form, "endsAt") + ":00+07:00", products: form.getAll("products").map(String), active: selected(form, "active"),
    })}>
      <Field name="title" label="Tên chiến dịch" minLength={2} maxLength={90} defaultValue={current?.title} required />
      <Field name="endsAt" label="Kết thúc theo giờ Việt Nam" type="datetime-local" defaultValue={vietnamTime} required />
      <fieldset className="admin-bundle-choices"><legend>Sản phẩm trưng bày, tối đa mười</legend>
        {data.products.filter(item => item.published).map(item => <label className="admin-check" key={item.id}>
          <input type="checkbox" name="products" value={item.id} defaultChecked={current?.products.includes(item.id)} />{item.name}
        </label>)}
      </fieldset>
      <label className="admin-check"><input type="checkbox" name="active" defaultChecked={current?.active ?? true} /> Hiển thị chiến dịch</label>
    </Editor>
  </Drawer>;
}

function StaffEditor({ item, data, close, save }: { item?: Staff; data: Workspace; close(): void; save: Save }) {
  const [role, setRole] = useState<Role>(item?.role ?? "warehouse");
  const self = item?.email === data.session.staff.email;
  return <Drawer title={item ? "Chỉnh sửa nhân viên" : "Cấp tài khoản demo"} description={item?.email} close={close}>
    <Editor close={close} label="Lưu tài khoản" submit={form => save(item ? "staff/" + encodeURIComponent(item.email) : "staff",
      item ? "PUT" : "POST", { email: text(form, "email"), name: text(form, "name"), role, branch: text(form, "branch"), active: self || selected(form, "active") })}>
      <Field name="email" label="Email nhân viên" type="email" required defaultValue={item?.email} readOnly={!!item} />
      <Field name="name" label="Tên hiển thị" required minLength={2} maxLength={100} defaultValue={item?.name} />
      <label className="admin-field"><span>Vai trò</span><select value={role} disabled={self} onChange={event => setRole(event.target.value as Role)}>
        {Object.entries(roleLabel).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      {role === "warehouse" && <label className="admin-field"><span>Chi nhánh</span><select name="branch" defaultValue={item?.branch ?? ""} required>
        <option value="" disabled>Chọn chi nhánh</option>{data.branches.map(branch => <option key={branch.code} value={branch.code}>{branch.store}</option>)}
      </select></label>}
      <label className="admin-check"><input type="checkbox" defaultChecked={item?.active ?? true} name="active" disabled={self} /> Cho phép đăng nhập</label>
    </Editor>
  </Drawer>;
}

export function StaffList({ data, save }: { data: Workspace; save: Save }) {
  const [query, setQuery] = useState("");
  const [picker, choose] = useState<Staff | "new" | null>(null);
  const rows = data.staff.filter(item => searchFor(query, item.name, item.email, roleLabel[item.role]));
  return <>
    <PageTitle title="Nhân viên & phân quyền" summary="Cấp quyền theo công việc và giới hạn nhân viên kho theo chi nhánh."
      action={<AButton kind="primary" onClick={() => choose("new")}><AdminIcon name="plus" /> Thêm nhân viên</AButton>} />
    <DataTable label="Danh sách nhân viên" columns={["Nhân viên", "Vai trò", "Chi nhánh", "Trạng thái", ""]} rows={rows} rowKey={item => item.email}
      toolbar={<Search value={query} onChange={setQuery} placeholder="Tên, email hoặc vai trò" />} render={item => <>
        <td><strong>{item.name}</strong><small>{item.email}</small></td><td>{roleLabel[item.role]}</td><td>{item.branch ? branchName(data.branches, item.branch) : "—"}</td>
        <td><Badge tone={item.active ? "green" : "neutral"}>{item.active ? "Đang hoạt động" : "Đã khóa"}</Badge></td>
        <td><AButton className="admin-row-action" aria-label={"Sửa nhân viên " + item.name} onClick={() => choose(item)}>Chỉnh sửa</AButton></td>
      </>} />
    {picker && <StaffEditor item={picker === "new" ? undefined : picker} data={data} save={save} close={() => choose(null)} />}
  </>;
}

function actionName(action: string) {
  const [group, status] = action.split(":");
  if (group === "order") return "Đơn hàng · " + orderStates[status as keyof typeof orderStates];
  if (group === "ticket") return "Hỗ trợ · " + ticketStates[status];
  if (group === "trade") return "Thu cũ · " + tradeLabels[status as TradeState];
  if (group === "gift") return status === "held" ? "Tạm khóa thẻ quà tặng" : "Mở lại thẻ quà tặng";
  return ({ inventory: "Điều chỉnh tồn kho", delivery: "Lưu cách giao nhận", product: "Lưu sản phẩm", promotion: "Lưu voucher",
    campaign: "Lưu chiến dịch sale", loyalty: "Lưu quy tắc TePoint", staff: "Lưu tài khoản nhân viên", payment: "Ghi nhận hoàn tiền" } as Record<string,string>)[group] ?? action;
}

export function Audit({ data }: { data: Workspace }) {
  const [query, setQuery] = useState("");
  const rows = data.audit.filter(item => searchFor(query, item.actor, actionName(item.action), item.reference));
  return <>
    <PageTitle title="Nhật ký thao tác" summary="Tra cứu thay đổi và nhân viên thực hiện." />
    <DataTable label="Nhật ký thay đổi" columns={["Thời gian", "Thao tác", "Tài khoản", "Mã tham chiếu"]} rows={rows} rowKey={item => item.at + item.action + item.reference}
      toolbar={<Search value={query} onChange={setQuery} placeholder="Mã tham chiếu, tài khoản hoặc thao tác" />}
      empty="Chưa có thao tác vận hành. Thay đổi tiếp theo sẽ xuất hiện tại đây."
      render={item => <><td>{dateTime(item.at)}</td><td><strong>{actionName(item.action)}</strong></td><td>{item.actor}</td>
        <td>{/^TT[A-F0-9]+$/.test(item.reference) ? <Link className="admin-text-link" href={"/admin/orders?order=" + item.reference}>{item.reference}</Link> : item.reference}</td></>} />
  </>;
}
