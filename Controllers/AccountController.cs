using System.ComponentModel.DataAnnotations;
using System.Net;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using SoTaiSan.Models;
using SoTaiSan.Services;

namespace SoTaiSan.Controllers;

public class AccountController(AssetDb db, PasswordHasher<StaffAccount> hasher,
    IHostEnvironment environment, IConfiguration configuration) : Controller
{
    private bool DemoAvailable => environment.IsDevelopment() && configuration.GetValue<bool>("Demo:Enabled")
        && HttpContext.Connection.RemoteIpAddress is { } address && IPAddress.IsLoopback(address);

    [AllowAnonymous]
    public IActionResult Login(string? returnUrl)
    {
        if (User.Identity?.IsAuthenticated == true)
            return RedirectToAction("Index", "Home");
        ViewBag.Demo = DemoAvailable;
        return View(new LoginInput { ReturnUrl = returnUrl });
    }

    [HttpPost, AllowAnonymous, EnableRateLimiting("sign-in")]
    public async Task<IActionResult> Login(LoginInput input)
    {
        if (ModelState.IsValid)
        {
            var name = input.Username.Trim().ToLowerInvariant();
            var account = await db.Accounts.SingleOrDefaultAsync(x => x.Username == name && x.Active);
            if (account is not null && hasher.VerifyHashedPassword(account, account.PasswordHash, input.Password) != PasswordVerificationResult.Failed)
                return await Enter(account, input.ReturnUrl);
            ModelState.AddModelError("", "Tên đăng nhập hoặc mật khẩu không đúng.");
        }
        ViewBag.Demo = DemoAvailable;
        return View(input);
    }

    [HttpPost, AllowAnonymous]
    public async Task<IActionResult> Demo(string role, string? returnUrl)
    {
        if (!DemoAvailable || !Roles.All.Contains(role))
            return NotFound();
        var username = Seed.DemoUsername(role);
        var account = await db.Accounts.SingleOrDefaultAsync(x => x.Username == username && x.Active);
        return account is null ? RedirectToAction(nameof(Login)) : await Enter(account, returnUrl);
    }

    [HttpPost]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync();
        return RedirectToAction(nameof(Login));
    }

    [AllowAnonymous]
    public IActionResult Denied()
    {
        Response.StatusCode = StatusCodes.Status403Forbidden;
        return View();
    }

    public IActionResult Password() => View(new ChangePasswordInput());

    [HttpPost, EnableRateLimiting("sign-in")]
    public async Task<IActionResult> Password(ChangePasswordInput input)
    {
        if (!ModelState.IsValid)
            return View(input);
        var account = await db.Accounts.FindAsync(int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!));
        if (account is null || hasher.VerifyHashedPassword(account, account.PasswordHash, input.Current) == PasswordVerificationResult.Failed)
        {
            ModelState.AddModelError("", "Mật khẩu hiện tại không đúng.");
            return View(input);
        }
        account.PasswordHash = hasher.HashPassword(account, input.NewPassword);
        account.Stamp = Guid.NewGuid().ToString("N");
        await db.SaveChangesAsync();
        TempData["Success"] = "Đã đổi mật khẩu.";
        return await Enter(account, null);
    }

    private async Task<IActionResult> Enter(StaffAccount account, string? returnUrl)
    {
        Claim[] claims =
        [
            new(ClaimTypes.NameIdentifier, account.Id.ToString()), new(ClaimTypes.Name, account.DisplayName),
            new(ClaimTypes.Role, account.Role), new("stamp", account.Stamp)
        ];
        await HttpContext.SignInAsync(new ClaimsPrincipal(
            new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme)));
        return Url.IsLocalUrl(returnUrl) ? LocalRedirect(returnUrl) : RedirectToAction("Index", "Home");
    }
}

public class ChangePasswordInput
{
    [Required, DataType(DataType.Password), StringLength(128)]
    public string Current { get; set; } = "";
    [Required, DataType(DataType.Password), StringLength(128, MinimumLength = 10)]
    public string NewPassword { get; set; } = "";
    [Required, DataType(DataType.Password), Compare(nameof(NewPassword), ErrorMessage = "Mật khẩu xác nhận không khớp.")]
    public string Confirm { get; set; } = "";
}
