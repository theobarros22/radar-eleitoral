param(
  [string]$Email = "contato@sinalverde.ia.br",
  [string]$SupabaseUrl = "https://oshiovjmopuyrxzborli.supabase.co"
)

$ErrorActionPreference = "Stop"

function ConvertFrom-SecureValue([SecureString]$SecureValue) {
  $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($SecureValue)
  try {
    return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
  }
  finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
  }
}

function Get-JwtRole([string]$Token) {
  if (-not $Token.StartsWith("eyJ")) {
    return $null
  }

  try {
    $payload = $Token.Split(".")[1].Replace("-", "+").Replace("_", "/")
    switch ($payload.Length % 4) {
      2 { $payload += "==" }
      3 { $payload += "=" }
    }
    $json = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload))
    return ($json | ConvertFrom-Json).role
  }
  catch {
    return $null
  }
}

Write-Host ""
Write-Host "CRIAR OU REDEFINIR SUPERADMIN DO RADAR" -ForegroundColor Green
Write-Host "Email: $Email"
Write-Host "Nenhum segredo sera salvo em arquivo." -ForegroundColor DarkGray
Write-Host ""

$serviceRole = ConvertFrom-SecureValue (Read-Host "Cole a chave service_role do Supabase e pressione Enter" -AsSecureString)
$serviceRole = $serviceRole.Trim()

if ([string]::IsNullOrWhiteSpace($serviceRole) -or $serviceRole.Length -lt 20) {
  throw "A chave service_role nao foi informada. Copie a chave completa em Supabase > Project Settings > API Keys > Legacy API Keys > service_role."
}

if (-not ($serviceRole.StartsWith("eyJ") -or $serviceRole.StartsWith("sb_secret_"))) {
  throw "A chave informada nao parece ser uma service_role valida. Nao use anon, publishable ou JWT Signing Key."
}

$jwtRole = Get-JwtRole $serviceRole
if ($jwtRole -and $jwtRole -ne "service_role") {
  throw "A chave colada possui papel '$jwtRole'. Clique em Reveal e copie especificamente a chave LEGACY service_role do projeto RADAR ELEITORAL."
}

$password = ConvertFrom-SecureValue (Read-Host "Digite a nova senha forte do administrador" -AsSecureString)
$confirmation = ConvertFrom-SecureValue (Read-Host "Confirme a nova senha" -AsSecureString)

if ($password -ne $confirmation) {
  throw "As senhas nao coincidem."
}

if (
  $password.Length -lt 12 -or
  $password -cnotmatch '[A-Z]' -or
  $password -cnotmatch '[a-z]' -or
  $password -notmatch '\d' -or
  $password -notmatch '[^A-Za-z0-9]'
) {
  throw "Use pelo menos 12 caracteres com maiuscula, minuscula, numero e simbolo."
}

$headers = @{
  apikey = $serviceRole
  Authorization = "Bearer $serviceRole"
  "Content-Type" = "application/json"
}

try {
  $usersResponse = Invoke-RestMethod `
    -Method Get `
    -Uri "$SupabaseUrl/auth/v1/admin/users?page=1&per_page=1000" `
    -Headers $headers
}
catch {
  $details = $_.ErrorDetails.Message
  if ($details -match "Invalid API key") {
    throw "A chave service_role pertence a outro projeto Supabase. Copie a service_role do projeto com referencia oshiovjmopuyrxzborli."
  }
  if ($details -match "not_admin|User not allowed") {
    throw "A chave colada nao e service_role. No projeto RADAR ELEITORAL, abra API Keys > Legacy anon, service_role API keys > service_role > Reveal > Copy."
  }
  throw
}

$existing = $usersResponse.users | Where-Object {
  $_.email.ToLowerInvariant() -eq $Email.ToLowerInvariant()
} | Select-Object -First 1

$authBody = @{
  email = $Email
  password = $password
  email_confirm = $true
  user_metadata = @{
    nome = "Administrador Oficial"
    origem = "console_mestre"
  }
} | ConvertTo-Json -Depth 5

if ($existing) {
  $user = Invoke-RestMethod `
    -Method Put `
    -Uri "$SupabaseUrl/auth/v1/admin/users/$($existing.id)" `
    -Headers $headers `
    -Body $authBody
  Write-Host "Usuario existente atualizado e confirmado." -ForegroundColor Yellow
}
else {
  $user = Invoke-RestMethod `
    -Method Post `
    -Uri "$SupabaseUrl/auth/v1/admin/users" `
    -Headers $headers `
    -Body $authBody
  Write-Host "Novo usuario criado e confirmado." -ForegroundColor Green
}

$platformAdminBody = @(
  @{
    user_id = $user.id
    role = "superadmin"
    ativo = $true
  }
) | ConvertTo-Json

$upsertHeaders = $headers.Clone()
$upsertHeaders["Prefer"] = "resolution=merge-duplicates,return=representation"

try {
  $adminRecord = Invoke-RestMethod `
    -Method Post `
    -Uri "$SupabaseUrl/rest/v1/platform_admins?on_conflict=user_id" `
    -Headers $upsertHeaders `
    -Body $platformAdminBody
}
catch {
  if ($_.Exception.Response.StatusCode.value__ -eq 404) {
    throw "Usuario criado e confirmado, mas a tabela platform_admins nao existe neste projeto. Execute app/supabase/production/05_06_install_and_promote_official_admin.sql no SQL Editor do projeto RADAR ELEITORAL."
  }
  throw
}

$serviceRole = $null
$password = $null
$confirmation = $null

Write-Host ""
Write-Host "ACESSO CRIADO COM SUCESSO" -ForegroundColor Green
Write-Host "Email: $Email"
Write-Host "Role: superadmin"
Write-Host "Acesse: https://radareleitoral.ia.br/adm"
