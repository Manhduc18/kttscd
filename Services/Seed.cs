using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using SoTaiSan.Models;

namespace SoTaiSan.Services;

public static class Seed
{
    public static async Task Initialize(IServiceProvider services, IHostEnvironment environment, IConfiguration config)
    {
        var db = services.GetRequiredService<AssetDb>();
        await db.Database.EnsureCreatedAsync();
        await UpgradeSchema(db);
        if (!await db.Departments.AnyAsync())
        {
            db.Departments.AddRange(
                new Department { Code = "HC", Name = "Hành chính" },
                new Department { Code = "KT", Name = "Kế toán" },
                new Department { Code = "VH", Name = "Vận hành" },
                new Department { Code = "CN", Name = "Công nghệ thông tin" });
        }
        if (!await db.Categories.AnyAsync())
        {
            db.Categories.AddRange(
                new AssetCategory { Code = "IT", Name = "Thiết bị công nghệ", Months = 36 },
                new AssetCategory { Code = "VP", Name = "Thiết bị văn phòng", Months = 60 },
                new AssetCategory { Code = "PT", Name = "Phương tiện vận tải", Months = 96 },
                new AssetCategory { Code = "MM", Name = "Máy móc thiết bị", Months = 84 });
        }
        var demo = environment.IsDevelopment() && config.GetValue<bool>("Demo:Enabled");
        var hasher = services.GetRequiredService<PasswordHasher<StaffAccount>>();
        if (demo)
        {
            foreach (var role in Roles.All)
            {
                var username = DemoUsername(role);
                if (await db.Accounts.AnyAsync(x => x.Username == username))
                    continue;
                var account = new StaffAccount
                {
                    Username = username, DisplayName = Roles.Label(role) + " mẫu", Role = role
                };
                account.PasswordHash = hasher.HashPassword(account, Guid.NewGuid().ToString("N"));
                db.Accounts.Add(account);
            }
        }
        else if (!await db.Accounts.AnyAsync())
        {
            var username = config["Setup:AdminUser"]?.Trim().ToLowerInvariant();
            var password = config["Setup:AdminPassword"];
            if (string.IsNullOrWhiteSpace(username) || username.Length > 60 ||
                password is null || password.Length is < 10 or > 128)
                throw new InvalidOperationException("Cấu hình Setup:AdminUser và Setup:AdminPassword (10–128 ký tự) cho lần khởi tạo.");
            var account = new StaffAccount { Username = username, DisplayName = "Quản trị viên", Role = Roles.Admin };
            account.PasswordHash = hasher.HashPassword(account, password);
            db.Accounts.Add(account);
        }
        await db.SaveChangesAsync();
        if (!demo || await db.Assets.AnyAsync())
            return;

        var ledger = services.GetRequiredService<Ledger>();
        var departments = await db.Departments.ToDictionaryAsync(x => x.Code, x => x.Id);
        var categories = await db.Categories.ToDictionaryAsync(x => x.Code);
        var month = Ui.Month(Ui.Today);
        var sample = new (string Name, string Category, string Department, long Cost, int Offset, int Day)[]
        {
            ("Máy chủ Dell PowerEdge", "IT", "CN", 220000000, -6, 1),
            ("Xe tải Isuzu QKR", "PT", "VH", 685000000, -6, 5),
            ("Máy in Canon imageRUNNER", "VP", "HC", 48000000, -5, 3),
            ("Máy phát điện công nghiệp", "MM", "VH", 318000000, -5, 8),
            ("Máy trạm HP Z4 G5", "IT", "CN", 78000000, -4, 3),
            ("Xe nâng điện Toyota", "MM", "VH", 422000000, -4, 11),
            ("Hệ thống camera Hikvision", "IT", "CN", 62000000, -3, 2),
            ("Bộ nội thất phòng họp", "VP", "HC", 85000000, -3, 12),
            ("Thiết bị lưu trữ Synology", "IT", "CN", 128000000, -2, 10),
            ("Máy chấm công nhận diện", "VP", "HC", 33000000, -2, 12),
            ("Máy photocopy Ricoh", "VP", "KT", 65000000, -1, 1),
            ("Bộ chuyển mạch Cisco", "IT", "CN", 94000000, 0, 1)
        };
        var ids = new List<int>();
        for (var index = 0; index < sample.Length; index++)
        {
            var entry = sample[index];
            ids.Add(await ledger.Increase(new IncreaseInput
            {
                Code = $"TS-{index + 1:000}", Name = entry.Name, DepartmentId = departments[entry.Department],
                CategoryId = categories[entry.Category].Id, UsefulMonths = categories[entry.Category].Months,
                Cost = entry.Cost, Date = month.AddMonths(entry.Offset).AddDays(entry.Day - 1),
                Document = $"GT-{index + 1:000}", Note = "Dữ liệu minh họa"
            }, "Hệ thống"));
        }
        var earlyTransfer = month.AddMonths(-1).AddDays(14);
        await ledger.Move(new MovementInput
        {
            AssetId = ids[2], Kind = MovementKind.Transfer, Date = earlyTransfer,
            ToDepartmentId = departments["KT"], Document = "DC-001", Note = "Bổ sung thiết bị cho phòng kế toán"
        }, "Hệ thống");
        await ledger.Move(new MovementInput
        {
            AssetId = ids[9], Kind = MovementKind.Liquidation, Date = month,
            Proceeds = 10000000, Document = "TL-001", Note = "Thay thế thiết bị chấm công"
        }, "Hệ thống");
        await ledger.Move(new MovementInput
        {
            AssetId = ids[7], Kind = MovementKind.Decrease, Date = month,
            Document = "GG-001", Note = "Bàn giao cho đơn vị trực thuộc"
        }, "Hệ thống");
        for (var period = month.AddMonths(-6); period < month; period = period.AddMonths(1))
            await ledger.PostPeriod(period, "Hệ thống");
    }

    public static string DemoUsername(string role) => "demo." + role.ToLowerInvariant();

    private static async Task UpgradeSchema(AssetDb db)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();
        await db.Database.ExecuteSqlRawAsync("""
            DECLARE @result int;
            EXEC @result = sp_getapplock @Resource = 'SoTaiSan.Schema', @LockMode = 'Exclusive',
                @LockOwner = 'Transaction', @LockTimeout = 10000;
            IF @result < 0 THROW 51002, 'Schema update is busy', 1;

            IF COL_LENGTH('dbo.Assets', 'Origin') IS NULL
                ALTER TABLE dbo.Assets ADD Origin nvarchar(max) NOT NULL CONSTRAINT DF_Assets_Origin DEFAULT '';
            IF COL_LENGTH('dbo.Assets', 'InServiceDate') IS NULL
                ALTER TABLE dbo.Assets ADD InServiceDate date NULL;
            IF COL_LENGTH('dbo.Assets', 'Voided') IS NULL
            BEGIN
                ALTER TABLE dbo.Assets ADD Voided bit NOT NULL CONSTRAINT DF_Assets_Voided DEFAULT 0;
                DROP INDEX IX_Assets_Code ON dbo.Assets;
                EXEC('CREATE UNIQUE INDEX IX_Assets_Code ON dbo.Assets(Code) WHERE Voided = 0');
            END;
            IF COL_LENGTH('dbo.Movements', 'DocumentDate') IS NULL
                ALTER TABLE dbo.Movements ADD DocumentDate date NULL;
            IF OBJECT_ID('dbo.MovementVoids', 'U') IS NULL
                CREATE TABLE dbo.MovementVoids (
                    MovementId int NOT NULL PRIMARY KEY REFERENCES dbo.Movements(Id) ON DELETE CASCADE,
                    Reason nvarchar(max) NOT NULL, Operator nvarchar(max) NOT NULL, CreatedUtc datetime2 NOT NULL);
            IF OBJECT_ID('dbo.PeriodReopenings', 'U') IS NULL
                CREATE TABLE dbo.PeriodReopenings (
                    Id int IDENTITY PRIMARY KEY, Month date NOT NULL, CreatedUtc datetime2 NOT NULL,
                    Operator nvarchar(max) NOT NULL, Reason nvarchar(max) NOT NULL, Snapshot nvarchar(max) NOT NULL);
            """);
        await transaction.CommitAsync();
    }
}
