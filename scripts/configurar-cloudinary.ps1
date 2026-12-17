# Guarda as chaves do Cloudinary no user-secrets da API (fora do projeto e fora do git).
# Rode no PowerShell, na pasta do projeto:
#   powershell -ExecutionPolicy Bypass -File scripts\configurar-cloudinary.ps1
# O script só pergunta e guarda; nada é escrito em arquivo do projeto nem mostrado na tela.

$ErrorActionPreference = 'Stop'
$project = Join-Path $PSScriptRoot '..\src\SurfCompany.API'

Write-Host ''
Write-Host 'Configurar Cloudinary (os valores ficam no user-secrets do seu usuario do Windows)' -ForegroundColor Cyan
Write-Host 'Cole cada valor quando for pedido e aperte Enter.' -ForegroundColor Gray
Write-Host ''

$cloudName = (Read-Host 'Cloud name').Trim()
$apiKey = (Read-Host 'API Key').Trim()
# O API Secret e digitado escondido (aparecem asteriscos).
$secure = Read-Host 'API Secret' -AsSecureString
$apiSecret = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)).Trim()

if (-not $cloudName -or -not $apiKey -or -not $apiSecret) {
    Write-Host 'Algum campo ficou vazio. Nada foi salvo; rode de novo.' -ForegroundColor Red
    exit 1
}

dotnet user-secrets set 'Cloudinary:CloudName' $cloudName --project $project | Out-Null
dotnet user-secrets set 'Cloudinary:ApiKey' $apiKey --project $project | Out-Null
dotnet user-secrets set 'Cloudinary:ApiSecret' $apiSecret --project $project | Out-Null
$apiSecret = $null

Write-Host ''
Write-Host 'Pronto! As 3 chaves do Cloudinary foram guardadas.' -ForegroundColor Green
