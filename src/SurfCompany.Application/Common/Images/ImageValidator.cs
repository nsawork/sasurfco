using SurfCompany.Application.Common.Exceptions;

namespace SurfCompany.Application.Common.Images;

/// <summary>
/// Valida imagens enviadas pelos usuários pelo conteúdo real do arquivo (assinatura dos primeiros bytes),
/// não pela extensão ou pelo Content-Type, que o cliente pode falsificar.
/// </summary>
public static class ImageValidator
{
    public const long MaxBytes = 5 * 1024 * 1024;

    public static async Task<string> ValidateAsync(Stream content, long length, CancellationToken cancellationToken)
    {
        if (length <= 0) throw new ValidationException("file", "O arquivo está vazio.");
        if (length > MaxBytes) throw new ValidationException("file", "A imagem pode ter no máximo 5 MB.");

        var header = new byte[12];
        var read = await content.ReadAtLeastAsync(header, header.Length, throwOnEndOfStream: false, cancellationToken);
        if (content.CanSeek) content.Position = 0;

        return DetectFormat(header.AsSpan(0, read))
            ?? throw new ValidationException("file", "Formato não suportado. Envie JPG, PNG ou WEBP.");
    }

    /// <summary>Retorna "jpg", "png", "webp" ou null.</summary>
    public static string? DetectFormat(ReadOnlySpan<byte> header)
    {
        if (header.Length >= 3 && header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF) return "jpg";
        if (header.Length >= 8 && header[..8].SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A })) return "png";
        if (header.Length >= 12 && header[..4].SequenceEqual("RIFF"u8) && header[8..12].SequenceEqual("WEBP"u8)) return "webp";
        return null;
    }
}
