using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.Data.Sqlite;

sealed class CommerceStore
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private readonly string connectionString;
    public IReadOnlyList<StoreProduct> SeedProducts { get; }
    public IReadOnlyList<Branch> Branches { get; }

    public CommerceStore(string directory, TerusOperations operations)
    {
        using var seed = typeof(CommerceStore).Assembly.GetManifestResourceStream("CommerceSeed.json")
            ?? throw new InvalidOperationException("Missing demo commerce seed.");
        var catalog = JsonSerializer.Deserialize<StoreSeed>(seed, Json)
            ?? throw new InvalidOperationException("Invalid demo commerce seed.");
        SeedProducts = catalog.Products;
        Branches = operations.IsDemo ? catalog.Branches : operations.Branches;
        connectionString = new SqliteConnectionStringBuilder
        {
            DataSource = Path.Combine(directory, operations.IsDemo ? "commerce-demo.db" : "commerce.db"),
            DefaultTimeout = 30
        }.ToString();
        using var db = Open();
        using var setup = db.CreateCommand();
        setup.CommandText = "PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS commerce_state (id INTEGER PRIMARY KEY CHECK(id=1), json TEXT NOT NULL);";
        setup.ExecuteNonQuery();
        using var transaction = db.BeginTransaction(deferred: false);
        using var command = db.CreateCommand();
        command.Transaction = transaction;
        command.CommandText = "SELECT COUNT(*) FROM commerce_state WHERE id=1";
        if ((long)command.ExecuteScalar()! == 0)
        {
            var previous = Path.Combine(directory, "admin-commerce-v1.json");
            var initial = !operations.IsDemo ? new CommerceData { Staff = operations.InitialStaff.ToList() } :
                File.Exists(previous) ? Deserialize(File.ReadAllText(previous)) : CreateDemo();
            command.CommandText = "INSERT INTO commerce_state (id,json) VALUES (1,$json)";
            command.Parameters.AddWithValue("$json", JsonSerializer.Serialize(initial, Json));
            command.ExecuteNonQuery();
        }
        transaction.Commit();
    }

    public T Read<T>(Func<CommerceData, T> read)
    {
        using var db = Open();
        using var command = db.CreateCommand();
        command.CommandText = "SELECT json FROM commerce_state WHERE id=1";
        return read(Deserialize((string)command.ExecuteScalar()!));
    }

    public T Write<T>(Func<CommerceData, T> update)
    {
        using var db = Open();
        using var transaction = db.BeginTransaction(deferred: false);
        using var command = db.CreateCommand();
        command.Transaction = transaction;
        command.CommandText = "SELECT json FROM commerce_state WHERE id=1";
        var data = Deserialize((string)command.ExecuteScalar()!);
        var result = update(data);
        command.CommandText = "UPDATE commerce_state SET json=$json WHERE id=1";
        command.Parameters.AddWithValue("$json", JsonSerializer.Serialize(data, Json));
        command.ExecuteNonQuery();
        transaction.Commit();
        return result;
    }

    private SqliteConnection Open()
    {
        var db = new SqliteConnection(connectionString);
        db.Open();
        return db;
    }

    private static CommerceData Deserialize(string json) =>
        JsonSerializer.Deserialize<CommerceData>(json, Json)
        ?? throw new InvalidDataException("Could not read the commerce data.");

    private CommerceData CreateDemo()
    {
        var now = DateTimeOffset.UtcNow;
        var data = new CommerceData
        {
            Products = [.. SeedProducts],
            Promotions =
            [
                new("S25", "Ưu đãi S25", 100_000, 0, true),
                new("T49", "Ưu đãi T49", 150_000, 0, true),
                new("T99", "Ưu đãi T99", 200_000, 0, true),
                new("TERUS25", "Ưu đãi thành viên", 250_000, 0, true),
                new("CUAHANG", "Nhận tại cửa hàng", 75_000, 1_000_000, false),
            ],
            Staff =
            [
                new("admin@terus.test", "Quản lý TERUS", "manager", null, true),
                new("kho@terus.test", "Kho Tân Phú", "warehouse", "70000", true),
                new("cskh@terus.test", "CSKH TERUS", "support", null, true),
                new("catalog@terus.test", "Quản lý danh mục", "catalog", null, true),
                new("taichinh@terus.test", "Tài chính TERUS", "finance", null, true),
            ],
        };
        foreach (var product in data.Products) EnsureInventory(data, product, initial: true);
        string[] people = ["Minh An", "Gia Hân", "Đức Minh", "Thanh Vy", "Ngọc Linh", "Quang Khải", "Khánh Nam", "Hà Phương"];
        string[] products = ["iphone-16", "mecha-neo", "laptop-neo", "tablet-standard", "pixel-10", "apple-usbc-20w", "watch-loop", "headphone-wave"];
        string[] statuses = ["placed", "preparing", "ready", "shipping", "completed", "cancelled", "placed", "preparing"];
        for (var index = 0; index < people.Length; index++)
        {
            var created = now.AddMinutes(-15 - index * 47);
            var email = "khach" + (index + 1) + "@example.test";
            var phone = "09000000" + (10 + index);
            var customer = new Customer("KH" + (1001 + index), people[index], email, phone, index % 3 != 0, created.AddDays(-5));
            data.Customers.Add(customer);
            var product = data.Products.First(item => item.Id == products[index]);
            var branch = Branches[index % Branches.Count].Code;
            var stock = data.Inventory.FindIndex(item => item.Branch == branch && item.ProductId == product.Id);
            var line = data.Inventory[stock];
            var status = statuses[index];
            var held = status is "placed" or "preparing" or "ready";
            if (held) data.Inventory[stock] = line with { Reserved = 1, OnHand = Math.Max(line.OnHand, 1) };
            var pickup = index is 0 or 2 or 6;
            var payment = index % 2 == 0 ? "cod" : "online";
            var payStatus = status == "cancelled" && payment == "online" ? "refund_pending" : payment == "online" || status == "completed" ? "paid" : "unpaid";
            var code = "TT4" + (26021 + index);
            var history = new List<OrderEvent> { new("placed", created, "Khách mua hàng") };
            if (status != "placed") history.Add(new(status, created.AddMinutes(8), "Vận hành demo"));
            data.Orders.Add(new(code, customer.Id, customer.Name, email, phone, branch, pickup ? "pickup" : "standard",
                pickup ? "" : "Địa chỉ nhận hàng mẫu", "", status, payment, payStatus, product.Price, 0, 0, created,
                [new(product.Id, product.Name, line.Id, line.Color, line.Storage, false, 1, product.Price)], history, "", "", held));
        }
        data.Tickets.AddRange([
            new("HT26021", "Đơn hàng", "TT426021", "Khách muốn xác nhận giờ có thể đến lấy đơn tại cửa hàng.", "open", now.AddHours(-1)),
            new("HT26022", "Đổi trả", "TT426025", "Khách gửi yêu cầu kiểm tra sản phẩm khi nhận.", "working", now.AddHours(-3)),
            new("HT26023", "Bảo hành", "", "Khách cần hướng dẫn kiểm tra gói bảo vệ.", "resolved", now.AddDays(-1)),
        ]);
        return data;
    }

    public void EnsureInventory(CommerceData data, StoreProduct product, bool initial = false)
    {
        foreach (var branch in Branches)
        foreach (var color in product.Colors)
        foreach (var storage in product.Storage)
        {
            if (data.Inventory.Any(item => item.Branch == branch.Code && item.ProductId == product.Id && item.Color == color && item.Storage == storage)) continue;
            var seed = data.Inventory.Count;
            var quantity = initial ? seed % 13 == 0 ? 2 : 8 + seed % 17 : 0;
            data.Inventory.Add(new("SKU" + (seed + 1001), branch.Code, product.Id, color, storage, quantity, 0));
        }
    }

    public static string NewCode(string prefix) => prefix + Convert.ToHexString(RandomNumberGenerator.GetBytes(4));
    public static void Record(CommerceData data, string actor, string action, string reference) =>
        data.Audit.Insert(0, new(DateTimeOffset.UtcNow, actor, action, reference));
}
