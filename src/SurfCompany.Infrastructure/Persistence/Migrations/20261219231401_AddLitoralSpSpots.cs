using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace SurfCompany.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddLitoralSpSpots : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.InsertData(
                table: "SurfSpots",
                columns: new[] { "Id", "BeachFacingDeg", "Country", "CreatedAtUtc", "Description", "ForecastLatitude", "ForecastLongitude", "Latitude", "Longitude", "Name", "Region", "Slug" },
                values: new object[,]
                {
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000000e"), 185.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.769269999999999, -45.738390000000003, "Juquehy", "São Sebastião, SP", "juquehy" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000000f"), 170.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.778030000000001, -45.652799999999999, "Camburi", "São Sebastião, SP", "camburi" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000010"), 245.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.802800000000001, -45.552669999999999, "Paúba", "São Sebastião, SP", "pauba" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000011"), 121.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, -24.0, -46.0, -23.84686, -46.129080000000002, "Enseada", "Bertioga, SP", "enseada-bertioga" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000012"), 156.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.809000000000001, -46.019939999999998, "Riviera", "Bertioga, SP", "riviera" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000013"), 153.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.789200000000001, -45.983089999999997, "Itaguaré", "Bertioga, SP", "itaguare" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000014"), 140.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.417390000000001, -45.035380000000004, "Vermelha do Norte", "Ubatuba, SP", "vermelha-do-norte" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000015"), 137.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.463529999999999, -45.049140000000001, "Vermelha do Centro", "Ubatuba, SP", "vermelha-do-centro" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000016"), 136.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.472660000000001, -45.065649999999998, "Praia Grande", "Ubatuba, SP", "praia-grande-ubatuba" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000017"), 150.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -24.194500000000001, -46.798180000000002, "Praia do Sonho", "Itanhaém, SP", "praia-do-sonho" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000018"), 183.0, "Brasil", new DateTime(2026, 12, 19, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -24.014389999999999, -46.413829999999997, "Boqueirão", "Praia Grande, SP", "boqueirao" }
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000000e"));

            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000000f"));

            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000010"));

            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000011"));

            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000012"));

            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000013"));

            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000014"));

            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000015"));

            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000016"));

            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000017"));

            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000018"));
        }
    }
}
