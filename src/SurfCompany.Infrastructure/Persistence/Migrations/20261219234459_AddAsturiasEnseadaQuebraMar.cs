using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace SurfCompany.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddAsturiasEnseadaQuebraMar : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.InsertData(
                table: "SurfSpots",
                columns: new[] { "Id", "BeachFacingDeg", "Country", "CreatedAtUtc", "Description", "ForecastLatitude", "ForecastLongitude", "Latitude", "Longitude", "Name", "Region", "Slug" },
                values: new object[,]
                {
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000001b"), 126.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -24.007439999999999, -46.267569999999999, "Astúrias", "Guarujá, SP", "asturias" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000001c"), 169.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.989360000000001, -46.225459999999998, "Enseada", "Guarujá, SP", "enseada-guaruja" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000001d"), 177.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.9712, -46.350000000000001, "Quebra-Mar", "Santos, SP", "quebra-mar" }
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000001b"));

            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000001c"));

            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000001d"));
        }
    }
}
