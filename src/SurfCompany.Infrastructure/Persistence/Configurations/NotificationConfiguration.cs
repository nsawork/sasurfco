using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SurfCompany.Domain.Notifications;
using SurfCompany.Domain.Sessions;
using SurfCompany.Infrastructure.Identity;

namespace SurfCompany.Infrastructure.Persistence.Configurations;

public sealed class NotificationConfiguration : IEntityTypeConfiguration<Notification>
{
    public void Configure(EntityTypeBuilder<Notification> builder)
    {
        builder.ToTable("Notifications");
        builder.HasKey(n => n.Id);
        builder.Property(n => n.Type).HasConversion<string>().HasMaxLength(24);
        builder.Property(n => n.WindKind).HasConversion<string>().HasMaxLength(16);
        builder.Property(n => n.AlertKind).HasConversion<string>().HasMaxLength(16);
        builder.Property(n => n.Score).HasPrecision(3, 1);
        builder.Property(n => n.SpotSlug).HasMaxLength(140);
        builder.Property(n => n.AchievementId).HasMaxLength(160);

        builder.HasIndex(n => new { n.RecipientId, n.CreatedAtUtc }); // "meus avisos, dos mais novos"
        builder.HasIndex(n => new { n.RecipientId, n.ReadAtUtc });    // contador de não lidos
        builder.HasIndex(n => n.ActorId);
        builder.HasIndex(n => n.CommentId);

        // Só a sessão apaga em cascata (ver a regra no topo de SessionConfiguration.cs). Os avisos de um comentário
        // apagado são removidos pelo serviço; o CommentId fica sem ligação para não criar outra rota de cascata.
        builder.HasOne<SurfSession>().WithMany().HasForeignKey(n => n.SessionId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<AppUser>().WithMany().HasForeignKey(n => n.RecipientId).OnDelete(DeleteBehavior.NoAction);
        builder.HasOne<AppUser>().WithMany().HasForeignKey(n => n.ActorId).OnDelete(DeleteBehavior.NoAction);
    }
}

public sealed class PushDeviceConfiguration : IEntityTypeConfiguration<PushDevice>
{
    public void Configure(EntityTypeBuilder<PushDevice> builder)
    {
        builder.ToTable("PushDevices");
        builder.HasKey(d => d.Id);
        builder.Property(d => d.Endpoint).HasMaxLength(1024);
        builder.Property(d => d.P256dh).HasMaxLength(256);
        builder.Property(d => d.Auth).HasMaxLength(64);
        builder.HasIndex(d => d.Endpoint).IsUnique(); // cada aparelho uma vez só
        builder.HasIndex(d => d.UserId);
        // Conta apagada leva junto os aparelhos dela.
        builder.HasOne<AppUser>().WithMany().HasForeignKey(d => d.UserId).OnDelete(DeleteBehavior.Cascade);
    }
}
