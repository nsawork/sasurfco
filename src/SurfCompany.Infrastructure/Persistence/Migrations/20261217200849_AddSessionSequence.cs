using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SurfCompany.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddSessionSequence : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_SurfSessions_UserId_CreatedAtUtc",
                table: "SurfSessions");

            migrationBuilder.DropIndex(
                name: "IX_SurfSessions_Visibility_CreatedAtUtc_Id",
                table: "SurfSessions");

            migrationBuilder.AddColumn<long>(
                name: "Sequence",
                table: "SurfSessions",
                type: "bigint",
                nullable: false,
                defaultValue: 0L)
                .Annotation("SqlServer:Identity", "1, 1");

            migrationBuilder.CreateIndex(
                name: "IX_SurfSessions_Sequence",
                table: "SurfSessions",
                column: "Sequence",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_SurfSessions_UserId_Sequence",
                table: "SurfSessions",
                columns: new[] { "UserId", "Sequence" });

            migrationBuilder.CreateIndex(
                name: "IX_SurfSessions_Visibility_Sequence",
                table: "SurfSessions",
                columns: new[] { "Visibility", "Sequence" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_SurfSessions_Sequence",
                table: "SurfSessions");

            migrationBuilder.DropIndex(
                name: "IX_SurfSessions_UserId_Sequence",
                table: "SurfSessions");

            migrationBuilder.DropIndex(
                name: "IX_SurfSessions_Visibility_Sequence",
                table: "SurfSessions");

            migrationBuilder.DropColumn(
                name: "Sequence",
                table: "SurfSessions");

            migrationBuilder.CreateIndex(
                name: "IX_SurfSessions_UserId_CreatedAtUtc",
                table: "SurfSessions",
                columns: new[] { "UserId", "CreatedAtUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_SurfSessions_Visibility_CreatedAtUtc_Id",
                table: "SurfSessions",
                columns: new[] { "Visibility", "CreatedAtUtc", "Id" });
        }
    }
}
