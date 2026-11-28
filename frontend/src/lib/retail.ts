export interface DeliveryRule { pickup: boolean; fast: boolean; expressFee: number; standardEta: string; expressEta: string; pickupEta: string }
export interface RetailBranch { code: string; city: string; district: string; store: string; rule: DeliveryRule }
export interface Availability {
  available: boolean; store: string; district: string; standardEta: string | null; expressEta: string | null; pickupEta: string | null; expressFee: number;
}
export interface LoyaltyPolicy { spendPerPoint: number; referralBonus: number; expiryDays: number; silver: number; gold: number; platinum: number }
export interface MemberDetails {
  points: number; expiring: number; tier: string; nextTier: string; toNextTier: number; referralCode: string;
  referrals: number; policy: LoyaltyPolicy; history: { order: string; kind: string; points: number; at: string; expiresAt: string }[];
}
export const tradeLabels = { received: "Đã tiếp nhận", checking: "Đang kiểm định", approved: "Đã báo giá", declined: "Từ chối", closed: "Đã hoàn tất" } as const;
export type TradeState = keyof typeof tradeLabels;
export interface TradeStatus { code: string; estimate: number; status: TradeState; offer?: number | null; note?: string; updatedAt?: string }
export interface TradeRecord extends TradeStatus { trackingToken: string; device: string }
export interface TradeSelection { product: string; device: string; age: string; condition: string }
export const supportLabels = { open: "Đã tiếp nhận", working: "Đang xử lý", resolved: "Đã giải quyết" } as const;
export type SupportState = keyof typeof supportLabels;
export function formatNumber(value: number) { return new Intl.NumberFormat("vi-VN").format(value); }
