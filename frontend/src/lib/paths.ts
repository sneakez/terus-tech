import { byProduct, byStory, categories, categoryLabel, editorial, helpTopics, products, stories, type Story } from "./catalog";

export const description = "Khám phá sản phẩm công nghệ, so sánh cấu hình, kiểm tra khu vực giao hàng và theo dõi đơn trên TERUS TECH.";
export const shareImage = "/assets/figma/a994653a-0dab-47cb-928d-41ca0f32f6df.png";
export type PageKind = "home" | "sale" | "category" | "search" | "product" | "compare" | "cart" | "checkout" | "success" | "wishlist" |
  "track" | "stores" | "help" | "guides" | "gift-card" | "account" | "explore" | "article" | "author";

export interface ShopRoute { kind: PageKind; path: string; title: string; slug?: string; tab?: string; price?: string; image?: string; description?: string; private?: boolean }
export const accountItems = [
  ["profile", "Thông tin tài khoản"], ["referral", "Giới thiệu bạn bè"], ["orders", "Lịch sử đơn hàng"], ["points", "Lịch sử TePoint"],
  ["voucher", "Ví voucher"], ["address", "Sổ địa chỉ"], ["protected", "Thiết bị và gói bảo vệ"], ["support", "Hỗ trợ"],
  ["trade-in", "Yêu cầu thu cũ"],
] as const;
const accountTitles: Record<string, string> = { login: "Đăng nhập", register: "Đăng ký tài khoản", forgot: "Khôi phục mật khẩu", verify: "Xác thực OTP", ...Object.fromEntries(accountItems) };
export const collections: Record<string, string> = { techexplore: "TechExplore", buysmart: "BuySmart", usetech: "UseTech", newsletter: "Đăng ký nhận tin" };
const simple: Partial<Record<PageKind, string>> = {
  sale: "Góc khuyến mãi", search: "Tìm kiếm", compare: "So sánh sản phẩm", cart: "Giỏ hàng", checkout: "Thanh toán",
  wishlist: "Sản phẩm yêu thích", stores: "Tìm cửa hàng", guides: "Hướng dẫn chọn mua", "gift-card": "Thẻ quà tặng",
};
export const searchPath = (query: string) => "/search" + (query ? "?q=" + encodeURIComponent(query) : "");

export function resolveRoute(parts: string[] = [], catalog = products, articles?: Story[]): ShopRoute | null {
  const [kind, slug, tab, price] = parts as [PageKind?, string?, string?, string?];
  const path = "/" + parts.map(encodeURIComponent).join("/");
  if (!kind) return { kind: "home", path, title: "Điện máy và công nghệ" };
  if (kind === "category" && slug && categoryLabel(slug) && parts.length <= 4 && (!tab || tab === "san-pham") && (!price || /^\d+(?:-\d+)?$/.test(price))) {
    return { kind, path, title: slug === "all" ? "Tất cả sản phẩm" : categoryLabel(slug)!, slug, tab, price };
  }
  if (kind === "product" && parts.length === 2) {
    const product = byProduct(slug, catalog);
    return product ? { kind, path, title: product.name, slug, image: product.image, description: product.short } : null;
  }
  if (kind === "article" && parts.length === 2) {
    const story = articles ? articles.find(item => item.id === slug) : byStory(slug);
    return story ? { kind, path, title: story.title, slug, image: story.image, description: story.excerpt } : null;
  }
  if (kind === "explore" && parts.length <= 2 && (!slug || Object.hasOwn(collections, slug))) return { kind, path, slug, title: slug ? collections[slug] : "TechExplore" };
  if (kind === "account" && parts.length <= 2 && (!slug || Object.hasOwn(accountTitles, slug))) return { kind, path, slug, title: slug ? accountTitles[slug] : "Tài khoản", private: true };
  if (kind === "author" && slug === "lc-vy" && parts.length === 2) return { kind, path, slug, title: "L.C Vỹ" };
  if (kind === "help" && parts.length <= 2 && (!slug || helpTopics.some(([id]) => id === slug))) return { kind, path, slug, title: "Trợ giúp và hỗ trợ" };
  if ((kind === "track" || kind === "success") && parts.length <= 2 && (!slug || /^[A-Za-z0-9-]{1,40}$/.test(slug))) {
    return { kind, path, slug, title: kind === "track" ? "Tra cứu đơn hàng" : "Xác nhận đơn hàng", private: true };
  }
  if (parts.length === 1 && Object.hasOwn(simple, kind)) {
    return { kind, path, title: simple[kind]!, private: ["search", "wishlist", "cart", "checkout", "compare"].includes(kind) };
  }
  return null;
}

export const sitemapPaths = [...new Set([
  "/", "/sale", "/stores", "/help", "/guides", "/gift-card", "/explore", "/author/lc-vy",
  "/category/dien-thoai/san-pham",
  ...helpTopics.map(([id]) => "/help/" + id),
  ...Object.keys(collections).filter(key => key !== "newsletter").map(key => "/explore/" + key),
  ...new Set([...categories.map(category => category.slug), ...products.map(product => product.categorySlug), "gaming"].map(slug => "/category/" + slug)),
  ...products.map(product => "/product/" + product.id),
  ...[...stories, ...editorial].map(story => "/article/" + story.id),
])];
