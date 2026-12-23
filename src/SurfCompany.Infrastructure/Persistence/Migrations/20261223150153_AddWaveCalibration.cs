using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SurfCompany.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddWaveCalibration : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "WaveCalibrationSamples",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    SpotId = table.Column<Guid>(type: "uuid", nullable: false),
                    TimeUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    ModelHeightM = table.Column<double>(type: "double precision", nullable: false),
                    ReferenceHeightM = table.Column<double>(type: "double precision", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_WaveCalibrationSamples", x => x.Id);
                    table.ForeignKey(
                        name: "FK_WaveCalibrationSamples_SurfSpots_SpotId",
                        column: x => x.SpotId,
                        principalTable: "SurfSpots",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_WaveCalibrationSamples_SpotId",
                table: "WaveCalibrationSamples",
                column: "SpotId");
        
            // Primeiras comparações com o Surfguru (23-24/12/2026), feitas pelo Nicolas: modelo Météo-France x Surfguru.
            // Itamambuca: o Surfguru mostrava 0,8 m e depois atualizou para 0,6 m na mesma hora; vale a mais recente.
            migrationBuilder.Sql("""
                INSERT INTO "WaveCalibrationSamples" ("Id", "SpotId", "TimeUtc", "ModelHeightM", "ReferenceHeightM", "CreatedAtUtc")
                SELECT gen_random_uuid(), s."Id", v.t::timestamptz, v.m, v.r, now()
                FROM (VALUES
                    ('maresias',  '2026-12-23T15:00:00Z', 0.58, 0.5),
                    ('sao-pedro', '2026-12-23T15:00:00Z', 0.58, 0.4),
                    ('sao-pedro', '2026-12-24T18:00:00Z', 0.48, 0.3),
                    ('tombo',     '2026-12-23T09:00:00Z', 0.72, 0.4),
                    ('itamambuca','2026-12-23T15:00:00Z', 0.54, 0.6),
                    ('vermelha-do-norte','2026-12-23T15:00:00Z', 0.58, 0.6),
                    ('vermelha-do-centro','2026-12-23T15:00:00Z', 0.58, 0.4),
                    ('bonete',    '2026-12-23T15:00:00Z', 0.76, 0.4)
                ) AS v(slug, t, m, r)
                JOIN "SurfSpots" s ON s."Slug" = v.slug;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "WaveCalibrationSamples");
        }
    }
}
