using Microsoft.AspNetCore.Mvc;
using PickleballCaptcha.Api.Data;
using PickleballCaptcha.Api.Dtos;
using PickleballCaptcha.Api.Models;
using PickleballCaptcha.Api.Services;

namespace PickleballCaptcha.Api.Controllers;

/// <summary>
/// The CAPTCHA flow:
///   1. POST /api/captcha/sessions                → start a match against a bot profile
///   2. POST /api/captcha/sessions/{id}/complete  → send the result and cursor telemetry; get a verdict (and a token if passed)
///   3. POST /api/captcha/verify                  → the protected website checks the token (single use)
/// </summary>
[ApiController]
[Route("api/captcha")]
public class CaptchaController(
    CaptchaDbContext db, MovementAnalyzer analyzer, CaptchaTokenService tokens) : ControllerBase
{
    public const int PointsToWin = 2;              // best of three points
    public const int MaxSamples = 60 * 60 * 5;     // five minutes at 60 Hz

    [HttpPost("sessions")]
    public async Task<ActionResult<StartSessionResponse>> Start(StartSessionRequest request)
    {
        var profile = await db.BotProfiles.FindAsync(request.BotProfileId);
        if (profile is null) return BadRequest($"Unknown bot profile {request.BotProfileId}.");

        var attempt = new CaptchaAttempt
        {
            Id = Guid.NewGuid(),
            BotProfileId = profile.Id,
            StartedAtUtc = DateTime.UtcNow,
        };
        db.CaptchaAttempts.Add(attempt);
        await db.SaveChangesAsync();

        return Ok(new StartSessionResponse(attempt.Id, BotProfileDto.From(profile), PointsToWin));
    }

    [HttpPost("sessions/{id:guid}/complete")]
    public async Task<ActionResult<CompleteSessionResponse>> Complete(Guid id, CompleteSessionRequest request)
    {
        var attempt = await db.CaptchaAttempts.FindAsync(id);
        if (attempt is null) return NotFound();
        if (attempt.CompletedAtUtc is not null) return Conflict("This session is already complete.");

        // Never trust the client blindly: the score must be a finished best-of-three match...
        bool playerWon = request.PlayerPoints == PointsToWin && request.BotPoints is >= 0 and < PointsToWin;
        bool botWon = request.BotPoints == PointsToWin && request.PlayerPoints is >= 0 and < PointsToWin;
        if (!playerWon && !botWon) return BadRequest("That isn't a finished best-of-three score.");

        // ...and the telemetry can't be longer than the session has actually existed.
        var now = DateTime.UtcNow;
        var elapsed = now - attempt.StartedAtUtc;
        if (request.Samples.Count > MaxSamples) return BadRequest("Too much telemetry.");
        if (request.Samples.Count > 1)
        {
            double spanSeconds = (request.Samples.Max(s => s.T) - request.Samples.Min(s => s.T)) / 1000;
            if (spanSeconds > elapsed.TotalSeconds + 2) return BadRequest("Telemetry is longer than the session.");
        }

        var analysis = analyzer.Analyze(request.Samples);
        bool passed = playerWon && analysis.LooksHuman;

        attempt.CompletedAtUtc = now;
        attempt.CompletionTimeMs = (int)elapsed.TotalMilliseconds;
        attempt.Passed = passed;
        attempt.PlayerPoints = request.PlayerPoints;
        attempt.BotPoints = request.BotPoints;
        attempt.RallyLength = request.LongestRally;
        attempt.PeakCursorAcceleration = analysis.PeakAcceleration;
        attempt.HumanScore = analysis.HumanScore;
        await db.SaveChangesAsync();

        return Ok(new CompleteSessionResponse(
            passed, playerWon, analysis.HumanScore, analysis.Checks, passed ? tokens.Issue(id) : null));
    }

    /// <summary>What a protected website's backend calls. Each token works once.</summary>
    [HttpPost("verify")]
    public async Task<ActionResult<VerifyTokenResponse>> Verify(VerifyTokenRequest request)
    {
        var sessionId = tokens.Validate(request.Token);
        if (sessionId is null) return Ok(new VerifyTokenResponse(false, "Invalid or expired token."));

        var attempt = await db.CaptchaAttempts.FindAsync(sessionId.Value);
        if (attempt is not { Passed: true }) return Ok(new VerifyTokenResponse(false, "That session did not pass."));
        if (attempt.TokenRedeemedAtUtc is not null) return Ok(new VerifyTokenResponse(false, "Token was already used."));

        attempt.TokenRedeemedAtUtc = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new VerifyTokenResponse(true, null));
    }
}
