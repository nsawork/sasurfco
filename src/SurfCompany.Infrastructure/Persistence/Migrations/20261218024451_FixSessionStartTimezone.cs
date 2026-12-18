using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SurfCompany.Infrastructure.Persistence.Migrations
{
    /// <summary>
    /// Conserta sessões criadas antes da correção de fuso: o formulário mandava o horário em UTC ("...Z"),
    /// o .NET convertia para o horário de Brasília e ele era gravado como se fosse UTC (3 h a menos).
    /// Só as nunca editadas foram afetadas (a edição usa JSON, que já vinha certo). Depois de ajustar
    /// o horário, refaz "o mar naquela hora" com a previsão guardada da hora certa (mesmas contas do app:
    /// energia = ρ·g·H²/16 e vento terral/cruzado/maral pela direção da praia).
    /// </summary>
    public partial class FixSessionStartTimezone : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                UPDATE SurfSessions SET StartedAtUtc = DATEADD(hour, 3, StartedAtUtc) WHERE UpdatedAtUtc IS NULL;

                UPDATE s SET
                    Conditions_WaveHeightM = h.WaveHeightM,
                    Conditions_WavePeriodS = h.WavePeriodS,
                    Conditions_WaveDirectionDeg = h.WaveDirectionDeg,
                    Conditions_SwellHeightM = h.SwellHeightM,
                    Conditions_SwellPeriodS = h.SwellPeriodS,
                    Conditions_SwellDirectionDeg = h.SwellDirectionDeg,
                    Conditions_WindSpeedKmh = h.WindSpeedKmh,
                    Conditions_WindDirectionDeg = h.WindDirectionDeg,
                    Conditions_SeaLevelM = ROUND(h.SeaLevelM, 2),
                    Conditions_EnergyJm2 = ROUND(1025 * 9.81 * h.WaveHeightM * h.WaveHeightM / 16, 0),
                    Conditions_WindKind = CASE
                        WHEN h.WindDirectionDeg IS NULL OR sp.BeachFacingDeg IS NULL THEN NULL
                        WHEN ABS((CAST(h.WindDirectionDeg - sp.BeachFacingDeg AS decimal(10, 4)) % 360 + 540) % 360 - 180) <= 45 THEN 'Maral'
                        WHEN ABS((CAST(h.WindDirectionDeg - sp.BeachFacingDeg AS decimal(10, 4)) % 360 + 540) % 360 - 180) >= 135 THEN 'Terral'
                        ELSE 'Cruzado'
                    END
                FROM SurfSessions s
                JOIN SurfSpots sp ON sp.Id = s.SpotId
                JOIN SpotForecastHours h ON h.SpotId = s.SpotId AND h.TimeUtc = DATEADD(hour, DATEDIFF(hour, 0, s.StartedAtUtc), 0)
                WHERE s.UpdatedAtUtc IS NULL;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Volta só o horário (as condições antigas eram da hora errada; não vale a pena restaurar).
            migrationBuilder.Sql("UPDATE SurfSessions SET StartedAtUtc = DATEADD(hour, -3, StartedAtUtc) WHERE UpdatedAtUtc IS NULL;");
        }
    }
}
