export function siteBase() {
  const configured = process.env.SITE_URL?.trim();
  if (configured) {
    try {
      const url = new URL(configured);
      if (url.protocol === "https:" || url.protocol === "http:") {
        return { base: new URL(url.origin), index: !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) };
      }
    } catch { /* Use the local preview origin. */ }
  }
  return { base: new URL("http://localhost:3000"), index: false };
}
