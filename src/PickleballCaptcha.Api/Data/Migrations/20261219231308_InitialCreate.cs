using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace PickleballCaptcha.Api.Data.Migrations;

/// <inheritdoc />
public partial class _20261219231308_InitialCreate : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "BotProfiles",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                Name = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                ReactionDelayMs = table.Column<int>(type: "int", nullable: false),
                MaxPaddleSpeed = table.Column<double>(type: "float", nullable: false),
                AimErrorPx = table.Column<double>(type: "float", nullable: false),
                MissChance = table.Column<double>(type: "float", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_BotProfiles", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "CaptchaAttempts",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                BotProfileId = table.Column<int>(type: "int", nullable: false),
                StartedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                CompletedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: true),
                Passed = table.Column<bool>(type: "bit", nullable: true),
                RallyLength = table.Column<int>(type: "int", nullable: false),
                PeakCursorAcceleration = table.Column<double>(type: "float", nullable: false),
                CompletionTimeMs = table.Column<int>(type: "int", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_CaptchaAttempts", x => x.Id);
                table.ForeignKey(
                    name: "FK_CaptchaAttempts_BotProfiles_BotProfileId",
                    column: x => x.BotProfileId,
                    principalTable: "BotProfiles",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.InsertData(
            table: "BotProfiles",
            columns: new[] { "Id", "AimErrorPx", "MaxPaddleSpeed", "MissChance", "Name", "ReactionDelayMs" },
            values: new object[,]
            {
                { 1, 40.0, 450.0, 0.14999999999999999, "Easy", 250 },
                { 2, 25.0, 600.0, 0.080000000000000002, "Medium", 180 },
                { 3, 12.0, 750.0, 0.029999999999999999, "Hard", 120 }
            });

        migrationBuilder.CreateIndex(
            name: "IX_BotProfiles_Name",
            table: "BotProfiles",
            column: "Name",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_CaptchaAttempts_BotProfileId",
            table: "CaptchaAttempts",
            column: "BotProfileId");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "CaptchaAttempts");

        migrationBuilder.DropTable(
            name: "BotProfiles");
    }
}
