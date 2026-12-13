using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SoTaiSan.Models;
using SoTaiSan.Services;

namespace SoTaiSan.Controllers;

public class AssetsController(AssetDb db, Ledger ledger) : Controller
{
    public async Task<IActionResult> Index(string? q, int? category, int? department, string? status, int page = 1)
    {
        var query = db.Assets.AsNoTracking().AsQueryable();
        q = q?.Trim();
        if (!string.IsNullOrEmpty(q))
            query = query.Where(x => x.Name.Contains(q) || x.Code.Contains(q));
        if (category.HasValue)
            query = query.Where(x => x.CategoryId == category);
        if (department.HasValue)
            query = query.Where(x => x.DepartmentId == department);
        query = status == "voided" ? query.Where(x => x.Voided) : query.Where(x => !x.Voided);
        query = status switch
        {
            "active" => query.Where(x => x.EndDate == null && x.Allocations.Sum(a => a.Amount) < x.Cost - x.Residual),
            "complete" => query.Where(x => x.EndDate == null && x.Allocations.Sum(a => a.Amount) >= x.Cost - x.Residual),
            "inactive" => query.Where(x => x.EndDate != null),
            _ => query
        };
        const int pageSize = 12;
        var total = await query.CountAsync();
        page = Math.Clamp(page, 1, Math.Max(1, (int)Math.Ceiling(total / (double)pageSize)));
        var assets = await query.Include(x => x.Category).Include(x => x.Department)
            .Include(x => x.Movements).ThenInclude(x => x.Void)
            .OrderBy(x => x.Code).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync();
        var ids = assets.Select(x => x.Id).ToList();
        var depreciation = await db.Allocations.Where(x => ids.Contains(x.AssetId)).GroupBy(x => x.AssetId)
            .Select(x => new { Id = x.Key, Total = x.Sum(a => a.Amount) }).ToDictionaryAsync(x => x.Id, x => x.Total);
        await Choices();
        ViewBag.Query = q;
        ViewBag.Category = category;
        ViewBag.Department = department;
        ViewBag.Status = status;
        return View(new AssetList(assets.Select(x => new AssetRow(x, depreciation.GetValueOrDefault(x.Id))).ToList(),
            total, page, pageSize));
    }

    public async Task<IActionResult> Details(int id)
    {
        var asset = await db.Assets.AsNoTracking().Include(x => x.Category).Include(x => x.Department)
            .Include(x => x.Movements).ThenInclude(x => x.FromDepartment)
            .Include(x => x.Movements).ThenInclude(x => x.ToDepartment)
            .Include(x => x.Movements).ThenInclude(x => x.Void)
            .Include(x => x.Allocations).ThenInclude(x => x.Department)
            .AsSplitQuery().SingleOrDefaultAsync(x => x.Id == id);
        if (asset is null)
            return NotFound();
        ViewBag.LastClosed = await db.Periods.MaxAsync(x => (DateOnly?)x.Month);
        return View(asset);
    }

    [Authorize(Roles = Roles.Writers)]
    public async Task<IActionResult> Create()
    {
        await Choices();
        return View(new IncreaseInput());
    }

    [HttpPost, Authorize(Roles = Roles.Writers)]
    public async Task<IActionResult> Create(IncreaseInput input)
    {
        if (ModelState.IsValid)
        {
            try
            {
                var id = await ledger.Increase(input, User.Identity!.Name!);
                TempData["Success"] = "Đã ghi tăng tài sản.";
                return RedirectToAction(nameof(Details), new { id });
            }
            catch (LedgerRule error)
            {
                ModelState.AddModelError("", error.Message);
            }
        }
        await Choices();
        return View(input);
    }

    private async Task Choices()
    {
        ViewBag.Categories = await db.Categories.AsNoTracking().OrderBy(x => x.Name).ToListAsync();
        ViewBag.Departments = await db.Departments.AsNoTracking().OrderBy(x => x.Name).ToListAsync();
    }
}
