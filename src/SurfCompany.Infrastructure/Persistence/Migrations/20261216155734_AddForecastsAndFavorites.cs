using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SurfCompany.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddForecastsAndFavorites : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "FavoriteSpots",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    UserId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    SpotId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_FavoriteSpots", x => x.Id);
                    table.ForeignKey(
                        name: "FK_FavoriteSpots_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_FavoriteSpots_SurfSpots_SpotId",
                        column: x => x.SpotId,
                        principalTable: "SurfSpots",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "SpotForecastHours",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    SpotId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    TimeUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    WaveHeightM = table.Column<double>(type: "float", nullable: true),
                    WavePeriodS = table.Column<double>(type: "float", nullable: true),
                    WaveDirectionDeg = table.Column<double>(type: "float", nullable: true),
                    SwellHeightM = table.Column<double>(type: "float", nullable: true),
                    SwellPeriodS = table.Column<double>(type: "float", nullable: true),
                    SwellDirectionDeg = table.Column<double>(type: "float", nullable: true),
                    WindSpeedKmh = table.Column<double>(type: "float", nullable: true),
                    WindDirectionDeg = table.Column<double>(type: "float", nullable: true),
                    WindGustKmh = table.Column<double>(type: "float", nullable: true),
                    Source = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    FetchedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SpotForecastHours", x => x.Id);
                    table.ForeignKey(
                        name: "FK_SpotForecastHours_SurfSpots_SpotId",
                        column: x => x.SpotId,
                        principalTable: "SurfSpots",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_FavoriteSpots_SpotId",
                table: "FavoriteSpots",
                column: "SpotId");

            migrationBuilder.CreateIndex(
                name: "IX_FavoriteSpots_UserId_SpotId",
                table: "FavoriteSpots",
                columns: new[] { "UserId", "SpotId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_SpotForecastHours_SpotId_TimeUtc",
                table: "SpotForecastHours",
                columns: new[] { "SpotId", "TimeUtc" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "FavoriteSpots");

            migrationBuilder.DropTable(
                name: "SpotForecastHours");
        }
    }
}
