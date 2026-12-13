using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SoTaiSan.Models;
using SoTaiSan.Services;

namespace SoTaiSan.Controllers;

public class MovementsController(AssetDb db, Ledger ledger) : Controller
{
    public async Task<IActionResult> Index(MovementKind? kind, DateOnly? from, DateOnly? to, int page = 1)
    {
        var query = db.Movements.AsNoTracking().AsQueryable();
        if (kind.HasValue)
            query = query.Where(x => x.Kind == kind);
        if (from.HasValue)
            query = query.Where(x => x.Date >= from);
        if (to.HasValue)
            query = query.Where(x => x.Date <= to);
        var count = await query.CountAsync();
        ViewBag.Pages = Math.Max(1, (int)Math.Ceiling(count / 20d));
        page = Math.Clamp(page, 1, (int)ViewBag.Pages);
        ViewBag.Page = page;
        ViewBag.Kind = kind;
        ViewBag.From = from;
        ViewBag.To = to;
        return View(await query.Include(x => x.Asset).Include(x => x.ToDepartment).Include(x => x.FromDepartment)
            .Include(x => x.Void)
            .OrderByDescending(x => x.Date).ThenByDescending(x => x.Id).Skip((page - 1) * 20).Take(20).ToListAsync());
    }

    [Authorize(Roles = Roles.Writers)]
    public async Task<IActionResult> Create(int? id, MovementKind kind = MovementKind.Transfer)
    {
        if (kind == MovementKind.Increase)
            return RedirectToAction("Create", "Assets");
        await Choices();
        return View(new MovementInput { AssetId = id ?? 0, Kind = kind });
    }

    [HttpPost, Authorize(Roles = Roles.Writers)]
    public async Task<IActionResult> Create(MovementInput input)
    {
        if (ModelState.IsValid)
        {
            try
            {
                await ledger.Move(input, User.Identity!.Name!);
                TempData["Success"] = $"Đã lưu chứng từ {Ui.Kind(input.Kind).ToLowerInvariant()}.";
                return RedirectToAction("Details", "Assets", new { id = input.AssetId });
            }
            catch (LedgerRule error)
            {
                ModelState.AddModelError("", error.Message);
            }
        }
        await Choices();
        return View(input);
    }

    [HttpPost, Authorize(Roles = Roles.Writers)]
    public async Task<IActionResult> Void(int assetId, int movementId, string reason)
    {
        try
        {
            await ledger.VoidMovement(assetId, movementId, reason, User.Identity!.Name!);
            TempData["Success"] = "Đã hủy hiệu lực chứng từ. Bạn có thể lập chứng từ thay thế.";
        }
        catch (LedgerRule error)
        {
            TempData["Error"] = error.Message;
        }
        return RedirectToAction("Details", "Assets", new { id = assetId });
    }

    private async Task Choices()
    {
        ViewBag.Assets = await db.Assets.AsNoTracking().Include(x => x.Department)
            .Where(x => !x.Voided && x.EndDate == null).OrderBy(x => x.Code).ToListAsync();
        ViewBag.Departments = await db.Departments.AsNoTracking().OrderBy(x => x.Name).ToListAsync();
    }
}
