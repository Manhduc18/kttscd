using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SoTaiSan.Models;
using SoTaiSan.Services;

namespace SoTaiSan.Controllers;

public class ReportsController(AssetDb db) : Controller
{
    public async Task<IActionResult> Index(string? type, string? from, string? to, int? department)
    {
        var report = await Build(type, from, to, department);
        ViewBag.Departments = await db.Departments.AsNoTracking().OrderBy(x => x.Name).ToListAsync();
        return View(report);
    }

    public async Task<IActionResult> Export(string? type, string? from, string? to, int? department)
    {
        var report = await Build(type, from, to, department);
        return File(ExcelWorkbook.Write(report.Grid),
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            $"{report.Type}-{report.From:yyyyMM}-{report.To:yyyyMM}.xlsx");
    }

    private async Task<ReportsView> Build(string? type, string? from, string? to, int? department)
    {
        type = type is "allocation" or "summary" ? type : "register";
        var current = Ui.Month(Ui.Today);
        var start = Parse(from) ?? new DateOnly(current.Year, 1, 1);
        var end = Parse(to) ?? current;
        if (start > end)
            (start, end) = (end, start);
        var until = end.AddMonths(1);
        var departmentName = department.HasValue
            ? await db.Departments.Where(x => x.Id == department).Select(x => x.Code + " · " + x.Name).SingleOrDefaultAsync()
            : null;
        var caption = $"{Ui.MonthLabel(start)} – {Ui.MonthLabel(end)} · {departmentName ?? "Tất cả bộ phận"} · VND";
        var allocations = await db.Allocations.AsNoTracking()
            .Where(x => x.Month < until && (type == "register" || x.Month >= start))
            .Include(x => x.Asset).Include(x => x.Department).OrderBy(x => x.Month)
            .ThenBy(x => x.Department.Name).ThenBy(x => x.Asset.Code).ToListAsync();
        if (type == "allocation")
        {
            var rows = allocations.Where(x => !department.HasValue || x.DepartmentId == department)
                .Select(x => new object[] { Ui.MonthLabel(x.Month), x.Department.Code + " · " + x.Department.Name,
                    x.Asset.Code, x.Asset.Name, x.Asset.Cost, x.Amount })
                .ToList();
            return new ReportsView(type, start, end, department, new ReportGrid("Bảng phân bổ khấu hao", caption,
                ["Kỳ", "Bộ phận", "Mã tài sản", "Tên tài sản", "Nguyên giá", "Khấu hao phân bổ"], rows));
        }

        var assets = await db.Assets.AsNoTracking().Include(x => x.Category)
            .Include(x => x.Movements.Where(m => m.Void == null)).ThenInclude(x => x.ToDepartment)
            .Where(x => !x.Voided && x.StartDate < until && (x.EndDate == null || x.EndDate >= start))
            .OrderBy(x => x.Code).ToListAsync();
        var history = assets.ToDictionary(x => x.Id,
            x => x.Movements.OrderBy(y => y.Date).ThenBy(y => y.Id).ToList());
        Department DepartmentAt(Asset asset, DateOnly exclusive) =>
            history[asset.Id].Last(x => x.Date < exclusive && x.ToDepartmentId.HasValue).ToDepartment!;
        bool Match(int? id) => !department.HasValue || id == department;

        if (type == "register")
        {
            var lastPosted = await db.Periods.Where(x => x.Month < until).MaxAsync(x => (DateOnly?)x.Month);
            var depreciation = allocations.GroupBy(x => x.AssetId).ToDictionary(x => x.Key, x => x.Sum(a => a.Amount));
            var rows = new List<object[]>();
            foreach (var asset in assets)
            {
                var location = DepartmentAt(asset, until);
                if (!Match(location.Id))
                    continue;
                var exit = history[asset.Id].LastOrDefault(x => x.Date < until &&
                    x.Kind is MovementKind.Decrease or MovementKind.Liquidation);
                var acquisition = history[asset.Id].First(x => x.Kind == MovementKind.Increase);
                var amount = depreciation.GetValueOrDefault(asset.Id);
                var pending = exit is null ? 0 : Ledger.EstimateUnpostedAtExit(asset, lastPosted, amount);
                var annualRate = Math.Round(1200m / asset.UsefulMonths * (asset.Cost - asset.Residual) / asset.Cost, 2);
                var annual = Math.Round((asset.Cost - asset.Residual) * 12 / asset.UsefulMonths, 0, MidpointRounding.AwayFromZero);
                rows.Add([acquisition.Document, Ui.Date(acquisition.DocumentDate ?? acquisition.Date),
                    asset.Code, asset.Name, asset.Origin, asset.Category.Code + " · " + asset.Category.Name,
                    location.Code + " · " + location.Name, Ui.Date(asset.StartDate),
                    Ui.Date(asset.InServiceDate ?? asset.StartDate), asset.Cost, asset.UsefulMonths,
                    annualRate.ToString("0.##", System.Globalization.CultureInfo.GetCultureInfo("vi-VN")) + "%",
                    annual, amount, asset.Cost - amount, exit?.Document ?? "",
                    exit is null ? "" : Ui.Date(exit.Date), exit?.Note ?? "",
                    exit is null ? "" : (object)pending,
                    exit is null ? "" : (object)(amount + pending),
                    exit is null ? "" : (object)(asset.Cost - amount - pending),
                    exit is not null ? Ui.Kind(exit.Kind) : amount >= asset.Cost - asset.Residual ? "Đã khấu hao hết" : "Đang sử dụng"]);
            }
            return new ReportsView(type, start, end, department, new ReportGrid("Sổ tài sản cố định", caption,
                ["Số CT tăng", "Ngày CT tăng", "Mã tài sản", "Tên tài sản", "Nước sản xuất", "Nhóm",
                    "Bộ phận", "Ngày ghi tăng", "Ngày đưa vào sử dụng", "Nguyên giá", "Số tháng KH", "Tỷ lệ KH/năm trên NG",
                    "Mức KH năm quy đổi", "KH lũy kế đã chốt", "GT còn lại theo kỳ đã chốt", "Số CT giảm",
                    "Ngày ghi giảm", "Lý do giảm", "KH chưa chốt đến ngày giảm", "KH lũy kế đến ngày giảm",
                    "GT còn lại tại ngày giảm", "Trạng thái"], rows));
        }

        var totals = new List<object[]>();
        var movements = history.Values.SelectMany(x => x).ToList();
        var costs = assets.ToDictionary(x => x.Id, x => x.Cost);
        for (var month = start; month <= end; month = month.AddMonths(1))
        {
            var next = month.AddMonths(1);
            var opening = assets.Where(x => x.StartDate < month && (x.EndDate == null || x.EndDate >= month)
                && Match(DepartmentAt(x, month).Id)).Sum(x => x.Cost);
            var closing = assets.Where(x => x.StartDate < next && (x.EndDate == null || x.EndDate >= next)
                && Match(DepartmentAt(x, next).Id)).Sum(x => x.Cost);
            var entries = movements.Where(x => x.Date >= month && x.Date < next).ToList();
            var increases = entries.Where(x => x.Kind == MovementKind.Increase && Match(x.ToDepartmentId));
            var decreases = entries.Where(x => x.Kind is MovementKind.Decrease or MovementKind.Liquidation && Match(x.FromDepartmentId));
            var transfers = entries.Where(x => x.Kind == MovementKind.Transfer);
            var charge = allocations.Where(x => x.Month == month && Match(x.DepartmentId)).Sum(x => x.Amount);
            totals.Add([Ui.MonthLabel(month), opening, increases.Sum(x => costs[x.AssetId]),
                transfers.Where(x => Match(x.ToDepartmentId)).Sum(x => costs[x.AssetId]),
                transfers.Where(x => Match(x.FromDepartmentId)).Sum(x => costs[x.AssetId]),
                decreases.Sum(x => costs[x.AssetId]), closing, charge, decreases.Sum(x => x.Proceeds)]);
        }
        return new ReportsView(type, start, end, department, new ReportGrid("Báo cáo biến động tài sản", caption,
            ["Kỳ", "NG đầu kỳ", "Ghi tăng", "Điều chuyển đến", "Điều chuyển đi", "Ghi giảm / thanh lý",
                "NG cuối kỳ", "Khấu hao đã chốt", "Thu thanh lý"], totals));
    }

    private static DateOnly? Parse(string? value) =>
        DateOnly.TryParseExact(value + "-01", "yyyy-MM-dd", out var date) &&
        date.Year >= 1900 && date <= Ui.Month(Ui.Today) ? date : null;
}
