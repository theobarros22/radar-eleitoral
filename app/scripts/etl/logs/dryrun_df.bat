@echo off
"C:\Users\Theo Barros\AppData\Local\Programs\Python\Python312\python.exe" ^
  "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\scripts\etl\import_tse_municipio_partido.py" ^
  --sqlite "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\radar_eleitoral.db" ^
  --uf SP --ano 2022 --cargo "Deputado Federal" ^
  --env-file "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\scripts\.env"
