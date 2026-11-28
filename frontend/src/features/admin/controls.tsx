"use client";

import { useEffect, useRef, useState, type ButtonHTMLAttributes, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { colors } from "./model";

const paths = {
  overview: "M3 4h7v7H3zM14 4h7v4h-7zM3 15h7v5H3zM14 12h7v8h-7z",
  bag: "M5 8h14l2 12H3L5 8Zm4 2V7a3 3 0 0 1 6 0v3",
  warehouse: "M3 21V8l9-5 9 5v13H3Zm4 0V11h10v10M7 15h10M7 18h10",
  box: "m12 3 9 5v9l-9 4-9-4V8l9-5Zm0 9 9-4m-9 4L3 8m9 4v9",
  tag: "M3 4h8l10 10-7 7L3 10V4Zm4 3h.01",
  truck: "M3 6h12v11H3zm12 5h4l2 3v3h-6m-9 3h.01M18 20h.01",
  gift: "M3 9h18v4H3zm2 4v8h14v-8M12 9v12m0-12H7a3 3 0 1 1 3-3c0 2 2 3 2 3Zm0 0h5a3 3 0 1 0-3-3c0 2-2 3-2 3Z",
  swap: "M4 8h16m-4-4 4 4-4 4m4 4H4m4-4-4 4 4 4",
  user: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 8 0 0 1 16 0",
  support: "M4 12v-1a8 8 0 0 1 16 0v4a4 4 0 0 1-4 4h-4m-9-7h3v5H3zM18 12h3v5h-3z",
  shield: "m12 3 8 3v6c0 5-5 8-8 9-3-1-8-4-8-9V6l8-3Zm-3 9 2 2 4-4",
  history: "M3 12a9 9 0 1 1 3 6.7M3 5v7h6m3-5v5l3 2",
  plus: "M12 5v14M5 12h14",
  close: "m6 6 12 12M6 18 18 6",
  left: "m14 6-6 6 6 6",
  right: "m10 6 6 6-6 6",
  out: "M14 4h6v6m0-6-10 10m0-8H5v13h13v-5",
  refresh: "M20 7v5h-5m5 0a8 8 0 1 0-2.5 5.7",
  lock: "M6 11V8a6 6 0 0 1 12 0v3M5 11h14v10H5z",
  menu: "M4 6h16M4 12h16M4 18h16",
  logout: "M11 4H4v16h7m2-8h8m-4-4 4 4-4 4",
  search: "M20 20l-4-4M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
  check: "m4 12 5 5L20 6",
} as const;

export function AdminIcon({ name }: { name: keyof typeof paths }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}
export function AButton({ kind = "secondary", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: "primary" | "secondary" | "danger" | "icon" }) {
  return <button type="button" className={`admin-button admin-button--${kind} ${className}`} {...props} />;
}
export function Badge({ value, children, tone }: { value?: string; children: ReactNode; tone?: string }) {
  return <span className={`admin-badge admin-badge--${tone ?? colors[value ?? ""] ?? "neutral"}`}><i aria-hidden="true" />{children}</span>;
}
export function PageTitle({ title, summary, action }: { title: string; summary: string; action?: ReactNode }) {
  return <div className="admin-page-heading"><div><h1>{title}</h1><p>{summary}</p></div>{action}</div>;
}
export function Field({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return <label className="admin-field"><span>{label}</span><input {...props} /></label>;
}
export function Search({ value, onChange, placeholder }: { value: string; onChange(value: string): void; placeholder: string }) {
  return <label className="admin-search"><AdminIcon name="search" /><span className="visually-hidden">Tìm kiếm</span>
    <input type="search" value={value} placeholder={placeholder} onChange={event => onChange(event.target.value)} />
  </label>;
}
export function FilterSelect({ label, value, onChange, children }: { label: string; value: string; onChange(value: string): void; children: ReactNode }) {
  return <label className="admin-filter"><span className="visually-hidden">{label}</span>
    <select value={value} onChange={event => onChange(event.target.value)}>{children}</select>
  </label>;
}
export function DataTable<T>({ label, columns, rows, rowKey, render, toolbar, limit = 10, empty = "Không có kết quả phù hợp." }: {
  label: string; columns: string[]; rows: T[]; rowKey(row: T): string; render(row: T): ReactNode; toolbar?: ReactNode; limit?: number; empty?: string;
}) {
  const [page, setPage] = useState(1);
  const last = Math.max(1, Math.ceil(rows.length / limit));
  const current = Math.min(page, last);
  const start = (current - 1) * limit;
  return <section className="admin-panel" aria-label={label}>
    {toolbar && <div className="admin-toolbar" onChange={() => setPage(1)}>{toolbar}</div>}
    <div className="admin-table-scroll" tabIndex={0} role="region" aria-label={label + " · dữ liệu"}>
      <table className="admin-table"><thead><tr>{columns.map((column, index) => <th key={index} scope="col">{column || <span className="visually-hidden">Thao tác</span>}</th>)}</tr></thead>
        <tbody>{rows.slice(start, start + limit).map(row => <tr key={rowKey(row)}>{render(row)}</tr>)}</tbody>
      </table>
    </div>
    {!rows.length && <div className="admin-empty">{empty}</div>}
    {rows.length > 0 && <div className="admin-table-footer"><span>{start + 1}–{Math.min(start + limit, rows.length)} / {rows.length}</span>
      {last > 1 && <div className="admin-pagination">
        <AButton kind="icon" disabled={current === 1} aria-label="Trang trước" onClick={() => setPage(current - 1)}><AdminIcon name="left" /></AButton>
        <span>Trang {current} / {last}</span>
        <AButton kind="icon" disabled={current === last} aria-label="Trang sau" onClick={() => setPage(current + 1)}><AdminIcon name="right" /></AButton>
      </div>}
    </div>}
  </section>;
}
export function Drawer({ title, description, close, children }: { title: string; description?: string; close(): void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return <dialog className="admin-drawer" ref={ref} aria-label={title} onCancel={event => { event.preventDefault(); close(); }}
    onClick={event => { if (event.currentTarget === event.target) close(); }}>
    <div className="admin-drawer-content">
      <header className="admin-drawer-header"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>
        <AButton kind="icon" onClick={close} aria-label="Đóng chi tiết"><AdminIcon name="close" /></AButton></header>
      <div className="admin-drawer-body">{children}</div>
    </div>
  </dialog>;
}
export function useAdminAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  async function run(action: () => Promise<void>) {
    if (pending.current) return false;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
      return true;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Chưa thể lưu. Vui lòng thử lại.");
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return { busy, error, run };
}
export function ErrorText({ text }: { text: string }) {
  return text ? <p role="alert" className="admin-error">{text}</p> : null;
}
export function Editor({ children, submit, label = "Lưu thay đổi", close }: { children: ReactNode; submit(form: FormData): Promise<void>; label?: string; close(): void }) {
  const { busy, error, run } = useAdminAction();
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (await run(() => submit(form))) close();
  }
  return <form className="admin-form" onSubmit={save}>{children}
    <ErrorText text={error} />
    <div className="admin-form-actions"><AButton onClick={close}>Đóng</AButton><AButton type="submit" kind="primary" disabled={busy}>{busy ? "Đang lưu…" : label}</AButton></div>
  </form>;
}
