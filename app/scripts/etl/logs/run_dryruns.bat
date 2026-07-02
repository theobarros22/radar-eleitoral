@echo off
echo === DRY-RUN: SP 2022 Deputado Federal ===
"C:\Users\Theo Barros\AppData\Local\Programs\Python\Python312\python.exe" "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\scripts\etl\import_tse_municipio_partido.py" --sqlite "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\radar_eleitoral.db" --uf SP --ano 2022 --cargo "Deputado Federal" --env-file "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\scripts\.env"

echo === DRY-RUN: SP 2022 Deputado Estadual ===
"C:\Users\Theo Barros\AppData\Local\Programs\Python\Python312\python.exe" "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\scripts\etl\import_tse_municipio_partido.py" --sqlite "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\radar_eleitoral.db" --uf SP --ano 2022 --cargo "Deputado Estadual" --env-file "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\scripts\.env"

echo === DRY-RUN: SP 2024 Vereador ===
"C:\Users\Theo Barros\AppData\Local\Programs\Python\Python312\python.exe" "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\scripts\etl\import_tse_municipio_partido.py" --sqlite "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\radar_eleitoral.db" --uf SP --ano 2024 --cargo "Vereador" --env-file "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\scripts\.env"

echo === CONCLUIDO ===
