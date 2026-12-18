namespace SurfCompany.Domain.Common;

/// <summary>
/// Garante que um horário está em UTC. O .NET às vezes entrega um horário com "Z" já convertido para o fuso
/// do servidor (Kind = Local): esse volta para UTC. Sem fuso nenhum (Unspecified), é tratado como UTC.
/// </summary>
public static class UtcTime
{
    public static DateTime Normalize(DateTime value) => value.Kind switch
    {
        DateTimeKind.Local => value.ToUniversalTime(),
        DateTimeKind.Unspecified => DateTime.SpecifyKind(value, DateTimeKind.Utc),
        _ => value
    };
}
