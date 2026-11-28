"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "../../components/shop-link";
import { AButton, AdminIcon, Drawer, ErrorText, Field, useAdminAction } from "./controls";
import { Audit, Products, Promotions, StaffList } from "./editors";
import { adminRequest, AdminRequestError, branchName, roleLabel, screens, type Filters, type Save, type Screen, type StaffSession, type Workspace } from "./model";
import { Customers, Orders, Overview, Stock, Tickets } from "./worklists";
import { DeliverySettings, GiftLedger, TradeIns } from "./retail";

const examples = [
  ["Quản lý", "admin@terus.test"], ["Kho Tân Phú", "kho@terus.test"], ["CSKH", "cskh@terus.test"],
  ["Danh mục", "catalog@terus.test"], ["Tài chính", "taichinh@terus.test"],
];
const demoPassword = "TerusDemo!26";

function Logo() {
  return <Link className="admin-brand" href="/admin" aria-label="TERUS TECH quản trị">
    <span className="admin-mark"><img src="/assets/terus-icon.svg" alt="" /></span>
    <span>TERUS TECH<small>Vận hành cửa hàng</small></span>
  </Link>;
}

function Login({ onLogin, unavailable, retry }: { onLogin(): Promise<void>; unavailable: string; retry(): void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { busy, error, run } = useAdminAction();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(async () => {
      await adminRequest<StaffSession>("session", "POST", { email, password });
      await onLogin();
    });
  }
  return <main className="admin-root admin-login">
    <div className="admin-login-shell">
      <div className="admin-login-top"><Logo /><Link href="/" className="admin-text-link">Về cửa hàng <AdminIcon name="out" /></Link></div>
      <section className="admin-login-card">
        <span className="admin-login-icon"><AdminIcon name="lock" /></span>
        <h1>Đăng nhập quản trị</h1><p>Dùng tài khoản nhân viên TERUS TECH.</p>
        <form onSubmit={submit} className="admin-form">
          <Field label="Email nhân viên" name="email" type="email" autoComplete="username" placeholder="admin@terus.test" value={email} onChange={event => setEmail(event.target.value)} required />
          <Field label="Mật khẩu" name="password" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required />
          <ErrorText text={error || unavailable} />
          <AButton kind="primary" type="submit" disabled={busy}>{busy ? "Đang đăng nhập…" : "Đăng nhập"}</AButton>
          {unavailable && <AButton onClick={retry}>Thử kết nối lại</AButton>}
        </form>
        <div className="admin-demo-accounts"><strong>Điền tài khoản demo</strong>
          <div>{examples.map(([label, address]) => <AButton key={address} disabled={busy} aria-pressed={email === address && password === demoPassword} onClick={() => { setEmail(address); setPassword(demoPassword); }}>{label}</AButton>)}</div>
        </div>
      </section>
    </div>
  </main>;
}

function Navigation({ session, current, navigate, cms }: { session: StaffSession; current: Screen; navigate?(): void; cms?: string }) {
  return <nav aria-label="Điều hướng quản trị" className="admin-navigation">
    {session.modules.map(key => <Link key={key} href={key === "overview" ? "/admin" : "/admin/" + key} aria-current={current === key ? "page" : undefined} onClick={navigate}>
      <AdminIcon name={screens[key][1]} /><span>{screens[key][0]}</span>
    </Link>)}
    {cms && ["manager", "catalog"].includes(session.staff.role) && <a href={cms} target="_blank" rel="noopener noreferrer" onClick={navigate}><AdminIcon name="out" /><span>Nội dung & SEO</span></a>}
  </nav>;
}

function AdminShell({ data, screen, refresh, logout, busy, notice, warning, children, cms }: {
  data: Workspace; screen: Screen; refresh(): void; logout(): void; busy: boolean; notice: string; warning: string; children: ReactNode; cms?: string;
}) {
  const [menu, setMenu] = useState(false);
  const { staff } = data.session;
  return <div className="admin-root admin-shell">
    <a className="admin-skip" href="#admin-content">Đến nội dung</a>
    <aside className="admin-sidebar">
      <Logo />
      <Navigation session={data.session} current={screen} cms={cms} />
      <div className="admin-sidebar-footer">
        <div className="admin-account"><span className="admin-avatar">{staff.name.slice(0, 1).toUpperCase()}</span>
          <span><strong>{staff.name}</strong><small>{roleLabel[staff.role]}</small></span>
          <AButton kind="icon" onClick={logout} aria-label="Đăng xuất" title="Đăng xuất"><AdminIcon name="logout" /></AButton>
        </div>
      </div>
    </aside>
    <div className="admin-body">
      <header className="admin-topbar">
        <div className="admin-location">
          <AButton kind="icon" className="admin-mobile-trigger" aria-label="Mở menu quản trị" aria-haspopup="dialog" onClick={() => setMenu(true)}><AdminIcon name="menu" /></AButton>
          <span className="admin-location-prefix">Vận hành</span><AdminIcon name="right" /><strong>{screens[screen][0]}</strong>
        </div>
        <div className="admin-topbar-actions">
          {staff.branch && <span className="admin-branch-chip"><AdminIcon name="warehouse" />{branchName(data.branches, staff.branch)}</span>}
          <AButton kind="icon" aria-label="Làm mới dữ liệu" title="Làm mới dữ liệu" disabled={busy} onClick={refresh}><AdminIcon name="refresh" /></AButton>
          <Link href="/" className="admin-button admin-button--secondary admin-shop-link" aria-label="Mở cửa hàng"><span>Cửa hàng</span><AdminIcon name="out" /></Link>
        </div>
      </header>
      <main id="admin-content" className="admin-content">
        <ErrorText text={warning} />
        {children}
      </main>
    </div>
    {menu && <Drawer title="Điều hướng quản trị" close={() => setMenu(false)}>
      <Navigation session={data.session} current={screen} cms={cms} navigate={() => setMenu(false)} />
      <div className="admin-mobile-account"><span><strong>{staff.name}</strong><small>{roleLabel[staff.role]}</small></span>
        <AButton onClick={() => { setMenu(false); logout(); }}><AdminIcon name="logout" /> Đăng xuất</AButton></div>
    </Drawer>}
    {notice && <div className="admin-notice" role="status"><AdminIcon name="check" />{notice}</div>}
  </div>;
}

export function AdminConsole({ screen, filters, loginRoute, cms }: { screen: Screen; filters: Filters; loginRoute: boolean; cms?: string }) {
  const router = useRouter();
  const [data, setData] = useState<Workspace | null>(null);
  const [starting, setStarting] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [warning, setWarning] = useState("");
  const [notice, setNotice] = useState("");
  const latest = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const load = useCallback(async (checkSession = false) => {
    const request = ++latest.current;
    setRefreshing(true);
    setWarning("");
    try {
      const session = checkSession ? await adminRequest<{ staff: StaffSession["staff"] | null }>("session") : null;
      const result = checkSession && !session?.staff ? null : await adminRequest<Workspace>("workspace");
      if (request === latest.current) setData(result);
    } catch (failure) {
      if (request !== latest.current) return false;
      if (failure instanceof AdminRequestError && failure.status === 401) setData(null);
      else setWarning(failure instanceof Error ? failure.message : "Chưa thể tải dữ liệu vận hành.");
      return false;
    } finally {
      if (request === latest.current) {
        setStarting(false);
        setRefreshing(false);
      }
    }
    return true;
  }, []);

  useEffect(() => { void load(true); }, [load, screen]);
  useEffect(() => () => { latest.current++; clearTimeout(timer.current); }, []);
  const signedIn = !!data;
  useEffect(() => {
    if (!signedIn) return;
    const focus = () => { void load(); };
    window.addEventListener("focus", focus);
    return () => window.removeEventListener("focus", focus);
  }, [signedIn, load]);

  const save: Save = async (path, method, form) => {
    try {
      const result = await adminRequest<{ message: string }>(path, method, form);
      await load();
      clearTimeout(timer.current);
      setNotice(result.message);
      timer.current = setTimeout(() => setNotice(""), 3600);
    } catch (failure) {
      if (failure instanceof AdminRequestError && failure.status === 401) setData(null);
      throw failure;
    }
  };
  async function logout() {
    try {
      await adminRequest("logout", "POST");
      latest.current++;
      setData(null);
      setNotice("");
      setWarning("");
      setRefreshing(false);
      router.replace("/admin");
    } catch (failure) {
      if (failure instanceof AdminRequestError && failure.status === 401) { setData(null); return; }
      setWarning(failure instanceof Error ? failure.message : "Chưa thể đăng xuất.");
    }
  }

  if (starting) return <main className="admin-root admin-loading"><span role="status">Đang tải cổng quản trị…</span></main>;
  if (!data) return <Login unavailable={warning} retry={() => void load(true)} onLogin={async () => { if (await load() && loginRoute) router.replace("/admin"); }} />;
  const allowed = data.session.modules.includes(screen);
  const content = !allowed ? <section className="admin-panel admin-permission"><h1>Bạn chưa có quyền mở mục này</h1>
    <p>Tài khoản đang dùng có quyền {roleLabel[data.session.staff.role]}.</p><Link className="admin-text-link" href="/admin">Về tổng quan</Link></section>
    : <WorkspaceView key={screen + JSON.stringify(filters)} screen={screen} data={data} filters={filters} save={save} />;
  return <AdminShell data={data} screen={screen} refresh={() => void load()} logout={() => void logout()} busy={refreshing} warning={warning} notice={notice} cms={cms}>{content}</AdminShell>;
}

function WorkspaceView({ screen, data, filters, save }: { screen: Screen; data: Workspace; filters: Filters; save: Save }) {
  switch (screen) {
    case "overview": return <Overview data={data} />;
    case "orders": return <Orders data={data} filters={filters} save={save} />;
    case "inventory": return <Stock data={data} filters={filters} save={save} />;
    case "products": return <Products data={data} save={save} />;
    case "promotions": return <Promotions data={data} save={save} />;
    case "customers": return <Customers data={data} save={save} />;
    case "delivery": return <DeliverySettings data={data} save={save} />;
    case "gifts": return <GiftLedger data={data} save={save} />;
    case "trade-ins": return <TradeIns data={data} save={save} />;
    case "tickets": return <Tickets data={data} filters={filters} save={save} />;
    case "staff": return <StaffList data={data} save={save} />;
    case "audit": return <Audit data={data} />;
  }
}
