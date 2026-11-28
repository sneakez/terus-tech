import { cache } from "react";
import type { Story } from "../lib/catalog";

export type EditorialSection = "techexplore" | "buysmart" | "usetech" | "techvideo";
export interface CmsSeo { title?: string; description?: string; canonical?: string; image?: string; noindex?: boolean }
export interface CmsArticle extends Story { section: EditorialSection; updated?: string; seo?: CmsSeo }
interface CmsContent { articles: CmsArticle[]; seo: Record<string, CmsSeo> }

const sections = new Set(["techexplore", "buysmart", "usetech", "techvideo"]);
const slug = /^[a-z0-9-]{1,100}$/;
const route = /^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/;

function httpUrl(value?: string) {
  try {
    const url = new URL(value ?? "");
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url : null;
  } catch { return null; }
}

export function cmsAdminUrl() {
  return httpUrl(process.env.TERUS_CMS_ADMIN_URL)?.href;
}

function imageUrl(value?: string) {
  if (!value) return undefined;
  if (value.startsWith("/assets/") && !/[\s"\\]/.test(value)) return value;
  return httpUrl(value)?.href;
}

function seoFields(fields?: CmsSeo) {
  const result: CmsSeo = {};
  if (!fields || typeof fields !== "object") return result;
  if (typeof fields.title === "string" && fields.title.trim()) result.title = fields.title;
  if (typeof fields.description === "string" && fields.description.trim()) result.description = fields.description;
  if (typeof fields.canonical === "string" && route.test(fields.canonical)) result.canonical = fields.canonical;
  const image = typeof fields.image === "string" && imageUrl(fields.image);
  if (image) result.image = image;
  if (fields.noindex === true) result.noindex = true;
  return result;
}

async function read<T>(path: string): Promise<T | null> {
  const endpoint = httpUrl(process.env.TERUS_CMS_URL);
  if (!endpoint) return null;
  endpoint.search = "";
  endpoint.hash = "";
  if (!endpoint.pathname.endsWith("/")) endpoint.pathname += "/";
  endpoint.pathname += "index.php";
  endpoint.searchParams.set("rest_route", "/terus/v1" + path);
  try {
    const response = await fetch(endpoint, { cache: "no-store", signal: AbortSignal.timeout(9000) });
    return response.ok ? await response.json() as T : null;
  } catch { return null; }
}

async function fetchManifest(): Promise<CmsContent | null> {
  const value = await read<CmsContent>("/content");
  if (!value || !Array.isArray(value.articles) || !value.seo || typeof value.seo !== "object") return null;
  return {
    articles: value.articles.filter(item => item && slug.test(item.id) && sections.has(item.section) &&
      [item.title, item.image, item.author, item.date, item.category].every(field => typeof field === "string"))
      .map(item => ({ ...item, image: imageUrl(item.image) ?? "/assets/terus-icon.svg", seo: seoFields(item.seo) })),
    seo: Object.fromEntries(Object.entries(value.seo).filter(([path]) => route.test(path)).map(([path, fields]) => [path, seoFields(fields)])),
  };
}

let currentManifest: { value: CmsContent; expiresAt: number } | undefined;
let manifestRequest: Promise<CmsContent | null> | undefined;
export const readCms = cache(async () => {
  if (currentManifest && currentManifest.expiresAt > Date.now()) return currentManifest.value;
  manifestRequest ??= fetchManifest().then(value => {
    if (value) currentManifest = { value, expiresAt: Date.now() + 5000 };
    return value;
  }).finally(() => { manifestRequest = undefined; });
  return manifestRequest;
});

export const readCmsBody = cache(async (id: string) => {
  if (!slug.test(id)) return undefined;
  const body = await read<{ html: string }>("/articles/" + id);
  return typeof body?.html === "string" ? body.html : undefined;
});
