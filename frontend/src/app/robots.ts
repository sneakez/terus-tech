import type { MetadataRoute } from "next";
import { siteBase } from "../lib/site";

export default function robots(): MetadataRoute.Robots {
  const { base, index } = siteBase();
  return {
    rules: { userAgent: "*", disallow: index ? ["/api/", "/admin", "/account", "/cart", "/checkout", "/success", "/track", "/wishlist", "/compare", "/search"] : "/" },
    sitemap: new URL("/sitemap.xml", base).href,
  };
}
