"use client";

import Link from "./shop-link";
import { Fragment, useEffect, useRef, useState, type ComponentProps, type KeyboardEvent, type ReactNode } from "react";

const icons = {
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "m5 5 14 14M19 5 5 19",
  search: "M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm2 9-4-4",
  user: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 8 0 0 1 16 0",
  bag: "M2 3h3l2.4 12.2a1 1 0 0 0 1 .8h11a1 1 0 0 0 1-.8L22 7H6m3 14h.01m9.99 0h.01",
  pin: "M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  heart: "M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z",
  compare: "M8 4v16m8-16v16M4 9h8m0 6h8",
  previous: "m15 18-6-6 6-6",
  next: "m9 18 6-6-6-6",
  down: "m6 9 6 6 6-6",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  play: "m8 5 12 7-12 7V5Z",
  pause: "M9 5v14m6-14v14",
  zoom: "M21 21l-4.3-4.3M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM8 11h6m-3-3v6",
  check: "m4 12 5 5L20 6",
  filter: "M4 7h16M4 12h16M4 17h16M8 5v4m8 1v4m-6 1v4",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-10-1v6m0-10v.1",
};
export function Icon({ name }: { name: keyof typeof icons }) {
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[name]} />{name === "bag" && <><circle cx="9" cy="21" r="1" /><circle cx="19" cy="21" r="1" /></>}</svg>;
}

export function IconButton({ icon, label, className = "", ...props }: ComponentProps<"button"> & { icon: keyof typeof icons; label: string }) {
  return <button type="button" className={"icon-button " + className} aria-label={label} {...props}><Icon name={icon} /></button>;
}

export function ButtonLink({ href, className = "btn btn-secondary", children }: { href: string; className?: string; children: ReactNode }) {
  return <Link href={href} className={className}>{children}</Link>;
}

export function Breadcrumb({ items }: { items: [string, string?][] }) {
  return (
    <nav className="breadcrumb" aria-label="Breadcrumb" data-breadcrumb>
      <Link href="/">Trang chủ</Link>
      {items.map(([title, href], index) => <Fragment key={index}><span aria-hidden="true">/</span>{href ? <Link href={href}>{title}</Link> : <span aria-current="page">{title}</span>}</Fragment>)}
    </nav>
  );
}

export function Empty({ title, children, href = "/category/all", action = "Xem sản phẩm" }: { title: string; children?: ReactNode; href?: string; action?: string }) {
  return <div className="empty-state"><h2>{title}</h2>{children && <p>{children}</p>}<ButtonLink className="btn btn-primary" href={href}>{action}</ButtonLink></div>;
}

export function Modal({ title, kind = "", onClose, children }: { title: string; kind?: string; onClose(): void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    document.body.classList.add("modal-open");
    return () => {
      dialog.close();
      document.body.classList.remove("modal-open");
    };
  }, []);
  return (
    <dialog className={`overlay next-modal ${kind}`} ref={ref} aria-label={title}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      {children}
    </dialog>
  );
}

export function ModalHeading({ title, close, className = "" }: { title: string; close(): void; className?: string }) {
  return <div className={"next-modal-heading " + className}><h2>{title}</h2><IconButton icon="close" label="Đóng" onClick={close} /></div>;
}

export function Rail({ id, title, className, children }: { id: string; title: string; className: string; children: ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ previous: false, next: false });
  useEffect(() => {
    const element = track.current!;
    function measure() {
      setEdges({ previous: element.scrollLeft > 2, next: element.scrollLeft + element.clientWidth < element.scrollWidth - 2 });
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    for (const child of element.children) observer.observe(child);
    element.addEventListener("scroll", measure, { passive: true });
    measure();
    return () => { observer.disconnect(); element.removeEventListener("scroll", measure); };
  }, []);
  function move(direction: number) {
    const element = track.current!;
    element.scrollBy({ left: element.clientWidth * .87 * direction, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }
  function onKey(event: KeyboardEvent) {
    if (event.currentTarget !== event.target || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    move(event.key === "ArrowLeft" ? -1 : 1);
  }
  return (
    <div className="shelf-track" role="region" aria-label={title}>
      <div ref={track} id={"rail-" + id} data-rail={id} className={className} tabIndex={0} onKeyDown={onKey}>{children}</div>
      <button type="button" className="rail-control rail-previous" aria-controls={"rail-" + id} aria-label="Xem các mục trước" hidden={!edges.previous} onClick={() => move(-1)}><Icon name="previous" /></button>
      <button type="button" className="rail-control rail-next" aria-controls={"rail-" + id} aria-label="Xem các mục tiếp theo" hidden={!edges.next} onClick={() => move(1)}><Icon name="next" /></button>
    </div>
  );
}
