using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace SurfCompany.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddBaleiaBoraceia : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.InsertData(
                table: "SurfSpots",
                columns: new[] { "Id", "BeachFacingDeg", "Country", "CreatedAtUtc", "Description", "ForecastLatitude", "ForecastLongitude", "Latitude", "Longitude", "Name", "Region", "Slug" },
                values: new object[,]
                {
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000019"), 188.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.776900000000001, -45.674500000000002, "Baleia", "São Sebastião, SP", "baleia" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000001a"), 175.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.760110000000001, -45.837499999999999, "Boracéia", "Bertioga, SP", "boraceia" }
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000019"));

            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000001a"));
        }
    }
}
