using CloudinaryDotNet;
using CloudinaryDotNet.Actions;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using SurfCompany.Application.Common.Interfaces;

namespace SurfCompany.Infrastructure.Storage;

/// <summary>Credenciais do Cloudinary (seção "Cloudinary"). Ficam em user-secrets/variáveis de ambiente.</summary>
public sealed class CloudinaryOptions
{
    public const string SectionName = "Cloudinary";

    public string CloudName { get; set; } = string.Empty;
    public string ApiKey { get; set; } = string.Empty;
    public string ApiSecret { get; set; } = string.Empty;

    public bool IsComplete =>
        !string.IsNullOrWhiteSpace(CloudName) && !string.IsNullOrWhiteSpace(ApiKey) && !string.IsNullOrWhiteSpace(ApiSecret);
}

public sealed class CloudinaryImageStorage : IImageStorage
{
    private readonly Cloudinary? _cloudinary;
    private readonly ILogger<CloudinaryImageStorage> _logger;

    public CloudinaryImageStorage(IOptions<CloudinaryOptions> options, ILogger<CloudinaryImageStorage> logger)
    {
        _logger = logger;
        var o = options.Value;
        if (o.IsComplete)
            _cloudinary = new Cloudinary(new Account(o.CloudName, o.ApiKey, o.ApiSecret)) { Api = { Secure = true } };
    }

    public bool IsConfigured => _cloudinary is not null;

    public async Task<StoredImage> UploadAsync(Stream content, string fileName, string folder, CancellationToken cancellationToken)
    {
        var cloudinary = _cloudinary ?? throw new InvalidOperationException("Cloudinary não configurado.");

        var parameters = new ImageUploadParams
        {
            File = new FileDescription(fileName, content),
            Folder = folder,
            UseFilename = false,
            UniqueFilename = true,
            Overwrite = false,
            // Limita o tamanho e regrava a imagem, o que também descarta metadados como a localização do GPS.
            Transformation = new Transformation().Width(1600).Height(1600).Crop("limit").Quality("auto")
        };

        var result = await cloudinary.UploadAsync(parameters, cancellationToken);
        if (result.Error is not null)
        {
            _logger.LogError("Falha no upload para o Cloudinary: {Error}", result.Error.Message);
            throw new InvalidOperationException("Falha ao enviar a imagem.");
        }

        return new StoredImage(result.SecureUrl.ToString(), result.PublicId);
    }

    /// <summary>
    /// Prévia com cadeado: o próprio Cloudinary gera uma versão pequena (400 px), de baixa qualidade e bem borrada
    /// a partir do endereço da original (transformação no meio da URL). Imagem de fora do Cloudinary: sem prévia.
    /// </summary>
    public string LockedPreviewUrl(string url)
    {
        const string marker = "/image/upload/";
        var index = url.IndexOf(marker, StringComparison.Ordinal);
        return index < 0 ? string.Empty : url.Insert(index + marker.Length, LockedTransformation + "/");
    }

    public const string LockedTransformation = "w_400,q_30,e_blur:2000";

    public async Task DeleteAsync(string storageId, CancellationToken cancellationToken)
    {
        if (_cloudinary is null) return;

        var result = await _cloudinary.DestroyAsync(new DeletionParams(storageId) { ResourceType = ResourceType.Image });
        if (result.Error is not null)
            _logger.LogWarning("Não foi possível apagar a imagem antiga {StorageId}: {Error}", storageId, result.Error.Message);
    }
}
