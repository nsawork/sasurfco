using System.Collections.Concurrent;
using SurfCompany.Application.Common.Interfaces;

namespace SurfCompany.Tests.Integration.Fakes;

/// <summary>Guarda os e-mails "enviados" para o teste ler o link de redefinição.</summary>
public sealed class FakeEmailSender : IEmailSender
{
    public ConcurrentDictionary<string, string> ResetLinksByEmail { get; } = new(StringComparer.OrdinalIgnoreCase);

    public Task SendPasswordResetAsync(string email, string resetLink, CancellationToken cancellationToken)
    {
        ResetLinksByEmail[email] = resetLink;
        return Task.CompletedTask;
    }
}

/// <summary>Armazenamento de imagens em memória (não chama o Cloudinary).</summary>
public sealed class FakeImageStorage : IImageStorage
{
    public bool IsConfigured { get; set; } = true;
    public ConcurrentBag<string> Deleted { get; } = [];

    public Task<StoredImage> UploadAsync(Stream content, string fileName, string folder, CancellationToken cancellationToken)
    {
        var id = $"{folder}/{Guid.NewGuid():N}";
        return Task.FromResult(new StoredImage($"https://imagens.teste/{id}.jpg", id));
    }

    public Task DeleteAsync(string storageId, CancellationToken cancellationToken)
    {
        Deleted.Add(storageId);
        return Task.CompletedTask;
    }
}

/// <summary>Relógio que o teste pode adiantar (ex.: simular minutos passando).</summary>
public sealed class MutableTimeProvider : TimeProvider
{
    public TimeSpan Offset { get; set; }

    public override DateTimeOffset GetUtcNow() => TimeProvider.System.GetUtcNow() + Offset;
}
