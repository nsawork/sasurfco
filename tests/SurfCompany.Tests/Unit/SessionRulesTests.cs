using SurfCompany.Domain.Common;
using SurfCompany.Domain.Sessions;
using SurfCompany.Domain.Social;

namespace SurfCompany.Tests.Unit;

public sealed class SessionRulesTests
{
    private static readonly DateTime Now = new(2026, 12, 17, 15, 0, 0, DateTimeKind.Utc);

    private static SessionDetails Details(DateTime? started = null, int? duration = 90, double? height = 1.2, string? caption = "Altas ondas!") =>
        new(started ?? Now.AddHours(-3), duration, height, caption, SessionVisibility.Public);

    private static SurfSession NewSession() => new(Guid.NewGuid(), Guid.NewGuid(), Details(), null, Now);

    [Fact]
    public void Cria_sessao_valida_e_arredonda_a_altura()
    {
        var session = new SurfSession(Guid.NewGuid(), Guid.NewGuid(), Details(height: 1.26), null, Now);

        Assert.Equal(1.3, session.WaveHeightM);
        Assert.Equal("Altas ondas!", session.Caption);
        Assert.Equal(Now, session.CreatedAtUtc);
    }

    [Fact]
    public void Sessao_no_futuro_e_recusada()
    {
        Assert.Throws<DomainException>(() => new SurfSession(Guid.NewGuid(), Guid.NewGuid(), Details(started: Now.AddHours(2)), null, Now));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(12 * 60 + 1)]
    public void Duracao_fora_do_limite_e_recusada(int minutes)
    {
        Assert.Throws<DomainException>(() => new SurfSession(Guid.NewGuid(), Guid.NewGuid(), Details(duration: minutes), null, Now));
    }

    [Fact]
    public void Legenda_vazia_vira_null_e_legenda_gigante_e_recusada()
    {
        Assert.Null(new SurfSession(Guid.NewGuid(), Guid.NewGuid(), Details(caption: "   "), null, Now).Caption);
        Assert.Throws<DomainException>(() =>
            new SurfSession(Guid.NewGuid(), Guid.NewGuid(), Details(caption: new string('a', SurfSession.CaptionMaxLength + 1)), null, Now));
    }

    [Fact]
    public void No_maximo_cinco_fotos_na_ordem_em_que_entram()
    {
        var session = NewSession();
        for (var i = 0; i < SurfSession.MaxPhotos; i++) session.AddPhoto($"https://img/{i}.jpg", $"id{i}");

        Assert.Equal([0, 1, 2, 3, 4], session.Photos.Select(p => p.Order));
        Assert.Throws<DomainException>(() => session.AddPhoto("https://img/6.jpg", "id6"));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(6.5)]
    [InlineData(10)]
    public void Nota_do_juiz_valida(double score)
    {
        Assert.Equal((decimal)score, new SessionScore(Guid.NewGuid(), Guid.NewGuid(), (decimal)score).Score);
    }

    [Theory]
    [InlineData(-0.1)]
    [InlineData(10.5)]
    [InlineData(6.55)] // mais de uma casa decimal
    public void Nota_do_juiz_invalida_e_recusada(double score)
    {
        Assert.Throws<DomainException>(() => new SessionScore(Guid.NewGuid(), Guid.NewGuid(), (decimal)score));
    }

    [Fact]
    public void Comentario_vazio_e_recusado_e_edicao_marca_a_data()
    {
        Assert.Throws<DomainException>(() => new SessionComment(Guid.NewGuid(), Guid.NewGuid(), "  ", Now));

        var comment = new SessionComment(Guid.NewGuid(), Guid.NewGuid(), " Que tubo! ", Now);
        comment.Edit("Que tubaço!", Now.AddMinutes(5));

        Assert.Equal("Que tubaço!", comment.Text);
        Assert.Equal(Now.AddMinutes(5), comment.UpdatedAtUtc);
    }

    [Fact]
    public void Nao_da_para_seguir_nem_pedir_amizade_para_si_mesmo()
    {
        var me = Guid.NewGuid();
        Assert.Throws<DomainException>(() => new Follow(me, me));
        Assert.Throws<DomainException>(() => new Friendship(me, me, Now));
    }

    [Fact]
    public void So_quem_recebeu_o_pedido_aceita_a_amizade()
    {
        var (ana, bia) = (Guid.NewGuid(), Guid.NewGuid());
        var friendship = new Friendship(ana, bia, Now);

        Assert.Throws<DomainException>(() => friendship.Accept(ana, Now));

        friendship.Accept(bia, Now.AddMinutes(1));
        Assert.Equal(FriendshipStatus.Accepted, friendship.Status);
        Assert.Equal(ana, friendship.OtherThan(bia));
    }
}
