sealed record StoreProduct(string Id, string Name, string Category, string CategorySlug, int Price, int OldPrice, double Rating,
    int Reviews, bool Hot, string Image, string[] Colors, string[] Storage, string Short, Dictionary<string, string> Specs,
    string[][]? DescriptionDetails = null)
{
    public bool Published { get; init; } = true;
    public ProtectionOffer? Protection { get; init; }
    public string[]? Bundle { get; init; }
    public ProductPhoto[]? Gallery { get; init; }
}

sealed record ProductPhoto(string Src, string Label);
sealed record ProtectionOffer(bool Enabled, int Months, int Price);
sealed record PurchasedProtection(string Label, int Months, int Price);
sealed record Branch(string Code, string City, string District, string Store, bool Fast);
sealed record DeliveryRule(bool Pickup, bool Fast, int ExpressFee, string StandardEta, string ExpressEta, string PickupEta);
sealed record StoreSeed(StoreProduct[] Products, Branch[] Branches);
sealed record InventoryItem(string Id, string Branch, string ProductId, string Color, string Storage, int OnHand, int Reserved);
sealed record OrderItem(string Id, string Name, string InventoryId, string Color, string Storage, bool Care, int Qty, int UnitPrice, PurchasedProtection? Protection = null);
sealed record OrderEvent(string Status, DateTimeOffset At, string Actor);
sealed record CommerceOrder(string Code, string CustomerId, string Name, string Email, string Phone, string Branch,
    string Mode, string Address, string Note, string Status, string Payment, string PaymentStatus,
    long Total, int Fee, long Reduction, DateTimeOffset CreatedAt, List<OrderItem> Items, List<OrderEvent> History,
    string TrackingToken, string RequestId, bool Held, string GiftCode = "", string Referrer = "");
sealed record Customer(string Id, string Name, string Email, string Phone, bool Registered, DateTimeOffset CreatedAt);
sealed record Ticket(string Code, string Type, string Order, string Message, string Status, DateTimeOffset CreatedAt, string TrackingToken = "");
sealed record Promotion(string Code, string Name, int Reduction, int Minimum, bool Active);
sealed record SaleCampaign(string Title, DateTimeOffset EndsAt, string[] Products, bool Active);
sealed record DemoGift(string Code, int Balance, int Initial = 0, DateTimeOffset? CreatedAt = null, DateTimeOffset? ExpiresAt = null, bool Active = true);
sealed record GiftEntry(string Code, DateTimeOffset At, string Kind, int Amount, string Reference);
sealed record MemberSession(string CustomerId, string Hash, DateTimeOffset ExpiresAt);
sealed record LoyaltyPolicy(int SpendPerPoint, int ReferralBonus, int ExpiryDays, int Silver, int Gold, int Platinum);
sealed record LoyaltyAward(string CustomerId, string Order, long Points, string Kind, DateTimeOffset At, DateTimeOffset ExpiresAt);
sealed record TradeIn(string Code, string TrackingToken, string Name, string Email, string Target, string Device, string Age, string Condition,
    int Estimate, int? Offer, string Status, string Note, DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt, string RequestId);
sealed record StaffMember(string Email, string Name, string Role, string? Branch, bool Active);
sealed record StaffEvent(DateTimeOffset At, string Actor, string Action, string Reference);

sealed class CommerceData
{
    public List<StoreProduct> Products { get; init; } = [];
    public List<InventoryItem> Inventory { get; init; } = [];
    public List<CommerceOrder> Orders { get; init; } = [];
    public List<Customer> Customers { get; init; } = [];
    public List<Ticket> Tickets { get; init; } = [];
    public List<Promotion> Promotions { get; init; } = [];
    public SaleCampaign? Campaign { get; set; }
    public List<DemoGift> Gifts { get; init; } = [];
    public List<GiftEntry> GiftEntries { get; init; } = [];
    public List<MemberSession> MemberSessions { get; init; } = [];
    public List<LoyaltyAward> LoyaltyAwards { get; init; } = [];
    public LoyaltyPolicy Loyalty { get; set; } = new(10_000, 200, 365, 500_000, 5_000_000, 20_000_000);
    public Dictionary<string, DeliveryRule> Delivery { get; init; } = [];
    public List<TradeIn> TradeIns { get; init; } = [];
    public List<StaffMember> Staff { get; init; } = [];
    public List<StaffEvent> Audit { get; init; } = [];
}

sealed class CommerceError(string message, int status = 400) : Exception(message)
{
    public int Status { get; } = status;
}
