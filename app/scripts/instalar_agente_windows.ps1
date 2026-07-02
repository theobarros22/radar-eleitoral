# Instala o Facebook Agent como tarefa permanente no Windows
# Roda em background mesmo sem janela aberta, reinicia automaticamente
# Executa: powershell -ExecutionPolicy Bypass -File instalar_agente_windows.ps1

$scriptDir  = "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\scripts"
$taskName   = "RadarEleitoral_FacebookAgent"
$logPath    = Join-Path $scriptDir "facebook_agent.log"
$pythonExe  = (Get-Command python -ErrorAction SilentlyContinue).Source

if (-not $pythonExe) {
    Write-Host "Python nao encontrado. Instale Python e adicione ao PATH."
    exit 1
}

Write-Host "Python: $pythonExe"
Write-Host "Script: $scriptDir\facebook_agent.py"
Write-Host "Log:    $logPath"
Write-Host ""

# Remover tarefa anterior
if (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
    Write-Host "Tarefa anterior removida."
}

$agentScript = Join-Path $scriptDir "facebook_agent.py"

# Usar pythonw se disponivel (sem janela de console)
$pythonW = $pythonExe -replace "python\.exe$", "pythonw.exe"
$executor = if (Test-Path $pythonW) { $pythonW } else { $pythonExe }

$action = New-ScheduledTaskAction `
    -Execute $executor `
    -Argument "`"$agentScript`" --headless true" `
    -WorkingDirectory $scriptDir

$triggerBoot = New-ScheduledTaskTrigger -AtStartup
$triggerNow  = New-ScheduledTaskTrigger -Once -At (Get-Date).AddSeconds(10)

$settings = New-ScheduledTaskSettingsSet `
    -ExecutionTimeLimit ([System.TimeSpan]::Zero) `
    -RestartCount 10 `
    -RestartInterval (New-TimeSpan -Minutes 5) `
    -StartWhenAvailable `
    -WakeToRun:$false `
    -MultipleInstances IgnoreNew

$principal = New-ScheduledTaskPrincipal `
    -UserId ([System.Security.Principal.WindowsIdentity]::GetCurrent().Name) `
    -LogonType Interactive `
    -RunLevel Limited

Register-ScheduledTask `
    -TaskName $taskName `
    -Action $action `
    -Trigger @($triggerBoot, $triggerNow) `
    -Settings $settings `
    -Principal $principal `
    -Description "Radar Eleitoral - Facebook Intelligence Agent (daemon permanente)" `
    -Force

Write-Host ""
Write-Host "FACEBOOK AGENT INSTALADO"
Write-Host ""

Start-ScheduledTask -TaskName $taskName
Write-Host "Agente iniciado. Verificando log em 5 segundos..."
Start-Sleep 5
if (Test-Path $logPath) {
    Get-Content $logPath -Tail 15
}
