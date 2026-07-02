$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$appRoot = Join-Path $projectRoot "app"
$vercelProject = Join-Path $appRoot ".vercel\project.json"

Set-Location $appRoot

Write-Host "Diretorio de publicacao: $appRoot" -ForegroundColor DarkGray
Write-Host "Somente a pasta app sera enviada." -ForegroundColor DarkGray

if (-not (Test-Path -LiteralPath $vercelProject)) {
  Write-Host "Reconectando ao projeto Vercel radar-eleitoral..." -ForegroundColor Cyan
  npx vercel link --project radar-eleitoral --yes
  if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $vercelProject)) {
    throw "Nao foi possivel vincular a pasta app ao projeto Vercel radar-eleitoral."
  }
}

Write-Host "Validando build do Radar..." -ForegroundColor Cyan
npm run build
if ($LASTEXITCODE -ne 0) {
  throw "Build reprovado. Deploy cancelado."
}

Write-Host "Publicando o projeto radar-eleitoral..." -ForegroundColor Cyan
npx vercel --prod --force --yes
if ($LASTEXITCODE -ne 0) {
  throw "Deploy Vercel falhou."
}

Write-Host ""
Write-Host "RADAR PUBLICADO COM SUCESSO" -ForegroundColor Green
Write-Host "https://radareleitoral.ia.br"
