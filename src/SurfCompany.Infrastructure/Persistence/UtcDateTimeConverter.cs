using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using SurfCompany.Domain.Common;

namespace SurfCompany.Infrastructure.Persistence;

/// <summary>Grava sempre em UTC e, ao ler do banco, marca a data como UTC (Kind = Utc).</summary>
public sealed class UtcDateTimeConverter() : ValueConverter<DateTime, DateTime>(
    value => UtcTime.Normalize(value),
    value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
