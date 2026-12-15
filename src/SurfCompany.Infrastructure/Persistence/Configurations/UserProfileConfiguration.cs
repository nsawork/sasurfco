using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SurfCompany.Domain.Users;
using SurfCompany.Infrastructure.Identity;

namespace SurfCompany.Infrastructure.Persistence.Configurations;

public sealed class UserProfileConfiguration : IEntityTypeConfiguration<UserProfile>
{
    public void Configure(EntityTypeBuilder<UserProfile> builder)
    {
        builder.ToTable("UserProfiles");
        builder.HasKey(p => p.Id);

        builder.Property(p => p.Username).HasMaxLength(UserProfile.UsernameMaxLength).IsRequired();
        builder.Property(p => p.DisplayName).HasMaxLength(UserProfile.DisplayNameMaxLength).IsRequired();
        builder.Property(p => p.Bio).HasMaxLength(UserProfile.BioMaxLength);
        builder.Property(p => p.AvatarUrl).HasMaxLength(UserProfile.AvatarUrlMaxLength);
        builder.Property(p => p.AvatarStorageId).HasMaxLength(UserProfile.AvatarUrlMaxLength);

        // Um perfil por conta e @ único: garantido pelo banco, não só pelo código.
        builder.HasIndex(p => p.UserId).IsUnique();
        builder.HasIndex(p => p.Username).IsUnique();

        builder.HasOne<AppUser>()
            .WithOne()
            .HasForeignKey<UserProfile>(p => p.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
