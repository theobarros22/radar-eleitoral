# Agenda varredura automática do Facebook a cada 2 horas
# Executa: powershell -ExecutionPolicy Bypass -File agendar_facebook.ps1

$scriptDir  = "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\scripts"
$pythonExe  = "python"
$scriptPath = Join-Path $scriptDir "facebook_scraper.py"
$taskName   = "RadarEleitoral_FacebookScraper"
$logPath    = Join-Path $scriptDir "facebook_log.txt"

if (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
    Write-Host "Tarefa anterior removida."
}

$action = New-ScheduledTaskAction `
    -Execute $pythonExe `
    -Argument "`"$scriptPath`" >> `"$logPath`" 2>&1" `
    -WorkingDirectory $scriptDir

$trigger = New-ScheduledTaskTrigger `
    -RepetitionInterval (New-TimeSpan -Hours 2) `
    -Once `
    -At (Get-Date)

$settings = New-ScheduledTaskSettingsSet `
    -ExecutionTimeLimit (New-TimeSpan -Minutes 20) `
    -StartWhenAvailable `
    -WakeToRun:$false

$principal = New-ScheduledTaskPrincipal `
    -UserId ([System.Security.Principal.WindowsIdentity]::GetCurrent().Name) `
    -LogonType Interactive `
    -RunLevel Limited

Register-ScheduledTask `
    -TaskName $taskName `
    -Action $action `
    -Trigger $trigger `
    -Settings $settings `
    -Principal $principal `
    -Description "Radar Eleitoral — varredura Facebook grupos PR a cada 2h" `
    -Force

Write-Host ""
Write-Host "✅ Facebook Scraper agendado: $taskName"
Write-Host "   Frequência: a cada 2 horas"
Write-Host "   Log: $logPath"
Write-Host ""
Write-Host "Para testar agora: Start-ScheduledTask -TaskName '$taskName'"
