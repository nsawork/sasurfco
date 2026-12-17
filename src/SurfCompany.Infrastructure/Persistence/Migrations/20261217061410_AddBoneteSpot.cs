using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SurfCompany.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddBoneteSpot : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.InsertData(
                table: "SurfSpots",
                columns: new[] { "Id", "BeachFacingDeg", "Country", "CreatedAtUtc", "Description", "ForecastLatitude", "ForecastLongitude", "Latitude", "Longitude", "Name", "Region", "Slug" },
                values: new object[] { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000007"), 225.0, "Brasil", new DateTime(2026, 12, 17, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.9180815, -45.344222799999997, "Bonete", "Ilhabela, SP", "bonete" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000007"));
        }
    }
}
