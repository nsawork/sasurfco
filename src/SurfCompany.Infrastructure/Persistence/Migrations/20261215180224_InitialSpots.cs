using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace SurfCompany.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class InitialSpots : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "SurfSpots",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Name = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    Slug = table.Column<string>(type: "nvarchar(140)", maxLength: 140, nullable: false),
                    Region = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    Country = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    Latitude = table.Column<double>(type: "float", nullable: false),
                    Longitude = table.Column<double>(type: "float", nullable: false),
                    Description = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SurfSpots", x => x.Id);
                });

            migrationBuilder.InsertData(
                table: "SurfSpots",
                columns: new[] { "Id", "Country", "CreatedAtUtc", "Description", "Latitude", "Longitude", "Name", "Region", "Slug" },
                values: new object[,]
                {
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000001"), "Portugal", new DateTime(2026, 12, 15, 0, 0, 0, 0, DateTimeKind.Utc), "Famosa pelas ondas gigantes formadas pelo Canhão da Nazaré.", 39.622827999999998, -9.0834021000000007, "Praia do Norte", "Nazaré, Leiria", "praia-do-norte" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000002"), "Portugal", new DateTime(2026, 12, 15, 0, 0, 0, 0, DateTimeKind.Utc), "Praia principal da vila, abrigada ao sul do promontório do Sítio.", 39.5971841, -9.0733040999999997, "Praia da Nazaré", "Nazaré, Leiria", "praia-da-nazare" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000003"), "Brasil", new DateTime(2026, 12, 15, 0, 0, 0, 0, DateTimeKind.Utc), null, -23.793113900000002, -45.557212399999997, "Maresias", "São Sebastião, SP", "maresias" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000004"), "Brasil", new DateTime(2026, 12, 15, 0, 0, 0, 0, DateTimeKind.Utc), null, -23.401146900000001, -45.001301300000002, "Itamambuca", "Ubatuba, SP", "itamambuca" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000005"), "Brasil", new DateTime(2026, 12, 15, 0, 0, 0, 0, DateTimeKind.Utc), null, -27.634280499999999, -48.454351699999997, "Joaquina", "Florianópolis, SC", "joaquina" },
                    { new Guid("8f6d2a1e-0b1c-4c5e-9a10-000000000006"), "Brasil", new DateTime(2026, 12, 15, 0, 0, 0, 0, DateTimeKind.Utc), null, -22.9359818, -42.482545700000003, "Itaúna", "Saquarema, RJ", "itauna" }
                });

            migrationBuilder.CreateIndex(
                name: "IX_SurfSpots_Slug",
                table: "SurfSpots",
                column: "Slug",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "SurfSpots");
        }
    }
}
