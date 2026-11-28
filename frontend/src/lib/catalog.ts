import catalog from "./catalog.json";

export interface Product {
  id: string; name: string; category: string; categorySlug: string; price: number; oldPrice: number;
  rating: number; reviews: number; hot: boolean; image: string; colors: string[]; storage: string[];
  short: string; specs: Record<string, string>; descriptionDetails?: [string, string][];
  protection?: { enabled: boolean; months: number; price: number } | null;
  bundle?: string[] | null;
  gallery?: { src: string; label: string }[] | null;
}
export interface Story {
  id: string; title: string; image: string; author: string; date: string; category: string; excerpt?: string;
}
export interface Category { slug: string; label: string; image?: string }
export interface Hero { title: string; copy: string; action: string; path: string; art: string; theme: string; cover?: boolean }
export const products: Product[] = catalog.products.map(product => ({
  ...product,
  specs: Object.fromEntries(Object.entries(product.specs).filter((entry): entry is [string, string] => typeof entry[1] === "string")),
  descriptionDetails: product.descriptionDetails?.map(([title, copy]) => [title, copy]),
}));
export const stories = catalog.stories as Story[];
export const editorial = catalog.editorialCards as Story[];
export const categories = catalog.categories as Category[];
export const heroSlides = catalog.heroSlides as Hero[];
export const deliveryZones = catalog.deliveryZones;
export const helpTopics = catalog.helpTopics as [string, string, string][];
export const guideTopics = catalog.guideTopics as [string, string, string][];
export const sampleReviews = catalog.sampleReviews;
export const deliveryModes = catalog.deliveryModes;
export const figma = "/assets/figma/";
export const maxCompare = 5;
export const sampleComparison = ["iphone-16", "iphone-17-pro", "pixel-10", "mecha-neo"];
export const iphoneBundle = ["apple-usbc-20w", "apple-magsafe-case"];
export const cartVouchers = [
  { code: "S25", reduction: 100_000, color: "blue" },
  { code: "T49", reduction: 150_000, color: "red" },
  { code: "T99", reduction: 200_000, color: "green" },
];

export const byProduct = (id?: string, catalog = products) => catalog.find(product => product.id === id);
export const byStory = (id?: string) => [...stories, ...editorial].find(story => story.id === id);
export const selectProducts = (ids: string[], catalog = products) => ids.flatMap(id => {
  const product = byProduct(id, catalog);
  return product ? [product] : [];
});
export const categoryLabel = (slug?: string) => slug === "gaming" ? "Gaming" :
  categories.find(category => category.slug === slug)?.label ?? products.find(product => product.categorySlug === slug)?.category;
export const categoryProducts = (slug?: string, catalog = products) => catalog.filter(product => slug === "all" || product.categorySlug === slug ||
  (slug === "gaming" && (["ban-phim", "tai-nghe"].includes(product.categorySlug) || ["laptop-gaming", "man-hinh-standard"].includes(product.id))));
export const normalize = (text: string) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d");

export function productBrand(product: Product) {
  const word = product.name.match(/\b(iPhone|iPad|MacBook|Apple|OnePlus|Redmi|Samsung|HP|URBN|TERUS|NeoBook|Wave|Loop)\b/i)?.[0] ?? "";
  if (["iPhone", "iPad", "MacBook", "Apple"].includes(word)) return "Apple";
  return word === "TERUS" ? "TERUS TECH" : word;
}

export function catalogSearch(query: string, catalog = products) {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  return catalog.filter(product => terms.every(term => normalize([product.name, product.category, productBrand(product)].join(" ")).includes(term)));
}

export function imageViews(product: Product): { src: string; label: string; frame?: string }[] {
  if (product.gallery?.length) return [{ src: product.image, label: product.name }, ...product.gallery];
  if (product.id === "iphone-16") return [
    { src: product.image, label: "Mặt trước và mặt sau" },
    { src: "/assets/iphone-16-ultramarine-angle.png", label: "Mặt trước" },
    { src: "/assets/iphone-16-ultramarine-front.png", label: "Góc nhìn mặt sau" },
    { src: "/assets/iphone-16-ultramarine-side.png", label: "Cận cảnh cạnh máy" },
  ];
  if (product.id === "mecha-neo") return [
    { src: product.image, label: "Toàn bộ bàn phím và chuột", frame: "neo-all" },
    { src: product.image, label: "Cận cảnh bàn phím", frame: "neo-keyboard" },
    { src: product.image, label: "Cận cảnh chuột", frame: "neo-mouse" },
  ];
  return [{ src: product.image, label: product.name }];
}
