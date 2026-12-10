import { cache } from "react";
import { NextResponse } from "next/server";
import type { StoreSnapshot } from "../lib/store-snapshot";

export const readStore = cache(async (): Promise<StoreSnapshot | null> => {
  const backend = process.env.TERUS_API_URL?.trim();
  if (!backend) return null;
  try {
    const response = await fetch(new URL("/api/shop/catalog", backend), { cache: "no-store", signal: AbortSignal.timeout(1800) });
    return response.ok ? await response.json() as StoreSnapshot : null;
  } catch { return null; }
});

export async function proxyCommerce(request: Request, scope: "admin" | "shop", parts: string[]) {
  if (!parts.length || parts.some(part => !part || part === "." || part === ".." || /[\\/]/.test(part)))
    return NextResponse.json({ message: "Không tìm thấy đường dẫn." }, { status: 404 });
  const backend = process.env.TERUS_API_URL?.trim();
  if (!backend) return NextResponse.json({ message: "Chưa kết nối máy chủ vận hành demo." }, { status: 503 });
  const origin = request.headers.get("origin");
  const requestUrl = new URL(request.url);
  const requestHost = request.headers.get("host")?.toLowerCase();
  const canonicalSite = process.env.SITE_URL?.trim();
  const browserOrigin = canonicalSite
    ? new URL(canonicalSite).origin
    : requestHost ? `${requestUrl.protocol}//${requestHost}` : requestUrl.origin;
  if (request.method !== "GET" && origin && origin !== browserOrigin)
    return NextResponse.json({ message: "Nguồn yêu cầu không hợp lệ." }, { status: 403 });

  try {
    const path = "/api/" + scope + "/" + parts.map(encodeURIComponent).join("/");
    const headers = new Headers();
    for (const name of ["cookie", "authorization", "content-type"]) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    const upstream = await fetch(new URL(path, backend), {
      method: request.method, headers, body: request.method === "GET" ? undefined : await request.text() || undefined,
      cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(6000),
    });
    const result = new Headers({ "Content-Type": upstream.headers.get("content-type") ?? "application/json", "Cache-Control": "no-store" });
    for (const cookie of upstream.headers.getSetCookie()) result.append("Set-Cookie", cookie);
    if (!upstream.headers.get("content-type")?.includes("json")) {
      return NextResponse.json({ message: upstream.ok ? "Phản hồi chưa hợp lệ." : "Yêu cầu chưa thể xử lý." }, {
        status: upstream.ok || upstream.status >= 500 ? 503 : upstream.status,
      });
    }
    return new Response(upstream.body, { status: upstream.status, headers: result });
  } catch {
    return NextResponse.json({ message: "Chưa kết nối được máy chủ vận hành demo. Vui lòng thử lại." }, { status: 503 });
  }
}
