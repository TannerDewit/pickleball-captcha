using System.ComponentModel.DataAnnotations;

namespace PickleballCaptcha.Api.Models;

// A difficulty preset. The game reads these as JSON between rounds.
public class BotProfile
{
    public int Id { get; set; }

    [MaxLength(50)]
    public required string Name { get; set; }

    public int ReactionDelayMs { get; set; }    // how long the bot "hesitates" before reacting
    public double MaxPaddleSpeed { get; set; }  // pixels per second
    public double AimErrorPx { get; set; }      // random offset from the perfect intercept position
    public double MissChance { get; set; }      // 0.0 – 1.0
}
