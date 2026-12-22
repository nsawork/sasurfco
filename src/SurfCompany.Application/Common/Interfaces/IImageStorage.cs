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

    /// <summary>
    /// Versão pequena e bem borrada de uma imagem, para quem não entrou na conta (postagens com cadeado).
    /// A original nunca vai para o visitante. Vazio = não dá para gerar a prévia (a imagem é omitida).
    /// </summary>
    string LockedPreviewUrl(string url);
}
