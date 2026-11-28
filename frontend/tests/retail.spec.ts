import { expect, test, type Page } from "@playwright/test";
import type { Workspace } from "../src/features/admin/model";

test.beforeEach(({}, info) => test.skip(info.project.name !== "chrome" || process.env.TERUS_TEST_MODE !== "backend",
  "These tests require the connected demo retail API."));

async function signIn(page: Page) {
  await page.goto("/admin");
  await page.getByRole("button", { name: "Quản lý", exact: true }).click();
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Tổng quan vận hành" })).toBeVisible();
}

test("an online trade-in request receives an offer in the customer's account", async ({ page, browser }) => {
  await page.goto("/product/iphone-16");
  await page.getByRole("button", { name: "Ước tính thu cũ", exact: true }).click();
  const quote = page.getByRole("dialog", { name: "Ước tính thu cũ" });
  await quote.getByRole("combobox", { name: "Mẫu thiết bị cũ" }).selectOption("pixel-10");
  await quote.getByRole("button", { name: "Xem ước tính" }).click();
  await expect(quote.locator(".trade-estimate strong")).toContainText("đ");
  await quote.getByRole("textbox", { name: "Họ và tên" }).fill("Khách Thu Cũ QA");
  await quote.getByRole("textbox", { name: "Email" }).fill("trade-customer@example.test");
  await quote.getByRole("button", { name: "Gửi kiểm định" }).click();
  await expect(quote.getByRole("status")).toContainText(/#TH[A-F0-9]{8}/);
  const code = (await quote.getByRole("status").textContent())!.match(/TH[A-F0-9]{8}/)![0];
  await quote.getByRole("link", { name: "Theo dõi yêu cầu" }).click();
  await expect(page.getByRole("heading", { name: "Yêu cầu thu cũ" })).toBeVisible();
  await expect(page.locator(".member-timeline")).toContainText("Đã tiếp nhận");
  expect((await page.request.get("/api/shop/trade-ins/" + code)).status()).toBe(404);

  const staff = await browser.newPage({ baseURL: new URL(page.url()).origin });
  try {
    await signIn(staff);
    await staff.goto("/admin/trade-ins");
    const row = staff.getByRole("row", { name: new RegExp(code) });
    await row.getByRole("button", { name: "Chi tiết" }).click();
    const drawer = staff.getByRole("dialog", { name: "Yêu cầu #" + code });
    await drawer.getByRole("button", { name: "Cập nhật yêu cầu" }).click();
    await expect(drawer).not.toBeVisible();
    await expect(row).toContainText("Đang kiểm định");
    await row.getByRole("button", { name: "Chi tiết" }).click();
    await drawer.getByLabel("Giá nhận thu (đ)").fill("2400000");
    await drawer.getByLabel("Ghi chú hiển thị cho khách").fill("Đã kiểm định máy.");
    await drawer.getByRole("button", { name: "Cập nhật yêu cầu" }).click();
    await expect(row).toContainText("Đã báo giá");
    await page.reload();
    await expect(page.locator(".member-timeline")).toContainText("2.400.000đ");
    await expect(page.locator(".member-timeline")).toContainText("Đã kiểm định máy.");
  } finally { await staff.close(); }
});

test("changing branch services updates product availability and the shopping choices", async ({ page, browser }) => {
  const staff = await browser.newPage({ baseURL: String(test.info().project.use.baseURL) });
  try {
    await signIn(staff);
    const workspace = await (await staff.request.get("/api/admin/workspace")).json() as Workspace;
    const branch = workspace.delivery!.find(item => item.code === "10000")!;
    await staff.goto("/admin/delivery");
    const row = staff.getByRole("row", { name: /10000/ });
    await row.getByRole("button", { name: "Chỉnh sửa" }).click();
    const drawer = staff.getByRole("dialog", { name: branch.store });
    await drawer.getByRole("checkbox", { name: "Bật giao nhanh" }).uncheck();
    await drawer.getByRole("checkbox", { name: "Cho nhận tại cửa hàng" }).uncheck();
    await drawer.getByLabel("Thời gian giao tiêu chuẩn").fill("3–5 ngày QA");
    await drawer.getByRole("button", { name: "Lưu cách giao nhận" }).click();
    await expect(row).toContainText("3–5 ngày QA");
    try {
      await page.goto("/product/mecha-neo");
      await page.locator("#product-delivery").getByRole("button", { name: "Chọn khu vực" }).click();
      await page.getByRole("dialog").getByRole("button", { name: /Hà Nội/ }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Áp dụng" }).click();
      await expect(page.locator("#product-delivery")).toContainText("3–5 ngày QA");
      await expect(page.locator("#product-delivery")).not.toContainText("Giao nhanh");
      await expect(page.locator("#product-delivery")).not.toContainText("Nhận tại Cầu Giấy");
    } finally {
      expect((await staff.request.put("/api/admin/delivery/" + branch.code, { data: branch.rule })).ok()).toBeTruthy();
    }
  } finally { await staff.close(); }
});
