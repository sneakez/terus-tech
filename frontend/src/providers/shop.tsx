"use client";

import { createContext, useContext, useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { byProduct, maxCompare, products, type Product } from "../lib/catalog";
import type { StoreSnapshot } from "../lib/store-snapshot";
import type { TradeRecord } from "../lib/retail";
import { defaultSelection, mergeCart, zoneFor, type Address, type CartLine, type Gift, type Order, type OrderState, type Profile, type Review, type Selection, type SupportRequest } from "../lib/commerce";
import { trackStatus } from "../services/shop-operations";

interface ShopState {
  cart: CartLine[]; forCheckout: string[] | null; compare: string[]; compareClosed: boolean; wishlist: string[];
  recent: string[]; searches: string[]; postal: string; orders: Order[]; addresses: Address[]; voucher: string;
  identity: string; pendingIdentity: string; profile: Profile; reviews: Record<string, Review[]>; gifts: Gift[]; support: SupportRequest[];
  memberToken: string; referral: string; tradeIns: TradeRecord[];
}
const initial: ShopState = {
  cart: [], forCheckout: null, compare: [], compareClosed: false, wishlist: [], recent: [], searches: [], postal: "",
  orders: [], addresses: [], voucher: "", identity: "", pendingIdentity: "", profile: {}, reviews: {}, gifts: [], support: [],
  memberToken: "", referral: "", tradeIns: [],
};
const key = "terus-tech.shop.v1";

type PrototypeState = Partial<Pick<ShopState, "compare" | "wishlist" | "recent" | "orders" | "voucher" | "profile">> & {
  cart?: (Partial<CartLine> & { id: string })[]; postalCode?: string; recentQueries?: string[]; memberActive?: boolean;
  savedAddresses?: Address[]; localReviews?: Record<string, Review[]>; giftCards?: Gift[]; supportRequests?: SupportRequest[];
};

function migratePrototype(previous: PrototypeState): ShopState {
  function ids(values: string[] | undefined) {
    return Array.isArray(values) ? [...new Set(values)].filter(id => byProduct(id)) : [];
  }
  const cart = (Array.isArray(previous.cart) ? previous.cart : []).reduce<CartLine[]>((lines, item) => {
    const product = byProduct(item?.id);
    if (!product) return lines;
    return mergeCart(lines, {
      ...defaultSelection(product),
      color: item.color || product.colors[0], storage: item.storage || product.storage[0], care: Boolean(item.care),
      id: item.id, qty: Math.min(99, Math.max(1, Math.floor(Number(item.qty) || 1))),
    });
  }, []);
  return {
    ...initial, cart, compare: ids(previous.compare).slice(0, maxCompare), wishlist: ids(previous.wishlist), recent: ids(previous.recent).slice(0, 12),
    searches: Array.isArray(previous.recentQueries) ? previous.recentQueries.filter(value => typeof value === "string").slice(0, 8) : [],
    postal: zoneFor(previous.postalCode ?? "")?.code ?? "", identity: previous.memberActive ? "terus-demo" : "",
    voucher: typeof previous.voucher === "string" ? previous.voucher : "",
    orders: Array.isArray(previous.orders) ? previous.orders : [], addresses: Array.isArray(previous.savedAddresses) ? previous.savedAddresses : [],
    gifts: Array.isArray(previous.giftCards) ? previous.giftCards : [], support: Array.isArray(previous.supportRequests) ? previous.supportRequests : [],
    profile: previous.profile ?? {}, reviews: previous.localReviews ?? {},
  };
}

interface ShopContext {
  state: ShopState; ready: boolean; setState: Dispatch<SetStateAction<ShopState>>;
  catalog: Product[]; store: StoreSnapshot | null;
  toast(message: string): void; toggleWish(id: string): void; toggleCompare(id: string): void;
  addToCart(id: string, selection?: Selection, quantity?: number, extra?: string[]): void;
}
const Context = createContext<ShopContext | null>(null);

export function ShopProvider({ children, store }: { children: ReactNode; store: StoreSnapshot | null }) {
  const [state, setState] = useState(initial);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const catalog = store?.products ?? products;
  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved) setState({ ...initial, ...JSON.parse(saved) });
      else {
        const previous = localStorage.getItem("terus-state");
        if (previous) setState(migratePrototype(JSON.parse(previous)));
      }
    } catch { /* The shop also works with browser storage disabled. */ }
    setReady(true);
    return () => clearTimeout(timer.current);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(key, JSON.stringify(state)); } catch { /* In-memory state remains usable. */ }
  }, [ready, state]);

  function toast(message: string) {
    clearTimeout(timer.current);
    setNotice(message);
    timer.current = setTimeout(() => setNotice(""), 3200);
  }
  function toggleWish(id: string) {
    const exists = state.wishlist.includes(id);
    setState(previous => ({ ...previous, wishlist: exists ? previous.wishlist.filter(item => item !== id) : [...previous.wishlist, id] }));
    toast(exists ? "Đã bỏ khỏi danh sách yêu thích" : "Đã lưu vào danh sách yêu thích");
  }
  function toggleCompare(id: string) {
    if (state.compare.length >= maxCompare && !state.compare.includes(id)) {
      toast("Bạn có thể so sánh tối đa 5 sản phẩm");
      return;
    }
    setState(previous => {
      const exists = previous.compare.includes(id);
      const compare = exists ? previous.compare.filter(item => item !== id) : [...previous.compare, id].slice(0, maxCompare);
      return { ...previous, compare, compareClosed: exists ? previous.compareClosed : false };
    });
  }
  function addToCart(id: string, selection?: Selection, quantity = 1, extra: string[] = []) {
    const product = byProduct(id, catalog);
    if (!product) return;
    const lines = [{ ...defaultSelection(product), ...selection, id, qty: quantity }];
    for (const accessory of extra) {
      const added = byProduct(accessory, catalog);
      if (added) lines.push({ ...defaultSelection(added), id: accessory, qty: 1 });
    }
    setState(previous => ({ ...previous, cart: lines.reduce(mergeCart, previous.cart), forCheckout: null }));
    toast("Đã thêm vào giỏ hàng");
  }
  return (
    <Context.Provider value={{ state, ready, setState, catalog, store, toast, toggleWish, toggleCompare, addToCart }}>
      {children}
      <div id="toast-region" aria-live="polite" aria-atomic="true">{notice && <div className="toast" role="status">{notice}</div>}</div>
    </Context.Provider>
  );
}

export function useShop() {
  const shop = useContext(Context);
  if (!shop) throw new Error("ShopProvider is required");
  return shop;
}

export function applyOrderStatus(state: ShopState, code: string, status: OrderState, updatedAt?: string): ShopState {
  const existing = state.orders.find(order => order.code === code);
  if (!existing || existing.cancelled || existing.status === status && (status !== "completed" || existing.completedAt || !updatedAt)) return state;
  return {
    ...state,
    orders: state.orders.map(order => order.code === code ? { ...order, status, cancelled: status === "cancelled",
      completedAt: status === "completed" ? updatedAt : order.completedAt } : order),
    gifts: status === "cancelled" ? state.gifts.map(gift => gift.code === existing.giftCode
      ? { ...gift, balance: gift.balance + (existing.reduction ?? 0) } : gift) : state.gifts,
  };
}

export function useTrackedOrders(enabled: boolean, code?: string) {
  const { state, setState } = useShop();
  useEffect(() => {
    if (!enabled) return;
    const orders = state.orders.filter(order => order.trackingToken && !order.cancelled && (order.status !== "completed" || !order.completedAt) && (!code || order.code === code));
    if (!orders.length) return;
    const controller = new AbortController();
    let syncing = false;
    async function update() {
      if (syncing || document.visibilityState === "hidden") return;
      syncing = true;
      try {
        await Promise.allSettled(orders.map(async order => {
          const remote = await trackStatus(order, false, controller.signal);
          if (!controller.signal.aborted) setState(previous => applyOrderStatus(previous, order.code, remote.status, remote.updatedAt));
        }));
      } finally { syncing = false; }
    }
    void update();
    const interval = setInterval(() => void update(), 4000);
    window.addEventListener("focus", update);
    return () => { controller.abort(); clearInterval(interval); window.removeEventListener("focus", update); };
  }, [code, enabled, setState, state.orders]);
}
