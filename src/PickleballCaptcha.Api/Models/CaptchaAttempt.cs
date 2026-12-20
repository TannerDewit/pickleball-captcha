namespace PickleballCaptcha.Api.Models;

// One row per CAPTCHA session.
public class CaptchaAttempt
{
    public Guid Id { get; set; }                 // doubles as the session ID
    public int BotProfileId { get; set; }        // foreign key
    public BotProfile? BotProfile { get; set; }  // navigation property

    public DateTime StartedAtUtc { get; set; }
    public DateTime? CompletedAtUtc { get; set; }
    public bool? Passed { get; set; }            // null = still in progress
    public int PlayerPoints { get; set; }
    public int BotPoints { get; set; }
    public int RallyLength { get; set; }         // longest rally in the match
    public double PeakCursorAcceleration { get; set; }
    public double? HumanScore { get; set; }      // 0–1, from the movement analysis
    public int? CompletionTimeMs { get; set; }
    public DateTime? TokenRedeemedAtUtc { get; set; } // tokens are single-use
}
