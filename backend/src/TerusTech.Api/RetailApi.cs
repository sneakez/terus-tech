using System.Net.Mail;
using System.Security.Cryptography;
using System.Text;

static class RetailApi
{
    private sealed record AvailabilityInput(string? Product, string? Color, string? Storage, string? Postal, int Quantity);
    private sealed record TradeInput(string? Product, string? Device, string? Age, string? Condition, string? Name, string? Email, string? RequestId);
    private sealed record TradeUpdate(string? Status, int? Offer, string? Note);
    private sealed record GiftUpdate(bool Active);

    public static void MapRetail(this RouteGroupBuilder shop)
    {
        shop.MapPost("/availability", (AvailabilityInput body, CommerceStore store) => CommerceOperations.Result(() => store.Read(data => GetAvailability(data, store, body))));
        shop.MapGet("/member", (HttpContext context, CommerceStore store) => CommerceOperations.Result(() => store.Read(data =>
        {
            var token = Bearer(context);
            var session = token.Length == 48 ? data.MemberSessions.Find(item => item.ExpiresAt > DateTimeOffset.UtcNow && item.Hash == Hash(token)) : null;
            var customer = data.Customers.Find(item => item.Id == session?.CustomerId && item.Registered)
                ?? throw new CommerceError("Hãy đăng nhập lại để xem thông tin thành viên.", 401);
            return MemberDetails(data, customer);
        })));
        shop.MapGet("/support/{code}", (string code, HttpContext context, CommerceStore store) => CommerceOperations.Result(() => store.Read(data =>
        {
            var token = Bearer(context);
            var ticket = data.Tickets.Find(item => item.Code == code && TokenMatches(item.TrackingToken, token))
                ?? throw new CommerceError("Không tìm thấy yêu cầu trong phiên này.", 404);
            return new { ticket.Code, ticket.Status };
        })));
        shop.MapPost("/trade-ins/quote", (TradeInput body, CommerceStore store) => CommerceOperations.Result(() => store.Read(data =>
        {
            var quote = TradeQuote(data, body);
            return new { estimate = quote.Estimate };
        })));
        shop.MapPost("/trade-ins", CreateTrade);
        shop.MapGet("/trade-ins/{code}", (string code, HttpContext context, CommerceStore store) => CommerceOperations.Result(() => store.Read(data =>
        {
            var token = Bearer(context);
            var item = data.TradeIns.Find(trade => trade.Code == code && TokenMatches(trade.TrackingToken, token))
                ?? throw new CommerceError("Không tìm thấy yêu cầu thu cũ trong phiên này.", 404);
            return new { item.Code, item.Estimate, item.Offer, item.Status, item.Note, item.UpdatedAt };
        })));
    }

    public static void MapRetailAdmin(this RouteGroupBuilder staff)
    {
        staff.MapPut("/delivery/{code}", (string code, DeliveryRule rule, HttpContext context, CommerceStore store) =>
            CommerceOperations.Result(() => store.Write(data =>
            {
                var actor = AdminApi.Require(data, context, "manager");
                if (!store.Branches.Any(branch => branch.Code == code)) throw new CommerceError("Không tìm thấy chi nhánh.", 404);
                var standard = Clean(rule.StandardEta);
                var express = Clean(rule.ExpressEta);
                var pickup = Clean(rule.PickupEta);
                if (rule.ExpressFee is < 0 or > 1_000_000 || standard.Length is < 2 or > 60 || express.Length is < 2 or > 60 || pickup.Length is < 2 or > 60)
                    throw new CommerceError("Kiểm tra lại thời gian nhận hàng và phí giao nhanh.");
                data.Delivery[code] = rule with { StandardEta = standard, ExpressEta = express, PickupEta = pickup };
                CommerceStore.Record(data, actor.Email, "delivery:updated", code);
                return new { message = "Đã lưu cách giao nhận của chi nhánh." };
            })));
        staff.MapPut("/loyalty", (LoyaltyPolicy policy, HttpContext context, CommerceStore store) =>
            CommerceOperations.Result(() => store.Write(data =>
            {
                var actor = AdminApi.Require(data, context, "manager");
                if (policy.SpendPerPoint is < 1000 or > 1_000_000 || policy.ReferralBonus is < 0 or > 10_000 ||
                    policy.ExpiryDays is < 30 or > 730 || policy.Silver < 1 || policy.Gold <= policy.Silver ||
                    policy.Platinum <= policy.Gold || policy.Platinum > 1_000_000_000)
                    throw new CommerceError("Kiểm tra tỉ lệ tích điểm, thời hạn và ba mốc chi tiêu tăng dần.");
                data.Loyalty = policy;
                CommerceStore.Record(data, actor.Email, "loyalty:updated", "TePoint");
                return new { message = "Đã lưu quy tắc tích điểm cho đơn hoàn tất tiếp theo." };
            })));
        staff.MapPatch("/trade-ins/{code}", UpdateTrade);
        staff.MapPut("/campaign", (SaleCampaign campaign, HttpContext context, CommerceStore store) => CommerceOperations.Result(() => store.Write(data =>
        {
            var actor = AdminApi.Require(data, context, "manager", "catalog");
            var title = Clean(campaign.Title);
            var products = campaign.Products?.Where(value => !string.IsNullOrEmpty(value)).Distinct().ToArray() ?? [];
            if (title.Length is < 2 or > 90 || products.Length is < 1 or > 10 ||
                products.Any(key => !data.Products.Any(product => product.Id == key && product.Published)) ||
                campaign.Active && campaign.EndsAt <= DateTimeOffset.UtcNow)
                throw new CommerceError("Chọn từ 1 đến 10 sản phẩm đã công bố và một thời điểm kết thúc trong tương lai.");
            data.Campaign = campaign with { Title = title, Products = products };
            CommerceStore.Record(data, actor.Email, "campaign:updated", title);
            return new { message = "Đã lưu chiến dịch sale." };
        })));
        staff.MapPut("/gifts/{id}", (string id, GiftUpdate body, HttpContext context, CommerceStore store) =>
            CommerceOperations.Result(() => store.Write(data =>
            {
                var actor = AdminApi.Require(data, context, "manager", "finance");
                var index = data.Gifts.FindIndex(item => GiftId(item.Code) == id);
                if (index < 0) throw new CommerceError("Không tìm thấy thẻ.", 404);
                var item = data.Gifts[index];
                if (item.Active != body.Active)
                {
                    data.Gifts[index] = item with { Active = body.Active };
                    RecordGift(data, item.Code, body.Active ? "enabled" : "held", 0, actor.Email);
                    CommerceStore.Record(data, actor.Email, "gift:" + (body.Active ? "enabled" : "held"), MaskGift(item.Code));
                }
                return new { message = body.Active ? "Đã mở lại thẻ." : "Đã tạm khóa thẻ." };
            })));
    }

    private static string Clean(string? value) => value?.Trim() ?? "";
    private static string Hash(string value) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
    private static string Bearer(HttpContext context)
    {
        var header = context.Request.Headers.Authorization.ToString();
        return header.StartsWith("Bearer ", StringComparison.Ordinal) ? header[7..] : "";
    }
    private static bool TokenMatches(string expected, string provided) => expected.Length > 0 && expected.Length == provided.Length &&
        CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(expected), Encoding.UTF8.GetBytes(provided));

    public static DeliveryRule RuleFor(CommerceData data, Branch branch) => data.Delivery.GetValueOrDefault(branch.Code)
        ?? new(true, branch.Fast, 30_000, "2–4 ngày", "Trong 24 giờ", "Trong giờ mở cửa");

    public static object BranchView(CommerceData data, Branch branch) => new { branch.Code, branch.City, branch.District, branch.Store, Rule = RuleFor(data, branch) };

    public static bool IsBulky(StoreProduct product) => product.CategorySlug is "dieu-hoa" or "tu-lanh" or "may-giat" or "tivi";

    private static object GetAvailability(CommerceData data, CommerceStore store, AvailabilityInput body)
    {
        var branch = store.Branches.FirstOrDefault(item => item.Code == body.Postal)
            ?? throw new CommerceError("Chọn khu vực nhận hàng trong danh sách.");
        var product = data.Products.Find(item => item.Published && item.Id == body.Product)
            ?? throw new CommerceError("Sản phẩm đang ngừng bán.", 404);
        var stock = data.Inventory.Find(item => item.Branch == branch.Code && item.ProductId == product.Id &&
            item.Color == body.Color && item.Storage == body.Storage);
        var available = stock is not null && stock.OnHand - stock.Reserved >= Math.Clamp(body.Quantity, 1, 99);
        var rule = RuleFor(data, branch);
        return new { available, branch.Store, branch.District,
            standardEta = available ? rule.StandardEta : null,
            expressEta = available && rule.Fast && !IsBulky(product) ? rule.ExpressEta : null,
            pickupEta = available && rule.Pickup ? rule.PickupEta : null, rule.ExpressFee };
    }

    public static PurchasedProtection? ProtectionFor(StoreProduct product)
    {
        var offer = product.Protection;
        if (offer is not null) return offer.Enabled ? new("Bảo vệ thêm " + offer.Months + " tháng", offer.Months, offer.Price) : null;
        if (product.CategorySlug is not ("dien-thoai" or "laptop" or "tablet" or "tivi" or "man-hinh" or "dieu-hoa" or "tu-lanh" or "may-giat"))
            return null;
        return new("Bảo vệ thêm 12 tháng", 12, Math.Max(190_000, (int)Math.Floor(product.Price * .035 / 10_000 + .5) * 10_000));
    }

    public static string OpenMemberSession(CommerceData data, Customer customer)
    {
        var now = DateTimeOffset.UtcNow;
        data.MemberSessions.RemoveAll(item => item.ExpiresAt <= now);
        foreach (var existing in data.MemberSessions.Where(item => item.CustomerId == customer.Id).OrderByDescending(item => item.ExpiresAt).Skip(7).ToArray())
            data.MemberSessions.Remove(existing);
        var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(24));
        data.MemberSessions.Add(new(customer.Id, Hash(token), now.AddDays(7)));
        return token;
    }

    private static string ReferralCode(Customer customer) => "TE" + customer.Id[2..];
    public static string ResolveReferrer(CommerceData data, Customer buyer, string code)
    {
        if (code.Length == 0) return "";
        var member = data.Customers.Find(item => item.Registered && ReferralCode(item) == code.ToUpperInvariant())
            ?? throw new CommerceError("Mã giới thiệu chưa hợp lệ.", 409);
        if (member.Id == buyer.Id) throw new CommerceError("Hãy dùng mã giới thiệu của thành viên khác.", 409);
        if (data.Orders.Any(item => item.CustomerId == buyer.Id && item.Status != "cancelled"))
            throw new CommerceError("Mã giới thiệu áp dụng cho đơn đầu tiên.", 409);
        return member.Id;
    }

    public static void AwardPoints(CommerceData data, CommerceOrder order, DateTimeOffset now)
    {
        var policy = data.Loyalty;
        var points = Math.Max(0, order.Total - order.Fee) / policy.SpendPerPoint;
        var hasMember = data.Customers.Any(item => item.Id == order.CustomerId && item.Registered);
        if (hasMember && points > 0)
            data.LoyaltyAwards.Add(new(order.CustomerId, order.Code, points, "order", now, now.AddDays(policy.ExpiryDays)));
        if (order.Referrer.Length > 0 && policy.ReferralBonus > 0)
            data.LoyaltyAwards.Add(new(order.Referrer, order.Code, policy.ReferralBonus, "referral", now, now.AddDays(policy.ExpiryDays)));
    }

    public static object MemberDetails(CommerceData data, Customer customer)
    {
        var orders = data.Orders.Where(item => item.Status == "completed" && item.PaymentStatus != "refunded").ToArray();
        var completed = orders.Select(item => item.Code).ToHashSet();
        var spend = orders.Where(item => item.CustomerId == customer.Id).Sum(item => Math.Max(0, item.Total - item.Fee));
        var now = DateTimeOffset.UtcNow;
        var awards = data.LoyaltyAwards.Where(item => item.CustomerId == customer.Id && completed.Contains(item.Order)).OrderByDescending(item => item.At).ToArray();
        var active = awards.Where(item => item.ExpiresAt > now).ToArray();
        var policy = data.Loyalty;
        var (tier, next, minimum) = spend >= policy.Platinum ? ("Bạch kim", "", 0) : spend >= policy.Gold ? ("Vàng", "Bạch kim", policy.Platinum)
            : spend >= policy.Silver ? ("Bạc", "Vàng", policy.Gold) : ("Mới", "Bạc", policy.Silver);
        return new { points = active.Sum(item => item.Points), expiring = active.Where(item => item.ExpiresAt <= now.AddDays(30)).Sum(item => item.Points),
            tier, nextTier = next, toNextTier = Math.Max(0, minimum - spend), referralCode = ReferralCode(customer),
            referrals = orders.Count(item => item.Referrer == customer.Id), policy,
            history = awards.Take(100).Select(item => new { item.Order, item.Kind, item.Points, item.At, item.ExpiresAt }) };
    }

    public static bool UsableGift(DemoGift item) => item.Active && (!item.ExpiresAt.HasValue || item.ExpiresAt > DateTimeOffset.UtcNow);
    private static string GiftId(string code) => Hash(code)[..24];
    private static string MaskGift(string code) => "•••• " + code[^4..];
    public static void RecordGift(CommerceData data, string code, string kind, int amount, string reference)
        => data.GiftEntries.Insert(0, new(code, DateTimeOffset.UtcNow, kind, amount, reference));
    public static object GiftView(CommerceData data, DemoGift item) => new
    {
        id = GiftId(item.Code), code = MaskGift(item.Code), item.Balance, item.Active, item.ExpiresAt, item.CreatedAt, item.Initial,
        history = data.GiftEntries.Where(entry => entry.Code == item.Code).Take(60).Select(entry => new { entry.At, entry.Kind, entry.Amount, entry.Reference }),
    };

    private static (StoreProduct Target, StoreProduct Device, int Estimate) TradeQuote(CommerceData data, TradeInput body)
    {
        var target = data.Products.Find(item => item.Id == body.Product && item.Published && item.CategorySlug == "dien-thoai")
            ?? throw new CommerceError("Sản phẩm này chưa có chương trình thu cũ.");
        var device = data.Products.Find(item => item.Id == body.Device && item.Published && item.CategorySlug == target.CategorySlug)
            ?? throw new CommerceError("Chọn mẫu thiết bị cũ trong danh sách.");
        var age = body.Age switch { "recent" => .45, "used" => .28, "old" => .14, _ => throw new CommerceError("Chọn tuổi thiết bị.") };
        var quality = body.Condition switch { "good" => 1.0, "worn" => .65, "broken" => 0.0, _ => throw new CommerceError("Chọn tình trạng thiết bị.") };
        var estimate = (int)Math.Floor(Math.Min(target.Price * .50, device.Price * age * quality) / 10_000) * 10_000;
        return (target, device, estimate);
    }

    private static IResult CreateTrade(TradeInput body, CommerceStore store) => CommerceOperations.Result(() => store.Write(data =>
    {
        var name = Clean(body.Name);
        var email = Clean(body.Email).ToLowerInvariant();
        if (name.Length is < 2 or > 100 || email.Length is < 5 or > 254 || !MailAddress.TryCreate(email, out var address) || address.Address != email)
            throw new CommerceError("Nhập họ tên và email để theo dõi yêu cầu.");
        if (!Guid.TryParse(body.RequestId, out var id)) throw new CommerceError("Hãy mở lại biểu mẫu thu cũ.");
        var requestId = id.ToString("N");
        var old = data.TradeIns.Find(item => item.RequestId == requestId);
        if (old is not null)
        {
            if (old.Email != email) throw new CommerceError("Lần gửi này đã được sử dụng.", 409);
            return (object) new { old.Code, old.Estimate, old.Status, old.TrackingToken };
        }
        var quote = TradeQuote(data, body);
        if (quote.Estimate <= 0) throw new CommerceError("Tình trạng này chưa đủ điều kiện gửi yêu cầu.");
        var now = DateTimeOffset.UtcNow;
        var trade = new TradeIn(CommerceStore.NewCode("TH"), Convert.ToHexString(RandomNumberGenerator.GetBytes(16)), name, email,
            quote.Target.Name, quote.Device.Name, body.Age!, body.Condition!, quote.Estimate, null, "received", "", now, now, requestId);
        data.TradeIns.Insert(0, trade);
        return new { trade.Code, trade.Estimate, trade.Status, trade.TrackingToken };
    }));

    public static string[] TradeActions(string status) => status switch
    {
        "received" => ["checking", "declined"], "checking" => ["approved", "declined"], "approved" => ["closed"], _ => [],
    };
    public static object TradeView(TradeIn item) => new
    {
        item.Code, item.Name, item.Email, item.Target, item.Device, item.Age, item.Condition, item.Estimate,
        item.Offer, item.Status, item.Note, item.CreatedAt, item.UpdatedAt, allowed = TradeActions(item.Status),
    };
    private static IResult UpdateTrade(string code, TradeUpdate body, HttpContext context, CommerceStore store) => CommerceOperations.Result(() => store.Write(data =>
    {
        var actor = AdminApi.Require(data, context, "manager", "support");
        var index = data.TradeIns.FindIndex(item => item.Code == code);
        if (index < 0) throw new CommerceError("Không tìm thấy yêu cầu thu cũ.", 404);
        var trade = data.TradeIns[index];
        var status = Clean(body.Status);
        var note = Clean(body.Note);
        if (!TradeActions(trade.Status).Contains(status)) throw new CommerceError("Bước xử lý này đã thay đổi.", 409);
        if (note.Length > 500 || (status == "approved" && (body.Offer is null or < 10_000 or > 100_000_000)))
            throw new CommerceError("Kiểm tra lại giá thu cũ và ghi chú.");
        data.TradeIns[index] = trade with { Status = status, Note = note, Offer = status == "approved" ? body.Offer : trade.Offer, UpdatedAt = DateTimeOffset.UtcNow };
        CommerceStore.Record(data, actor.Email, "trade:" + status, code);
        return new { message = "Đã cập nhật yêu cầu thu cũ." };
    }));
}
