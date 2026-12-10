using Microsoft.AspNetCore.Identity;

sealed class TerusOperations
{
    private readonly Dictionary<string, StaffAccount> accounts = new(StringComparer.OrdinalIgnoreCase);
    private readonly PasswordHasher<StaffAccount> hasher = new();
    public bool IsDemo { get; }
    public IReadOnlyList<Branch> Branches { get; }
    public IEnumerable<StaffMember> InitialStaff => accounts.Values.Select(account =>
        new StaffMember(account.Email, account.Name, account.Role, account.Branch, true));

    public TerusOperations(IConfiguration configuration, IWebHostEnvironment environment)
    {
        IsDemo = environment.IsDevelopment();
        Branches = configuration.GetSection("TerusBranches").Get<Branch[]>() ?? [];
        if (IsDemo) return;

        var codes = Branches.Select(branch => branch.Code).ToHashSet(StringComparer.Ordinal);
        if (codes.Count == 0 || codes.Count != Branches.Count ||
            Branches.Any(branch => new[] { branch.Code, branch.City, branch.District, branch.Store }.Any(string.IsNullOrWhiteSpace)))
            throw new InvalidOperationException("Configure TerusBranches for the production store.");

        foreach (var account in configuration.GetSection("TerusStaff").Get<StaffAccount[]>() ?? [])
        {
            account.Email = account.Email.Trim().ToLowerInvariant();
            if (string.IsNullOrWhiteSpace(account.Email) || string.IsNullOrWhiteSpace(account.Name) ||
                string.IsNullOrWhiteSpace(account.PasswordHash) ||
                account.Role is not ("manager" or "warehouse" or "support" or "catalog" or "finance") ||
                (account.Branch is not null && !codes.Contains(account.Branch)) || !accounts.TryAdd(account.Email, account))
                throw new InvalidOperationException("Invalid or duplicate TerusStaff account configuration.");
        }
        if (!accounts.Values.Any(account => account.Role == "manager"))
            throw new InvalidOperationException("Configure at least one TerusStaff manager for the production store.");
    }

    public bool Verify(string email, string password)
    {
        if (!accounts.TryGetValue(email, out var account)) return false;
        try { return hasher.VerifyHashedPassword(account, account.PasswordHash, password) != PasswordVerificationResult.Failed; }
        catch (FormatException) { return false; }
    }

    private sealed class StaffAccount
    {
        public StaffAccount() { }

        public string Email { get; set; } = "";
        public string Name { get; set; } = "";
        public string Role { get; set; } = "";
        public string PasswordHash { get; set; } = "";
        public string? Branch { get; set; }
    }
}
