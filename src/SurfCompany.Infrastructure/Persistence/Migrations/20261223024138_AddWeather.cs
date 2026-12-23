using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SurfCompany.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddWeather : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<double>(
                name: "AirTempC",
                table: "SpotForecastHours",
                type: "double precision",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "ApparentTempC",
                table: "SpotForecastHours",
                type: "double precision",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "CloudCoverPct",
                table: "SpotForecastHours",
                type: "double precision",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsDay",
                table: "SpotForecastHours",
                type: "boolean",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "RainChancePct",
                table: "SpotForecastHours",
                type: "double precision",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "RainMm",
                table: "SpotForecastHours",
                type: "double precision",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "UvIndex",
                table: "SpotForecastHours",
                type: "double precision",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "WaterTempC",
                table: "SpotForecastHours",
                type: "double precision",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "WeatherCode",
                table: "SpotForecastHours",
                type: "integer",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AirTempC",
                table: "SpotForecastHours");

            migrationBuilder.DropColumn(
                name: "ApparentTempC",
                table: "SpotForecastHours");

            migrationBuilder.DropColumn(
                name: "CloudCoverPct",
                table: "SpotForecastHours");

            migrationBuilder.DropColumn(
                name: "IsDay",
                table: "SpotForecastHours");

            migrationBuilder.DropColumn(
                name: "RainChancePct",
                table: "SpotForecastHours");

            migrationBuilder.DropColumn(
                name: "RainMm",
                table: "SpotForecastHours");

            migrationBuilder.DropColumn(
                name: "UvIndex",
                table: "SpotForecastHours");

            migrationBuilder.DropColumn(
                name: "WaterTempC",
                table: "SpotForecastHours");

            migrationBuilder.DropColumn(
                name: "WeatherCode",
                table: "SpotForecastHours");
        }
    }
}
