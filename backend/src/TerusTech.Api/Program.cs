using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.DataProtection;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("sign-in", context => System.Threading.RateLimiting.RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "local",
        _ => new System.Threading.RateLimiting.FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromMinutes(1) }));
});
builder.Services.AddProblemDetails();
builder.Services.ConfigureHttpJsonOptions(options => options.SerializerOptions.MaxDepth = 32);
builder.ConfigureAdmin();
var dataDirectory = builder.Configuration["TERUS_DATA_DIR"] ?? Path.Combine(builder.Environment.ContentRootPath, ".data");
Directory.CreateDirectory(dataDirectory);
SQLitePCL.Batteries_V2.Init();
var operations = new TerusOperations(builder.Configuration, builder.Environment);
builder.Services.AddSingleton(operations);
builder.Services.AddDataProtection().SetApplicationName("TerusTech")
    .PersistKeysToFileSystem(Directory.CreateDirectory(Path.Combine(dataDirectory, "keys")));
builder.Services.AddSingleton(new CommerceStore(dataDirectory, operations));
builder.WebHost.ConfigureKestrel(options =>
{
    options.AddServerHeader = false;
    options.Limits.MaxRequestBodySize = 10_000_000;
});
var app = builder.Build();
app.Use(async (context, next) =>
{
    context.Response.OnStarting(() =>
    {
        context.Response.Headers["X-Content-Type-Options"] = "nosniff";
        if (context.Request.Path.StartsWithSegments("/api") || context.Request.Path.StartsWithSegments("/internal"))
            context.Response.Headers.CacheControl = "no-store";
        return Task.CompletedTask;
    });
    await next();
});
app.UseExceptionHandler();
app.UseRouting();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/health", (CommerceStore store) => store.Read(_ =>
    Results.Ok(new { status = "ok", mode = operations.IsDemo ? "demo" : "cod" })));
app.MapPost("/api/forms/{action}", IResult (string action, JsonElement input, CommerceStore store) =>
{
    if (!DemoForms.Messages.TryGetValue(action, out var message))
        return Results.NotFound(new { message = "Không tìm thấy biểu mẫu." });
    if (input.ValueKind != JsonValueKind.Object)
        return Results.BadRequest(new { message = "Dữ liệu biểu mẫu không hợp lệ." });
    var error = DemoForms.Validate(action, input);
    if (error is not null)
        return Results.BadRequest(new { message = error });
    if (!operations.IsDemo)
    {
        if (action is not ("checkout" or "support"))
            return Results.BadRequest(new { message = "Tính năng này chưa được bật cho cửa hàng." });
        if (action == "checkout" && DemoForms.Text(input, "payment") != "cod")
            return Results.BadRequest(new { message = "Cửa hàng chỉ nhận thanh toán khi giao hàng." });
        message = action == "checkout" ? "Đã đặt đơn thanh toán khi nhận hàng." : "Đã ghi nhận yêu cầu hỗ trợ.";
    }

    return CommerceOperations.Result(() => CommerceOperations.AcceptForm(action, message, input, store));
}).RequireRateLimiting("sign-in");
app.MapStorefront();
app.MapAdmin();
app.Run();

static partial class DemoForms
{
    public static readonly Dictionary<string, string> Messages = new(StringComparer.Ordinal)
    {
        ["login"] = "Đã đăng nhập tài khoản demo.",
        ["register"] = "Nhập mã OTP demo để tiếp tục.",
        ["forgot"] = "Nhập mã OTP demo để khôi phục quyền truy cập.",
        ["verify"] = "Đã xác thực mã OTP demo.",
        ["newsletter"] = "Đã ghi nhận đăng ký nhận tin demo.",
        ["support"] = "Đã ghi nhận yêu cầu hỗ trợ.",
        ["review"] = "Đã lưu đánh giá demo.",
        ["checkout"] = "Đã đặt đơn demo.",
    };

    [GeneratedRegex(@"^[^\s@]+@[^\s@]+\.[^\s@]+$")]
    private static partial Regex Email();
    [GeneratedRegex(@"^[+0-9][0-9\s().-]{8,15}$")]
    private static partial Regex Phone();
    [GeneratedRegex(@"^[a-z0-9-]{1,50}$")]
    private static partial Regex Slug();

    public static string Text(JsonElement input, string key, bool trim = true)
    {
        if (input.ValueKind != JsonValueKind.Object || !input.TryGetProperty(key, out var field) || field.ValueKind != JsonValueKind.String)
            return "";
        var value = field.GetString()!;
        return trim ? value.Trim() : value;
    }

    private static bool HasInteger(JsonElement input, string key, int min, int max) =>
        input.ValueKind == JsonValueKind.Object && input.TryGetProperty(key, out var number) &&
        number.ValueKind == JsonValueKind.Number && number.TryGetInt32(out var value) && value >= min && value <= max;

    private static bool Sized(string value, int min, int max) => value.Length >= min && value.Length <= max;

    public static string? Validate(string action, JsonElement input)
    {
        var email = Text(input, "email");
        var name = Text(input, "name");
        var identity = Text(input, "identity");
        if (action is "login" or "register" or "forgot" or "verify")
            if (!(Sized(identity, 5, 254) && Email().IsMatch(identity)) && !(Phone().IsMatch(identity) && identity.Count(char.IsAsciiDigit) >= 9))
                return "Email hoặc số điện thoại chưa đúng định dạng.";
        if (action is "newsletter" or "checkout")
            if (!Sized(email, 5, 254) || !Email().IsMatch(email)) return "Email chưa đúng định dạng.";
        if (action is "login" or "register")
            if (!Sized(Text(input, "password", false), 6, 128)) return "Mật khẩu phải có từ 6 đến 128 ký tự.";
        if (action is "register" or "review" or "checkout")
            if (!Sized(name, 2, action == "review" ? 40 : 100)) return "Vui lòng nhập họ tên hợp lệ.";
        if (action == "verify" && Text(input, "code") != "123456") return "Mã OTP demo chưa đúng.";
        if (action == "support" && (Text(input, "type") is not ("Tư vấn mua hàng" or "Đơn hàng" or "Đổi trả" or "Bảo hành") ||
            !Sized(Text(input, "message"), 10, 600) || Text(input, "order").Length > 24))
            return "Vui lòng chọn loại yêu cầu và nhập nội dung từ 10 đến 600 ký tự.";
        if (action == "review" && (!Slug().IsMatch(Text(input, "product")) || !HasInteger(input, "rating", 1, 5) || !Sized(Text(input, "text"), 5, 400)))
            return "Vui lòng chọn số sao và nhập đánh giá từ 5 đến 400 ký tự.";
        return action == "checkout" ? CheckoutError(input) : null;
    }

    private static string? CheckoutError(JsonElement input)
    {
        var phone = Text(input, "phone");
        if (!Phone().IsMatch(phone) || phone.Count(char.IsAsciiDigit) < 9) return "Số điện thoại chưa đúng định dạng.";
        var mode = Text(input, "mode");
        var postal = Text(input, "postal");
        if (mode is not ("standard" or "pickup" or "express") || Text(input, "payment") is not ("cod" or "online" or "installment"))
            return "Vui lòng chọn cách nhận hàng và thanh toán.";
        if (mode != "pickup" && (!Sized(Text(input, "city"), 2, 80) || !Sized(Text(input, "address"), 5, 200)))
            return "Vui lòng nhập thành phố và địa chỉ giao hàng.";
        if (!input.TryGetProperty("items", out var items) || items.ValueKind != JsonValueKind.Array || items.GetArrayLength() is < 1 or > 150 ||
            items.EnumerateArray().Any(item => !Slug().IsMatch(Text(item, "id")) || !HasInteger(item, "qty", 1, 99)))
            return "Giỏ hàng có sản phẩm hoặc số lượng không hợp lệ.";
        if ((mode is "express" or "pickup") && (postal.Length != 5 || !postal.All(char.IsAsciiDigit)))
            return "Hình thức nhận hàng chưa khả dụng tại khu vực đã chọn.";
        return null;
    }
}
