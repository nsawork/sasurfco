namespace SurfCompany.Application.Common.Interfaces;

public sealed record StoredImage(string Url, string StorageId);

/// <summary>
/// Armazenamento externo de imagens (hoje Cloudinary). Trocar de provedor = nova implementação desta interface.
/// </summary>
public interface IImageStorage
{
    bool IsConfigured { get; }

    Task<StoredImage> UploadAsync(Stream content, string fileName, string folder, CancellationToken cancellationToken);

    Task DeleteAsync(string storageId, CancellationToken cancellationToken);
}
