using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PickleballCaptcha.Api.Data.Migrations;

/// <inheritdoc />
public partial class _20261219235551_WeakerBotProfiles : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.UpdateData(
            table: "BotProfiles",
            keyColumn: "Id",
            keyValue: 1,
            columns: new[] { "AimErrorPx", "MaxPaddleSpeed", "MissChance", "ReactionDelayMs" },
            values: new object[] { 50.0, 190.0, 0.34999999999999998, 550 });

        migrationBuilder.UpdateData(
            table: "BotProfiles",
            keyColumn: "Id",
            keyValue: 2,
            columns: new[] { "AimErrorPx", "MaxPaddleSpeed", "MissChance", "ReactionDelayMs" },
            values: new object[] { 35.0, 250.0, 0.20000000000000001, 400 });

        migrationBuilder.UpdateData(
            table: "BotProfiles",
            keyColumn: "Id",
            keyValue: 3,
            columns: new[] { "AimErrorPx", "MaxPaddleSpeed", "MissChance", "ReactionDelayMs" },
            values: new object[] { 22.0, 310.0, 0.12, 300 });
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.UpdateData(
            table: "BotProfiles",
            keyColumn: "Id",
            keyValue: 1,
            columns: new[] { "AimErrorPx", "MaxPaddleSpeed", "MissChance", "ReactionDelayMs" },
            values: new object[] { 45.0, 230.0, 0.25, 450 });

        migrationBuilder.UpdateData(
            table: "BotProfiles",
            keyColumn: "Id",
            keyValue: 2,
            columns: new[] { "AimErrorPx", "MaxPaddleSpeed", "MissChance", "ReactionDelayMs" },
            values: new object[] { 30.0, 280.0, 0.14999999999999999, 350 });

        migrationBuilder.UpdateData(
            table: "BotProfiles",
            keyColumn: "Id",
            keyValue: 3,
            columns: new[] { "AimErrorPx", "MaxPaddleSpeed", "MissChance", "ReactionDelayMs" },
            values: new object[] { 18.0, 340.0, 0.080000000000000002, 260 });
    }
}
