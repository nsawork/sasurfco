using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace SurfCompany.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddGuarujaSpots : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.InsertData(
                table: "SurfSpots",
                columns: new[] { "Id", "BeachFacingDeg", "Country", "CreatedAtUtc", "Description", "ForecastLatitude", "ForecastLongitude", "Latitude", "Longitude", "Name", "Region", "Slug" },
                values: new object[,]
                {
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000008"), 139.0, "Brasil", new DateTime(2026, 12, 18, 0, 0, 0, 0, DateTimeKind.Utc), null, -24.0, -46.0, -23.910129999999999, -46.164458600000003, "São Pedro", "Guarujá, SP", "sao-pedro" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000009"), 149.0, "Brasil", new DateTime(2026, 12, 18, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -24.014329499999999, -46.272582200000002, "Tombo", "Guarujá, SP", "tombo" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000000a"), 151.0, "Brasil", new DateTime(2026, 12, 18, 0, 0, 0, 0, DateTimeKind.Utc), null, null, null, -23.999311899999999, -46.258419500000002, "Pitangueiras", "Guarujá, SP", "pitangueiras" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000000b"), 104.0, "Brasil", new DateTime(2026, 12, 18, 0, 0, 0, 0, DateTimeKind.Utc), null, -24.0, -46.0, -23.9663842, -46.183905099999997, "Pernambuco", "Guarujá, SP", "pernambuco" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000000c"), 124.0, "Brasil", new DateTime(2026, 12, 18, 0, 0, 0, 0, DateTimeKind.Utc), null, -24.0, -46.0, -23.866797300000002, -46.133754799999998, "Praia Branca", "Guarujá, SP", "praia-branca" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000000d"), 80.0, "Brasil", new DateTime(2026, 12, 18, 0, 0, 0, 0, DateTimeKind.Utc), null, -24.0, -46.0, -23.902619300000001, -46.152342699999998, "Iporanga", "Guarujá, SP", "iporanga" }
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000008"));

            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000009"));

            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000000a"));

            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000000b"));

            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000000c"));

            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000000d"));
        }
    }
}
