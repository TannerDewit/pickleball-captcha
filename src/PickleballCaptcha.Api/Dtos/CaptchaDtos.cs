using PickleballCaptcha.Api.Models;
using PickleballCaptcha.Api.Services;

namespace PickleballCaptcha.Api.Dtos;

// DTOs ("data transfer objects") are the shapes sent over HTTP. Keeping them separate
// from the EF entities means the database schema can change without breaking the API.

public record BotProfileDto(
    int Id, string Name, int ReactionDelayMs, double MaxPaddleSpeed, double AimErrorPx, double MissChance)
{
    public static BotProfileDto From(BotProfile p) =>
        new(p.Id, p.Name, p.ReactionDelayMs, p.MaxPaddleSpeed, p.AimErrorPx, p.MissChance);
}

public record StartSessionRequest(int BotProfileId);

public record StartSessionResponse(Guid SessionId, BotProfileDto Profile, int PointsToWin);

/// <summary>One cursor position: T in ms since the match started, X/Y in court pixels.</summary>
public record TelemetrySample(double T, double X, double Y);

public record CompleteSessionRequest(
    int PlayerPoints, int BotPoints, int LongestRally, List<TelemetrySample> Samples);

public record CompleteSessionResponse(
    bool Passed, bool WonMatch, double HumanScore, IReadOnlyList<MovementCheck> Checks, string? Token);

public record VerifyTokenRequest(string Token);

public record VerifyTokenResponse(bool Valid, string? Reason);
