using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SurfCompany.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddSeaLevel : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "Source",
                table: "SpotForecastHours",
                type: "nvarchar(160)",
                maxLength: 160,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(80)",
                oldMaxLength: 80);

            migrationBuilder.AddColumn<double>(
                name: "SeaLevelM",
                table: "SpotForecastHours",
                type: "float",
                nullable: true);

            // Marca a previsão guardada como velha: na próxima visita ela é buscada de novo, já com a maré.
            migrationBuilder.Sql("UPDATE SpotForecastHours SET FetchedAtUtc = '2000-01-01'");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("UPDATE SpotForecastHours SET Source = LEFT(Source, 80)");

            migrationBuilder.DropColumn(
                name: "SeaLevelM",
                table: "SpotForecastHours");

            migrationBuilder.AlterColumn<string>(
                name: "Source",
                table: "SpotForecastHours",
                type: "nvarchar(80)",
                maxLength: 80,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(160)",
                oldMaxLength: 160);
        }
    }
}
