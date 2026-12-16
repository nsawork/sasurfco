using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace SurfCompany.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class RemovePortugalSpots : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000001"));

            migrationBuilder.DeleteData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000002"));
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.InsertData(
                table: "SurfSpots",
                columns: new[] { "Id", "Country", "CreatedAtUtc", "Description", "Latitude", "Longitude", "Name", "Region", "Slug" },
                values: new object[,]
                {
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000001"), "Portugal", new DateTime(2026, 12, 15, 0, 0, 0, 0, DateTimeKind.Utc), "Famosa pelas ondas gigantes formadas pelo Canhão da Nazaré.", 39.622827999999998, -9.0834021000000007, "Praia do Norte", "Nazaré, Leiria", "praia-do-norte" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000002"), "Portugal", new DateTime(2026, 12, 15, 0, 0, 0, 0, DateTimeKind.Utc), "Praia principal da vila, abrigada ao sul do promontório do Sítio.", 39.5971841, -9.0733040999999997, "Praia da Nazaré", "Nazaré, Leiria", "praia-da-nazare" }
                });
        }
    }
}
