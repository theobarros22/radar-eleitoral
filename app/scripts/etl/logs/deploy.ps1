Set-Location "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app"
$out = "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\scripts\etl\logs\deploy_out.txt"

"Iniciado em $(Get-Date -Format 'HH:mm:ss')" | Set-Content $out

$build = & npm run build 2>&1
$build | Add-Content $out
"=== BUILD CONCLUIDO ===" | Add-Content $out

$deploy = & npx vercel deploy --prod --yes 2>&1
$deploy | Add-Content $out
"=== DEPLOY CONCLUIDO em $(Get-Date -Format 'HH:mm:ss') ===" | Add-Content $out
