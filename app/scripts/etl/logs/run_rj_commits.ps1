$python = "C:\Users\Theo Barros\AppData\Local\Programs\Python\Python312\python.exe"
$script = "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\scripts\etl\import_tse_municipio_partido.py"
$sqlite = "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\radar_eleitoral.db"
$env_file = "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\scripts\.env"
$out = "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\scripts\etl\logs\rj_commits_out.txt"

$results = @()
$results += "Iniciado em $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"

$r1 = & $python $script --sqlite $sqlite --uf RJ --ano 2022 --cargo "Deputado Federal" --env-file $env_file --commit 2>&1
$results += "=== RJ 2022 Deputado Federal ==="
$results += $r1
$results | Set-Content -Path $out -Encoding UTF8

$r2 = & $python $script --sqlite $sqlite --uf RJ --ano 2022 --cargo "Deputado Estadual" --env-file $env_file --commit 2>&1
$results += "=== RJ 2022 Deputado Estadual ==="
$results += $r2
$results | Set-Content -Path $out -Encoding UTF8

$r3 = & $python $script --sqlite $sqlite --uf RJ --ano 2024 --cargo "Vereador" --env-file $env_file --commit 2>&1
$results += "=== RJ 2024 Vereador ==="
$results += $r3

$results += "Concluido em $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
$results | Set-Content -Path $out -Encoding UTF8
