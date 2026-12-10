using System.Security.Cryptography;
using System.Text.Json;

static class CommerceOperations
{
    public static IResult Result(Func<object> operation)
    {
        try { return Results.Ok(operation()); }
        catch (CommerceError error) { return Results.Json(new { message = error.Message }, statusCode: error.Status); }
    }

    public static void MapStorefront(this WebApplication app)
    {
        var shop = app.MapGroup("/api/shop");
        shop.MapGet("/catalog", (CommerceStore store, TerusOperations operations) => store.Read(data => new
        {
            checkoutMode = operations.IsDemo ? "demo" : "cod",
            products = data.Products.Where(item => item.Published).ToArray(),
            promotions = data.Promotions.Where(item => item.Active).ToArray(),
            branches = store.Branches.Select(branch => RetailApi.BranchView(data, branch)).ToArray(),
            campaign = data.Campaign is { Active: true } campaign && campaign.EndsAt > DateTimeOffset.UtcNow ? campaign : null,
        }));
        shop.MapRetail();
        shop.MapGet("/orders/{code}", (string code, HttpContext context, CommerceStore store) =>
            Result(() => store.Read(data => Tracking(FindTracked(data, code, context)))));
        shop.MapPost("/orders/{code}/cancel", (string code, HttpContext context, CommerceStore store) =>
            Result(() => store.Write(data =>
            {
                var order = FindTracked(data, code, context);
                if (order.Status == "cancelled") return Tracking(order);
                if (!CanCancel(order)) throw new CommerceError("Đơn này đã qua bước có thể tự hủy.", 409);
                return Tracking(ChangeOrder(data, order, "cancelled", "Khách mua hàng"));
            })));
        shop.MapPost("/gifts", (GiftInput body, CommerceStore store, TerusOperations operations) => Result(() => store.Write(data =>
        {
            if (!operations.IsDemo) throw new CommerceError("Phát hành thẻ quà tặng chưa được bật.", 409);
            if (body.Amount is not (200_000 or 500_000 or 1_000_000)) throw new CommerceError("Hãy chọn mệnh giá thẻ demo hợp lệ.");
            var now = DateTimeOffset.UtcNow;
            var gift = new DemoGift("GC" + Convert.ToHexString(RandomNumberGenerator.GetBytes(8)), body.Amount, body.Amount, now, now.AddYears(1));
            data.Gifts.Add(gift);
            RetailApi.RecordGift(data, gift.Code, "issued", gift.Balance, "");
            return GiftResponse(gift);
        })));
        shop.MapGet("/gifts/{code}", (string code, CommerceStore store) => Result(() => store.Read(data =>
        {
            var gift = data.Gifts.Find(item => item.Code.Equals(code, StringComparison.OrdinalIgnoreCase))
                ?? throw new CommerceError("Không tìm thấy thẻ demo.", 404);
            return GiftResponse(gift);
        })));
    }

    private sealed record GiftInput(int Amount);
    private static object GiftResponse(DemoGift gift) => new { gift.Code, gift.Balance, gift.ExpiresAt, available = RetailApi.UsableGift(gift) };

    public static object AcceptForm(string action, string message, JsonElement input, CommerceStore store)
    {
        if (action is "login" or "register" or "verify")
        {
            var identity = DemoForms.Text(input, "identity");
            var name = DemoForms.Text(input, "name");
            return store.Write(data =>
            {
                var customer = SaveCustomer(data, name, identity.Contains('@') ? identity : "", identity.Contains('@') ? "" : identity, action != "register");
                return new { message, mode = "backend", memberToken = action == "register" ? null : RetailApi.OpenMemberSession(data, customer) };
            });
        }
        if (action == "support")
        {
            return store.Write(data =>
            {
                var code = CommerceStore.NewCode("HT");
                var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(16));
                data.Tickets.Insert(0, new(code, DemoForms.Text(input, "type"), DemoForms.Text(input, "order").ToUpperInvariant(),
                    DemoForms.Text(input, "message"), "open", DateTimeOffset.UtcNow, token));
                return new { message, mode = "backend", reference = code, trackingToken = token };
            });
        }
        if (action != "checkout") return new { message, mode = "backend" };

        return store.Write(data =>
        {
            var order = PlaceOrder(data, input, store.Branches);
            return new
            {
                message, mode = "backend", reference = order.Code, trackingToken = order.TrackingToken,
                total = order.Total, fee = order.Fee, reduction = order.Reduction,
                items = order.Items.Select(item => new { item.Id, item.Name, item.Color, item.Storage, item.Care, item.Qty, item.UnitPrice, item.Protection }).ToArray(),
            };
        });
    }

    private static Customer SaveCustomer(CommerceData data, string name, string email, string phone, bool registered)
    {
        var cleanEmail = email.ToLowerInvariant();
        var cleanPhone = new string(phone.Where(char.IsAsciiDigit).ToArray());
        var index = data.Customers.FindIndex(item => (cleanEmail.Length > 0 && item.Email == cleanEmail)
            || (cleanPhone.Length > 0 && new string(item.Phone.Where(char.IsAsciiDigit).ToArray()) == cleanPhone));
        if (index < 0)
        {
            var added = new Customer(CommerceStore.NewCode("KH"), name.Length > 0 ? name : "Khách TERUS", cleanEmail, phone, registered, DateTimeOffset.UtcNow);
            data.Customers.Add(added);
            return added;
        }
        var customer = data.Customers[index];
        var updated = customer with
        {
            Name = name.Length > 0 ? name : customer.Name,
            Email = cleanEmail.Length > 0 ? cleanEmail : customer.Email,
            Phone = phone.Length > 0 ? phone : customer.Phone,
            Registered = customer.Registered || registered,
        };
        data.Customers[index] = updated;
        return updated;
    }

    private static CommerceOrder PlaceOrder(CommerceData data, JsonElement input, IReadOnlyList<Branch> branches)
    {
        var email = DemoForms.Text(input, "email").ToLowerInvariant();
        var requestId = Guid.TryParse(DemoForms.Text(input, "requestId"), out var parsed) ? parsed.ToString("N") : "";
        var existing = requestId.Length > 0 ? data.Orders.Find(item => item.RequestId == requestId) : null;
        if (existing is not null)
        {
            if (existing.Email != email) throw new CommerceError("Lần gửi này đã được dùng.", 409);
            return existing;
        }
        var mode = DemoForms.Text(input, "mode");
        var postal = DemoForms.Text(input, "postal");
        var branch = branches.FirstOrDefault(item => item.Code == postal) ?? branches[0];
        var delivery = RetailApi.RuleFor(data, branch);
        if ((mode == "express" && (!delivery.Fast || postal != branch.Code)) || (mode == "pickup" && (!delivery.Pickup || postal != branch.Code)))
            throw new CommerceError("Cách nhận hàng này chưa có tại khu vực đã chọn.", 409);
        var payment = DemoForms.Text(input, "payment");
        var lines = new List<OrderItem>();
        foreach (var item in input.GetProperty("items").EnumerateArray())
        {
            var productId = DemoForms.Text(item, "id");
            var product = data.Products.Find(entry => entry.Id == productId && entry.Published)
                ?? throw new CommerceError("Một sản phẩm trong giỏ đã ngừng bán.", 409);
            if (mode == "express" && RetailApi.IsBulky(product))
                throw new CommerceError("Sản phẩm cồng kềnh cần giao tiêu chuẩn.", 409);
            var color = DemoForms.Text(item, "color");
            var storage = DemoForms.Text(item, "storage");
            if (color.Length == 0) color = product.Colors[0];
            if (storage.Length == 0) storage = product.Storage[0];
            if (!product.Colors.Contains(color) || !product.Storage.Contains(storage))
                throw new CommerceError("Phiên bản " + product.Name + " đã thay đổi. Hãy chọn lại trong giỏ.", 409);
            var stock = data.Inventory.Find(entry => entry.Branch == branch.Code && entry.ProductId == product.Id && entry.Color == color && entry.Storage == storage)
                ?? throw new CommerceError("Phiên bản " + product.Name + " chưa có tồn kho.", 409);
            var care = item.TryGetProperty("care", out var careJson) && careJson.ValueKind == JsonValueKind.True;
            var protection = care ? RetailApi.ProtectionFor(product) : null;
            if (care && protection is null) throw new CommerceError("Gói bảo vệ của " + product.Name + " đã thay đổi.", 409);
            var qty = item.GetProperty("qty").GetInt32();
            lines.Add(new(product.Id, product.Name, stock.Id, color, storage, care, qty, UnitPrice(product, storage) + (protection?.Price ?? 0), protection));
        }
        foreach (var group in lines.GroupBy(line => line.InventoryId))
        {
            var index = data.Inventory.FindIndex(item => item.Id == group.Key);
            var stock = data.Inventory[index];
            var qty = group.Sum(item => item.Qty);
            if (stock.OnHand - stock.Reserved < qty)
                throw new CommerceError("Chi nhánh " + branch.District + " thiếu tồn cho " + group.First().Name + ".", 409);
            data.Inventory[index] = stock with { Reserved = stock.Reserved + qty };
        }
        var subtotal = lines.Sum(item => (long)item.UnitPrice * item.Qty);
        var voucher = DemoForms.Text(input, "voucher").ToUpperInvariant();
        var promotion = data.Promotions.Find(item => item.Code == voucher && item.Active);
        var giftIndex = promotion is null ? data.Gifts.FindIndex(item => item.Code == voucher && item.Balance > 0 && RetailApi.UsableGift(item)) : -1;
        if (voucher.Length > 0 && promotion is null && giftIndex < 0) throw new CommerceError("Voucher hoặc thẻ quà tặng không còn khả dụng.", 409);
        if (promotion is not null && subtotal < promotion.Minimum) throw new CommerceError("Đơn hàng chưa đạt mức tối thiểu của voucher.", 409);
        var reduction = Math.Min(subtotal, promotion?.Reduction ?? (giftIndex >= 0 ? data.Gifts[giftIndex].Balance : 0));
        if (giftIndex >= 0) data.Gifts[giftIndex] = data.Gifts[giftIndex] with { Balance = data.Gifts[giftIndex].Balance - (int)reduction };
        var fee = mode == "express" ? delivery.ExpressFee : 0;
        var customer = SaveCustomer(data, DemoForms.Text(input, "name"), email, DemoForms.Text(input, "phone"), registered: false);
        var referrer = RetailApi.ResolveReferrer(data, customer, DemoForms.Text(input, "referral"));
        var now = DateTimeOffset.UtcNow;
        var address = mode == "pickup" ? "" : string.Join(", ", new[] { "address", "ward", "district", "city" }.Select(key => DemoForms.Text(input, key)).Where(value => value.Length > 0));
        var order = new CommerceOrder(CommerceStore.NewCode("TT"), customer.Id, customer.Name, email, customer.Phone, branch.Code, mode, address,
            DemoForms.Text(input, "note"), "placed", payment, payment == "cod" ? "unpaid" : "paid",
            subtotal + fee - reduction, fee, reduction, now, lines, [new("placed", now, "Khách mua hàng")],
            Convert.ToHexString(RandomNumberGenerator.GetBytes(16)), requestId, true, giftIndex >= 0 ? voucher : "", referrer);
        data.Orders.Insert(0, order);
        if (giftIndex >= 0) RetailApi.RecordGift(data, voucher, "spent", -(int)reduction, order.Code);
        return order;
    }

    private static int UnitPrice(StoreProduct product, string storage)
    {
        var premium = (product.Id, storage) switch
        {
            ("iphone-17-pro", "512GB") => 5_000_000,
            ("iphone-17-pro", "1TB") => 10_000_000,
            ("pixel-10", "256GB") => 2_000_000,
            ("laptop-neo", "32GB / 1TB") => 3_500_000,
            _ => 0,
        };
        return product.Price + premium;
    }

    private static CommerceOrder FindTracked(CommerceData data, string code, HttpContext context)
    {
        var header = context.Request.Headers.Authorization.ToString();
        var token = header.StartsWith("Bearer ", StringComparison.Ordinal) ? header[7..] : "";
        return data.Orders.Find(item => item.Code == code.ToUpperInvariant() && token.Length == 32 && item.TrackingToken == token)
            ?? throw new CommerceError("Không tìm thấy đơn trong phiên này.", 404);
    }

    private static object Tracking(CommerceOrder order) => new
    {
        order.Code, order.Status, order.PaymentStatus, canCancel = CanCancel(order), updatedAt = order.History.Last().At,
    };

    public static bool CanCancel(CommerceOrder order) => order.Status is "placed" or "preparing";
    public static void RestoreGift(CommerceData data, CommerceOrder order)
    {
        if (order.GiftCode.Length == 0) return;
        var index = data.Gifts.FindIndex(item => item.Code == order.GiftCode);
        if (index < 0) return;
        data.Gifts[index] = data.Gifts[index] with { Balance = data.Gifts[index].Balance + (int)order.Reduction };
        RetailApi.RecordGift(data, order.GiftCode, "restored", (int)order.Reduction, order.Code);
    }


    public static string[] AllowedTransitions(CommerceOrder order) => order.Status switch
    {
        "placed" => ["preparing", "cancelled"],
        "preparing" => order.Mode == "pickup" ? ["ready", "cancelled"] : ["shipping", "cancelled"],
        "ready" or "shipping" => ["completed"],
        _ => [],
    };

    public static CommerceOrder ChangeOrder(CommerceData data, CommerceOrder order, string status, string actor)
    {
        if (!AllowedTransitions(order).Contains(status)) throw new CommerceError("Bước xử lý này không còn khả dụng.", 409);
        var release = order.Held && status is "cancelled" or "completed" or "shipping";
        if (release)
        {
            foreach (var group in order.Items.GroupBy(line => line.InventoryId))
            {
                var index = data.Inventory.FindIndex(item => item.Id == group.Key);
                var quantity = group.Sum(item => item.Qty);
                var stock = data.Inventory[index];
                data.Inventory[index] = stock with
                {
                    Reserved = stock.Reserved - quantity,
                    OnHand = stock.OnHand - (status == "cancelled" ? 0 : quantity),
                };
            }
        }
        if (status == "cancelled") RestoreGift(data, order);
        var paymentStatus = (status, order.PaymentStatus) switch
        {
            ("cancelled", "paid") => "refund_pending",
            ("completed", "unpaid") => "paid",
            _ => order.PaymentStatus,
        };
        var changed = order with
        {
            Status = status, PaymentStatus = paymentStatus, Held = order.Held && !release,
            History = [.. order.History, new(status, DateTimeOffset.UtcNow, actor)],
        };
        data.Orders[data.Orders.IndexOf(order)] = changed;
        if (status == "completed") RetailApi.AwardPoints(data, changed, changed.History.Last().At);
        CommerceStore.Record(data, actor, "order:" + status, order.Code);
        return changed;
    }
}
