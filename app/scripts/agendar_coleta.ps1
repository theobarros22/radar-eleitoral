# Agenda a coleta automática de notícias RSS a cada 30 minutos
# Executa: powershell -ExecutionPolicy Bypass -File agendar_coleta.ps1

$scriptDir   = "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\scripts"
$pythonExe   = "python"
$scriptPath  = Join-Path $scriptDir "coletar_noticias.py"
$taskName    = "RadarEleitoral_ColetaRSS"
$logPath     = Join-Path $scriptDir "coleta_log.txt"

# Remove tarefa anterior se existir
if (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
    Write-Host "Tarefa anterior removida."
}

# Ação: executar python coletar_noticias.py
$action = New-ScheduledTaskAction `
    -Execute $pythonExe `
    -Argument "`"$scriptPath`" >> `"$logPath`" 2>&1" `
    -WorkingDirectory $scriptDir

# Gatilho: a cada 30 minutos, início imediato
$trigger = New-ScheduledTaskTrigger `
    -RepetitionInterval (New-TimeSpan -Minutes 30) `
    -Once `
    -At (Get-Date)

# Configurações
$settings = New-ScheduledTaskSettingsSet `
    -ExecutionTimeLimit (New-TimeSpan -Minutes 10) `
    -StartWhenAvailable `
    -WakeToRun:$false

# Principal (roda com usuário atual, sem exigir senha)
$principal = New-ScheduledTaskPrincipal `
    -UserId ([System.Security.Principal.WindowsIdentity]::GetCurrent().Name) `
    -LogonType Interactive `
    -RunLevel Limited

# Registrar tarefa
Register-ScheduledTask `
    -TaskName $taskName `
    -Action $action `
    -Trigger $trigger `
    -Settings $settings `
    -Principal $principal `
    -Description "Radar Eleitoral — coleta RSS de notícias PR a cada 30 min" `
    -Force

Write-Host ""
Write-Host "✅ Tarefa agendada: $taskName"
Write-Host "   Frequência: a cada 30 minutos"
Write-Host "   Script: $scriptPath"
Write-Host "   Log: $logPath"
Write-Host ""
Write-Host "Para verificar: Get-ScheduledTask -TaskName '$taskName'"
Write-Host "Para remover:   Unregister-ScheduledTask -TaskName '$taskName' -Confirm:`$false"
Write-Host "Para executar agora: Start-ScheduledTask -TaskName '$taskName'"
