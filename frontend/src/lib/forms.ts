import { byProduct } from "./catalog";
import { deliveryOptions, type OrderLine } from "./commerce";

export const actions = ["login", "register", "forgot", "verify", "newsletter", "support", "review", "checkout"] as const;
export type Action = (typeof actions)[number];
export type FormInput = Record<string, unknown>;
export interface FormResult {
  message: string; mode?: "mock" | "backend"; reference?: string; trackingToken?: string; memberToken?: string | null;
  total?: number; fee?: number; reduction?: number; items?: OrderLine[];
}
export const isAction = (value: string): value is Action => (actions as readonly string[]).includes(value);
const string = (value: unknown) => typeof value === "string" ? value.trim() : "";
const sized = (value: string, min: number, max: number) => value.length >= min && value.length <= max;
export const validEmail = (value: string) => sized(value, 5, 254) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
export const validPhone = (value: string) => /^[+0-9][0-9\s().-]{8,15}$/.test(value) && value.replace(/\D/g, "").length >= 9;
const validId = (value: string) => /^[a-z0-9-]{1,50}$/.test(value);

export function validateForm(action: Action, data: FormInput, managedCatalog = false): string | undefined {
  const { rating, items } = data;
  const email = string(data.email);
  const name = string(data.name);
  const password = typeof data.password === "string" ? data.password : "";
  const identity = string(data.identity);
  if (["login", "register", "forgot", "verify"].includes(action) && !validEmail(identity) && !validPhone(identity)) return "Email hoặc số điện thoại chưa đúng định dạng.";
  if (["newsletter", "checkout"].includes(action) && !validEmail(email)) return "Email chưa đúng định dạng.";
  if (["login", "register"].includes(action) && !sized(password, 6, 128)) return "Mật khẩu phải có từ 6 đến 128 ký tự.";
  if (["register", "review", "checkout"].includes(action) && !sized(name, 2, action === "review" ? 40 : 100)) return "Vui lòng nhập họ tên hợp lệ.";
  if (action === "verify" && string(data.code) !== "123456") return "Mã OTP demo chưa đúng.";
  if (action === "support" && (!["Tư vấn mua hàng", "Đơn hàng", "Đổi trả", "Bảo hành"].includes(string(data.type)) ||
    !sized(string(data.message), 10, 600) || string(data.order).length > 24)) return "Vui lòng chọn loại yêu cầu và nhập nội dung từ 10 đến 600 ký tự.";
  if (action === "review" && (!(managedCatalog ? validId(string(data.product)) : byProduct(string(data.product))) || !Number.isInteger(rating) ||
    Number(rating) < 1 || Number(rating) > 5 || !sized(string(data.text), 5, 400))) return "Vui lòng chọn số sao và nhập đánh giá từ 5 đến 400 ký tự.";
  if (action === "checkout") {
    if (!validPhone(string(data.phone))) return "Số điện thoại chưa đúng định dạng.";
    const mode = string(data.mode);
    if (!["standard", "express", "pickup"].includes(mode) || !["cod", "online", "installment"].includes(string(data.payment))) return "Vui lòng chọn cách nhận hàng và thanh toán.";
    if (mode !== "pickup" && (!sized(string(data.city), 2, 80) || !sized(string(data.address), 5, 200))) return "Vui lòng nhập thành phố và địa chỉ giao hàng.";
    if (!Array.isArray(items) || !items.length || items.length > 150 || items.some(item => !item || !validId(string(item.id)) || !managedCatalog && !byProduct(item.id) ||
      !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 99)) return "Giỏ hàng có sản phẩm hoặc số lượng không hợp lệ.";
    if (managedCatalog ? mode !== "standard" && !/^\d{5}$/.test(string(data.postal)) : !deliveryOptions(string(data.postal), items).some(option => option === mode))
      return "Hình thức nhận hàng chưa khả dụng tại khu vực đã chọn.";
  }
  return undefined;
}

export const successMessages: Record<Action, string> = {
  login: "Đã đăng nhập tài khoản demo.", register: "Nhập mã OTP demo để tiếp tục.",
  forgot: "Nhập mã OTP demo để khôi phục quyền truy cập.", verify: "Đã xác thực mã OTP demo.",
  newsletter: "Đã ghi nhận đăng ký nhận tin demo.", support: "Đã ghi nhận yêu cầu hỗ trợ.",
  review: "Đã lưu đánh giá demo.", checkout: "Đã đặt đơn demo.",
};
