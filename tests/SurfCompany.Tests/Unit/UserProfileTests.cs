using SurfCompany.Application.Common.Images;
using SurfCompany.Domain.Common;
using SurfCompany.Domain.Users;

namespace SurfCompany.Tests.Unit;

public sealed class UserProfileTests
{
    [Theory]
    [InlineData("  @Nicolas_Sa ", "nicolas_sa")]
    [InlineData("surf.br", "surf.br")]
    public void Normaliza_username(string input, string expected) =>
        Assert.Equal(expected, UserProfile.NormalizeUsername(input));

    [Theory]
    [InlineData("ab")]                 // curto demais
    [InlineData("joão")]               // acento
    [InlineData("com espaço")]
    [InlineData("<script>")]
    public void Rejeita_username_invalido(string input) =>
        Assert.Throws<DomainException>(() => UserProfile.NormalizeUsername(input));

    [Fact]
    public void Rejeita_bio_longa_demais()
    {
        var profile = new UserProfile(Guid.NewGuid(), "surfista", "Surfista");
        Assert.Throws<DomainException>(() => profile.UpdateDetails("surfista", "Surfista", new string('a', UserProfile.BioMaxLength + 1)));
    }

    [Fact]
    public void Refresh_token_revogado_deixa_de_estar_ativo()
    {
        var now = DateTime.UtcNow;
        var token = new RefreshToken(Guid.NewGuid(), new string('A', 64), Guid.NewGuid(), now.AddDays(1));
        Assert.True(token.IsActive(now));

        token.Revoke(now);
        Assert.False(token.IsActive(now));
    }

    [Fact]
    public void Refresh_token_expirado_nao_esta_ativo()
    {
        var now = DateTime.UtcNow;
        var token = new RefreshToken(Guid.NewGuid(), new string('A', 64), Guid.NewGuid(), now.AddSeconds(-1));
        Assert.False(token.IsActive(now));
    }
}

public sealed class ImageValidatorTests
{
    [Theory]
    [InlineData(new byte[] { 0xFF, 0xD8, 0xFF, 0xE0 }, "jpg")]
    [InlineData(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }, "png")]
    [InlineData(new byte[] { 0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50 }, "webp")]
    public void Detecta_formato_pelo_conteudo(byte[] header, string expected) =>
        Assert.Equal(expected, ImageValidator.DetectFormat(header));

    [Fact]
    public void Nao_aceita_svg_nem_texto() =>
        Assert.Null(ImageValidator.DetectFormat("<svg xmlns="u8));
}
