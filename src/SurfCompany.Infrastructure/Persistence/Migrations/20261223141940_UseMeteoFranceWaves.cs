using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SurfCompany.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class UseMeteoFranceWaves : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Modelo de ondas trocado (GFS Wave -> Météo-France): marca toda a previsão guardada como antiga para
            // o worker buscar de novo já no modelo novo e nos pontos de cada praia.
            migrationBuilder.Sql("UPDATE \"SpotForecastHours\" SET \"FetchedAtUtc\" = '2000-01-01'");

            migrationBuilder.UpdateData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000005"),
                columns: new[] { "ForecastLatitude", "ForecastLongitude" },
                values: new object[] { null, null });

            migrationBuilder.UpdateData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000008"),
                columns: new[] { "ForecastLatitude", "ForecastLongitude" },
                values: new object[] { null, null });

            migrationBuilder.UpdateData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000000b"),
                columns: new[] { "ForecastLatitude", "ForecastLongitude" },
                values: new object[] { null, null });

            migrationBuilder.UpdateData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000000c"),
                columns: new[] { "ForecastLatitude", "ForecastLongitude" },
                values: new object[] { null, null });

            migrationBuilder.UpdateData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000000d"),
                columns: new[] { "ForecastLatitude", "ForecastLongitude" },
                values: new object[] { null, null });

            migrationBuilder.UpdateData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000011"),
                columns: new[] { "ForecastLatitude", "ForecastLongitude" },
                values: new object[] { null, null });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.UpdateData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000005"),
                columns: new[] { "ForecastLatitude", "ForecastLongitude" },
                values: new object[] { -27.640000000000001, -48.350000000000001 });

            migrationBuilder.UpdateData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000008"),
                columns: new[] { "ForecastLatitude", "ForecastLongitude" },
                values: new object[] { -24.0, -46.0 });

            migrationBuilder.UpdateData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000000b"),
                columns: new[] { "ForecastLatitude", "ForecastLongitude" },
                values: new object[] { -24.0, -46.0 });

            migrationBuilder.UpdateData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000000c"),
                columns: new[] { "ForecastLatitude", "ForecastLongitude" },
                values: new object[] { -24.0, -46.0 });

            migrationBuilder.UpdateData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-00000000000d"),
                columns: new[] { "ForecastLatitude", "ForecastLongitude" },
                values: new object[] { -24.0, -46.0 });

            migrationBuilder.UpdateData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000011"),
                columns: new[] { "ForecastLatitude", "ForecastLongitude" },
                values: new object[] { -24.0, -46.0 });
        }
    }
}
