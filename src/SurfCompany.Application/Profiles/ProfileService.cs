using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using SurfCompany.Application.Common.Exceptions;
using SurfCompany.Application.Common.Images;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Domain.Users;

namespace SurfCompany.Application.Profiles;

public sealed class ProfileService(IAppDbContext db, ICurrentUser currentUser, IImageStorage imageStorage) : IProfileService
{
    private const string AvatarFolder = "surfcompany/avatars";

    private static readonly Expression<Func<UserProfile, ProfileDto>> ToDto = p =>
        new ProfileDto(p.Username, p.DisplayName, p.Bio, p.AvatarUrl, p.CreatedAtUtc);

    // Mesma conversão, já compilada, para objetos que estão em memória.
    private static readonly Func<UserProfile, ProfileDto> ToDtoInMemory = ToDto.Compile();

    public async Task<ProfileDto> GetByUsernameAsync(string username, CancellationToken cancellationToken)
    {
        var normalized = username.Trim().TrimStart('@').ToLowerInvariant();
        return await db.UserProfiles.AsNoTracking()
            .Where(p => p.Username == normalized)
            .Select(ToDto)
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw new NotFoundException("Perfil", username);
    }

    public async Task<ProfileDto> GetMineAsync(CancellationToken cancellationToken)
    {
        var userId = currentUser.RequireUserId();
        return await db.UserProfiles.AsNoTracking()
            .Where(p => p.UserId == userId)
            .Select(ToDto)
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw new NotFoundException("Perfil", userId);
    }

    public async Task<ProfileDto> UpdateMineAsync(UpdateProfileRequest request, CancellationToken cancellationToken)
    {
        var profile = await LoadMineAsync(cancellationToken);
        var newUsername = UserProfile.NormalizeUsername(request.Username);

        if (newUsername != profile.Username &&
            await db.UserProfiles.AnyAsync(p => p.Username == newUsername, cancellationToken))
            throw new ConflictException("Esse nome de usuário já está em uso.");

        profile.UpdateDetails(newUsername, request.DisplayName, request.Bio);
        await db.SaveChangesAsync(cancellationToken);
        return ToDtoInMemory(profile);
    }

    public async Task<ProfileDto> UpdateMyAvatarAsync(Stream content, string fileName, long length, CancellationToken cancellationToken)
    {
        // Valida antes de qualquer coisa: arquivo inválido nunca chega ao armazenamento.
        await ImageValidator.ValidateAsync(content, length, cancellationToken);

        if (!imageStorage.IsConfigured)
            throw new ServiceUnavailableException("O envio de fotos ainda não está configurado no servidor.");

        var profile = await LoadMineAsync(cancellationToken);
        var previousStorageId = profile.AvatarStorageId;

        var stored = await imageStorage.UploadAsync(content, fileName, AvatarFolder, cancellationToken);
        profile.SetAvatar(stored.Url, stored.StorageId);
        await db.SaveChangesAsync(cancellationToken);

        if (previousStorageId is not null)
            await imageStorage.DeleteAsync(previousStorageId, cancellationToken);

        return ToDtoInMemory(profile);
    }

    private async Task<UserProfile> LoadMineAsync(CancellationToken cancellationToken)
    {
        var userId = currentUser.RequireUserId();
        return await db.UserProfiles.SingleOrDefaultAsync(p => p.UserId == userId, cancellationToken)
            ?? throw new NotFoundException("Perfil", userId);
    }
}
