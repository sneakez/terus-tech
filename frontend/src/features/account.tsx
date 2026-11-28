"use client";

import Link from "../components/shop-link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { byProduct, cartVouchers, deliveryZones } from "../lib/catalog";
import { carePlan, cartKey, dateLabel, demoCode, money, orderStage, orderStatus, type Address, type Profile } from "../lib/commerce";
import { formatNumber, tradeLabels, type MemberDetails } from "../lib/retail";
import { validPhone, type Action } from "../lib/forms";
import { accountItems } from "../lib/paths";
import { useShop, useTrackedOrders } from "../providers/shop";
import { useFormSubmission } from "../services/forms";
import { readMember, readTrade } from "../services/shop-operations";
import { Feedback, Field, formValues } from "../components/forms";
import { ButtonLink, Icon } from "../components/ui";
import { SupportForm } from "./support";

type AuthAction = Extract<Action, "login" | "register" | "forgot" | "verify">;
const authText = {
  login: ["Đăng nhập", "ĐĂNG NHẬP"],
  register: ["Đăng ký tài khoản mới", "Đăng ký"],
  forgot: ["Cấp lại mật khẩu", "Gửi yêu cầu"],
  verify: ["Xác thực OTP", "XÁC NHẬN"],
};

function Auth({ action, referral }: { action: AuthAction; referral?: string }) {
  const { state, ready, setState } = useShop();
  const router = useRouter();
  const { busy, error, message, submit } = useFormSubmission();
  const [visible, setVisible] = useState(false);
  const [otp, setOtp] = useState(() => Array<string>(6).fill(""));
  const [remain, setRemain] = useState(60);
  const [resend, setResend] = useState("");
  const otpFields = useRef<Array<HTMLInputElement | null>>([]);
  useEffect(() => {
    if (action !== "verify") return;
    const timer = setInterval(() => setRemain(previous => Math.max(0, previous - 1)), 1000);
    return () => clearInterval(timer);
  }, [action]);
  const [heading, button] = authText[action];
  async function next(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = formValues(form);
    const identity = action === "verify" ? state.pendingIdentity : values.identity;
    const result = await submit(action, { ...values, identity, code: otp.join(""), password: String(new FormData(form).get("password") ?? "") });
    if (!result) return;
    if (action === "register" || action === "forgot") {
      setState(previous => ({ ...previous, pendingIdentity: identity, profile: values.name ? { ...previous.profile, name: values.name } : previous.profile,
        referral: action === "register" && referral && /^TE[A-F0-9]{4,12}$/i.test(referral) ? referral.toUpperCase() : previous.referral }));
      router.push("/account/verify");
      return;
    }
    setState(previous => ({ ...previous, identity, pendingIdentity: "", memberToken: result.memberToken ?? "" }));
    router.replace("/account");
  }
  function setDigit(index: number, value: string) {
    const chars = value.replace(/\D/g, "").slice(0, 6 - index);
    setOtp(previous => previous.map((digit, number) => number >= index && number < index + Math.max(1, chars.length) ? chars[number - index] ?? "" : digit));
    if (chars) otpFields.current[Math.min(5, index + chars.length)]?.focus();
  }
  return <main className="auth-wrap">
    {action === "verify" && ready && !state.pendingIdentity ? <div className="auth-card"><h1>Xác thực OTP</h1><p>Hãy gửi yêu cầu đăng ký hoặc khôi phục trước.</p><ButtonLink href="/account/login" className="btn btn-primary">Quay lại đăng nhập</ButtonLink></div> :
    <form className={`auth-card${action === "verify" ? " verify-card" : ""}`} onSubmit={next}>
      <Link className="auth-close" href={action === "login" ? "/" : "/account/login"} aria-label="Đóng"><Icon name="close" /></Link>
      {action === "login" ? <>
        <div className="auth-wordmark" aria-label="TERUS TECH">TERUS <small>TECH</small></div>
        <h1>Rất nhiều đặc quyền và quyền lợi mua sắm đang chờ bạn</h1><p>Quyền lợi dành riêng cho thành viên TERUS TECH</p>
        <div className="auth-benefits"><span><b aria-hidden="true">%</b>Voucher<br />giảm giá</span><span><b aria-hidden="true">♔</b>Quà tặng<br />độc quyền</span><span><b aria-hidden="true">☆</b>Tích điểm<br />đổi thưởng</span></div>
        <p>Đăng nhập hoặc đăng ký tài khoản demo</p>
      </> : <h1>{heading}</h1>}
      {action === "register" && referral && /^TE[A-F0-9]{4,12}$/i.test(referral) && <p>Mã giới thiệu <strong>{referral.toUpperCase()}</strong> sẽ được điền vào đơn đầu tiên.</p>}
      {action === "verify" ? <>
        <p>Nhập mã thử nghiệm <strong>123456</strong> để tiếp tục.</p>
        <div className="otp-fields">{otp.map((value, index) => <input key={index} ref={element => { otpFields.current[index] = element; }} aria-label={"Chữ số " + (index + 1)}
          inputMode="numeric" autoComplete={index === 0 ? "one-time-code" : "off"} required pattern="[0-9]" value={value} onChange={event => setDigit(index, event.target.value)}
          onPaste={event => { event.preventDefault(); setDigit(index, event.clipboardData.getData("text")); }}
          onKeyDown={event => { if (event.key === "Backspace" && !value && index > 0) otpFields.current[index - 1]?.focus(); }} />)}</div>
        <button type="button" className="text-button otp-resend" disabled={remain > 0} onClick={() => { setRemain(60); setResend("Mã OTP demo vẫn là 123456."); }}>{remain > 0 ? "Gửi lại OTP sau " + remain + " giây" : "Gửi lại OTP"}</button>
        {resend && <p role="status">{resend}</p>}
      </> : <>
        {action === "register" && <div className="field"><Field label="Họ và tên" name="name" autoComplete="name" minLength={2} maxLength={100} required /></div>}
        <div className="field"><Field label="Email hoặc số điện thoại" name="identity" autoComplete="username" required maxLength={254} /></div>
        {action !== "forgot" && <div className="field next-password">
          <Field label="Mật khẩu" name="password" autoComplete={action === "login" ? "current-password" : "new-password"} type={visible ? "text" : "password"} required minLength={6} maxLength={128} />
          <button className="text-button" type="button" aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}</button>
        </div>}
      </>}
      <Feedback error={error} message={message} />
      <button className="btn btn-primary btn-block" disabled={busy || action === "verify" && !ready}>{busy ? "Đang xử lý…" : button}</button>
      <div className="auth-links">{action === "login" ? <><Link className="text-button" href="/account/register">Đăng ký tài khoản mới</Link><Link className="text-button" href="/account/forgot">Quên mật khẩu</Link></> : <Link className="text-button" href="/account/login">Quay lại đăng nhập</Link>}</div>
    </form>}
  </main>;
}

function AddressBook() {
  const { state, setState, toast } = useShop();
  const [editing, setEditing] = useState<Address | null>(null);
  const [message, setMessage] = useState("");
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = formValues(form);
    if (!validPhone(values.phone)) { setMessage("Số điện thoại chưa đúng định dạng."); return; }
    if (values.name.length < 2 || values.address.length < 5 || values.city.length < 2) { setMessage("Vui lòng nhập đầy đủ họ tên và địa chỉ."); return; }
    const address = { id: editing?.id ?? demoCode("DC"), name: values.name, phone: values.phone, address: values.address, city: values.city, district: values.district, ward: values.ward, postal: values.postal };
    setState(previous => ({ ...previous, addresses: [address, ...previous.addresses.filter(item => item.id !== address.id)] }));
    setEditing(null);
    setMessage("");
    form.reset();
    toast("Đã lưu địa chỉ");
  }
  return <>
    {!!state.addresses.length && <div className="shop-card-grid">{state.addresses.map(item => <article className="shop-card" key={item.id}>
      <h3>{item.name}</h3><p>{item.phone} · {item.address}, {item.city}</p><div className="button-row">
        <button className="btn" onClick={() => { setEditing(item); setMessage(""); }}>Chỉnh sửa</button>
        <button className="btn" onClick={() => { setState(previous => ({ ...previous, addresses: previous.addresses.filter(address => address.id !== item.id) })); if (editing?.id === item.id) setEditing(null); }}>Xóa địa chỉ</button>
      </div>
    </article>)}</div>}
    <form className="shop-form" key={editing?.id ?? "new"} onSubmit={save}>
      <h3>{editing ? "Cập nhật địa chỉ" : "Thêm địa chỉ"}</h3>
      <Field name="name" label="Họ và tên" required minLength={2} maxLength={100} defaultValue={editing?.name} />
      <Field name="phone" label="Số điện thoại" type="tel" required minLength={9} maxLength={16} defaultValue={editing?.phone} />
      <Field name="address" label="Địa chỉ" required minLength={5} maxLength={200} defaultValue={editing?.address} />
      <Field name="city" label="Tỉnh/thành phố" required minLength={2} maxLength={80} defaultValue={editing?.city} />
      <Field name="district" label="Quận/huyện" maxLength={80} defaultValue={editing?.district} />
      <Field name="ward" label="Phường/xã" maxLength={80} defaultValue={editing?.ward} />
      <label>Khu vực nhận hàng<select name="postal" defaultValue={editing?.postal ?? ""}><option value="">Chọn khu vực</option>{deliveryZones.map(zone => <option key={zone.code} value={zone.code}>{zone.city}</option>)}</select></label>
      <Feedback error message={message} /><div className="button-row"><button className="btn btn-primary">Lưu địa chỉ</button>{editing && <button type="button" className="btn" onClick={() => { setEditing(null); setMessage(""); }}>Hủy chỉnh sửa</button>}</div>
    </form>
  </>;
}

const profileFields: [keyof Profile, string, string][] = [
  ["name", "Họ và tên", "text"], ["phone", "Số điện thoại", "tel"], ["gender", "Giới tính", "text"],
  ["birth", "Ngày sinh", "date"], ["height", "Chiều cao", "text"], ["weight", "Cân nặng", "text"],
];

function useMemberDetails(enabled: boolean) {
  const { state } = useShop();
  const token = enabled ? state.memberToken : "";
  const [result, setResult] = useState<{ token: string; data?: MemberDetails; error?: string }>();
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    async function update() {
      try {
        const data = await readMember(token, controller.signal);
        if (!controller.signal.aborted) setResult({ token, data });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ token, error: error instanceof Error ? error.message : "Chưa tải được TePoint." });
      }
    }
    void update();
    const timer = setInterval(() => { if (!document.hidden) void update(); }, 6000);
    window.addEventListener("focus", update);
    return () => { controller.abort(); clearInterval(timer); window.removeEventListener("focus", update); };
  }, [token]);
  return { token, data: result?.token === token ? result?.data : undefined, error: result?.token === token ? result?.error : undefined };
}

function Referral({ member }: { member: MemberDetails }) {
  const { toast } = useShop();
  const path = "/account/register?ref=" + member.referralCode;
  async function copy() {
    try {
      await navigator.clipboard.writeText(new URL(path, window.location.origin).href);
      toast("Đã sao chép liên kết giới thiệu");
    } catch { toast("Bạn có thể gửi mã " + member.referralCode + " cho bạn bè"); }
  }
  return <div className="member-referral">
    <div><span>Mã giới thiệu</span><strong>{member.referralCode}</strong></div>
    <button type="button" className="btn" onClick={copy}>Sao chép liên kết</button>
    <p>Nhận {formatNumber(member.policy.referralBonus)} TePoint khi người được giới thiệu hoàn tất đơn đầu tiên.</p>
    <p><strong>{member.referrals}</strong> lượt giới thiệu đã hoàn tất</p>
  </div>;
}

function Points({ member }: { member: MemberDetails }) {
  return <>
    <div className="profile-stats">
      <div className="stat"><span>Số dư</span><strong>{formatNumber(member.points)} TePoint</strong></div>
      <div className="stat"><span>Hết hạn trong 30 ngày</span><strong>{formatNumber(member.expiring)}</strong></div>
      <div className="stat"><span>Hạng thành viên</span><strong>{member.tier}</strong></div>
    </div>
    <p>Tích 1 TePoint mỗi {money(member.policy.spendPerPoint)} mua hàng. Điểm có hạn {member.policy.expiryDays} ngày.</p>
    {!!member.history.length && <ul className="member-timeline">{member.history.map(entry => <li key={entry.kind + entry.order}>
      <div><strong>{entry.kind === "referral" ? "Thưởng giới thiệu" : "Tích điểm mua hàng"}</strong><small>{dateLabel(Date.parse(entry.at))} · #{entry.order} · Hạn {dateLabel(Date.parse(entry.expiresAt))}</small></div>
      <b>+{formatNumber(entry.points)}</b>
    </li>)}</ul>}
    {!member.history.length && <p>Điểm đầu tiên xuất hiện khi đơn hoàn tất.</p>}
  </>;
}

function TradeHistory() {
  const { state, setState } = useShop();
  const key = state.tradeIns.map(item => item.code + "/" + item.trackingToken).join("|");
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    async function update() {
      await Promise.allSettled(key.split("|").map(async entry => {
        const [code, token] = entry.split("/");
        const remote = await readTrade(code, token, controller.signal);
        if (!controller.signal.aborted) setState(previous => ({ ...previous,
          tradeIns: previous.tradeIns.map(item => item.code === code ? { ...item, ...remote } : item) }));
      }));
    }
    void update();
    window.addEventListener("focus", update);
    return () => { controller.abort(); window.removeEventListener("focus", update); };
  }, [key, setState]);
  return state.tradeIns.length ? <ul className="member-timeline">{state.tradeIns.map(item => <li key={item.code}>
    <div><strong>{item.device}</strong><small>#{item.code} · {tradeLabels[item.status]}</small>{item.note && <p>{item.note}</p>}</div>
    <b>{money(item.offer ?? item.estimate)}</b>
  </li>)}</ul> : <p>Khi gửi yêu cầu thu cũ từ trang điện thoại, bạn có thể theo dõi tiến độ tại đây.</p>;
}

function AccountSection({ tab, supportOrder }: { tab: string; supportOrder?: string }) {
  const { state, catalog, store, setState, toast } = useShop();
  const [invalid, setInvalid] = useState("");
  const member = useMemberDetails(tab === "points" || tab === "referral");
  useTrackedOrders(tab === "orders" || tab === "protected");
  switch (tab) {
    case "referral":
    case "points":
      if (member.data) return tab === "points" ? <Points member={member.data} /> : <Referral member={member.data} />;
      if (member.token && !member.error) return <p role="status">Đang tải quyền lợi thành viên…</p>;
      return <><p>{member.error || "Đăng nhập để xem quyền lợi thành viên của bạn."}</p><ButtonLink href="/account/login">Đăng nhập</ButtonLink></>;
    case "orders": return state.orders.length ? <div className="shop-card-grid">{state.orders.map(order => <article key={order.code} className="shop-card"><h3>Đơn #{order.code}</h3><p>{dateLabel(order.date)} · {money(order.total)}{(order.status || order.cancelled) && " · " + orderStatus(order, Date.now())}</p><ButtonLink href={"/track/" + order.code}>Xem đơn</ButtonLink></article>)}</div> : <p>Các đơn demo trên trình duyệt sẽ xuất hiện ở đây.</p>;
    case "voucher": return <><div className="profile-stats">{(store?.promotions ?? cartVouchers).map(voucher => <div className="stat" key={voucher.code}><span>{voucher.code}</span><strong>Giảm {money(voucher.reduction)}</strong></div>)}</div><ButtonLink href="/gift-card">Thẻ quà tặng</ButtonLink></>;
    case "address": return <AddressBook />;
    case "support": return <><p><Link href="/help">Xem các câu hỏi thường gặp</Link></p><SupportForm defaultOrder={supportOrder} /></>;
    case "trade-in": return <TradeHistory />;
    case "protected": {
      const protectedItems = state.orders.filter(order => !order.cancelled).flatMap(order => order.items.filter(item => item.care).map(item => ({ order, item, product: byProduct(item.id, catalog) })));
      return protectedItems.length ? <div className="shop-card-grid">{protectedItems.map(({ order, item, product }) => {
        const plan = item.protection ?? (product ? carePlan(product) : null);
        const active = orderStage(order, Date.now()) === 3;
        const starts = new Date(order.completedAt || order.date);
        const until = new Date(starts);
        const day = starts.getUTCDate();
        until.setUTCDate(1);
        until.setUTCMonth(until.getUTCMonth() + (plan?.months ?? 12));
        const lastDay = new Date(Date.UTC(until.getUTCFullYear(), until.getUTCMonth() + 1, 0)).getUTCDate();
        until.setUTCDate(Math.min(day, lastDay));
        const coverage = active ? until.getTime() >= Date.now() ? "Đang hiệu lực" : "Đã hết hạn" : "Chờ hoàn tất đơn";
        return <article key={order.code + cartKey(item)} className="shop-card member-plan"><span>{coverage}</span><h3>{item.name ?? product?.name ?? item.id}</h3>
          <p>{plan?.label ?? "Gói bảo vệ"} · <Link href={"/track/" + order.code}>Đơn #{order.code}</Link></p>
          {active && <p>{dateLabel(starts.getTime())} đến {dateLabel(until.getTime())}</p>}
          {active && <ButtonLink href={"/account/support?order=" + order.code}>Yêu cầu bảo hành</ButtonLink>}
        </article>;
      })}</div> : <p>Gói bảo vệ sẽ xuất hiện khi bạn đặt đơn có chọn gói.</p>;
    }
    default: return <form onSubmit={event => {
      event.preventDefault();
      const values = formValues(event.currentTarget);
      if (values.phone && !validPhone(values.phone)) { setInvalid("Số điện thoại chưa đúng định dạng."); return; }
      setInvalid("");
      setState(previous => ({ ...previous, profile: { ...previous.profile, ...values } }));
      toast("Đã cập nhật hồ sơ demo");
    }}>
      <div className="form-grid">{profileFields.map(([key, label, type]) => <div className="field" key={key}><Field name={key} label={label} type={type} maxLength={100} defaultValue={state.profile[key]} /></div>)}</div>
      <Feedback error message={invalid} /><button className="btn next-save-profile">Cập nhật</button>
    </form>;
  }
}

export function Account({ tab, referral, supportOrder }: { tab?: string; referral?: string; supportOrder?: string }) {
  const { state, ready, setState } = useShop();
  const router = useRouter();
  const member = useMemberDetails(!tab).data;
  if (tab && tab in authText) return <Auth key={tab} action={tab as AuthAction} referral={referral} />;
  return <main className="account-page"><div className="account-shell">
    {!ready ? <p role="status">Đang tải tài khoản…</p> : tab ? <>
      <Link className="member-back" href="/account">← Tài khoản</Link>
      <section className="profile-card"><h1>{accountItems.find(([id]) => id === tab)?.[1]}</h1><AccountSection key={tab} tab={tab} supportOrder={supportOrder} /></section>
    </> : <>
      <section className="member-summary"><div><h1>Chào {state.profile.name || (state.identity ? "bạn" : "khách")}</h1>
        {member ? <><span className="member-tier">{member.tier}</span>{member.nextTier && <p>Cần thêm <strong>{money(member.toNextTier)}</strong> để lên hạng {member.nextTier}</p>}
          <div className="member-progress" aria-label="Các hạng thành viên">{["Mới","Bạc","Vàng","Bạch kim"].map(tier => <span key={tier} aria-current={tier === member.tier ? "true" : undefined}>{tier}</span>)}</div>
        </> : <p>Đăng nhập để xem số điểm và hạng thành viên của bạn.</p>}</div>
        {member && <div className="member-points">Số dư hiện tại<br /><strong>{formatNumber(member.points)} TePoint</strong></div>}
      </section>
      <nav className="member-links" aria-label="Tài khoản">
        {accountItems.map(([id, label]) => <Link key={id} href={"/account/" + id}>{label}<span aria-hidden="true">→</span></Link>)}
        <Link href="/wishlist">Sản phẩm yêu thích<span aria-hidden="true">→</span></Link>
        {state.identity ? <button onClick={() => { setState(previous => ({ ...previous, identity: "", pendingIdentity: "", memberToken: "" })); router.replace("/account/login"); }}>Đăng xuất<span aria-hidden="true">→</span></button> : <Link href="/account/login">Đăng nhập<span aria-hidden="true">→</span></Link>}
      </nav>
    </>}
  </div></main>;
}
