import { byProduct, cartVouchers, deliveryModes, deliveryZones, type Product } from "./catalog";
import type { ShopPromotion } from "./store-snapshot";
import type { RetailBranch, SupportState } from "./retail";

export interface Selection { color: string; storage: string; care?: boolean }
export interface CartLine extends Selection { id: string; qty: number }
export interface CoveredPlan { label: string; price: number; months: number }
export interface OrderLine extends CartLine { unitPrice: number; name?: string; protection?: CoveredPlan | null }
export type OrderState = "placed" | "preparing" | "ready" | "shipping" | "completed" | "cancelled";
export type Delivery = keyof typeof deliveryModes;
export interface Address {
  id: string; name: string; phone: string; address: string; city: string; district?: string; ward?: string; postal?: string;
}
export interface Order {
  code: string; date: number; mode: Delivery; postal: string; payment: string; total: number; items: OrderLine[];
  fee?: number; reduction?: number; giftCode?: string; cancelled?: boolean;
  trackingToken?: string; status?: OrderState; completedAt?: string;
}
export interface Review { name: string; rating: number; text: string; date: number }
export interface Gift { code: string; balance: number; available?: boolean; expiresAt?: string }
export interface SupportRequest { code: string; type: string; order: string; message: string; trackingToken?: string; status?: SupportState }
export interface Profile { name?: string; phone?: string; gender?: string; birth?: string; height?: string; weight?: string }

export const money = (value: number) => new Intl.NumberFormat("vi-VN").format(value) + "đ";
export const discount = (product: Product) => Math.max(0, Math.round(100 * (1 - product.price / product.oldPrice)));
export const zoneFor = (postal: string) => deliveryZones.find(zone => zone.code === postal);
export const defaultSelection = (product: Product): Selection => ({ color: product.colors[0], storage: product.storage[0], care: false });
export const cartKey = (line: CartLine) => [line.id, line.color, line.storage, line.care ? "care" : ""].join("|");
export const dateLabel = (date: number) => new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" }).format(date);
export const demoCode = (prefix: string) => prefix + Array.from(globalThis.crypto.getRandomValues(new Uint8Array(4)), byte => byte.toString(16).padStart(2, "0")).join("").toUpperCase();

export function carePlan(product: Product): CoveredPlan | null {
  const offer = product.protection;
  if (offer) return offer.enabled ? { label: "Bảo vệ thêm " + offer.months + " tháng", months: offer.months, price: offer.price } : null;
  if (!["dien-thoai", "laptop", "tablet", "tivi", "man-hinh", "dieu-hoa", "tu-lanh", "may-giat"].includes(product.categorySlug)) return null;
  return { label: "Bảo vệ thêm 12 tháng", months: 12, price: Math.max(190_000, Math.round(product.price * .035 / 10_000) * 10_000) };
}

const premiums: Record<string, Record<string, number>> = {
  "iphone-17-pro": { "512GB": 5_000_000, "1TB": 10_000_000 },
  "pixel-10": { "256GB": 2_000_000 },
  "laptop-neo": { "32GB / 1TB": 3_500_000 },
};
export const variantPrice = (product: Product, storage: string) => product.price + (premiums[product.id]?.[storage] ?? 0);
export function variantTitle(product: Product, storage: string) {
  return storage && product.name.endsWith(product.storage[0]) ? product.name.slice(0, -product.storage[0].length) + storage : product.name;
}
export function unitPrice(line: CartLine, catalog?: Product[]) {
  const product = byProduct(line.id, catalog);
  return product ? variantPrice(product, line.storage) + (line.care ? carePlan(product)?.price ?? 0 : 0) : 0;
}
export const cartTotal = (items: CartLine[], catalog?: Product[]) => items.reduce((sum, line) => sum + unitPrice(line, catalog) * line.qty, 0);
export function voucherAmount(code: string, gifts: Gift[], promotions?: ShopPromotion[], subtotal = Infinity) {
  const gift = gifts.find(item => item.code === code);
  if (gift) return gift.available !== false && (!gift.expiresAt || Date.parse(gift.expiresAt) > Date.now()) ? gift.balance : 0;
  if (promotions) return promotions.find(item => item.code === code && item.active && subtotal >= item.minimum)?.reduction ?? 0;
  return code === "TERUS25" ? 250_000 : cartVouchers.find(voucher => voucher.code === code)?.reduction ?? 0;
}

export function deliveryOptions(postal: string, items: { id: string }[] = [], catalog?: Product[], branches?: RetailBranch[]): Delivery[] {
  const zone = zoneFor(postal);
  const rule = branches?.find(branch => branch.code === postal)?.rule;
  const large = items.some(item => ["dieu-hoa", "tu-lanh", "may-giat", "tivi"].includes(byProduct(item.id, catalog)?.categorySlug ?? ""));
  return ["standard", ...((rule?.fast ?? zone?.fast) && !large ? ["express" as const] : []), ...((rule?.pickup ?? Boolean(zone)) ? ["pickup" as const] : [])];
}

export function deliveryTiming(mode: Delivery, postal: string, branches?: RetailBranch[]) {
  const rule = branches?.find(branch => branch.code === postal)?.rule;
  if (!rule) return deliveryModes[mode];
  const time = { standard: rule.standardEta, express: rule.expressEta, pickup: rule.pickupEta }[mode];
  return { label: deliveryModes[mode].label, time, fee: mode === "express" ? rule.expressFee : 0 };
}

export function mergeCart(cart: CartLine[], next: CartLine) {
  const match = cartKey(next);
  return cart.some(line => cartKey(line) === match) ? cart.map(line => cartKey(line) === match ? { ...line, qty: Math.min(99, line.qty + next.qty) } : line) : [...cart, next];
}

export const deliverySteps = ["Đã đặt đơn", "Đang chuẩn bị", "Đang giao", "Đã giao"];
export const pickupSteps = ["Đã đặt đơn", "Cửa hàng xác nhận", "Có thể đến nhận", "Đã nhận"];
export const sampleOrder: Order = {
  code: "TT426019", date: 1795698300000, mode: "standard", postal: "70000", payment: "cod", total: 23_990_000,
  items: [{ id: "iphone-16", qty: 1, color: "Xanh", storage: "256GB", unitPrice: 23_990_000 }],
};
export function orderStage(order: Order, now: number) {
  if (order.status) return { placed: 0, preparing: 1, ready: 2, shipping: 2, completed: 3, cancelled: 0 }[order.status];
  if (order.code === sampleOrder.code) return 2;
  const minutes = (now - order.date) / 60_000;
  return minutes < 2 ? 0 : minutes < 15 ? 1 : minutes < 90 ? 2 : 3;
}
export const orderStatus = (order: Order, now: number) => order.cancelled ? "Đã hủy" : (order.mode === "pickup" ? pickupSteps : deliverySteps)[orderStage(order, now)];
