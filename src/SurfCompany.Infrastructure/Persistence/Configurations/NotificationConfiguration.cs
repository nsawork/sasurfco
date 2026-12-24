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
