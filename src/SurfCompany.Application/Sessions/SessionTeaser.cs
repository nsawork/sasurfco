using SurfCompany.Application.Common.Interfaces;

namespace SurfCompany.Application.Sessions;

/// <summary>
/// Postagens para quem não entrou na conta (feed, perfil público e link direto): a regra fica aqui na API, não só
/// no visual. O visitante recebe as fotos só em versão pequena e borrada, sem legenda e sem comentários;
/// o app mostra o cadeado e pede login. Contagens, pico e autor continuam, para a postagem ter forma.
/// </summary>
public static class SessionTeaser
{
    public static SessionDto ForVisitor(SessionDto session, IImageStorage images) => session with
    {
        Author = session.Author with { AvatarUrl = Blur(session.Author.AvatarUrl, images) },
        Caption = null,
        PhotoUrls = session.PhotoUrls.Select(images.LockedPreviewUrl).Where(url => url.Length > 0).ToList(),
        RecentComments = [],
        IsLocked = true,
    };

    public static SessionPage ForVisitor(SessionPage page, IImageStorage images) =>
        page with { Items = page.Items.Select(session => ForVisitor(session, images)).ToList() };

    private static string? Blur(string? url, IImageStorage images) =>
        url is null ? null : images.LockedPreviewUrl(url) is { Length: > 0 } blurred ? blurred : null;
}
