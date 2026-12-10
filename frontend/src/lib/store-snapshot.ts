import type { Product } from "./catalog";
import type { RetailBranch } from "./retail";

export interface ShopPromotion { code: string; name: string; reduction: number; minimum: number; active: boolean }
export interface SaleCampaign { title: string; endsAt: string; products: string[]; active: boolean }
export interface StoreSnapshot { products: Product[]; promotions: ShopPromotion[]; branches?: RetailBranch[]; campaign?: SaleCampaign | null; checkoutMode?: "demo" | "cod" }
