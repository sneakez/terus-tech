import type { Product } from "../../lib/catalog";
import type { OrderState } from "../../lib/commerce";
import type { SaleCampaign, ShopPromotion } from "../../lib/store-snapshot";
import type { LoyaltyPolicy, MemberDetails, RetailBranch, TradeState, TradeStatus } from "../../lib/retail";

export const screens = {
  overview: ["Tổng quan", "overview"], orders: ["Đơn hàng", "bag"], inventory: ["Tồn kho", "warehouse"], delivery: ["Giao nhận", "truck"],
  products: ["Sản phẩm", "box"], promotions: ["Khuyến mãi", "tag"], customers: ["Khách hàng", "user"],
  gifts: ["Thẻ quà tặng", "gift"], "trade-ins": ["Thu cũ đổi mới", "swap"],
  tickets: ["Hỗ trợ & đổi trả", "support"], staff: ["Nhân viên", "shield"], audit: ["Nhật ký", "history"],
} as const;
export type Screen = keyof typeof screens;
export type Role = "manager" | "warehouse" | "catalog" | "support" | "finance";
export const roleLabel: Record<Role, string> = {
  manager: "Quản lý", warehouse: "Nhân viên kho", catalog: "Quản lý danh mục", support: "CSKH", finance: "Tài chính",
};
export interface Staff { email: string; name: string; role: Role; branch: string | null; active: boolean }
export interface StaffSession { staff: Staff; modules: Screen[]; canUpdateOrders: boolean; canRefund: boolean; canUpdateTickets: boolean }
export interface AdminBranch { code: string; city: string; district: string; store: string; fast: boolean }
export interface Inventory { id: string; branch: string; productId: string; color: string; storage: string; onHand: number; reserved: number }
export interface AdminProduct extends Product { published: boolean }
export interface AdminOrder {
  code: string; name: string; email: string; phone: string; branch: string; mode: string; address: string; note: string;
  status: OrderState; payment: string; paymentStatus: string; total: number; createdAt: string;
  items: { id: string; name: string; inventoryId: string; color: string; storage: string; care: boolean; qty: number; unitPrice: number }[];
  history: { status: OrderState; at: string; actor: string }[];
  allowed: OrderState[]; canRefund: boolean;
}
export interface Ticket { code: string; type: string; order: string; message: string; status: string; createdAt: string }
export interface Customer { id: string; name: string; email: string; phone: string; registered: boolean; orders: number; createdAt: string; member?: MemberDetails | null }
export interface StaffEvent { at: string; actor: string; action: string; reference: string }
export interface AdminTrade extends TradeStatus {
  name: string; email: string; target: string; device: string; age: string; condition: string; createdAt: string; allowed: TradeState[];
}
export interface AdminGift {
  id: string; code: string; active: boolean; balance: number; initial: number; expiresAt?: string | null; createdAt?: string | null;
  history: { at: string; kind: string; amount: number; reference: string }[];
}
export interface Workspace {
  session: StaffSession; branches: AdminBranch[]; categories: { slug: string; label: string }[];
  orders: AdminOrder[]; products: AdminProduct[]; inventory: Inventory[]; promotions: ShopPromotion[];
  customers: Customer[]; tickets: Ticket[]; staff: Staff[]; audit: StaffEvent[];
  loyalty?: LoyaltyPolicy | null; delivery?: RetailBranch[]; tradeIns?: AdminTrade[]; gifts?: AdminGift[];
  campaign?: SaleCampaign | null;
}
export interface Filters { q?: string; status?: string; order?: string; branch?: string }
export type Save = (path: string, method: "POST" | "PUT" | "PATCH", data?: object) => Promise<void>;

export const orderStates: Record<OrderState, string> = {
  placed: "Chờ xác nhận", preparing: "Đang chuẩn bị", ready: "Sẵn sàng nhận", shipping: "Đang giao", completed: "Hoàn tất", cancelled: "Đã hủy",
};
export const deliveryLabels: Record<string, string> = { pickup: "Nhận tại cửa hàng", standard: "Giao tiêu chuẩn", express: "Giao nhanh" };
export const paymentLabels: Record<string, string> = { cod: "COD", online: "Online demo", installment: "Trả góp demo" };
export const paymentStatusLabels: Record<string, string> = { unpaid: "Chưa thu", paid: "Đã thu", refund_pending: "Chờ hoàn tiền", refunded: "Đã hoàn tiền" };
export const ticketStates: Record<string, string> = { open: "Mới", working: "Đang xử lý", resolved: "Đã giải quyết" };
export const orderActions: Partial<Record<OrderState, string>> = {
  preparing: "Xác nhận và chuẩn bị", ready: "Đánh dấu sẵn sàng nhận", shipping: "Bàn giao vận chuyển", completed: "Hoàn tất đơn", cancelled: "Hủy đơn",
};
export const colors: Record<string, string> = {
  placed: "amber", preparing: "blue", ready: "green", shipping: "blue", completed: "green", cancelled: "neutral",
  unpaid: "neutral", paid: "green", refund_pending: "amber", refunded: "green", open: "amber", working: "blue", resolved: "green",
};
export function branchName(branches: AdminBranch[], code: string) {
  return branches.find(branch => branch.code === code)?.district ?? code;
}
const vn = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
export const dateTime = (time: string) => vn.format(new Date(time));

export class AdminRequestError extends Error {
  constructor(message: string, public status: number) { super(message); }
}
export async function adminRequest<T>(path: string, method = "GET", body?: object): Promise<T> {
  const response = await fetch("/api/admin/" + path, {
    method, headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body), cache: "no-store",
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new AdminRequestError(payload?.message ?? "Chưa thể hoàn tất yêu cầu.", response.status);
  return payload as T;
}
