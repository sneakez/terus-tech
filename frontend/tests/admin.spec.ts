import { expect, test, type Page } from "@playwright/test";
import type { Workspace } from "../src/features/admin/model";

test.beforeEach(({}, info) => test.skip(info.project.name !== "chrome" || process.env.TERUS_TEST_MODE !== "backend",
  "The admin prototype tests use Chrome with the connected demo API."));

async function signIn(page: Page, role = "Quản lý") {
  await page.goto("/admin");
  await page.getByRole("button", { name: role, exact: true }).click();
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Tổng quan vận hành" })).toBeVisible();
}

test("pickup order goes from the storefront into admin and back to the shopper", async ({ page, browser }) => {
  await page.goto("/product/mecha-neo");
  await page.locator(".buy-actions").getByRole("button", { name: "Thêm vào giỏ" }).click();
  await page.getByRole("link", { name: "Giỏ hàng", exact: true }).click();
  await page.locator("#cart-delivery").getByRole("button", { name: "Chọn khu vực" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /TP. Hồ Chí Minh/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Áp dụng" }).click();
  await page.getByRole("link", { name: "Đặt hàng", exact: true }).click();
  await page.getByRole("radio", { name: /Nhận tại cửa hàng/ }).check();
  await page.getByLabel("Họ và tên", { exact: true }).fill("Khách Admin QA");
  await page.getByLabel("Số điện thoại", { exact: true }).fill("0900000191");
  await page.getByLabel("Email", { exact: true }).fill("admin-order@example.test");
  await page.getByRole("button", { name: "Đặt hàng", exact: true }).click();
  await expect(page).toHaveURL(/\/success\/TT[A-F0-9]{8}$/);
  const code = page.url().split("/").pop()!;
  await page.getByRole("link", { name: "Theo dõi đơn" }).click();
  await expect(page.locator(".order-tracking > p strong").first()).toHaveText("Đã đặt đơn");
  expect((await page.request.get("/api/shop/orders/" + code)).status()).toBe(404);
  const staff = await browser.newPage({ baseURL: new URL(page.url()).origin });
  try {
    await signIn(staff);
    await staff.goto("/admin/orders?order=" + code);
    const drawer = staff.getByRole("dialog", { name: "Đơn #" + code });
    await expect(drawer).toContainText("Khách Admin QA");
    const initial = await (await staff.request.get("/api/admin/workspace")).json() as Workspace;
    const order = initial.orders.find(item => item.code === code)!;
    const stock = initial.inventory.find(item => item.id === order.items[0].inventoryId)!;
    expect(stock.reserved).toBeGreaterThan(0);
    await drawer.getByRole("button", { name: "Xác nhận và chuẩn bị" }).click();
    await drawer.getByRole("button", { name: "Đánh dấu sẵn sàng nhận" }).click();
    await expect(drawer.locator(".admin-detail-badges")).toContainText("Sẵn sàng nhận");
    await page.reload();
    await expect(page.locator(".order-tracking > p strong").first()).toHaveText("Có thể đến nhận");
    await drawer.getByRole("button", { name: "Hoàn tất đơn" }).click();
    await expect(drawer.locator(".admin-detail-badges")).toContainText("Hoàn tất");
    const updated = await (await staff.request.get("/api/admin/workspace")).json() as Workspace;
    const remaining = updated.inventory.find(item => item.id === stock.id)!;
    expect(remaining.reserved).toBe(stock.reserved - 1);
    expect(remaining.onHand).toBe(stock.onHand - 1);
    await page.goto("/account/orders");
    await expect(page.getByRole("heading", { name: "Đơn #" + code }).locator("..")).toContainText("Đã nhận");
  } finally { await staff.close(); }
});

test("staff permissions are checked on the API and mobile navigation reflows", async ({ page }) => {
  expect((await page.request.get("/api/admin/workspace")).status()).toBe(401);
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, "Kho Tân Phú");
  expect((await page.request.post("/api/admin/logout", { headers: { Origin: "https://other.example" } })).status()).toBe(403);
  const scope = await (await page.request.get("/api/admin/workspace")).json() as Workspace;
  expect(scope.branches.map(branch => branch.code)).toEqual(["70000"]);
  expect(scope.orders.every(order => order.branch === "70000")).toBe(true);
  expect((await page.request.post("/api/admin/orders/TT426026/refund")).status()).toBe(403);
  expect((await page.request.post("/api/admin/orders/TT426022/status", { data: { status: "cancelled" } })).status()).toBe(404);
  await page.goto("/admin/staff");
  await expect(page.getByRole("heading", { name: "Bạn chưa có quyền mở mục này" })).toBeVisible();
  await page.getByRole("button", { name: "Mở menu quản trị" }).click();
  const menu = page.getByRole("dialog", { name: "Điều hướng quản trị" });
  await expect(menu.getByRole("link", { name: "Nhân viên" })).toHaveCount(0);
  await menu.getByRole("link", { name: "Tồn kho", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Tồn kho", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await expect(page.getByRole("table")).toBeVisible();
});

test("published product and voucher edits reach the public storefront", async ({ page }) => {
  await signIn(page);
  await page.getByRole("navigation", { name: "Điều hướng quản trị" }).getByRole("link", { name: "Sản phẩm", exact: true }).click();
  await page.getByRole("button", { name: "Thêm sản phẩm" }).click();
  const id = "san-pham-qa-" + Date.now();
  const editor = page.getByRole("dialog", { name: "Thêm sản phẩm" });
  await editor.getByLabel("Tên sản phẩm").fill("Sản phẩm kiểm thử vận hành");
  await editor.getByLabel("Mã sản phẩm").fill(id);
  await editor.getByRole("combobox", { name: "Danh mục", exact: true }).selectOption("phu-kien");
  await editor.getByLabel("Giá bán (đ)", { exact: true }).fill("179000");
  await editor.getByLabel(/Màu, cách nhau/).fill("Đen");
  await editor.getByLabel(/Phiên bản, cách nhau/).fill("Tiêu chuẩn");
  await editor.getByLabel("Mô tả ngắn").fill("Mặt hàng mẫu để kiểm tra công bố qua admin.");
  await editor.getByLabel("Công bố trên cửa hàng").check();
  await editor.getByRole("button", { name: "Tạo sản phẩm" }).click();
  await expect(editor).not.toBeVisible();
  await page.goto("/product/" + id);
  await expect(page.getByRole("heading", { name: "Sản phẩm kiểm thử vận hành", level: 1 })).toBeVisible();
  await expect(page.locator(".detail-price")).toContainText("179.000đ");
  await page.locator(".buy-actions").getByRole("button", { name: "Thêm vào giỏ" }).click();
  await page.getByRole("link", { name: "Giỏ hàng", exact: true }).click();
  await expect(page.locator(".cart-row")).toContainText("Sản phẩm kiểm thử vận hành");

  await page.goto("/admin/promotions");
  await page.getByRole("button", { name: "Tạo voucher" }).click();
  const voucher = page.getByRole("dialog", { name: "Tạo voucher" });
  const coupon = "QA" + Date.now();
  await voucher.getByLabel("Mã voucher").fill(coupon);
  await voucher.getByLabel("Tên voucher").fill("Voucher QA");
  await voucher.getByLabel("Số tiền giảm (đ)").fill("10000");
  await voucher.getByRole("button", { name: "Lưu voucher" }).click();
  await expect(voucher).not.toBeVisible();
  await page.goto("/cart");
  await page.getByRole("textbox", { name: "Mã voucher hoặc thẻ quà tặng" }).fill(coupon);
  await page.locator(".voucher-row").getByRole("button", { name: "Áp dụng" }).click();
  await expect(page.locator(".voucher-applied")).toContainText(coupon);
  await expect(page.locator(".order-summary .total")).toContainText("169.000đ");
});
