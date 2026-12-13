using System.ComponentModel.DataAnnotations;
using System.Globalization;

namespace SoTaiSan.Models;

public static class Ui
{
    private static readonly CultureInfo Vietnamese = CultureInfo.GetCultureInfo("vi-VN");
    public static DateOnly Today => DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7));
    public static DateOnly Month(DateOnly date) => new(date.Year, date.Month, 1);
    public static string Money(decimal value) => value.ToString("N0", Vietnamese);
    public static string Date(DateOnly value) => value.ToString("dd/MM/yyyy");
    public static string MonthLabel(DateOnly value) => value.ToString("MM/yyyy");
    public static string Kind(MovementKind kind) => kind switch
    {
        MovementKind.Increase => "Ghi tăng", MovementKind.Transfer => "Điều chuyển",
        MovementKind.Decrease => "Ghi giảm", MovementKind.Liquidation => "Thanh lý", _ => ""
    };
    public static string Status(Asset asset, decimal depreciation)
    {
        if (asset.Voided)
            return "Ghi tăng đã hủy";
        if (asset.EndDate.HasValue)
            return Kind(asset.Movements.Where(x => x.Void == null)
                .OrderByDescending(x => x.Date).ThenByDescending(x => x.Id).First().Kind);
        return depreciation >= asset.Cost - asset.Residual ? "Đã khấu hao hết" : "Đang sử dụng";
    }
}

public class IncreaseInput
{
    [Required(ErrorMessage = "Nhập mã tài sản."), StringLength(30)]
    public string Code { get; set; } = "";
    [Required(ErrorMessage = "Nhập tên tài sản."), StringLength(150)]
    public string Name { get; set; } = "";
    [Range(1, int.MaxValue, ErrorMessage = "Chọn nhóm tài sản.")]
    public int CategoryId { get; set; }
    [Range(1, int.MaxValue, ErrorMessage = "Chọn bộ phận sử dụng.")]
    public int DepartmentId { get; set; }
    public DateOnly Date { get; set; } = Ui.Today;
    public DateOnly? DocumentDate { get; set; }
    public DateOnly? InServiceDate { get; set; }
    [StringLength(100)]
    public string? Origin { get; set; }
    [Range(typeof(long), "1", "999999999999999", ErrorMessage = "Nguyên giá phải lớn hơn 0 và tối đa 15 chữ số.")]
    public long Cost { get; set; }
    [Range(typeof(long), "0", "999999999999999")]
    public long Residual { get; set; }
    [Range(1, 600, ErrorMessage = "Thời gian sử dụng phải nằm trong khoảng 1–600 tháng.")]
    public int UsefulMonths { get; set; } = 60;
    [Required(ErrorMessage = "Nhập số chứng từ."), StringLength(40)]
    public string Document { get; set; } = "";
    [StringLength(500)]
    public string? Note { get; set; }
}

public class MovementInput
{
    [Range(1, int.MaxValue, ErrorMessage = "Chọn tài sản.")]
    public int AssetId { get; set; }
    public MovementKind Kind { get; set; } = MovementKind.Transfer;
    public DateOnly Date { get; set; } = Ui.Today;
    public int? ToDepartmentId { get; set; }
    [Required(ErrorMessage = "Nhập số chứng từ."), StringLength(40)]
    public string Document { get; set; } = "";
    [Required(ErrorMessage = "Nhập lý do thực hiện."), StringLength(500)]
    public string Note { get; set; } = "";
    [Range(typeof(long), "0", "999999999999999")]
    public long Proceeds { get; set; }
    public Guid RequestId { get; set; } = Guid.NewGuid();
}

public record MonthPoint(DateOnly Month, decimal Amount);
public record GroupPoint(string Name, int Count);
public record Dashboard(int Total, int Active, decimal Cost, decimal Depreciation,
    IReadOnlyList<MonthPoint> Months, IReadOnlyList<GroupPoint> Groups, IReadOnlyList<Movement> Recent);
public record AssetRow(Asset Asset, decimal Depreciation);
public record AssetList(IReadOnlyList<AssetRow> Rows, int Total, int Page, int PageSize);
public record DepreciationView(DateOnly Month, DateOnly? Next, bool Posted, IReadOnlyList<Allocation> Rows,
    IReadOnlyList<DepreciationPeriod> Periods, IReadOnlyList<PeriodReopening> Reopenings);
public record ReportGrid(string Title, string Subtitle, string[] Headings, IReadOnlyList<object[]> Rows);
public record ReportsView(string Type, DateOnly From, DateOnly To, int? DepartmentId, ReportGrid Grid);

public class LoginInput
{
    [Required(ErrorMessage = "Nhập tên đăng nhập."), StringLength(60)]
    public string Username { get; set; } = "";
    [Required(ErrorMessage = "Nhập mật khẩu."), DataType(DataType.Password), StringLength(128)]
    public string Password { get; set; } = "";
    public string? ReturnUrl { get; set; }
}

public class StaffInput
{
    public int Id { get; set; }
    [Required, StringLength(60, MinimumLength = 3), RegularExpression("[a-zA-Z0-9._-]+", ErrorMessage = "Tên đăng nhập chỉ dùng chữ không dấu, số, dấu chấm, gạch ngang và gạch dưới.")]
    public string Username { get; set; } = "";
    [Required, StringLength(100)]
    public string DisplayName { get; set; } = "";
    [Required]
    public string Role { get; set; } = Roles.Viewer;
    [StringLength(128, MinimumLength = 10), DataType(DataType.Password)]
    public string? Password { get; set; }
    public bool Active { get; set; } = true;
}
