namespace SurfCompany.Application.Forecasts;

/// <summary>Uma maré cheia (IsHigh) ou seca, com o horário e a altura em relação ao nível médio do mar.</summary>
public sealed record TideExtremeDto(DateTime TimeUtc, double HeightM, bool IsHigh);

/// <summary>
/// Transforma o nível do mar estimado (que vem "tremido" do modelo) em uma curva suave
/// e numa lista de cheias e secas confiáveis.
/// É uma classe estática: só contas, sem banco nem internet, por isso é fácil de testar.
/// </summary>
public static class TideAnalyzer
{
    /// <summary>Cheia e seca vizinhas com menos que isso de diferença são só "tremido" do modelo.</summary>
    public const double MinRangeM = 0.1;

    /// <summary>Cheia e seca vizinhas mais perto que isso também são "tremido" (a maré real leva ~6 h).</summary>
    public static readonly TimeSpan MinGap = TimeSpan.FromHours(3);

    /// <summary>Média de 3 horas centrada em cada hora (como um "borrão" leve que tira os picos pequenos).</summary>
    public static double?[] Smooth(IReadOnlyList<double?> levels)
    {
        var result = new double?[levels.Count];
        for (var i = 0; i < levels.Count; i++)
        {
            if (levels[i] is null) continue;

            double sum = 0;
            var count = 0;
            for (var j = Math.Max(0, i - 1); j <= Math.Min(levels.Count - 1, i + 1); j++)
            {
                if (levels[j] is { } value)
                {
                    sum += value;
                    count++;
                }
            }
            result[i] = sum / count;
        }
        return result;
    }

    /// <summary>Acha as cheias e secas numa curva já suavizada (times e levels na mesma ordem).</summary>
    public static IReadOnlyList<TideExtremeDto> FindExtremes(IReadOnlyList<DateTime> times, IReadOnlyList<double?> levels)
    {
        // 1) Todo topo e todo fundo da curva vira candidato.
        var candidates = new List<(int Index, double Level, bool IsHigh)>();
        for (var i = 1; i < levels.Count - 1; i++)
        {
            if (levels[i - 1] is not { } before || levels[i] is not { } level || levels[i + 1] is not { } after) continue;
            if (level > before && level >= after) candidates.Add((i, level, true));
            else if (level < before && level <= after) candidates.Add((i, level, false));
        }

        // 2) Tira os "tremidos": enquanto houver uma dupla vizinha (cheia + seca) pequena demais
        //    ou perto demais, remove a dupla mais fraca. Assim sobram só as marés de verdade.
        while (true)
        {
            MergeSameKind(candidates);

            var weakest = -1;
            var weakestRange = double.MaxValue;
            for (var i = 0; i < candidates.Count - 1; i++)
            {
                var range = Math.Abs(candidates[i].Level - candidates[i + 1].Level);
                var gap = times[candidates[i + 1].Index] - times[candidates[i].Index];
                if ((range < MinRangeM || gap < MinGap) && range < weakestRange)
                {
                    weakest = i;
                    weakestRange = range;
                }
            }
            if (weakest < 0) break;
            candidates.RemoveRange(weakest, 2);
        }

        // 3) O topo real quase nunca cai na hora cheia: uma parábola pelos 3 pontos acha o minuto certo.
        return candidates.Select(c => Refine(times, levels, c.Index, c.IsHigh)).ToList();
    }

    /// <summary>Duas cheias (ou duas secas) seguidas: fica só a mais alta (ou a mais baixa).</summary>
    private static void MergeSameKind(List<(int Index, double Level, bool IsHigh)> candidates)
    {
        for (var i = 0; i < candidates.Count - 1;)
        {
            var (a, b) = (candidates[i], candidates[i + 1]);
            if (a.IsHigh != b.IsHigh)
            {
                i++;
                continue;
            }
            var keepFirst = a.IsHigh ? a.Level >= b.Level : a.Level <= b.Level;
            candidates.RemoveAt(keepFirst ? i + 1 : i);
        }
    }

    private static TideExtremeDto Refine(IReadOnlyList<DateTime> times, IReadOnlyList<double?> levels, int i, bool isHigh)
    {
        var (a, b, c) = (levels[i - 1]!.Value, levels[i]!.Value, levels[i + 1]!.Value);
        var curvature = a - 2 * b + c;
        var offset = curvature == 0 ? 0 : Math.Clamp(0.5 * (a - c) / curvature, -0.5, 0.5);
        var step = (times[i + 1] - times[i - 1]) / 2;
        // Arredonda para o minuto (o resultado da conta tem frações de segundo).
        var ticks = (times[i] + step * offset).Ticks;
        var time = new DateTime((ticks + TimeSpan.TicksPerMinute / 2) / TimeSpan.TicksPerMinute * TimeSpan.TicksPerMinute, DateTimeKind.Utc);
        return new TideExtremeDto(time, Math.Round(b - 0.25 * (a - c) * offset, 2), isHigh);
    }
}
