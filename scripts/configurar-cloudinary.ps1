# Guarda as chaves do Cloudinary no user-secrets da API (fora do projeto e fora do git).
# Rode no PowerShell, na pasta do projeto:
#   powershell -ExecutionPolicy Bypass -File scripts\configurar-cloudinary.ps1
# O script só pergunta e guarda; nada é escrito em arquivo do projeto nem mostrado na tela.

$ErrorActionPreference = 'Stop'
$project = Join-Path $PSScriptRoot '..\src\SurfCompany.API'

Write-Host ''
Write-Host 'Configurar Cloudinary (os valores ficam no user-secrets do seu usuario do Windows)' -ForegroundColor Cyan
Write-Host ''

$cloudName = (Read-Host 'Cole o Cloud name e aperte Enter').Trim()
$apiKey = (Read-Host 'Cole a API Key e aperte Enter').Trim()

# O API Secret e lido direto da area de transferencia: o campo escondido do PowerShell
# as vezes cola so o primeiro caractere. Assim nao precisa colar nem digitar.
Write-Host ''
Write-Host 'Agora COPIE o API Secret no Cloudinary (botao de copiar ou Ctrl+C).' -ForegroundColor Yellow
Read-Host 'Depois de copiar, aperte Enter aqui (nao cole nada)' | Out-Null
$apiSecret = (Get-Clipboard -Raw)
if ($apiSecret) { $apiSecret = $apiSecret.Trim() }

if (-not $cloudName -or -not $apiKey -or -not $apiSecret) {
    Write-Host 'Algum valor ficou vazio. Nada foi salvo; rode de novo.' -ForegroundColor Red
    exit 1
}
if ($apiSecret.Length -lt 20 -or $apiSecret.Contains('*') -or $apiSecret -match '\s') {
    Write-Host "O que esta copiado nao parece um API Secret ($($apiSecret.Length) caracteres). Nada foi salvo." -ForegroundColor Red
    Write-Host 'Copie o API Secret de verdade (letras e numeros, sem asteriscos) e rode de novo.' -ForegroundColor Red
    exit 1
}

dotnet user-secrets set 'Cloudinary:CloudName' $cloudName --project $project | Out-Null
dotnet user-secrets set 'Cloudinary:ApiKey' $apiKey --project $project | Out-Null
dotnet user-secrets set 'Cloudinary:ApiSecret' $apiSecret --project $project | Out-Null
$len = $apiSecret.Length
$apiSecret = $null
Set-Clipboard -Value ' '  # limpa a area de transferencia para o segredo nao ficar copiado

Write-Host ''
Write-Host "Pronto! As 3 chaves do Cloudinary foram guardadas (API Secret com $len caracteres)." -ForegroundColor Green
