using System.Diagnostics;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SoTaiSan.Models;

namespace SoTaiSan.Controllers;

public class HomeController(AssetDb db) : Controller
{
    public async Task<IActionResult> Index()
    {
        var first = Ui.Month(Ui.Today).AddMonths(-6);
        var monthly = await db.Allocations.Where(x => x.Month >= first)
            .GroupBy(x => x.Month).Select(x => new { Month = x.Key, Total = x.Sum(y => y.Amount) })
            .ToDictionaryAsync(x => x.Month, x => x.Total);
        var months = Enumerable.Range(0, 6).Select(first.AddMonths)
            .Select(x => new MonthPoint(x, monthly.GetValueOrDefault(x))).ToList();
        var active = db.Assets.Where(x => !x.Voided && x.EndDate == null);
        var grouped = await active.GroupBy(x => new { x.Category.Name, x.Category.Code })
            .Select(x => new { x.Key.Name, x.Key.Code, Count = x.Count() }).OrderByDescending(x => x.Count)
            .ThenBy(x => x.Name).ToListAsync();
        var groups = grouped.Select(x => new GroupPoint(x.Name + " · " + x.Code, x.Count)).ToList();
        var recent = await db.Movements.AsNoTracking().Include(x => x.Asset)
            .Include(x => x.FromDepartment).Include(x => x.ToDepartment)
            .Where(x => x.Void == null)
            .OrderByDescending(x => x.Date).ThenByDescending(x => x.Id).Take(5).ToListAsync();
        return View(new Dashboard(await db.Assets.CountAsync(x => !x.Voided), groups.Sum(x => x.Count),
            await active.SumAsync(x => x.Cost),
            await db.Allocations.Where(x => !x.Asset.Voided && x.Asset.EndDate == null).SumAsync(x => x.Amount),
            months, groups, recent));
    }

    [AllowAnonymous, ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
    public IActionResult Error() => View(new ErrorViewModel
    {
        RequestId = Activity.Current?.Id ?? HttpContext.TraceIdentifier
    });
}
