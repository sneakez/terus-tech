import type { MetadataRoute } from "next";
import { sitemapPaths } from "../lib/paths";
import { siteBase } from "../lib/site";
import { readStore } from "../services/commerce-server";
import { readCms } from "../services/cms";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { base } = siteBase();
  const [store, cms] = await Promise.all([readStore(), readCms()]);
  const paths = sitemapPaths.filter(path => !(store && path.startsWith("/product/")) && !(cms && path.startsWith("/article/")));
  if (store) paths.push(...store.products.map(item => "/product/" + item.id));
  const articles = new Map(cms?.articles.map(item => ["/article/" + item.id, item]));
  if (cms) paths.push(...articles.keys());
  return paths.flatMap(path => {
    const item = articles.get(path);
    const seo = { ...item?.seo, ...cms?.seo[path] };
    if (seo.noindex || (seo.canonical && seo.canonical !== path)) return [];
    return [{ url: new URL(path, base).href, lastModified: item?.updated && Number.isFinite(Date.parse(item.updated)) ? item.updated : undefined }];
  });
}
