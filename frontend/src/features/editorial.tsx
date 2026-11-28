"use client";

import Link from "../components/shop-link";
import type { FormEvent } from "react";
import { editorial, stories, type Story } from "../lib/catalog";
import { collections } from "../lib/paths";
import { Feedback, Field, formValues } from "../components/forms";
import { Breadcrumb, ButtonLink } from "../components/ui";
import { useFormSubmission } from "../services/forms";
import type { CmsArticle } from "../services/cms";

function Newsletter() {
  const { submit, busy, error, message } = useFormSubmission();
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (await submit("newsletter", formValues(form))) form.reset();
  }
  return <section className="section"><div className="container newsletter">
    <div><p className="eyebrow">TERUS UNBOXED</p><h1>Thỏa sức thể hiện niềm đam mê công nghệ.</h1><p>Nhận bài viết chọn lọc và thông tin mở bán mới nhất mỗi tuần.</p></div>
    <form className="shop-form" onSubmit={send}><Field name="email" label="Email" type="email" required maxLength={254} autoComplete="email" placeholder="name@example.com" />
      <button className="btn btn-primary" disabled={busy}>{busy ? "Đang đăng ký…" : "Đăng ký nhận tin"}</button><Feedback message={message} error={error} /></form>
  </div></section>;
}

const fallback: CmsArticle[] = [
  ...editorial.map<CmsArticle>((story, i) => ({ ...story, section: i < 5 ? "techexplore" : i < 8 ? "buysmart" : i < 11 ? "usetech" : "techvideo" })),
  ...stories.map<CmsArticle>(story => ({ ...story, section: "techexplore" })),
];

const features = [
  { id: "techexplore", title: "TechExplore", description: "Công nghệ mới và trải nghiệm thiết bị" },
  { id: "buysmart", title: "BuySmart", description: "Tư vấn chọn thiết bị phù hợp" },
  { id: "usetech", title: "UseTech", description: "Hướng dẫn để dùng thiết bị tốt hơn" },
] as const;

function EditorialHero({ story, lead = false }: { story: Story; lead?: boolean }) {
  return <Link className={"journal-hero" + (lead ? " journal-hero--lead" : "")} href={"/article/" + story.id}>
    <img src={story.image} alt="" loading={lead ? "eager" : "lazy"} fetchPriority={lead ? "high" : undefined} />
    <div className="journal-hero-copy"><span>{story.category}</span><h2>{story.title}</h2>{lead && <small>{story.author} · {story.date}</small>}</div>
  </Link>;
}

export function EditorialCards({ cards }: { cards: Story[] }) {
  if (!cards.length) return <p className="journal-empty">Bài viết mới sẽ xuất hiện tại đây.</p>;
  return <div className="journal-cards">{cards.map(story => <article key={story.id}>
    <Link href={"/article/" + story.id}><img loading="lazy" src={story.image} alt="" />
      <div><span>{story.category}</span><h3>{story.title}</h3><p>{story.author} · {story.date}</p></div>
    </Link>
  </article>)}</div>;
}

export function Explore({ section, articles }: { section?: string; articles?: CmsArticle[] }) {
  const deck = articles ?? fallback;
  if (section === "newsletter") return <main><Newsletter /></main>;
  if (section) {
    return <main className="explore-page tech-journal"><div className="container journal-section">
      <Breadcrumb items={[["TechExplore", "/explore"], [collections[section]]]} /><h1>{collections[section]}</h1>
      <EditorialCards cards={deck.filter(item => item.section === section)} />
    </div></main>;
  }
  const leads = [...deck.filter(item => item.section === "techexplore"), ...deck.filter(item => item.section !== "techexplore")].slice(0, 3);
  const videos = deck.filter(item => item.section === "techvideo");
  return <main className="explore-page tech-journal">
    <section className="journal-masthead"><div className="container">
      <div className="journal-head"><div><p className="journal-brand">TechExplore</p><h1>Làm chủ công nghệ</h1>
        <p>Tin công nghệ, tư vấn chọn mua và hướng dẫn sử dụng.</p></div>
        <nav aria-label="Chuyên mục TechExplore">{features.map(feature => <Link key={feature.id} href={"/explore/" + feature.id}>{feature.title}</Link>)}</nav>
      </div>
      {leads[0] ? <div className="journal-featured"><EditorialHero story={leads[0]} lead />
        {leads.length > 1 && <div>{leads.slice(1).map(story => <EditorialHero key={story.id} story={story} />)}</div>}
      </div> : <EditorialCards cards={[]} />}
    </div></section>
    {features.map(feature => {
      const cards = deck.filter(item => item.section === feature.id && !leads.some(lead => lead.id === item.id)).slice(0, 3);
      return cards.length > 0 && <section className="journal-section container" key={feature.id}>
        <div className="journal-section-head"><div><h2>{feature.title}</h2><p>{feature.description}</p></div>
          <Link href={"/explore/" + feature.id}>Xem tất cả →</Link></div>
        <EditorialCards cards={cards} />
      </section>;
    })}
    {!!videos.length && <section className="journal-section container"><div className="journal-section-head"><h2>TechVideo</h2></div><EditorialCards cards={videos} /></section>}
    <section className="explore-cta journal-newsletter"><div className="container"><div><h2>Nhận tin từ TERUS UNBOXED</h2><p>Bài viết chọn lọc và thông tin mở bán mỗi tuần.</p></div><ButtonLink href="/explore/newsletter">Đăng ký nhận tin</ButtonLink></div></section>
  </main>;
}

export function Article({ story, html, editorialSource }: { story: Story; html?: string; editorialSource?: CmsArticle[] }) {
  const deck = editorialSource ?? fallback;
  const section = deck.find(item => item.id === story.id)?.section;
  const related = deck.filter(item => item.id !== story.id && item.section === section).slice(0, 3);
  return <main className="section article-page tech-journal journal-article"><div className="container">
    <header className="article-intro"><Breadcrumb items={[["TechExplore", "/explore"], [story.category]]} /><h1>{story.title}</h1>{story.excerpt && <p>{story.excerpt}</p>}<small>{story.author} · {story.date}</small></header>
    <img className="article-cover" src={story.image} alt="" />
    <div className="article-body">
      {html !== undefined ? <div className="journal-content" dangerouslySetInnerHTML={{ __html: html }} /> : !editorialSource ? <>
        <p>Công nghệ thay đổi cách chúng ta tìm kiếm thông tin, làm việc và sáng tạo. Những thay đổi lớn thường bắt đầu từ một thao tác nhanh hơn, câu trả lời rõ hơn hoặc thiết bị hiểu ngữ cảnh tốt hơn.</p>
        <h2>Trải nghiệm sử dụng</h2><p>Khi hiệu năng phần cứng dần tiệm cận, phần mềm tạo khác biệt bằng cách giúp người dùng hoàn thành công việc tự nhiên hơn.</p>
        <h2>Điều đáng chờ đợi</h2><p>Xử lý tác vụ trên thiết bị giúp giảm độ trễ và giữ dữ liệu gần người dùng hơn.</p>
      </> : <p>Nội dung bài viết đang được cập nhật.</p>}
      {story.author === "L.C Vỹ" && <div className="journal-author"><strong>{story.author}</strong><Link href="/author/lc-vy">Hồ sơ tác giả →</Link></div>}
    </div>
    {!!related.length && <section className="journal-section"><div className="journal-section-head"><h2>Bài liên quan</h2></div><EditorialCards cards={related} /></section>}
  </div></main>;
}

export function Author({ articles }: { articles?: CmsArticle[] }) {
  return <main className="author-page tech-journal">
    <section className="page-hero"><div className="container"><div className="author-card next-author"><div className="author-avatar" aria-hidden="true">LV</div><div><p className="eyebrow">Tác giả TechExplore</p><h1>L.C VỸ</h1><p>Bắt đầu thử nghiệm ROM tùy chỉnh trên Android từ năm 13 tuổi và viết hướng dẫn công nghệ cho người dùng mới.</p></div></div></div></section>
    <section className="journal-section container"><div className="journal-section-head"><h2>Bài viết của L.C Vỹ</h2></div><EditorialCards cards={(articles ?? fallback).filter(story => story.author === "L.C Vỹ")} /></section>
  </main>;
}

