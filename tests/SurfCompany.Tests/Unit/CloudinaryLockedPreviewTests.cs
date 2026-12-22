using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using SurfCompany.Infrastructure.Storage;

namespace SurfCompany.Tests.Unit;

public sealed class CloudinaryLockedPreviewTests
{
    private static readonly CloudinaryImageStorage Storage =
        new(Options.Create(new CloudinaryOptions()), NullLogger<CloudinaryImageStorage>.Instance);

    [Fact]
    public void Previa_com_cadeado_pede_ao_Cloudinary_uma_versao_pequena_e_borrada()
    {
        const string original = "https://res.cloudinary.com/demo/image/upload/v1712/surfcompany/sessions/abc.jpg";

        Assert.Equal(
            "https://res.cloudinary.com/demo/image/upload/w_400,q_30,e_blur:2000/v1712/surfcompany/sessions/abc.jpg",
            Storage.LockedPreviewUrl(original));
    }

    [Fact]
    public void Imagem_de_fora_do_Cloudinary_nao_tem_previa()
    {
        Assert.Equal(string.Empty, Storage.LockedPreviewUrl("https://exemplo.com/foto.jpg"));
    }
}
