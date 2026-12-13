using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using System.Text.Json;
using SoTaiSan.Models;

namespace SoTaiSan.Services;

public class LedgerRule(string message) : Exception(message);

public class Ledger(AssetDb db)
{
    public async Task<int> Increase(IncreaseInput input, string statedBy)
    {
        await using var transaction = await Lock();
        await ValidateDate(input.Date);
        var code = input.Code.Trim().ToUpperInvariant();
        if (await db.Assets.AnyAsync(x => x.Code == code && !x.Voided))
            throw new LedgerRule("Mã tài sản đã tồn tại.");
        if (input.Residual >= input.Cost)
            throw new LedgerRule("Giá trị thu hồi ước tính phải nhỏ hơn nguyên giá.");
        if (input.DocumentDate is { } documentDate &&
            (documentDate < new DateOnly(1900, 1, 1) || documentDate > Ui.Today))
            throw new LedgerRule("Ngày chứng từ phải từ năm 1900 đến hôm nay.");
        if (input.InServiceDate is { } inService && (inService < input.Date || inService > Ui.Today))
            throw new LedgerRule("Ngày đưa vào sử dụng phải từ ngày ghi tăng đến hôm nay.");
        if (!await db.Categories.AnyAsync(x => x.Id == input.CategoryId) ||
            !await db.Departments.AnyAsync(x => x.Id == input.DepartmentId))
            throw new LedgerRule("Nhóm tài sản hoặc bộ phận không tồn tại.");

        var asset = new Asset
        {
            Code = code, Name = input.Name.Trim(), CategoryId = input.CategoryId, Origin = input.Origin?.Trim() ?? "",
            DepartmentId = input.DepartmentId, StartDate = input.Date, InServiceDate = input.InServiceDate, Cost = input.Cost,
            Residual = input.Residual, UsefulMonths = input.UsefulMonths,
            Movements = [new Movement
            {
                Kind = MovementKind.Increase, ToDepartmentId = input.DepartmentId,
                Date = input.Date, DocumentDate = input.DocumentDate, Document = input.Document.Trim(), Note = input.Note?.Trim() ?? "",
                Operator = statedBy
            }]
        };
        db.Add(asset);
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        return asset.Id;
    }

    public async Task Move(MovementInput input, string statedBy)
    {
        if (input.Kind is not (MovementKind.Transfer or MovementKind.Decrease or MovementKind.Liquidation))
            throw new LedgerRule("Loại biến động không hợp lệ.");
        if (input.RequestId == Guid.Empty)
            throw new LedgerRule("Yêu cầu không hợp lệ. Hãy mở lại biểu mẫu.");

        await using var transaction = await Lock();
        if (await db.Movements.AnyAsync(x => x.RequestId == input.RequestId && x.AssetId == input.AssetId))
            return;
        await ValidateDate(input.Date);
        var asset = await db.Assets.Include(x => x.Movements.Where(m => m.Void == null))
            .SingleOrDefaultAsync(x => x.Id == input.AssetId);
        if (asset is null || asset.Voided || asset.EndDate.HasValue)
            throw new LedgerRule("Tài sản không tồn tại hoặc đã ghi giảm.");
        if (input.Date < asset.Movements.Max(x => x.Date))
            throw new LedgerRule("Ngày chứng từ phải từ ngày biến động gần nhất của tài sản trở đi.");

        var movement = new Movement
        {
            AssetId = asset.Id, Kind = input.Kind, Date = input.Date, Document = input.Document.Trim(),
            FromDepartmentId = asset.DepartmentId, Operator = statedBy, Note = input.Note.Trim(),
            Proceeds = input.Kind == MovementKind.Liquidation ? input.Proceeds : 0,
            RequestId = input.RequestId
        };
        if (input.Kind == MovementKind.Transfer)
        {
            var department = await db.Departments.FindAsync(input.ToDepartmentId);
            if (department is null || department.Id == asset.DepartmentId)
                throw new LedgerRule("Chọn bộ phận nhận khác bộ phận đang sử dụng.");
            asset.DepartmentId = department.Id;
            movement.ToDepartmentId = department.Id;
        }
        else
        {
            asset.EndDate = input.Date;
        }

        db.Movements.Add(movement);
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
    }

    public async Task VoidMovement(int assetId, int movementId, string reason, string statedBy)
    {
        await using var transaction = await Lock();
        var asset = await db.Assets.Include(x => x.Movements).ThenInclude(x => x.Void)
            .SingleOrDefaultAsync(x => x.Id == assetId);
        var movement = asset?.Movements.Where(x => x.Void == null)
            .OrderByDescending(x => x.Date).ThenByDescending(x => x.Id).FirstOrDefault();
        if (asset is null || movement is null || asset.Voided || movement.Id != movementId)
            throw new LedgerRule("Chỉ có thể hủy chứng từ có hiệu lực gần nhất của tài sản.");
        await ValidateDate(movement.Date);
        movement.Void = new MovementVoid
        {
            Reason = ValidateReason(reason), Operator = statedBy, CreatedUtc = DateTime.UtcNow
        };
        switch (movement.Kind)
        {
            case MovementKind.Increase:
                asset.Voided = true;
                break;
            case MovementKind.Transfer:
                asset.DepartmentId = movement.FromDepartmentId!.Value;
                break;
            default:
                asset.EndDate = null;
                break;
        }
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
    }

    private async Task ValidateDate(DateOnly date)
    {
        if (date < new DateOnly(1900, 1, 1) || date > Ui.Today)
            throw new LedgerRule("Ngày chứng từ phải từ năm 1900 đến hôm nay.");
        var last = await db.Periods.MaxAsync(x => (DateOnly?)x.Month);
        if (last.HasValue && Ui.Month(date) <= last.Value)
            throw new LedgerRule("Kỳ của ngày chứng từ đã chốt khấu hao.");
    }

    private async Task<IDbContextTransaction> Lock()
    {
        var transaction = await db.Database.BeginTransactionAsync();
        try
        {
            await db.Database.ExecuteSqlRawAsync(
                """
                DECLARE @result int;
                EXEC @result = sp_getapplock @Resource = 'SoTaiSan.Ledger',
                    @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000;
                IF @result < 0 THROW 51001, 'Ledger is busy', 1;
                """);
            return transaction;
        }
        catch
        {
            await transaction.DisposeAsync();
            throw;
        }
    }

    public async Task<DateOnly?> NextPeriod()
    {
        var previous = await db.Periods.MaxAsync(x => (DateOnly?)x.Month);
        if (previous.HasValue)
            return previous.Value.AddMonths(1);
        var start = await db.Assets.Where(x => !x.Voided).MinAsync(x => (DateOnly?)x.StartDate);
        return start.HasValue ? Ui.Month(start.Value) : null;
    }

    public async Task<DepreciationView> Depreciation(DateOnly month)
    {
        var periods = await db.Periods.AsNoTracking().OrderByDescending(x => x.Month).ToListAsync();
        var posted = periods.Any(x => x.Month == month);
        var next = await NextPeriod();
        IReadOnlyList<Allocation> rows = [];
        if (posted)
            rows = await db.Allocations.AsNoTracking().Where(x => x.Month == month)
                .Include(x => x.Department).Include(x => x.Asset).OrderBy(x => x.Asset.Code).ToListAsync();
        else if (next == month)
            rows = await Calculate(month);
        var reopenings = await db.PeriodReopenings.AsNoTracking().Where(x => x.Month == month)
            .OrderByDescending(x => x.Id).Select(x => new PeriodReopening
            {
                Id = x.Id, Month = x.Month, Operator = x.Operator, Reason = x.Reason, CreatedUtc = x.CreatedUtc
            }).ToListAsync();
        return new DepreciationView(month, next, posted, rows, periods, reopenings);
    }

    public async Task PostPeriod(DateOnly month, string statedBy)
    {
        await using var transaction = await Lock();
        if (await db.Periods.AnyAsync(x => x.Month == month))
            return;
        if (month != await NextPeriod() || month >= Ui.Month(Ui.Today))
            throw new LedgerRule("Chỉ được chốt kỳ kế tiếp theo thứ tự và đã kết thúc.");
        var rows = await Calculate(month);
        db.Periods.Add(new DepreciationPeriod { Month = month, PostedUtc = DateTime.UtcNow, Operator = statedBy });
        db.Allocations.AddRange(rows.Select(x => new Allocation
        {
            AssetId = x.AssetId, DepartmentId = x.DepartmentId, Month = month, Amount = x.Amount
        }));
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
    }

    public async Task ReopenPeriod(DateOnly month, string reason, string statedBy)
    {
        await using var transaction = await Lock();
        var latest = await db.Periods.OrderByDescending(x => x.Month).FirstOrDefaultAsync();
        if (latest is null || latest.Month != month)
            throw new LedgerRule("Chỉ có thể mở lại kỳ đã chốt gần nhất.");
        var rows = await db.Allocations.Where(x => x.Month == month).ToListAsync();
        db.PeriodReopenings.Add(new PeriodReopening
        {
            Month = month, Operator = statedBy, Reason = ValidateReason(reason), CreatedUtc = DateTime.UtcNow,
            Snapshot = JsonSerializer.Serialize(new
            {
                latest.Operator, latest.PostedUtc, Rows = rows.Select(x => new { x.AssetId, x.DepartmentId, x.Amount })
            })
        });
        db.Allocations.RemoveRange(rows);
        db.Periods.Remove(latest);
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
    }

    private static string ValidateReason(string? reason) =>
        reason?.Trim() is { Length: > 0 and <= 500 } value ? value
            : throw new LedgerRule("Nhập lý do từ 1 đến 500 ký tự.");

    private async Task<List<Allocation>> Calculate(DateOnly month)
    {
        var next = month.AddMonths(1);
        var assets = await db.Assets.AsNoTracking().Include(x => x.Movements.Where(m => m.Void == null))
            .Where(x => !x.Voided && x.StartDate < next && (x.EndDate == null || x.EndDate > month))
            .OrderBy(x => x.Code).ToListAsync();
        var departments = await db.Departments.AsNoTracking().ToDictionaryAsync(x => x.Id);
        var posted = await db.Allocations.Where(x => x.Month < month && !x.Asset.Voided)
            .GroupBy(x => x.AssetId).Select(x => new { Id = x.Key, Amount = x.Sum(y => y.Amount) })
            .ToDictionaryAsync(x => x.Id, x => x.Amount);
        var rows = new List<Allocation>();
        foreach (var asset in assets)
        {
            var inService = asset.InServiceDate ?? asset.StartDate;
            var start = inService > month ? inService : month;
            var end = asset.EndDate is { } exit && exit < next ? exit : next;
            if (start >= end)
                continue;
            var changes = asset.Movements.Where(x => x.ToDepartmentId.HasValue && x.Date < end)
                .OrderBy(x => x.Date).ThenBy(x => x.Id).ToList();
            var departmentId = changes.Last(x => x.Date <= start).ToDepartmentId!.Value;
            var byDepartment = new Dictionary<int, decimal>();
            var remaining = Math.Max(0, asset.Cost - asset.Residual - posted.GetValueOrDefault(asset.Id));
            foreach (var change in changes.Where(x => x.Date > start).ToList())
            {
                RecordSegment(change.Date);
                departmentId = change.ToDepartmentId!.Value;
            }
            RecordSegment(end);
            rows.AddRange(byDepartment.Where(x => x.Value > 0).Select(x => new Allocation
            {
                Asset = asset, AssetId = asset.Id, Department = departments[x.Key], DepartmentId = x.Key,
                Month = month, Amount = x.Value
            }));

            void RecordSegment(DateOnly until)
            {
                var amount = Math.Min(remaining, CalendarCharge(asset, start, until));
                byDepartment[departmentId] = byDepartment.GetValueOrDefault(departmentId) + amount;
                remaining -= amount;
                start = until;
            }
        }
        return rows;
    }

    public static decimal EstimateUnpostedAtExit(Asset asset, DateOnly? lastPosted, decimal accumulated)
    {
        if (asset.EndDate is not { } exit)
            return 0;
        var inService = asset.InServiceDate ?? asset.StartDate;
        var first = lastPosted?.AddMonths(1) ?? inService;
        var start = first > inService ? first : inService;
        return start < exit
            ? Math.Min(Math.Max(0, asset.Cost - asset.Residual - accumulated), CalendarCharge(asset, start, exit))
            : 0;
    }

    public static decimal CalendarCharge(Asset asset, DateOnly start, DateOnly until) =>
        CalendarAccrued(asset, until) - CalendarAccrued(asset, start);

    private static decimal CalendarAccrued(Asset asset, DateOnly until)
    {
        var start = asset.InServiceDate ?? asset.StartDate;
        if (until <= start)
            return 0;
        var months = (until.Year - start.Year) * 12 + until.Month - start.Month;
        var fraction = months
            + (decimal)(until.Day - 1) / DateTime.DaysInMonth(until.Year, until.Month)
            - (decimal)(start.Day - 1) / DateTime.DaysInMonth(start.Year, start.Month);
        return Math.Round((asset.Cost - asset.Residual) * fraction / asset.UsefulMonths,
            0, MidpointRounding.AwayFromZero);
    }
}
