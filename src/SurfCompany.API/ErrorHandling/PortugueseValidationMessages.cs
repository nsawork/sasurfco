using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding.Metadata;

namespace SurfCompany.API.ErrorHandling;

/// <summary>
/// Mensagens de validação em português para TODAS as regras ([Required], [Range], [MaxLength]...),
/// sem o nome técnico do campo (ex.: "WaveHeightM"). Vale para qualquer DTO novo, sem precisar repetir texto.
/// </summary>
public sealed class PortugueseValidationMessages : IValidationMetadataProvider
{
    public void CreateValidationMetadata(ValidationMetadataProviderContext context)
    {
        foreach (var attribute in context.ValidationMetadata.ValidatorMetadata.OfType<ValidationAttribute>())
        {
            // Se o DTO já escreveu a própria mensagem, ela continua valendo.
            if (attribute.ErrorMessage is not null || attribute.ErrorMessageResourceName is not null) continue;

            attribute.ErrorMessage = attribute switch
            {
                RequiredAttribute => "Este campo é obrigatório.",
                RangeAttribute => "O valor deve ficar entre {1} e {2}.",
                MaxLengthAttribute => "Pode ter no máximo {1} caracteres.",
                MinLengthAttribute => "Precisa ter pelo menos {1} caracteres.",
                StringLengthAttribute => "Pode ter no máximo {1} caracteres.",
                EmailAddressAttribute => "Digite um e-mail válido.",
                _ => null
            };
        }
    }

    /// <summary>Liga as mensagens nos controllers, inclusive as de "valor inválido" (ex.: texto onde se espera número).</summary>
    public static void Apply(MvcOptions options)
    {
        options.ModelMetadataDetailsProviders.Add(new PortugueseValidationMessages());

        var messages = options.ModelBindingMessageProvider;
        messages.SetValueIsInvalidAccessor(_ => "Valor inválido.");
        messages.SetAttemptedValueIsInvalidAccessor((_, _) => "Valor inválido.");
        messages.SetNonPropertyAttemptedValueIsInvalidAccessor(_ => "Valor inválido.");
        messages.SetUnknownValueIsInvalidAccessor(_ => "Valor inválido.");
        messages.SetNonPropertyUnknownValueIsInvalidAccessor(() => "Valor inválido.");
        messages.SetValueMustBeANumberAccessor(_ => "Digite um número.");
        messages.SetNonPropertyValueMustBeANumberAccessor(() => "Digite um número.");
        messages.SetMissingBindRequiredValueAccessor(_ => "Este campo é obrigatório.");
        messages.SetMissingKeyOrValueAccessor(() => "Este campo é obrigatório.");
        messages.SetMissingRequestBodyRequiredValueAccessor(() => "Os dados da requisição não foram enviados.");
        messages.SetValueMustNotBeNullAccessor(_ => "Este campo é obrigatório.");
    }
}
