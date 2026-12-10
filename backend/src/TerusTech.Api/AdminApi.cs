using System.Net.Mail;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;

static partial class AdminApi
{
    private static readonly Dictionary<string, string[]> Modules = new()
    {
        ["manager"] = ["overview", "orders", "inventory", "delivery", "products", "promotions", "gifts", "customers", "trade-ins", "tickets", "staff", "audit"],
        ["warehouse"] = ["overview", "orders", "inventory"],
        ["catalog"] = ["overview", "products", "promotions"],
        ["support"] = ["overview", "orders", "customers", "trade-ins", "tickets"],
        ["finance"] = ["overview", "orders", "gifts", "tickets"],
    };

    [GeneratedRegex(@"^[a-z0-9][a-z0-9-]{1,49}$")]
    private static partial Regex ProductSlug();
    [GeneratedRegex(@"^[A-Z0-9]{3,20}$")]
    private static partial Regex VoucherCode();
    [GeneratedRegex(@"^/assets/[A-Za-z0-9/_-]+\.(png|webp|jpg|jpeg|svg|avif)$", RegexOptions.IgnoreCase)]
    private static partial Regex ImagePath();

    private sealed record LoginInput(string? Email, string? Password);
    private sealed record StatusInput(string? Status);
    private sealed record InventoryInput(int OnHand, string? Note, int? Expected);
    private sealed record ProductInput(string? Id, string? Name, string? CategorySlug, int Price, int OldPrice, string? Image, string? Short,
        string[]? Colors, string[]? Storage, bool Published, Dictionary<string, string>? Specs, ProtectionOffer? Protection,
        string[]? Bundle, ProductPhoto[]? Gallery, bool ResetProtection);
    private sealed record PromotionInput(string? Code, string? Name, int Reduction, int Minimum, bool Active);
    private sealed record StaffInput(string? Email, string? Name, string? Role, string? Branch, bool Active);

    public static void ConfigureAdmin(this WebApplicationBuilder builder)
    {
        builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme).AddCookie(options =>
        {
            options.Cookie.Name = "terus.demo.staff";
            options.Cookie.Path = "/api/admin";
            options.Cookie.HttpOnly = true;
            options.Cookie.SameSite = SameSiteMode.Strict;
            options.Cookie.SecurePolicy = builder.Environment.IsDevelopment() ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
            options.ExpireTimeSpan = TimeSpan.FromHours(8);
            options.SlidingExpiration = false;
            options.Events.OnRedirectToLogin = context => WriteAuthFailure(context.Response, 401, "Vui lòng đăng nhập để tiếp tục.");
            options.Events.OnRedirectToAccessDenied = context => WriteAuthFailure(context.Response, 403, "Tài khoản chưa có quyền thao tác.");
        });
        builder.Services.AddAuthorization();
    }

    private static Task WriteAuthFailure(HttpResponse response, int status, string message)
    {
        response.StatusCode = status;
        return response.WriteAsJsonAsync(new { message });
    }

    public static void MapAdmin(this WebApplication app)
    {
        var admin = app.MapGroup("/api/admin");
        admin.MapPost("/session", Login).RequireRateLimiting("sign-in");
        admin.MapGet("/session", (HttpContext context, CommerceStore store) => store.Read<object>(data =>
        {
            var email = context.User.FindFirstValue(ClaimTypes.NameIdentifier);
            var member = data.Staff.Find(item => item.Active && item.Email == email);
            return member is null ? new { staff = (object?)null } : Session(member);
        }));
        var staff = admin.MapGroup("").RequireAuthorization();
        staff.MapPost("/logout", async (HttpContext context) =>
        {
            await context.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return Results.Ok(new { message = "Đã đăng xuất." });
        });
        staff.MapGet("/workspace", Workspace);
        staff.MapPost("/orders/{code}/status", SetOrderStatus);
        staff.MapPost("/orders/{code}/refund", Refund);
        staff.MapPut("/inventory/{id}", SetInventory);
        staff.MapPost("/products", (ProductInput body, HttpContext context, CommerceStore store) => SetProduct(null, body, context, store));
        staff.MapPut("/products/{id}", SetProduct);
        staff.MapPost("/promotions", (PromotionInput body, HttpContext context, CommerceStore store) => SetPromotion(null, body, context, store));
        staff.MapPut("/promotions/{code}", SetPromotion);
        staff.MapPatch("/tickets/{code}", SetTicket);
        staff.MapPost("/staff", (StaffInput body, HttpContext context, CommerceStore store) => SetStaff(null, body, context, store));
        staff.MapPut("/staff/{email}", SetStaff);
        staff.MapRetailAdmin();
    }

    private static async Task<IResult> Login(LoginInput body, HttpContext context, CommerceStore store, IConfiguration config, TerusOperations operations)
    {
        var email = Clean(body.Email).ToLowerInvariant();
        if (email.Length > 254 || body.Password is not { Length: > 0 and <= 128 })
            return Results.Json(new { message = "Email hoặc mật khẩu chưa đúng." }, statusCode: 401);
        var authenticated = operations.IsDemo
            ? CryptographicOperations.FixedTimeEquals(SHA256.HashData(Encoding.UTF8.GetBytes(config["TERUS_ADMIN_PASSWORD"] ?? "TerusDemo!26")), SHA256.HashData(Encoding.UTF8.GetBytes(body.Password)))
            : operations.Verify(email, body.Password);
        if (!authenticated) return Results.Json(new { message = "Email hoặc mật khẩu chưa đúng." }, statusCode: 401);
        var member = store.Read(data => data.Staff.Find(item => item.Active && item.Email == email));
        if (member is null) return Results.Json(new { message = "Email hoặc mật khẩu chưa đúng." }, statusCode: 401);
        var identity = new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, member.Email)], CookieAuthenticationDefaults.AuthenticationScheme);
        await context.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, new ClaimsPrincipal(identity));
        return Results.Ok(Session(member));
    }

    private static StaffMember Actor(CommerceData data, HttpContext context)
    {
        var email = context.User.FindFirstValue(ClaimTypes.NameIdentifier);
        var staff = data.Staff.Find(item => item.Active && item.Email == email);
        return staff ?? throw new CommerceError("Phiên nhân viên đã hết hiệu lực.", 401);
    }

    private static object Session(StaffMember actor) => new
    {
        staff = actor, modules = Modules[actor.Role],
        canUpdateOrders = actor.Role is "manager" or "warehouse",
        canRefund = actor.Role is "manager" or "finance",
        canUpdateTickets = actor.Role is "manager" or "support",
    };

    private static IResult Workspace(HttpContext context, CommerceStore store) => CommerceOperations.Result(() => store.Read(data =>
    {
        var actor = Actor(data, context);
        var modules = Modules[actor.Role];
        var orderAccess = modules.Contains("orders");
        var showContact = actor.Role is "manager" or "support";
        var orders = orderAccess ? data.Orders.Where(item => actor.Branch is null || actor.Branch == item.Branch).OrderByDescending(item => item.CreatedAt).ToArray() : [];
        return new
        {
            session = Session(actor),
            branches = store.Branches.Where(branch => actor.Branch is null || actor.Branch == branch.Code),
            categories = store.SeedProducts.DistinctBy(item => item.CategorySlug).Select(item => new { slug = item.CategorySlug, label = item.Category }),
            products = modules.Contains("products") || modules.Contains("inventory") ? data.Products.ToArray() : [],
            orders = orders.Select(item => new
            {
                item.Code, item.Name, email = showContact ? item.Email : "", phone = showContact || actor.Role == "warehouse" ? item.Phone : "",
                item.Branch, item.Mode, address = showContact || actor.Role == "warehouse" ? item.Address : "", item.Note,
                item.Status, item.Payment, item.PaymentStatus, item.Total, item.CreatedAt, item.Items, item.History,
                allowed = actor.Role is "warehouse" or "manager" ? CommerceOperations.AllowedTransitions(item) : [],
                canRefund = (actor.Role is "manager" or "finance") && RefundAllowed(data, item),
            }),
            inventory = modules.Contains("inventory") ? data.Inventory.Where(item => actor.Branch is null || actor.Branch == item.Branch).ToArray() : [],
            promotions = modules.Contains("promotions") ? data.Promotions.ToArray() : [],
            campaign = modules.Contains("promotions") ? data.Campaign : null,
            customers = modules.Contains("customers") ? data.Customers.OrderByDescending(item => item.CreatedAt).Select(item => new
            {
                item.Id, item.Name, item.Email, item.Phone, item.Registered, item.CreatedAt, orders = data.Orders.Count(order => order.CustomerId == item.Id),
                member = item.Registered ? RetailApi.MemberDetails(data, item) : null,
            }).ToArray() : [],
            tickets = modules.Contains("tickets") ? data.Tickets.Where(item => actor.Role != "finance" || item.Type == "Đổi trả")
                .Select(item => new { item.Code, item.Type, item.Order, item.Message, item.Status, item.CreatedAt }).ToArray() : [],
            loyalty = actor.Role == "manager" ? data.Loyalty : null,
            delivery = modules.Contains("delivery") ? store.Branches.Select(item => RetailApi.BranchView(data, item)).ToArray() : [],
            tradeIns = modules.Contains("trade-ins") ? data.TradeIns.Select(RetailApi.TradeView).ToArray() : [],
            gifts = modules.Contains("gifts") ? data.Gifts.Select(item => RetailApi.GiftView(data, item)).ToArray() : [],
            staff = modules.Contains("staff") ? data.Staff.ToArray() : [],
            audit = modules.Contains("audit") ? data.Audit.Take(200).ToArray() : [],
        };
    }));

    internal static StaffMember Require(CommerceData data, HttpContext context, params string[] roles)
    {
        var actor = Actor(data, context);
        if (!roles.Contains(actor.Role)) throw new CommerceError("Tài khoản chưa có quyền thao tác.", 403);
        return actor;
    }

    private static CommerceOrder FindOrder(CommerceData data, StaffMember actor, string code) =>
        data.Orders.Find(item => item.Code == code.ToUpperInvariant() && (actor.Branch is null || actor.Branch == item.Branch))
        ?? throw new CommerceError("Không tìm thấy đơn trong phạm vi của bạn.", 404);

    private static IResult SetOrderStatus(string code, StatusInput body, HttpContext context, CommerceStore store) =>
        CommerceOperations.Result(() => store.Write(data =>
        {
            var actor = Require(data, context, "manager", "warehouse");
            var current = FindOrder(data, actor, code);
            var order = CommerceOperations.ChangeOrder(data, current, Clean(body.Status), actor.Email);
            return new { message = "Đã cập nhật trạng thái đơn.", order.Status };
        }));

    private static bool RefundAllowed(CommerceData data, CommerceOrder order) =>
        order.PaymentStatus == "refund_pending" || (order.Status == "completed" && order.PaymentStatus == "paid" &&
            data.Tickets.Any(item => item.Order == order.Code && item.Type == "Đổi trả" && item.Status == "resolved"));

    private static IResult Refund(string code, HttpContext context, CommerceStore store) =>
        CommerceOperations.Result(() => store.Write(data =>
        {
            var actor = Require(data, context, "manager", "finance");
            var order = FindOrder(data, actor, code);
            if (!RefundAllowed(data, order)) throw new CommerceError("Đơn chưa đủ điều kiện ghi nhận hoàn tiền.", 409);
            if (order.Status == "completed") CommerceOperations.RestoreGift(data, order);
            data.Orders[data.Orders.IndexOf(order)] = order with { PaymentStatus = "refunded" };
            CommerceStore.Record(data, actor.Email, "payment:refunded", order.Code);
            return new { message = "Đã ghi nhận hoàn tiền demo." };
        }));

    private static IResult SetInventory(string id, InventoryInput body, HttpContext context, CommerceStore store) =>
        CommerceOperations.Result(() => store.Write(data =>
        {
            var actor = Require(data, context, "manager", "warehouse");
            var index = data.Inventory.FindIndex(item => item.Id == id && (actor.Branch is null || actor.Branch == item.Branch));
            if (index < 0) throw new CommerceError("SKU chưa có trong chi nhánh của bạn.", 404);
            var stock = data.Inventory[index];
            if (body.Expected.HasValue && body.Expected != stock.OnHand) throw new CommerceError("Tồn kho đã thay đổi. Hãy tải lại trước khi lưu.", 409);
            if (body.OnHand < stock.Reserved || body.OnHand > 100_000) throw new CommerceError("Tồn thực tế phải từ " + stock.Reserved + " đến 100.000.");
            var note = Clean(body.Note);
            if (note.Length is < 3 or > 160) throw new CommerceError("Nhập lý do điều chỉnh từ 3 đến 160 ký tự.");
            data.Inventory[index] = stock with { OnHand = body.OnHand };
            CommerceStore.Record(data, actor.Email, "inventory:adjusted", stock.Id + " · " + stock.OnHand + " → " + body.OnHand + " · " + note);
            return new { message = "Đã lưu tồn thực tế." };
        }));

    private static IResult SetProduct(string? id, ProductInput body, HttpContext context, CommerceStore store) =>
        CommerceOperations.Result(() => store.Write(data =>
        {
            var actor = Require(data, context, "manager", "catalog");
            var productId = id ?? Clean(body.Id);
            if (!ProductSlug().IsMatch(productId)) throw new CommerceError("Mã sản phẩm chỉ dùng chữ thường, số và dấu gạch ngang.");
            var old = data.Products.Find(item => item.Id == productId);
            CheckIdentity(id, old, "sản phẩm");
            var name = Clean(body.Name);
            var category = store.SeedProducts.FirstOrDefault(item => item.CategorySlug == body.CategorySlug);
            var image = Clean(body.Image);
            var description = Clean(body.Short);
            if (name.Length is < 2 or > 140 || category is null || description.Length is < 3 or > 600)
                throw new CommerceError("Nhập tên, danh mục và mô tả sản phẩm hợp lệ.");
            if (body.Price is < 1_000 or > 500_000_000 || body.OldPrice < body.Price || body.OldPrice > 500_000_000)
                throw new CommerceError("Giá hiện tại từ 1.000đ. Giá niêm yết bằng hoặc cao hơn giá hiện tại.");
            if (!ImagePath().IsMatch(image)) throw new CommerceError("Chọn đường dẫn ảnh sản phẩm trong /assets/.");
            var colors = Variants(body.Colors, "màu");
            var storage = Variants(body.Storage, "phiên bản");
            var specs = body.Specs ?? old?.Specs ?? new();
            if (specs.Count > 25 || specs.Any(row => row.Key.Trim().Length is < 1 or > 60 || Clean(row.Value).Length is < 1 or > 250))
                throw new CommerceError("Nhập tối đa 25 thông số, mỗi dòng gồm tên và giá trị.");
            var cleanSpecs = new Dictionary<string, string>();
            foreach (var pair in specs)
                if (!cleanSpecs.TryAdd(pair.Key.Trim(), Clean(pair.Value))) throw new CommerceError("Tên thông số bị lặp.");
            var care = body.ResetProtection ? null : body.Protection ?? old?.Protection;
            if (care is { Enabled: true } && (care.Months is < 1 or > 60 || care.Price is < 0 or > 50_000_000))
                throw new CommerceError("Kiểm tra thời hạn và phí gói bảo vệ.");
            var bundle = body.Bundle?.Select(Clean).Distinct().ToArray() ?? old?.Bundle;
            if (bundle is not null && (bundle.Length > 5 || bundle.Any(key => key == productId || !data.Products.Any(item => item.Id == key))))
                throw new CommerceError("Chọn tối đa năm sản phẩm mua kèm hợp lệ.");
            var gallery = body.Gallery ?? old?.Gallery;
            if (gallery is not null && (gallery.Length > 8 || gallery.Any(photo => photo is null || !ImagePath().IsMatch(Clean(photo.Src)) || Clean(photo.Label).Length is < 1 or > 100)))
                throw new CommerceError("Kiểm tra tối đa tám ảnh gallery, mỗi ảnh có tên góc nhìn.");
            var product = new StoreProduct(productId, name, category.Category, category.CategorySlug, body.Price, body.OldPrice,
                old?.Rating ?? 0, old?.Reviews ?? 0, old?.Hot ?? false, image, colors, storage, description,
                cleanSpecs, old?.DescriptionDetails) { Published = body.Published, Protection = care, Bundle = bundle,
                    Gallery = gallery?.Select(photo => new ProductPhoto(Clean(photo.Src), Clean(photo.Label))).ToArray() };
            if (old is null) data.Products.Insert(0, product);
            else data.Products[data.Products.IndexOf(old)] = product;
            store.EnsureInventory(data, product);
            CommerceStore.Record(data, actor.Email, old is null ? "product:created" : "product:updated", productId);
            return new { message = "Đã lưu sản phẩm.", id = productId };
        }));

    private static string[] Variants(string[]? values, string label)
    {
        var cleaned = (values ?? []).Select(Clean).Where(item => item.Length > 0).Distinct().ToArray();
        if (cleaned.Length is < 1 or > 12 || cleaned.Any(item => item.Length > 36))
            throw new CommerceError("Nhập từ 1 đến 12 " + label + ", tối đa 36 ký tự mỗi mục.");
        return cleaned;
    }

    private static IResult SetPromotion(string? code, PromotionInput body, HttpContext context, CommerceStore store) =>
        CommerceOperations.Result(() => store.Write(data =>
        {
            var actor = Require(data, context, "manager", "catalog");
            var key = Clean(code ?? body.Code).ToUpperInvariant();
            var name = Clean(body.Name);
            if (!VoucherCode().IsMatch(key) || key.StartsWith("GC", StringComparison.Ordinal)) throw new CommerceError("Mã voucher cần 3–20 ký tự chữ hoặc số.");
            if (name.Length is < 2 or > 100 || body.Reduction is < 1_000 or > 50_000_000 || body.Minimum is < 0 or > 500_000_000)
                throw new CommerceError("Nhập tên, mức giảm và giá trị đơn tối thiểu hợp lệ.");
            var old = data.Promotions.Find(item => item.Code == key);
            CheckIdentity(code, old, "voucher");
            var promotion = new Promotion(key, name, body.Reduction, body.Minimum, body.Active);
            if (old is null) data.Promotions.Insert(0, promotion);
            else data.Promotions[data.Promotions.IndexOf(old)] = promotion;
            CommerceStore.Record(data, actor.Email, "promotion:updated", key);
            return new { message = "Đã lưu voucher." };
        }));

    private static IResult SetTicket(string code, StatusInput body, HttpContext context, CommerceStore store) =>
        CommerceOperations.Result(() => store.Write(data =>
        {
            var actor = Require(data, context, "manager", "support");
            var index = data.Tickets.FindIndex(item => item.Code == code.ToUpperInvariant());
            if (index < 0) throw new CommerceError("Không tìm thấy yêu cầu.", 404);
            var ticket = data.Tickets[index];
            var status = Clean(body.Status);
            if ((ticket.Status, status) is not (("open", "working") or ("working", "resolved")))
                throw new CommerceError("Bước xử lý này không còn khả dụng.", 409);
            data.Tickets[index] = ticket with { Status = status };
            CommerceStore.Record(data, actor.Email, "ticket:" + status, ticket.Code);
            return new { message = "Đã cập nhật yêu cầu." };
        }));

    private static IResult SetStaff(string? email, StaffInput body, HttpContext context, CommerceStore store) =>
        CommerceOperations.Result(() => store.Write(data =>
        {
            var actor = Require(data, context, "manager");
            var key = Clean(email ?? body.Email).ToLowerInvariant();
            var name = Clean(body.Name);
            var role = Clean(body.Role);
            var branch = Clean(body.Branch);
            if (key.Length > 254 || !MailAddress.TryCreate(key, out var address) || address.Address != key ||
                name.Length is < 2 or > 100 || !Modules.ContainsKey(role)) throw new CommerceError("Nhập email, tên và vai trò hợp lệ.");
            if (role == "warehouse" && !store.Branches.Any(item => item.Code == branch)) throw new CommerceError("Chọn chi nhánh cho nhân viên kho.");
            var old = data.Staff.Find(item => item.Email == key);
            CheckIdentity(email, old, "nhân viên");
            if (actor.Email == key && (role != "manager" || !body.Active)) throw new CommerceError("Phiên hiện tại cần giữ quyền quản lý.");
            var member = new StaffMember(key, name, role, role == "warehouse" ? branch : null, body.Active);
            if (old is null) data.Staff.Add(member);
            else data.Staff[data.Staff.IndexOf(old)] = member;
            CommerceStore.Record(data, actor.Email, "staff:updated", key);
            return new { message = "Đã lưu tài khoản demo." };
        }));

    private static void CheckIdentity(string? path, object? existing, string label)
    {
        if (path is null && existing is not null) throw new CommerceError("Mã " + label + " đã được sử dụng.", 409);
        if (path is not null && existing is null) throw new CommerceError("Không tìm thấy " + label + ".", 404);
    }

    private static string Clean(string? value) => value?.Trim() ?? "";
}
