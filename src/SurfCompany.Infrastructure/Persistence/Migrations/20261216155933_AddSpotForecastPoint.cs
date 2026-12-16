using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SurfCompany.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddSpotForecastPoint : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // A previsão guardada da Joaquina veio de uma célula em terra (0 m): apaga para buscar de novo no ponto novo.
            migrationBuilder.Sql("DELETE FROM SpotForecastHours WHERE SpotId = '8f6d2a1e-0b1c-4c5e-9a10-000000000005'");

            migrationBuilder.AddColumn<double>(
                name: "ForecastLatitude",
                table: "SurfSpots",
                type: "float",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "ForecastLongitude",
                table: "SurfSpots",
                type: "float",
                nullable: true);

            migrationBuilder.UpdateData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000003"),
                columns: new[] { "ForecastLatitude", "ForecastLongitude" },
                values: new object[] { null, null });

            migrationBuilder.UpdateData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000004"),
                columns: new[] { "ForecastLatitude", "ForecastLongitude" },
                values: new object[] { null, null });

            migrationBuilder.UpdateData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000005"),
                columns: new[] { "ForecastLatitude", "ForecastLongitude" },
                values: new object[] { -27.640000000000001, -48.350000000000001 });

            migrationBuilder.UpdateData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000006"),
                columns: new[] { "ForecastLatitude", "ForecastLongitude" },
                values: new object[] { null, null });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ForecastLatitude",
                table: "SurfSpots");

            migrationBuilder.DropColumn(
                name: "ForecastLongitude",
                table: "SurfSpots");
        }
    }
}
