import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Storefront } from "../components/storefront";
import { description, shareImage } from "../lib/paths";
import { siteBase } from "../lib/site";
import { ShopProvider } from "../providers/shop";
import { readStore } from "../services/commerce-server";
import "../styles/styles.css";
import "../styles/experience.css";
import "../styles/storefront.css";
import "../styles/motion.css";
import "../styles/layout.css";
import "../styles/next.css";
import "../styles/refinements.css";

export const metadata: Metadata = {
  metadataBase: siteBase().base,
  title: { default: "TERUS TECH", template: "%s | TERUS TECH" },
  description,
  icons: { icon: { url: "/assets/terus-icon.svg", type: "image/svg+xml" } },
  openGraph: { title: "TERUS TECH", description, siteName: "TERUS TECH", locale: "vi_VN", type: "website", images: [shareImage] },
};
export const viewport: Viewport = { themeColor: "#0b0b0b", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function Layout({ children }: { children: ReactNode }) {
  const store = await readStore();
  return <html lang="vi"><body><ShopProvider store={store}><Storefront>{children}</Storefront></ShopProvider></body></html>;
}
