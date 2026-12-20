using Microsoft.EntityFrameworkCore;
using PickleballCaptcha.Api.Models;

namespace PickleballCaptcha.Api.Data;

public class CaptchaDbContext(DbContextOptions<CaptchaDbContext> options) : DbContext(options)
{
    public DbSet<BotProfile> BotProfiles => Set<BotProfile>();
    public DbSet<CaptchaAttempt> CaptchaAttempts => Set<CaptchaAttempt>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<BotProfile>().HasIndex(p => p.Name).IsUnique();

        // Seed data: these rows are inserted by the migrations.
        // ReactionDelayMs: pause before the bot reacts to your shot.
        // MaxPaddleSpeed:  how fast it can run (px/s).
        // AimErrorPx:      random error on where it aims, so it sometimes hits out.
        // MissChance:      chance it misreads a shot completely and whiffs.
        modelBuilder.Entity<BotProfile>().HasData(
            new BotProfile { Id = 1, Name = "Easy",   ReactionDelayMs = 550, MaxPaddleSpeed = 190, AimErrorPx = 50, MissChance = 0.35 },
            new BotProfile { Id = 2, Name = "Medium", ReactionDelayMs = 400, MaxPaddleSpeed = 250, AimErrorPx = 35, MissChance = 0.20 },
            new BotProfile { Id = 3, Name = "Hard",   ReactionDelayMs = 300, MaxPaddleSpeed = 310, AimErrorPx = 22, MissChance = 0.12 });
    }
}
