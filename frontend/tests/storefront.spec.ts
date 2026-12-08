import { expect, test, type Page } from "@playwright/test";
import { editorial, products, stories } from "../src/lib/catalog";
import { accountItems, sitemapPaths } from "../src/lib/paths";

const widths = [360, 390, 768, 1024, 1440, 1920];
const layouts = ["/", "/category/dien-thoai", "/category/all", "/product/mecha-neo", "/product/iphone-16", "/explore", "/help", "/account/login", "/search?q=ban%20phim", "/cart", "/checkout", "/compare"];
const allPages = [...new Set([
  ...sitemapPaths, ...layouts, "/success/TT123ABCD", "/wishlist", "/track/TT426019", "/track",
  "/account", "/account/register", "/account/forgot", "/account/verify", "/explore/newsletter",
  ...["0-10000000", "10000000-20000000", "20000000-30000000", "30000000-40000000"].map(price => "/category/dien-thoai/san-pham/" + price),
  ...accountItems.map(([id]) => "/account/" + id),
])];

function faults(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  page.on("response", response => {
    if (response.status() >= 400 && ["image", "font", "stylesheet", "script", "xhr", "fetch"].includes(response.request().resourceType())) errors.push(`${response.status()} ${response.url()}`);
  });
  page.on("requestfailed", request => {
    const reason = request.failure()?.errorText ?? "";
    if (!/ERR_ABORTED|ABORT|CANCEL|NS_BINDING_ABORTED|frame was detached/i.test(reason)) errors.push(`${reason} ${request.url()}`);
  });
  return errors;
}

async function open(page: Page, path: string) {
  const response = await page.goto(path, { waitUntil: "domcontentloaded" });
  expect(response?.status(), path).toBe(200);
  await expect(page.locator("main"), path).toHaveCount(1);
  if (path === "/cart") await expect(page.locator(".cart-row")).toHaveCount(2);
  if (path === "/checkout") await expect(page.locator("#checkout-form")).toBeVisible();
  if (path === "/compare") await expect(page.locator(".compare-card-grid article")).toHaveCount(5);
}

async function audit(page: Page, path: string, width: number) {
  const findings = await page.evaluate(async () => {
    await document.fonts.ready;
    const viewport = document.documentElement.clientWidth;
    const main = document.querySelector("main")!;
    const insideRail = (element: Element) => element.closest("[data-rail], .compare-spec-scroll, .compare-card-grid, .compare-items");
    const outside = Array.from(document.querySelectorAll("header, main, footer, main .container, main .product-detail, main .detail-gallery, main .product-detail-info, main .transaction-panel, main .checkout-card, main h1"))
      .filter(element => { const rect = element.getBoundingClientRect(); return rect.width && !insideRail(element) && (rect.right > viewport + 1 || rect.left < -1); })
      .map(element => element.className || element.tagName);
    const overlap: string[] = [];
    for (const container of document.querySelectorAll(".header-inner, .gallery-actions, .cart-row, .checkout-card .delivery-location")) {
      const boxes = Array.from(container.children, element => element.getBoundingClientRect()).filter(rect => rect.width > 1 && rect.height > 1);
      for (const [index, a] of boxes.entries()) {
        if (boxes.slice(index + 1).some(b => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2)) overlap.push(container.className);
      }
    }
    const catalogLinks = Array.from(document.querySelectorAll("a[href]"), element => element.getAttribute("href") ?? "");
    const foreign = catalogLinks.filter(href => !href.startsWith("/") && !href.startsWith("#"));
    const candidates = Array.from(document.querySelectorAll<HTMLImageElement>("header img, main img, footer img"));
    const images = candidates.filter(img => img.loading !== "lazy" || img.getBoundingClientRect().top < innerHeight * 1.5);
    const broken = (await Promise.all(images.map(async img => {
      const source = img.currentSrc || img.src;
      const image = img.loading === "lazy" && !img.complete ? new Image() : img;
      if (image !== img) image.src = source;
      try { await image.decode(); return ""; }
      catch { return source; }
    }))).filter(Boolean);
    return { viewport, windowWidth: innerWidth, total: document.scrollingElement!.scrollWidth, mainWidth: main.getBoundingClientRect().width, outside, overlap, foreign, broken, font: document.fonts.check('400 16px Inter', 'Điện thoại, giỏ hàng, Mua sắm') };
  });
  const name = `${path} at ${width}px`;
  expect(findings.windowWidth, name).toBe(width);
  expect(findings.total, name).toBeLessThanOrEqual(findings.viewport + 1);
  expect(findings.mainWidth, name).toBeGreaterThan(0);
  expect(findings.outside, name).toEqual([]);
  expect(findings.overlap, name).toEqual([]);
  expect(findings.foreign, name).toEqual([]);
  expect(findings.broken, name).toEqual([]);
  expect(findings.font, name).toBe(true);
}

async function layoutFixtures(page: Page) {
  await page.addInitScript(() => {
    const line = { id: "iphone-17-pro", color: "Cam", storage: "512GB", care: true, qty: 2 };
    localStorage.setItem("terus-tech.shop.v1", JSON.stringify({
      cart: [line, { id: "mecha-neo", color: "Xanh", storage: "Linear", qty: 1 }],
      postal: "70000", compare: location.pathname === "/compare" ? ["iphone-17-pro", "iphone-16", "mecha-neo", "laptop-neo", "pixel-10"] : [],
      wishlist: ["mecha-neo", "iphone-16"], identity: "layout@example.test", profile: { name: "Khách kiểm thử giao diện" },
      addresses: [{ id: "DCDemo", name: "Khách thử nghiệm", phone: "0901234567", address: "123 Đường Thử Nghiệm", city: "TP. Hồ Chí Minh" }],
      orders: [{ code: "TT123ABCD", date: 1795698300000, mode: "standard", postal: "70000", payment: "cod", total: 54000000, items: [{ ...line, unitPrice: 27000000 }] }],
    }));
  });
}

for (const width of widths) {
  test(`responsive storefront at ${width}px`, async ({ page }, info) => {
    test.skip(info.project.name === "iphone-webkit", "The device project uses its native emulated viewport.");
    await page.setViewportSize({ width, height: width < 600 ? 844 : 1000 });
    await layoutFixtures(page);
    const errors = faults(page);
    for (const url of layouts) { await open(page, url); await audit(page, url, width); }
    expect(errors).toEqual([]);
  });
}

for (let group = 0; group < 3; group++) {
  test(`all local routes across the viewport range, group ${group + 1}`, async ({ page }, info) => {
    test.skip(info.project.name !== "chrome");
    test.setTimeout(240_000);
    await layoutFixtures(page);
    const errors = faults(page);
    expect(products).toHaveLength(25);
    expect([...stories, ...editorial]).toHaveLength(17);
    const pages = allPages.filter((path, index) => !layouts.includes(path) && index % 3 === group);
    for (const path of pages) {
      await open(page, path);
      for (const width of widths) {
        await page.setViewportSize({ width, height: width < 600 ? 844 : 1000 });
        await audit(page, path, width);
      }
    }
    expect(errors).toEqual([]);
  });
}

test("mobile menu, swipe-size controls and keyboard-friendly dialogs", async ({ page }, info) => {
  test.skip(info.project.name !== "iphone-webkit" && info.project.name !== "chrome");
  if (info.project.name === "chrome") await page.setViewportSize({ width: 360, height: 720 });
  const errors = faults(page);
  await page.goto("/");
  const menu = page.getByRole("button", { name: "Danh mục và tiện ích" });
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  if (info.project.name === "iphone-webkit") {
    const compare = page.locator(".sale-zone .card-compare").first();
    await expect(compare).toHaveCSS("pointer-events", "auto");
    await compare.tap();
    await expect(page.locator(".compare-tray .compare-items > *")).toHaveCount(5);
    await page.locator(".compare-tray").getByRole("button", { name: "Xóa tất cả" }).tap();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  }
  await menu.click();
  await page.locator("#shop-menu").getByRole("link", { name: "Bàn phím", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Bàn phím", exact: true })).toBeVisible();
  await page.goto("/product/mecha-neo");
  await page.getByRole("button", { name: "Cận cảnh bàn phím", exact: true }).click();
  await page.getByRole("button", { name: "Phóng to hình ảnh sản phẩm" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("2/3", { exact: false })).toBeVisible();
  await dialog.getByRole("button", { name: "Ảnh tiếp theo" }).click();
  await expect(dialog.getByText("3/3", { exact: false })).toBeVisible();
  await dialog.getByRole("button", { name: "Đóng", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  if (info.project.name === "iphone-webkit") {
    for (const path of ["/category/dien-thoai", "/explore"]) { await open(page, path); await audit(page, path, 393); }
  }
  expect(errors).toEqual([]);
});

test("banner, rail, hover zoom and reduced motion", async ({ page }, info) => {
  test.skip(info.project.name !== "chrome");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  const heading = page.locator(".hero h1");
  await expect(heading).toContainText("ĐỈNH CAO CÔNG NGHỆ");
  expect((await page.locator(".hero .figma-pill").boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await page.getByRole("button", { name: "Banner tiếp theo" }).click();
  await expect(heading).not.toContainText("ĐỈNH CAO CÔNG NGHỆ");
  await page.getByRole("button", { name: "Banner trước" }).click();
  await expect(heading).toContainText("ĐỈNH CAO CÔNG NGHỆ");
  const card = page.locator(".sale-zone .product-media").first();
  await card.hover();
  await expect.poll(() => card.locator("img").evaluate(img => new DOMMatrixReadOnly(getComputedStyle(img).transform).a)).toBeGreaterThan(1.03);
  await page.locator(".campaign-gaming").scrollIntoViewIfNeeded();
  await expect(page.locator(".campaign-gaming")).toHaveClass(/next-reveal/);
  await page.goto("/product/iphone-16");
  const frame = page.locator(".gallery-main .gallery-frame");
  const preview = page.locator(".gallery-hover-preview");
  const enlarged = preview.locator(".gallery-frame");
  await expect(preview).toBeHidden();
  await frame.hover({ position: { x: 140, y: 130 } });
  await expect(preview).toBeVisible();
  await expect(frame.locator("img")).toHaveCSS("transform", "none");
  await expect.poll(() => enlarged.evaluate(element => new DOMMatrixReadOnly(getComputedStyle(element).transform).a)).toBeGreaterThan(2);
  const firstOrigin = await enlarged.evaluate(element => getComputedStyle(element).transformOrigin);
  await frame.hover({ position: { x: 320, y: 260 } });
  await expect.poll(() => enlarged.evaluate(element => getComputedStyle(element).transformOrigin)).not.toBe(firstOrigin);
  const position = await preview.boundingBox();
  const original = await frame.boundingBox();
  expect(position!.x).toBeGreaterThan(original!.x + original!.width);
  expect(position!.x + position!.width).toBeLessThanOrEqual(1440);
  await page.keyboard.press("Escape");
  await frame.hover({ position: { x: 150, y: 180 } });
  await expect(preview).toBeHidden();
  await page.mouse.move(20, 120);
  await frame.hover({ position: { x: 150, y: 180 } });
  await expect(preview).toBeVisible();
  await page.mouse.move(20, 120);
  await expect(preview).toBeHidden();
  await page.setViewportSize({ width: 768, height: 900 });
  await frame.hover({ position: { x: 150, y: 100 } });
  await expect(preview).toBeHidden();
  await expect.poll(() => frame.locator("img").evaluate(img => new DOMMatrixReadOnly(getComputedStyle(img).transform).a)).toBeGreaterThan(1.2);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => frame.locator("img").evaluate(img => new DOMMatrixReadOnly(getComputedStyle(img).transform).a)).toBe(1);
});

test("filters, pagination, search, compare and wishlist", async ({ page }, info) => {
  test.skip(info.project.name === "iphone-webkit");
  const errors = faults(page);
  await page.goto("/category/all");
  await expect(page.locator(".product-card")).toHaveCount(12);
  await page.getByRole("button", { name: "Xem thêm sản phẩm" }).click();
  await expect(page.locator(".product-card")).toHaveCount(24);
  await page.getByLabel("Sắp xếp", { exact: true }).selectOption("ascending");
  const displayed = await page.locator(".product-card .price").allTextContents();
  const asNumber = displayed.map(value => Number(value.replace(/\D/g, "")));
  expect(asNumber).toEqual([...asNumber].sort((a, b) => a - b));
  await page.getByRole("button", { name: "Bộ lọc" }).click();
  await page.getByRole("dialog").getByLabel("Loại sản phẩm").selectOption("ban-phim");
  await page.getByRole("dialog").getByRole("button", { name: "Áp dụng" }).click();
  await expect(page.locator(".product-card")).toHaveCount(2);
  await page.getByRole("button", { name: "Mở tìm kiếm" }).click();
  const search = page.getByRole("dialog").getByRole("textbox", { name: "Tìm kiếm" });
  await search.fill("ban phim");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=ban%20phim$/);
  await expect(page.locator(".product-card")).toHaveCount(2);
  await page.reload();
  await expect(page.locator(".product-card")).toHaveCount(2);
  await page.locator(".product-card").first().getByRole("button", { name: /^Yêu thích/ }).click();
  await page.locator(".product-card").first().getByRole("button", { name: /^So sánh/ }).click();
  const tray = page.locator(".compare-tray");
  await expect(tray.locator(".compare-items > *")).toHaveCount(5);
  await expect(tray.getByRole("button", { name: "So sánh", exact: true })).toBeDisabled();
  await tray.getByRole("button", { name: "Thu gọn khay so sánh" }).click();
  await page.locator(".compare-reopen").click();
  await tray.getByRole("button", { name: "Thêm sản phẩm" }).first().click();
  await page.getByRole("dialog").getByRole("searchbox").fill("iphone 16");
  await page.getByRole("dialog").getByRole("button", { name: /Thêm .*iPhone 16/i }).first().click();
  await tray.getByRole("link", { name: "So sánh", exact: true }).click();
  await expect(page.locator(".compare-card-grid article")).toHaveCount(2);
  await expect(page.locator(".compare-spec-accordion").first()).toBeVisible();
  await page.goto("/wishlist");
  await expect(page.locator(".product-card")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("checkout validates input, persists order and updates the cart", async ({ page }, info) => {
  if (info.project.name !== "iphone-webkit") await page.setViewportSize({ width: 1024, height: 960 });
  const errors = faults(page);
  await page.goto("/product/iphone-17-pro");
  await page.getByRole("button", { name: "512GB", exact: true }).click();
  await page.getByLabel("Bảo vệ thêm 12 tháng", { exact: false }).check();
  await page.locator(".buy-actions").getByRole("button", { name: "Thêm vào giỏ" }).click();
  await page.getByRole("link", { name: "Giỏ hàng", exact: true }).click();
  await expect(page.locator(".cart-variant")).toContainText("512GB");
  await expect(page.locator(".cart-variant")).toContainText("Bảo vệ");
  await page.getByRole("button", { name: "Tăng số lượng" }).click();
  await expect(page.locator(".qty > span")).toHaveText("2");
  await page.locator("#cart-delivery").getByRole("button", { name: "Chọn khu vực" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /TP. Hồ Chí Minh/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Áp dụng" }).click();
  await page.getByRole("button", { name: /^S25/ }).click();
  await page.getByRole("link", { name: "Đặt hàng", exact: true }).click();
  await page.getByRole("button", { name: "Đặt hàng", exact: true }).click();
  await expect(page.locator("#checkout-form input:invalid").first()).toHaveAttribute("name", "name");
  await page.getByRole("radio", { name: /Nhận tại cửa hàng/ }).check();
  await page.getByLabel("Họ và tên", { exact: true }).fill("Khách Kiểm Thử");
  await page.getByLabel("Số điện thoại", { exact: true }).fill("0901234567");
  await page.getByLabel("Email", { exact: true }).fill("terus-checkout@example.test");
  const submission = page.waitForResponse(response => response.url().endsWith("/api/forms/checkout") && response.request().method() === "POST");
  await page.getByRole("button", { name: "Đặt hàng", exact: true }).click();
  const accepted = await submission;
  expect(accepted.status()).toBe(200);
  if (process.env.TERUS_TEST_MODE) expect((await accepted.json()).mode).toBe(process.env.TERUS_TEST_MODE);
  await expect(page).toHaveURL(/\/success\/TT[A-F0-9]{8}$/);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Đơn hàng đã được ghi nhận." })).toBeVisible();
  await page.getByRole("link", { name: "Theo dõi đơn" }).click();
  await expect(page.locator(".order-tracking")).toContainText("Cửa hàng xác nhận");
  await page.goto("/cart");
  await expect(page.getByRole("heading", { name: "Giỏ hàng đang trống" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("demo sign-up OTP, support form, and newsletter", async ({ page }, info) => {
  test.skip(info.project.name !== "chrome" && info.project.name !== "iphone-webkit");
  const errors = faults(page);
  await page.goto("/account/register");
  await page.getByLabel("Họ và tên", { exact: true }).fill("Người Thử Nghiệm");
  await page.getByLabel("Email hoặc số điện thoại").fill("terus-account@example.test");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("demo1234");
  await page.getByRole("button", { name: "Đăng ký", exact: true }).click();
  await expect(page).toHaveURL(/\/account\/verify$/);
  for (const [index, number] of [..."123456"].entries()) await page.getByLabel("Chữ số " + (index + 1), { exact: true }).fill(number);
  await page.getByRole("button", { name: "XÁC NHẬN" }).click();
  await expect(page.getByRole("heading", { name: "Chào Người Thử Nghiệm" })).toBeVisible();
  await page.getByRole("link", { name: "Hỗ trợ", exact: false }).first().click();
  await page.getByLabel("Nội dung").fill("Đây là yêu cầu hỗ trợ dùng để kiểm thử.");
  await page.getByRole("button", { name: "Gửi yêu cầu" }).click();
  await expect(page.getByText("Đã ghi nhận yêu cầu hỗ trợ.")).toBeVisible();
  await page.goto("/explore/newsletter");
  await page.getByLabel("Email", { exact: true }).fill("terus-news@example.test");
  await page.getByRole("button", { name: "Đăng ký nhận tin", exact: true }).click();
  await expect(page.getByText("Đã ghi nhận đăng ký nhận tin demo.")).toBeVisible();
  expect(errors).toEqual([]);
});

test("SEO, local assets, deep reload and HTTP 404", async ({ page, request }, info) => {
  test.skip(info.project.name !== "chrome");
  const fallbackIcon = await request.get("/favicon.ico");
  expect(fallbackIcon.ok()).toBeTruthy();
  expect(fallbackIcon.headers()["content-type"]).toContain("image/svg+xml");
  await page.goto("/product/mecha-neo");
  await page.reload();
  await expect(page).toHaveTitle(/MacBook Neo.*TERUS TECH/);
  await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /Thiết kế low-profile/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/product\/mecha-neo$/);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /\/assets\//);
  const icon = await request.get("/assets/terus-icon.svg");
  expect(icon.status()).toBe(200);
  const sitemap = await request.get("/sitemap.xml");
  expect(await sitemap.text()).toContain("/product/mecha-neo</loc>");
  const robots = await request.get("/robots.txt");
  expect(await robots.text()).toContain("Sitemap:");
  const unknown = await page.goto("/product/khong-ton-tai");
  expect(unknown?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Không tìm thấy trang" })).toBeVisible();
  expect((await request.get("/account/constructor")).status()).toBe(404);
});

test("cart data from the prototype survives the upgrade on the same origin", async ({ page }, info) => {
  test.skip(info.project.name !== "chrome");
  await page.addInitScript(() => {
    if (localStorage.getItem("terus-tech.shop.v1")) return;
    localStorage.setItem("terus-state", JSON.stringify({
      cart: [{ id: "mecha-neo", qty: 2 }, { id: "obsolete-product", qty: 3 }],
      wishlist: ["mecha-neo"], voucher: "S25", postalCode: "70000",
    }));
  });
  await page.goto("/cart");
  await expect(page.locator(".cart-row")).toHaveCount(1);
  await expect(page.locator(".qty > span")).toHaveText("2");
  await expect(page.locator(".cart-variant")).toContainText("Linear");
  await expect(page.locator(".voucher-applied")).toContainText("S25");
  await page.goto("/wishlist");
  await expect(page.locator(".product-card")).toHaveCount(1);
});
