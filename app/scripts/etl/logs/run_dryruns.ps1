$python = "C:\Users\Theo Barros\AppData\Local\Programs\Python\Python312\python.exe"
$script = "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\scripts\etl\import_tse_municipio_partido.py"
$sqlite = "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\radar_eleitoral.db"
$env_file = "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\scripts\.env"
$out = "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\scripts\etl\logs\dryruns_out.txt"

$results = @()

$r1 = & $python $script --sqlite $sqlite --uf SP --ano 2022 --cargo "Deputado Federal" --env-file $env_file 2>&1
$results += "=== SP 2022 Deputado Federal ==="
$results += $r1

$r2 = & $python $script --sqlite $sqlite --uf SP --ano 2022 --cargo "Deputado Estadual" --env-file $env_file 2>&1
$results += "=== SP 2022 Deputado Estadual ==="
$results += $r2

$r3 = & $python $script --sqlite $sqlite --uf SP --ano 2024 --cargo "Vereador" --env-file $env_file 2>&1
$results += "=== SP 2024 Vereador ==="
$results += $r3

$results | Set-Content -Path $out -Encoding UTF8
