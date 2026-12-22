using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SurfCompany.Domain.Sessions;
using SurfCompany.Domain.Social;
using SurfCompany.Domain.Spots;
using SurfCompany.Infrastructure.Identity;

namespace SurfCompany.Infrastructure.Persistence.Configurations;

// Regra herdada da época do SQL Server (mantida no Postgres): duas "rotas" de exclusão em cascata não podem chegar à mesma tabela
// (ex.: apagar um usuário apagaria a curtida pelo usuário E pela sessão dele). Por isso, nas tabelas
// que apontam para a sessão e para o usuário, só a ligação com a sessão apaga em cascata.

public sealed class SurfSessionConfiguration : IEntityTypeConfiguration<SurfSession>
{
    public void Configure(EntityTypeBuilder<SurfSession> builder)
    {
        builder.ToTable("SurfSessions");
        builder.HasKey(s => s.Id);
        builder.Property(s => s.Caption).HasMaxLength(SurfSession.CaptionMaxLength);
        builder.Property(s => s.Visibility).HasConversion<string>().HasMaxLength(16);
        builder.Property(s => s.Sequence).UseIdentityColumn(); // o banco numera: 1, 2, 3...
        builder.HasIndex(s => s.Sequence).IsUnique();

        // Condições da previsão copiadas para a própria tabela (colunas Conditions_...), sem tabela extra.
        builder.OwnsOne(s => s.Conditions, c =>
        {
            c.Property(x => x.WindKind).HasConversion<string>().HasMaxLength(16);
        });

        // Fotos: lista guardada no campo privado _photos; apagar a sessão apaga as linhas das fotos.
        builder.HasMany(s => s.Photos).WithOne().HasForeignKey(p => p.SessionId).OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(s => s.Photos).UsePropertyAccessMode(PropertyAccessMode.Field);

        builder.HasOne<AppUser>().WithMany().HasForeignKey(s => s.UserId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<SurfSpot>().WithMany().HasForeignKey(s => s.SpotId).OnDelete(DeleteBehavior.Restrict);

        // Feed (públicas, mais novas primeiro) e perfil (sessões de uma pessoa, mais novas primeiro).
        builder.HasIndex(s => new { s.Visibility, s.Sequence });
        builder.HasIndex(s => new { s.UserId, s.Sequence });
    }
}

public sealed class SessionPhotoConfiguration : IEntityTypeConfiguration<SessionPhoto>
{
    public void Configure(EntityTypeBuilder<SessionPhoto> builder)
    {
        builder.ToTable("SessionPhotos");
        builder.HasKey(p => p.Id);
        builder.Property(p => p.Url).HasMaxLength(500).IsRequired();
        builder.Property(p => p.StorageId).HasMaxLength(300).IsRequired();
        builder.HasIndex(p => new { p.SessionId, p.Order });
    }
}

public sealed class SessionLikeConfiguration : IEntityTypeConfiguration<SessionLike>
{
    public void Configure(EntityTypeBuilder<SessionLike> builder)
    {
        builder.ToTable("SessionLikes");
        builder.HasKey(l => l.Id);
        builder.HasIndex(l => new { l.SessionId, l.UserId }).IsUnique(); // 1 curtida por pessoa
        builder.HasIndex(l => l.UserId);
        builder.HasOne<SurfSession>().WithMany().HasForeignKey(l => l.SessionId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<AppUser>().WithMany().HasForeignKey(l => l.UserId).OnDelete(DeleteBehavior.NoAction);
    }
}

public sealed class SessionCommentConfiguration : IEntityTypeConfiguration<SessionComment>
{
    public void Configure(EntityTypeBuilder<SessionComment> builder)
    {
        builder.ToTable("SessionComments");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.Text).HasMaxLength(SessionComment.TextMaxLength).IsRequired();
        builder.HasIndex(c => new { c.SessionId, c.CreatedAtUtc });
        builder.HasIndex(c => c.UserId);
        builder.HasOne<SurfSession>().WithMany().HasForeignKey(c => c.SessionId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<AppUser>().WithMany().HasForeignKey(c => c.UserId).OnDelete(DeleteBehavior.NoAction);
        // Respostas: sem cascata dentro da mesma tabela (regra herdada do SQL Server); o serviço apaga as respostas antes.
        builder.HasIndex(c => c.ParentCommentId);
        builder.HasOne<SessionComment>().WithMany().HasForeignKey(c => c.ParentCommentId).OnDelete(DeleteBehavior.NoAction);
    }
}

public sealed class CommentLikeConfiguration : IEntityTypeConfiguration<CommentLike>
{
    public void Configure(EntityTypeBuilder<CommentLike> builder)
    {
        builder.ToTable("CommentLikes");
        builder.HasKey(l => l.Id);
        builder.HasIndex(l => new { l.CommentId, l.UserId }).IsUnique(); // 1 curtida por pessoa
        builder.HasIndex(l => l.UserId);
        builder.HasOne<SessionComment>().WithMany().HasForeignKey(l => l.CommentId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<AppUser>().WithMany().HasForeignKey(l => l.UserId).OnDelete(DeleteBehavior.NoAction);
    }
}

public sealed class SessionScoreConfiguration : IEntityTypeConfiguration<SessionScore>
{
    public void Configure(EntityTypeBuilder<SessionScore> builder)
    {
        builder.ToTable("SessionScores");
        builder.HasKey(s => s.Id);
        builder.Property(s => s.Score).HasPrecision(3, 1); // 0,0 a 10,0
        builder.HasIndex(s => new { s.SessionId, s.UserId }).IsUnique(); // 1 nota por juiz
        builder.HasIndex(s => s.UserId);
        builder.HasOne<SurfSession>().WithMany().HasForeignKey(s => s.SessionId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<AppUser>().WithMany().HasForeignKey(s => s.UserId).OnDelete(DeleteBehavior.NoAction);
    }
}

public sealed class ContentReportConfiguration : IEntityTypeConfiguration<ContentReport>
{
    public void Configure(EntityTypeBuilder<ContentReport> builder)
    {
        builder.ToTable("ContentReports");
        builder.HasKey(r => r.Id);
        builder.Property(r => r.TargetType).HasConversion<string>().HasMaxLength(16);
        builder.Property(r => r.Reason).HasMaxLength(ContentReport.ReasonMaxLength).IsRequired();
        // A mesma pessoa não denuncia o mesmo conteúdo duas vezes.
        builder.HasIndex(r => new { r.ReporterId, r.TargetType, r.TargetId }).IsUnique();
        builder.HasOne<AppUser>().WithMany().HasForeignKey(r => r.ReporterId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class FollowConfiguration : IEntityTypeConfiguration<Follow>
{
    public void Configure(EntityTypeBuilder<Follow> builder)
    {
        builder.ToTable("Follows");
        builder.HasKey(f => f.Id);
        builder.HasIndex(f => new { f.FollowerId, f.FolloweeId }).IsUnique();
        builder.HasIndex(f => f.FolloweeId); // "quem me segue"
        builder.HasOne<AppUser>().WithMany().HasForeignKey(f => f.FollowerId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<AppUser>().WithMany().HasForeignKey(f => f.FolloweeId).OnDelete(DeleteBehavior.NoAction);
    }
}

public sealed class FriendshipConfiguration : IEntityTypeConfiguration<Friendship>
{
    public void Configure(EntityTypeBuilder<Friendship> builder)
    {
        builder.ToTable("Friendships");
        builder.HasKey(f => f.Id);
        builder.Property(f => f.Status).HasConversion<string>().HasMaxLength(16);
        builder.HasIndex(f => new { f.RequesterId, f.AddresseeId }).IsUnique();
        builder.HasIndex(f => new { f.AddresseeId, f.Status }); // "pedidos que recebi"
        builder.HasOne<AppUser>().WithMany().HasForeignKey(f => f.RequesterId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<AppUser>().WithMany().HasForeignKey(f => f.AddresseeId).OnDelete(DeleteBehavior.NoAction);
    }
}
