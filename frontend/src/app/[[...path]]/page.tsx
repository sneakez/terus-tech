import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Account } from "../../features/account";
import { Browse, Wishlist } from "../../features/browse";
import { Comparison } from "../../features/compare";
import { Article, Author, Explore } from "../../features/editorial";
import { Home } from "../../features/home";
import { Cart, Checkout, Success, Track } from "../../features/orders";
import { ProductDetail } from "../../features/product";
import { GiftCards, Guides, Help, Stores } from "../../features/support";
import { description, resolveRoute, shareImage } from "../../lib/paths";
import { siteBase } from "../../lib/site";
import { readStore } from "../../services/commerce-server";
import { byProduct, byStory } from "../../lib/catalog";
import { readCms, readCmsBody } from "../../services/cms";

type Props = { params: Promise<{ path?: string[] }>; searchParams: Promise<{ q?: string | string[]; ref?: string | string[]; order?: string | string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [parts, store, cms] = await Promise.all([params, readStore(), readCms()]);
  const route = resolveRoute(parts.path, store?.products, cms?.articles);
  if (!route) return { title: "Không tìm thấy trang", robots: { index: false, follow: false } };
  const post = route.kind === "article" ? cms?.articles.find(item => item.id === route.slug) : undefined;
  const seo = { ...post?.seo, ...cms?.seo[route.path] };
  const title = seo.title || route.title;
  const canonical = seo.canonical || route.path;
  const pageDescription = seo.description || route.description || (route.kind === "home" ? description : route.title + " tại TERUS TECH. " + description);
  return {
    title,
    description: pageDescription,
    alternates: { canonical },
    robots: { index: !route.private && !seo.noindex && siteBase().index, follow: siteBase().index },
    openGraph: {
      title: title + " | TERUS TECH", description: pageDescription, url: canonical, siteName: "TERUS TECH",
      locale: "vi_VN", type: route.kind === "article" ? "article" : "website", images: [seo.image || route.image || shareImage],
    },
  };
}

export default async function Page({ params, searchParams }: Props) {
  const [parts, store, cms] = await Promise.all([params, readStore(), readCms()]);
  const catalog = store?.products;
  const route = resolveRoute(parts.path, catalog, cms?.articles);
  if (!route) notFound();
  switch (route.kind) {
    case "home": return <Home />;
    case "search": {
      const { q } = await searchParams;
      return <Browse route={route} query={((Array.isArray(q) ? q[0] : q) ?? "").trim().slice(0, 120)} />;
    }
    case "sale":
    case "category": return <Browse route={route} query="" articles={cms?.articles} />;
    case "product": return <ProductDetail key={route.slug} product={byProduct(route.slug, catalog)!} />;
    case "compare": return <Comparison />;
    case "cart": return <Cart />;
    case "checkout": return <Checkout />;
    case "success": return <Success code={route.slug} />;
    case "wishlist": return <Wishlist />;
    case "track": return <Track key={route.slug} code={route.slug} />;
    case "stores": return <Stores />;
    case "help": return <Help topic={route.slug} />;
    case "guides": return <Guides articles={cms?.articles.filter(item => item.section === "buysmart")} />;
    case "gift-card": return <GiftCards />;
    case "account": {
      const { ref, order } = await searchParams;
      return <Account tab={route.slug} referral={typeof ref === "string" ? ref.slice(0, 24) : undefined}
        supportOrder={typeof order === "string" && /^[A-Z0-9-]{1,24}$/.test(order) ? order : undefined} />;
    }
    case "explore": return <Explore section={route.slug} articles={cms?.articles} />;
    case "article": {
      const story = cms ? cms.articles.find(item => item.id === route.slug) : byStory(route.slug);
      if (!story) notFound();
      const html = cms ? await readCmsBody(story.id) : undefined;
      return <Article story={story} html={html} editorialSource={cms?.articles} />;
    }
    case "author": return <Author articles={cms?.articles} />;
  }
}
