$ErrorActionPreference = "Stop"

Set-Location (Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path))

$envPath = Join-Path (Get-Location) ".env"
if (-not (Test-Path -LiteralPath $envPath)) {
  throw "Arquivo .env nao encontrado."
}

$text = Get-Content -Raw -LiteralPath $envPath
$url = [regex]::Match($text, '(?m)^VITE_SUPABASE_URL=(.*)$').Groups[1].Value.Trim()
$anon = [regex]::Match($text, '(?m)^VITE_SUPABASE_ANON_KEY=(.*)$').Groups[1].Value.Trim()

if ($url -ne "https://oshiovjmopuyrxzborli.supabase.co") {
  throw "A URL local nao pertence ao projeto RADAR ELEITORAL."
}
if ([string]::IsNullOrWhiteSpace($anon) -or $anon.Length -lt 100) {
  throw "A chave anon local esta ausente ou invalida."
}
if (-not (Test-Path -LiteralPath ".vercel\project.json")) {
  throw "A pasta app nao esta vinculada a um projeto Vercel."
}

Write-Host "Atualizando VITE_SUPABASE_URL..." -ForegroundColor Cyan
npx vercel env rm VITE_SUPABASE_URL production --yes
$url | npx vercel env add VITE_SUPABASE_URL production --force

Write-Host "Atualizando VITE_SUPABASE_ANON_KEY..." -ForegroundColor Cyan
npx vercel env rm VITE_SUPABASE_ANON_KEY production --yes
$anon | npx vercel env add VITE_SUPABASE_ANON_KEY production --force

Write-Host "Publicando producao..." -ForegroundColor Cyan
npx vercel --prod --force --yes

Write-Host ""
Write-Host "DEPLOY CONCLUIDO" -ForegroundColor Green
Write-Host "Teste: https://radareleitoral.ia.br/adm"
