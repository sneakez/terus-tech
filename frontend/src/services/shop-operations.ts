import type { Gift, Order, OrderState } from "../lib/commerce";
import type { Availability, MemberDetails, SupportState, TradeSelection, TradeStatus, TradeRecord } from "../lib/retail";

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch("/api/shop/" + path, { cache: "no-store", ...options });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.message ?? "Chưa kết nối được với cửa hàng.");
  return body as T;
}

export function trackStatus(order: Order, cancel = false, signal?: AbortSignal) {
  return request<{ status: OrderState; canCancel: boolean; updatedAt?: string }>("orders/" + encodeURIComponent(order.code) + (cancel ? "/cancel" : ""), {
    method: cancel ? "POST" : "GET", headers: { Authorization: "Bearer " + order.trackingToken }, signal,
  });
}

export const createGift = (amount: number) => request<Gift>("gifts", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ amount }),
});
export const readGift = (code: string) => request<Gift>("gifts/" + encodeURIComponent(code));

function json<T>(path: string, body: object, options?: RequestInit) {
  return request<T>(path, { ...options, method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}
function privateRead<T>(path: string, token: string, signal?: AbortSignal) {
  return request<T>(path, { headers: { Authorization: "Bearer " + token }, signal });
}
export const readAvailability = (item: { product: string; color: string; storage: string; postal: string; quantity: number }) =>
  json<Availability>("availability", item, { keepalive: true });
export const readMember = (token: string, signal?: AbortSignal) => privateRead<MemberDetails>("member", token, signal);
export const readSupport = (code: string, token: string, signal?: AbortSignal) =>
  privateRead<{ status: SupportState }>("support/" + encodeURIComponent(code), token, signal);
export const quoteTrade = (selection: TradeSelection) => json<{ estimate: number }>("trade-ins/quote", selection);
export const sendTrade = (selection: TradeSelection, customer: { name: string; email: string; requestId: string }) =>
  json<Omit<TradeRecord, "device">>("trade-ins", { ...selection, ...customer });
export const readTrade = (code: string, token: string, signal?: AbortSignal) =>
  privateRead<TradeStatus>("trade-ins/" + encodeURIComponent(code), token, signal);
