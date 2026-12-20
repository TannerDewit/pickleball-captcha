using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PickleballCaptcha.Api.Data.Migrations;

/// <inheritdoc />
public partial class _20261219234942_MatchAndMovementAnalysis : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<int>(
            name: "BotPoints",
            table: "CaptchaAttempts",
            type: "int",
            nullable: false,
            defaultValue: 0);

        migrationBuilder.AddColumn<double>(
            name: "HumanScore",
            table: "CaptchaAttempts",
            type: "float",
            nullable: true);

        migrationBuilder.AddColumn<int>(
            name: "PlayerPoints",
            table: "CaptchaAttempts",
            type: "int",
            nullable: false,
            defaultValue: 0);

        migrationBuilder.AddColumn<DateTime>(
            name: "TokenRedeemedAtUtc",
            table: "CaptchaAttempts",
            type: "datetime2",
            nullable: true);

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

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "BotPoints",
            table: "CaptchaAttempts");

        migrationBuilder.DropColumn(
            name: "HumanScore",
            table: "CaptchaAttempts");

        migrationBuilder.DropColumn(
            name: "PlayerPoints",
            table: "CaptchaAttempts");

        migrationBuilder.DropColumn(
            name: "TokenRedeemedAtUtc",
            table: "CaptchaAttempts");

        migrationBuilder.UpdateData(
            table: "BotProfiles",
            keyColumn: "Id",
            keyValue: 1,
            columns: new[] { "AimErrorPx", "MaxPaddleSpeed", "MissChance", "ReactionDelayMs" },
            values: new object[] { 40.0, 450.0, 0.14999999999999999, 250 });

        migrationBuilder.UpdateData(
            table: "BotProfiles",
            keyColumn: "Id",
            keyValue: 2,
            columns: new[] { "AimErrorPx", "MaxPaddleSpeed", "MissChance", "ReactionDelayMs" },
            values: new object[] { 25.0, 600.0, 0.080000000000000002, 180 });

        migrationBuilder.UpdateData(
            table: "BotProfiles",
            keyColumn: "Id",
            keyValue: 3,
            columns: new[] { "AimErrorPx", "MaxPaddleSpeed", "MissChance", "ReactionDelayMs" },
            values: new object[] { 12.0, 750.0, 0.029999999999999999, 120 });
    }
}
