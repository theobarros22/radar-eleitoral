$ErrorActionPreference = "Stop"

$projectUrl = "https://oshiovjmopuyrxzborli.supabase.co"
$functions = @(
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

foreach ($function in $functions) {
  try {
    $response = Invoke-WebRequest `
      -Uri "$projectUrl/functions/v1/$function" `
      -Method Options `
      -UseBasicParsing `
      -TimeoutSec 20

    [PSCustomObject]@{
      Function = $function
      Status = $response.StatusCode
      Online = $response.StatusCode -ge 200 -and $response.StatusCode -lt 500
    }
  }
  catch {
    [PSCustomObject]@{
      Function = $function
      Status = "ERRO"
      Online = $false
    }
  }
}
