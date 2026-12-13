using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SoTaiSan.Models;
using SoTaiSan.Services;

namespace SoTaiSan.Controllers;

public class DepreciationController(Ledger ledger, AssetDb db) : Controller
{
    public async Task<IActionResult> Index(string? period)
    {
        var month = ParseMonth(period) ?? await ledger.NextPeriod() ?? Ui.Month(Ui.Today);
        return View(await ledger.Depreciation(month));
    }

    [HttpPost, Authorize(Roles = Roles.Writers)]
    public async Task<IActionResult> Post(string period)
    {
        try
        {
            var month = ParseMonth(period) ?? throw new LedgerRule("Kỳ khấu hao không hợp lệ.");
            await ledger.PostPeriod(month, User.Identity!.Name!);
            TempData["Success"] = $"Đã chốt kỳ khấu hao {Ui.MonthLabel(month)}.";
        }
        catch (LedgerRule error)
        {
            TempData["Error"] = error.Message;
        }
        return RedirectToAction(nameof(Index), new { period });
    }

    [HttpPost, Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Reopen(string period, string reason)
    {
        try
        {
            var month = ParseMonth(period) ?? throw new LedgerRule("Kỳ khấu hao không hợp lệ.");
            await ledger.ReopenPeriod(month, reason, User.Identity!.Name!);
            TempData["Success"] = $"Đã mở lại kỳ {Ui.MonthLabel(month)} và lưu bản chốt cũ vào nhật ký.";
        }
        catch (LedgerRule error)
        {
            TempData["Error"] = error.Message;
        }
        return RedirectToAction(nameof(Index), new { period });
    }

    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Snapshot(int id)
    {
        var archive = await db.PeriodReopenings.AsNoTracking().SingleOrDefaultAsync(x => x.Id == id);
        if (archive is null)
            return NotFound();
        return File(System.Text.Encoding.UTF8.GetBytes(archive.Snapshot), "application/json",
            $"khau-hao-{archive.Month:yyyyMM}-ban-{archive.Id}.json");
    }

    private static DateOnly? ParseMonth(string? value) =>
        DateOnly.TryParseExact(value + "-01", "yyyy-MM-dd", out var date) &&
        date.Year >= 1900 && date <= Ui.Month(Ui.Today) ? date : null;
}
