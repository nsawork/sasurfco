using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SurfCompany.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddBeachFacing : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<double>(
                name: "BeachFacingDeg",
                table: "SurfSpots",
                type: "float",
                nullable: true);

            migrationBuilder.UpdateData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000003"),
                column: "BeachFacingDeg",
                value: 180.0);

            migrationBuilder.UpdateData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000004"),
                column: "BeachFacingDeg",
                value: 110.0);

            migrationBuilder.UpdateData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000005"),
                column: "BeachFacingDeg",
                value: 95.0);

            migrationBuilder.UpdateData(
                table: "SurfSpots",
                keyColumn: "Id",
                keyValue: new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000006"),
                column: "BeachFacingDeg",
                value: 170.0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "BeachFacingDeg",
                table: "SurfSpots");
        }
    }
}
