using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PickleballCaptcha.Api.Data;
using PickleballCaptcha.Api.Dtos;

namespace PickleballCaptcha.Api.Controllers;

[ApiController]
[Route("api/[controller]")]   // → /api/botprofiles
public class BotProfilesController(CaptchaDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<BotProfileDto>>> GetAll() =>
        await db.BotProfiles
            .AsNoTracking()
            .OrderBy(p => p.Id)
            .Select(p => new BotProfileDto(p.Id, p.Name, p.ReactionDelayMs, p.MaxPaddleSpeed, p.AimErrorPx, p.MissChance))
            .ToListAsync();
}
