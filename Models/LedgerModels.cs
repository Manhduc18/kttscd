using Microsoft.EntityFrameworkCore;

namespace SoTaiSan.Models;

public enum MovementKind { Increase, Transfer, Decrease, Liquidation }

public static class Roles
{
    public const string Admin = "Admin";
    public const string Accountant = "Accountant";
    public const string Viewer = "Viewer";
    public const string Writers = Admin + "," + Accountant;
    public static readonly string[] All = [Admin, Accountant, Viewer];
    public static string Label(string role) => role switch
    {
        Admin => "Quản trị viên", Accountant => "Kế toán", _ => "Người xem"
    };
}

public class Department
{
    public int Id { get; set; }
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
}

public class AssetCategory
{
    public int Id { get; set; }
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public int Months { get; set; }
}

public class Asset
{
    public int Id { get; set; }
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public string Origin { get; set; } = "";
    public bool Voided { get; set; }
    public int CategoryId { get; set; }
    public AssetCategory Category { get; set; } = null!;
    public DateOnly StartDate { get; set; }
    public DateOnly? InServiceDate { get; set; }
    public DateOnly? EndDate { get; set; }
    public decimal Cost { get; set; }
    public decimal Residual { get; set; }
    public int UsefulMonths { get; set; }
    public int DepartmentId { get; set; }
    public Department Department { get; set; } = null!;
    public List<Movement> Movements { get; set; } = [];
    public List<Allocation> Allocations { get; set; } = [];
}

public class Movement
{
    public int Id { get; set; }
    public int AssetId { get; set; }
    public Asset Asset { get; set; } = null!;
    public DateOnly Date { get; set; }
    public MovementKind Kind { get; set; }
    public int? FromDepartmentId { get; set; }
    public Department? FromDepartment { get; set; }
    public int? ToDepartmentId { get; set; }
    public Department? ToDepartment { get; set; }
    public string Document { get; set; } = "";
    public DateOnly? DocumentDate { get; set; }
    public string Note { get; set; } = "";
    public decimal Proceeds { get; set; }
    public string Operator { get; set; } = "";
    public Guid RequestId { get; set; } = Guid.NewGuid();
    public MovementVoid? Void { get; set; }
}

public class MovementVoid
{
    public int MovementId { get; set; }
    public string Reason { get; set; } = "";
    public string Operator { get; set; } = "";
    public DateTime CreatedUtc { get; set; }
}

public class PeriodReopening
{
    public int Id { get; set; }
    public DateOnly Month { get; set; }
    public DateTime CreatedUtc { get; set; }
    public string Operator { get; set; } = "";
    public string Reason { get; set; } = "";
    public string Snapshot { get; set; } = "";
}

public class DepreciationPeriod
{
    public DateOnly Month { get; set; }
    public DateTime PostedUtc { get; set; }
    public string Operator { get; set; } = "";
}

public class Allocation
{
    public int Id { get; set; }
    public int AssetId { get; set; }
    public Asset Asset { get; set; } = null!;
    public DateOnly Month { get; set; }
    public DepreciationPeriod Period { get; set; } = null!;
    public int DepartmentId { get; set; }
    public Department Department { get; set; } = null!;
    public decimal Amount { get; set; }
}

public class StaffAccount
{
    public int Id { get; set; }
    public string Username { get; set; } = "";
    public string DisplayName { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string Role { get; set; } = Roles.Viewer;
    public bool Active { get; set; } = true;
    public string Stamp { get; set; } = Guid.NewGuid().ToString("N");
}

public class AssetDb(DbContextOptions<AssetDb> options) : DbContext(options)
{
    public DbSet<Department> Departments => Set<Department>();
    public DbSet<AssetCategory> Categories => Set<AssetCategory>();
    public DbSet<Asset> Assets => Set<Asset>();
    public DbSet<Movement> Movements => Set<Movement>();
    public DbSet<Allocation> Allocations => Set<Allocation>();
    public DbSet<DepreciationPeriod> Periods => Set<DepreciationPeriod>();
    public DbSet<StaffAccount> Accounts => Set<StaffAccount>();
    public DbSet<MovementVoid> MovementVoids => Set<MovementVoid>();
    public DbSet<PeriodReopening> PeriodReopenings => Set<PeriodReopening>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configuration) =>
        configuration.Properties<decimal>().HavePrecision(20, 0);

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<DepreciationPeriod>().HasKey(x => x.Month);
        model.Entity<MovementVoid>().HasKey(x => x.MovementId);
        model.Entity<Movement>().HasOne(x => x.Void).WithOne().HasForeignKey<MovementVoid>(x => x.MovementId);
        model.Entity<Allocation>().HasOne(x => x.Period).WithMany().HasForeignKey(x => x.Month);
        model.Entity<Allocation>().HasIndex(x => new { x.Month, x.AssetId, x.DepartmentId }).IsUnique();
        model.Entity<Movement>().HasIndex(x => x.RequestId).IsUnique();
        model.Entity<Movement>().HasIndex(x => new { x.AssetId, x.Date });
        model.Entity<Asset>().Property(x => x.Code).HasMaxLength(30);
        model.Entity<Asset>().HasIndex(x => x.Code).IsUnique().HasFilter("[Voided] = 0");
        model.Entity<Department>().Property(x => x.Code).HasMaxLength(30);
        model.Entity<Department>().HasIndex(x => x.Code).IsUnique();
        model.Entity<AssetCategory>().Property(x => x.Code).HasMaxLength(30);
        model.Entity<AssetCategory>().HasIndex(x => x.Code).IsUnique();
        model.Entity<StaffAccount>().Property(x => x.Username).HasMaxLength(60);
        model.Entity<StaffAccount>().HasIndex(x => x.Username).IsUnique();
        model.Entity<Asset>().HasOne(x => x.Department).WithMany().OnDelete(DeleteBehavior.NoAction);
        model.Entity<Allocation>().HasOne(x => x.Department).WithMany().OnDelete(DeleteBehavior.NoAction);
    }
}
