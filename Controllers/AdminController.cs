using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SoTaiSan.Models;

namespace SoTaiSan.Controllers;

[Authorize(Roles = Roles.Admin)]
public class AdminController(AssetDb db, PasswordHasher<StaffAccount> hasher) : Controller
{
    public async Task<IActionResult> Index() => View(await db.Accounts.AsNoTracking().OrderBy(x => x.Username).ToListAsync());

    public async Task<IActionResult> UserForm(int id = 0)
    {
        if (id == 0)
            return View(new StaffInput());
        var account = await db.Accounts.FindAsync(id);
        return account is null ? NotFound() : View(new StaffInput
        {
            Id = id, Username = account.Username, DisplayName = account.DisplayName,
            Role = account.Role, Active = account.Active
        });
    }

    [HttpPost]
    public async Task<IActionResult> UserForm(StaffInput input)
    {
        var name = input.Username?.Trim().ToLowerInvariant() ?? "";
        if (!Roles.All.Contains(input.Role))
            ModelState.AddModelError(nameof(input.Role), "Vai trò không hợp lệ.");
        if (input.Id == 0 && string.IsNullOrWhiteSpace(input.Password))
            ModelState.AddModelError(nameof(input.Password), "Tài khoản mới cần mật khẩu ít nhất 10 ký tự.");
        if (input.Id.ToString() == User.FindFirstValue(ClaimTypes.NameIdentifier))
            ModelState.AddModelError("", "Dùng trang Đổi mật khẩu để cập nhật tài khoản đang đăng nhập.");
        if (await db.Accounts.AnyAsync(x => x.Username == name && x.Id != input.Id))
            ModelState.AddModelError(nameof(input.Username), "Tên đăng nhập đã được sử dụng.");
        if (!ModelState.IsValid)
            return View(input);

        var account = input.Id == 0 ? new StaffAccount() : await db.Accounts.FindAsync(input.Id);
        if (account is null)
            return NotFound();
        if (input.Id == 0)
            db.Accounts.Add(account);
        account.Username = name;
        account.DisplayName = input.DisplayName.Trim();
        account.Role = input.Role;
        account.Active = input.Active;
        account.Stamp = Guid.NewGuid().ToString("N");
        if (!string.IsNullOrWhiteSpace(input.Password))
            account.PasswordHash = hasher.HashPassword(account, input.Password);
        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            ModelState.AddModelError("", "Không lưu được tài khoản. Kiểm tra lại tên đăng nhập.");
            return View(input);
        }
        TempData["Success"] = "Đã lưu tài khoản.";
        return RedirectToAction(nameof(Index));
    }

    public async Task<IActionResult> Catalogs()
    {
        ViewBag.Departments = await db.Departments.AsNoTracking().OrderBy(x => x.Code).ToListAsync();
        ViewBag.Categories = await db.Categories.AsNoTracking().OrderBy(x => x.Code).ToListAsync();
        return View();
    }

    [HttpPost]
    public async Task<IActionResult> AddCatalog(string? type, string? code, string? name, int? months)
    {
        code = code?.Trim().ToUpperInvariant();
        name = name?.Trim();
        if (!ModelState.IsValid || code is not { Length: > 0 and <= 30 } || name is not { Length: > 0 and <= 100 }
            || type is not ("department" or "category") || type == "category" && (months is null or < 1 or > 600))
        {
            TempData["Error"] = "Kiểm tra mã, tên và thời gian sử dụng của danh mục.";
            return RedirectToAction(nameof(Catalogs));
        }
        if (type == "department")
            db.Departments.Add(new Department { Code = code, Name = name });
        else
            db.Categories.Add(new AssetCategory { Code = code, Name = name, Months = months!.Value });
        try
        {
            await db.SaveChangesAsync();
            TempData["Success"] = "Đã thêm danh mục.";
        }
        catch (DbUpdateException)
        {
            TempData["Error"] = "Không lưu được danh mục. Kiểm tra mã đã tồn tại.";
        }
        return RedirectToAction(nameof(Catalogs));
    }
}
