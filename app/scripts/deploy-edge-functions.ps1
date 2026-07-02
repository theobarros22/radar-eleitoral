$ErrorActionPreference = "Stop"

$functions = @(
  "create-checkout",
  "payment-webhook",
  "ativar-acesso",
  "registrar-auth-event",
  "calcular-scores",
  "varrer-noticias",
  "monitor-reputation",
  "radar-command-router",
  "gerar-briefing",
  "gerar-estrategia-midia",
  "generate-narrative",
  "gerar-narrativa",
  "classify-risk",
  "explain-recommendation",
  "analisar-crise"
)

Write-Host "Radar Eleitoral - deploy das Edge Functions" -ForegroundColor Green
Write-Host "Projeto: oshiovjmopuyrxzborli"

foreach ($function in $functions) {
  Write-Host "`nPublicando $function..." -ForegroundColor Cyan
  npx supabase functions deploy $function --project-ref oshiovjmopuyrxzborli
  if ($LASTEXITCODE -ne 0) {
    throw "Falha ao publicar $function"
  }
}

Write-Host "`nTodas as Edge Functions foram publicadas." -ForegroundColor Green
